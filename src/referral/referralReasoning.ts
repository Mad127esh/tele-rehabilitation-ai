import { ReferralRule, EngineConfiguration } from '../types/engine';
import { PreCheckSafetyResult } from '../safety/safetyEngine';
import { TriageClassificationResult } from '../triage/triageClassifier';

export interface ReferralRecommendation {
  recommended: boolean;
  specialty?: string;
  specialtyCode?: string;
  urgency?: string;
  rationale?: string;
  matchedRuleId?: string;
}

export class ReferralReasoning {
  public static evaluate(
    text: string,
    config: EngineConfiguration,
    preSafety: PreCheckSafetyResult,
    triage: TriageClassificationResult
  ): ReferralRecommendation {
    // 1. Emergency referral takes absolute priority
    if (preSafety.hasEmergencyRedFlag || triage.level === 'EMERGENCY') {
      const emsRule = config.referralRules.find(r => r.specialty === 'EMERGENCY_SERVICES');
      return {
        recommended: true,
        specialty: emsRule?.specialtyName || 'Emergency Medical Services (EMS / A&E)',
        specialtyCode: 'EMERGENCY_SERVICES',
        urgency: 'IMMEDIATE',
        rationale: emsRule?.rationaleTemplate || 'Immediate emergency medical assessment is required due to detected red-flag indicators.',
        matchedRuleId: emsRule?.id || 'ref-ems',
      };
    }

    const lower = text.toLowerCase();

    // 2. Orthopedic Clinician for suspected mechanical/structural tears
    if (
      lower.includes('pop') ||
      lower.includes('snap') ||
      lower.includes('giving way') ||
      lower.includes('locked knee') ||
      lower.includes('ligament') ||
      lower.includes('meniscus') ||
      lower.includes('fracture') ||
      triage.level === 'URGENT'
    ) {
      const orthoRule = config.referralRules.find(r => r.specialty === 'ORTHOPEDIC_CLINICIAN');
      if (orthoRule && orthoRule.enabled) {
        return {
          recommended: true,
          specialty: orthoRule.specialtyName,
          specialtyCode: 'ORTHOPEDIC_CLINICIAN',
          urgency: orthoRule.urgency,
          rationale: orthoRule.rationaleTemplate,
          matchedRuleId: orthoRule.id,
        };
      }
    }

    // 3. Physiotherapist for rehabilitation, gait, strengthening, tendon loading
    if (
      lower.includes('rehab') ||
      lower.includes('physio') ||
      lower.includes('exercise') ||
      lower.includes('walking') ||
      lower.includes('limp') ||
      lower.includes('stiff') ||
      lower.includes('tendon') ||
      lower.includes('strain') ||
      lower.includes('sprain') ||
      triage.level === 'SOON' ||
      triage.level === 'ROUTINE'
    ) {
      const physioRule = config.referralRules.find(r => r.specialty === 'PHYSIOTHERAPIST');
      if (physioRule && physioRule.enabled) {
        return {
          recommended: true,
          specialty: physioRule.specialtyName,
          specialtyCode: 'PHYSIOTHERAPIST',
          urgency: physioRule.urgency,
          rationale: physioRule.rationaleTemplate,
          matchedRuleId: physioRule.id,
        };
      }
    }

    // 4. General Physician for systemic or unclassified issues
    if (lower.includes('fever') || lower.includes('blood') || lower.includes('fatigue') || lower.includes('swelling')) {
      const gpRule = config.referralRules.find(r => r.specialty === 'GENERAL_PHYSICIAN');
      if (gpRule && gpRule.enabled) {
        return {
          recommended: true,
          specialty: gpRule.specialtyName,
          specialtyCode: 'GENERAL_PHYSICIAN',
          urgency: gpRule.urgency,
          rationale: gpRule.rationaleTemplate,
          matchedRuleId: gpRule.id,
        };
      }
    }

    // For general health information with low risk
    return {
      recommended: false,
      rationale: 'Current symptoms appear mild and manageable with self-monitoring. Formal referral is not strictly indicated at this time unless symptoms worsen or persist.',
    };
  }
}
