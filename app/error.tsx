"use client"

import { Button } from "@/components/ui/button"

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5">
      <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">Spare Roll</p>
      <h1 className="mt-3 font-serif text-4xl">This page did not load.</h1>
      <p className="mt-3 text-muted-foreground">The rest of the camera is still there. Try the page again.</p>
      <Button type="button" onClick={reset} className="mt-6 h-11 w-fit rounded-full px-5">
        Try again
      </Button>
    </main>
  )
}
