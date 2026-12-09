
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "IdeaBulb.AI — Think Beyond the Prompt",
    template: "%s | IdeaBulb.AI",
  },
  description:
    "Explore questions, discover ideas, and make space for meaningful reflection with IdeaBulb.AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F8F5ED] text-[#14213D]">
        <SiteHeader />

        <main id="main-content">
          {children}
        </main>
      </body>
    </html>
  );
}
