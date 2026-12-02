import type { Metadata } from "next"

import { loadPublicConfig } from "@/lib/runtime"

import "./globals.css"

export async function generateMetadata(): Promise<Metadata> {
  const config = await loadPublicConfig()
  return {
    title: `${config.eventName} � Spare Roll`,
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
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}

