import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "New Gateway · Mobile Banking Payment Gateway",
  description:
    "Accept bKash, Nagad, and Rocket deposits and send mobile wallet payouts through one API.",
  icons: {
    icon: [{ url: "/brand-icon" }],
    shortcut: [{ url: "/brand-icon" }],
    apple: [{ url: "/brand-icon" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-canvas font-sans text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
