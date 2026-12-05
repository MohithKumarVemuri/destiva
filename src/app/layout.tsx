import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, Sora } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { AppShell, AppShellSkeleton } from "@/components/shell/app-shell";
import { brandConfig } from "@/config/brand";
import "./globals.css";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${brandConfig.name} — ${brandConfig.tagline}`,
    template: `%s · ${brandConfig.name}`,
  },
  description: `${brandConfig.tagline} ${brandConfig.supportingLine}`,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: brandConfig.themeColor,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${sora.variable} ${jakarta.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <Suspense fallback={<AppShellSkeleton>{children}</AppShellSkeleton>}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
