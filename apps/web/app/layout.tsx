import type { Metadata, Viewport } from "next";
import { Figtree, Inter } from "next/font/google";
import "./globals.css";
import "./themes.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-heading" });

export const metadata: Metadata = { title: "Photo Booth" };
export const viewport: Viewport = { userScalable: false };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${figtree.variable} dark`}>
      <body>{children}</body>
    </html>
  );
}
