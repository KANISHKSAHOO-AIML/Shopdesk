/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060919',
          900: '#0a0e27',
          800: '#111738',
          700: '#1b2352',
          600: '#273373',
        },
        purple: {
          950: '#0f0f29',
          900: '#1a1a3e',
          800: '#28275c',
          700: '#3a3885',
          600: '#524fb0',
        },
        cyan: {
          accent: '#00d4ff',
          glow: '#38e1ff',
          dim: '#008ba8',
        },
        neon: {
          magenta: '#ff006e',
          pink: '#ff4081',
          emerald: '#00ff88',
          amber: '#ffaa00',
          danger: '#ff3333',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 25px -5px rgba(0, 212, 255, 0.45), 0 0 10px -2px rgba(0, 212, 255, 0.3)',
        'glow-magenta': '0 0 25px -5px rgba(255, 0, 110, 0.45), 0 0 10px -2px rgba(255, 0, 110, 0.3)',
        'glow-emerald': '0 0 25px -5px rgba(0, 255, 136, 0.45), 0 0 10px -2px rgba(0, 255, 136, 0.3)',
        'glow-amber': '0 0 25px -5px rgba(255, 170, 0, 0.45), 0 0 10px -2px rgba(255, 170, 0, 0.3)',
        'glow-danger': '0 0 25px -5px rgba(255, 51, 51, 0.45), 0 0 10px -2px rgba(255, 51, 51, 0.3)',
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-highlight': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.15)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'cyber-grid': 'linear-gradient(to right, rgba(0, 212, 255, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 212, 255, 0.05) 1px, transparent 1px)',
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
        'spin-reverse-slow': 'spin-reverse 25s linear infinite',
        'float': 'float 6s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 3s infinite',
        'pulse-glow': 'pulse-glow 2.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2.5s linear infinite',
        'beam': 'beam 8s ease-in-out infinite',
      },
      keyframes: {
        'spin-reverse': {
          '0%': { transform: 'rotate(360deg)' },
          '100%': { transform: 'rotate(0deg)' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '1', filter: 'drop-shadow(0 0 15px rgba(0, 212, 255, 0.6))' },
          '50%': { opacity: '0.6', filter: 'drop-shadow(0 0 5px rgba(0, 212, 255, 0.2))' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'beam': {
          '0%, 100%': { transform: 'translateY(0%) scale(1)' },
          '50%': { transform: 'translateY(50%) scale(1.15)' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
