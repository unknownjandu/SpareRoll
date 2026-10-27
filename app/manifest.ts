import type { MetadataRoute } from "next"

import { loadPublicConfig } from "@/lib/runtime"

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const config = await loadPublicConfig()
  return {
    name: config.eventName,
    short_name: "Spare Roll",
    description: config.tagline,
    start_url: "/camera",
    display: "standalone",
    background_color: "#16130f",
    theme_color: "#16130f",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  }
}
