import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./section-pages.css";
import "./project-workspace.css";
import "./backup-center.css";
import "./calendar-center.css";
import "./data-import-center.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nexus-os-marco.marco-business26.chatgpt.site"),
  title: "NEXUS OS — Dein persönliches System",
  description:
    "Projekte, Aufgaben, Wissen und Counter in einem ruhigen persönlichen Dashboard.",
  applicationName: "NEXUS OS",
  manifest: "/manifest.webmanifest",
  formatDetection: {
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    title: "NEXUS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "NEXUS OS",
    description: "Dein persönliches System für Fokus, Wissen und Fortschritt.",
    type: "website",
    images: [
      {
        url: "https://nexus-os-marco.marco-business26.chatgpt.site/og.png",
        width: 1200,
        height: 630,
        alt: "NEXUS OS Dashboard mit Pfand-Counter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NEXUS OS",
    description: "Dein System. Dein Fokus.",
    images: ["https://nexus-os-marco.marco-business26.chatgpt.site/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
  themeColor: "#09090d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
