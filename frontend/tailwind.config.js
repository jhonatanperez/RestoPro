/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        "sidebar-bg": "#0f172a",
        "app-bg": "#0B0F19",
        "card-bg": "#151B2C",
        primary: "#4f46e5",
        "primary-hover": "#4338ca",
        success: "#22c55e",
        warning: "#f97316",
        danger: "#ef4444",
        bronze: "#d97706",
        "text-primary": "#111827",
        "text-secondary": "#6b7280",
        "text-muted": "#9ca3af",
        border: "#e5e7eb",
        "border-light": "#f3f4f6",
      },
    },
  },
  plugins: [],
};
