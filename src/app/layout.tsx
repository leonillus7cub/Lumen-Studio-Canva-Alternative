import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./custom-fonts.css";
import "./dark.css";
import { themeScript } from "@/components/ThemeToggle";
import { fontCssUrls } from "@/lib/fonts";
import { PwaSetup } from "@/components/Pwa";
import Tooltips from "@/components/Tooltips";
import UpdateWatcher from "@/components/UpdateWatcher";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s | Lumen Studio" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["design editor", "free graphic design", "social media post maker", "poster maker", "thumbnail maker", "video maker", "background remover", "magic eraser", "AI image upscaler", "online photo editor"],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "Lumen Studio logo" }],
  },
  twitter: { card: "summary", title: SITE_TITLE, description: SITE_DESCRIPTION, images: ["/icons/icon-512.png"] },
  category: "design",
  appleWebApp: { capable: true, title: "Lumen", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-32.png", sizes: "32x32" }], apple: "/icons/apple-touch-icon.png" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export const viewport: Viewport = { themeColor: "#17152b" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {fontCssUrls().map((u) => (
          <link key={u} rel="stylesheet" href={u} />
        ))}
      </head>
      <body className="antialiased">
        <PwaSetup />
        <Tooltips />
        <UpdateWatcher />
        {children}
      </body>
    </html>
  );
}
