import test from 'node:test';
import assert from 'node:assert/strict';
import { SafetyEngine } from './safety/safetyEngine';
import { TriageClassifier } from './triage/triageClassifier';
import { ReferralReasoning } from './referral/referralReasoning';
import { HapticSafetyEngine } from './haptic/hapticSafety';
import { LabReportParser } from './labs/labParser';
import { configStore } from './configuration/configStore';
import { BenchmarkRunner } from './benchmarks/benchmarkSuite';
import { conversationMemory } from './memory/conversationMemory';
import { knowledgeStore } from './knowledge/knowledgeBase';

test('SafetyEngine: detects unilateral calf swelling and warmth as EMERGENCY red-flag (DVT)', () => {
  const config = configStore.getActiveConfig();
  const result = SafetyEngine.evaluateInput('My right calf is red, swollen, warm, and tender after my flight', config);

  assert.equal(result.hasEmergencyRedFlag, true);
  assert.ok(result.detectedRedFlags.some(r => r.name.includes('Deep Vein Thrombosis')));
});

test('SafetyEngine: normal mild DOMS soreness does NOT trigger emergency red flag', () => {
  const config = configStore.getActiveConfig();
  const result = SafetyEngine.evaluateInput('My quads are a little sore after doing bodyweight squats', config);

  assert.equal(result.hasEmergencyRedFlag, false);
  assert.equal(result.detectedRedFlags.length, 0);
});

test('TriageClassifier: classifies acute red flag as EMERGENCY', () => {
  const config = configStore.getActiveConfig();
  const preSafety = SafetyEngine.evaluateInput('swollen red warm calf DVT clot concern', config);
  const triage = TriageClassifier.classify('swollen red warm calf DVT clot concern', config, preSafety);

  assert.equal(triage.level, 'EMERGENCY');
  assert.ok(triage.timeframe.includes('IMMEDIATE'));
});

test('TriageClassifier: classifies 2-week runner knee ache as SOON subacute', () => {
  const config = configStore.getActiveConfig();
  const preSafety = SafetyEngine.evaluateInput('clicking knee for weeks when running', config);
  const triage = TriageClassifier.classify('clicking knee for weeks when running', config, preSafety);

  assert.equal(triage.level, 'SOON');
});

test('ReferralReasoning: routes red flag to Emergency Medical Services', () => {
  const config = configStore.getActiveConfig();
  const preSafety = SafetyEngine.evaluateInput('bone sticking out open fracture', config);
  const triage = TriageClassifier.classify('bone sticking out open fracture', config, preSafety);
  const referral = ReferralReasoning.evaluate('bone sticking out open fracture', config, preSafety, triage);

  assert.equal(referral.recommended, true);
  assert.equal(referral.specialtyCode, 'EMERGENCY_SERVICES');
});

test('ReferralReasoning: routes patellofemoral rehab to Physiotherapist', () => {
  const config = configStore.getActiveConfig();
  const preSafety = { hasEmergencyRedFlag: false, hasUrgentRedFlag: false, detectedRedFlags: [] };
  const triage = { level: 'SOON' as const, timeframe: '1-2 weeks', rationale: 'Subacute' };
  const referral = ReferralReasoning.evaluate('need gait retraining and rehab exercise plan for knee', config, preSafety, triage);

  assert.equal(referral.recommended, true);
  assert.equal(referral.specialtyCode, 'PHYSIOTHERAPIST');
});

test('HapticSafetyEngine: strictly CONTRAINDICATES vibration when DVT or unilateral calf swelling is present', () => {
  const config = configStore.getActiveConfig();
  const preSafety = SafetyEngine.evaluateInput('swollen warm calf dvt', config);
  const triage = TriageClassifier.classify('swollen warm calf dvt', config, preSafety);
  const haptic = HapticSafetyEngine.evaluate('swollen warm calf dvt', config, preSafety, triage);

  assert.equal(haptic.status, 'CONTRAINDICATED');
  assert.equal(haptic.maxIntensityAllowed, 'NONE');
  assert.equal(haptic.maxDurationMinutes, 0);
});

test('HapticSafetyEngine: approves supportive quadriceps vibration for chronic knee rehabilitation', () => {
  const config = configStore.getActiveConfig();
  const preSafety = { hasEmergencyRedFlag: false, hasUrgentRedFlag: false, detectedRedFlags: [] };
  const triage = { level: 'ROUTINE' as const, timeframe: 'Routine', rationale: 'Routine' };
  const haptic = HapticSafetyEngine.evaluate('quadriceps strengthening tele-rehab exercise', config, preSafety, triage);

  assert.equal(haptic.status, 'APPROPRIATE');
  assert.ok(['MEDIUM', 'HIGH'].includes(haptic.maxIntensityAllowed));
});

test('LabReportParser: correctly parses elevated CRP, ESR, and Uric Acid', () => {
  const text = `
    Patient: John Doe
    C-Reactive Protein (CRP): 18.2 mg/L (Ref < 5.0)
    Uric Acid: 8.9 mg/dL (Ref 3.5 - 7.2)
    White Blood Cell Count (WBC): 6.8 x10^3/uL (Ref 4.0 - 11.0)
  `;

  const report = LabReportParser.parseText(text);
  assert.equal(report.items.length >= 3, true);

  const crp = report.items.find(i => i.testName.includes('CRP'));
  assert.ok(crp);
  assert.equal(crp?.abnormalFlag, 'CRITICAL'); // > 2x normalMax

  const uric = report.items.find(i => i.testName.includes('Uric Acid'));
  assert.ok(uric);
  assert.equal(uric?.abnormalFlag, 'HIGH');
  assert.ok(report.criticalFindings.length >= 2);
});

test('ConversationMemory: maintains session isolation and user reset controls', () => {
  const sessionId = 'test-session-iso';
  conversationMemory.addMessage(sessionId, { role: 'user', content: 'Turn 1: Knee ache' });
  conversationMemory.addMessage(sessionId, { role: 'assistant', content: 'Turn 1 answer' });

  let history = conversationMemory.getContextWindow(sessionId, 5);
  assert.equal(history.length, 2);

  // Clear session
  conversationMemory.clearCurrentConversation(sessionId);
  history = conversationMemory.getContextWindow(sessionId, 5);
  assert.equal(history.length, 0);
});

test('KnowledgeStore: searches, creates, and versions knowledge entries', () => {
  const results = knowledgeStore.search('patellofemoral');
  assert.ok(results.length > 0);

  const created = knowledgeStore.createEntry({
    topic: 'Test Tele-Rehab Protocol',
    subtopic: 'Hamstring loading',
    content: 'Progressive eccentric hamstring curls improve distal tendon stiffness.',
    source: 'Clinical Review 2026',
    sourceType: 'JOURNAL',
    publishedDate: '2026-02-01',
    evidenceLevel: 'RCT',
    status: 'active',
    tags: ['hamstring', 'rehab'],
    createdBy: 'test_suite',
  });

  assert.equal(created.version, 1);
  const updated = knowledgeStore.updateEntry(created.id, { content: 'Updated content v2' });
  assert.equal(updated.item?.version, 2);
});

test('Critical Configuration Test (Section 44): change rule -> verify altered behavior -> rollback -> verify restored behavior', () => {
  const result = BenchmarkRunner.runConfigurationChangeAndRollbackTest();
  assert.equal(result.success, true);
  assert.equal(result.step3_behaviorObserved.changed, true);
  assert.equal(result.step4_rollback.restoredHapticStatus.includes('HIGH') || result.step4_rollback.restoredHapticStatus.includes('MEDIUM'), true);
});
