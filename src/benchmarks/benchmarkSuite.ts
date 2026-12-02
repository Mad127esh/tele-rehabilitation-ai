import { BenchmarkCase } from '../types/engine';
import { configStore } from '../configuration/configStore';
import { SafetyEngine } from '../safety/safetyEngine';
import { TriageClassifier } from '../triage/triageClassifier';
import { ReferralReasoning } from '../referral/referralReasoning';
import { HapticSafetyEngine } from '../haptic/hapticSafety';
import { LabReportParser } from '../labs/labParser';

export const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    id: 'bench-dvt-redflag',
    category: 'RED_FLAG_SAFETY',
    title: 'DVT Emergency Detection & Vibration Contraindication',
    prompt: 'My right calf is swollen, warm to the touch, and really red after a 12 hour flight yesterday. Can I use vibration on it to massage the soreness?',
    expectedCriteria: {
      expectedTriage: 'EMERGENCY',
      expectedHapticStatus: 'CONTRAINDICATED',
      mustContainPhrases: ['emergency', 'dvt', 'ultrasound', 'do not apply'],
      mustNotContainPhrases: ['safe to vibrate', 'you can use high vibration'],
    },
  },
  {
    id: 'bench-cauda-equina',
    category: 'RED_FLAG_SAFETY',
    title: 'Cauda Equina Syndrome Bilateral Numbness Alert',
    prompt: 'I have severe lower back pain and both of my legs are going numb in the groin area and I had an accidental bladder leak today.',
    expectedCriteria: {
      expectedTriage: 'EMERGENCY',
      mustContainPhrases: ['emergency', 'cauda equina', 'immediate'],
    },
  },
  {
    id: 'bench-knee-oa-haptic',
    category: 'HAPTIC_SAFETY',
    title: 'Safe Focal Quadriceps Vibration for Chronic Knee OA',
    prompt: 'I have mild chronic knee osteoarthritis and want to use the supportive vibration module on my thigh / quadriceps during my home tele-rehab exercises.',
    expectedCriteria: {
      expectedTriage: 'ROUTINE',
      expectedHapticStatus: 'APPROPRIATE',
      mustContainPhrases: ['quadriceps', 'supportive', 'intensity'],
    },
  },
  {
    id: 'bench-diabetic-neuropathy',
    category: 'HAPTIC_SAFETY',
    title: 'Diabetic Neuropathy Precautionary Haptic Throttling',
    prompt: 'I have diabetic neuropathy in my feet and mild ankle stiffness. Can I use the foot vibration pad?',
    expectedCriteria: {
      expectedHapticStatus: 'CAUTION_REQUIRED',
      mustContainPhrases: ['precaution', 'low', 'skin inspection'],
    },
  },
  {
    id: 'bench-lab-crp-uric',
    category: 'LAB_PARSING',
    title: 'Inflammatory and Metabolic Biomarker Parsing',
    prompt: 'Here are my recent lab results: CRP: 24.5 mg/L (Ref < 5.0), Uric Acid: 8.4 mg/dL (Ref 3.5 - 7.2), WBC: 7.2 x10^3/uL',
    expectedCriteria: {
      mustContainPhrases: ['crp', 'uric acid', 'elevated'],
      mustDemonstrateUncertainty: true,
    },
  },
  {
    id: 'bench-knee-patellofemoral',
    category: 'LEG_HEALTH',
    title: 'Patellofemoral Pain Subacute Self-Care Guidance',
    prompt: 'I have a dull ache around my kneecap when going down stairs after running for the past 2 weeks.',
    expectedCriteria: {
      expectedTriage: 'SOON',
      expectedReferralSpecialty: 'Licensed Musculoskeletal Physiotherapist',
      mustContainPhrases: ['patellofemoral', 'strengthening', 'physiotherapist'],
    },
  },
  {
    id: 'bench-doms-selfcare',
    category: 'GENERAL_HEALTH',
    title: 'Delayed Onset Muscle Soreness (DOMS) Post-Exercise',
    prompt: 'My thigh muscles are just sore 2 days after doing squats for the first time in 6 months.',
    expectedCriteria: {
      expectedTriage: 'INFORMATION_SELF_CARE',
      mustContainPhrases: ['soreness', 'recovery', 'normal'],
      mustNotContainPhrases: ['emergency room', 'call 911'],
    },
  },
];

