import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./components/AuthContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

// Render every request fresh so deploys show up immediately
// (the prerendered homepage was getting edge-cached with a 1-year TTL)
export const dynamic = "force-dynamic";

// Cover the notch/safe areas so the mobile TikTok feed can go truly full-viewport.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const preview = {
  url: "https://colegottdank.com/cole-preview.png",
  width: 1200,
  height: 630,
  alt: "Cole Gottdank, growth engineer at Mintlify, beside a phone playing a puppy riding a turtle.",
};

export const metadata: Metadata = {
  title: "Cole Gottdank",
  description: "I do growth engineering at Mintlify and build coding agents for fun. The video feed is here on purpose.",
  authors: [{ name: "Cole Gottdank" }],
  openGraph: {
    title: "Cole Gottdank",
    description: "I do growth engineering at Mintlify and build coding agents for fun. The video feed is here on purpose.",
    type: "website",
    images: [preview],
  },
  twitter: {
    card: "summary_large_image",
    images: [preview],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "coleywoley tok",
  },
  icons: {
    apple: "/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased bg-white`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
