import type { Metadata } from "next";
import "./globals.css";

export const dynamic = "force-static";

export const metadata: Metadata = {
  metadataBase: new URL("https://ernestyy52.github.io/Haikyuu-Vaboca/"),
  title: {
    default: "HAIKYU CARD ARENA",
    template: "%s | HAIKYU CARD ARENA",
  },
  description:
    "จัดเด็ค เลือกคู่แข่ง AI หรือสร้างห้องแข่งกับผู้เล่นออนไลน์บนมือถือ",
  applicationName: "HAIKYU CARD ARENA",
  manifest: "./manifest.webmanifest",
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
        url: "./og.png",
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
    images: ["./og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
