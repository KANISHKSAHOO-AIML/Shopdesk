import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X } from 'lucide-react';

export const SearchBar = ({
  value = '',
  onChange,
  placeholder = 'Search modules, SKU, components...',
  debounceMs = 300,
  className = '',
  expandedWidth = 'w-full md:w-96',
  collapsedWidth = 'w-full md:w-64',
}) => {
  const [internalValue, setInternalValue] = useState(value);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);

  // Sync internal value with external prop
  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  // Debounce notification to parent
  useEffect(() => {
    const handler = setTimeout(() => {
      if (internalValue !== value) {
        onChange(internalValue);
      }
    }, debounceMs);

    return () => clearTimeout(handler);
  }, [internalValue, debounceMs, onChange, value]);

  const handleClear = () => {
    setInternalValue('');
    onChange('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <motion.div
      animate={{
        width: isFocused ? '100%' : undefined,
      }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`relative flex items-center transition-all ${isFocused ? expandedWidth : collapsedWidth} ${className}`}
    >
      <div className="absolute left-3.5 pointer-events-none text-cyan-400/80">
        <Search className="w-4 h-4" />
      </div>

      <input
        ref={inputRef}
        type="text"
        value={internalValue}
        onChange={(e) => setInternalValue(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={placeholder}
        className={`
          w-full pl-10 pr-9 py-2 text-sm rounded-xl
          bg-navy-900/60 border text-white placeholder-slate-400/70
          backdrop-blur-md transition-all duration-200
          ${isFocused 
            ? 'border-cyan-400 shadow-glow-cyan bg-navy-900/90 ring-1 ring-cyan-400/50' 
            : 'border-white/10 hover:border-white/25'}
        `}
      />

      <AnimatePresence>
        {internalValue && (
          <motion.button
            type="button"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={handleClear}
            className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 focus:outline-none"
          >
            <X className="w-3.5 h-3.5" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default SearchBar;
