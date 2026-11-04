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
        // Цвет акцента. Значения лежат в CSS-переменных (index.css),
        // поэтому акцент меняется в настройках без пересборки.
        brand: Object.fromEntries(
          [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
            .map((n) => [n, `rgb(var(--brand-${n}) / <alpha-value>)`]),
        ),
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
