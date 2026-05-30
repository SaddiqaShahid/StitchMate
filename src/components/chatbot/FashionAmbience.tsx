import React, { useEffect, useState, useMemo } from 'react';

const FLOATING_ICONS = ['✦', '◆', '❋', '✿', '⟡', '✧', '⬡', '◈'];

export function FashionAmbienceStyles() {
  return (
    <style>{`
      @keyframes ifa-float-up {
        0% { transform: translateY(0) rotate(0deg); opacity: 0; }
        10% { opacity: 0.45; }
        90% { opacity: 0.18; }
        100% { transform: translateY(-110%) rotate(360deg); opacity: 0; }
      }
      @keyframes ifa-ring-pulse {
        0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.5; }
        50% { transform: translate(-50%, -50%) scale(1.06); opacity: 1; }
      }
      @keyframes ifa-frame-ring-pulse {
        0%, 100% { opacity: 0.45; }
        50% { opacity: 0.95; }
      }
      @keyframes ifa-bg-pulse {
        0%, 100% { opacity: 0.25; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(1.08); }
      }
      @keyframes ifa-orbit-dot {
        from { transform: rotate(0deg) translateX(var(--orbit-r, 80px)) rotate(0deg); }
        to { transform: rotate(360deg) translateX(var(--orbit-r, 80px)) rotate(-360deg); }
      }
      @keyframes ifa-orbit-dot-2 {
        from { transform: rotate(120deg) translateX(var(--orbit-r, 80px)) rotate(-120deg); }
        to { transform: rotate(480deg) translateX(var(--orbit-r, 80px)) rotate(-480deg); }
      }
      @keyframes ifa-orbit-dot-3 {
        from { transform: rotate(240deg) translateX(var(--orbit-r, 80px)) rotate(-240deg); }
        to { transform: rotate(600deg) translateX(var(--orbit-r, 80px)) rotate(-600deg); }
      }
    `}</style>
  );
}

interface FashionFloatingBubblesProps {
  count?: number;
  className?: string;
}

export const FashionFloatingBubbles: React.FC<FashionFloatingBubblesProps> = ({
  count = 12,
  className = '',
}) => {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 8,
        duration: Math.random() * 8 + 8,
        symbol: FLOATING_ICONS[Math.floor(Math.random() * FLOATING_ICONS.length)],
      })),
    [count]
  );

  return (
    <div className={`pointer-events-none overflow-hidden ${className}`} aria-hidden>
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute select-none"
          style={{
            left: `${p.x}%`,
            bottom: '-10%',
            fontSize: `${8 + (p.x % 6)}px`,
            color: p.x % 2 === 0 ? '#e8724a' : '#D4A017',
            opacity: 0.4,
            animation: `ifa-float-up ${p.duration}s ${p.delay}s infinite ease-in-out`,
          }}
        >
          {p.symbol}
        </div>
      ))}
    </div>
  );
};

interface FashionGlowRingsProps {
  className?: string;
  rounded?: string;
  /** compact = input bar, panel = chat card, page = full section */
  variant?: 'compact' | 'panel' | 'page';
  showOrbitDots?: boolean;
}

export const FashionGlowRings: React.FC<FashionGlowRingsProps> = ({
  className = '',
  rounded = 'rounded-3xl',
  variant = 'panel',
  showOrbitDots = false,
}) => {
  const [glowPulse, setGlowPulse] = useState(0);

  useEffect(() => {
    let frame: number;
    let t = 0;
    const tick = () => {
      t += 0.03;
      setGlowPulse(Math.sin(t));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const inset =
    variant === 'compact' ? 'inset-1' : variant === 'page' ? '-inset-3' : 'inset-0';
  const glowOpacity = 0.35 + glowPulse * 0.12;
  const orbitR = variant === 'compact' ? 48 : variant === 'page' ? 0 : 72;

  return (
    <div className={`absolute ${inset} pointer-events-none ${className}`} aria-hidden>
      <div
        className={`absolute inset-0 border border-[#D4A017]/30 ${rounded}`}
        style={{
          animation: 'ifa-frame-ring-pulse 3s ease-in-out infinite',
          boxShadow: `0 0 28px rgba(212, 160, 23, ${glowOpacity}), 0 0 48px rgba(139, 21, 56, ${glowOpacity * 0.6})`,
        }}
      />
      <div
        className={`absolute inset-[3px] border border-white/20 ${rounded}`}
        style={{ animation: 'ifa-frame-ring-pulse 2.5s ease-in-out infinite 0.5s' }}
      />
      {variant === 'panel' && (
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${rounded}`}
          style={{
            width: '102%',
            height: '102%',
            boxShadow: `inset 0 0 40px rgba(212, 160, 23, ${0.08 + glowPulse * 0.05})`,
          }}
        />
      )}
      {showOrbitDots && orbitR > 0 && (
        <div className="absolute top-1/2 left-1/2 w-0 h-0">
          {[
            { anim: 'ifa-orbit-dot', color: '#D4A017' },
            { anim: 'ifa-orbit-dot-2', color: '#e8724a' },
            { anim: 'ifa-orbit-dot-3', color: '#8B1538' },
          ].map((dot, i) => (
            <div
              key={i}
              className="absolute"
              style={{
                animation: `${dot.anim} 10s linear infinite`,
                ['--orbit-r' as string]: `${orbitR}px`,
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full -ml-0.5 -mt-0.5"
                style={{ background: dot.color, boxShadow: `0 0 8px ${dot.color}` }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Soft ambient orbs for full-page background */
export const FashionAmbientOrbs: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
    <div
      className="absolute -top-[10%] -left-[10%] w-[55vw] h-[55vw] rounded-full"
      style={{
        background: 'radial-gradient(circle, rgba(120,30,20,0.28) 0%, transparent 70%)',
        animation: 'ifa-bg-pulse 8s ease-in-out infinite',
      }}
    />
    <div
      className="absolute -bottom-[10%] -right-[10%] w-[48vw] h-[48vw] rounded-full"
      style={{
        background: 'radial-gradient(circle, rgba(139,26,58,0.22) 0%, transparent 70%)',
        animation: 'ifa-bg-pulse 10s ease-in-out infinite 2s',
      }}
    />
    <div
      className="absolute top-[28%] right-[8%] w-[28vw] h-[28vw] rounded-full"
      style={{
        background: 'radial-gradient(circle, rgba(212,160,23,0.1) 0%, transparent 70%)',
        animation: 'ifa-bg-pulse 12s ease-in-out infinite 1s',
      }}
    />
  </div>
);
