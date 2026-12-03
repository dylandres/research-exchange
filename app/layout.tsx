import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { DemoBanner } from "@/components/demo-banner";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Absolute URLs for the link preview image. Vercel sets the production domain; locally it's the live site.
  metadataBase: new URL(
    `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "research-exchange-plat.vercel.app"}`,
  ),
  title: "Research Exchange",
  description: "Connecting startups with university researchers",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-zinc-50 md:flex-row">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense>
            <DemoBanner />
          </Suspense>
          {children}
        </div>
      </body>
    </html>
  );
}
