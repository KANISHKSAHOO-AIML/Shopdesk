import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export const StatusBadge = ({ status = 'in_stock', count = null, className = '' }) => {
  const normalizedStatus = status ? status.toLowerCase().replace('-', '_') : 'in_stock';

  const config = {
    in_stock: {
      label: 'In Stock',
      icon: CheckCircle2,
      textColor: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/30',
      dotColor: 'bg-emerald-400',
      pulse: false,
    },
    low_stock: {
      label: 'Low Stock',
      icon: AlertTriangle,
      textColor: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/30',
      dotColor: 'bg-amber-400',
      pulse: true,
    },
    out_of_stock: {
      label: 'Out of Stock',
      icon: XCircle,
      textColor: 'text-rose-400',
      bgColor: 'bg-rose-500/10',
      borderColor: 'border-rose-500/30',
      dotColor: 'bg-rose-500',
      pulse: true,
    },
  };

  const item = config[normalizedStatus] || config.in_stock;
  const Icon = item.icon;

  return (
    <motion.span
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={`
        inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
        border backdrop-blur-md transition-all
        ${item.bgColor} ${item.textColor} ${item.borderColor} ${className}
      `}
    >
      <span className="relative flex h-2 w-2">
        {item.pulse && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${item.dotColor}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${item.dotColor}`} />
      </span>

      <Icon className="w-3.5 h-3.5 stroke-[2.5]" />
      <span>{item.label}</span>
      {count !== null && (
        <span className="ml-1 px-1.5 py-0.2 rounded bg-white/10 font-mono text-[10px]">
          {count}
        </span>
      )}
    </motion.span>
  );
};

export default StatusBadge;
