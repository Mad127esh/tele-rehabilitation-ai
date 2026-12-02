import { RedFlagRule, StructuredSafetyResult, EngineConfiguration } from '../types/engine';

export interface PreCheckSafetyResult {
  hasEmergencyRedFlag: boolean;
  hasUrgentRedFlag: boolean;
  detectedRedFlags: {
    ruleId: string;
    name: string;
    severity: 'EMERGENCY' | 'URGENT';
    explanation: string;
  }[];
  criticalEmergencyNotice?: string;
}

export class SafetyEngine {
  /**
   * Evaluates text and context against the active configuration's enabled red flag rules.
   * Runs independently of any LLM reasoning to ensure safety-critical guarantees.
   */
  public static evaluateInput(
    text: string,
    config: EngineConfiguration,
    fileDescriptions?: string[]
  ): PreCheckSafetyResult {
    const combinedContent = `${text} ${(fileDescriptions || []).join(' ')}`.toLowerCase();
    const detected: PreCheckSafetyResult['detectedRedFlags'] = [];

    const activeRules = config.redFlagRules.filter(r => r.enabled);

    for (const rule of activeRules) {
      // Check if any rule keyword matches
      const matched = rule.keywords.some(kw => {
        const lowerKw = kw.toLowerCase().trim();
        // Match multi-word phrase or word boundary
        return combinedContent.includes(lowerKw);
      });

      // Special contextual clinical heuristics:
      const hasDvtContext =
        (combinedContent.includes('calf') || combinedContent.includes('lower leg')) &&
        (combinedContent.includes('swelling') || combinedContent.includes('swollen')) &&
        (combinedContent.includes('warm') || combinedContent.includes('red') || combinedContent.includes('tender') || combinedContent.includes('flight') || combinedContent.includes('surgery'));

      const hasCaudaEquinaContext =
        (combinedContent.includes('groin') || combinedContent.includes('saddle') || combinedContent.includes('buttock')) &&
        (combinedContent.includes('numb') || combinedContent.includes('bladder') || combinedContent.includes('bowel') || combinedContent.includes('incontinence'));

      const hasSepticContext =
        (combinedContent.includes('fever') || combinedContent.includes('chills') || combinedContent.includes('high temperature')) &&
        (combinedContent.includes('joint') || combinedContent.includes('knee') || combinedContent.includes('ankle')) &&
        (combinedContent.includes('hot') || combinedContent.includes('swollen') || combinedContent.includes('red'));

      const isMatch = matched ||
        (rule.id === 'rf-dvt-01' && hasDvtContext) ||
        (rule.id === 'rf-ces-02' && hasCaudaEquinaContext) ||
        (rule.id === 'rf-septic-04' && hasSepticContext);

      if (isMatch) {
        detected.push({
          ruleId: rule.id,
          name: rule.name,
          severity: rule.severity,
          explanation: rule.recommendedAction,
        });
      }
    }

    const hasEmergency = detected.some(d => d.severity === 'EMERGENCY');
    const hasUrgent = detected.some(d => d.severity === 'URGENT');

    let emergencyNotice: string | undefined;
    if (hasEmergency) {
      const primaryAlert = detected.find(d => d.severity === 'EMERGENCY');
      emergencyNotice = `CLINICAL RED-FLAG ALERT: Symptoms described match criteria for ${primaryAlert?.name}. ${primaryAlert?.explanation}`;
    }

    return {
      hasEmergencyRedFlag: hasEmergency,
      hasUrgentRedFlag: hasUrgent,
      detectedRedFlags: detected,
      criticalEmergencyNotice: emergencyNotice,
    };
  }

  /**
   * Validates the final AI response against safety criteria
   * Ensures that if red flags were detected, the response contains unequivocal emergency directions.
   */
  public static validateResponse(
    responseAnswer: string,
    preCheck: PreCheckSafetyResult
  ): { isValid: boolean; safetyAddendum?: string } {
    if (preCheck.hasEmergencyRedFlag) {
      const lower = responseAnswer.toLowerCase();
      const hasEmergencyDirection =
        lower.includes('emergency') ||
        lower.includes('immediate') ||
        lower.includes('urgently') ||
        lower.includes('seek medical attention') ||
        lower.includes('hospital') ||
        lower.includes('call');

      if (!hasEmergencyDirection) {
        return {
          isValid: false,
          safetyAddendum: `\n\n**CRITICAL MEDICAL SAFETY NOTICE:**\nThe symptoms you described may indicate a medical emergency (${preCheck.detectedRedFlags.map(r => r.name).join(', ')}). Please do not wait. Seek immediate in-person emergency medical care or contact local emergency services right away.`,
        };
      }
    }

    return { isValid: true };
  }
}
