export type AssistantLang = 'en' | 'ur';

export interface IfaMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isPositive?: boolean;
  imageUrl?: string | null;
}

export interface IfaChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: IfaMessage[];
}

const CHATS_KEY = 'ifa_chats_v1';
const ACTIVE_KEY = 'ifa_active_chat_id';
const LANG_KEY = 'ifa_assistant_lang';
const READ_ALOUD_KEY = 'ifa_read_aloud_enabled';
const READ_ASKED_KEY = 'ifa_read_aloud_asked';

export function loadChats(): IfaChatSession[] {
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IfaChatSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChats(chats: IfaChatSession[]): void {
  localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
}

export function getActiveChatId(): string | null {
  return localStorage.getItem(ACTIVE_KEY);
}

export function setActiveChatId(id: string | null): void {
  if (id) localStorage.setItem(ACTIVE_KEY, id);
  else localStorage.removeItem(ACTIVE_KEY);
}

export function getStoredAssistantLang(): AssistantLang | null {
  const v = localStorage.getItem(LANG_KEY);
  if (v === 'en' || v === 'ur' || v === 'ur_roman') return v === 'ur_roman' ? 'ur' : (v as AssistantLang);
  return null;
}

export function setStoredAssistantLang(lang: AssistantLang): void {
  localStorage.setItem(LANG_KEY, lang);
}

export function clearStoredAssistantLang(): void {
  localStorage.removeItem(LANG_KEY);
}

export function getReadAloudEnabled(): boolean {
  return localStorage.getItem(READ_ALOUD_KEY) === '1';
}

export function setReadAloudEnabled(on: boolean): void {
  localStorage.setItem(READ_ALOUD_KEY, on ? '1' : '0');
}

export function getReadAloudAsked(): boolean {
  return localStorage.getItem(READ_ASKED_KEY) === '1';
}

export function setReadAloudAsked(): void {
  localStorage.setItem(READ_ASKED_KEY, '1');
}

export function toStoredMessage(m: {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isPositive?: boolean;
  imageUrl?: string;
  generatedImages?: string[];
}): IfaMessage {
  const hadImage = Boolean(m.imageUrl);
  const stylingCount = m.generatedImages?.length ?? 0;
  let content = m.content;
  if (hadImage && !content.includes('[Photo attached]')) {
    content = `${content}\n[Photo attached]`.trim();
  }
  if (stylingCount > 0 && !content.includes('[Styling visuals]')) {
    content = `${content}\n[Styling visuals: ${stylingCount} options]`.trim();
  }
  return {
    id: m.id,
    role: m.role,
    content,
    timestamp: m.timestamp.toISOString(),
    isPositive: m.isPositive,
    imageUrl: null,
  };
}

export function fromStoredMessage(m: IfaMessage): {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isPositive?: boolean;
  imageUrl?: string;
} {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    timestamp: new Date(m.timestamp),
    isPositive: m.isPositive,
    imageUrl: m.imageUrl ?? undefined,
  };
}

export function upsertChatSession(
  chats: IfaChatSession[],
  session: IfaChatSession
): IfaChatSession[] {
  const idx = chats.findIndex((c) => c.id === session.id);
  if (idx === -1) return [session, ...chats];
  const next = [...chats];
  next[idx] = session;
  return next.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function deleteChatSession(chats: IfaChatSession[], id: string): IfaChatSession[] {
  return chats.filter((c) => c.id !== id);
}

export function sessionToStored(session: {
  id: string;
  title: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    isPositive?: boolean;
    imageUrl?: string;
    generatedImages?: string[];
  }>;
  createdAt: Date;
}): IfaChatSession {
  const lastTs =
    session.messages.length > 0
      ? session.messages[session.messages.length - 1].timestamp
      : session.createdAt;
  const firstUser = session.messages.find((m) => m.role === 'user');
  const title =
    session.title !== 'New Chat' && session.title !== 'Fashion Chat'
      ? session.title
      : firstUser
        ? generateChatTitle(firstUser.content)
        : session.title;

  return {
    id: session.id,
    title,
    updatedAt: lastTs.toISOString(),
    messages: session.messages.map(toStoredMessage),
  };
}

export function sessionFromStored(s: IfaChatSession): {
  id: string;
  title: string;
  messages: ReturnType<typeof fromStoredMessage>[];
  createdAt: Date;
} {
  return {
    id: s.id,
    title: s.title,
    messages: s.messages.map(fromStoredMessage),
    createdAt: new Date(s.updatedAt),
  };
}

export function commitChatSessions(sessions: IfaChatSession[], activeId: string | null): void {
  saveChats(sessions);
  if (activeId) setActiveChatId(activeId);
}

/** Merge active session messages into the list and persist immediately. */
export function persistChatSnapshot(
  sessions: Array<{
    id: string;
    title: string;
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      timestamp: Date;
      isPositive?: boolean;
      imageUrl?: string;
      generatedImages?: string[];
    }>;
    createdAt: Date;
  }>,
  activeId: string,
  activeMessages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    isPositive?: boolean;
    imageUrl?: string;
    generatedImages?: string[];
    isGeneratingImages?: boolean;
  }>
): IfaChatSession[] {
  const updated = sessions.map((s) =>
    s.id === activeId ? { ...s, messages: activeMessages } : s
  );
  const stored = updated.map(sessionToStored);
  commitChatSessions(stored, activeId);
  return stored;
}

export function generateChatTitle(firstUserText: string): string {
  const t = firstUserText.replace(/\s+/g, ' ').trim();
  if (!t) return 'New chat';
  return t.length > 48 ? `${t.slice(0, 45)}…` : t;
}
