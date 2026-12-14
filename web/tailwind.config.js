/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#EEF4FF',
          100: '#D6E4FF',
          300: '#7DA8F8',
          500: '#2563EB',
          600: '#1D5CE5',
          700: '#1646B8',
        },
        sidebar: {
          bg: '#0F1D3D',
          surface: '#17284E',
          active: '#233763',
          border: '#1E3159',
          text: '#CBD5E1',
          muted: '#7C8FB0',
        },
        canvas: '#F4F7FB',
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F8FAFC',
          ro: '#F1F5F9',
        },
        thead: '#F1F5FA',
        border: {
          DEFAULT: '#E2E8F0',
          strong: '#CBD5E1',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04)',
        modal: '0 12px 32px rgba(15, 23, 42, 0.10)',
        popover: '0 6px 18px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
