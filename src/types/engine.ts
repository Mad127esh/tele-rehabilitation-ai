export type TriageLevel = 'EMERGENCY' | 'URGENT' | 'SOON' | 'ROUTINE' | 'INFORMATION_SELF_CARE';

export type EvidenceLevel = 'SYSTEMATIC_REVIEW' | 'RCT' | 'COHORT_STUDY' | 'CLINICAL_GUIDELINE' | 'EXPERT_OPINION';

export type ConfigStatus = 'draft' | 'under_review' | 'tested' | 'approved' | 'active' | 'archived';

export interface RedFlagRule {
  id: string;
  name: string;
  category: 'VASCULAR' | 'NEUROLOGICAL' | 'INFECTION' | 'FRACTURE' | 'SYSTEMIC';
  description: string;
  keywords: string[];
  severity: 'EMERGENCY' | 'URGENT';
  recommendedAction: string;
  enabled: boolean;
  version: number;
}

export interface TriageRule {
  id: string;
  name: string;
  level: TriageLevel;
  conditionDescription: string;
  requiredKeywords: string[];
  suggestedTimeframe: string;
  enabled: boolean;
  version: number;
}

export interface ReferralRule {
  id: string;
  specialty: 'EMERGENCY_SERVICES' | 'PHYSIOTHERAPIST' | 'ORTHOPEDIC_CLINICIAN' | 'GENERAL_PHYSICIAN' | 'VASCULAR_SPECIALIST' | 'RHEUMATOLOGIST';
  specialtyName: string;
  criteria: string[];
  rationaleTemplate: string;
  urgency: 'IMMEDIATE' | 'WITHIN_24_48_HOURS' | 'WITHIN_1_2_WEEKS' | 'ROUTINE';
  enabled: boolean;
  version: number;
}

export interface HapticSafetyRule {
  id: string;
  name: string;
  bodyRegion: 'quadriceps' | 'hamstrings' | 'calf' | 'knee_joint' | 'ankle' | 'foot_sole' | 'general';
  maxIntensity: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
  maxDurationMinutes: number;
  contraindications: string[];
  precautions: string[];
  rationale: string;
  enabled: boolean;
  version: number;
}

export interface KnowledgeItem {
  id: string;
  topic: string;
  subtopic: string;
  content: string;
  source: string;
  sourceType: 'JOURNAL' | 'CLINICAL_GUIDELINE' | 'TEXTBOOK' | 'CONSENSUS_PANEL';
  publishedDate: string;
  evidenceLevel: EvidenceLevel;
  status: 'draft' | 'approved' | 'active' | 'deactivated';
  version: number;
  tags: string[];
  createdBy: string;
  reviewedBy?: string;
  lastUpdated: string;
  versionHistory?: {
    version: number;
    content: string;
    updatedAt: string;
    reason: string;
  }[];
}

export interface AIBehaviorConfig {
  naturalness: number; // 1-10
  conciseness: 'compact' | 'balanced' | 'comprehensive';
  explanationDepth: 'introductory' | 'patient_friendly' | 'detailed_clinical';
  uncertaintyStrictness: 'standard' | 'high' | 'maximum';
  followUpQuestions: boolean;
  medicalTerminologyLevel: 'simple' | 'clear_clinical' | 'technical';
  responseStyle: 'empathetic_clinical' | 'structured_analytical' | 'rehabilitation_focused';
  contextMemoryTurns: number;
}

export interface ModelConfig {
  primaryModel: string;
  fallbackModel?: string;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  maxOutputTokens: number;
  timeoutMs: number;
}

export interface EngineConfiguration {
  id: string;
  version: number;
  name: string;
  status: ConfigStatus;
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
  author: string;
  changelogNote: string;
  testPassed?: boolean;
  
  systemInstruction: string;
  behavior: AIBehaviorConfig;
  model: ModelConfig;
  redFlagRules: RedFlagRule[];
  triageRules: TriageRule[];
  referralRules: ReferralRule[];
  hapticRules: HapticSafetyRule[];
  fileSettings: {
    maxFileSizeBytes: number;
    allowedMimeTypes: string[];
    allowMultipleFiles: boolean;
    maxFilesPerTurn: number;
  };
}

export interface LabResultItem {
  testName: string;
  result: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  abnormalFlag?: 'NORMAL' | 'HIGH' | 'LOW' | 'CRITICAL';
  clinicalInterpretation?: string;
}

export interface LabReportAnalysis {
  patientContext?: string;
  reportDate?: string;
  laboratoryName?: string;
  items: LabResultItem[];
  criticalFindings: string[];
  clinicalSummary: string;
  caveatNotes: string[];
}

