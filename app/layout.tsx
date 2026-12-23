import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "./components/language-provider";

const SITE_URL = "https://thetrustnepal.com";
const SITE_NAME = "The Trust Nepal";
const SITE_DESCRIPTION =
  "Discover honest reviews, compare ratings, and make smarter decisions with The Trust Nepal - Nepal's trusted review platform.";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/the-trust-nepal-logo.svg`,
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  publisher: {
    "@id": `${SITE_URL}/#organization`,
  },
};

function serializeJsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: "The Trust Nepal | Nepal's Trusted Review Platform",

  description: SITE_DESCRIPTION,

  openGraph: {
    type: "website",
    locale: "en_NP",
    siteName: SITE_NAME,
    title: "The Trust Nepal | Nepal's Trusted Review Platform",
    description: SITE_DESCRIPTION,
  },

  twitter: {
    card: "summary",
    title: "The Trust Nepal | Nepal's Trusted Review Platform",
    description: SITE_DESCRIPTION,
  },

  icons: {
    icon: "/the-trust-nepal-logo.svg",
    shortcut: "/the-trust-nepal-logo.svg",
    apple: "/the-trust-nepal-logo.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(organizationJsonLd),
          }}
        />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(websiteJsonLd),
          }}
        />

        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
