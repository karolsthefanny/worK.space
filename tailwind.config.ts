import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        y2k: {
          ink: '#2D223C',
          muted: '#685B7E',
          border: '#E5D9F8',
          pink: '#FFA6CE',
          pinkSoft: '#FFF0F5',
          cyan: '#7AE2F0',
          cyanSoft: '#E6FCFF',
          lilac: '#CBB2FE',
          lilacSoft: '#F5F0FF',
        },
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        sans: ['var(--font-plus-jakarta-sans)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      boxShadow: {
        retro: '3px 3px 0px #E9D5FF',
        'retro-pink': '3px 3px 0px #FFD1E6',
        'retro-cyan': '3px 3px 0px #C3F3FA',
        'soft-lilac': '0 10px 30px -8px rgba(203, 178, 254, 0.35)',
      },
    },
  },
  plugins: [],
};

export default config;
