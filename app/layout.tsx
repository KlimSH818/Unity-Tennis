import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Unity Tennis Academy · Mallorca",
  description: "Train. Learn. Live. Tennis and personal development in Mallorca.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
