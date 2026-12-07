import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PrefsRestore } from "@/components/prefs-restore";
import { PREFS_SCRIPT } from "@/lib/html-prefs";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tripify",
  description: "Group trip planning and shared expenses",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-sidebar="expanded"
      className={`${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies saved theme/sidebar before first paint. Static string, no user input. */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <PrefsRestore />
        {children}
      </body>
    </html>
  );
}
