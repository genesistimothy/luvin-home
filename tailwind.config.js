/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  // Wrap every `hover:` / `group-hover:` utility in
  // @media (hover: hover) and (pointer: fine). Without this a tap on a touch
  // device fires a :hover that sticks until you tap elsewhere.
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      // Design tokens taken from the Luvin logo (ivory, espresso, gold). The older names
      // (cream, linen, oat, cocoa, umber, clay, clay-strong) now point at the new palette so every
      // existing component follows it:
      //   cream = ivory page background   linen = alternate band   oat = hairline
      //   cocoa = espresso text           umber = secondary text
      //   clay = gold (lines, large letters)   clay-strong = deep gold (small gold text, links)
      colors: {
        cream: "#F7F1E8",
        linen: "#EFE5D6",
        oat: "#DCCBB4",
        hair: "#E3D5C1",
        cocoa: "#2B1F18",
        umber: "#6B5646",
        clay: "#B08D5F",
        gold: "#B08D5F",
        "clay-strong": "#7A5B34",
        "gold-deep": "#7A5B34",
        "gold-soft": "#C9A97A",
        "dark-text": "#F3EBDD",
        "dark-muted": "#CBB9A3",
        "form-card": "#FFFCF7",
        moss: "#7A8060",
        stone: "#827D75",
      },
      boxShadow: {
        soft: "0 24px 70px rgba(43, 31, 24, 0.10)",
      },
      fontFamily: {
        display: ["Cormorant Garamond", "Georgia", "serif"],
        sans: ["Jost", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
