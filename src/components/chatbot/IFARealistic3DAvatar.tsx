import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, useTexture } from '@react-three/drei';
import * as THREE from 'three';

type AvatarMood = 'greeting' | 'thinking' | 'happy' | 'idle';

interface IFARealistic3DAvatarProps {
  mood: AvatarMood;
  size?: number;
  isSpeaking?: boolean;
}

const IMAGE_SRC = '/images/ifa-avatar-girl.png';

const FaceScene: React.FC<{ mood: AvatarMood; isSpeaking: boolean }> = ({ mood, isSpeaking }) => {
  const headRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const blinkAmountRef = useRef(0);
  const blinkTargetRef = useRef(0);

  const texture = useTexture(IMAGE_SRC);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const skinTone = useMemo(() => new THREE.Color('#f2c7a8'), []);
  const lipTone = useMemo(() => new THREE.Color('#c76d74'), []);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      const delay = 2200 + Math.random() * 2600;
      timeoutId = setTimeout(() => {
        blinkTargetRef.current = 1;
        setTimeout(() => {
          blinkTargetRef.current = 0;
        }, 120);
        scheduleBlink();
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    blinkAmountRef.current = THREE.MathUtils.damp(blinkAmountRef.current, blinkTargetRef.current, 20, delta);

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.55) * 0.045;
      headRef.current.rotation.x = Math.sin(t * 0.35) * 0.02;
      headRef.current.position.y = Math.sin(t * 0.8) * 0.03;

      if (mood === 'thinking') {
        headRef.current.rotation.z = Math.sin(t * 0.8) * 0.015;
      } else {
        headRef.current.rotation.z = 0;
      }
    }

    if (leftLidRef.current && rightLidRef.current) {
      const lidScale = THREE.MathUtils.lerp(0.02, 1, blinkAmountRef.current);
      leftLidRef.current.scale.y = lidScale;
      rightLidRef.current.scale.y = lidScale;
      leftLidRef.current.material.opacity = 0.6 + blinkAmountRef.current * 0.35;
      rightLidRef.current.material.opacity = 0.6 + blinkAmountRef.current * 0.35;
    }

    if (mouthRef.current) {
      const idleMove = 1 + Math.sin(t * 1.5) * 0.05;
      const speakingMove = isSpeaking ? 1 + Math.abs(Math.sin(t * 8)) * 0.35 : 1;
      const moodMove = mood === 'happy' ? 1.1 : 1;
      mouthRef.current.scale.y = idleMove * speakingMove * moodMove;
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[2.2, 2.2, 2]} intensity={1.2} />
      <pointLight position={[-1.8, 0.6, 1.3]} intensity={0.45} color="#ffd8c2" />
      <pointLight position={[1.6, -1, 1.2]} intensity={0.35} color="#b14c73" />

      <group ref={headRef}>
        {/* Slightly curved face card for subtle 3D depth */}
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[1.65, 2.05, 48, 48]} />
          <meshStandardMaterial map={texture} roughness={0.65} metalness={0.05} />
        </mesh>

        {/* Eyelids (visible but subtle) */}
        <mesh ref={leftLidRef} position={[-0.28, 0.23, 0.03]} scale={[0.25, 0.02, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color={skinTone} transparent opacity={0.62} />
        </mesh>
        <mesh ref={rightLidRef} position={[0.28, 0.23, 0.03]} scale={[0.25, 0.02, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color={skinTone} transparent opacity={0.62} />
        </mesh>

        {/* Subtle lip motion overlay */}
        <mesh ref={mouthRef} position={[0, -0.37, 0.88]} scale={[0.22, 0.08, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color={lipTone} transparent opacity={0.2} />
        </mesh>
      </group>

      <Environment preset="city" />
    </>
  );
};

export const IFARealistic3DAvatar: React.FC<IFARealistic3DAvatarProps> = ({
  mood,
  size = 176,
  isSpeaking = false,
}) => {
  return (
    <motion.div
      className="relative rounded-full overflow-hidden border border-white/30 shadow-lg"
      style={{ width: size, height: size }}
      animate={mood === 'thinking' ? { rotate: [0, -2, 2, -2, 0] } : { rotate: 0 }}
      transition={{ duration: 1.2, repeat: mood === 'thinking' ? Infinity : 0 }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 2.75], fov: 30 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Suspense fallback={null}>
          <FaceScene mood={mood} isSpeaking={isSpeaking} />
        </Suspense>
      </Canvas>

      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/12 via-transparent to-[#8B1538]/28" />
    </motion.div>
  );
};

