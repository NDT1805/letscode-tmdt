/** Giao diện kế thừa từ LET'S CODE: nền xanh đậm #0F1B3D, chữ Inter, nút xanh dương bo góc */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { 'dark-blue': '#0F1B3D', 'dark-blue-light': '#1a2a52' },
      fontFamily: { sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      keyframes: { fadeIn: { '0%': { opacity: 0, transform: 'translateY(8px)' }, '100%': { opacity: 1, transform: 'none' } } },
      animation: { 'fade-in': 'fadeIn .3s ease-out both' },
    },
  },
  plugins: [],
};
