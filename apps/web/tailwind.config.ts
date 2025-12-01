import type { Config } from "tailwindcss";
import uiTailwindConfig from "@repo/ui/tailwind.config";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  presets: [uiTailwindConfig],
  plugins: [],
};

export default config;
