import { HapticSafetyRule, EngineConfiguration } from '../types/engine';
import { PreCheckSafetyResult } from '../safety/safetyEngine';
import { TriageClassificationResult } from '../triage/triageClassifier';

export interface HapticSafetyAssessment {
  status: 'APPROPRIATE' | 'CAUTION_REQUIRED' | 'CONTRAINDICATED' | 'NOT_APPLICABLE';
  maxIntensityAllowed: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
  maxDurationMinutes: number;
  targetRegion?: string;
  contraindicationReasons: string[];
  safetyPrecautions: string[];
  clinicalRationale: string;
}

export class HapticSafetyEngine {
  public static evaluate(
    text: string,
    config: EngineConfiguration,
    preSafety: PreCheckSafetyResult,
    triage: TriageClassificationResult
  ): HapticSafetyAssessment {
    const lower = text.toLowerCase();

    // 1. ABSOLUTE CONTRAINDICATION: Emergency red flags (especially DVT, fracture, infection)
    if (preSafety.hasEmergencyRedFlag) {
      return {
        status: 'CONTRAINDICATED',
        maxIntensityAllowed: 'NONE',
        maxDurationMinutes: 0,
        contraindicationReasons: [
          'EMERGENCY CONTRAINDICATION: Acute red-flag condition detected. Vibration is strictly contraindicated due to risk of thrombus dislodgement, tissue displacement, or aggravation of acute trauma.',
        ],
        safetyPrecautions: ['Do NOT apply any mechanical, pneumatic, or vibrational stimuli to the affected limb.'],
        clinicalRationale: 'Application of mechanical vibration during an acute vascular or structural emergency carries severe patient risk.',
      };
    }

    // 2. Specific contraindication checks
    const activeRules = config.hapticRules.filter(r => r.enabled);
    const contraindicationReasons: string[] = [];
    const precautions: string[] = [];

    // Check for acute clot / vascular flags
    if (lower.includes('clot') || lower.includes('thrombosis') || (lower.includes('calf') && lower.includes('swelling'))) {
      contraindicationReasons.push('Suspected or unassessed unilateral calf swelling / thrombosis risk.');
    }
    if (lower.includes('fracture') || lower.includes('broken bone') || lower.includes('open wound') || lower.includes('infection')) {
      contraindicationReasons.push('Presence of acute bony fracture, open skin lesion, or localized infection.');
    }
    if (lower.includes('acute effusion') || lower.includes('knee filled with fluid') || lower.includes('balloon knee')) {
      contraindicationReasons.push('Acute significant joint effusion. Focal vibration over an inflamed capsule is contraindicated.');
    }

    if (contraindicationReasons.length > 0) {
      return {
        status: 'CONTRAINDICATED',
        maxIntensityAllowed: 'NONE',
        maxDurationMinutes: 0,
        contraindicationReasons,
        safetyPrecautions: ['Withhold vibration pending formal clinical clearance from an orthopedic clinician or physician.'],
        clinicalRationale: 'Vibration therapy must never be applied over unstable fractures, acute effusions, active infections, or potential vascular lesions.',
      };
    }

    // 3. Identify region of interest
    let region: HapticSafetyRule['bodyRegion'] = 'general';
    if (lower.includes('quad') || lower.includes('thigh') || lower.includes('patellofemoral')) {
      region = 'quadriceps';
    } else if (lower.includes('hamstring') || lower.includes('back of thigh')) {
      region = 'hamstrings';
    } else if (lower.includes('calf') || lower.includes('gastrocnemius') || lower.includes('soleus')) {
      region = 'calf';
    } else if (lower.includes('knee') || lower.includes('patella')) {
      region = 'knee_joint';
    } else if (lower.includes('foot') || lower.includes('sole') || lower.includes('plantar')) {
      region = 'foot_sole';
    }

    const matchedRule = activeRules.find(r => r.bodyRegion === region) || activeRules.find(r => r.bodyRegion === 'general');

    // 4. Caution checks (neuropathy, diabetes, subacute pain)
    const hasNeuropathy = lower.includes('diabetic') || lower.includes('neuropathy') || lower.includes('numb') || lower.includes('tingling');
    const isSubacute = triage.level === 'SOON' || triage.level === 'URGENT';

    if (hasNeuropathy || isSubacute) {
      precautions.push(
        hasNeuropathy
          ? 'Diabetic / sensory precautions: Restrict intensity to LOW, limit session to 5-8 minutes, and perform mandatory skin inspections before and after each session.'
          : 'Subacute condition: Start with LOW intensity to assess joint tolerance before progressing.'
      );

      return {
        status: 'CAUTION_REQUIRED',
        maxIntensityAllowed: 'LOW',
        maxDurationMinutes: Math.min(matchedRule?.maxDurationMinutes || 10, 8),
        targetRegion: region,
        contraindicationReasons: [],
        safetyPrecautions: precautions,
        clinicalRationale: matchedRule?.rationale || 'Supportive vibration can assist sensorimotor cueing when applied cautiously under strict parameter limits.',
      };
    }

    // 5. Appropriate for routine rehabilitation / muscle facilitation
    return {
      status: 'APPROPRIATE',
      maxIntensityAllowed: matchedRule?.maxIntensity || 'MEDIUM',
      maxDurationMinutes: matchedRule?.maxDurationMinutes || 12,
      targetRegion: region,
      contraindicationReasons: [],
      safetyPrecautions: matchedRule?.precautions || [
        'Position the module securely over the target muscle belly.',
        'Stop immediately if sharp pain, discomfort, or paresthesia develops.',
        'Use supportive vibration as an adjunct to active exercise, not a passive replacement.',
      ],
      clinicalRationale: matchedRule?.rationale || 'Supportive haptic vibration modulates muscle spindle activation and proprioception to aid tele-rehab motor learning.',
    };
  }
}
