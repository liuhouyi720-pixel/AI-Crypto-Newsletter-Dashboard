/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0a0f1a",
          800: "#1a2436",
          700: "#2c3a52",
          100: "#e7ecf5"
        },
        accent: {
          600: "#1368d6",
          50: "#edf5ff"
        }
      },
      boxShadow: {
        soft: "0 8px 24px rgba(14, 30, 58, 0.08)"
      },
      borderRadius: {
        xl2: "1rem"
      }
    }
  },
  plugins: []
};
