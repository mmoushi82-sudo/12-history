/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans Tamil"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Noto Serif Tamil"', '"Noto Sans Tamil"', 'serif'],
      },
      colors: {
        brand: {
          50: '#fef6ee',
          100: '#fdecd7',
          200: '#fad5ae',
          300: '#f6b77b',
          400: '#f18f45',
          500: '#ed7121',
          600: '#de5617',
          700: '#b84015',
          800: '#933419',
          900: '#762d17',
        },
        ink: {
          900: '#161b26',
          800: '#232a3a',
          700: '#353e52',
          500: '#647087',
          400: '#8a95aa',
          200: '#dce1ea',
          100: '#eef1f6',
          50: '#f7f8fb',
        },
      },
      boxShadow: {
        soft: '0 4px 24px -6px rgba(22, 27, 38, 0.08)',
        card: '0 2px 12px -2px rgba(22, 27, 38, 0.06)',
        lift: '0 12px 32px -10px rgba(22, 27, 38, 0.14)',
      },
    },
  },
  plugins: [],
}
