import React from 'react';
import { motion } from 'framer-motion';

export const GlassCard = ({
  children,
  className = '',
  gradient = 'none', // 'cyan', 'magenta', 'emerald', 'amber', 'purple', 'none'
  hoverEffect = true,
  onClick,
  glow = false,
  role,
  tabIndex,
  ...props
}) => {
  const gradientClasses = {
    none: 'bg-navy-900/60 border-white/10 hover:border-cyan-500/30',
    cyan: 'bg-gradient-to-br from-cyan-950/40 via-navy-900/60 to-navy-950/80 border-cyan-500/25 hover:border-cyan-400/60',
    magenta: 'bg-gradient-to-br from-pink-950/40 via-navy-900/60 to-purple-950/80 border-pink-500/25 hover:border-pink-400/60',
    emerald: 'bg-gradient-to-br from-emerald-950/40 via-navy-900/60 to-navy-950/80 border-emerald-500/25 hover:border-emerald-400/60',
    amber: 'bg-gradient-to-br from-amber-950/40 via-navy-900/60 to-navy-950/80 border-amber-500/25 hover:border-amber-400/60',
    purple: 'bg-gradient-to-br from-purple-950/40 via-navy-900/60 to-indigo-950/80 border-purple-500/25 hover:border-purple-400/60',
  };

  const glowClasses = {
    cyan: 'shadow-glow-cyan',
    magenta: 'shadow-glow-magenta',
    emerald: 'shadow-glow-emerald',
    amber: 'shadow-glow-amber',
    purple: 'shadow-lg shadow-purple-500/20',
    none: 'shadow-glass',
  };

  return (
    <motion.div
      onClick={onClick}
      role={role}
      tabIndex={tabIndex}
      whileHover={
        hoverEffect
          ? {
              y: -4,
              scale: 1.01,
              transition: { duration: 0.22, ease: 'easeOut' },
            }
          : undefined
      }
      whileTap={onClick ? { scale: 0.98 } : undefined}
      className={`
        relative backdrop-blur-xl rounded-2xl border
        p-5 transition-colors duration-300
        ${gradientClasses[gradient] || gradientClasses.none}
        ${glow ? (glowClasses[gradient] || glowClasses.cyan) : 'shadow-glass'}
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      {...props}
    >
      {/* Sci-fi top corner accent line */}
      <div className="absolute top-0 left-6 right-6 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent pointer-events-none" />

      {/* Cybernetic decorative corner brackets */}
      <div className="absolute top-1 left-1 w-2 h-2 border-t border-l border-cyan-400/40 pointer-events-none" />
      <div className="absolute bottom-1 right-1 w-2 h-2 border-b border-r border-cyan-400/40 pointer-events-none" />

      {children}
    </motion.div>
  );
};

export default GlassCard;
