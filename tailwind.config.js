/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"SF Pro Display"', 'system-ui', 'sans-serif'],
        rounded: ['ui-rounded', '-apple-system', '"SF Pro Rounded"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Palette issue de l'icône
        night: '#1B1035',
        ink: '#07060D',
        work: '#FF2D55', // rose : travail
        workLight: '#FF4FA3',
        rest: '#3CF2C4', // turquoise : pause
        side: '#2FA8FF', // bleu : changement de côté
        // Une teinte par séance, déclinée de la palette
        sessA: '#FF4FA3',
        sessB: '#3CF2C4',
        sessC: '#2FA8FF',
      },
      borderRadius: { card: '18px' },
      spacing: {
        'safe-t': 'env(safe-area-inset-top)',
        'safe-b': 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
};
