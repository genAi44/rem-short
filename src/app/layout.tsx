import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'REM//SHORT — AI YouTube Shorts Generator',
  description:
    'Type one title. Eight AI agents write the script, storyboard and code-only Remotion scenes, synthesize voice, music and SFX, then render a cinematic 1080×1920 Short to MP4.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#07070d',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-void text-[#e8e9f1] antialiased">{children}</body>
    </html>
  );
}
