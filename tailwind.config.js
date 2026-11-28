/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        nardo: {
          950: "#0d0e11",
          900: "#14161b",
          850: "#1b1e24",
          800: "#242830",
          700: "#323742",
          600: "#4b5262",
        },
        accent: {
          DEFAULT: "#f97316",
          hover: "#fb923c",
          muted: "rgba(249, 115, 22, 0.16)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
};
