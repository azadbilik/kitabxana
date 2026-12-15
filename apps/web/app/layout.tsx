import '@/styles/fonts.css';
import '@/styles/globals.css';
import '@/styles/nar.css';
import '@/styles/gazette.css';
import '@/styles/a11y.css';
import { Metadata, Viewport } from "next";
import { Alegreya_Sans, Amiri, Andika, Cormorant_Garamond, Inter, Literata, Noto_Naskh_Arabic, Source_Serif_4 } from 'next/font/google';
import { ReactNode } from "react";
import { getLocale } from 'next-intl/server';
import { A11Y_BOOT } from '@/lib/a11y';
import { SITE_NAME, SITE_URL } from '@/lib/seo';

// What every page reads in, 78 KB in all, preloaded: basic Latin and the Azerbaijani letters, cut
// from the families below (styles/fonts.css, scripts/subset-fonts.py)
const CORE_FONTS = ['inter-latin', 'inter-az', 'literata-latin', 'literata-az'].map((f) => `/fonts/${f}.v1.woff2`);

// The full families, self-hosted at build time (no request to Google from the reader's browser).
// None is preloaded: a file loads when a page has a letter the core files lack, Cyrillic above all
// (unicode-range). Literata comes without its optical-size axis: about 100 KB more for titles a
// hair narrower, a difference found only by overlaying screenshots
const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--f-inter', display: 'swap', preload: false });
const literata = Literata({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  variable: '--f-literata',
  display: 'swap',
  preload: false,
});
const naskh = Noto_Naskh_Arabic({ subsets: ['arabic'], variable: '--f-naskh', display: 'swap', preload: false });
// The reader's choice on /accessibility (data-legible): never preloaded, fetched only once chosen
const andika = Andika({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--f-andika',
  display: 'swap',
  preload: false,
});

// The Gazette, a look the reader can switch to (data-skin="gazette"): none preloaded, so a
// reader who never chooses it downloads none of these
const gazetteDisplay = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--f-cormorant',
  display: 'swap',
  preload: false,
});
const gazetteBody = Source_Serif_4({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  variable: '--f-source-serif',
  display: 'swap',
  preload: false,
});
const gazetteUi = Alegreya_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '700'],
  variable: '--f-alegreya-sans',
  display: 'swap',
  preload: false,
});
const gazetteArabic = Amiri({ subsets: ['arabic'], weight: ['400', '700'], variable: '--f-amiri', display: 'swap', preload: false });

// The browser's own chrome (the phone's address bar) takes the page colour of the OS theme
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#121317' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: 'Kitabxana.az — Azərbaycan mədəniyyəti',
    template: '%s | Kitabxana.az',
  },
  description: 'Azərbaycan ədəbiyyatı, fəlsəfəsi və mədəniyyəti',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
};


export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={`${inter.variable} ${literata.variable} ${naskh.variable} ${andika.variable} ${gazetteDisplay.variable} ${gazetteBody.variable} ${gazetteUi.variable} ${gazetteArabic.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        {CORE_FONTS.map((href) => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        <script
          dangerouslySetInnerHTML={{
            // Theme, the Gazette look, signed-in mark, then the accessibility choices (lib/a11y.ts), all before paint
            __html: `(function(){try{var t=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');var d=document.documentElement;d.setAttribute('data-theme',t);if(localStorage.getItem('skin')==='gazette')d.setAttribute('data-skin','gazette');if(localStorage.getItem('signedIn')==='1')d.setAttribute('data-signed-in','');${A11Y_BOOT}}catch(e){}})()`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
