export type IntentType =
  | 'CASUAL'
  | 'LEG_ANATOMY'
  | 'SYMPTOMS'
  | 'MEDICAL_IMAGE'
  | 'MEDICAL_REPORT'
  | 'HAPTIC_DEVICE'
  | 'FOLLOW_UP'
  | 'HEALTHCARE_SEARCH'
  | 'EMERGENCY'
  | 'GENERAL_HEALTH'
  | 'OTHER';

export type ProcessingLevel = 'LEVEL_1_INSTANT' | 'LEVEL_2_FAST' | 'LEVEL_3_DEEP';

export type TriageLevel =
  | 'INFORMATION_SELF_CARE'
  | 'PROFESSIONAL_REVIEW'
  | 'URGENT'
  | 'EMERGENCY';

export type HapticSafetyStatus =
  | 'APPROPRIATE'
  | 'NOT_APPROPRIATE'
  | 'UNCERTAIN'
  | 'NOT_RELEVANT';

export interface RouteDecision {
  intent: IntentType;
  level: ProcessingLevel;
  hasImage: boolean;
  requiresModel: boolean;
  reason: string;
}

export interface SafetyScreeningResult {
  isEmergency: boolean;
  isUrgent: boolean;
  redFlagsDetected: string[];
  contraindicationsDetected: string[];
  triageLevel: TriageLevel;
  urgentGuidance?: string;
}

export interface HapticEvaluation {
  status: HapticSafetyStatus;
  area?: string;
  intensity?: string;
  duration?: string;
  precautions: string[];
  whenToStop: string[];
  summary: string;
}

export interface StructuredSections {
  understanding?: string;
  possibleExplanations?: string[];
  safetyCheck?: string;
  whatYouCanDoNow?: string[];
  hapticGuidance?: string;
  professionalCare?: string;
  imageObservations?: string[];
  imagePossibleInterpretation?: string;
  imageCannotDetermine?: string[];
  recommendedNextStep?: string;
}

export interface RehabCareAIResponse {
  answer: string;
  intent: IntentType;
  processingLevel: ProcessingLevel;
  sections: StructuredSections;
  safety: {
    triageLevel: TriageLevel;
    warningSigns?: string[];
    referralRecommended: boolean;
  };
  followUp?: {
    question?: string;
    required: boolean;
  };
  haptic?: {
    status: HapticSafetyStatus;
    area?: string;
    intensity?: string;
    duration?: string;
    precautions?: string[];
    whenToStop?: string[];
  };
  imageAnalysis?: {
    available: boolean;
    observations?: string[];
    limitations?: string[];
  };
  healthcareSearch?: {
    required: boolean;
    specialty?: string;
    urgency?: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
    promptMessage?: string;
  };
  memorySnapshot?: ConversationMemoryState;
  metadata: {
    processingTimeMs: number;
    routerTimeMs?: number;
    safetyTimeMs?: number;
    aiTimeMs?: number;
    imageTimeMs?: number;
    model?: string;
  };
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
  intent?: IntentType;
  timestamp: number;
}

export interface ConversationMemoryState {
  bodyArea?: string;
  side?: 'left' | 'right' | 'both' | 'unspecified';
  duration?: string;
  severity?: string;
  symptoms: string[];
  medicalConditions: string[];
  redFlags: string[];
  hapticAsked: boolean;
  lastSuggestedSpecialty?: string;
  turnCount: number;
}

export interface AIErrorPayload {
  code:
    | 'QUOTA_EXCEEDED'
    | 'PROVIDER_UNAVAILABLE'
    | 'TIMEOUT'
    | 'NETWORK_FAILURE'
    | 'INVALID_CONFIG'
    | 'INVALID_IMAGE'
    | 'VALIDATION_ERROR';
  status: number;
  title: string;
  message: string;
  retryable: boolean;
}
