import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFF5F9' },
    { media: '(prefers-color-scheme: dark)', color: '#161224' },
  ],
};

export const metadata: Metadata = {
  title: 'worK.space',
  description:
    'Central unificada de rotina academica, gestao profissional com cofre criptografado AES-256-GCM e mapa de visao 2027.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'worK.space',
  },
  icons: {
    icon: [
      { url: '/favicon.png?v=2', type: 'image/png' },
      { url: '/favicon.ico?v=2', type: 'image/x-icon' },
    ],
    shortcut: '/favicon.png?v=2',
    apple: '/favicon.png?v=2',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-[100dvh] font-sans antialiased overflow-x-hidden selection:bg-y2k-pink/40 selection:text-y2k-ink">
        {children}
      </body>
    </html>
  );
}
