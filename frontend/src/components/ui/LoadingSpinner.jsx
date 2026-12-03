import React from 'react';
import { motion } from 'framer-motion';

export const LoadingSpinner = ({ size = 'medium', text = 'Loading Workspace...' }) => {
  const sizeMap = {
    small: 'w-10 h-10',
    medium: 'w-20 h-20',
    large: 'w-32 h-32',
  };

  return (
    <div className="flex flex-col items-center justify-center gap-3 p-4">
      <div className={`relative ${sizeMap[size] || sizeMap.medium} flex items-center justify-center`}>
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Outer Spinning Ring */}
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-400 border-r-cyan-400 animate-spin" />
          {/* Inner Reverse Spinning Ring */}
          <div className="absolute inset-2 rounded-full border-2 border-transparent border-b-neon-magenta border-l-neon-magenta animate-spin-reverse-slow" />
          {/* Center Glowing Core */}
          <div className="w-3 h-3 rounded-full bg-cyan-accent shadow-glow-cyan animate-pulse" />
        </div>
      </div>

      {text && (
        <motion.p
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="text-xs uppercase font-mono tracking-widest text-cyan-400/90 text-center"
        >
          {text}
        </motion.p>
      )}
    </div>
  );
};

export default LoadingSpinner;
