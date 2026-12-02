import { ConversationMessage, UploadedFileAttachment } from '../types/engine';

export interface ConversationSession {
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
  files: UploadedFileAttachment[];
  summaryContext?: string;
}

class ConversationMemoryManager {
  private sessions: Map<string, ConversationSession> = new Map();

  public getOrCreateSession(sessionId: string): ConversationSession {
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = {
        sessionId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
        files: [],
      };
      this.sessions.set(sessionId, session);
    }
    return session;
  }

  public addMessage(
    sessionId: string,
    message: Omit<ConversationMessage, 'id' | 'timestamp'>
  ): ConversationMessage {
    const session = this.getOrCreateSession(sessionId);
    const fullMessage: ConversationMessage = {
      ...message,
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };

    session.messages.push(fullMessage);
    session.updatedAt = new Date().toISOString();

    if (message.files && message.files.length > 0) {
      for (const file of message.files) {
        if (!session.files.some(f => f.id === file.id)) {
          session.files.push(file);
        }
      }
    }

    return fullMessage;
  }

  public getContextWindow(sessionId: string, maxTurns = 10): ConversationMessage[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    // Return the last N messages
    return session.messages.slice(-maxTurns * 2);
  }

  public clearCurrentConversation(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.messages = [];
      session.files = [];
      session.summaryContext = undefined;
      session.updatedAt = new Date().toISOString();
    }
  }

  public deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  public clearSessionFiles(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.files = [];
      // Also clean file attachments from in-memory message references
      session.messages.forEach(m => {
        if (m.files) m.files = [];
      });
      session.updatedAt = new Date().toISOString();
    }
  }

  public getAllSessions(): { sessionId: string; messageCount: number; lastUpdated: string }[] {
    return Array.from(this.sessions.values()).map(s => ({
      sessionId: s.sessionId,
      messageCount: s.messages.length,
      lastUpdated: s.updatedAt,
    }));
  }
}

export const conversationMemory = new ConversationMemoryManager();
