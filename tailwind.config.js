// tailwind.config.js
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        tiffany: {
          DEFAULT: '#0abab5',
          light: '#81e6e3',
          dark: '#088d89',
        },
      },
      borderRadius: {
        'apple': '24px',
        'cassette': '8px',
      },
      animation: {
        'gradient-shift': 'gradientShift 15s ease infinite',
        'shimmer': 'shimmer 2s infinite',
        'gradient-move': 'gradientMove 3s ease infinite',
        'unlock': 'unlock 0.5s ease',
      },
      keyframes: {
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        gradientMove: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        unlock: {
          '0%': { transform: 'scale(0.8)', opacity: '0' },
          '50%': { transform: 'scale(1.1)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [
    // mouse: — только там, где есть мышь. На телефонах и iPad наведения нет,
    // поэтому кнопки «по наведению» там должны быть видны всегда:
    // opacity-100 mouse:opacity-0 mouse:group-hover:opacity-100
    ({ addVariant }) => addVariant('mouse', '@media (hover: hover) and (pointer: fine)'),
  ],
}
