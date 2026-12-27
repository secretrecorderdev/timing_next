const config = {
  content: [
    "./domains/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./shared/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  safelist: [
    {
      pattern: /^text-(blue|gray|violet|red|emerald)-[3-9]00$/,
      variants: ["hover", "active"],
    },
    {
      pattern: /^bg-(blue|gray|violet|red|emerald)-[3-9]00$/,
      variants: ["hover", "active"],
    },
    "text-gray-800",
    "text-gray-300",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
