import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#07111f",
        mist: "#6b7a90",
        electric: "#2d69ff",
        cyan: "#7fe7ff",
      },
      boxShadow: {
        glow: "0 18px 45px rgba(45, 105, 255, 0.18)",
      },
      backgroundImage: {
        "dashboard-grid":
          "linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
};

export default config;

