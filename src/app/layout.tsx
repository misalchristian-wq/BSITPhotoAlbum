import type { Metadata } from "next";
import { MobileMotionProvider } from "@/components/MobileMotionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "BSIT Friends — Interactive Digital Photo Album",
  description:
    "Flip through verified solo portraits and cozy handheld Polaroid groufies with your BSIT classmates, organized by friend circles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased selection:bg-amber-200/70 selection:text-stone-900">
        <MobileMotionProvider>{children}</MobileMotionProvider>
      </body>
    </html>
  );
}
