/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'deep-green': '#0B3D2E',
        'ball-red': '#C8242B',
        straw: '#E9C46A',
        chalk: '#F5F8F2',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'sans-serif'],
        heading: ['"Barlow Condensed"', 'sans-serif'],
        sans: ['"Mukta"', 'sans-serif'],
        body: ['"Mukta"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