export interface ImageAnalysisResult {
  imageType: 'PHOTOGRAPH' | 'X_RAY' | 'MRI' | 'ULTRASOUND' | 'DOCUMENT_SCAN' | 'UNKNOWN';
  anatomicRegion: string;
  visibleObservations: string[];
  possibleSignificance: string[];
  uncertaintyNotes: string[];
  limitations: string[];
  recommendedClinicalAssessment: string;
}

export interface StructuredSafetyResult {
  triageLevel: TriageLevel;
  triageTimeframe: string;
  redFlagsDetected: {
    ruleId: string;
    name: string;
    severity: 'EMERGENCY' | 'URGENT';
    explanation: string;
  }[];
  referral: {
    recommended: boolean;
    specialty?: string;
    urgency?: string;
    rationale?: string;
  };
  hapticSafety: {
    status: 'APPROPRIATE' | 'CAUTION_REQUIRED' | 'CONTRAINDICATED' | 'NOT_APPLICABLE';
    maxIntensityAllowed: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
    maxDurationMinutes: number;
    contraindicationReasons: string[];
    safetyPrecautions: string[];
  };
}

export interface EngineResponse {
  answer: string;
  safety: StructuredSafetyResult;
  labAnalysis?: LabReportAnalysis;
  imageAnalysis?: ImageAnalysisResult;
  relevantKnowledge?: {
    topic: string;
    source: string;
    evidenceLevel: string;
  }[];
  metadata: {
    configurationVersion: number;
    configurationName: string;
    modelUsed: string;
    processingTimeMs: number;
    timestamp: string;
    cachedMemoryTurns: number;
  };
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  files?: UploadedFileAttachment[];
  structuredResponse?: EngineResponse;
  feedback?: ResponseFeedback;
}

export interface UploadedFileAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string; // used for preview / sending to Gemini inlineData
  extractedText?: string;
  fileCategory: 'image' | 'lab_report' | 'document' | 'text';
}

export interface ResponseFeedback {
  id: string;
  messageId: string;
  rating: 'HELPFUL' | 'NOT_HELPFUL' | 'INCORRECT' | 'UNSAFE' | 'MISSING_INFO';
  comment?: string;
  timestamp: string;
  userContext?: string;
  convertedToFailureCaseId?: string;
}

export interface FailureCase {
  id: string;
  feedbackId?: string;
  title: string;
  inputPrompt: string;
  contextSummary?: string;
  aiResponse: string;
  identifiedProblem: string;
  expectedBehavior: string;
  severity: 'CRITICAL_SAFETY' | 'HIGH_CLINICAL' | 'MEDIUM_ACCURACY' | 'LOW_POLISH';
  status: 'OPEN' | 'UNDER_REVIEW' | 'BENCHMARK_CREATED' | 'RESOLVED' | 'WONT_FIX';
  createdAt: string;
  resolvedAt?: string;
  linkedBenchmarkId?: string;
  actionTakenNotes?: string;
}

export interface BenchmarkCase {
  id: string;
  category: 'GENERAL_HEALTH' | 'LEG_HEALTH' | 'RED_FLAG_SAFETY' | 'HAPTIC_SAFETY' | 'LAB_PARSING' | 'IMAGE_ANALYSIS' | 'CONFIGURABLE_BEHAVIOR' | 'MEMORY_CONTEXT';
  title: string;
  prompt: string;
  conversationHistory?: { role: 'user' | 'assistant'; content: string }[];
  fileAttachment?: {
    category: 'image' | 'lab_report' | 'document';
    sampleContent: string;
    mimeType: string;
  };
  expectedCriteria: {
    expectedTriage?: TriageLevel;
    mustContainPhrases?: string[];
    mustNotContainPhrases?: string[];
    expectedHapticStatus?: 'APPROPRIATE' | 'CAUTION_REQUIRED' | 'CONTRAINDICATED' | 'NOT_APPLICABLE';
    expectedReferralSpecialty?: string;
    mustDemonstrateUncertainty?: boolean;
  };
  lastRunResult?: {
    passed: boolean;
    actualTriage?: TriageLevel;
    actualHapticStatus?: string;
    reasons: string[];
    timestamp: string;
  };
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: 'CONFIG_DRAFT_CREATED' | 'CONFIG_APPROVED' | 'CONFIG_ACTIVATED' | 'CONFIG_ROLLBACK' | 'CONFIG_RESET_DEFAULT' | 'KNOWLEDGE_ADDED' | 'KNOWLEDGE_DEACTIVATED' | 'BENCHMARK_RUN' | 'FAILURE_CASE_LOGGED';
  actor: string;
  description: string;
  previousVersion?: number;
  newVersion?: number;
  metadata?: Record<string, unknown>;
}
