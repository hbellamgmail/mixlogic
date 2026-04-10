import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

function semanticColor(token: string) {
  return `hsl(var(${token}) / <alpha-value>)`;
}

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1440px",
      },
    },
    extend: {
      colors: {
        border: semanticColor("--border"),
        input: semanticColor("--input"),
        ring: semanticColor("--ring"),
        background: semanticColor("--background"),
        foreground: semanticColor("--foreground"),
        card: {
          DEFAULT: semanticColor("--card"),
          foreground: semanticColor("--card-foreground"),
        },
        popover: {
          DEFAULT: semanticColor("--popover"),
          foreground: semanticColor("--popover-foreground"),
        },
        primary: {
          DEFAULT: semanticColor("--primary"),
          foreground: semanticColor("--primary-foreground"),
        },
        secondary: {
          DEFAULT: semanticColor("--secondary"),
          foreground: semanticColor("--secondary-foreground"),
        },
        muted: {
          DEFAULT: semanticColor("--muted"),
          foreground: semanticColor("--muted-foreground"),
        },
        accent: {
          DEFAULT: semanticColor("--accent"),
          foreground: semanticColor("--accent-foreground"),
        },
        success: {
          DEFAULT: semanticColor("--success"),
          foreground: semanticColor("--success-foreground"),
        },
        warning: {
          DEFAULT: semanticColor("--warning"),
          foreground: semanticColor("--warning-foreground"),
        },
        danger: {
          DEFAULT: semanticColor("--danger"),
          foreground: semanticColor("--danger-foreground"),
        },
        info: {
          DEFAULT: semanticColor("--info"),
          foreground: semanticColor("--info-foreground"),
        },
        destructive: {
          DEFAULT: semanticColor("--destructive"),
          foreground: semanticColor("--destructive-foreground"),
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Inter", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        app: "var(--shadow-app)",
        card: "var(--shadow-card)",
        "landing-card": "var(--shadow-landing-card)",
        "landing-card-hover": "var(--shadow-landing-card-hover)",
      },
      letterSpacing: {
        eyebrow: "0.22em",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
