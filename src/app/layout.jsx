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
  metadataBase: new URL('https://sailom-bangpu.vercel.app'),
  title: 'สายลม บางปู — สั่งอาหารที่โต๊ะ',
  description:
    'สายลม บางปู อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู พร้อมคาเฟ่ Afternoon Bangpu และเครปกล้วยบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/sailom-sign-logo.webp',
    apple: '/sailom-sign-logo.webp',
  },
  openGraph: {
    title: 'สายลม บางปู — สั่งอาหารที่โต๊ะ',
    description:
      'อาหารไทยและซีฟู้ดสดจากทะเลบางปู 62 เมนู พร้อมคาเฟ่ Afternoon Bangpu สั่งอาหารและเช็กบิลได้ที่โต๊ะทันที',
    url: 'https://sailom-bangpu.vercel.app',
    siteName: 'สายลม บางปู',
    locale: 'th_TH',
    type: 'website',
    images: [
      {
        url: '/hero-sailom.webp?v=3',
        width: 960,
        height: 988,
        alt: 'ปลากะพงทอดน้ำปลาพริกมะม่วง สายลม บางปู',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'สายลม บางปู — สั่งอาหารที่โต๊ะ',
    description: 'อาหารไทยและซีฟู้ดรสจัดจ้าน ริมทะเลบางปู สั่งอาหารง่ายๆ ได้ทันทีที่โต๊ะ',
    images: ['/hero-sailom.webp?v=3'],
  },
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
