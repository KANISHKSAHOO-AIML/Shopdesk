import React, { useEffect } from 'react';
import { useMotionValue, useTransform, animate, motion } from 'framer-motion';

export const AnimatedCounter = ({
  value = 0,
  duration = 1.2,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}) => {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => {
    const formatted = latest.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${prefix}${formatted}${suffix}`;
  });

  useEffect(() => {
    const target = typeof value === 'number' ? value : parseFloat(value) || 0;
    const controls = animate(count, target, {
      duration,
      ease: [0.16, 1, 0.3, 1], // ease-out cubic
    });

    return () => controls.stop();
  }, [value, duration]);

  return <motion.span className={`inline-block font-mono tracking-tight ${className}`}>{rounded}</motion.span>;
};

export default AnimatedCounter;
