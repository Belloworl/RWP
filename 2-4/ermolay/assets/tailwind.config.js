tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: { DEFAULT: '#0b6e99', dark: '#095a7d', light: '#e7f1f6' },
        ink: '#16181d',
        canvas: '#f5f6f8',
        line: '#e3e5e8',
        field: '#9ca3af',
        sidebar: { DEFAULT: '#141821', active: '#0a4f6c' },
        warn: '#7b3a12',
      },
    },
  },
  plugins: [
    function ({ addBase }) {
      addBase({
        // Поля «Заполнение» и «Количество» в макете без стрелок
        'input[type=number]': { '-moz-appearance': 'textfield' },
        'input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button': {
          '-webkit-appearance': 'none',
          margin: '0',
        },
      });
    },
  ],
};
