/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        /* TCG Funded Design System */
        bg: {
          primary: "#0A0A0A",
          surface: "#111111",
          card: "#1A1A1A",
          elevated: "#222222",
        },
        border: {
          DEFAULT: "#222222",
          hover: "#333333",
          accent: "#00C89630",
        },
        primary: {
          DEFAULT: "#00C896",
          dark: "#00A878",
          glow: "#00C89620",
        },
        text: {
          primary: "#FFFFFF",
          secondary: "#AAAAAA",
          muted: "#666666",
          onGreen: "#000000",
        },
        success: "#00C896",
        danger: "#FF4444",
        warning: "#F59E0B",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
        card: "12px",
        pill: "20px",
      },
      transitionDuration: {
        DEFAULT: "200ms",
      },
    },
  },
  plugins: [],
};
