import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

export const AlertNotification = ({
  id,
  title,
  message,
  severity = 'warning', // 'critical' | 'danger' | 'warning' | 'info' | 'success'
  duration = 5000,
  onDismiss,
  visible = true,
}) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!duration || duration <= 0 || !visible) return;

    const interval = 50;
    const step = 100 / (duration / interval);

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          if (onDismiss) onDismiss(id);
          return 0;
        }
        return prev - step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [duration, id, onDismiss, visible]);

  const severityConfigs = {
    critical: {
      border: 'border-rose-500/50',
      bg: 'bg-rose-950/80',
      glow: 'shadow-glow-danger',
      barColor: 'bg-rose-500',
      icon: AlertCircle,
      iconColor: 'text-rose-400',
    },
    danger: {
      border: 'border-rose-500/50',
      bg: 'bg-rose-950/80',
      glow: 'shadow-glow-danger',
      barColor: 'bg-rose-500',
      icon: AlertCircle,
      iconColor: 'text-rose-400',
    },
    warning: {
      border: 'border-amber-500/50',
      bg: 'bg-amber-950/80',
      glow: 'shadow-glow-amber',
      barColor: 'bg-amber-400',
      icon: AlertTriangle,
      iconColor: 'text-amber-400',
    },
    info: {
      border: 'border-cyan-500/50',
      bg: 'bg-cyan-950/80',
      glow: 'shadow-glow-cyan',
      barColor: 'bg-cyan-400',
      icon: Info,
      iconColor: 'text-cyan-400',
    },
    success: {
      border: 'border-emerald-500/50',
      bg: 'bg-emerald-950/80',
      glow: 'shadow-glow-emerald',
      barColor: 'bg-emerald-400',
      icon: CheckCircle,
      iconColor: 'text-emerald-400',
    },
  };

  const currentConfig = severityConfigs[severity] || severityConfigs.warning;
  const Icon = currentConfig.icon;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          layout
          initial={{ opacity: 0, x: 80, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 60, scale: 0.9 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className={`
            relative overflow-hidden w-80 sm:w-96 rounded-xl border p-4
            backdrop-blur-xl ${currentConfig.bg} ${currentConfig.border} ${currentConfig.glow}
            shadow-2xl text-slate-100 mb-3
          `}
        >
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 p-1 rounded-lg bg-black/30 ${currentConfig.iconColor}`}>
              <Icon className="w-5 h-5" />
            </div>

            <div className="flex-1 pr-4">
              <h4 className="text-sm font-semibold tracking-wide text-white flex items-center gap-1.5">
                {title || (severity === 'critical' ? 'Critical Alert' : 'System Notice')}
              </h4>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{message}</p>
            </div>

            {onDismiss && (
              <button
                type="button"
                onClick={() => onDismiss(id)}
                className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress countdown bar */}
          {duration > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
              <div
                className={`h-full transition-all duration-75 ${currentConfig.barColor}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AlertNotification;
