import Link from "next/link"

export function TopBar({ name, quiet }: { name: string; quiet?: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-4">
      <Link href="/" className="font-serif text-lg">
        {name}
      </Link>
      {quiet ? null : (
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/camera" className="hover:underline">
            Camera
          </Link>
          <Link href="/album" className="hover:underline">
            Album
          </Link>
        </nav>
      )}
    </header>
  )
}
