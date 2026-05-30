import { motion } from 'framer-motion';

/**
 * AnimatedBackground - Reusable animated background component
 * Uses the same color scheme and animations as the landing page
 * 
 * Colors:
 * - #5A0A1F: Dark Red (Background wave layer)
 * - #6B0F2D: Deep Red (Wave animation)
 * - #7D1432: Medium Red (Wave animation)
 * - #A31D45: Bright Red/Pinkish (Wave animation)
 * - #4A0818: Darkest Red (Foreground wave, gradient overlay)
 * - #D4A017: Gold (Highlights, glow effects)
 * - #E6B31E: Light Gold (Radial gradients)
 * - #B8860B: Dark Gold (Gradient backgrounds)
 * - #C49A15: Medium Gold (Gradient highlights)
 */
export const AnimatedBackground = () => {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Base SVG Wave Animations */}
      <svg 
        className="absolute inset-0 w-full h-full" 
        xmlns="http://www.w3.org/2000/svg" 
        preserveAspectRatio="xMidYMid slice" 
        viewBox="0 0 1920 1080"
      >
        <defs>
          <filter id="blur1">
            <feGaussianBlur in="SourceGraphic" stdDeviation="0" />
          </filter>
        </defs>

        {/* Wave Layer 1 - Dark Red */}
        <motion.path
          d="M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z"
          fill="#5A0A1F"
          animate={{
            d: [
              "M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z",
              "M0,750 Q300,650 600,720 T1200,700 T1920,780 L1920,1080 L0,1080 Z",
              "M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z"
            ]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Wave Layer 2 - Deep Red */}
        <motion.path
          d="M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z"
          fill="#6B0F2D"
          opacity="0.9"
          animate={{
            d: [
              "M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z",
              "M0,650 Q400,450 800,600 T1600,650 T1920,700 L1920,1080 L0,1080 Z",
              "M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z"
            ]
          }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />

        {/* Wave Layer 3 - Medium Red */}
        <motion.path
          d="M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z"
          fill="#7D1432"
          opacity="0.85"
          animate={{
            d: [
              "M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z",
              "M0,500 Q500,300 1000,450 T2000,550 L1920,1080 L0,1080 Z",
              "M0,480 Q500,280 1000,420 T2000,520 L1920,1080 L0,1080 Z",
              "M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z"
            ]
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        />

        {/* Wave Layer 4 - Bright Red/Pinkish */}
        <motion.path
          d="M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z"
          fill="#A31D45"
          opacity="0.7"
          animate={{
            d: [
              "M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z",
              "M0,380 Q600,180 1200,330 T1920,430 L1920,1080 L0,1080 Z",
              "M0,400 Q600,200 1200,350 T1920,450 L1920,1080 L0,1080 Z",
              "M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z"
            ]
          }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        />

        {/* Gold Ellipse 1 - Left */}
        <motion.ellipse
          cx="-200"
          cy="300"
          rx="600"
          ry="450"
          fill="#D4A017"
          opacity="0.35"
          animate={{
            cx: [-200, -100, -150, -200],
            cy: [300, 250, 280, 300],
            rx: [600, 650, 620, 600],
            ry: [450, 500, 470, 450],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Light Gold Ellipse - Top Center */}
        <motion.ellipse
          cx="400"
          cy="-100"
          rx="500"
          ry="400"
          fill="#E6B31E"
          opacity="0.25"
          animate={{
            cx: [400, 500, 450, 400],
            cy: [-100, -50, -80, -100],
            rx: [500, 550, 520, 500],
            ry: [400, 450, 420, 400],
          }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        />

        {/* Gold Ellipse 2 - Right */}
        <motion.ellipse
          cx="1600"
          cy="200"
          rx="550"
          ry="400"
          fill="#D4A017"
          opacity="0.3"
          animate={{
            cx: [1600, 1700, 1650, 1600],
            cy: [200, 150, 180, 200],
            rx: [550, 600, 570, 550],
            ry: [400, 450, 420, 400],
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />

        {/* Dark Gold Wave Path - Top */}
        <motion.path
          d="M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z"
          fill="#B8860B"
          opacity="0.2"
          animate={{
            d: [
              "M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z",
              "M-500,250 Q-200,150 100,230 Q400,310 700,250 Q1000,190 1300,250 Q1600,310 1920,250 L1920,0 L-500,0 Z",
              "M-500,230 Q-200,130 100,210 Q400,290 700,230 Q1000,170 1300,230 Q1600,290 1920,230 L1920,0 L-500,0 Z",
              "M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z"
            ]
          }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 3 }}
        />

        {/* Medium Gold Ellipse - Center */}
        <motion.ellipse
          cx="1200"
          cy="600"
          rx="450"
          ry="350"
          fill="#C49A15"
          opacity="0.18"
          animate={{
            cx: [1200, 1300, 1250, 1200],
            cy: [600, 550, 580, 600],
            rx: [450, 500, 470, 450],
            ry: [350, 400, 370, 350],
          }}
          transition={{ duration: 19, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
        />

        {/* Darkest Red Foreground Wave */}
        <motion.path
          d="M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z"
          fill="#4A0818"
          opacity="0.6"
          animate={{
            d: [
              "M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z",
              "M0,920 Q480,770 960,870 T1920,920 L1920,1080 L0,1080 Z",
              "M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z"
            ]
          }}
          transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
        />
      </svg>

      {/* Animated Radial Gradient Blobs */}
      <motion.div
        className="absolute -bottom-32 -left-32 w-[800px] h-[800px] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(212, 160, 23, 0.4) 0%, rgba(212, 160, 23, 0.2) 40%, transparent 70%)',
        }}
        animate={{
          scale: [1, 1.2, 1.1, 1],
          x: [0, 50, 20, 0],
          y: [0, -30, -10, 0],
          opacity: [0.4, 0.6, 0.5, 0.4],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        className="absolute top-0 -right-48 w-[900px] h-[700px] rounded-full"
        style={{
          background: 'radial-gradient(ellipse, rgba(230, 179, 30, 0.35) 0%, rgba(212, 160, 23, 0.15) 50%, transparent 75%)',
        }}
        animate={{
          scale: [1, 1.15, 1.05, 1],
          x: [0, -40, -15, 0],
          y: [0, 40, 15, 0],
          opacity: [0.35, 0.5, 0.4, 0.35],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 1 }}
      />

      <motion.div
        className="absolute top-1/3 left-1/4 w-[600px] h-[600px] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(196, 154, 21, 0.25) 0%, transparent 60%)',
        }}
        animate={{
          scale: [1, 1.3, 1.1, 1],
          x: [0, 60, 30, 0],
          y: [0, -50, -20, 0],
          opacity: [0.25, 0.4, 0.3, 0.25],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      />

      {/* Gradient Overlays */}
      <div className="absolute bottom-0 left-0 right-0 h-96 bg-gradient-to-t from-[#4A0818] via-[#5A0A1F]/80 to-transparent" />
      <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-[#8B1538] to-transparent opacity-50" />
    </div>
  );
};



