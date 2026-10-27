import type { Metadata } from "next"
import { Fraunces, Outfit } from "next/font/google"

import { loadPublicConfig } from "@/lib/runtime"

import "./globals.css"

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
})

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
})

export async function generateMetadata(): Promise<Metadata> {
  const config = await loadPublicConfig()
  return {
    title: `${config.eventName} · Spare Roll`,
    description: config.tagline,
    robots: { index: false, follow: false },
    icons: { icon: "/icon.svg" },
    appleWebApp: {
      capable: true,
      title: config.eventName,
      statusBarStyle: "black-translucent",
    },
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
