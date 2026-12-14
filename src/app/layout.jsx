import { Anuphan, Kanit, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const anuphan = Anuphan({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-anuphan',
  display: 'swap',
});

const kanit = Kanit({
  subsets: ['thai', 'latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-kanit',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-numeral',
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
    <html lang="th" className={`${anuphan.variable} ${kanit.variable} ${plusJakartaSans.variable}`}>
      <body className="bg-[#0D1F4D] text-white antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
