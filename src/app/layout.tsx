import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const sans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DawnBid: reverse auctions for batch AI inference",
  description:
    "Set your price. Set your deadline. Let compute compete. GPU providers bid to run your batch, and USDG stays in escrow on Robinhood Chain until the work is done.",
};

export const viewport: Viewport = {
  themeColor: "#09090b",
};

const themeScript = `(function(){try{var t=localStorage.getItem("dawnbid-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Satoshi (Fontshare, free licence) is used for the wordmark only. */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
