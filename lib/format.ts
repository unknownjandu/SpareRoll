export function rollLabel(shots: number): string {
  if (shots <= 0) return "No limit on this roll"
  if (shots === 1) return "1 photo on this phone"
  return `${shots} photos on this phone`
}

export function formatReveal(revealAt: string): string {
  const time = Date.parse(revealAt)
  if (Number.isNaN(time)) return revealAt
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  }).format(time)
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "Opening now"
  const total = Math.floor(ms / 1000)
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`
}

export function formatShotTime(createdAt: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(createdAt)
}
