import type React from "react"
import type { Metadata } from "next"
import { Geist, Playfair_Display } from "next/font/google"

import { Toaster } from "sonner"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-serif" })

export const metadata: Metadata = {
  title: "Go Viral: AI Creator Assistant",
  description: "AI-powered assistant for content creators to analyze and optimize their media for maximum virality.",
  icons: {
    icon: [
      { url: "/favicon-32x32.png" },
      { url: "/favicon-16x16.png", sizes: "16x16" },
    ],
    apple: "/apple-touch-icon.png",
  },
}

import SmoothScroll from "@/components/SmoothScroll"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${geist.variable} ${playfair.variable} font-sans antialiased flex flex-col min-h-screen selection:bg-primary/30`}>
        <SmoothScroll>
          <div className="flex-1 flex flex-col">
            {children}
          </div>
          <Toaster position="top-center" theme="dark" />
        </SmoothScroll>
      </body>
    </html>
  )
}
