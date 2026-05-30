import React from 'react';
import { cn } from '@/lib/utils';

interface SpeechBubbleProps {
  variant: 'assistant' | 'user';
  children: React.ReactNode;
  className?: string;
}

/** Comic-style speech bubble with rounded corners and a sharp tail. */
export function SpeechBubble({ variant, children, className }: SpeechBubbleProps) {
  const isAssistant = variant === 'assistant';

  return (
    <div className={cn('relative inline-block max-w-full pb-2.5', className)}>
      <div
        className={cn(
          'relative z-10 px-5 py-3.5 border-2 shadow-xl backdrop-blur-md rounded-3xl text-white',
          isAssistant
            ? 'bg-white/25 border-white/35'
            : 'bg-white/35 border-white/45',
        )}
      >
        {children}
      </div>

      {/* Sharp triangular tail — bottom-left (assistant) or bottom-right (user) */}
      <svg
        className={cn(
          'absolute z-[5] pointer-events-none',
          isAssistant ? 'left-5' : 'right-5',
        )}
        style={{ top: 'calc(100% - 7px)' }}
        width="26"
        height="18"
        viewBox="0 0 26 18"
        aria-hidden
      >
        {isAssistant ? (
          <path
            d="M 7 1 H 24 L 3 17 Z"
            fill="rgba(255,255,255,0.25)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M 2 1 H 19 L 23 17 Z"
            fill="rgba(255,255,255,0.35)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}
