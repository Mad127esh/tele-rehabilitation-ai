import { KnowledgeItem, EvidenceLevel } from '../types/engine';

export const INITIAL_APPROVED_KNOWLEDGE: KnowledgeItem[] = [
  {
    id: 'kb-pfps-01',
    topic: 'Patellofemoral Pain Syndrome (PFPS)',
    subtopic: 'Exercise Therapy and Hip/Knee Strengthening',
    content: 'Clinical Practice Guidelines strongly recommend combined hip and knee-targeted exercise therapy over knee exercises alone for reducing pain and improving function in patellofemoral pain. Passive modalities (ultrasound, laser) are not supported as primary treatments.',
    source: 'Journal of Orthopaedic & Sports Physical Therapy (JOSPT) Clinical Practice Guideline',
    sourceType: 'CLINICAL_GUIDELINE',
    publishedDate: '2019-09-01',
    evidenceLevel: 'CLINICAL_GUIDELINE',
    status: 'active',
    version: 1,
    tags: ['knee', 'patellofemoral', 'quadriceps', 'hip abduction', 'rehabilitation'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Chief Physical Therapy Specialist',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'kb-knee-oa-02',
    topic: 'Knee Osteoarthritis',
    subtopic: 'Conservative Management and Focal Neuromuscular Activation',
    content: 'First-line management includes structured muscle strengthening (quadriceps and hamstrings), low-impact aerobic activity, and education. Focal vibration applied to the peri-articular musculature has shown efficacy in reducing arthrogenic muscle inhibition (AMI), facilitating motor unit recruitment during active exercises.',
    source: 'NICE Clinical Guidelines (NG226) & OARSI Guidelines for the Non-Surgical Management of Knee OA',
    sourceType: 'CLINICAL_GUIDELINE',
    publishedDate: '2022-10-19',
    evidenceLevel: 'SYSTEMATIC_REVIEW',
    status: 'active',
    version: 1,
    tags: ['knee', 'osteoarthritis', 'quadriceps', 'ami', 'haptic'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Chief Physical Therapy Specialist',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'kb-dvt-safety-03',
    topic: 'Deep Vein Thrombosis (DVT) Safety',
    subtopic: 'Wells Score and Absolute Contraindication for Mechanical Stimulation',
    content: 'Unilateral lower extremity swelling, erythema, localized calf warmth, and pain require urgent evaluation using Wells criteria and D-dimer / venous duplex ultrasound. Mechanical vibration, focal pressure, and deep massage are strictly contraindicated due to the lethal risk of thrombus detachment causing pulmonary embolism.',
    source: 'American College of Chest Physicians (CHEST) Antithrombotic Therapy Guidelines',
    sourceType: 'CLINICAL_GUIDELINE',
    publishedDate: '2021-08-01',
    evidenceLevel: 'CLINICAL_GUIDELINE',
    status: 'active',
    version: 1,
    tags: ['dvt', 'vascular', 'red_flag', 'contraindication', 'haptic_safety'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Vascular Medicine Lead',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'kb-achilles-04',
    topic: 'Midportion Achilles Tendinopathy',
    subtopic: 'Heavy Slow Resistance vs Eccentric Loading',
    content: 'Tendon rehabilitation requires progressive mechanical loading. Both Alfredson eccentric training and Heavy Slow Resistance (HSR) protocols yield comparable clinical improvements in pain and tendon thickness. Complete immobilization or total rest causes tendon catabolism and must be avoided.',
    source: 'British Journal of Sports Medicine (BJSM)',
    sourceType: 'JOURNAL',
    publishedDate: '2020-05-15',
    evidenceLevel: 'RCT',
    status: 'active',
    version: 1,
    tags: ['achilles', 'tendon', 'calf', 'loading', 'eccentric'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Chief Physical Therapy Specialist',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'kb-haptic-science-05',
    topic: 'Focal Muscle Vibration (FMV) in Musculoskeletal Rehab',
    subtopic: 'Neurophysiological Spindle Stimulation and Safety Limits',
    content: 'Focal vibration (20-100 Hz) excites Ia afferents of muscle spindles, eliciting a tonic vibration reflex (TVR) and improving corticomotor excitability. Clinical trials show safe, beneficial adjunct effects when applied for 5-15 minutes at low-to-moderate amplitudes. It must never be applied directly over acute skeletal fractures, infected tissues, or acute effusions.',
    source: 'Frontiers in Physiology & Journal of Electromyography and Kinesiology',
    sourceType: 'JOURNAL',
    publishedDate: '2021-03-22',
    evidenceLevel: 'SYSTEMATIC_REVIEW',
    status: 'active',
    version: 1,
    tags: ['haptic', 'vibration', 'neuromuscular', 'proprioception', 'safety'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Rehabilitation Biomechanics Team',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'kb-ankle-sprain-06',
    topic: 'Acute Lateral Ankle Sprain',
    subtopic: 'PEACE & LOVE Protocol and Early Protected Mobilization',
    content: 'Modern clinical consensus replaces RICE with PEACE & LOVE: Protect, Elevate, Avoid anti-inflammatory modalities acutely, Compress, Educate; then Load, Optimism, Vascularisation, Exercise. Functional rehabilitation with early protected weight-bearing and neuromuscular training results in faster return to activity than prolonged immobilization.',
    source: 'British Journal of Sports Medicine (BJSM)',
    sourceType: 'JOURNAL',
    publishedDate: '2020-01-15',
    evidenceLevel: 'CLINICAL_GUIDELINE',
    status: 'active',
    version: 1,
    tags: ['ankle', 'sprain', 'ligament', 'peace_love', 'early_loading'],
    createdBy: 'Clinical Board',
    reviewedBy: 'Chief Physical Therapy Specialist',
    lastUpdated: '2026-01-10T00:00:00.000Z',
  },
];

class KnowledgeStore {
  private items: KnowledgeItem[];

  constructor() {
    this.items = JSON.parse(JSON.stringify(INITIAL_APPROVED_KNOWLEDGE));
  }

  public getAll(): KnowledgeItem[] {
    return JSON.parse(JSON.stringify(this.items));
  }

  public getActive(): KnowledgeItem[] {
    return this.items.filter(i => i.status === 'active');
  }

  public search(query: string): KnowledgeItem[] {
    const q = query.toLowerCase().trim();
    if (!q) return this.getActive();

    return this.items.filter(item => {
      if (item.status !== 'active') return false;
      const combined = `${item.topic} ${item.subtopic} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
      return q.split(' ').some(term => combined.includes(term));
    });
  }

  public createEntry(newItem: Omit<KnowledgeItem, 'id' | 'version' | 'lastUpdated'>, author = 'developer'): KnowledgeItem {
    const id = `kb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const item: KnowledgeItem = {
      ...newItem,
      id,
      version: 1,
      lastUpdated: new Date().toISOString(),
      createdBy: author,
      status: newItem.status || 'draft',
      versionHistory: [
        {
          version: 1,
          content: newItem.content,
          updatedAt: new Date().toISOString(),
          reason: 'Initial submission',
        },
      ],
    };
    this.items.push(item);
    return JSON.parse(JSON.stringify(item));
  }

  public updateEntry(id: string, updates: Partial<KnowledgeItem>, reason = 'Clinical update'): { success: boolean; item?: KnowledgeItem; error?: string } {
    const item = this.items.find(i => i.id === id);
    if (!item) return { success: false, error: 'Knowledge item not found.' };

    const newVersion = item.version + 1;
    const history = item.versionHistory || [];
    history.push({
      version: item.version,
      content: item.content,
      updatedAt: item.lastUpdated,
      reason,
    });

    Object.assign(item, updates, {
      version: newVersion,
      lastUpdated: new Date().toISOString(),
      versionHistory: history,
    });

    return { success: true, item: JSON.parse(JSON.stringify(item)) };
  }

  public setStatus(id: string, status: KnowledgeItem['status']): { success: boolean; error?: string } {
    const item = this.items.find(i => i.id === id);
    if (!item) return { success: false, error: 'Knowledge item not found.' };
    item.status = status;
    item.lastUpdated = new Date().toISOString();
    return { success: true };
  }

  public rollbackEntry(id: string, targetVersion: number): { success: boolean; item?: KnowledgeItem; error?: string } {
    const item = this.items.find(i => i.id === id);
    if (!item) return { success: false, error: 'Knowledge item not found.' };

    const historical = item.versionHistory?.find(h => h.version === targetVersion);
    if (!historical) return { success: false, error: `Version ${targetVersion} not found in history.` };

    item.content = historical.content;
    item.version = item.version + 1;
    item.lastUpdated = new Date().toISOString();
    return { success: true, item: JSON.parse(JSON.stringify(item)) };
  }

  public resetToDefault(): void {
    this.items = JSON.parse(JSON.stringify(INITIAL_APPROVED_KNOWLEDGE));
  }
}

export const knowledgeStore = new KnowledgeStore();
