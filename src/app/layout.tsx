import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Canadian Retirement Drawdown Planner – Tax-aware CPP/OAS projections",
  description:
    "Interactive Canadian retirement drawdown planner that models RRSP, TFSA, and non-registered withdrawals with 2024 federal + Ontario tax brackets, CPP/OAS, and inflation-adjusted income targets.",
  keywords: [
    "Canadian retirement",
    "retirement drawdown",
    "RRSP withdrawals",
    "TFSA",
    "CPP",
    "OAS",
    "Ontario tax",
    "Canada tax",
    "retirement calculator",
    "retirement planner",
  ],
  authors: [{ name: "Canadian Retirement Drawdown Planner" }],
  openGraph: {
    title: "Canadian Retirement Drawdown Planner",
    description:
      "See if your Canadian retirement plan is sustainable with tax-aware projections for RRSP, TFSA, non-registered accounts, CPP/OAS, and inflation-adjusted spending.",
    url: "https://example.com",
    siteName: "Canadian Retirement Drawdown Planner",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Canadian Retirement Drawdown Planner",
    description:
      "Tax-aware Canadian retirement drawdown projections for RRSP, TFSA, non-registered accounts, CPP/OAS, and inflation-adjusted income.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
