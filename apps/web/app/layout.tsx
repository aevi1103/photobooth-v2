import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { readGuestSettings } from "@/features/booth/services/read-guest-settings";
import { themeClasses, themeStyle } from "@/features/theme/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: "Photo Booth" };
export const viewport: Viewport = { userScalable: false };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { theme } = await readGuestSettings();
  return (
    <html
      lang="en"
      className={[fontVariables, ...themeClasses(theme)].join(" ")}
      style={themeStyle(theme) as CSSProperties}
    >
      <body>{children}</body>
    </html>
  );
}
