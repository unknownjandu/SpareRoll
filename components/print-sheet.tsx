"use client"

import Link from "next/link"

import { useOrigin } from "@/components/guest"
import { QrImage } from "@/components/qr-image"
import { Button } from "@/components/ui/button"
import { rollLabel } from "@/lib/format"
import type { RuntimeConfig } from "@/lib/types"

export function PrintSheet({ config }: { config: RuntimeConfig }) {
  const origin = useOrigin()

  return (
    <main className="bg-[#efe6d6] px-4 py-6">
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <Link href="/host" className="text-sm underline-offset-4 hover:underline">
          Back to the host desk
        </Link>
        <Button type="button" className="h-11 rounded-full px-5" onClick={() => window.print()}>
          Print
        </Button>
      </div>
      <article className="print-page mx-auto flex min-h-[270mm] w-full max-w-[190mm] flex-col items-center justify-between bg-[#f7f1e6] px-10 py-12 text-center text-[#1c1712] shadow-sm">
        <div>
          <p className="text-sm tracking-[0.22em] uppercase">Spare Roll</p>
          <h1 className="mt-4 font-serif text-5xl text-balance">{config.eventName}</h1>
          <p className="mt-3 text-lg">
            {config.dateText}
            {config.place ? ` · ${config.place}` : ""}
          </p>
        </div>
        <div className="w-64 rounded-3xl bg-white p-4">
          {origin ? <QrImage value={origin} alt="" className="h-auto w-full" /> : null}
        </div>
        <div>
          <p className="font-serif text-3xl">Point a phone camera here.</p>
          <p className="mt-3 text-lg">No app. {rollLabel(config.shotsPerGuest)}. Then put the phone away.</p>
          <p className="mt-6 text-sm text-[#6d6256]">The album stays with the hosts until they open it.</p>
        </div>
      </article>
      <article className="print-page mx-auto mt-8 flex min-h-[130mm] w-full max-w-[130mm] flex-col items-center justify-between bg-[#f7f1e6] px-6 py-8 text-center text-[#1c1712] shadow-sm">
        <p className="font-serif text-3xl text-balance">{config.eventName}</p>
        <div className="w-40 rounded-2xl bg-white p-3">
          {origin ? <QrImage value={origin} alt="" className="h-auto w-full" /> : null}
        </div>
        <p>Scan. Shoot. {config.shotsPerGuest > 0 ? `${config.shotsPerGuest} photos.` : "Keep shooting."}</p>
      </article>
    </main>
  )
}
