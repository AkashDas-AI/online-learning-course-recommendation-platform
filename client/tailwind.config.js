/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F5F0',
        surface: '#FFFFFF',
        surfaceMuted: '#EFECE4',
        ink: '#1E242B',
        brand: {
          50: '#EEF1F8',
          100: '#DCE2F1',
          200: '#BCC7E3',
          300: '#98A8D3',
          400: '#7284BE',
          500: '#4F5D95',
          600: '#434F82',
          700: '#37416D',
          800: '#2D3558',
          900: '#242A45',
        },
        tealMuted: {
          50: '#EDF6F5',
          100: '#D6ECE9',
          600: '#2E7D78',
          700: '#256662',
        },
        sage: {
          50: '#EFF5F0',
          100: '#DCE9DF',
          600: '#4A7C59',
          700: '#3B6548',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(30, 36, 43, 0.04), 0 1px 3px 0 rgba(30, 36, 43, 0.03)',
        'card-hover': '0 4px 12px -2px rgba(30, 36, 43, 0.08), 0 2px 4px -2px rgba(30, 36, 43, 0.04)',
      },
    },
  },
  plugins: [],
};
