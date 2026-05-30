import React, { useState, useEffect, useRef, useId, useMemo } from 'react';

const FLOATING_ICONS = ['✦', '◆', '❋', '✿', '⟡', '✧', '⬡', '◈'];

interface FloatingParticleProps {
  delay: number;
  x: number;
  duration: number;
  symbol: string;
}

function FloatingParticle({ delay, x, duration, symbol }: FloatingParticleProps) {
  return (
    <div
      className="absolute pointer-events-none select-none"
      style={{
        left: `${x}%`,
        bottom: '-8%',
        fontSize: `${8 + (x % 5)}px`,
        color: x % 2 === 0 ? '#e8724a' : '#D4A017',
        opacity: 0.45,
        animation: `ifa-float-up ${duration}s ${delay}s infinite ease-in-out`,
      }}
      aria-hidden
    >
      {symbol}
    </div>
  );
}

export type FashionAvatarState =
  | 'idle'
  | 'thinking'
  | 'talking'
  | 'greeting'
  | 'typing'
  | 'listening'
  | 'happy';

interface AvatarFaceProps {
  state: FashionAvatarState;
  mousePos: { x: number; y: number };
  containerRef: React.RefObject<HTMLDivElement | null>;
  uid: string;
  /** Portrait frame shows full head-to-outfit without cropping */
  portrait?: boolean;
}

