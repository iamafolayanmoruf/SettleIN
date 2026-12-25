import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { QueryProvider } from "@/components/query-provider";
import { AppThemeProvider } from "@/components/marketing/theme";
import { NotificationProvider } from "@/components/notifications/provider";
import { defaultDescription, siteName, siteUrl } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} — Everything you need to settle in the UK`,
    template: `%s · ${siteName}`,
  },
  description: defaultDescription,
  applicationName: siteName,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: siteName, statusBarStyle: "default" },
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName,
    title: `${siteName} — Everything you need to settle in the UK`,
    description: defaultDescription,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#120818" },
  ],
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: siteName,
      url: siteUrl,
      description: defaultDescription,
      email: "hello@settlingin.uk",
      areaServed: "GB",
    },
    {
      "@type": "WebSite",
      name: siteName,
      url: siteUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: `${siteUrl}/knowledge?q={query}`,
        "query-input": "required name=query",
      },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" suppressHydrationWarning className={`${inter.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <AppThemeProvider>
          <QueryProvider>
            <NotificationProvider>{children}</NotificationProvider>
          </QueryProvider>
        </AppThemeProvider>
      </body>
    </html>
  );
}
