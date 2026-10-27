import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5">
      <p className="text-sm tracking-[0.18em] text-muted-foreground uppercase">Spare Roll</p>
      <h1 className="mt-3 font-serif text-4xl">That page is not on this roll.</h1>
      <p className="mt-3 text-muted-foreground">The guest page, the camera, and the album are still here.</p>
      <Link href="/" className="mt-6 underline-offset-4 hover:underline">
        Back to the event
      </Link>
    </main>
  )
}
