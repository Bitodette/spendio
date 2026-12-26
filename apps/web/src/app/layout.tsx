import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Manrope } from "next/font/google";
import { AppearanceWatcher } from "@/components/appearance";
import { APPEARANCE_INLINE_SCRIPT } from "@/lib/appearance";
import "./globals.css";

// Manrope, the default ("Standard") face: a rounded grotesk whose open figures and heavy
// weights set balances clearly at a glance, as the money apps this is measured against do.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

// Offered in Appearance settings for people who want more distinct letterforms.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  // next/font has no metrics for this family, so name the fallback ourselves.
  adjustFontFallback: false,
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Spendio - Personal Finance Tracker",
  description: "Track your expenses, manage budgets, and achieve your financial goals",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets class/data-* on <html> before hydration, from the
    // user's saved appearance, so React must accept those attributes as they are.
    <html
      lang="en"
      className={`${manrope.variable} ${atkinson.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INLINE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <AppearanceWatcher />
        {children}
      </body>
    </html>
  );
}
