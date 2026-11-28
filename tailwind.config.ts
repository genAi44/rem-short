import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        void: '#07070d',
        panel: '#0d0d17',
        panel2: '#12121f',
        line: 'rgba(255,255,255,0.08)',
        accent: '#7c6cff',
        accent2: '#22d3ee',
        mint: '#34d399',
        amber: '#fbbf24',
        rose: '#fb7185',
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 42px rgba(124,108,255,0.45)',
        glowCyan: '0 0 42px rgba(34,211,238,0.35)',
      },
      backgroundImage: {
        'studio-grid':
          'radial-gradient(circle at 50% -20%, rgba(124,108,255,0.28), transparent 60%), radial-gradient(circle at 85% 110%, rgba(34,211,238,0.18), transparent 55%), linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
};

export default config;
