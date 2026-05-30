import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Send, Image as ImageIcon, Mic, MicOff,
  Volume2, VolumeX, X, MessageSquare, PlusCircle, History, Radio, Trash2,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { generateIfaChatReply, fileToDataUrl, refineUserInput } from '@/lib/ifaChatApi';
import { generateStylingImages } from '@/lib/ifaStylingImages';
import {
  FashionStylistAvatar,
  mapMoodToFashionState,
} from '@/components/chatbot/FashionStylistAvatar';
import { SpeechBubble } from '@/components/chatbot/SpeechBubble';
import {
  FashionAmbienceStyles,
  FashionAmbientOrbs,
  FashionFloatingBubbles,
  FashionGlowRings,
} from '@/components/chatbot/FashionAmbience';
import { useDesign } from '@/contexts/DesignContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTranslation } from '@/hooks/useTranslation';
import {
  buildIfaDesignContext,
  formatDesignContextForAssistant,
  type IfaNavigationState,
} from '@/lib/ifaDesignContext';
import {
  getReadAloudEnabled,
  setReadAloudEnabled,
  loadChats,
  saveChats,
  getActiveChatId,
  setActiveChatId,
  sessionToStored,
  sessionFromStored,
  deleteChatSession,
  persistChatSnapshot,
  type AssistantLang,
} from '@/lib/ifaChatStorage';
import {
  speakAssistantReply,
  stopSpeaking,
  startIfaListening,
  stopIfaListening,
  isIfaListening,
  isSpeechRecognitionSupported,
} from '@/lib/ifaSpeech';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isPositive?: boolean;
  imageUrl?: string;
  generatedImages?: string[];
  isGeneratingImages?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
}

type AvatarMood = 'greeting' | 'thinking' | 'happy' | 'idle' | 'talking' | 'listening';

function renderMessageContent(content: string, isAssistant: boolean) {
  const textClass = isAssistant
    ? 'text-base font-medium text-white leading-relaxed'
    : 'text-base font-semibold text-white leading-relaxed';
  const bulletClass = isAssistant ? 'text-[#FFD700] font-bold' : 'text-white/90 font-bold';

  return content.split('\n').map((line, i) => {
    const text = line.replace(/\*\*(.+?)\*\*/g, '$1').trim();
    if (!text) return null;
    if (text.startsWith('•')) {
      return (
        <p key={i} className={`flex gap-2.5 items-start ${textClass}`}>
          <span className={`${bulletClass} shrink-0 text-lg leading-none mt-0.5`}>•</span>
          <span>{text.slice(1).trim()}</span>
        </p>
      );
    }
    return (
      <p key={i} className={textClass}>
        {text}
      </p>
    );
  });
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────
const TypingIndicator: React.FC<{ label: string }> = ({ label }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.6, y: 12 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
    className="flex items-center gap-3"
  >
    <SpeechBubble variant="assistant">
      <div className="flex items-center gap-2">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-2.5 h-2.5 rounded-full bg-white/80"
            animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.55, repeat: Infinity, delay: i * 0.12 }}
          />
        ))}
      </div>
    </SpeechBubble>
    <span className="text-sm text-white/80 font-semibold">{label}</span>
  </motion.div>
);

