"use client";

import { Plus_Jakarta_Sans } from "next/font/google";
import { PREFS_SCRIPT } from "@/lib/html-prefs";
import RootError from "./error";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

// Replaces the root layout when it crashes, so it brings its own document, styles and theme.
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-world="mountain"
      data-period="daylight"
      className={`${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <title>Error · Tripify</title>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <RootError {...props} />
      </body>
    </html>
  );
}
