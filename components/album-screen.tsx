"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { cn } from "cn"

import { TopBar } from "@/components/top-bar"
import { buttonVariants } from "@/components/ui/button"
import { formatRemaining, formatReveal, formatShotTime } from "@/lib/format"
import type { AlbumView, RuntimeConfig } from "@/lib/types"

export function AlbumScreen({ config }: { config: RuntimeConfig }) {
  const [album, setAlbum] = useState<AlbumView | null>(null)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/photos", { cache: "no-store" })
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error || "The album could not be loaded.")
      }
      setAlbum((await response.json()) as AlbumView)
      setError("")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The album could not be loaded.")
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    const poll = window.setInterval(() => void load(), 12000)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
      window.clearInterval(clock)
    }
  }, [load])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const open = album?.open ?? config.albumOpen
  const photos = album?.photos ?? []
  const selectedPhoto = photos.find((photo) => photo.id === selected) ?? null
  const reveal = album?.revealAt ?? config.revealAt
  const remaining = reveal ? Date.parse(reveal) - now : 0

  return (
    <>
      <TopBar name={config.eventName} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">The album</p>
            <h1 className="mt-2 font-serif text-4xl text-balance sm:text-5xl">{config.eventName}</h1>
          </div>
          <Link href="/camera" className={cn(buttonVariants(), "h-11 rounded-full px-5")}>
            Open the camera
          </Link>
        </div>
        {error ? (
          <p className="mt-8 text-destructive" role="alert">
            {error}{" "}
            <button type="button" className="underline" onClick={() => void load()}>
              Try again
            </button>
          </p>
        ) : null}
        {!album && !error ? <p className="mt-10 text-muted-foreground">Opening the album…</p> : null}
        {album && !open ? (
          <section className="mt-10">
            <p className="font-serif text-5xl tabular-nums">{formatRemaining(remaining)}</p>
            <p className="mt-3 max-w-xl text-lg text-muted-foreground">
              {reveal ? `The photos open ${formatReveal(reveal)}.` : "The photos are still with the hosts."}{" "}
              {album.count === 0 ? "Nothing is in the album yet." : `${album.count} photos are waiting.`}
            </p>
            {album.previews.length > 0 ? (
              <>
                <ul className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {album.previews.map((preview, index) => (
                    <li key={index} className="overflow-hidden rounded-md bg-secondary">
                      <img src={preview} alt="" className="aspect-square w-full scale-125 object-cover blur-xl" />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-muted-foreground">
                  These are tiny smudges, not the photos. The pictures stay hidden until the album opens.
                </p>
              </>
            ) : null}
          </section>
        ) : null}
        {album && open && photos.length === 0 ? (
          <section className="mt-10 rounded-3xl border border-dashed border-border px-6 py-16 text-center">
            <h2 className="font-serif text-3xl">The roll is still in someone&apos;s pocket.</h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">
              Photos show up here after a guest takes one. From the host desk you can add a sample roll and try the wall
              without a phone.
            </p>
          </section>
        ) : null}
        {album && open && photos.length > 0 ? (
          <ul className="mt-10 columns-2 gap-3 md:columns-3">
            {photos.map((photo) => (
              <li key={photo.id} className="mb-3 break-inside-avoid">
                <button type="button" className="block w-full text-left" onClick={() => setSelected(photo.id)}>
                  <img
                    src={`/api/photos/${photo.id}`}
                    alt={photo.guestName ? `Photo by ${photo.guestName}` : "Guest photo"}
                    className="w-full rounded-xl"
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {photo.guestName || photo.device || "Guest"}
                    {photo.hidden ? " · Hidden" : ""}
                    {photo.sample ? " · Sample" : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </main>
      {selectedPhoto ? (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#14110e]/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Photo"
        >
          <button type="button" className="absolute inset-0" aria-label="Close photo" onClick={() => setSelected(null)} />
          <figure className="relative z-10 max-h-full max-w-3xl">
            <img
              src={`/api/photos/${selectedPhoto.id}`}
              alt={selectedPhoto.guestName ? `Photo by ${selectedPhoto.guestName}` : "Guest photo"}
              className="max-h-[80dvh] w-auto max-w-full rounded-md"
            />
            <figcaption className="mt-3 text-center text-sm text-[#f3ecdf]">
              {selectedPhoto.guestName || selectedPhoto.device || "Guest"} · {formatShotTime(selectedPhoto.createdAt)}
            </figcaption>
          </figure>
        </div>
      ) : null}
    </>
  )
}
