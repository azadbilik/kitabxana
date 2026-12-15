import '@/styles/fonts.css';
import '@/styles/fonts-full.css';
import '@/styles/globals.css';
import '@/styles/nar.css';
import '@/styles/gazette.css';
import '@/styles/a11y.css';
import { Metadata, Viewport } from "next";
import { ReactNode } from "react";
import { getLocale } from 'next-intl/server';
import { A11Y_BOOT } from '@/lib/a11y';
import { SITE_NAME, SITE_URL } from '@/lib/seo';

// What every page reads in, 78 KB in all, preloaded: basic Latin and the Azerbaijani letters, cut
// from the families below (styles/fonts.css, scripts/subset-fonts.py)
const CORE_FONTS = ['inter-latin', 'inter-az', 'literata-latin', 'literata-az'].map((f) => `/fonts/${f}.v1.woff2`);

// The full families are in the repository too (styles/fonts-full.css, public/fonts/full,
// scripts/fetch-fonts.mjs), so neither the build nor the reader's browser asks Google. None is
// preloaded: a file loads when a page has a letter the core files lack, Cyrillic above all, or
// when the reader picks the Gazette look or the legible typeface. Literata comes without its
// optical-size axis: about 100 KB more for titles a hair narrower, a difference found only by
// overlaying screenshots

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
    <html lang={locale} suppressHydrationWarning>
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
