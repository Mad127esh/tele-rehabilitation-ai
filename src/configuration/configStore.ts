import { EngineConfiguration, ConfigStatus, AuditLogEntry, RedFlagRule, HapticSafetyRule, TriageRule, ReferralRule, AIBehaviorConfig, ModelConfig } from '../types/engine';
import { APPROVED_DEFAULT_CONFIGURATION } from './defaultConfig';

class ConfigurationStore {
  private activeConfig: EngineConfiguration;
  private draftConfig: EngineConfiguration | null = null;
  private versionHistory: EngineConfiguration[] = [];
  private auditLogs: AuditLogEntry[] = [];

  constructor() {
    // Clone approved default
    this.activeConfig = JSON.parse(JSON.stringify(APPROVED_DEFAULT_CONFIGURATION));
    this.versionHistory.push(JSON.parse(JSON.stringify(this.activeConfig)));
    this.logAudit('CONFIG_ACTIVATED', 'system', 'Engine initialized with approved baseline configuration v1', undefined, 1);
  }

  public getActiveConfig(): EngineConfiguration {
    return JSON.parse(JSON.stringify(this.activeConfig));
  }

  public getDraftConfig(): EngineConfiguration | null {
    return this.draftConfig ? JSON.parse(JSON.stringify(this.draftConfig)) : null;
  }

  public getAllVersions(): EngineConfiguration[] {
    return JSON.parse(JSON.stringify(this.versionHistory));
  }

  public getAuditLogs(): AuditLogEntry[] {
    return JSON.parse(JSON.stringify(this.auditLogs));
  }

  public createOrUpdateDraft(partial: Partial<EngineConfiguration>, author = 'developer'): EngineConfiguration {
    const base = this.draftConfig || this.activeConfig;
    const nextVersion = this.versionHistory.length + 1;

    this.draftConfig = {
      ...JSON.parse(JSON.stringify(base)),
      ...partial,
      id: `cfg-draft-v${nextVersion}`,
      version: nextVersion,
      status: 'draft',
      updatedAt: new Date().toISOString(),
      author: author || 'developer',
    };

    this.logAudit('CONFIG_DRAFT_CREATED', author, `Created or updated draft configuration for v${nextVersion}`, this.activeConfig.version, nextVersion);
    return JSON.parse(JSON.stringify(this.draftConfig));
  }

  public updateDraftRule(
    type: 'redFlag' | 'triage' | 'referral' | 'haptic',
    ruleId: string,
    updates: Partial<RedFlagRule | TriageRule | ReferralRule | HapticSafetyRule>
  ): boolean {
    if (!this.draftConfig) return false;
    if (type === 'haptic') {
      const rule = this.draftConfig.hapticRules.find(r => r.id === ruleId || r.bodyRegion === ruleId);
      if (rule) {
        Object.assign(rule, updates);
        return true;
      }
    }
    return false;
  }

  public approveDraft(author = 'clinical_reviewer'): { success: boolean; error?: string; config?: EngineConfiguration } {
    if (!this.draftConfig) {
      return { success: false, error: 'No draft configuration exists to approve.' };
    }

    // Safety checks: do not allow empty emergency red flags in an approved configuration
    const enabledRedFlags = this.draftConfig.redFlagRules.filter(r => r.enabled && r.severity === 'EMERGENCY');
    if (enabledRedFlags.length === 0) {
      return {
        success: false,
        error: 'Safety restriction violation: Configuration must contain at least one enabled EMERGENCY red-flag rule (e.g. DVT or Cauda Equina).'
      };
    }

    this.draftConfig.status = 'approved';
    this.draftConfig.updatedAt = new Date().toISOString();
    this.logAudit('CONFIG_APPROVED', author, `Draft v${this.draftConfig.version} approved by clinical reviewer`, this.activeConfig.version, this.draftConfig.version);
    return { success: true, config: JSON.parse(JSON.stringify(this.draftConfig)) };
  }

  public activateDraft(author = 'admin'): { success: boolean; error?: string; config?: EngineConfiguration } {
    if (!this.draftConfig) {
      return { success: false, error: 'No draft configuration exists to activate.' };
    }

    if (this.draftConfig.status !== 'approved' && this.draftConfig.status !== 'tested') {
      return { success: false, error: `Cannot activate draft in '${this.draftConfig.status}' status. It must be tested or approved first.` };
    }

    // Mark previous active as archived
    const prevVersion = this.activeConfig.version;
    this.activeConfig.status = 'archived';

    // Promote draft to active
    this.draftConfig.status = 'active';
    this.draftConfig.activatedAt = new Date().toISOString();
    this.draftConfig.updatedAt = new Date().toISOString();

    this.activeConfig = JSON.parse(JSON.stringify(this.draftConfig));
    this.versionHistory.unshift(JSON.parse(JSON.stringify(this.activeConfig)));
    this.draftConfig = null;

    this.logAudit('CONFIG_ACTIVATED', author, `Configuration v${this.activeConfig.version} is now ACTIVE in production engine`, prevVersion, this.activeConfig.version);
    return { success: true, config: JSON.parse(JSON.stringify(this.activeConfig)) };
  }