function AvatarFace({ state, mousePos, containerRef, uid, portrait = false }: AvatarFaceProps) {
  const [blinkState, setBlinkState] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [breathPhase, setBreathPhase] = useState(0);
  const [hairPhase, setHairPhase] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [headTilt, setHeadTilt] = useState(0);

  const id = (name: string) => `${uid}-${name}`;

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      const delay = Math.random() * 3000 + 2500;
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        setBlinkState(true);
        setTimeout(() => {
          if (!cancelled) setBlinkState(false);
        }, 130);
        scheduleBlink();
      }, delay);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    let frame: number;
    let t = 0;
    const animate = () => {
      t += 0.02;
      setBreathPhase(Math.sin(t) * 3);
      setHairPhase(Math.sin(t * 0.7) * 2);
      setHeadTilt(Math.sin(t * 0.35) * 1.2);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let frame: number;
    let t = 0;
    const animateMouth = () => {
      const speaking = state === 'talking' || state === 'greeting' || state === 'happy';
      t += speaking ? 0.24 : 0.04;
      if (speaking) {
        setMouthOpen(3 + Math.abs(Math.sin(t)) * 7);
      } else {
        setMouthOpen((prev) => prev * 0.82);
      }
      frame = requestAnimationFrame(animateMouth);
    };
    frame = requestAnimationFrame(animateMouth);
    return () => cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 3;
    const dx = ((mousePos.x - cx) / rect.width) * 8;
    const dy = ((mousePos.y - cy) / rect.height) * 6;
    setEyeOffset({
      x: Math.max(-6, Math.min(6, dx)),
      y: Math.max(-4, Math.min(4, dy)),
    });
  }, [mousePos, containerRef]);

  const smileAmount =
    state === 'talking' || state === 'greeting' || state === 'happy'
      ? 1
      : state === 'listening'
        ? 0.8
        : 0.72;

  return (
    <svg
      viewBox="0 0 200 300"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden
      className="block max-w-full max-h-full"
      style={{
        width: '100%',
        height: '100%',
        transform: portrait
          ? `translateY(${breathPhase * 0.6}px) rotate(${headTilt * 0.1}deg)`
          : `translateY(${breathPhase}px) rotate(${headTilt * 0.15}deg)`,
        transformOrigin: '50% 45%',
      }}
    >
      <defs>
        <radialGradient id={id('skinGrad')} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#f5c5a3" />
          <stop offset="60%" stopColor="#e8a87c" />
          <stop offset="100%" stopColor="#c47d4e" />
        </radialGradient>
        <radialGradient id={id('faceGlow')} cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#c1440e" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#a83250" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('lipGrad')} cx="50%" cy="30%" r="60%">
          <stop offset="0%" stopColor="#c1440e" />
          <stop offset="100%" stopColor="#8b1a3a" />
        </radialGradient>
        <radialGradient id={id('eyeGrad')} cx="50%" cy="30%" r="60%">
          <stop offset="0%" stopColor="#2a0d0d" />
          <stop offset="100%" stopColor="#5c1a1a" />
        </radialGradient>
        <linearGradient id={id('outfitGrad')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6b1028" />
          <stop offset="50%" stopColor="#8b1538" />
          <stop offset="100%" stopColor="#4a0a18" />
        </linearGradient>
        <linearGradient id={id('goldTrim')} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d4a017" />
          <stop offset="50%" stopColor="#f0d080" />
          <stop offset="100%" stopColor="#b8860b" />
        </linearGradient>
        <clipPath id={id('eyeClipL')}>
          <ellipse cx="73" cy="102" rx="12" ry={blinkState ? 1 : 9} />
        </clipPath>
        <clipPath id={id('eyeClipR')}>
          <ellipse cx="127" cy="102" rx="12" ry={blinkState ? 1 : 9} />
        </clipPath>
      </defs>

      {/* Upper body — elegant outfit */}
      <path
        d="M28 218 Q100 248 172 218 L185 300 L15 300 Z"
        fill={`url(#${id('outfitGrad')})`}
      />
      <path
        d="M55 218 Q100 235 145 218 Q100 252 55 218"
        fill="#4a0a18"
        opacity="0.35"
      />
      <path
        d="M72 218 L100 248 L128 218"
        fill="none"
        stroke={`url(#${id('goldTrim')})`}
        strokeWidth="1.5"
        opacity="0.85"
      />
      {[88, 100, 112].map((x) => (
        <circle key={x} cx={x} cy="232" r="2" fill="#d4a017" opacity="0.9" />
      ))}
      <path
        d="M38 225 Q100 210 162 225"
        fill="none"
        stroke={`url(#${id('goldTrim')})`}
        strokeWidth="2"
        opacity="0.7"
      />
      {/* Dupatta / shoulder drape */}
      <path
        d="M145 218 Q175 240 168 278 Q155 265 145 218"
        fill="#5c0f24"
        opacity="0.75"
      />
      <path
        d="M148 220 Q170 245 165 270"
        fill="none"
        stroke="#d4a017"
        strokeWidth="0.8"
        opacity="0.5"
      />

      {/* Hair - back layer */}
      <ellipse cx="100" cy="72" rx="62" ry="68" fill="#2a0a0a" />
      <path
        d={`M38 75 Q${30 + hairPhase} 160 50 220 Q60 240 75 230`}
        fill="#2a0a0a"
      />
      <path
        d={`M162 75 Q${170 - hairPhase} 160 150 220 Q140 240 125 230`}
        fill="#2a0a0a"
      />

      {/* Neck */}
      <rect x="83" y="178" width="34" height="40" rx="8" fill="#e8a87c" />

      {/* Face base */}
      <ellipse cx="100" cy="118" rx="56" ry="62" fill={`url(#${id('skinGrad')})`} />
      <ellipse cx="100" cy="100" rx="45" ry="50" fill={`url(#${id('faceGlow')})`} />
      <ellipse cx="85" cy="96" rx="15" ry="20" fill="white" opacity="0.08" />

      {/* Eyebrows */}
      <path
        d="M58 90 Q73 83 88 87"
        stroke="#5c1a1a"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M112 87 Q127 83 142 90"
        stroke="#5c1a1a"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <ellipse cx="73" cy="102" rx="12" ry={blinkState ? 1 : 9} fill="white" />
      <g clipPath={`url(#${id('eyeClipL')})`}>
        <ellipse
          cx={73 + eyeOffset.x}
          cy={102 + eyeOffset.y}
          rx="7"
          ry="7"
          fill={`url(#${id('eyeGrad')})`}
        />
        <ellipse
          cx={73 + eyeOffset.x}
          cy={102 + eyeOffset.y}
          rx="4"
          ry="4"
          fill="#1a0500"
        />
        <circle cx={75 + eyeOffset.x} cy={100 + eyeOffset.y} r="1.5" fill="white" opacity="0.9" />
        <circle cx={71 + eyeOffset.x} cy={103 + eyeOffset.y} r="0.8" fill="white" opacity="0.5" />
      </g>
      {!blinkState && (
        <path
          d="M61 102 Q73 94 85 102"
          stroke="#c1440e"
          strokeWidth="1"
          fill="none"
          opacity="0.6"
        />
      )}

      <ellipse cx="127" cy="102" rx="12" ry={blinkState ? 1 : 9} fill="white" />
      <g clipPath={`url(#${id('eyeClipR')})`}>
        <ellipse
          cx={127 + eyeOffset.x}
          cy={102 + eyeOffset.y}
          rx="7"
          ry="7"
          fill={`url(#${id('eyeGrad')})`}
        />
        <ellipse
          cx={127 + eyeOffset.x}
          cy={102 + eyeOffset.y}
          rx="4"
          ry="4"
          fill="#1a0500"
        />
        <circle cx={129 + eyeOffset.x} cy={100 + eyeOffset.y} r="1.5" fill="white" opacity="0.9" />
        <circle cx={125 + eyeOffset.x} cy={103 + eyeOffset.y} r="0.8" fill="white" opacity="0.5" />
      </g>
      {!blinkState && (
        <path
          d="M115 102 Q127 94 139 102"
          stroke="#c1440e"
          strokeWidth="1"
          fill="none"
          opacity="0.6"
        />
      )}

      {/* Lashes */}
      {!blinkState && (
        <>
          {[
            [62, 98, 59, 91],
            [67, 95, 65, 88],
            [73, 94, 73, 87],
            [79, 95, 81, 88],
            [84, 98, 87, 91],
            [116, 98, 113, 91],
            [121, 95, 119, 88],
            [127, 94, 127, 87],
            [133, 95, 135, 88],
            [138, 98, 141, 91],
          ].map(([x1, y1, x2, y2], i) => (
            <path
              key={i}
              d={`M${x1} ${y1} L${x2} ${y2}`}
              stroke="#2a0a0a"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          ))}
        </>
      )}

      {/* Nose */}
      <path
        d="M96 118 Q100 130 104 118"
        stroke="#c47d4e"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
        opacity="0.7"
      />
      <ellipse cx="95" cy="128" rx="4" ry="3" fill="#c47d4e" opacity="0.3" />
      <ellipse cx="105" cy="128" rx="4" ry="3" fill="#c47d4e" opacity="0.3" />

      {/* Lips */}
      <path
        d={`M82 ${145 - mouthOpen * 0.2} Q100 ${140 - mouthOpen * 0.5} 118 ${145 - mouthOpen * 0.2}`}
        fill={`url(#${id('lipGrad')})`}
      />
      <path
        d={`M82 ${145 - mouthOpen * 0.2} Q100 ${150 + mouthOpen} 118 ${145 - mouthOpen * 0.2}`}
        fill={`url(#${id('lipGrad')})`}
        opacity="0.85"
      />
      <path
        d={`M82 144 Q100 ${145 + smileAmount * 8} 118 144`}
        stroke="#8b1a3a"
        strokeWidth="0.8"
        fill="none"
        opacity="0.4"
      />
      <ellipse cx="95" cy="142" rx="8" ry="2.5" fill="white" opacity="0.2" />

      {/* Cheek blush */}
      <ellipse cx="60" cy="120" rx="15" ry="10" fill="#c1440e" opacity="0.2" />
      <ellipse cx="140" cy="120" rx="15" ry="10" fill="#c1440e" opacity="0.2" />

      {/* Hair - front */}
      <path
        d="M38 75 Q44 30 100 18 Q156 30 162 75 Q155 50 100 46 Q45 50 38 75"
        fill="#2a0a0a"
      />
      <path
        d="M70 25 Q100 18 115 28"
        stroke="#c1440e"
        strokeWidth="2"
        fill="none"
        opacity="0.4"
        strokeLinecap="round"
      />
      <path
        d="M75 22 Q100 15 110 22"
        stroke="#a83250"
        strokeWidth="1"
        fill="none"
        opacity="0.3"
        strokeLinecap="round"
      />

      {/* Earrings */}
      <circle cx="44" cy="118" r="4" fill="#d4a017" opacity="0.95" />
      <circle cx="44" cy="126" r="2.5" fill="#8b1a3a" opacity="0.9" />
      <line x1="44" y1="122" x2="44" y2="124" stroke="#d4a017" strokeWidth="1" />
      <circle cx="156" cy="118" r="4" fill="#d4a017" opacity="0.95" />
      <circle cx="156" cy="126" r="2.5" fill="#8b1a3a" opacity="0.9" />
      <line x1="156" y1="122" x2="156" y2="124" stroke="#d4a017" strokeWidth="1" />

      {/* Thinking indicator */}
      {state === 'thinking' || state === 'typing' ? (
        <g>
          <circle cx="155" cy="70" r="6" fill="#c1440e" opacity="0.8">
            <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1s" repeatCount="indefinite" />
          </circle>
          <circle cx="168" cy="65" r="4" fill="#a83250" opacity="0.6">
            <animate
              attributeName="opacity"
              values="0.6;0.1;0.6"
              dur="1s"
              begin="0.3s"
              repeatCount="indefinite"
            />
          </circle>
          <circle cx="178" cy="72" r="3" fill="#c1440e" opacity="0.4">
            <animate
              attributeName="opacity"
              values="0.4;0.1;0.4"
              dur="1s"
              begin="0.6s"
              repeatCount="indefinite"
            />
          </circle>
        </g>
      ) : null}

      {/* Listening — subtle pulse ring */}
      {state === 'listening' ? (
        <circle cx="100" cy="118" r="68" fill="none" stroke="#d4a017" strokeWidth="1" opacity="0.35">
          <animate attributeName="r" values="68;72;68" dur="1.5s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.35;0.15;0.35" dur="1.5s" repeatCount="indefinite" />
        </circle>
      ) : null}
    </svg>
  );
}

