/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Surface palette — near-black with subtle warmth
        bg: {
          DEFAULT: '#0b0b0f',
          elevated: '#16161d',
          card: '#1c1c25',
          overlay: '#22222d',
        },
        // Critical / emergency accent
        critical: {
          DEFAULT: '#ff3b30',
          dim: '#cc2f26',
          glow: 'rgba(255, 59, 48, 0.18)',
          ring: 'rgba(255, 59, 48, 0.35)',
        },
        // Text hierarchy
        ink: {
          DEFAULT: '#ffffff',
          muted: '#a1a1aa',
          subtle: '#6b6b75',
          faint: '#3f3f46',
        },
        // Subtle utility accents
        line: '#2a2a35',
        success: '#34c759',
        warn: '#ffcc00',
      },
      fontFamily: {
        // System fonts — clear, clinical, fast to read in stress
        display: ['System'],
        body: ['System'],
        mono: ['Menlo', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        button: '14px',
        pill: '999px',
      },
      spacing: {
        // Generous spacing scale
        18: '4.5rem',
        22: '5.5rem',
      },
    },
  },
  plugins: [],
};
