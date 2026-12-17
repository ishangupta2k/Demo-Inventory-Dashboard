import type { Metadata } from "next";
import { Suspense } from "react";
import Nav from "./nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Purchase Orders · Live Demo",
  description:
    "Interactive demo of a purchase-ordering system used daily by a two-store retail business. All data is made up.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="demo-banner">
          Live demo with made-up data. Edits stay in your browser and reset when you refresh.
        </div>
        <header className="topbar">
          <Suspense>
            <Nav />
          </Suspense>
        </header>
        <main>
          <Suspense>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
