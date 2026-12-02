"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { useReducedMotion } from "@/components/guest"

import { formatRemaining, formatReveal } from "@/lib/format"
import type { AlbumView, PublicPhoto, RuntimeConfig } from "@/lib/types"

export function WallScreen({ config }: { config: RuntimeConfig }) {
  const [album, setAlbum] = useState<AlbumView | null>(null)
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const reduceMotion = useReducedMotion()

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/photos", { cache: "no-store" })
      if (!response.ok) return
      setAlbum((await response.json()) as AlbumView)
    } catch {
      // The next poll retries when the connection returns.
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    const poll = window.setInterval(() => void load(), 8000)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
      window.clearInterval(clock)
    }
  }, [load])

  const visible = (album?.photos ?? []).filter((photo) => !photo.hidden)
  const showPhotos = Boolean(album && (album.open || album.host) && visible.length > 0)

  useEffect(() => {
    if (!showPhotos || visible.length < 2 || reduceMotion) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % visible.length)
    }, 6500)
    return () => window.clearInterval(timer)
  }, [showPhotos, visible.length, reduceMotion])

  const photo: PublicPhoto | undefined = visible.length > 0 ? visible[index % visible.length] : undefined
  const reveal = album?.revealAt ?? config.revealAt
  const lockedForGuest = album ? !album.open && !album.host : !config.albumOpen

  return (
    <main className="flex min-h-dvh flex-col bg-[#0e0c0a] text-[#f3ecdf]">
      <header className="flex items-center justify-between px-6 py-4 text-sm">
        <p className="font-serif text-xl">{config.eventName}</p>
        <Link href="/host" className="text-[#d9cbb8]">
          Host desk
        </Link>
      </header>
      <section className="flex flex-1 items-center justify-center px-6 pb-10">
        {lockedForGuest ? (
          <div className="max-w-2xl text-center">
            <p className="font-serif text-6xl tabular-nums sm:text-7xl">
              {reveal ? formatRemaining(Date.parse(reveal) - now) : "Soon"}
            </p>
            <p className="mt-4 text-lg text-[#d9cbb8]">
              {reveal ? `The wall opens ${formatReveal(reveal)}.` : "The wall opens with the album."}
            </p>
          </div>
        ) : null}
        {!lockedForGuest && !photo ? (
          <p className="font-serif text-4xl">No photos yet.</p>
        ) : null}
        {photo && !lockedForGuest ? (
          <button
            type="button"
            className="flex max-h-[80dvh] max-w-6xl flex-col items-center"
            onClick={() => setIndex((current) => (current + 1) % visible.length)}
          >
            <img
              src={`/api/photos/${photo.id}`}
              alt={photo.guestName ? `Photo by ${photo.guestName}` : "Guest photo"}
              className="max-h-[72dvh] w-auto max-w-full object-contain"
            />
            <span className="mt-4 text-sm text-[#d9cbb8]">
              {photo.guestName || photo.device || "Guest"}
              {album && !album.open ? " � Guests cannot see the album yet" : ""}
            </span>
          </button>
        ) : null}
      </section>
    </main>
  )
}

