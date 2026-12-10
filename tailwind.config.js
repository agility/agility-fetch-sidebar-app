/** @type {import('tailwindcss').Config} */
module.exports = {
  // dark: follows the Manager App (App SDK 2.6 sets data-mode="dark" on <html>), not the OS
  darkMode: ['class', '[data-mode="dark"]'],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'agility-purple': '#7933dd',
        // Plenum 2.8's primary (its CSS variable), for the Loader's arc
        primary: { 600: 'rgb(var(--primary-600) / <alpha-value>)' },
      },
    },
  },
  plugins: [],
}
