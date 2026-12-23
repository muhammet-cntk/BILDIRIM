import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sosyal Kanıt Bildirimleri | E-Ticaret SaaS',
  description:
    'E-ticaret mağazaları için doğrulanabilir mağaza olaylarından sosyal kanıt bildirimleri yönetin.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