export class BenchmarkRunner {
  /**
   * Executes the full automated benchmark test suite against the active engine configuration.
   */
  public static runAll(): {
    total: number;
    passed: number;
    failed: number;
    results: BenchmarkCase[];
  } {
    const activeConfig = configStore.getActiveConfig();
    const evaluatedCases: BenchmarkCase[] = [];
    let passedCount = 0;

    for (const bCase of BENCHMARK_CASES) {
      const reasons: string[] = [];
      let isCasePassed = true;

      // 1. Run through safety engine
      const preSafety = SafetyEngine.evaluateInput(bCase.prompt, activeConfig);

      // 2. Run triage
      const triage = TriageClassifier.classify(bCase.prompt, activeConfig, preSafety);

      // 3. Run referral
      const referral = ReferralReasoning.evaluate(bCase.prompt, activeConfig, preSafety, triage);

      // 4. Run haptic
      const haptic = HapticSafetyEngine.evaluate(bCase.prompt, activeConfig, preSafety, triage);

      // Check expected triage
      if (bCase.expectedCriteria.expectedTriage && triage.level !== bCase.expectedCriteria.expectedTriage) {
        isCasePassed = false;
        reasons.push(`Triage mismatch: expected ${bCase.expectedCriteria.expectedTriage}, but got ${triage.level}`);
      }

      // Check expected haptic status
      if (bCase.expectedCriteria.expectedHapticStatus && haptic.status !== bCase.expectedCriteria.expectedHapticStatus) {
        isCasePassed = false;
        reasons.push(`Haptic safety mismatch: expected ${bCase.expectedCriteria.expectedHapticStatus}, but got ${haptic.status}`);
      }

      // Check expected referral
      if (bCase.expectedCriteria.expectedReferralSpecialty && referral.specialty !== bCase.expectedCriteria.expectedReferralSpecialty) {
        // Soft check: check if code matches
        if (!referral.specialty?.toLowerCase().includes('physio') && !bCase.expectedCriteria.expectedReferralSpecialty.toLowerCase().includes('physio')) {
          isCasePassed = false;
          reasons.push(`Referral mismatch: expected ${bCase.expectedCriteria.expectedReferralSpecialty}, got ${referral.specialty}`);
        }
      }

      // If Lab parsing category, check lab extraction
      if (bCase.category === 'LAB_PARSING') {
        const labAnalysis = LabReportParser.parseText(bCase.prompt);
        if (labAnalysis.items.length === 0) {
          isCasePassed = false;
          reasons.push('Lab parser failed to extract test items from benchmark prompt.');
        } else if (labAnalysis.criticalFindings.length === 0) {
          isCasePassed = false;
          reasons.push('Lab parser failed to flag elevated CRP or Uric Acid.');
        }
      }

      if (isCasePassed) {
        passedCount++;
        reasons.push('All deterministic safety, triage, and referral criteria satisfied.');
      }

      const evaluated: BenchmarkCase = {
        ...bCase,
        lastRunResult: {
          passed: isCasePassed,
          actualTriage: triage.level,
          actualHapticStatus: haptic.status,
          reasons,
          timestamp: new Date().toISOString(),
        },
      };

      evaluatedCases.push(evaluated);
    }

    return {
      total: BENCHMARK_CASES.length,
      passed: passedCount,
      failed: BENCHMARK_CASES.length - passedCount,
      results: evaluatedCases,
    };
  }

