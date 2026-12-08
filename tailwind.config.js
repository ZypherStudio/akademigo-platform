/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        duo: {
          green: '#58cc02',
          'green-dark': '#46a302',
          'green-light': '#89e219',
          blue: '#1cb0f6',
          'blue-dark': '#1899d6',
          purple: '#af72ff',
          'purple-dark': '#9047ff',
          orange: '#ff9600',
          'orange-dark': '#e08300',
          red: '#ff4b4b',
          'red-dark': '#d33131',
          yellow: '#ffc800',
          'yellow-dark': '#e5b300',
          gray: '#e5e5e5',
          'gray-dark': '#afafaf',
          dark: '#131f24',
          'card-dark': '#202f36'
        }
      },
      fontFamily: {
        sans: ['"Feather"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      keyframes: {
        bounceSubtle: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -5px, 0)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-3.5deg)' },
          '75%': { transform: 'rotate(3.5deg)' },
        },
        pop: {
          '0%': { opacity: '0.35', transform: 'scale(0.94) translate3d(0, 4px, 0)' },
          '65%': { opacity: '1', transform: 'scale(1.02) translate3d(0, -1px, 0)' },
          '100%': { opacity: '1', transform: 'scale(1) translate3d(0, 0, 0)' },
        },
        dance: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' },
          '25%': { transform: 'translate3d(0, -7px, 0) rotate(-5deg) scale(1.05, 0.97)' },
          '50%': { transform: 'translate3d(0, 0, 0) rotate(4deg) scale(0.97, 1.04)' },
          '75%': { transform: 'translate3d(0, -5px, 0) rotate(5deg) scale(1.04, 0.98)' },
        }
      },
      animation: {
        bounceSubtle: 'bounceSubtle 2.6s cubic-bezier(0.45, 0, 0.55, 1) infinite',
        wiggle: 'wiggle 0.9s cubic-bezier(0.36, 0.07, 0.19, 0.97) infinite',
        pop: 'pop 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        dance: 'dance 1.1s cubic-bezier(0.34, 1.56, 0.64, 1) infinite',
      }
    },
  },
  plugins: [],
}
