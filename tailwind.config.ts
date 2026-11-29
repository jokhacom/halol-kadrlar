import type { Config } from "tailwindcss";
export default {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}", "./preview/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#10243A", 50: "#F2F5F9", 100: "#E3E9F1", 700: "#1A3553", 800: "#132B45", 900: "#10243A", 950: "#0A1726" },
        brand: { DEFAULT: "#2563EB", 50: "#EFF4FF", 100: "#DBE6FE", 500: "#3B82F6", 600: "#2563EB", 700: "#1D4ED8" },
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--foreground))" },
      },
      fontFamily: { sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"] },
      borderRadius: { xl: "0.875rem", "2xl": "1.125rem" },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
        "pulse-ring": { "0%": { boxShadow: "0 0 0 0 rgba(220,38,38,.45)" }, "100%": { boxShadow: "0 0 0 14px rgba(220,38,38,0)" } },
      },
      animation: { "fade-in": "fade-in .35s ease-out both", "pulse-ring": "pulse-ring 1.4s ease-out infinite" },
    },
  },
  plugins: [],
} satisfies Config;
