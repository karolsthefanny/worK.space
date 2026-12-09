import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        y2k: {
          ink: 'var(--y2k-ink)',
          muted: 'var(--y2k-muted)',
          border: 'var(--y2k-border)',
          pink: '#FFA6CE',
          pinkSoft: 'var(--y2k-pink-soft)',
          cyan: '#7AE2F0',
          cyanSoft: 'var(--y2k-cyan-soft)',
          lilac: '#CBB2FE',
          lilacSoft: 'var(--y2k-lilac-soft)',
        },
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        sans: ['var(--font-plus-jakarta-sans)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      boxShadow: {
        retro: 'var(--shadow-retro)',
        'retro-pink': 'var(--shadow-retro-pink)',
        'retro-cyan': 'var(--shadow-retro-cyan)',
        'soft-lilac': '0 10px 30px -8px rgba(203, 178, 254, 0.35)',
      },
    },
  },
  plugins: [],
};

export default config;