function VoiceWave({ active }: { active: boolean }) {
  const bars = useMemo(() => Array.from({ length: 20 }, (_, i) => i), []);
  return (
    <div className="flex items-center justify-center gap-0.5 h-7" aria-hidden>
      {bars.map((i) => (
        <div
          key={i}
          className="w-[3px] rounded-sm"
          style={{
            background: 'linear-gradient(to top, #D4A017, #8B1538)',
            height: active ? `${12 + (i % 5) * 3}px` : '4px',
            transition: 'height 0.1s ease',
            animation: active ? `ifa-wave-bar 0.6s ${i * 0.05}s ease-in-out infinite alternate` : 'none',
          }}
        />
      ))}
    </div>
  );
}

export interface FashionStylistAvatarProps {
  state: FashionAvatarState;
  isSpeaking?: boolean;
  showVoiceWave?: boolean;
  /** Use `large` in the chatbot side panel for a bigger, clearer portrait */
  size?: 'default' | 'large';
  className?: string;
}

const SIZE_CONFIG = {
  default: {
    container: 'w-[min(260px,85vw)] aspect-square',
    frameRadius: 'rounded-full',
    ringOuter: '100%',
    ringMid: '96%',
    face: '88%',
    orbit: 110,
    orbitRy: 110,
    glowBase: 220,
    portrait: false,
  },
  large: {
    /* 2:3 matches SVG — full character visible, no circular crop */
    container: 'w-full max-w-[268px] aspect-[2/3]',
    frameRadius: 'rounded-[1.75rem]',
    ringOuter: '100%',
    ringMid: '98%',
    face: '100%',
    orbit: 128,
    orbitRy: 168,
    glowBase: 300,
    portrait: true,
  },
} as const;

