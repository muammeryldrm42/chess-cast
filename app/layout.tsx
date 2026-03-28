import type { Metadata, Viewport } from "next";
import { MiniAppProvider } from "@/components/miniapp-provider";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "ChessCast",
  description: "Play social chess on Farcaster",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MiniAppProvider>
          <main className="mx-auto min-h-screen max-w-[560px] px-4 py-5">
            {children}
          </main>
        </MiniAppProvider>
      </body>
    </html>
  );
}
