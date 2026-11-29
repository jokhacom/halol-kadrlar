import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "HALOL KADRLAR — adolatli tanlov, shaffof baholash",
  description: "HALOL KADRLAR — adolatli tanlov, shaffof baholash va korrupsiya xavfini erta aniqlash. Davlat tashkilotlariga ishga qabul jarayonlarida korrupsiya xavfini monitoring qilish platformasi (prototip).",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#10243A" };

const themeScript = `try{if(localStorage.getItem('hk-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
