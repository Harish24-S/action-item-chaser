import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TITLE = "FollowThru — Meetings end. Follow-ups don't.";
const DESCRIPTION =
  "FollowThru turns meeting notes into action items and calls each owner with an AI voice agent to check progress, blockers and new ETAs.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "FollowThru",
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: "FollowThru", type: "website" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-slate-50 text-base text-slate-900">{children}</body>
    </html>
  );
}
