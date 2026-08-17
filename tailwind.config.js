/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0FAF8',
          100: '#D7F1ED',
          200: '#B0E3DC',
          500: '#159A8A',
          600: '#0F8375',
          700: '#0E7469',
          800: '#0C5A52',
          900: '#09423C',
        },
        triage: {
          emergency: {
            bg: '#FEF2F2',
            text: '#B42318',
            border: '#FECACA',
            dark: '#991B1B',
            badge: '#FEE2E2',
          },
          sameday: {
            bg: '#FFF7ED',
            text: '#C2410C',
            border: '#FED7AA',
            dark: '#9A3412',
            badge: '#FFEDD5',
          },
          routine: {
            bg: '#F0FDF4',
            text: '#15803D',
            border: '#BBF7D0',
            dark: '#166534',
            badge: '#DCFCE7',
          }
        },
        surface: {
          subtle: '#F8FAF9',
          border: '#E2E8E5',
          card: '#FFFFFF',
          muted: '#64748B'
        }
      },
      borderRadius: {
        'sm': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '20px',
        '2xl': '24px',
      },
      boxShadow: {
        'soft': '0 2px 10px rgba(0, 0, 0, 0.04), 0 1px 3px rgba(0, 0, 0, 0.02)',
        'card': '0 4px 20px -2px rgba(15, 23, 42, 0.06), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
        'elevated': '0 10px 30px -4px rgba(21, 154, 138, 0.12), 0 4px 12px -2px rgba(0, 0, 0, 0.04)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'wave': 'wave 1.5s ease-in-out infinite',
      },
      keyframes: {
        wave: {
          '0%, 100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1.0)' },
        }
      }
    },
  },
  plugins: [],
}
