import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/auth-context";
import { RouteToaster } from "@/components/shared/route-toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Thinkly-AI",
  description:
    "Build, deploy, and manage AI-powered voice agents. Automate calls, capture leads, and integrate with your favorite tools.",
  icons: {
    icon: "/thinkly%20logo.svg",
    shortcut: "/thinkly%20logo.svg",
    apple: "/thinkly%20logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <TooltipProvider delayDuration={200}>
            {children}
          </TooltipProvider>
        </AuthProvider>
        <Toaster
          position="top-right"
          theme="light"
          richColors
          closeButton
        />
        <RouteToaster />
      </body>
    </html>
  );
}