export const FashionStylistAvatar: React.FC<FashionStylistAvatarProps> = ({
  state,
  isSpeaking = false,
  showVoiceWave = true,
  size = 'default',
  className = '',
}) => {
  const avatarRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [glowPulse, setGlowPulse] = useState(0);
  const uid = useId().replace(/:/g, '');

  const particleCount = size === 'large' ? 14 : 10;
  const [particles] = useState(() =>
    Array.from({ length: particleCount }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 8,
      duration: Math.random() * 8 + 8,
      symbol: FLOATING_ICONS[Math.floor(Math.random() * FLOATING_ICONS.length)],
    }))
  );

  const visualState: FashionAvatarState = isSpeaking ? 'talking' : state;

  useEffect(() => {
    const onMove = (e: MouseEvent) => setMousePos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    let frame: number;
    let t = 0;
    const animate = () => {
      t += 0.03;
      setGlowPulse(Math.sin(t));
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  const waveActive =
    visualState === 'talking' || visualState === 'greeting' || isSpeaking;

  const cfg = SIZE_CONFIG[size];
  const orbitPx = cfg.orbit;
  const orbitRy = cfg.orbitRy;
  const glowSize = cfg.glowBase + glowPulse * 18;
  const glowOpacity = 0.45 + glowPulse * 0.12;
  const orbitScaleY = orbitRy / orbitPx;
  const orbitAnims = ['ifa-orbit-dot', 'ifa-orbit-dot-2', 'ifa-orbit-dot-3'] as const;

  return (
    <div className={`flex flex-col items-center w-full ${className}`}>
      <style>{`
        @keyframes ifa-head-float {
          0%, 100% { transform: translateY(0) rotate(-1deg); }
          50% { transform: translateY(-8px) rotate(1deg); }
        }
        @keyframes ifa-ring-pulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.55; }
          50% { transform: translate(-50%, -50%) scale(1.08); opacity: 1; }
        }
        @keyframes ifa-frame-ring-pulse {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.04); opacity: 1; }
        }
        @keyframes ifa-orbit-dot {
          from { transform: rotate(0deg) translateX(var(--orbit-r, 110px)) rotate(0deg); }
          to { transform: rotate(360deg) translateX(var(--orbit-r, 110px)) rotate(-360deg); }
        }
        @keyframes ifa-orbit-dot-2 {
          from { transform: rotate(120deg) translateX(var(--orbit-r, 110px)) rotate(-120deg); }
          to { transform: rotate(480deg) translateX(var(--orbit-r, 110px)) rotate(-480deg); }
        }
        @keyframes ifa-orbit-dot-3 {
          from { transform: rotate(240deg) translateX(var(--orbit-r, 110px)) rotate(-240deg); }
          to { transform: rotate(600deg) translateX(var(--orbit-r, 110px)) rotate(-600deg); }
        }

        @keyframes ifa-float-up {
          0% { transform: translateY(0) rotate(0deg); opacity: 0; }
          10% { opacity: 0.45; }
          90% { opacity: 0.2; }
          100% { transform: translateY(-120%) rotate(360deg); opacity: 0; }
        }
        @keyframes ifa-wave-bar {
          from { height: 4px; }
          to { height: 24px; }
        }
        @keyframes ifa-portrait-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        .ifa-portrait-float {
          animation: ifa-portrait-float 4s ease-in-out infinite;
        }
      `}</style>

      {/* Ambient stage: bubbles, glow rings, orbit — wraps portrait */}
      <div className="relative w-full flex justify-center items-center py-2 px-1 overflow-visible">
        {/* Floating fashion bubbles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-3xl">
          {particles.map((p) => (
            <FloatingParticle
              key={p.id}
              x={p.x}
              delay={p.delay}
              duration={p.duration}
              symbol={p.symbol}
            />
          ))}
        </div>

        {/* Pulsing outer glow halo */}
        <div
          className="absolute top-1/2 left-1/2 pointer-events-none rounded-full border border-[#D4A017]/35"
          style={{
            width: glowSize,
            height: glowSize,
            transform: 'translate(-50%, -50%)',
            animation: 'ifa-ring-pulse 3s ease-in-out infinite',
            boxShadow: `0 0 40px rgba(139, 21, 56, ${glowOpacity}), 0 0 60px rgba(212, 160, 23, ${glowOpacity * 0.5})`,
          }}
        />
        {/* Secondary glow ring */}
        <div
          className="absolute top-1/2 left-1/2 pointer-events-none rounded-full border border-[#8B1538]/40"
          style={{
            width: glowSize * 0.88,
            height: glowSize * 0.88,
            transform: 'translate(-50%, -50%)',
            animation: 'ifa-ring-pulse 2.5s ease-in-out infinite 0.5s',
          }}
        />

        <div
          ref={avatarRef}
          className={`relative ${cfg.container} mx-auto z-10 ${cfg.portrait ? 'ifa-portrait-float' : ''}`}
        >
          <div
            className={`absolute inset-0 border border-[#D4A017]/40 pointer-events-none ${cfg.frameRadius}`}
            style={{
              animation: 'ifa-frame-ring-pulse 3s ease-in-out infinite',
              boxShadow: '0 0 36px rgba(212, 160, 23, 0.4)',
            }}
          />
          <div
            className={`absolute inset-[1.5%] border border-white/30 pointer-events-none ${cfg.frameRadius}`}
            style={{
              animation: 'ifa-frame-ring-pulse 2.5s ease-in-out infinite 0.5s',
            }}
          />

          {orbitPx > 0 && (
            <div
              className="absolute top-1/2 left-1/2 w-0 h-0 pointer-events-none z-20"
              style={{ transform: cfg.portrait ? `scaleY(${orbitScaleY})` : undefined }}
            >
              {[
                { anim: orbitAnims[0], color: '#D4A017', size: 'w-2.5 h-2.5 -ml-[5px] -mt-[5px]' },
                { anim: orbitAnims[1], color: '#e8724a', size: 'w-2 h-2 -ml-1 -mt-1' },
                { anim: orbitAnims[2], color: '#8B1538', size: 'w-2 h-2 -ml-1 -mt-1' },
              ].map((dot, i) => (
                <div
                  key={i}
                  className="absolute"
                  style={{
                    animation: `${dot.anim} 8s linear infinite`,
                    ['--orbit-r' as string]: `${orbitPx}px`,
                  }}
                >
                  <div
                    className={`rounded-full ${dot.size}`}
                    style={{ background: dot.color, boxShadow: `0 0 12px ${dot.color}` }}
                  />
                </div>
              ))}
            </div>
          )}

          <div
            className={`absolute inset-0 overflow-hidden border-2 border-white/25 flex items-center justify-center bg-transparent ${cfg.frameRadius}`}
            style={{
              boxShadow: '0 0 32px rgba(212, 160, 23, 0.2)',
              animation: cfg.portrait ? undefined : 'ifa-head-float 4s ease-in-out infinite',
            }}
          >
            <AvatarFace
              state={visualState}
              mousePos={mousePos}
              containerRef={avatarRef}
              uid={uid}
              portrait={cfg.portrait}
            />
          </div>
        </div>
      </div>

      {showVoiceWave && (
        <div className="mt-4 w-full flex justify-center">
          <VoiceWave active={waveActive} />
        </div>
      )}
    </div>
  );
};

export function mapMoodToFashionState(
  mood: string,
  isSpeaking: boolean,
  isTyping: boolean
): FashionAvatarState {
  if (isSpeaking) return 'talking';
  if (isTyping) return 'typing';
  switch (mood) {
    case 'thinking':
      return 'thinking';
    case 'talking':
      return 'talking';
    case 'greeting':
      return 'greeting';
    case 'happy':
      return 'happy';
    case 'listening':
      return 'listening';
    default:
      return 'idle';
  }
}
