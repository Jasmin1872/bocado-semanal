/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/vistas/**/*.{ts,tsx}'],
  important: '#vista-bocado',
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        bocado: {
          ink: '#213B31',
          green: '#2F674D',
          muted: '#6E7C72',
          orange: '#EF8755',
          cream: '#FBF8F1',
          sage: '#EAF0E6',
          line: '#E5E8E2',
        },
      },
      boxShadow: { soft: '0 18px 60px rgba(27, 52, 36, .08)' },
    },
  },
  plugins: [],
};
