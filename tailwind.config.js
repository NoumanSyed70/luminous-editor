/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "background": "#0a0a0c",
        "surface": "#121214",
        "surface-variant": "#1e1e22",
        "primary": "#6366f1",
        "primary-dim": "#4f46e5",
        "on-surface": "#ffffff",
        "on-surface-variant": "#a1a1aa",
        "outline": "#27272a"
      },
      fontFamily: {
        "headline": ["Manrope", "sans-serif"],
        "body": ["Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
}
