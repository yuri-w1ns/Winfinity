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
    },
  },
  plugins: [
    // mouse: — только там, где есть мышь. На телефонах и iPad наведения нет,
    // поэтому кнопки «по наведению» там должны быть видны всегда:
    // opacity-100 mouse:opacity-0 mouse:group-hover:opacity-100
    ({ addVariant }) => addVariant('mouse', '@media (hover: hover) and (pointer: fine)'),
  ],
}
