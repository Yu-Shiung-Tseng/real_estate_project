/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Noto Sans TC"',
          '"PingFang TC"',
          '"Microsoft JhengHei"',
          "sans-serif",
        ],
        serif: [
          '"Noto Serif TC"',
          '"Songti TC"',
          "serif",
        ],
      },
    },
  },
  plugins: [],
};
