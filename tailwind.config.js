/** @type {import('tailwindcss').Config} */
// Colores definidos como variables en src/index.css (modo oscuro, blanco y negro como el logo).
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // hover: solo con mouse. En pantallas táctiles el hover "queda pegado" después de tocar.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      screens: {
        // Según lo que puede hacer el dispositivo, no según su ancho.
        // mouse: → con mouse o trackpad (tamaños compactos). Sin prefijo → tamaños cómodos para el dedo.
        mouse: { raw: '(hover: hover) and (pointer: fine)' },
      },
      colors: {
        ground: v('ground'),
        surface: v('surface'),
        raised: v('raised'),
        active: v('active'),
        border: v('border'),
        rule: v('rule'),
        control: v('control'),
        ink: v('ink'),
        muted: v('muted'),
        faint: v('faint'),
        positive: v('positive'),
        'positive-bg': v('positive-bg'),
        negative: v('negative'),
        'negative-bg': v('negative-bg'),
        warning: v('warning'),
        'warning-bg': v('warning-bg'),
      },
      fontFamily: {
        sans: ['"Archivo Variable"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '8px', control: '6px', chip: '4px' },
    },
  },
  plugins: [],
};
