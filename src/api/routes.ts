import { Router, Request, Response } from 'express';
import { HealthEngineOrchestrator } from '../ai/orchestrator';
import { configStore } from '../configuration/configStore';
import { knowledgeStore } from '../knowledge/knowledgeBase';
import { conversationMemory } from '../memory/conversationMemory';
import { failureCaseManager } from '../feedback/failureCases';
import { BenchmarkRunner } from '../benchmarks/benchmarkSuite';
import { geminiProvider } from '../ai/providers/geminiProvider';
import { LabReportParser } from '../labs/labParser';

import { searchNearbyHospitals } from '../services/hospitalService';
import { hospitalProvider } from '../services/server/hospital/osmHospitalProvider';

export const apiRouter = Router();

// ==========================================
// 1. SYSTEM HEALTH & DIAGNOSTICS
// ==========================================
apiRouter.get('/health', async (_req: Request, res: Response) => {
  const providerStatus = await geminiProvider.isAvailable();
  const activeConfig = configStore.getActiveConfig();

  res.json({
    status: 'ok',
    engineName: 'AI Health & Tele-Rehabilitation Engine',
    version: activeConfig.version,
    configurationId: activeConfig.id,
    configurationName: activeConfig.name,
    environment: process.env.NODE_ENV || 'development',
    provider: {
      name: geminiProvider.name,
      available: providerStatus.available,
      reason: providerStatus.reason || 'Operational',
      model: activeConfig.model.primaryModel,
    },
    activeRules: {
      redFlags: activeConfig.redFlagRules.filter(r => r.enabled).length,
      triage: activeConfig.triageRules.filter(r => r.enabled).length,
      referral: activeConfig.referralRules.filter(r => r.enabled).length,
      haptic: activeConfig.hapticRules.filter(r => r.enabled).length,
    },
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// 2. PRIMARY CHAT & ORCHESTRATION ENDPOINT
// ==========================================
apiRouter.post('/chat', async (req: Request, res: Response) => {
  try {
    const { sessionId, userMessage, files } = req.body;

    if (!userMessage || typeof userMessage !== 'string' || userMessage.trim().length === 0) {
      return res.status(400).json({
        error: 'Validation Error: userMessage string is required.',
      });
    }

    const effectiveSessionId = sessionId || `sess-${Date.now()}`;

    // Invoke orchestrator
    const result = await HealthEngineOrchestrator.process({
      sessionId: effectiveSessionId,
      userMessage,
      files,
    });

    return res.json({
      sessionId: effectiveSessionId,
      ...result,
    });
  } catch (error: any) {
    // Honest technical failure response — NO fake fallback answers
    console.error('[API Error in /api/chat]:', error);
    return res.status(502).json({
      error: 'AI Service Error',
      message: error?.message || 'The AI health engine encountered an issue while generating a response.',
      isAiServiceUnavailable: true,
      timestamp: new Date().toISOString(),
    });
  }
});

// ==========================================
// 3. HOSPITAL / NEARBY CARE SEARCH
// ==========================================
apiRouter.post('/hospitals/search', async (req: Request, res: Response) => {
  try {
    console.log('[API] /api/hospitals/search HIT');
    console.log('[API] preferences:', JSON.stringify(req.body));
    const preferences = req.body;

    const result = await searchNearbyHospitals(
      preferences,
      hospitalProvider
    );

    return res.json(result);
  } catch (error: any) {
    console.error('[API Error in /api/hospitals/search]:', error);

    return res.status(502).json({
      status: 'ERROR',
      error: 'Hospital Search Service Error',
      message:
        error?.message ||
        'The healthcare search service encountered an issue.',
    });
  }
});

// ==========================================
// 3. SPECIALIZED ANALYSIS ENDPOINTS
// ==========================================
apiRouter.post('/analyze-lab', (req: Request, res: Response) => {
  try {
    const { rawText } = req.body;
    if (!rawText || typeof rawText !== 'string') {
      return res.status(400).json({ error: 'rawText string is required for lab parsing.' });
    }

    const parsed = LabReportParser.parseText(rawText);
    return res.json(parsed);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 4. FEEDBACK & FAILURE CASES PIPELINE
// ==========================================
apiRouter.post('/feedback', (req: Request, res: Response) => {
  try {
    const { messageId, rating, comment, userContext } = req.body;
    if (!rating) {
      return res.status(400).json({ error: 'Rating is required' });
    }

    const recorded = failureCaseManager.recordFeedback({
      messageId: messageId || 'unspecified',
      rating,
      comment,
      userContext,
    });

    return res.json({ success: true, feedback: recorded });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

apiRouter.get('/feedback', (_req: Request, res: Response) => {
  res.json({
    feedbacks: failureCaseManager.getAllFeedbacks(),
    failureCases: failureCaseManager.getAllFailureCases(),
  });
});

apiRouter.post('/failure-cases', (req: Request, res: Response) => {
  try {
    const { feedbackId, identifiedProblem, expectedBehavior, severity } = req.body;
    const caseId = failureCaseManager.convertFeedbackToFailureCase(
      feedbackId || 'manual',
      identifiedProblem,
      expectedBehavior,
      severity
    );
    res.json({ success: true, caseId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

apiRouter.put('/failure-cases/:id', (req: Request, res: Response) => {
  const result = failureCaseManager.updateFailureCase(req.params.id, req.body);
  if (!result.success) return res.status(404).json(result);
  res.json(result);
});

// ==========================================
// 5. AUTOMATED BENCHMARKS & EVALUATION
// ==========================================
apiRouter.get('/benchmarks', (_req: Request, res: Response) => {
  res.json({ benchmarks: BenchmarkRunner.runAll() });
});

apiRouter.post('/benchmarks/run', (_req: Request, res: Response) => {
  const results = BenchmarkRunner.runAll();
  res.json(results);
});

apiRouter.post('/benchmarks/test-config-change', (_req: Request, res: Response) => {
  const result = BenchmarkRunner.runConfigurationChangeAndRollbackTest();
  res.json(result);
});

// ==========================================
// 6. CONFIGURATION CONTROL & VERSIONING
// ==========================================
apiRouter.get('/config/active', (_req: Request, res: Response) => {
  res.json(configStore.getActiveConfig());
});

apiRouter.get('/config/versions', (_req: Request, res: Response) => {
  res.json({
    activeVersion: configStore.getActiveConfig().version,
    history: configStore.getAllVersions(),
  });
});

apiRouter.get('/config/draft', (_req: Request, res: Response) => {
  res.json({ draft: configStore.getDraftConfig() });
});

apiRouter.post('/config/draft', (req: Request, res: Response) => {
  const { author, ...partial } = req.body;
  const draft = configStore.createOrUpdateDraft(partial, author || 'developer');
  res.json({ success: true, draft });
});

apiRouter.post('/config/approve', (req: Request, res: Response) => {
  const { author } = req.body;
  const result = configStore.approveDraft(author || 'clinical_reviewer');
  if (!result.success) return res.status(400).json(result);
  res.json(result);
});

apiRouter.post('/config/activate', (req: Request, res: Response) => {
  const { author } = req.body;
  const result = configStore.activateDraft(author || 'admin');
  if (!result.success) return res.status(400).json(result);
  res.json(result);
});

apiRouter.post('/config/rollback', (req: Request, res: Response) => {
  const { targetVersion, author } = req.body;
  if (!targetVersion || typeof targetVersion !== 'number') {
    return res.status(400).json({ error: 'targetVersion number is required.' });
  }
  const result = configStore.rollbackToVersion(targetVersion, author || 'admin');
  if (!result.success) return res.status(400).json(result);
  res.json(result);
});

apiRouter.post('/config/reset', (req: Request, res: Response) => {
  const { author } = req.body;
  const resetConfig = configStore.resetToApprovedDefault(author || 'admin');
  res.json({ success: true, config: resetConfig });
});

apiRouter.post('/config/clear-draft', (req: Request, res: Response) => {
  const cleared = configStore.clearDraft();
  res.json({ success: cleared });
});

apiRouter.put('/config/rule', (req: Request, res: Response) => {
  const { type, ruleId, updates, author } = req.body;
  if (!type || !ruleId || !updates) {
    return res.status(400).json({ error: 'type, ruleId, and updates are required.' });
  }
  const result = configStore.updateActiveRuleDirectly(type, ruleId, updates, author);
  if (!result.success) return res.status(400).json(result);
  res.json(result);
});

apiRouter.put('/config/system-instruction', (req: Request, res: Response) => {
  const { instruction, author } = req.body;
  if (!instruction) return res.status(400).json({ error: 'instruction is required.' });
  configStore.updateSystemInstruction(instruction, author);
  res.json({ success: true });
});

apiRouter.put('/config/behavior', (req: Request, res: Response) => {
  const { behavior, author } = req.body;
  if (!behavior) return res.status(400).json({ error: 'behavior object is required.' });
  configStore.updateBehavior(behavior, author);
  res.json({ success: true });
});

apiRouter.put('/config/model', (req: Request, res: Response) => {
  const { model, author } = req.body;
  if (!model) return res.status(400).json({ error: 'model object is required.' });
  configStore.updateModelConfig(model, author);
  res.json({ success: true });
});

apiRouter.get('/config/audit-logs', (_req: Request, res: Response) => {
  res.json({ logs: configStore.getAuditLogs() });
});

// ==========================================
// 7. KNOWLEDGE BASE ENDPOINTS
// ==========================================
apiRouter.get('/knowledge', (req: Request, res: Response) => {
  const query = req.query.q as string;
  if (query) {
    return res.json({ items: knowledgeStore.search(query) });
  }
  return res.json({ items: knowledgeStore.getAll() });
});

apiRouter.post('/knowledge', (req: Request, res: Response) => {
  const { author, ...itemData } = req.body;
  if (!itemData.topic || !itemData.content) {
    return res.status(400).json({ error: 'topic and content are required.' });
  }
  const created = knowledgeStore.createEntry(itemData, author || 'developer');
  res.json({ success: true, item: created });
});

apiRouter.put('/knowledge/:id', (req: Request, res: Response) => {
  const { reason, ...updates } = req.body;
  const result = knowledgeStore.updateEntry(req.params.id, updates, reason);
  if (!result.success) return res.status(404).json(result);
  res.json(result);
});

apiRouter.post('/knowledge/:id/status', (req: Request, res: Response) => {
  const { status } = req.body;
  const result = knowledgeStore.setStatus(req.params.id, status);
  if (!result.success) return res.status(404).json(result);
  res.json(result);
});

apiRouter.post('/knowledge/:id/rollback', (req: Request, res: Response) => {
  const { targetVersion } = req.body;
  const result = knowledgeStore.rollbackEntry(req.params.id, targetVersion);
  if (!result.success) return res.status(400).json(result);
  res.json(result);
});

// ==========================================
// 8. MEMORY & SESSION CONTROLS
// ==========================================
apiRouter.post('/memory/clear', (req: Request, res: Response) => {
  const { sessionId } = req.body;
  if (sessionId) conversationMemory.clearCurrentConversation(sessionId);
  res.json({ success: true, message: 'Session conversation cleared.' });
});

apiRouter.post('/memory/clear-files', (req: Request, res: Response) => {
  const { sessionId } = req.body;
  if (sessionId) conversationMemory.clearSessionFiles(sessionId);
  res.json({ success: true, message: 'Session files cleared.' });
});

apiRouter.delete('/memory/session/:id', (req: Request, res: Response) => {
  const deleted = conversationMemory.deleteSession(req.params.id);
  res.json({ success: deleted });
});
