"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "cn"

import { TopBar } from "@/components/top-bar"
import { buttonVariants } from "@/components/ui/button"
import { formatRemaining, formatReveal, formatShotTime } from "@/lib/format"
import { albumLayouts } from "@/lib/layouts"
import type { AlbumView, PublicPhoto, RuntimeConfig } from "@/lib/types"

export function AlbumScreen({ config }: { config: RuntimeConfig }) {
  const [layout, setLayout] = useState(config.albumLayout)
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

  const open = album ? album.open || album.host : config.albumOpen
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
        {!album && !error ? <p className="mt-10 text-muted-foreground">Opening the album.</p> : null}
        {album && !open ? (
          <section className="mt-10">
            <p className="font-serif text-5xl tabular-nums">{formatRemaining(remaining)}</p>
            <p className="mt-3 max-w-xl text-lg text-muted-foreground">
              {reveal ? `The photos open ${formatReveal(reveal)}.` : "The photos are still with the hosts."}{" "}
              {album.count === 0 ? "Nothing is in the album yet." : `${album.count} photos are waiting.`}
            </p>
          </section>
        ) : null}
        {album?.host && !album.open && <p className="mt-4 text-muted-foreground">Host preview. Guests see the countdown until the reveal.</p>}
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
          <section className="mt-8">
            <label className="mb-4 flex items-center gap-3 text-sm">
              Album layout
              <select className="rounded-md border bg-card px-3 py-2 capitalize" value={layout} onChange={(event) => {
                const choice = albumLayouts.find((item) => item === event.target.value)
                if (choice) setLayout(choice)
              }}>
                {albumLayouts.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
              </select>
            </label>
            <ul data-album-layout={layout} className={cn({
              "columns-2 gap-3 md:columns-3": layout === "masonry",
              "grid grid-cols-2 items-start gap-3 md:grid-cols-4": layout === "grid",
              "mx-auto grid max-w-xl grid-cols-1 gap-8": layout === "feed",
            })}>
            {photos.map((photo) => (
              <li key={photo.id} className={layout === "masonry" ? "mb-3 break-inside-avoid" : "min-w-0"}>
                <button type="button" className="block w-full text-left" onClick={() => setSelected(photo.id)}>
                  <img
                    src={`/api/photos/${photo.id}`}
                    alt={photo.guestName ? `Photo by ${photo.guestName}` : "Guest photo"}
                    loading="lazy"
                    className={cn("w-full rounded-xl", layout === "grid" && "aspect-square object-cover")}
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {photo.guestName || photo.device || "Guest"}
                    {photo.hidden ? " � Hidden" : ""}
                    {photo.sample ? " � Sample" : ""}
                  </span>
                </button>
              </li>
            ))}
            </ul>
          </section>
        ) : null}
      </main>
      {selectedPhoto && <PhotoDialog photo={selectedPhoto} onClose={() => setSelected(null)} />}
    </>
  )
}

function PhotoDialog({ photo, onClose }: { photo: PublicPhoto; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog ref={dialog} aria-label="Photo" onCancel={onClose}
      onClick={(event) => { if (event.target === dialog.current) onClose() }}
      className="fixed inset-0 m-auto max-w-[95vw] rounded-xl bg-[#14110e] p-3 text-[#f3ecdf] backdrop:bg-black/85">
      <button type="button" className="ml-auto block rounded-md px-3 py-2" onClick={onClose}>Close photo</button>
      <figure>
        <img src={`/api/photos/${photo.id}`} alt={photo.guestName ? `Photo by ${photo.guestName}` : "Guest photo"}
          className="mx-auto max-h-[72dvh] w-auto max-w-full object-contain" />
        <figcaption className="mt-3 text-center text-sm">
          {photo.guestName || photo.device || "Guest"} � {formatShotTime(photo.createdAt)}
        </figcaption>
      </figure>
    </dialog>
  )
}

