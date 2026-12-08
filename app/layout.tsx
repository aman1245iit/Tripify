import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PrefsRestore } from "@/components/prefs-restore";
import { ThemeClock } from "@/components/theme-clock";
import { PREFS_SCRIPT } from "@/lib/html-prefs";
import { THEME_CSS } from "@/lib/themes";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tripify",
  description: "Group trip planning and shared expenses",
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  manifest: "/site.webmanifest",
  other: { "apple-mobile-web-app-title": "Tripify" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-sidebar="expanded"
      data-world="mountain"
      data-period="daylight"
      className={`${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies saved theme/world/sidebar and the time of day before first paint. Static string, no user input. */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        {/* Theme colours from lib/themes.ts. Static string, no user input. */}
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <PrefsRestore />
        <ThemeClock />
        {children}
      </body>
    </html>
  );
}
