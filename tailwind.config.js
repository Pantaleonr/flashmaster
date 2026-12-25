/* Configuración de Tailwind para compilar styles.css (no se carga en el navegador).
   Compilar: npx tailwindcss@3 -c tailwind.config.js -i src/input.css -o styles.css --minify */
const colors = require('tailwindcss/colors');
module.exports = {
  content: ['./index.html', './privacidad.html', './app.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['Lexend', 'Barlow', 'sans-serif'],
        mono: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
      },
      colors: {
        // Grises cálidos de la marca; el más oscuro es el Negro Zoom
        neutral: { ...colors.stone, 950: '#1F1E21' },
        brand: {
          yellow: '#FBB20D',
          darkYellow: '#E09E00',
          blue: '#0080C2',
          blueDark: '#0072AD',
          blueLight: '#4FB3EA',
          ink: '#1F1E21',
          surface: '#F5F3EE',
        },
      },
      minHeight: { 11: '2.75rem', 12: '3rem', 14: '3.5rem' },
      minWidth: { 11: '2.75rem' },
    },
  },
};
