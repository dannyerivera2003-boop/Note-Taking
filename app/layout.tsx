import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apple-Inspired Notes",
  description: "A polished note-taking app concept with an Apple-style interface.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
