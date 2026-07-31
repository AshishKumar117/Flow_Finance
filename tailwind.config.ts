import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effef8",
          100: "#dafbed",
          200: "#b7f6dd",
          300: "#86ecc7",
          400: "#4fdca9",
          500: "#28c290",
          600: "#1b9e77",
          700: "#197e62",
          800: "#186450",
          900: "#165243",
          950: "#072e26",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
