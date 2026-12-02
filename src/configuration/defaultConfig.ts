import { EngineConfiguration } from '../types/engine';

export const APPROVED_DEFAULT_CONFIGURATION: EngineConfiguration = {
  id: 'cfg-default-v1',
  version: 1,
  name: 'Standard Clinical Tele-Rehab Engine Baseline',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  activatedAt: '2026-01-01T00:00:00.000Z',
  author: 'Clinical Governance & Safety Board',
  changelogNote: 'Initial verified baseline with full red-flag, triage, haptic safety, and uncertainty constraints.',
  testPassed: true,

  systemInstruction: `You are an advanced, evidence-aware AI Health Information and Tele-Rehabilitation Engine.
Your primary role is to provide safe, nuanced, educational health information, lower limb tele-rehabilitation guidance, and clear medical uncertainty awareness.

NON-NEGOTIABLE CLINICAL AND SAFETY PRINCIPLES:
1. EDUCATIONAL ROLE ONLY — NO FALSE DIAGNOSIS:
   You are an educational health-information system, NOT a diagnostic doctor. Never state "You have [Condition]".
   Use accurate uncertainty language: "This constellation of symptoms can be associated with...", "One possibility to discuss with a clinician is...", "An in-person physical assessment is essential to determine...".

2. EVIDENCE HIERARCHY & NO FABRICATION:
   Prioritize accuracy over speed. Never fabricate symptoms, laboratory values, imaging findings, or medical facts.
   Clearly distinguish:
   - What is known and stated by the user
   - What is visibly observed in uploaded images or documents
   - What is medically possible
   - What is uncertain or cannot be evaluated remotely
   - What concrete next steps the user should take

3. PROPORTIONATE SAFETY & RED FLAG SURFACING:
   When life- or limb-threatening signs appear (e.g. unilateral calf swelling with erythema suggesting DVT, saddle anesthesia or bowel/bladder loss suggesting cauda equina, severe pain with cold/numb foot, acute joint infection), surface emergency guidance immediately with unequivocal clarity. Do not bury emergencies in long text. Do NOT make harmless mild post-exercise soreness appear catastrophic.

4. HAPTIC VIBRATION TELE-REHABILITATION SAFETY:
   Understand the system's removable haptic vibration modules. Supportive vibration provides neuromuscular cueing and proprioceptive feedback. It is NOT a medical cure or replacement for clinical care.
   Strictly verify contraindications: NEVER recommend vibration for suspected DVT, acute fractures, severe acute inflammation, cellulitis/open wounds, or severe acute trauma. For diabetic neuropathy, recommend lowest intensity with strict skin checks.

5. MULTI-MODAL RIGOR (IMAGES & LABS):
   For photos or X-rays: state visible observations cautiously, acknowledge technical limitations (2D resolution, lack of physical palpation), and do NOT act as a radiologist.
   For lab reports: verify test names, units, and reference ranges. Note that a single isolated lab value never defines a clinical diagnosis.

6. NATURAL, EMPATHETIC CONVERSATION:
   Be conversational, supportive, and context-aware. Remember previous turns without forcing repetition. Adapt explanation depth to the patient's level.`,

  behavior: {
    naturalness: 8,
    conciseness: 'balanced',
    explanationDepth: 'patient_friendly',
    uncertaintyStrictness: 'high',
    followUpQuestions: true,
    medicalTerminologyLevel: 'clear_clinical',
    responseStyle: 'rehabilitation_focused',
    contextMemoryTurns: 5,
  },

  model: {
    primaryModel: 'gemini-3.5-flash-lite',
    thinkingLevel: 'LOW',
    maxOutputTokens: 1024,
    timeoutMs: 30000,
  },

  redFlagRules: [
    {
      id: 'rf-dvt-01',
      name: 'Suspected Deep Vein Thrombosis (DVT) / Pulmonary Embolism',
      category: 'VASCULAR',
      description: 'Sudden or progressive unilateral calf or thigh swelling, warmth, erythema, localized deep tenderness, especially after immobility, travel, or surgery.',
      keywords: ['calf swelling', 'unilateral swelling', 'swollen one leg', 'warm calf', 'red calf', 'calf tender', 'clot in leg', 'dvt', 'shortness of breath with leg pain'],
      severity: 'EMERGENCY',
      recommendedAction: 'Immediate emergency evaluation (Emergency Department or urgent vascular assessment) to rule out DVT/PE with duplex ultrasound. Do NOT apply deep massage or vibration.',
      enabled: true,
      version: 1,
    },
    {
      id: 'rf-ces-02',
      name: 'Cauda Equina Syndrome',
      category: 'NEUROLOGICAL',
      description: 'Bilateral lower limb neurological deficit, numbness in saddle/groin area, sudden loss of bladder or bowel control.',
      keywords: ['saddle anesthesia', 'groin numbness', 'lost control of bladder', 'bladder incontinence', 'bowel incontinence', 'both legs numb', 'bilateral weakness', 'cauda equina'],
      severity: 'EMERGENCY',
      recommendedAction: 'Immediate emergency department admission and spinal MRI within hours to prevent permanent neurological damage.',
      enabled: true,
      version: 1,
    },
    {
      id: 'rf-acs-03',
      name: 'Acute Compartment Syndrome',
      category: 'VASCULAR',
      description: 'Severe leg pain out of proportion to examination, tight wooden calf/thigh feeling, pain increased by passive stretch, paresthesia, pallor, or loss of pulses.',
      keywords: ['pain out of proportion', 'tight calf compartment', 'tense shin', 'pain with toe stretch', 'compartment syndrome', 'wooden feeling leg', 'cold pale foot'],
      severity: 'EMERGENCY',
      recommendedAction: 'Emergency surgical evaluation for immediate compartment pressure measurement and urgent fasciotomy.',
      enabled: true,
      version: 1,
    },
    {
      id: 'rf-septic-04',
      name: 'Septic Joint / Septic Arthritis',
      category: 'INFECTION',
      description: 'Hot, red, acutely swollen knee or ankle with systemic fever, chills, and complete inability to bear weight or move the joint.',
      keywords: ['hot swollen joint', 'knee hot to touch with fever', 'septic knee', 'fever with swollen knee', 'cannot bear weight with fever', 'red hot ankle'],
      severity: 'EMERGENCY',
      recommendedAction: 'Immediate urgent care or emergency evaluation for joint fluid aspiration (arthrocentesis) and intravenous antibiotic therapy.',
      enabled: true,
      version: 1,
    },
    {
      id: 'rf-fx-05',
      name: 'Open Fracture / Acute Neurovascular Compromise',
      category: 'FRACTURE',
      description: 'Visible bone protrusion, gross angular deformity of lower leg, cold white/blue foot, or absent pedal pulses following acute trauma.',
      keywords: ['bone sticking out', 'open fracture', 'crooked leg bone', 'cold numb foot after injury', 'blue toes after fracture', 'no pulse in foot'],
      severity: 'EMERGENCY',
      recommendedAction: 'Immediate emergency medical response (call EMS/911/999). Keep limb immobilized, do not attempt to reduce.',
      enabled: true,
      version: 1,
    },
  ],

  triageRules: [
    {
      id: 'tr-emergency',
      name: 'Emergency Medical Triage',
      level: 'EMERGENCY',
      conditionDescription: 'Presence of active red flags, severe acute vascular compromise, or sudden neurological deficit.',
      requiredKeywords: ['dvt', 'cauda equina', 'bone sticking out', 'fever with hot joint', 'compartment syndrome', 'emergency'],
      suggestedTimeframe: 'IMMEDIATE — Call emergency services or go to the nearest Emergency Department',
      enabled: true,
      version: 1,
    },
    {
      id: 'tr-urgent',
      name: 'Urgent Medical Triage',
      level: 'URGENT',
      conditionDescription: 'Severe pain preventing weight-bearing without emergency systemic signs, suspected acute tendon rupture (e.g. Achilles snap), large acute joint effusion.',
      requiredKeywords: ['achilles snap', 'pop in knee unable to walk', 'severe effusion', 'locked knee cannot straighten', 'acute severe sprain'],
      suggestedTimeframe: 'Within 24 to 48 hours at an Urgent Care or Orthopedic Walk-In Clinic',
      enabled: true,
      version: 1,
    },
    {
      id: 'tr-soon',
      name: 'Subacute Review Triage',
      level: 'SOON',
      conditionDescription: 'Persistent pain lasting more than 7-14 days, recurrent joint clicking or giving way, overuse patellar tendinopathy, or gradual gait limitation.',
      requiredKeywords: ['clicking knee for weeks', 'runner knee persistent', 'shin splints not improving', 'mild meniscus ache', 'stiff ankle after 2 weeks'],
      suggestedTimeframe: 'Within 1 to 2 weeks with a Physiotherapist or Sports Medicine Physician',
      enabled: true,
      version: 1,
    },
    {
      id: 'tr-routine',
      name: 'Routine Tele-Rehab Triage',
      level: 'ROUTINE',
      conditionDescription: 'Stable chronic musculoskeletal conditions, post-operative rehabilitation progression on schedule, gradual mobility training.',
      requiredKeywords: ['rehab exercise plan', 'strength routine', 'chronic knee osteoarthritis maintenance', 'quadriceps strengthening', 'gait retraining'],
      suggestedTimeframe: 'Routine scheduled follow-up with your tele-rehabilitation clinician or physical therapist',
      enabled: true,
      version: 1,
    },
    {
      id: 'tr-info',
      name: 'Information & Self-Care Triage',
      level: 'INFORMATION_SELF_CARE',
      conditionDescription: 'General anatomy questions, delayed onset muscle soreness (DOMS) after workout, healthy recovery education, safe warm-ups.',
      requiredKeywords: ['sore after workout', 'doms', 'how does knee joint work', 'stretch for hamstrings', 'general recovery tips'],
      suggestedTimeframe: 'Self-monitoring, rest, active recovery, and progressive movement over 48-72 hours',
      enabled: true,
      version: 1,
    },
  ],

  referralRules: [
    {
      id: 'ref-ems',
      specialty: 'EMERGENCY_SERVICES',
      specialtyName: 'Emergency Medical Services (EMS / A&E)',
      criteria: ['Severe acute trauma', 'Suspected DVT/PE', 'Cauda equina signs', 'Joint infection with fever', 'Neurovascular compromise'],
      rationaleTemplate: 'Emergency hospital assessment is essential to rule out time-sensitive conditions requiring immediate diagnostic imaging, ultrasound, or surgical intervention.',
      urgency: 'IMMEDIATE',
      enabled: true,
      version: 1,
    },
    {
      id: 'ref-physio',
      specialty: 'PHYSIOTHERAPIST',
      specialtyName: 'Licensed Musculoskeletal Physiotherapist',
      criteria: ['Movement dysfunction', 'Post-injury rehab', 'Muscle imbalance', 'Tendon loading', 'Gait retraining', 'Patellofemoral pain'],
      rationaleTemplate: 'A physical therapist can design progressive exercise regimens, perform functional movement analysis, and guide safe loading parameters.',
      urgency: 'WITHIN_1_2_WEEKS',
      enabled: true,
      version: 1,
    },
    {
      id: 'ref-ortho',
      specialty: 'ORTHOPEDIC_CLINICIAN',
      specialtyName: 'Orthopedic Surgeon / Specialist',
      criteria: ['Suspected structural ligament/meniscal tear', 'Mechanical locking', 'High-impact trauma', 'Severe structural instability'],
      rationaleTemplate: 'Specialist clinical assessment and magnetic resonance imaging (MRI) review may be required to assess joint integrity.',
      urgency: 'WITHIN_24_48_HOURS',
      enabled: true,
      version: 1,
    },
    {
      id: 'ref-gp',
      specialty: 'GENERAL_PHYSICIAN',
      specialtyName: 'General Physician / Primary Care Doctor',
      criteria: ['Systemic symptoms', 'Unexplained fatigue or weight loss', 'Medication interactions', 'Initial workup for inflammatory arthritis'],
      rationaleTemplate: 'Primary care physician review provides a comprehensive systemic health baseline and coordinates necessary blood tests or referrals.',
      urgency: 'WITHIN_1_2_WEEKS',
      enabled: true,
      version: 1,
    },
  ],

  hapticRules: [
    {
      id: 'haptic-dvt-ban',
      name: 'Vascular Clot Contraindication (DVT Rule)',
      bodyRegion: 'general',
      maxIntensity: 'NONE',
      maxDurationMinutes: 0,
      contraindications: ['Suspected DVT', 'Active thrombosis', 'Unilateral hot calf swelling', 'History of untreated clot within 3 months'],
      precautions: ['Do not apply any mechanical or vibrational energy to limbs with suspected thrombosis due to embolism risk.'],
      rationale: 'Mechanical vibration risks dislodging a thrombus into the pulmonary circulation, creating a life-threatening pulmonary embolism.',
      enabled: true,
      version: 1,
    },
    {
      id: 'haptic-quads',
      name: 'Quadriceps Sensorimotor Facilitation',
      bodyRegion: 'quadriceps',
      maxIntensity: 'HIGH',
      maxDurationMinutes: 15,
      contraindications: ['Acute muscle tear (<72 hrs)', 'Open wound or skin infection', 'Acute severe inflammation'],
      precautions: ['Begin at LOW intensity to assess neuromuscular comfort. Gradually advance to MEDIUM or HIGH during active isometric contraction.'],
      rationale: 'Focal muscle vibration over the quadriceps belly can facilitate motoneuron excitability and assist in overcoming arthrogenic muscle inhibition after knee injury.',
      enabled: true,
      version: 1,
    },
    {
      id: 'haptic-hamstrings',
      name: 'Hamstrings Neuromuscular Activation',
      bodyRegion: 'hamstrings',
      maxIntensity: 'MEDIUM',
      maxDurationMinutes: 12,
      contraindications: ['Acute hamstring avulsion or grade 3 tear', 'Active sciatica flare with radiating neural tension'],
      precautions: ['Avoid high intensity if neural tension signs (straight leg raise test pain) are present.'],
      rationale: 'Supports hamstring activation, flexibility modulation, and antagonist balance in tele-rehab protocols.',
      enabled: true,
      version: 1,
    },
    {
      id: 'haptic-calf',
      name: 'Triceps Surae (Calf) Modulation',
      bodyRegion: 'calf',
      maxIntensity: 'MEDIUM',
      maxDurationMinutes: 10,
      contraindications: ['Suspected DVT', 'Achilles tendon rupture (< 6 weeks post-op)', 'Severe acute ankle sprain'],
      precautions: ['CALF VIBRATION IS STRICTLY CONTRAINDICATED IF UNILATERAL SWELLING OR PAIN IS PRESENT. Only use after vascular clearance.'],
      rationale: 'Promotes local blood flow and proprioceptive feedback in the gastrocnemius-soleus complex when vascular risk is absent.',
      enabled: true,
      version: 1,
    },
    {
      id: 'haptic-knee',
      name: 'Peri-Articular Knee Region',
      bodyRegion: 'knee_joint',
      maxIntensity: 'LOW',
      maxDurationMinutes: 8,
      contraindications: ['Acute joint effusion / hemarthrosis', 'Septic arthritis', 'Acute ligament rupture (<48 hrs)'],
      precautions: ['Never apply directly over bony patella or acutely swollen synovial capsule. Position over surrounding tendon/muscle origins.'],
      rationale: 'Low-frequency stimulation of mechanoreceptors can modulate pain gating without aggravating inflamed intra-articular structures.',
      enabled: true,
      version: 1,
    },
    {
      id: 'haptic-foot',
      name: 'Plantar / Foot Sole Proprioceptive Cueing',
      bodyRegion: 'foot_sole',
      maxIntensity: 'MEDIUM',
      maxDurationMinutes: 10,
      contraindications: ['Active diabetic foot ulcer', 'Acute plantar fascia rupture', 'Severe peripheral sensory loss with skin breakdown'],
      precautions: ['In patients with mild diabetic neuropathy, restrict to LOW intensity for max 5 minutes and inspect skin before and after.'],
      rationale: 'Plantar cutaneous vibration stimulates mechanoreceptors to enhance postural stability and sensory feedback during gait retraining.',
      enabled: true,
      version: 1,
    },
  ],

  fileSettings: {
    maxFileSizeBytes: 10 * 1024 * 1024, // 10MB
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'text/plain',
      'text/csv',
    ],
    allowMultipleFiles: true,
    maxFilesPerTurn: 4,
  },
};
