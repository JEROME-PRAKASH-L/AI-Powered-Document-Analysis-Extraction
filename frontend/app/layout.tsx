import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const metadataBase = new URL(siteUrl);

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: "AI-Powered Document Analysis & Extraction",
    template: "%s | AI-Powered Document Analysis",
  },
  description: "Hackathon portal and live demo for AI-powered document analysis, extraction, summarization, and sentiment analysis.",
  applicationName: "AI-Powered Document Analysis & Extraction",
  keywords: ["document analysis", "OCR", "PDF", "DOCX", "image extraction", "summarization", "sentiment analysis"],
  authors: [{ name: "Track 2 Submission" }],
  creator: "Track 2 Submission",
  openGraph: {
    type: "website",
    url: "/",
    title: "AI-Powered Document Analysis & Extraction",
    description: "Hackathon portal and live demo for AI-powered document analysis, extraction, summarization, and sentiment analysis.",
    siteName: "AI-Powered Document Analysis & Extraction",
  },
  twitter: {
    card: "summary",
    title: "AI-Powered Document Analysis & Extraction",
    description: "Hackathon portal and live demo for AI-powered document analysis, extraction, summarization, and sentiment analysis.",
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
