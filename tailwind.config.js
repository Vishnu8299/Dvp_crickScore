/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        night: 'var(--color-night)',
        panel: 'var(--color-panel)',
        'ball-red': 'var(--color-ball-red)',
        'boundary-gold': 'var(--color-gold)',
        'pitch-green': 'var(--color-pitch-green)',
        'flood-white': 'var(--color-white)',
        'deep-green': '#0B3D2E',
        straw: '#FFC233',
        chalk: '#F7F9FF',
      },
      fontFamily: {
        display: ['"Saira Condensed"', '"Barlow Condensed"', 'sans-serif'],
        heading: ['"Saira Condensed"', '"Barlow Condensed"', 'sans-serif'],
        sans: ['"Barlow"', 'sans-serif'],
        body: ['"Barlow"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
