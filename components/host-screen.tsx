"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { useOrigin } from "@/components/guest"
import { cn } from "cn"

import { QrImage } from "@/components/qr-image"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatReveal, rollLabel } from "@/lib/format"
import type { AlbumView, RuntimeConfig } from "@/lib/types"

export function HostScreen({ config }: { config: RuntimeConfig }) {
  const [album, setAlbum] = useState<AlbumView | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [uploadsOpen, setUploadsOpen] = useState(config.uploadsOpen)
  const [busy, setBusy] = useState("")
  const origin = useOrigin()

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/photos", { cache: "no-store" })
      const body = (await response.json().catch(() => ({}))) as AlbumView & { error?: string }
      if (!response.ok) throw new Error(body.error || "The album could not be loaded.")
      setAlbum(body)
      setUploadsOpen(body.uploadsOpen)
      setError("")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The album could not be loaded.")
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    const poll = window.setInterval(() => void load(), 12000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
    }
  }, [load])

  async function act(key: string, task: () => Promise<void>) {
    setBusy(key)
    setNotice("")
    try {
      await task()
      await load()
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "That did not work.")
    } finally {
      setBusy("")
    }
  }

  async function request(url: string, init: RequestInit) {
    const response = await fetch(url, init)
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    if (!response.ok) throw new Error(body.error || "That did not work.")
  }

  const photos = album?.photos ?? []
  const samples = photos.filter((photo) => photo.sample).length

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-5 py-8 pb-16">
      <header>
        <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">Host desk</p>
        <h1 className="mt-2 font-serif text-4xl text-balance sm:text-5xl">{config.eventName}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {config.dateText}
          {config.place ? ` · ${config.place}` : ""}. Print the guest code from this live address, then put it on the tables.
        </p>
      </header>

      {!config.hostPasswordRequired ? (
        <p className="rounded-2xl border border-[#c6a15b] bg-[#f8f1df] px-4 py-3 text-sm">
          No host password is set. That is fine for a test on your own machine. Set HOST_PASSWORD in the host settings
          before anyone else can open this address.
        </p>
      ) : null}
      {config.storage === "unconfigured" ? (
        <p className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm" role="status">
          {config.storageNote}
        </p>
      ) : (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">{config.storageNote}</p>
      )}

      <section className="grid gap-8 rounded-3xl border border-border bg-card p-5 md:grid-cols-[220px_1fr] md:p-8">
        <div className="rounded-2xl bg-white p-3">
          {origin ? (
            <QrImage value={origin} alt={`QR code linking to ${origin}`} className="h-auto w-full" />
          ) : (
            <div className="aspect-square animate-pulse bg-secondary" />
          )}
        </div>
        <div>
          <h2 className="font-serif text-3xl">Guest code</h2>
          <p className="mt-2 break-all text-sm text-muted-foreground">{origin || "Finding this address…"}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              type="button"
              className="h-11 rounded-full px-5"
              onClick={() => {
                if (!origin) return
                void navigator.clipboard.writeText(origin).then(
                  () => setNotice("Address copied."),
                  () => setNotice("Copy it from the address above."),
                )
              }}
            >
              Copy address
            </Button>
            <Link href="/print" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full px-5")}>
              Print poster
            </Link>
            <Link href="/wall" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full px-5")}>
              Open the wall
            </Link>
          </div>
          {notice ? <p className="mt-3 text-sm">{notice}</p> : null}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Photos guests can see" value={album ? String(album.count) : "–"} />
        <Stat label="Cameras" value={album ? String(album.cameras) : "–"} />
        <Stat label="Roll" value={rollLabel(config.shotsPerGuest)} />
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-2xl">This deployment</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row term="Album" detail={config.albumOpen ? "Open" : `Opens ${config.revealAt ? formatReveal(config.revealAt) : "later"}`} />
            <Row term="Feed" detail={config.feedMode === "immediate" ? "Photos show as they arrive" : "Hidden until the reveal"} />
            <Row term="Names" detail={config.askName ? "Guests can add a name" : "Names are off"} />
            <Row term="Library uploads" detail={config.allowLibrary ? "Allowed" : "Camera only"} />
            <Row term="Look" detail={config.filmLook ? "Warm filter on saved photos" : "No filter"} />
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">
            Names, the reveal time, the roll size, and the Drive folder come from the environment. They are not stored in
            the repository.
          </p>
        </div>
        <ol className="space-y-3 text-sm">
          <li>1. Set the couple&apos;s names, the date, and the reveal time.</li>
          <li>2. Set a host password before you share the address.</li>
          <li>3. Connect Google Drive (`npm run drive:login`), then put the four GOOGLE keys in the host settings.</li>
          <li>4. Print the QR from the live address, not from a preview address.</li>
          <li>5. Take one test photo, then delete it before the day.</li>
        </ol>
      </section>

      <section className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-full px-5"
          disabled={busy === "camera"}
          onClick={() =>
            void act("camera", async () => {
              await request("/api/camera", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ uploadsOpen: !uploadsOpen }),
              })
            })
          }
        >
          {uploadsOpen ? "Close the camera" : "Open the camera"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-full px-5"
          disabled={busy === "sample"}
          onClick={() => void act("sample", () => request("/api/sample", { method: "POST" }))}
        >
          Add a sample roll
        </Button>
        {samples > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-full px-5"
            disabled={busy === "clear-sample"}
            onClick={() => void act("clear-sample", () => request("/api/sample", { method: "DELETE" }))}
          >
            Remove sample photos
          </Button>
        ) : null}
        <a href="/api/export" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full px-5")}>
          Download photos
        </a>
      </section>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section>
        <h2 className="font-serif text-2xl">Moderate</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Hidden photos stay in Google Drive and out of the guest album and the wall. Delete removes the file from Drive.
        </p>
        {!album ? <p className="mt-6 text-muted-foreground">Loading photos…</p> : null}
        {album && photos.length === 0 ? (
          <p className="mt-6 rounded-3xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
            No photos yet. Add a sample roll to try hiding, the wall, and the download.
          </p>
        ) : null}
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id} className="rounded-2xl border border-border bg-card p-2">
              <img
                src={`/api/photos/${photo.id}`}
                alt={photo.guestName ? `Photo by ${photo.guestName}` : "Guest photo"}
                className="aspect-[3/4] w-full rounded-xl object-cover"
              />
              <p className="mt-2 px-1 text-sm">
                {photo.guestName || photo.device || "Guest"}
                {photo.sample ? " · Sample" : ""}
                {photo.hidden ? " · Hidden" : ""}
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy === photo.id}
                  onClick={() =>
                    void act(photo.id, () =>
                      request(`/api/photos/${photo.id}/hide`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ hidden: !photo.hidden }),
                      }),
                    )
                  }
                >
                  {photo.hidden ? "Show" : "Hide"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy === `delete-${photo.id}`}
                  onClick={() => {
                    if (!window.confirm("Delete this photo from the album and from Google Drive?")) return
                    void act(`delete-${photo.id}`, () => request(`/api/photos/${photo.id}`, { method: "DELETE" }))
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-secondary px-4 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-2xl">{value}</p>
    </div>
  )
}

function Row({ term, detail }: { term: string; detail: string }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3">
      <dt className="text-muted-foreground">{term}</dt>
      <dd>{detail}</dd>
    </div>
  )
}
