/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0f766e",
        secondary: "#115e59",
        accent: "#e11d48",
        success: "#16a34a",
        warning: "#d97706",
        info: "#0284c7",
        light: "#f8fafc",
        dark: "#0f172a",
      }
    }
  },
  plugins: []
}