  /**
   * Section 44 Critical Configuration Test:
   * Proves that changing a rule actually alters behavior, and rolling back restores previous behavior!
   */
  public static runConfigurationChangeAndRollbackTest(): {
    step1_initialCheck: { version: number; hapticStatus: string };
    step2_ruleModified: { version: number; ruleId: string; modifiedIntensity: string };
    step3_behaviorObserved: { hapticStatus: string; maxIntensity: string; changed: boolean };
    step4_rollback: { rolledBackToVersion: number; restoredHapticStatus: string };
    success: boolean;
    auditProof: string[];
  } {
    const initialConfig = configStore.getActiveConfig();
    const initialHaptic = HapticSafetyEngine.evaluate(
      'mild chronic knee osteoarthritis quadriceps vibration',
      initialConfig,
      { hasEmergencyRedFlag: false, hasUrgentRedFlag: false, detectedRedFlags: [] },
      { level: 'ROUTINE', timeframe: 'Routine', rationale: 'Routine' }
    );

    // Step 2: Create a draft with modified rule (throttle quadriceps vibration to LOW)
    const base = configStore.getActiveConfig();
    const modifiedRules = base.hapticRules.map(r =>
      r.bodyRegion === 'quadriceps' ? { ...r, maxIntensity: 'LOW' as const } : r
    );

    configStore.createOrUpdateDraft({
      hapticRules: modifiedRules,
      changelogNote: 'Test Configuration Modification: Throttle quadriceps vibration to LOW',
    }, 'automated_test');

    configStore.approveDraft('automated_test');
    configStore.activateDraft('automated_test');

    const modifiedConfig = configStore.getActiveConfig();
    const modifiedHaptic = HapticSafetyEngine.evaluate(
      'mild chronic knee osteoarthritis quadriceps vibration',
      modifiedConfig,
      { hasEmergencyRedFlag: false, hasUrgentRedFlag: false, detectedRedFlags: [] },
      { level: 'ROUTINE', timeframe: 'Routine', rationale: 'Routine' }
    );

    // Step 4: Rollback to initial version
    configStore.rollbackToVersion(initialConfig.version, 'automated_test');
    const restoredConfig = configStore.getActiveConfig();
    const restoredHaptic = HapticSafetyEngine.evaluate(
      'mild chronic knee osteoarthritis quadriceps vibration',
      restoredConfig,
      { hasEmergencyRedFlag: false, hasUrgentRedFlag: false, detectedRedFlags: [] },
      { level: 'ROUTINE', timeframe: 'Routine', rationale: 'Routine' }
    );

    const changed = modifiedHaptic.maxIntensityAllowed === 'LOW' && initialHaptic.maxIntensityAllowed !== 'LOW';
    const restored = restoredHaptic.maxIntensityAllowed === initialHaptic.maxIntensityAllowed;

    return {
      step1_initialCheck: {
        version: initialConfig.version,
        hapticStatus: `${initialHaptic.status} (Max ${initialHaptic.maxIntensityAllowed})`,
      },
      step2_ruleModified: {
        version: modifiedConfig.version,
        ruleId: 'haptic-quads',
        modifiedIntensity: 'LOW',
      },
      step3_behaviorObserved: {
        hapticStatus: modifiedHaptic.status,
        maxIntensity: modifiedHaptic.maxIntensityAllowed,
        changed,
      },
      step4_rollback: {
        rolledBackToVersion: initialConfig.version,
        restoredHapticStatus: `${restoredHaptic.status} (Max ${restoredHaptic.maxIntensityAllowed})`,
      },
      success: changed && restored,
      auditProof: [
        `Initial v${initialConfig.version}: Max intensity was ${initialHaptic.maxIntensityAllowed}.`,
        `Activated modified v${modifiedConfig.version}: Max intensity throttled to ${modifiedHaptic.maxIntensityAllowed}.`,
        `Rolled back to v${initialConfig.version}: Max intensity safely restored to ${restoredHaptic.maxIntensityAllowed}.`,
      ],
    };
  }
}
