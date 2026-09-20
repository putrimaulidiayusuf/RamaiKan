import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { LandingChatbot } from '@/components/LandingChatbot';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RamaiKan — The Event Operating Ecosystem | One Event. One Ecosystem.',
  description:
    'Platform teknologi acara terpadu untuk penjualan tiket digital, proteksi antrean hold anti-scalping, kontrol gerbang offline-first, stan festival, dan kasir mobile POS.',
  keywords: [
    'RamaiKan',
    'Event Management',
    'Tiket Konser',
    'Gate Staff App',
    'Cashier POS',
    'Cashless Festival',
    'Denah Kursi Interaktif',
  ],
  authors: [{ name: 'RamaiKan Technologies' }],
  openGraph: {
    title: 'RamaiKan — The Event Operating Ecosystem',
    description:
      'Platform teknologi acara terpadu untuk penjualan tiket digital, kontrol gerbang offline-first, stan festival, dan kasir mobile POS.',
    siteName: 'RamaiKan',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${jakarta.variable} scroll-smooth`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const savedTheme = localStorage.getItem('theme');
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                const isDark = savedTheme ? savedTheme === 'dark' : prefersDark;
                if (isDark) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.classList.remove('light');
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.classList.add('light');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="font-sans antialiased min-h-screen">
        <ThemeProvider>
          {children}
          <LandingChatbot />
        </ThemeProvider>
      </body>
    </html>
  );
}
