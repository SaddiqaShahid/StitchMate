import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ChatAvatar } from './ChatAvatar';
import { TypingIndicator } from './TypingIndicator';
import { GuidanceMessageContent } from './GuidanceMessageContent';
import { Button } from '@/components/ui/button';
import {
  generateGuidanceReply,
  getGuideGreeting,
  isDemoRequest,
  type GuidanceLink,
} from '@/lib/guidanceAgentApi';
import { getQuickGuidePrompts } from '@/lib/siteGuideRoutes';
import { useLanguage } from '@/contexts/LanguageContext';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  links?: GuidanceLink[];
}

export const ChatWidget: React.FC = () => {
  const navigate = useNavigate();
  const { language: appLang } = useLanguage();
  const guideLang = appLang === 'ur' ? 'ur' : 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const greeting = getGuideGreeting(guideLang);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: greeting.content,
      links: greeting.links,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const closeOnNavigate = useCallback(() => {
    setIsOpen(false);
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    const history = [...messages, userMessage].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const response = await generateGuidanceReply(trimmed, {
      lang: guideLang,
      history,
    });

    setMessages((prev) => [
      ...prev,
      {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.content,
        links: response.links,
        timestamp: new Date(),
      },
    ]);
    setIsTyping(false);

    if (isDemoRequest(trimmed)) {
      closeOnNavigate();
      navigate('/dashboard?demo=1');
    }
  };

  const handleSend = () => void sendMessage(input);

  const quickPrompts = getQuickGuidePrompts(guideLang);

  return (
    <>
      {/* Floating button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="fixed bottom-6 right-6 z-50"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{ overflow: 'visible' }}
          >
            <motion.button
              type="button"
              onClick={() => setIsOpen(true)}
              className="relative group p-9"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              style={{ overflow: 'visible' }}
              aria-label="Open StitchMate Guide"
            >
              <motion.div
                className="absolute inset-5 rounded-full bg-gradient-to-r from-primary via-rose to-gold blur-md"
                animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <div className="relative p-1 rounded-full bg-gradient-to-br from-primary via-rose to-gold">
                <ChatAvatar size="lg" mood={isHovered ? 'excited' : 'happy'} isHovered={isHovered} />
              </div>
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    initial={{ opacity: 0, x: 10, scale: 0.9 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 10, scale: 0.9 }}
                    className="absolute right-full mr-3 top-1/2 -translate-y-1/2 bg-card border border-border rounded-xl px-4 py-2 shadow-lg whitespace-nowrap z-10"
                  >
                    <p className="text-sm font-medium text-foreground">
                      {guideLang === 'ur' ? 'App guide & help' : 'App guide & help'} 🧭
                    </p>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 w-2 h-2 rotate-45 bg-card border-r border-t border-border" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Guide panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-6 right-6 z-50 w-[380px] max-h-[min(580px,calc(100vh-3rem))] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-border/50 bg-card"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-primary/90 via-rose/80 to-gold/70 p-4 flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Compass className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-primary-foreground truncate">
                  StitchMate Guide
                </h3>
                <p className="text-xs text-primary-foreground/85">
                  {isTyping ? 'Guide is typing…' : 'App help & navigation'}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="text-primary-foreground hover:bg-primary-foreground/20 shrink-0"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-card via-background to-card/50 min-h-0">
              {messages.map((message, index) => (
                <motion.div
                  key={message.id}
                  initial={index === messages.length - 1 ? { opacity: 0, y: 12 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-2.5 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  {message.role === 'assistant' && (
                    <div className="shrink-0 pt-1">
                      <ChatAvatar size="sm" mood={isTyping && index === messages.length - 1 ? 'thinking' : 'happy'} />
                    </div>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-3 shadow-sm ${
                      message.role === 'assistant'
                        ? 'bg-gradient-to-br from-rose/15 to-primary/10 border border-rose/25'
                        : 'bg-primary/15 border border-primary/25 text-foreground'
                    }`}
                  >
                    {message.role === 'assistant' ? (
                      <GuidanceMessageContent
                        content={message.content}
                        links={message.links}
                        onNavigate={closeOnNavigate}
                      />
                    ) : (
                      <p className="text-sm leading-relaxed">{message.content}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground mt-2 opacity-70">
                      {message.timestamp.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </motion.div>
              ))}

              <AnimatePresence>
                {isTyping && <TypingIndicator typingLabel="Guide is typing..." />}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>

            {/* Quick prompts */}
            <div className="px-3 py-2 border-t border-border/40 bg-muted/30 shrink-0">
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => void sendMessage(p)}
                    disabled={isTyping}
                    className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-background border border-border/60 hover:border-primary/40 hover:bg-primary/5 transition disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <div className="p-3 bg-card border-t border-border/50 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    guideLang === 'ur'
                      ? 'Kya karna chahte hain?'
                      : 'What would you like to do?'
                  }
                  className="flex-1 h-10 px-3 bg-muted/50 border border-border/50 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none text-sm"
                />
                <motion.button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  className="h-10 px-3 rounded-xl bg-gradient-to-r from-primary to-rose text-primary-foreground font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-md"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
