"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"

import { saveGuest, useGuest } from "@/components/guest"
import { TopBar } from "@/components/top-bar"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { rollLabel } from "@/lib/format"
import type { RuntimeConfig } from "@/lib/types"

export function WelcomeScreen({ config }: { config: RuntimeConfig }) {
  const router = useRouter()
  const guest = useGuest()
  const [draft, setDraft] = useState<string | null>(null)
  const name = draft ?? guest.name

  function openCamera() {
    if (!guest.id) return
    saveGuest({ ...guest, name: name.trim() })
    router.push("/camera")
  }

  const steps = [
    {
      title: "Scan",
      body: "The code on the table opens this page. There is nothing to install, and no account to make.",
    },
    {
      title: "Shoot",
      body:
        config.shotsPerGuest > 0
          ? `Each phone gets ${rollLabel(config.shotsPerGuest).replace(" on this phone", "")}. The counter stops when the roll is done.`
          : "Each phone can keep shooting. This roll has no limit.",
    },
    {
      title: "Done",
      body:
        config.feedMode === "immediate"
          ? "Photos appear in the album as they arrive. Close the page when you are finished."
          : "Close the page when you are finished. The album stays with the hosts until they open it.",
    },
  ]

  return (
    <>
      <TopBar name="Spare Roll" />
      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-12 px-5 pb-16 md:grid-cols-[1.15fr_0.85fr] md:items-center">
        <section>
          <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">A disposable camera for the table</p>
          <h1 className="mt-3 font-serif text-5xl leading-tight text-balance sm:text-6xl">{config.eventName}</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            {config.dateText}
            {config.place ? ` · ${config.place}` : ""}
          </p>
          <p className="mt-4 max-w-xl text-lg leading-relaxed">{config.tagline}</p>
          {guest.name ? (
            <p className="mt-6 rounded-2xl bg-secondary px-4 py-3 text-sm">
              Welcome back{guest.name ? `, ${guest.name}` : ""}. Your roll is still on this phone.
            </p>
          ) : null}
          {config.askName ? (
            <div className="mt-6 max-w-sm space-y-2">
              <Label htmlFor="guest-name">Your name, if you want it on the photos</Label>
              <Input
                id="guest-name"
                value={name}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={40}
                placeholder="Optional"
                className="h-11"
              />
            </div>
          ) : null}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button type="button" onClick={openCamera} disabled={!guest.id || !config.uploadsOpen} className="h-12 rounded-full px-6 text-base">
              Open the camera
            </Button>
            <Link href="/album" className={cn(buttonVariants({ variant: "outline" }), "h-12 rounded-full px-6 text-base")}>
              The album
            </Link>
          </div>
          {!config.uploadsOpen ? (
            <p className="mt-4 text-sm text-muted-foreground">The hosts have closed the camera. The album is still here.</p>
          ) : null}
        </section>
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl bg-[#1c1712] px-3 py-3 text-[#f3ecdf]">
            <div className="sprocket-row" />
            <ol className="grid grid-cols-3 gap-2 px-1 py-3">
              {steps.map((step) => (
                <li key={step.title} className="min-h-28 rounded-md bg-[#2a241e] p-3">
                  <p className="font-serif text-lg">{step.title}</p>
                </li>
              ))}
            </ol>
            <div className="sprocket-row" />
          </div>
          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[auto_1fr] gap-3">
                <span className="font-serif text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                <p>
                  <span className="font-medium">{step.title}. </span>
                  <span className="text-muted-foreground">{step.body}</span>
                </p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="mx-auto w-full max-w-5xl px-5 pb-8 text-sm text-muted-foreground">
        <Link href="/host" className="hover:underline">
          Host desk
        </Link>
      </footer>
    </>
  )
}
