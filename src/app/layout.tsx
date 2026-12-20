import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { introScript } from "@/components/lp/intro-script";

// Mentha sets all text in Inter and code in Paper Mono.
const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Paper Mono by Paper (github.com/paper-design/paper-mono), SIL OFL 1.1.
// Licence text: ./fonts/PaperMono-OFL.txt
const mono = localFont({
  src: "./fonts/PaperMono-Variable.woff2",
  variable: "--font-mono",
  weight: "100 800",
  display: "swap",
});

const TITLE = "DawnBid: reverse auctions for batch AI inference";
const DESCRIPTION =
  "Set your price. Set your deadline. Let compute compete. GPU providers bid to run your batch, and USDG stays in escrow on Robinhood Chain until the work is done.";

// The link preview picture is app/opengraph-image.png (and twitter-image.png),
// made with `npm run og`. Shared links need an absolute address for it: set
// SITE_URL once there is a domain. On Vercel, Next.js finds the address itself.
export const metadata: Metadata = {
  ...(process.env.SITE_URL ? { metadataBase: new URL(process.env.SITE_URL) } : {}),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Dawnbid",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#f9f9f9",
};

// The page starts light; dark only after a click on the theme toggle. The key
// is "-v2" so choices saved while dark was the default no longer apply.
// Theme and logo choice, put back before the first paint (no flash, no swap animation on load).
// It also decides the landing intro (components/lp/Intro.tsx): only on "/", without a #section
// link, once per browser session, and never with reduced motion.
const themeScript = `(function(){try{var d=document.documentElement,t=localStorage.getItem("dawnbid-theme-v2");if(t==="dark"||t==="light")d.setAttribute("data-theme",t);var l=localStorage.getItem("dawnbid-logo");if(l==="fold"||l==="burst")d.setAttribute("data-logo",l);if(location.pathname==="/"&&!location.hash&&!sessionStorage.getItem("dawnbid-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("dawnbid-intro","1");d.setAttribute("data-intro","on");${introScript}}}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Satoshi (Fontshare, free licence) is used for the wordmark only. */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@500,700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
