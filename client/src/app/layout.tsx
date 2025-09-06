import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import AuthModal from '@/components/auth/AuthModal';
import ClientProvider from '@/components/ClientProvider';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MakerBoard - 中国独立开发者产品展示平台',
  description: '为中国独立开发者和技术爱好者打造的产品展示平台，发现优秀的中国制造产品',
  keywords: '独立开发者,产品展示,中国制造,技术社区,MakerBoard',
  authors: [{ name: 'MakerBoard Team' }],
  creator: 'MakerBoard',
  publisher: 'MakerBoard',
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    url: '/',
    siteName: 'MakerBoard',
    title: 'MakerBoard - 中国独立开发者产品展示平台',
    description: '为中国独立开发者和技术爱好者打造的产品展示平台，发现优秀的中国制造产品',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'MakerBoard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MakerBoard - 中国独立开发者产品展示平台',
    description: '为中国独立开发者和技术爱好者打造的产品展示平台，发现优秀的中国制造产品',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // 添加各种搜索引擎验证码
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: {
      baidu: process.env.BAIDU_SITE_VERIFICATION || '',
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <ClientProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <div className="flex-1">
              {children}
            </div>
            <Footer />
          </div>
          <AuthModal />
        </ClientProvider>
      </body>
    </html>
  );
}