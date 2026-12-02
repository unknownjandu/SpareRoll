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
    saveGuest({ ...guest, name: config.askName ? name.trim() : "" })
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
        config.albumOpen
          ? "Photos appear in the album as they arrive. Close the page when you are finished."
          : "Close the page when you are finished. The album stays with the hosts until they open it.",
    },
  ]

  const layout = config.welcomeLayout
  const guide = (
    <ol className="space-y-4">
      {steps.map((step) => (
        <li key={step.title}>
          <span className="font-medium">{step.title}. </span>
          <span className="text-muted-foreground">{step.body}</span>
        </li>
      ))}
    </ol>
  )

  return (
    <>
      <TopBar name="Spare Roll" />
      <main data-welcome-layout={layout} className={cn("mx-auto w-full flex-1 px-5 pb-16", {
        "grid max-w-5xl gap-12 md:grid-cols-[1.15fr_0.85fr] md:items-center": layout === "split",
        "max-w-2xl space-y-10 pt-8 text-center sm:pt-16": layout === "invitation",
        "max-w-lg space-y-6 pt-4": layout === "compact",
      })}>
        <section>
          <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">A disposable camera for the table</p>
          <h1 className={cn("mt-3 font-serif leading-tight text-balance break-words", layout === "compact" ? "text-4xl" : "text-5xl sm:text-6xl")}>{config.eventName}</h1>
          {(config.dateText || config.place) && (
            <p className="mt-4 text-lg text-muted-foreground">{[config.dateText, config.place].filter(Boolean).join(" � ")}</p>
          )}
          {config.tagline && <p className={cn("mt-4 max-w-xl text-lg leading-relaxed", layout === "invitation" && "mx-auto")}>{config.tagline}</p>}
          {guest.name && config.askName ? (
            <p className="mt-6 rounded-2xl bg-secondary px-4 py-3 text-sm">
              Welcome back{guest.name ? `, ${guest.name}` : ""}. Your roll is still on this phone.
            </p>
          ) : null}
          {config.askName ? (
            <div className={cn("mt-6 max-w-sm space-y-2", layout === "invitation" && "mx-auto")}>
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
          <div className={cn("mt-8 flex flex-col gap-3 sm:flex-row", layout === "invitation" && "justify-center")}>
            <Button type="button" onClick={openCamera} disabled={!guest.id || !config.uploadsOpen} className="h-12 rounded-full px-6 text-base">
              Open the camera
            </Button>
            <Link href="/album" className={cn(buttonVariants({ variant: "outline" }), "h-12 rounded-full px-6 text-base")}>
              The album
            </Link>
          </div>
          {!config.uploadsOpen ? (
            <p className="mt-4 text-sm text-muted-foreground">{config.storage === "unconfigured" ? "The camera is waiting for photo storage to be connected." : "The camera is currently closed."}</p>
          ) : null}
        </section>
        {layout === "compact" ? (
          <details className="border-t pt-4">
            <summary className="cursor-pointer font-medium">How the camera works</summary>
            <div className="mt-4">{guide}</div>
          </details>
        ) : (
          <section aria-label="How the camera works" className={cn("border-t py-6", layout === "split" && "md:border-t-0 md:border-l md:pl-8")}>
            {guide}
          </section>
        )}
      </main>
      <footer className="mx-auto w-full max-w-5xl px-5 pb-8 text-sm text-muted-foreground">
        <Link href="/host" className="hover:underline">
          Host desk
        </Link>
      </footer>
    </>
  )
}