  public rollbackToVersion(targetVersion: number, author = 'admin'): { success: boolean; error?: string; config?: EngineConfiguration } {
    const historical = this.versionHistory.find(v => v.version === targetVersion);
    if (!historical) {
      return { success: false, error: `Version v${targetVersion} not found in configuration history.` };
    }

    const prevVersion = this.activeConfig.version;
    const restored = JSON.parse(JSON.stringify(historical)) as EngineConfiguration;
    restored.status = 'active';
    restored.activatedAt = new Date().toISOString();
    restored.updatedAt = new Date().toISOString();
    restored.changelogNote = `Rollback to v${targetVersion} from v${prevVersion}`;

    this.activeConfig = restored;
    this.versionHistory.unshift(JSON.parse(JSON.stringify(restored)));

    this.logAudit('CONFIG_ROLLBACK', author, `Rolled back configuration from v${prevVersion} to approved v${targetVersion}`, prevVersion, targetVersion);
    return { success: true, config: JSON.parse(JSON.stringify(this.activeConfig)) };
  }

  public resetToApprovedDefault(author = 'admin'): EngineConfiguration {
    const prevVersion = this.activeConfig.version;
    const nextVersion = this.versionHistory.length + 1;

    const resetConfig: EngineConfiguration = {
      ...JSON.parse(JSON.stringify(APPROVED_DEFAULT_CONFIGURATION)),
      version: nextVersion,
      id: `cfg-reset-v${nextVersion}`,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      activatedAt: new Date().toISOString(),
      author,
      changelogNote: `Reset to approved medical default baseline v1`,
    };

    this.activeConfig = resetConfig;
    this.draftConfig = null;
    this.versionHistory.unshift(JSON.parse(JSON.stringify(resetConfig)));

    this.logAudit('CONFIG_RESET_DEFAULT', author, `Reset active configuration to baseline default (now v${nextVersion})`, prevVersion, nextVersion);
    return JSON.parse(JSON.stringify(this.activeConfig));
  }

  public clearDraft(author = 'developer'): boolean {
    if (this.draftConfig) {
      this.draftConfig = null;
      this.logAudit('CONFIG_DRAFT_CREATED', author, 'Draft configuration cleared', undefined, undefined);
      return true;
    }
    return false;
  }

  public updateActiveRuleDirectly(
    type: 'redFlag' | 'triage' | 'referral' | 'haptic',
    ruleId: string,
    updates: Partial<RedFlagRule | TriageRule | ReferralRule | HapticSafetyRule>,
    author = 'developer'
  ): { success: boolean; error?: string } {
    if (type === 'redFlag') {
      const rule = this.activeConfig.redFlagRules.find(r => r.id === ruleId);
      if (!rule) return { success: false, error: 'Rule not found' };
      Object.assign(rule, updates);
    } else if (type === 'triage') {
      const rule = this.activeConfig.triageRules.find(r => r.id === ruleId);
      if (!rule) return { success: false, error: 'Rule not found' };
      Object.assign(rule, updates);
    } else if (type === 'referral') {
      const rule = this.activeConfig.referralRules.find(r => r.id === ruleId);
      if (!rule) return { success: false, error: 'Rule not found' };
      Object.assign(rule, updates);
    } else if (type === 'haptic') {
      const rule = this.activeConfig.hapticRules.find(r => r.id === ruleId);
      if (!rule) return { success: false, error: 'Rule not found' };
      Object.assign(rule, updates);
    }

    this.activeConfig.updatedAt = new Date().toISOString();
    this.logAudit('CONFIG_ACTIVATED', author, `Updated ${type} rule [${ruleId}] directly in active configuration v${this.activeConfig.version}`);
    return { success: true };
  }

  public updateSystemInstruction(newInstruction: string, author = 'developer'): void {
    this.activeConfig.systemInstruction = newInstruction;
    this.activeConfig.updatedAt = new Date().toISOString();
    this.logAudit('CONFIG_ACTIVATED', author, `Updated system instructions directly in active configuration v${this.activeConfig.version}`);
  }

  public updateBehavior(behavior: Partial<AIBehaviorConfig>, author = 'developer'): void {
    this.activeConfig.behavior = { ...this.activeConfig.behavior, ...behavior };
    this.activeConfig.updatedAt = new Date().toISOString();
    this.logAudit('CONFIG_ACTIVATED', author, `Updated AI behavior in active configuration v${this.activeConfig.version}`);
  }

  public updateModelConfig(model: Partial<ModelConfig>, author = 'developer'): void {
    this.activeConfig.model = { ...this.activeConfig.model, ...model };
    this.activeConfig.updatedAt = new Date().toISOString();
    this.logAudit('CONFIG_ACTIVATED', author, `Updated model configuration in active configuration v${this.activeConfig.version}`);
  }

  private logAudit(
    action: AuditLogEntry['action'],
    actor: string,
    description: string,
    previousVersion?: number,
    newVersion?: number,
    metadata?: Record<string, unknown>
  ): void {
    this.auditLogs.unshift({
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      action,
      actor,
      description,
      previousVersion,
      newVersion,
      metadata,
    });
  }
}

export const configStore = new ConfigurationStore();
