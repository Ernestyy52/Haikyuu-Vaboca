import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3001";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");

  return {
  metadataBase: new URL(`${protocol}://${host}`),
  title: {
    default: "HAIKYU CARD ARENA",
    template: "%s | HAIKYU CARD ARENA",
  },
  description:
    "จัดเด็ค เลือกคู่แข่ง AI หรือสร้างห้องแข่งกับผู้เล่นออนไลน์บนมือถือ",
  applicationName: "HAIKYU CARD ARENA",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CARD ARENA",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: "HAIKYU CARD ARENA",
    description:
      "จัดเด็ค เลือกคู่แข่ง AI หรือสร้างห้องแข่งกับผู้เล่นออนไลน์บนมือถือ",
    type: "website",
    locale: "th_TH",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "HAIKYU CARD ARENA — จัดเด็ค ท้าดวล ชนะทุกแต้ม",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "HAIKYU CARD ARENA",
    description:
      "จัดเด็ค เลือกคู่แข่ง AI หรือสร้างห้องแข่งกับผู้เล่นออนไลน์บนมือถือ",
    images: ["/og.png"],
  },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
