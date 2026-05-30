import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type AvatarMood = 'idle' | 'happy' | 'thinking' | 'greeting' | 'farewell' | 'excited';
const IFA_AVATAR_SRC = '/images/ifa-avatar-girl.png';

interface ChatAvatarProps {
  isTyping?: boolean;
  isHovered?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  mood?: AvatarMood;
  showSpeechBubble?: boolean;
  speechText?: string;
  /** Lip-sync style mouth motion while TTS plays */
  isSpeaking?: boolean;
}

export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  isTyping = false,
  isHovered = false,
  size = 'lg',
  mood = 'idle',
  showSpeechBubble = false,
  speechText = '',
  isSpeaking = false,
}) => {
  const [currentMood, setCurrentMood] = useState<AvatarMood>(mood);

  useEffect(() => {
    setCurrentMood(mood);
  }, [mood]);

  const sizeConfig = {
    sm: { container: 64 },
    md: { container: 96 },
    lg: { container: 128 },
    xl: { container: 180 },
  };

  const config = sizeConfig[size];

  return (
    <div className="relative" style={{ overflow: 'visible' }}>
      {/* Speech Bubble */}
      <AnimatePresence>
        {showSpeechBubble && speechText && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.8 }}
            className="absolute -top-14 left-1/2 -translate-x-1/2 bg-primary-foreground px-4 py-2 rounded-2xl shadow-lg text-sm font-medium whitespace-nowrap z-10 border border-primary/20"
          >
            {speechText}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-primary-foreground border-r border-b border-primary/20" />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="relative cursor-pointer"
        style={{ width: config.container, height: config.container, overflow: 'visible' }}
        animate={{
          y: currentMood === 'excited' ? [0, -6, 0] : isHovered ? [0, -3, 0] : 0,
          rotate: currentMood === 'greeting' || currentMood === 'farewell' ? [0, -4, 4, -4, 0] : 0,
        }}
        transition={{ duration: 0.5, repeat: currentMood === 'excited' ? Infinity : 0 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {/* Outer Glow */}
        <motion.div
          className="absolute inset-0 rounded-full blur-xl opacity-60"
          style={{ background: 'linear-gradient(135deg, #FFB6C1, #DDA0DD, #FFD700)' }}
          animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
          transition={{ duration: 2.5, repeat: Infinity }}
        />

        {/* Main Face Circle */}
        <div
          className="relative w-full h-full rounded-full overflow-hidden shadow-2xl"
          style={{ boxShadow: '0 8px 32px rgba(255, 182, 193, 0.4), 0 4px 16px rgba(221, 160, 221, 0.3)' }}
        >
          {/* Gradient Border Ring */}
          <div
            className="absolute inset-0 rounded-full p-[3px]"
            style={{ background: 'linear-gradient(135deg, #FF69B4, #FFB6C1, #DDA0DD, #E6E6FA)' }}
          >
            {/* Skin Base */}
            <div
              className="w-full h-full rounded-full relative overflow-hidden"
              style={{ background: 'linear-gradient(180deg, #FFECD2 0%, #FCE1C6 40%, #F8D5B8 100%)' }}
            >
              <img
                src={IFA_AVATAR_SRC}
                alt="IFA avatar"
                className="absolute inset-0 h-full w-full object-cover object-[center_18%] scale-[1.08]"
                draggable={false}
              />

              {/* Subtle light layer for premium depth */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 38%, rgba(139,21,56,0.18) 100%)' }}
              />

              {/* Sparkles for excited mood */}
              {currentMood === 'excited' && (
                <>
                  {[...Array(5)].map((_, i) => (
                    <motion.div
                      key={i}
                      className="absolute"
                      style={{
                        fontSize: size === 'xl' ? 14 : size === 'lg' ? 12 : 10,
                        left: `${15 + i * 18}%`,
                        top: `${5 + (i % 2) * 12}%`,
                        color: '#FFD700',
                      }}
                      animate={{
                        scale: [0, 1.2, 0],
                        rotate: [0, 180, 360],
                        opacity: [0, 1, 0],
                      }}
                      transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }}
                    >
                      ✦
                    </motion.div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Waving Hand */}
        <AnimatePresence>
          {(currentMood === 'greeting' || currentMood === 'farewell' || isHovered) && (
            <motion.div
              initial={{ opacity: 0, x: 15, scale: 0.5 }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
                rotate: [0, 20, -12, 20, -8, 15, 0],
              }}
              exit={{ opacity: 0, x: 15, scale: 0.5 }}
              transition={{
                duration: 0.25,
                rotate: { duration: 1, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="absolute"
              style={{
                right: '-12%',
                bottom: '18%',
                fontSize: size === 'xl' ? 28 : size === 'lg' ? 22 : 16,
              }}
            >
              👋
            </motion.div>
          )}
        </AnimatePresence>

        {/* Thinking Bubbles */}
        <AnimatePresence>
          {currentMood === 'thinking' && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              className="absolute -top-3 -right-1"
            >
              {[...Array(3)].map((_, i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    background: 'linear-gradient(135deg, hsl(var(--muted)), hsl(var(--muted-foreground) / 0.2))',
                    width: 5 + i * 4,
                    height: 5 + i * 4,
                    right: i * 7,
                    top: -i * 5,
                    border: '1px solid hsl(var(--border))',
                  }}
                  animate={{ y: [0, -2, 0], opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Typing Glow */}
        {(isTyping || isSpeaking) && (
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ border: '2px solid hsl(var(--primary))' }}
            animate={{ scale: [1, 1.1, 1], opacity: [0.6, 0.3, 0.6] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
        )}

        {/* Hearts floating on happy/excited */}
        {(currentMood === 'happy' || currentMood === 'excited') && (
          <>
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={`heart-${i}`}
                className="absolute text-primary"
                style={{
                  fontSize: size === 'xl' ? 12 : 10,
                  left: `${20 + i * 30}%`,
                  bottom: '100%',
                }}
                initial={{ y: 0, opacity: 0 }}
                animate={{
                  y: [0, -20, -40],
                  opacity: [0, 1, 0],
                  x: [0, i % 2 === 0 ? 8 : -8, i % 2 === 0 ? 15 : -15],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  delay: i * 0.5,
                }}
              >
                💕
              </motion.div>
            ))}
          </>
        )}
      </motion.div>
    </div>
  );
};