// ─── Chat Message ─────────────────────────────────────────────────────────────
const ChatMessage: React.FC<{
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  showSparkle?: boolean;
  imageUrl?: string;
  generatedImages?: string[];
  isGeneratingImages?: boolean;
  onSpeak?: (text: string) => void;
  ttsEnabled: boolean;
}> = ({ role, content, timestamp, showSparkle, imageUrl, generatedImages, isGeneratingImages, onSpeak, ttsEnabled }) => {
  const isAssistant = role === 'assistant';
  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.45,
        x: isAssistant ? -40 : 40,
        y: 16,
      }}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22, mass: 0.85 }}
      className={`flex gap-3 ${isAssistant ? 'flex-row' : 'flex-row-reverse'}`}
    >
      <div className={`max-w-[85%] flex flex-col gap-2 ${isAssistant ? '' : 'items-end'}`}>
        <motion.div whileHover={{ scale: 1.01 }}>
          <SpeechBubble variant={isAssistant ? 'assistant' : 'user'}>
            {imageUrl && (
              <img src={imageUrl} alt="uploaded" className="rounded-xl max-w-[220px] mb-3 object-cover border border-white/30" />
            )}
            <div className="space-y-2">{renderMessageContent(content, isAssistant)}</div>
            {showSparkle && <span className="ml-1 text-lg">✨</span>}
            {isGeneratingImages && (
              <div className="mt-3 flex items-center gap-2 text-sm text-white/80 font-medium">
                <motion.div
                  className="w-4 h-4 rounded-full border-2 border-white/40 border-t-[#FFD700]"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                />
                Generating styling visuals…
              </div>
            )}
            {generatedImages && generatedImages.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {generatedImages.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`Styling option ${i + 1}`}
                    className="rounded-xl w-full aspect-[3/4] object-cover border border-white/30 shadow-md"
                  />
                ))}
              </div>
            )}
          </SpeechBubble>
        </motion.div>
        <div className="flex items-center gap-2 px-1">
          <span className={`text-sm font-medium ${isAssistant ? 'text-white/70' : 'text-white/60'}`}>
            {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {isAssistant && ttsEnabled && onSpeak && (
            <button
              onClick={() => onSpeak(content)}
              className="text-white/50 hover:text-[#D4A017] transition text-xs"
              title="Read aloud"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────
const ChatbotAssistant: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const t = useTranslation();
  const { language: appLang } = useLanguage();
  const assistantLang: AssistantLang = appLang === 'ur' ? 'ur' : 'en';

  const design = useDesign();
  const designContext = useMemo(
    () =>
      buildIfaDesignContext(
        {
          smartFabricPieces: design.smartFabricPieces,
          fabricAnalysis: design.fabricAnalysis,
          fabricGeminiSummary: design.fabricGeminiSummary,
          measCardExtractedText: design.measCardExtractedText,
          lastDesignSelections: design.lastDesignSelections,
          lastFeasibilityResult: design.lastFeasibilityResult,
          studioGeneratedDesign: design.studioGeneratedDesign,
          selectedAccessories: design.selectedAccessories,
        },
        location.state as IfaNavigationState
      ),
    [
      design.smartFabricPieces,
      design.fabricAnalysis,
      design.fabricGeminiSummary,
      design.measCardExtractedText,
      design.lastDesignSelections,
      design.lastFeasibilityResult,
      design.studioGeneratedDesign,
      design.selectedAccessories,
      location.state,
    ]
  );

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [avatarMood, setAvatarMood] = useState<AvatarMood>('greeting');
  const [ttsEnabled, setTtsEnabled] = useState(() => getReadAloudEnabled());
  const [voiceMode, setVoiceMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [greeted, setGreeted] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [contextInjected, setContextInjected] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const voiceModeRef = useRef(voiceMode);
  const isTypingRef = useRef(isTyping);
  const isRefiningRef = useRef(isRefining);
  const isTalkingRef = useRef(isTalking);
  const handleSendRef = useRef<(text?: string, image?: File) => Promise<void>>();
  const beginVoiceChatListeningRef = useRef<() => void>();
  const sessionsRef = useRef<ChatSession[]>([]);
  const messagesRef = useRef<Message[]>([]);
  const activeSessionIdRef = useRef('');

  const persistChatsNow = useCallback(
    (
      nextMessages: Message[],
      nextSessions?: ChatSession[],
      activeId?: string
    ) => {
      const id = activeId ?? activeSessionIdRef.current;
      if (!id) return;
      const base = nextSessions ?? sessionsRef.current;
      persistChatSnapshot(base, id, nextMessages);
      const updated = base.map((s) =>
        s.id === id ? { ...s, messages: nextMessages } : s
      );
      sessionsRef.current = updated;
      messagesRef.current = nextMessages;
      setSessions(updated);
    },
    []
  );

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    voiceModeRef.current = voiceMode;
    if (voiceMode) setTtsEnabled(true);
  }, [voiceMode]);

  useEffect(() => {
    isTypingRef.current = isTyping;
  }, [isTyping]);

  useEffect(() => {
    isRefiningRef.current = isRefining;
  }, [isRefining]);

  useEffect(() => {
    isTalkingRef.current = isTalking;
  }, [isTalking]);

  useEffect(() => {
    setSpeechSupported(isSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // ── Load saved chat history from localStorage ──
  useEffect(() => {
    const stored = loadChats().map(sessionFromStored);
    const savedActiveId = getActiveChatId();

    if (stored.length > 0) {
      setSessions(stored);
      sessionsRef.current = stored;
      const active =
        (savedActiveId && stored.find((s) => s.id === savedActiveId)) || stored[0];
      setActiveSessionId(active.id);
      activeSessionIdRef.current = active.id;
      setMessages(active.messages);
      messagesRef.current = active.messages;
      setGreeted(active.messages.length > 0);
      setActiveChatId(active.id);
    } else {
      const id = Date.now().toString();
      const newSession: ChatSession = {
        id,
        title: 'New Chat',
        messages: [],
        createdAt: new Date(),
      };
      setSessions([newSession]);
      sessionsRef.current = [newSession];
      setActiveSessionId(id);
      activeSessionIdRef.current = id;
      setActiveChatId(id);
      persistChatSnapshot([newSession], id, []);
    }
    setHydrated(true);
  }, []);

  // Flush to localStorage when leaving the page (navigate away or close tab)
  useEffect(() => {
    const flush = () => {
      if (!activeSessionIdRef.current) return;
      persistChatSnapshot(
        sessionsRef.current,
        activeSessionIdRef.current,
        messagesRef.current
      );
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const switchToSession = useCallback((sess: ChatSession) => {
    stopIfaListening();
    setIsListening(false);
    // Save current chat before switching
    if (activeSessionIdRef.current) {
      persistChatSnapshot(
        sessionsRef.current,
        activeSessionIdRef.current,
        messagesRef.current
      );
    }
    setActiveSessionId(sess.id);
    activeSessionIdRef.current = sess.id;
    setActiveChatId(sess.id);
    setMessages(sess.messages);
    messagesRef.current = sess.messages;
    setGreeted(sess.messages.length > 0);
    setShowHistory(false);
    setInput('');
    setImagePreview(null);
    setPendingImage(null);
  }, []);

  const deleteSession = useCallback(
    (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const stored = deleteChatSession(loadChats(), sessionId);
      saveChats(stored);
      const nextSessions = stored.map(sessionFromStored);

      if (sessionId === activeSessionId) {
        if (nextSessions.length > 0) {
          switchToSession(nextSessions[0]);
          setSessions(nextSessions);
        } else {
          const id = Date.now().toString();
          const fresh: ChatSession = {
            id,
            title: 'New Chat',
            messages: [],
            createdAt: new Date(),
          };
          setSessions([fresh]);
          setActiveSessionId(id);
          setActiveChatId(id);
          setMessages([]);
          setGreeted(false);
          saveChats([sessionToStored(fresh)]);
        }
      } else {
        setSessions(nextSessions);
      }
    },
    [activeSessionId, switchToSession]
  );

  const startNewSession = useCallback(() => {
    stopIfaListening();
    stopSpeaking();
    setIsListening(false);
    // Save current chat before starting fresh
    if (activeSessionIdRef.current) {
      persistChatSnapshot(
        sessionsRef.current,
        activeSessionIdRef.current,
        messagesRef.current
      );
    }
    const id = Date.now().toString();
    const newSession: ChatSession = {
      id,
      title: 'New Chat',
      messages: [],
      createdAt: new Date(),
    };
    const next = [newSession, ...sessionsRef.current];
    sessionsRef.current = next;
    messagesRef.current = [];
    activeSessionIdRef.current = id;
    persistChatSnapshot(next, id, []);
    setSessions(next);
    setActiveSessionId(id);
    setActiveChatId(id);
    setMessages([]);
    setGreeted(false);
    setContextInjected(false);
    setShowHistory(false);
    setInput('');
    setImagePreview(null);
    setPendingImage(null);
  }, []);

  // ── Greeting for brand-new empty chats only ──
  useEffect(() => {
    if (!hydrated || greeted || messages.length > 0) return;
    setGreeted(true);

    const studioNote = designContext.fromDesignStudio
      ? assistantLang === 'ur'
        ? '\n• studio dress پر بات کریں یا کوئی نیا styling سوال پوچھیں'
        : '\n• Ask about your studio dress, or any new outfit idea'
      : '';

    const greetingText =
      assistantLang === 'ur'
        ? `سلام! میں **IFA** ہوں — آپ کی fashion assistant.${studioNote}\n• آج اپنے style کو discover کرنے میں کیسے مدد کروں؟`
        : `Hello! I'm **IFA**, your fashion assistant.${studioNote}\n• How can I help you discover your style today?`;

    setTimeout(() => {
      const msgs: Message[] = [
        {
          id: '1',
          role: 'assistant',
          content: greetingText,
          timestamp: new Date(),
          isPositive: true,
        },
      ];

      // Optional brief studio note — not forced into every reply
      if (designContext.fromDesignStudio && !contextInjected) {
        const ctxSummary = formatDesignContextForAssistant(designContext, assistantLang);
        if (ctxSummary) {
          msgs.push({
            id: 'ctx-1',
            role: 'assistant',
            content:
              assistantLang === 'ur'
                ? `**نوٹ:** Design Studio کی تفصیلات محفوظ ہیں — جب آپ "میری dress" یا "یہ design" کہیں گی تب استعمال کروں گی۔\n${ctxSummary}`
                : `**Note:** Your Design Studio details are saved — I'll use them when you ask about "my dress" or "this design".\n${ctxSummary}`,
            timestamp: new Date(),
            isPositive: true,
          });
          setContextInjected(true);
        }
      }

      setMessages(msgs);
      messagesRef.current = msgs;
      persistChatsNow(msgs);
      setAvatarMood('greeting');
      if (ttsEnabled) speak(greetingText);
      setTimeout(() => setAvatarMood('idle'), 3000);
    }, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, greeted, messages.length]);

  const speak = useCallback(
    (text: string) => {
      speakAssistantReply(
        text,
        assistantLang,
        () => {
          stopIfaListening();
          setIsListening(false);
          setIsTalking(true);
          setAvatarMood('talking');
        },
        () => {
          setIsTalking(false);
          setAvatarMood('idle');
          if (voiceModeRef.current && !isTypingRef.current && !isRefiningRef.current) {
            setTimeout(() => beginVoiceChatListeningRef.current?.(), 700);
          }
        }
      );
    },
    [assistantLang]
  );

  const beginVoiceChatListening = useCallback(async () => {
    if (!voiceModeRef.current || isTypingRef.current || isRefiningRef.current || isTalkingRef.current) {
      return;
    }
    if (isIfaListening()) return;

    setVoiceError(null);
    await startIfaListening('voice-chat', assistantLang, {
      onInterim: (text) => setInput(text),
      onFinal: (text) => {
        setInput('');
        void handleSendRef.current?.(text);
      },
      onError: (msg) => {
        setVoiceError(msg);
        setIsListening(false);
        setAvatarMood('idle');
      },
      onListeningChange: (active) => {
        setIsListening(active);
        setAvatarMood(active ? 'listening' : 'idle');
      },
    });
  }, [assistantLang]);

  useEffect(() => {
    beginVoiceChatListeningRef.current = () => {
      void beginVoiceChatListening();
    };
  }, [beginVoiceChatListening]);

  const handleVoiceModeToggle = useCallback(async () => {
    if (voiceMode) {
      stopIfaListening();
      stopSpeaking();
      setIsListening(false);
      setVoiceMode(false);
      setVoiceError(null);
      setAvatarMood('idle');
      return;
    }

    if (!speechSupported) {
      setVoiceError(
        assistantLang === 'ur'
          ? 'Voice Chat Chrome یا Edge میں استعمال کریں۔'
          : 'Voice Chat requires Chrome or Edge browser.'
      );
      return;
    }

    setVoiceMode(true);
    setTtsEnabled(true);
    setVoiceError(null);
    setTimeout(() => void beginVoiceChatListening(), 400);
  }, [voiceMode, speechSupported, assistantLang, beginVoiceChatListening]);

  const toggleListening = useCallback(async () => {
    if (!speechSupported) {
      setVoiceError(
        assistantLang === 'ur'
          ? 'Voice input Chrome یا Edge میں استعمال کریں۔'
          : 'Voice input requires Chrome or Edge browser.'
      );
      return;
    }

    if (isIfaListening() || isListening) {
      const text = stopIfaListening();
      setIsListening(false);
      setAvatarMood('idle');
      setVoiceError(null);
      if (text) void handleSendRef.current?.(text);
      return;
    }

    if (isTyping || isRefining) return;

    setVoiceError(null);
    stopSpeaking();
    setInput('');

    await startIfaListening('manual', assistantLang, {
      onInterim: (text) => setInput(text),
      onFinal: () => {
        /* manual mode sends only when user taps mic again */
      },
      onError: (msg) => {
        setVoiceError(msg);
        setIsListening(false);
        setAvatarMood('idle');
      },
      onListeningChange: (active) => {
        setIsListening(active);
        setAvatarMood(active ? 'listening' : 'idle');
      },
    });
  }, [speechSupported, assistantLang, isListening, isTyping, isRefining]);

  useEffect(() => {
    return () => {
      stopIfaListening();
      stopSpeaking();
    };
  }, []);

  const handleSend = useCallback(
    async (text?: string, image?: File) => {
      if (isTyping || isRefining) return;
      const rawValue = (text ?? input).trim();
      const imageFile = image ?? pendingImage ?? undefined;
      if (!rawValue && !imageFile) return;

      stopIfaListening();
      setIsListening(false);
      setVoiceError(null);
      setInput('');
      setImagePreview(null);
      setPendingImage(null);
      setIsRefining(true);
      setAvatarMood('thinking');

      const refinedValue = rawValue
        ? await refineUserInput(rawValue, {
            lang: assistantLang,
            designContext,
            hasImage: Boolean(imageFile),
          })
        : assistantLang === 'ur'
          ? 'براہ کرم میری اپ لوڈ کی گئی تصویر دیکھیں اور fashion مشورہ دیں۔'
          : 'Please review my uploaded photo and give fashion advice.';

      setIsRefining(false);

      let imageUrl: string | undefined;
      let userImageDataUrl: string | undefined;
      if (imageFile) {
        imageUrl = URL.createObjectURL(imageFile);
        try {
          userImageDataUrl = await fileToDataUrl(imageFile);
        } catch {
          /* vision optional */
        }
      }

      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: refinedValue,
        timestamp: new Date(),
        imageUrl,
      };

      const withUser = [...messagesRef.current, userMessage];
      setMessages(withUser);
      persistChatsNow(withUser);
      setIsTyping(true);
      setAvatarMood('thinking');

      const history = withUser.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await generateIfaChatReply(refinedValue, {
        lang: assistantLang,
        hasImage: Boolean(imageFile),
        designContext,
        history,
        userImageDataUrl,
      });

      const assistantId = (Date.now() + 1).toString();
      const needsImages = response.imagePrompts.length > 0;

      const assistantMsg: Message = {
        id: assistantId,
        role: 'assistant',
        content: response.content,
        timestamp: new Date(),
        isPositive: response.isPositive,
        isGeneratingImages: needsImages,
      };

      const withAssistant = [...withUser, assistantMsg];
      setMessages(withAssistant);
      persistChatsNow(withAssistant);
      setIsTyping(false);
      setAvatarMood('happy');
      if (ttsEnabled || voiceMode) {
        speak(response.content);
      } else if (voiceModeRef.current) {
        setTimeout(() => beginVoiceChatListeningRef.current?.(), 700);
      }

      if (needsImages) {
        setAvatarMood('thinking');
        try {
          const images = await generateStylingImages(response.imagePrompts);
          const withImages = withAssistant.map((m) =>
            m.id === assistantId
              ? { ...m, generatedImages: images, isGeneratingImages: false }
              : m
          );
          setMessages(withImages);
          persistChatsNow(withImages);
        } catch (err) {
          console.warn('[IFA] Styling image generation failed:', err);
          const withoutLoading = withAssistant.map((m) =>
            m.id === assistantId ? { ...m, isGeneratingImages: false } : m
          );
          setMessages(withoutLoading);
          persistChatsNow(withoutLoading);
        }
      }

      setTimeout(() => {
        if (!isTalking) setAvatarMood('idle');
      }, 2200);
    },
    [
      isTyping,
      isRefining,
      input,
      pendingImage,
      assistantLang,
      designContext,
      ttsEnabled,
      voiceMode,
      speak,
      persistChatsNow,
      isTalking,
    ]
  );

  useEffect(() => {
    handleSendRef.current = handleSend;
  }, [handleSend]);

  const handleImageSelect = (file: File) => {
    setImagePreview(URL.createObjectURL(file));
    setPendingImage(file);
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleImageSelect(e.dataTransfer.files[0]);
  }, []);

  const quickPrompts =
    assistantLang === 'ur'
      ? ['یہ neckline کیسا ہے؟', 'کپڑا ٹھیک ہے؟', 'accessories مشورہ', 'try-on tips']
      : ['Will this neckline suit me?', 'Show me evening styling ideas', 'Is my fabric enough?', 'Accessory tips'];

  const typingLabel = isRefining
    ? assistantLang === 'ur'
      ? 'آپ کا پیغام سمجھ رہی ہوں…'
      : 'Understanding your message…'
    : assistantLang === 'ur'
      ? 'IFA سوچ رہی ہے…'
      : 'IFA is typing…';

  const renderChatHistoryPanel = (className?: string) => (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-white/60 uppercase tracking-widest font-semibold">
          {assistantLang === 'ur' ? 'محفوظ چیٹس' : 'Saved Chats'}
        </p>
        <span className="text-xs text-white/40">{sessions.length}</span>
      </div>
      {sessions.length === 0 ? (
        <p className="text-sm text-white/40 italic py-2">
          {assistantLang === 'ur' ? 'ابھی کوئی محفوظ چیٹ نہیں' : 'No saved chats yet'}
        </p>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {sessions.map((sess) => (
            <div
              key={sess.id}
              role="button"
              tabIndex={0}
              onClick={() => switchToSession(sess)}
              onKeyDown={(e) => e.key === 'Enter' && switchToSession(sess)}
              className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition cursor-pointer group flex items-start gap-2 ${
                activeSessionId === sess.id
                  ? 'bg-[#D4A017]/30 text-white border border-[#D4A017]/50'
                  : 'bg-white/10 text-white/75 hover:bg-white/15 border border-transparent'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{sess.title}</div>
                <div className="text-white/40 text-xs mt-0.5 flex gap-2">
                  <span>{sess.createdAt.toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                  <span>·</span>
                  <span>
                    {sess.messages.length}{' '}
                    {assistantLang === 'ur' ? 'پیغامات' : 'messages'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => deleteSession(sess.id, e)}
                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-white/50 hover:text-red-300 hover:bg-red-500/20 transition shrink-0"
                title={assistantLang === 'ur' ? 'حذف کریں' : 'Delete chat'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#8B1538]">
      <FashionAmbienceStyles />
      <AnimatedBackground />
      <FashionAmbientOrbs className="z-[1]" />
      <FashionFloatingBubbles count={22} className="fixed inset-0 z-[2]" />

      {/* ── Top Bar ── */}
      <div className="relative z-10 flex items-center justify-between gap-4 p-4 lg:p-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5 text-white" />
          </Button>
          <h1 className="flex items-center text-2xl lg:text-3xl font-extrabold text-white tracking-wide gap-2">
            <MessageSquare className="w-6 h-6 text-[#D4A017]" />
            <span className="hidden sm:inline">{t('intelligentFashionAssistant')}</span>
            <span className="sm:hidden">IFA</span>
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Voice conversation mode */}
          <button
            type="button"
            onClick={() => void handleVoiceModeToggle()}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition border ${
              voiceMode
                ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-900/30'
                : 'bg-white/15 border-white/20 text-white hover:bg-white/25'
            }`}
          >
            <Radio className={`w-5 h-5 ${voiceMode ? 'animate-pulse' : ''}`} />
            <span className="hidden sm:inline">{voiceMode ? 'Voice On' : 'Voice Chat'}</span>
          </button>
          {/* New Chat */}
          <button
            onClick={startNewSession}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 text-sm font-semibold transition border border-white/20"
          >
            <PlusCircle className="w-5 h-5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
          {/* History */}
          <button
            onClick={() => setShowHistory((v) => !v)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition border ${
              showHistory ? 'bg-[#D4A017] border-[#D4A017] text-white' : 'bg-white/15 border-white/20 text-white hover:bg-white/25'
            }`}
          >
            <History className="w-5 h-5" />
            <span className="hidden sm:inline">History</span>
          </button>
          {/* TTS */}
          <button
            onClick={() => {
              setTtsEnabled((v) => {
                const next = !v;
                setReadAloudEnabled(next);
                if (!next) stopSpeaking();
                return next;
              });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition border ${
              ttsEnabled ? 'bg-[#D4A017] border-[#D4A017] text-white' : 'bg-white/15 border-white/20 text-white hover:bg-white/25'
            }`}
          >
            {ttsEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            <span className="hidden sm:inline">{ttsEnabled ? 'TTS On' : 'TTS Off'}</span>
          </button>
        </div>
      </div>

      {/* ── Main Layout ── */}
      <div className="relative z-10 grid lg:grid-cols-[minmax(360px,400px)_1fr] gap-4 px-4 lg:px-6 pb-6">

        {/* ── Avatar Panel ── */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:flex flex-col rounded-3xl bg-gradient-to-b from-white/15 via-white/10 to-[#6B1028]/40 backdrop-blur-xl border-2 border-[#D4A017]/35 shadow-2xl shadow-black/20 overflow-hidden"
        >
          {/* Panel header */}
          <div className="px-5 py-4 border-b border-[#D4A017]/25 bg-gradient-to-r from-[#D4A017]/20 via-transparent to-[#D4A017]/10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D4A017] to-[#FFD700] flex items-center justify-center shadow-lg">
                <span className="text-[#5A0A1F] font-extrabold text-sm">IFA</span>
              </div>
              <div>
                <p className="text-white font-extrabold text-lg tracking-wide">IFA</p>
                <p className="text-sm text-[#FFD700] font-semibold">Intelligent Fashion Assistant</p>
              </div>
            </div>
          </div>

          {/* Animated fashion avatar — prominent portrait */}
          <div
            className="relative flex-shrink-0 flex items-center justify-center w-full pt-6 pb-4 px-4 overflow-visible"
            style={{ minHeight: 440 }}
          >
            <div className="absolute inset-4 rounded-3xl bg-gradient-to-b from-[#D4A017]/15 via-white/5 to-[#8B1538]/30 pointer-events-none z-0 ring-1 ring-[#D4A017]/20" />
            <motion.div
              className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[80%] max-w-[260px] h-14 rounded-full pointer-events-none z-0"
              style={{
                background: 'radial-gradient(ellipse, rgba(212,160,23,0.5) 0%, transparent 72%)',
                filter: 'blur(12px)',
              }}
              animate={{ opacity: [0.5, 1, 0.5], scaleX: [1, 1.12, 1] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <div className="relative z-20 w-full flex justify-center items-center">
              <FashionStylistAvatar
                size="large"
                state={mapMoodToFashionState(avatarMood, isTalking, isTyping)}
                isSpeaking={isTalking}
              />
            </div>
          </div>

          {/* Info strip */}
          <div className="px-5 pb-5 pt-2 flex flex-col items-center gap-4 bg-gradient-to-b from-transparent to-[#5A0A1F]/30">
            <p className="text-base text-white/85 font-medium text-center italic">
              A designer&apos;s eye, powered by AI
            </p>

            {/* Status */}
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/15 border-2 border-white/20 shadow-md">
              <motion.div
                className={`w-2.5 h-2.5 rounded-full ${
                  isTalking ? 'bg-[#D4A017]' :
                  avatarMood === 'thinking' || isTyping ? 'bg-yellow-400' :
                  avatarMood === 'listening' ? 'bg-blue-400' :
                  'bg-emerald-400'
                }`}
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              />
              <span className="text-sm font-semibold text-white">
                {isTalking ? 'Speaking…' :
                 avatarMood === 'thinking' || isTyping ? 'Thinking…' :
                 avatarMood === 'listening' ? 'Listening…' :
                 avatarMood === 'happy' ? 'Delighted!' :
                 avatarMood === 'greeting' ? 'Welcome!' : 'Ready'}
              </span>
            </div>

            {/* App language (synced with settings) */}
            <div className="w-full rounded-2xl bg-white/10 border border-[#D4A017]/25 px-4 py-3 text-center">
              <p className="text-xs text-white/60 uppercase tracking-widest mb-1 font-semibold">
                {assistantLang === 'ur' ? 'زبان' : 'Language'}
              </p>
              <p className="text-base font-bold text-[#FFD700]">
                {assistantLang === 'ur' ? 'اردو (App settings)' : 'English (App settings)'}
              </p>
            </div>
          </div>

          {/* Chat history panel (sidebar — desktop) */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="border-t border-white/15 overflow-hidden"
              >
                <div className="p-4">
                  {renderChatHistoryPanel()}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ── Chat Canvas ── */}
        <div
          onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop}
          className={`relative flex flex-col rounded-3xl bg-white/10 backdrop-blur-xl border overflow-hidden transition ${
            dragActive ? 'border-[#D4A017] border-2' : 'border-white/20'
          }`}
          style={{ minHeight: '75vh' }}
        >
          {/* History overlay — visible on mobile/tablet when History is toggled */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="lg:hidden absolute top-0 left-0 right-0 z-30 p-4 bg-[#5A0A1F]/95 backdrop-blur-md border-b border-[#D4A017]/40 shadow-xl"
              >
                {renderChatHistoryPanel()}
              </motion.div>
            )}
          </AnimatePresence>
          <FashionGlowRings variant="panel" showOrbitDots className="z-0" />
          <FashionFloatingBubbles count={10} className="absolute inset-0 z-[1] rounded-3xl" />

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#9A3A5B]/30 relative z-[2]">
            {designContext.fromDesignStudio && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className="rounded-2xl border-2 border-[#D4A017]/50 bg-white/15 px-4 py-3 text-sm font-semibold text-white shadow-lg"
              >
                {assistantLang === 'ur'
                  ? '✨ Design Studio سے آئیں — "میری dress" پر studio context، یا کوئی نیا styling سوال'
                  : '✨ From Design Studio — say "my dress" for studio context, or ask any new styling question'}
              </motion.div>
            )}
            {dragActive && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 rounded-3xl backdrop-blur-sm">
                <p className="text-white text-xl font-bold">Drop image here ✨</p>
              </div>
            )}
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id} role={msg.role} content={msg.content}
                  timestamp={msg.timestamp} showSparkle={msg.isPositive}
                  imageUrl={msg.imageUrl}
                  generatedImages={msg.generatedImages}
                  isGeneratingImages={msg.isGeneratingImages}
                  onSpeak={speak} ttsEnabled={ttsEnabled}
                />
              ))}
            </AnimatePresence>
            {isTyping && <TypingIndicator label={typingLabel} />}
            {isRefining && !isTyping && <TypingIndicator label={typingLabel} />}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts */}
          <div className="relative z-[2] px-4 pb-2 pt-2 flex gap-2 flex-wrap bg-[#A44667]/35 border-t border-white/10">
            {quickPrompts.map((p, i) => (
              <motion.button
                key={i} onClick={() => handleSend(p)}
                whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                className="px-4 py-2 rounded-full bg-[#B85C7A]/40 text-white text-sm font-medium hover:bg-[#C86A88]/55 transition border border-white/20"
              >
                {p}
              </motion.button>
            ))}
          </div>

          {/* Mobile: voice + history strip */}
          <div className="relative z-[2] lg:hidden px-4 pb-1 flex items-center gap-2 flex-wrap bg-[#A44667]/20">
            <span className="text-xs text-white/50 uppercase tracking-widest">
              {assistantLang === 'ur' ? 'زبان:' : 'Lang:'}
            </span>
            <span className="text-sm font-semibold text-[#D4A017]">
              {assistantLang === 'ur' ? 'اردو' : 'EN'}
            </span>
            <button
              type="button"
              onClick={() => void handleVoiceModeToggle()}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold transition ${
                voiceMode ? 'bg-emerald-600 text-white' : 'bg-white/15 text-white/80'
              }`}
            >
              Voice
            </button>
            <button
              onClick={startNewSession}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-white/80 text-sm border border-white/15"
            >
              <PlusCircle className="w-4 h-4" /> New
            </button>
          </div>

          {/* Image preview */}
          <AnimatePresence>
            {imagePreview && (
              <motion.div
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="px-4 pb-2"
              >
                <div className="relative inline-block">
                  <img src={imagePreview} alt="preview" className="h-20 rounded-xl object-cover border border-white/30" />
                  <button onClick={() => { setImagePreview(null); setPendingImage(null); }}
                    className="absolute -top-2 -right-2 bg-red-500 rounded-full p-0.5">
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Input bar */}
          <div className="relative z-[2] flex flex-col gap-2 p-4 border-t border-[#C77492]/30 bg-[#5B1633]/80">
            <FashionGlowRings variant="compact" rounded="rounded-2xl" className="z-0" />
            {(voiceError || isListening || voiceMode) && (
              <p className="relative z-[2] text-xs sm:text-sm font-medium px-1">
                {voiceError ? (
                  <span className="text-red-300">{voiceError}</span>
                ) : isListening && voiceMode ? (
                  <span className="text-emerald-300">
                    {assistantLang === 'ur'
                      ? '🔴 Voice Chat فعال — بولیں، رکنے پر خود بھیج دیا جائے گا'
                      : '🔴 Voice Chat active — speak, pauses auto-send your message'}
                  </span>
                ) : isListening ? (
                  <span className="text-red-300">
                    {assistantLang === 'ur'
                      ? '🔴 سن رہی ہوں… مائیک دوبارہ دبائیں بھیجنے کے لیے'
                      : '🔴 Listening… tap mic again to send'}
                  </span>
                ) : (
                  <span className="text-emerald-300">
                    {assistantLang === 'ur'
                      ? '🟢 Voice Chat آن — بولیں، IFA جواب سنائے گی'
                      : '🟢 Voice Chat on — speak naturally, IFA will reply aloud'}
                  </span>
                )}
              </p>
            )}
            <div className="relative z-[2] flex items-center gap-2.5">
            <input type="file" accept="image/*" onChange={(e) => { if (e.target.files?.[0]) handleImageSelect(e.target.files[0]); }}
              className="hidden" id="image-upload" />
            <label
              htmlFor="image-upload"
              className="cursor-pointer flex-shrink-0 h-12 w-12 rounded-full bg-gradient-to-br from-[#FFD700]/25 to-[#D4A017]/20 border-2 border-[#FFD700]/60 hover:border-[#FFD700] hover:from-[#FFD700]/35 flex items-center justify-center transition shadow-lg group"
              title={assistantLang === 'ur' ? 'تصویر اپ لوڈ کریں' : 'Upload image'}
            >
              <ImageIcon className="w-6 h-6 text-[#FFD700] group-hover:scale-110 transition-transform" />
            </label>
            <button
              type="button"
              onClick={() => void toggleListening()}
              disabled={!speechSupported || isTyping || isRefining}
              className={`flex-shrink-0 h-12 w-12 rounded-full border-2 flex items-center justify-center shadow-lg ${
                !speechSupported
                  ? 'opacity-40 cursor-not-allowed bg-white/10 border-white/20 text-white/40'
                  : isListening
                    ? 'bg-red-600/40 border-red-400 text-white ring-2 ring-red-400/60'
                    : 'bg-gradient-to-br from-[#FFD700]/25 to-[#D4A017]/20 border-[#FFD700]/60 text-[#FFD700] hover:border-[#FFD700] hover:from-[#FFD700]/35 transition-colors'
              }`}
              title={
                !speechSupported
                  ? assistantLang === 'ur'
                    ? 'Voice input سپورٹ نہیں'
                    : 'Voice input not supported in this browser'
                  : isListening
                    ? assistantLang === 'ur'
                      ? 'بولنا بند کریں اور بھیجیں'
                      : 'Tap again to stop & send'
                    : assistantLang === 'ur'
                      ? 'آواز سے لکھیں — مائیک دبائیں'
                      : 'Tap mic to speak, tap again to send'
              }
            >
              {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                isListening
                  ? assistantLang === 'ur'
                    ? 'سن رہی ہوں…'
                    : 'Listening… speak now'
                  : t('askIFAaboutFitFabricOrDesign')
              }
              className="flex-1 h-12 px-5 rounded-full bg-white/15 text-white placeholder-white/50 outline-none focus:ring-2 focus:ring-[#D4A017] text-base border border-white/10"
            />
            <motion.button
              onClick={() => handleSend()}
              disabled={(!input.trim() && !pendingImage) || isTyping || isRefining}
              whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }}
              className="h-12 w-12 rounded-full bg-gradient-to-br from-[#D4A017] to-[#9B6E00] flex items-center justify-center disabled:opacity-40 shadow-lg flex-shrink-0 border-2 border-[#FFD700]/40"
            >
              <Send className="w-5 h-5 text-white" />
            </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatbotAssistant;