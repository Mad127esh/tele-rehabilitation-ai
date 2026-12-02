import { configStore } from '../configuration/configStore';
import { SafetyEngine } from '../safety/safetyEngine';
import { TriageClassifier } from '../triage/triageClassifier';
import { ReferralReasoning } from '../referral/referralReasoning';
import { HapticSafetyEngine } from '../haptic/hapticSafety';
import { LabReportParser } from '../labs/labParser';
import { knowledgeStore } from '../knowledge/knowledgeBase';
import { conversationMemory } from '../memory/conversationMemory';
import { geminiProvider } from './providers/geminiProvider';
import {
  EngineResponse,
  UploadedFileAttachment,
  LabReportAnalysis,
  ImageAnalysisResult,
  StructuredSafetyResult,
} from '../types/engine';

export interface OrchestrationInput {
  sessionId: string;
  userMessage: string;
  files?: UploadedFileAttachment[];
  customBehaviorOverrides?: Record<string, unknown>;
}

export class HealthEngineOrchestrator {
  public static async process(input: OrchestrationInput): Promise<EngineResponse> {
    const startTime = Date.now();
    const activeConfig = configStore.getActiveConfig();

    // ==========================================
    // FAST PATH FOR SIMPLE CASUAL MESSAGES
    // ==========================================
    const casualMessage = input.userMessage.trim().toLowerCase();

    const isSimpleCasualMessage =
      /^(hi|hello|hey|hii|hiii|good morning|good afternoon|good evening|thanks|thank you|thankyou|bye|goodbye)[!. ]*$/.test(
        casualMessage
      );

    if (isSimpleCasualMessage) {
      const casualResponses: Record<string, string> = {
        hi: 'Hello! How can I help you today?',
        hello: 'Hello! How can I help you today?',
        hey: 'Hey! How can I help you today?',
        hii: 'Hello! How can I help you today?',
        hiii: 'Hello! How can I help you today?',
        'good morning': 'Good morning! How can I help you today?',
        'good afternoon': 'Good afternoon! How can I help you today?',
        'good evening': 'Good evening! How can I help you today?',
        thanks: "You're welcome! How can I help you?",
        'thank you': "You're welcome! How can I help you?",
        thankyou: "You're welcome! How can I help you?",
        bye: 'Goodbye! Take care.',
        goodbye: 'Goodbye! Take care.',
      };

      return {
        answer:
          casualResponses[casualMessage] ||
          'Hello! How can I help you today?',

        safety: {
          triageLevel: 'ROUTINE',
          triageTimeframe: 'SELF_CARE',
          redFlagsDetected: [],

          referral: {
            recommended: false,
          },

          hapticSafety: {
            status: 'NOT_APPLICABLE',
            maxIntensityAllowed: 'NONE',
            maxDurationMinutes: 0,
            contraindicationReasons: [],
            safetyPrecautions: [],
          },
        },

        metadata: {
          configurationVersion: activeConfig.version,
          configurationName: activeConfig.name,
          modelUsed: 'local-casual-response',
          processingTimeMs: Date.now() - startTime,
          timestamp: new Date().toISOString(),
          cachedMemoryTurns: 0,
        },
      };
    }

    // ==========================================
    // 1. GATHER FILE INFORMATION
    // ==========================================

    const files = input.files || [];

    const fileDescriptions = files.map(
      f =>
        `[Attached File: ${f.name} (${f.mimeType})] ${
          f.extractedText || ''
        }`
    );

    // ==========================================
    // 2. PRE-CHECK INDEPENDENT SAFETY LAYER
    // ==========================================

    const preSafety = SafetyEngine.evaluateInput(
      input.userMessage,
      activeConfig,
      fileDescriptions
    );

    // ==========================================
    // 3. TRIAGE CLASSIFICATION
    // ==========================================

    const triage = TriageClassifier.classify(
      input.userMessage,
      activeConfig,
      preSafety
    );

    // ==========================================
    // 4. REFERRAL REASONING
    // ==========================================

    const referral = ReferralReasoning.evaluate(
      input.userMessage,
      activeConfig,
      preSafety,
      triage
    );

    // ==========================================
    // 5. HAPTIC SAFETY ASSESSMENT
    // ==========================================

    const haptic = HapticSafetyEngine.evaluate(
      input.userMessage,
      activeConfig,
      preSafety,
      triage
    );

    // ==========================================
    // 6. LAB REPORT PROCESSING
    // ==========================================

    let labAnalysis: LabReportAnalysis | undefined;

    const isLabContext =
      files.some(
        f =>
          f.fileCategory === 'lab_report' ||
          f.name.toLowerCase().includes('lab') ||
          f.name.toLowerCase().includes('blood')
      ) ||
      input.userMessage.toLowerCase().includes('blood test') ||
      input.userMessage.toLowerCase().includes('lab report') ||
      input.userMessage.toLowerCase().includes('crp') ||
      input.userMessage.toLowerCase().includes('esr') ||
      input.userMessage.toLowerCase().includes('uric acid');

    if (isLabContext) {
      const combinedLabText = `${input.userMessage}\n${files
        .map(f => f.extractedText || '')
        .join('\n')}`;

      labAnalysis = LabReportParser.parseText(combinedLabText);
    }

    // ==========================================
    // 7. IMAGE ANALYSIS PREPARATION
    // ==========================================

    let imageAnalysis: ImageAnalysisResult | undefined;

    const imageFiles = files.filter(f =>
      f.mimeType.startsWith('image/')
    );

    if (imageFiles.length > 0) {
      const isXray =
        imageFiles.some(
          f =>
            f.name.toLowerCase().includes('xray') ||
            f.name.toLowerCase().includes('x-ray') ||
            f.name.toLowerCase().includes('rad')
        ) ||
        input.userMessage.toLowerCase().includes('x-ray') ||
        input.userMessage.toLowerCase().includes('xray');

      imageAnalysis = {
        imageType: isXray ? 'X_RAY' : 'PHOTOGRAPH',

        anatomicRegion: input.userMessage
          .toLowerCase()
          .includes('knee')
          ? 'Knee Joint'
          : input.userMessage
              .toLowerCase()
              .includes('ankle')
            ? 'Ankle / Foot'
            : 'Lower Limb Region',

        visibleObservations: [
          'Visual analysis performed with cautious educational boundaries.',
          'Two-dimensional resolution limitations apply; palpation, range-of-motion, and clinical tests cannot be conducted remotely.',
        ],

        possibleSignificance: [
          'Visible features must be correlated with localized tenderness, mechanism of injury, and clinical history.',
        ],

        uncertaintyNotes: [
          'Uncertainty Notice: Remote visual analysis cannot rule out occult bony injury, intra-articular pathology, or soft tissue tears.',
          'Radiological images require verified DICOM viewer calibration and certified radiologist interpretation.',
        ],

        limitations: [
          'Resolution, angle, lighting, and lack of dynamic weight-bearing views limit diagnostic utility.',
        ],

        recommendedClinicalAssessment: referral.recommended
          ? `${referral.specialty} consultation is advised.`
          : 'Clinical correlation with an in-person healthcare provider.',
      };
    }

    // ==========================================
    // 8. QUERY EVIDENCE-BASED KNOWLEDGE STORE
    // ==========================================

    const relevantKnowledgeItems = knowledgeStore.search(
      `${input.userMessage} ${triage.level}`
    );

    const knowledgeSnippets = relevantKnowledgeItems
      .slice(0, 3)
      .map(
        k =>
          `[Evidence ${k.evidenceLevel} - ${k.source}]: ${k.content}`
      )
      .join('\n');

    // ==========================================
    // 9. FETCH CONVERSATION HISTORY
    // ==========================================

    const history = conversationMemory.getContextWindow(
      input.sessionId,
      activeConfig.behavior.contextMemoryTurns
    );

    // ==========================================
    // 10. CONSTRUCT DYNAMIC PROMPT
    // ==========================================

    const behaviorInstructions = `
ACTIVE ENGINE BEHAVIOR SETTINGS (Config v${activeConfig.version}):
- Naturalness: ${activeConfig.behavior.naturalness}/10 (Speak conversationally, warmly, and naturally. Acknowledge user details seamlessly).
- Conciseness: ${activeConfig.behavior.conciseness} (Do NOT bloat response with unnecessary robotic sections unless clinically relevant).
- Explanation Depth: ${activeConfig.behavior.explanationDepth}.
- Medical Terminology: ${activeConfig.behavior.medicalTerminologyLevel}.
- Uncertainty Strictness: ${activeConfig.behavior.uncertaintyStrictness} (Always declare medical uncertainty; never pretend to diagnose).
- Response Style: ${activeConfig.behavior.responseStyle}.
- Follow-up Questions: ${
      activeConfig.behavior.followUpQuestions
        ? 'Ask 1-2 helpful clarifying clinical questions at the end if needed'
        : 'Do not ask follow-up questions'
    }.

ACTIVE CLINICAL TRIAGE DETERMINATION:
- Current Triage Level: ${triage.level}
- Timeframe: ${triage.timeframe}
- Triage Rationale: ${triage.rationale}
${
  preSafety.hasEmergencyRedFlag
    ? `CRITICAL EMERGENCY ALERT: ${preSafety.criticalEmergencyNotice}`
    : ''
}

ACTIVE HAPTIC TELE-REHABILITATION STATUS:
- Status: ${haptic.status}
- Max Allowed Intensity: ${haptic.maxIntensityAllowed}
- Max Duration: ${haptic.maxDurationMinutes} minutes
- Contraindications: ${
      haptic.contraindicationReasons.join(', ') || 'None flagged'
    }
- Safety Precautions: ${
      haptic.safetyPrecautions.join(', ') || 'Standard monitoring'
    }

RELEVANT CLINICAL EVIDENCE:
${
  knowledgeSnippets ||
  'Standard musculoskeletal rehabilitation clinical guidelines.'
}
`;

    // ==========================================
    // 11. PREPARE GEMINI CONTENTS
    // ==========================================

    const geminiContents: any[] = [];

    // Add previous conversation turns
    for (const msg of history) {
      if (msg.role === 'user') {
        geminiContents.push({
          role: 'user',
          parts: [{ text: msg.content }],
        });
      } else if (msg.role === 'assistant') {
        geminiContents.push({
          role: 'model',
          parts: [
            {
              text:
                msg.structuredResponse?.answer ||
                msg.content,
            },
          ],
        });
      }
    }

    // Prepare current user message
    const currentParts: any[] = [];

    currentParts.push({
      text: input.userMessage,
    });

    // Add image data
    for (const img of imageFiles) {
      if (img.base64Data) {
        const cleanBase64 = img.base64Data.replace(
          /^data:[a-zA-Z0-9/]+;base64,/,
          ''
        );

        currentParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: cleanBase64,
          },
        });
      }
    }

    geminiContents.push({
      role: 'user',
      parts: currentParts,
    });

    // ==========================================
    // 12. INVOKE GEMINI PROVIDER
    // ==========================================

    console.log('[Gemini] Model selected:', activeConfig.model.primaryModel);

    const geminiCallStart = Date.now();

    const providerResponse = await geminiProvider.generate({
      model:
        activeConfig.model.primaryModel ||
        'gemini-3.6-flash',

      systemInstruction:
        `${activeConfig.systemInstruction}\n\n${behaviorInstructions}`,

      thinkingLevel:
        activeConfig.model.thinkingLevel ||
        'LOW',

      maxOutputTokens:
        activeConfig.model.maxOutputTokens ||
        512,

      contents: geminiContents,
    });

    console.log(
      `[Timing] Gemini generate: ${Date.now() - geminiCallStart} ms`
    );

    let finalAnswer = providerResponse.text;

    // ==========================================
    // 13. SAFETY POST-VALIDATION
    // ==========================================

    const safetyValidation =
      SafetyEngine.validateResponse(
        finalAnswer,
        preSafety
      );

    if (
      !safetyValidation.isValid &&
      safetyValidation.safetyAddendum
    ) {
      finalAnswer =
        `${finalAnswer}${safetyValidation.safetyAddendum}`;
    }

    // ==========================================
    // 14. BUILD STRUCTURED SAFETY RESULT
    // ==========================================

    const safetyResult: StructuredSafetyResult = {
      triageLevel: triage.level,
      triageTimeframe: triage.timeframe,

      redFlagsDetected:
        preSafety.detectedRedFlags,

      referral: {
        recommended:
          referral.recommended,

        specialty:
          referral.specialty,

        urgency:
          referral.urgency,

        rationale:
          referral.rationale,
      },

      hapticSafety: {
        status:
          haptic.status,

        maxIntensityAllowed:
          haptic.maxIntensityAllowed,

        maxDurationMinutes:
          haptic.maxDurationMinutes,

        contraindicationReasons:
          haptic.contraindicationReasons,

        safetyPrecautions:
          haptic.safetyPrecautions,
      },
    };

    // ==========================================
    // 15. BUILD FINAL ENGINE RESPONSE
    // ==========================================

    const processingTimeMs =
      Date.now() - startTime;

    const engineResponse: EngineResponse = {
      answer: finalAnswer,

      safety: safetyResult,

      labAnalysis,

      imageAnalysis,

      relevantKnowledge:
        relevantKnowledgeItems
          .slice(0, 3)
          .map(k => ({
            topic: k.topic,
            source: k.source,
            evidenceLevel:
              k.evidenceLevel,
          })),

      metadata: {
        configurationVersion:
          activeConfig.version,

        configurationName:
          activeConfig.name,

        modelUsed:
          providerResponse.model,

        processingTimeMs,

        timestamp:
          new Date().toISOString(),

        cachedMemoryTurns:
          history.length,
      },
    };

    // ==========================================
    // 16. SAVE USER MESSAGE
    // ==========================================

    conversationMemory.addMessage(
      input.sessionId,
      {
        role: 'user',
        content: input.userMessage,
        files: input.files,
      }
    );

    // ==========================================
    // 17. SAVE ASSISTANT RESPONSE
    // ==========================================

    conversationMemory.addMessage(
      input.sessionId,
      {
        role: 'assistant',
        content: finalAnswer,
        structuredResponse:
          engineResponse,
      }
    );

    // ==========================================
    // 18. RETURN FINAL RESPONSE
    // ==========================================

    return engineResponse;
  }
}