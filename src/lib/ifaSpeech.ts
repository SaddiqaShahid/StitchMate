import type { AssistantLang } from '@/lib/ifaChatStorage';

/** Strip markdown-ish formatting for clearer TTS. */
export function stripForTts(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`+/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

let voicesReady = false;

export function ensureVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const list = window.speechSynthesis.getVoices();
    if (list.length) {
      voicesReady = true;
      resolve(list);
      return;
    }
    const onVoices = () => {
      voicesReady = true;
      window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', onVoices);
    window.speechSynthesis.getVoices();
    setTimeout(() => {
      if (!voicesReady) resolve(window.speechSynthesis.getVoices());
    }, 800);
  });
}

/** Prefer warm female / South Asian friendly voices when available. */
export function pickAssistantVoice(
  voices: SpeechSynthesisVoice[],
  lang: AssistantLang
): SpeechSynthesisVoice | null {
  const preferLang =
    lang === 'ur'
      ? ['ur', 'hi', 'en-in', 'en-gb', 'en-us']
      : ['en-in', 'en-gb', 'en-us', 'en-au'];

  const femaleHints = [
    'female',
    'zira',
    'samantha',
    'karen',
    'susan',
    'aria',
    'neha',
    'priya',
    'google uk english female',
    'microsoft zira',
  ];

  const score = (v: SpeechSynthesisVoice) => {
    const n = v.name.toLowerCase();
    const l = v.lang.toLowerCase();
    let s = 0;
    if (preferLang.some((p) => l.startsWith(p))) s += 5;
    if (femaleHints.some((h) => n.includes(h))) s += 4;
    if (l.includes('ur') || l.includes('hi')) s += 3;
    return s;
  };

  const sorted = [...voices].sort((a, b) => score(b) - score(a));
  return sorted[0] ?? null;
}

export function stopSpeaking(): void {
  window.speechSynthesis.cancel();
}

export function speakAssistantReply(
  text: string,
  lang: AssistantLang,
  onStart: () => void,
  onEnd: () => void
): void {
  stopSpeaking();
  const plain = stripForTts(text);
  if (!plain) {
    onEnd();
    return;
  }

  void ensureVoicesLoaded().then((voices) => {
    const u = new SpeechSynthesisUtterance(plain);
    u.lang = lang === 'ur' ? 'ur-PK' : 'en-US';
    const v = pickAssistantVoice(voices, lang);
    if (v) {
      u.voice = v;
      u.lang = v.lang || u.lang;
    }
    u.rate = 0.9;
    u.pitch = 1.08;
    u.volume = 1;
    u.onstart = onStart;
    u.onend = onEnd;
    u.onerror = onEnd;
    window.speechSynthesis.speak(u);
  });
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognition) | null {
  const w = window as Window &
    typeof globalThis & {
      SpeechRecognition?: new () => SpeechRecognition;
      webkitSpeechRecognition?: new () => SpeechRecognition;
    };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

/** Unlock microphone — required on many browsers before speech recognition works. */
export async function ensureMicrophoneAccess(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

export type IfaListenMode = 'manual' | 'voice-chat';

export interface IfaListenCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (code: string) => void;
  onListeningChange: (active: boolean) => void;
}

let activeRecognition: SpeechRecognition | null = null;
let accumulatedText = '';
let listenMode: IfaListenMode | null = null;
let userStopped = false;

function speechLang(lang: AssistantLang): string {
  return lang === 'ur' ? 'ur-PK' : 'en-US';
}

function errorMessage(code: string, lang: AssistantLang): string {
  if (code === 'not-allowed') {
    return lang === 'ur'
      ? 'مائیکروفون کی اجازت درکار ہے — browser settings میں Allow کریں۔'
      : 'Microphone permission required — please Allow mic access in browser settings.';
  }
  if (code === 'unsupported') {
    return lang === 'ur'
      ? 'Voice input سپورٹ نہیں — Chrome یا Edge استعمال کریں۔'
      : 'Voice input not supported — please use Chrome or Edge.';
  }
  if (code === 'start-failed') {
    return lang === 'ur'
      ? 'مائیک شروع نہیں ہو سکا — دوبارہ کوشش کریں۔'
      : 'Could not start microphone — please try again.';
  }
  return lang === 'ur' ? 'Voice input میں مسئلہ — دوبارہ کوشش کریں۔' : 'Voice input error — please try again.';
}

/** Stop listening. Returns captured transcript (manual stop). */
export function stopIfaListening(): string {
  userStopped = true;
  const text = accumulatedText.trim();
  accumulatedText = '';
  listenMode = null;

  const rec = activeRecognition;
  activeRecognition = null;
  try {
    rec?.stop();
  } catch {
    /* already stopped */
  }
  return text;
}

/** Start speech recognition. */
export async function startIfaListening(
  mode: IfaListenMode,
  lang: AssistantLang,
  callbacks: IfaListenCallbacks
): Promise<boolean> {
  const SR = getSpeechRecognitionCtor();
  if (!SR) {
    callbacks.onError(errorMessage('unsupported', lang));
    return false;
  }

  const micOk = await ensureMicrophoneAccess();
  if (!micOk) {
    callbacks.onError(errorMessage('not-allowed', lang));
    return false;
  }

  // Stop any previous session
  stopIfaListening();
  userStopped = false;
  accumulatedText = '';
  listenMode = mode;

  const recognition = new SR();
  recognition.lang = speechLang(lang);
  recognition.interimResults = true;
  // manual = keep mic open until user taps stop; voice-chat = auto-stop on pause
  recognition.continuous = mode === 'manual';

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const chunk = result[0]?.transcript ?? '';
      if (result.isFinal) {
        accumulatedText += chunk;
      } else {
        interim += chunk;
      }
    }
    const display = (accumulatedText + interim).trim();
    if (display) callbacks.onInterim(display);
  };

  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    if (event.error === 'aborted') return;
    if (event.error === 'no-speech') {
      if (mode === 'voice-chat' && !userStopped) {
        // silence — restart listening in voice chat
        try {
          recognition.start();
        } catch {
          /* onend will handle */
        }
      }
      return;
    }
    callbacks.onError(errorMessage(event.error, lang));
    activeRecognition = null;
    listenMode = null;
    callbacks.onListeningChange(false);
  };

  recognition.onend = () => {
    if (userStopped) {
      activeRecognition = null;
      listenMode = null;
      callbacks.onListeningChange(false);
      return;
    }

    const text = accumulatedText.trim();
    const modeNow = listenMode;

    if (modeNow === 'manual' && activeRecognition) {
      try {
        recognition.start();
      } catch {
        activeRecognition = null;
        listenMode = null;
        callbacks.onListeningChange(false);
      }
      return;
    }

    if (modeNow === 'voice-chat' && !text) {
      try {
        recognition.start();
      } catch {
        activeRecognition = null;
        listenMode = null;
        callbacks.onListeningChange(false);
      }
      return;
    }

    activeRecognition = null;
    listenMode = null;
    accumulatedText = '';
    callbacks.onListeningChange(false);
    if (text) callbacks.onFinal(text);
  };

  activeRecognition = recognition;
  callbacks.onListeningChange(true);

  try {
    recognition.start();
    return true;
  } catch {
    activeRecognition = null;
    listenMode = null;
    callbacks.onListeningChange(false);
    callbacks.onError(errorMessage('start-failed', lang));
    return false;
  }
}

export function isIfaListening(): boolean {
  return activeRecognition !== null && !userStopped;
}
