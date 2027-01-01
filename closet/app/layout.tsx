import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, Instrument_Sans } from 'next/font/google';
import './globals.css';

const titulo = Bodoni_Moda({ subsets: ['latin'], weight: ['600'], variable: '--f-titulo' });
const corpo = Instrument_Sans({ subsets: ['latin'], variable: '--f-corpo' });

export const metadata: Metadata = {
  title: 'Closet',
  description: 'Roupas, looks, malas e lavanderia',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Closet', statusBarStyle: 'default' },
  icons: { icon: '/icone-192.png', apple: '/icone-180.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#4b1524' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={`${titulo.variable} ${corpo.variable}`}><body>{children}</body></html>;
}
