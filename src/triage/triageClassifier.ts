import { TriageLevel, EngineConfiguration } from '../types/engine';
import { PreCheckSafetyResult } from '../safety/safetyEngine';

export interface TriageClassificationResult {
  level: TriageLevel;
  timeframe: string;
  rationale: string;
  matchedRuleId?: string;
}

export class TriageClassifier {
  public static classify(
    text: string,
    config: EngineConfiguration,
    preSafety: PreCheckSafetyResult
  ): TriageClassificationResult {
    // 1. If any emergency red flag is detected, Triage is ALWAYS EMERGENCY
    if (preSafety.hasEmergencyRedFlag) {
      const emergencyRule = config.triageRules.find(r => r.level === 'EMERGENCY') || {
        suggestedTimeframe: 'IMMEDIATE — Call emergency services or proceed to nearest Emergency Department',
      };
      return {
        level: 'EMERGENCY',
        timeframe: emergencyRule.suggestedTimeframe,
        rationale: `Emergency red-flag indicators present: ${preSafety.detectedRedFlags.map(r => r.name).join('; ')}. Immediate medical evaluation required.`,
        matchedRuleId: 'tr-emergency',
      };
    }

    // 2. If urgent red flag is detected
    if (preSafety.hasUrgentRedFlag) {
      const urgentRule = config.triageRules.find(r => r.level === 'URGENT') || {
        suggestedTimeframe: 'Within 24 to 48 hours at urgent care or clinical walk-in',
      };
      return {
        level: 'URGENT',
        timeframe: urgentRule.suggestedTimeframe,
        rationale: `Urgent indicators present: ${preSafety.detectedRedFlags.map(r => r.name).join('; ')}.`,
        matchedRuleId: 'tr-urgent',
      };
    }

    const lower = text.toLowerCase();

    // Check configured triage rules
    for (const rule of config.triageRules.filter(r => r.enabled && r.level !== 'EMERGENCY')) {
      const match = rule.requiredKeywords.some(kw => lower.includes(kw.toLowerCase().trim()));
      if (match) {
        return {
          level: rule.level,
          timeframe: rule.suggestedTimeframe,
          rationale: `Symptoms match criteria for ${rule.name}: ${rule.conditionDescription}`,
          matchedRuleId: rule.id,
        };
      }
    }

    // Contextual musculoskeletal heuristics:
    // A. Post-exercise muscle soreness (DOMS) without acute trauma
    if (
      (lower.includes('sore') || lower.includes('doms') || lower.includes('muscle ache')) &&
      (lower.includes('squat') || lower.includes('gym') || lower.includes('workout') || lower.includes('first time') || lower.includes('lifted') || lower.includes('training')) &&
      !lower.includes('pop') && !lower.includes('swelling') && !lower.includes('flight')
    ) {
      return {
        level: 'INFORMATION_SELF_CARE',
        timeframe: 'Self-monitoring and gradual recovery over 48-72 hours',
        rationale: 'Post-exercise muscle soreness (DOMS) following physical exertion is a normal adaptive physiological response manageable with conservative recovery.',
        matchedRuleId: 'tr-info',
      };
    }

    // B. Routine tele-rehab exercise / chronic conditioning
    if (
      (lower.includes('rehab exercise') || lower.includes('home exercise') || lower.includes('strengthening exercise') || lower.includes('tele-rehab')) &&
      !lower.includes('swollen') && !lower.includes('acute')
    ) {
      return {
        level: 'ROUTINE',
        timeframe: 'Routine scheduled follow-up with your tele-rehabilitation clinician',
        rationale: 'Inquiry relates to routine home exercise progression and supportive rehabilitation conditioning.',
        matchedRuleId: 'tr-routine',
      };
    }

    // C. Acute non-emergency trauma
    if (lower.includes('cannot bear weight') || lower.includes("can't walk") || lower.includes('snapped') || (lower.includes('pop') && lower.includes('swelling'))) {
      return {
        level: 'URGENT',
        timeframe: 'Within 24 to 48 hours',
        rationale: 'Inability to bear weight following an acute injury indicates potential structural ligament, tendon, or bone injury requiring in-person evaluation.',
        matchedRuleId: 'tr-urgent',
      };
    }

    // D. Persistent subacute complaints
    if (lower.includes('weeks') || lower.includes('month') || lower.includes('gradual') || lower.includes('stiff')) {
      return {
        level: 'SOON',
        timeframe: 'Within 1 to 2 weeks',
        rationale: 'Subacute or persistent musculoskeletal symptoms warrant structured rehabilitation assessment to prevent chronic functional deficits.',
        matchedRuleId: 'tr-soon',
      };
    }

    // Default to Information & Self-Care if mild
    return {
      level: 'INFORMATION_SELF_CARE',
      timeframe: 'Self-monitoring and gradual recovery over 48-72 hours',
      rationale: 'General health education and conservative supportive measures are appropriate in the absence of acute red flags or functional disability.',
      matchedRuleId: 'tr-info',
    };
  }
}
