import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ruang Ujian — Belajar, Berlatih, Bertumbuh",
  description: "Ruang belajar online untuk berlatih, mengerjakan ujian, dan meninjau progresmu.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  );
}
