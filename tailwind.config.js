/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#0B1211',
          secondary: '#0F1716',
        },
        surface: {
          card: '#131D1C',
          elevated: '#162220',
          border: '#1E2E2B',
        },
        emerald: {
          mint: '#10B981',
          bright: '#34D399',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'emerald-glow': '0 0 24px -4px rgba(16, 185, 129, 0.22)',
        'card': '0 4px 24px -2px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
}
