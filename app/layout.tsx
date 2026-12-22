import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "SpotPulse — Demand heatmap for food trucks",
  description:
    "Find where hungry crowds will be before you drive. Demand scores, smart parking planner and shift log for mobile food vendors.",
  appleWebApp: { capable: true, title: "SpotPulse", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#07080b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("dark font-sans", geist.variable)}>
      <body className="antialiased">
        <TooltipProvider>
          <BottomNav />
          {/* phones: bottom tab bar · tablet: icon rail (88px) · desktop: sidebar (256px) */}
          <div className="min-h-dvh md:pl-[88px] lg:pl-64">{children}</div>
          <Toaster theme="dark" position="top-center" richColors closeButton />
        </TooltipProvider>
      </body>
    </html>
  );
}
