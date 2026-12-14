import { Inter, Noto_Sans_Thai, Kanit } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-ios-latin',
  display: 'swap',
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-ios-thai',
  display: 'swap',
});

const kanit = Kanit({
  subsets: ['thai', 'latin'],
  weight: ['800', '900'],
  variable: '--font-kanit',
  display: 'swap',
});

export const metadata = {
  title: 'Sailom Bangpu — สั่งอาหารที่โต๊ะ',
  description: 'Sailom Bangpu อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ',
};

export const viewport = {
  themeColor: '#0F2A6B',
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="th" className={`${inter.variable} ${notoSansThai.variable} ${kanit.variable}`}>
      <body className="bg-[#0D1F4D] text-white antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
