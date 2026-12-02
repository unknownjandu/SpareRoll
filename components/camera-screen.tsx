"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"

import { captureJpeg } from "@/components/capture"
import { ensureGuest, saveGuest, useGuest } from "@/components/guest"
import { enqueuePhoto, flushQueue, queueCount } from "@/components/upload-queue"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { RuntimeConfig } from "@/lib/types"

type Mode = "inpage" | "native"
type Facing = "environment" | "user"

export function CameraScreen({ config }: { config: RuntimeConfig }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const busyRef = useRef(false)
  const takenRef = useRef(0)
  const shootRef = useRef<() => void>(() => {})
  const sendRef = useRef<() => Promise<void>>(async () => {})
  const guest = useGuest()
  const [mode, setMode] = useState<Mode>(config.cameraMode)
  const [facing, setFacing] = useState<Facing>("environment")
  const [status, setStatus] = useState<"starting" | "live" | "blocked">("starting")
  const [message, setMessage] = useState("")
  const [taken, setTaken] = useState<number | null>(null)
  const [pending, setPending] = useState(0)
  const [flash, setFlash] = useState(false)
  const [uploadsOpen, setUploadsOpen] = useState(config.uploadsOpen)
  const [draftName, setDraftName] = useState<string | null>(null)
  const name = draftName ?? guest.name

  const refreshTaken = useCallback(async (guestId: string) => {
    const response = await fetch(`/api/photos?guestId=${encodeURIComponent(guestId)}`, { cache: "no-store" })
    if (!response.ok) return
    const body = (await response.json()) as { you?: { taken: number } | null; uploadsOpen?: boolean }
    if (body.you) {
      takenRef.current = body.you.taken
      setTaken(body.you.taken)
    }
    if (typeof body.uploadsOpen === "boolean") setUploadsOpen(body.uploadsOpen)
  }, [])

  const sendQueued = useCallback(async () => {
    const result = await flushQueue()
    setPending(result.pending)
    if (typeof result.taken === "number") {
      takenRef.current = result.taken + result.pending
      setTaken(takenRef.current)
    }
    if (result.closed) setUploadsOpen(false)
    if (result.error) setMessage(result.error)
    else if (result.pending === 0) setMessage("")
    if (result.pending > 0 && !result.limit) {
      window.setTimeout(() => void sendRef.current(), 4000)
    }
  }, [])

  useEffect(() => {
    sendRef.current = sendQueued
  })

  useEffect(() => {
    if (!guest.id) return
    const timer = window.setTimeout(() => {
      void refreshTaken(guest.id)
      void queueCount().then(setPending)
      void sendQueued()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [guest.id, refreshTaken, sendQueued])

  useEffect(() => {
    if (mode !== "inpage" || !uploadsOpen) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      return
    }
    let stopped = false
    const timer = window.setTimeout(() => {
      void (async function start() {
        if (!navigator.mediaDevices?.getUserMedia) {
          if (stopped) return
          setStatus("blocked")
          setMessage("This browser has no camera, or the page is not on a secure address.")
          return
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: facing } },
          })
          if (stopped) {
            stream.getTracks().forEach((track) => track.stop())
            return
          }
          streamRef.current = stream
          if (videoRef.current) {
            videoRef.current.srcObject = stream
            await videoRef.current.play().catch(() => undefined)
          }
          setStatus("live")
        } catch {
          if (!stopped) {
            setStatus("blocked")
            setMessage("The camera stayed closed. Allow camera access in the browser settings, then reload.")
          }
        }
      })()
    }, 0)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [facing, mode, uploadsOpen])

  const limitReached = config.shotsPerGuest > 0 && (taken ?? 0) >= config.shotsPerGuest
  const counter =
    config.shotsPerGuest > 0 ? `${taken ?? "-"} / ${config.shotsPerGuest}` : `${taken ?? "-"}`

  async function keep(blob: Blob, preview: string) {
    if (!uploadsOpen) return
    if (config.shotsPerGuest > 0 && takenRef.current >= config.shotsPerGuest) return
    const current = ensureGuest()
    const named = { ...current, name: config.askName ? name.trim() : "" }
    saveGuest(named)
    takenRef.current += 1
    const shot = takenRef.current
    setTaken(shot)
    await enqueuePhoto({
      id: crypto.randomUUID(),
      guestId: named.id,
      guestName: named.name,
      device: named.device,
      shot,
      preview,
      createdAt: Date.now(),
      blob,
    })
    setPending(await queueCount())
    await sendQueued()
  }

  async function shoot() {
    if (busyRef.current || !uploadsOpen) return
    if (config.shotsPerGuest > 0 && takenRef.current >= config.shotsPerGuest) return
    const video = videoRef.current
    if (!video || video.videoWidth === 0) return
    busyRef.current = true
    setFlash(true)
    window.setTimeout(() => setFlash(false), 140)
    try {
      const captured = await captureJpeg(video, video.videoWidth, video.videoHeight, config.filmLook, facing === "user")
      await keep(captured.blob, captured.preview)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The photo did not leave the camera.")
    } finally {
      busyRef.current = false
    }
  }
  useEffect(() => {
    shootRef.current = () => {
      void shoot()
    }
  })

  async function onFile(file: File | undefined) {
    if (!file || !uploadsOpen) return
    if (config.shotsPerGuest > 0 && takenRef.current >= config.shotsPerGuest) return
    try {
      const bitmap = await createImageBitmap(file)
      const captured = await captureJpeg(bitmap, bitmap.width, bitmap.height, config.filmLook, false)
      bitmap.close()
      await keep(captured.blob, captured.preview)
    } catch {
      setMessage("This browser could not read that photo. Try the camera on this page.")
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.code !== "Space" || mode !== "inpage") return
      const target = event.target
      if (event.repeat || (target instanceof Element && target.closest("input, textarea, button, select, a, [contenteditable]"))) return
      event.preventDefault()
      shootRef.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode])

  return (
    <main className="relative flex min-h-dvh flex-col bg-[#14110e] text-[#f3ecdf]">
      <header className="flex items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="text-sm text-[#d9cbb8]">
          {config.eventName}
        </Link>
        <p className="rounded-md bg-[#2a241e] px-3 py-1 font-serif text-lg tabular-nums" aria-live="polite">
          {counter}
        </p>
        <Link href="/album" className="text-sm text-[#d9cbb8]">
          Album
        </Link>
      </header>
      <div className="relative mx-auto flex w-full max-w-lg flex-1 items-center px-4">
        {mode === "inpage" ? (
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2rem] bg-black">
            <video
              ref={(node) => {
                videoRef.current = node
                if (node && streamRef.current) {
                  node.srcObject = streamRef.current
                  void node.play().catch(() => undefined)
                }
              }}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${config.filmLook ? "sepia-[.28] contrast-105 saturate-75" : ""}`}
            />
            {status !== "live" ? (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#d9cbb8]">
                {status === "starting" ? "Opening the camera." : message || "The camera is not available."}
              </div>
            ) : null}
            {flash ? <div className="absolute inset-0 bg-white/80" /> : null}
          </div>
        ) : (
          <div className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-[2rem] border border-[#3a322a] px-6 text-center">
            <p className="font-serif text-3xl">Use the phone camera</p>
            <p className="mt-3 text-sm text-[#d9cbb8]">
              Each press opens the camera app. The photo comes back here and joins the album.
            </p>
            <Button
              type="button"
              className="mt-6 h-12 rounded-full px-6"
              disabled={limitReached || !uploadsOpen}
              onClick={() => fileRef.current?.click()}
            >
              Take a photo
            </Button>
          </div>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {config.askName && guest.id ? (
          <Input
            aria-label="Your name"
            value={name}
            placeholder="Your name, if you want it on the photos"
            maxLength={40}
            onChange={(event) => setDraftName(event.target.value)}
            onBlur={() => {
              const current = ensureGuest()
              saveGuest({ ...current, name: name.trim() })
            }}
            className="h-11 border-[#3a322a] bg-[#1c1712] text-[#f3ecdf] placeholder:text-[#8a7d6e]"
          />
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className="text-sm text-[#d9cbb8] underline-offset-4 hover:underline"
            onClick={() => setMode((current) => (current === "inpage" ? "native" : "inpage"))}
          >
            {mode === "inpage" ? "Use the phone camera" : "Use the camera on this page"}
          </button>
          {mode === "inpage" ? (
            <button
              type="button"
              className="text-sm text-[#d9cbb8] underline-offset-4 hover:underline"
              onClick={() => setFacing((current) => (current === "environment" ? "user" : "environment"))}
            >
              Flip
            </button>
          ) : (
            <span />
          )}
        </div>
        {mode === "inpage" ? (
          <div className="flex items-center justify-center gap-6">
            {config.allowLibrary ? (
              <button type="button" className="text-sm text-[#d9cbb8]" onClick={() => fileRef.current?.click()}>
                Choose a photo
              </button>
            ) : (
              <span className="w-24" />
            )}
            <button
              type="button"
              aria-label="Take photo"
              disabled={status !== "live" || limitReached || !uploadsOpen}
              onClick={() => void shoot()}
              className="size-20 rounded-full border-4 border-[#f3ecdf] bg-[#c6a15b] disabled:opacity-40"
            />
            <span className="w-24 text-right text-sm text-[#d9cbb8]" aria-live="polite">
              {pending > 0 ? `${pending} to send` : ""}
            </span>
          </div>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture={mode === "native" ? "environment" : undefined}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            void onFile(file)
          }}
        />
        <p className="min-h-5 text-center text-sm text-[#d9cbb8]" aria-live="polite">
          {!uploadsOpen
            ? config.storage === "unconfigured" ? "The camera is waiting for photo storage." : "The hosts have closed the camera."
            : limitReached
              ? "That's the roll. This phone has taken its photos."
              : message}
        </p>
      </div>
    </main>
  )
}

