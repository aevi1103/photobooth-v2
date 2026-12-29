import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";
import "./themes.css";

export const metadata: Metadata = { title: "Photo Booth" };
export const viewport: Viewport = { userScalable: false };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} dark`}>
      <body>{children}</body>
    </html>
  );
}
