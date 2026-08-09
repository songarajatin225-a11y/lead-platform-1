import type { Metadata, Viewport } from 'next';
import { APP_NAME, APP_SUBTITLE } from '@/lib/constants';
import { ServiceWorkerRegistrar } from '@/components/offline/ServiceWorkerRegistrar';
import { SessionProvider } from '@/lib/client/session';
import './globals.css';

/** Static assets are referenced as literal strings, which Next does not
 *  prefix with basePath the way it does <Link> and <Image>. */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — ${APP_SUBTITLE}`,
    template: `%s · ${APP_NAME}`,
  },
  description:
    'Exhibition lead capture, qualification and follow-up for Titan Engineering & Automation Limited.',
  manifest: `${BASE}/manifest.json`,
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TEAL Leads',
  },
  icons: {
    icon: `${BASE}/brand/teal-mark.svg`,
    apple: `${BASE}/icons/apple-touch-icon.png`,
  },
  formatDetection: { telephone: false },
  // Lead data must never be indexed or previewed by a crawler.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#0B1220',
  width: 'device-width',
  initialScale: 1,
  // Pinch-zoom stays enabled: disabling it fails WCAG 1.4.4, and booth staff
  // do occasionally zoom into a business card photo.
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <SessionProvider>{children}</SessionProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
