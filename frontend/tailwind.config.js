/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Anek Latin"',
          '"Anek Devanagari"',
          '"Anek Tamil"',
          '"Noto Sans Kannada"',
          '"Noto Sans Telugu"',
          '"Noto Sans Gujarati"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        civic: {
          canvas: '#F7F8FA',
          navy: '#0B1D33',
          saffron: '#C2410C',
          amber: '#B45309',
          emerald: '#047857',
          crimson: '#B91C1C',
        },
      },
      keyframes: {
        waveBar: {
          '0%, 100%': { transform: 'scaleY(0.35)' },
          '50%': { transform: 'scaleY(1)' },
        },
        orbPulse: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.55' },
          '50%': { transform: 'scale(1.16)', opacity: '0.18' },
        },
      },
      animation: {
        'wave-1': 'waveBar 0.75s ease-in-out infinite',
        'wave-2': 'waveBar 0.55s ease-in-out 0.15s infinite',
        'wave-3': 'waveBar 0.65s ease-in-out 0.3s infinite',
        'wave-4': 'waveBar 0.7s ease-in-out 0.1s infinite',
        'orb-pulse': 'orbPulse 2.1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
