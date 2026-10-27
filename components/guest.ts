"use client"

import { useSyncExternalStore } from "react"

export type Guest = {
  id: string
  name: string
  device: string
}

const KEY = "spare-roll-guest-v1"
const EVENT = "spare-roll-guest"
const SERVER_GUEST: Guest = { id: "", name: "", device: "" }

export function deviceLabel(): string {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return "iPhone"
  if (/iPad/.test(ua)) return "iPad"
  const android = ua.match(/;\s*([^;)]+)\s+Build\//)
  if (android?.[1] && !/Linux/i.test(android[1])) return android[1].slice(0, 40)
  if (/Android/.test(ua)) return "Android"
  if (/Mac/.test(ua)) return "Mac"
  if (/Windows/.test(ua)) return "Windows"
  return "Phone"
}

function validGuest(value: unknown): Guest | null {
  if (!value || typeof value !== "object") return null
  const guest = value as Guest
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(guest.id)) return null
  return {
    id: guest.id,
    name: String(guest.name ?? "").slice(0, 40),
    device: String(guest.device ?? "").slice(0, 40) || deviceLabel(),
  }
}

export function readGuest(): Guest | null {
  try {
    return validGuest(JSON.parse(localStorage.getItem(KEY) || "null"))
  } catch {
    return null
  }
}

let snapshot: Guest = SERVER_GUEST

function remember(guest: Guest): Guest {
  if (snapshot.id === guest.id && snapshot.name === guest.name && snapshot.device === guest.device) return snapshot
  snapshot = guest
  return snapshot
}

export function ensureGuest(): Guest {
  const existing = readGuest()
  if (existing) return remember(existing)
  const guest = remember({ id: crypto.randomUUID(), name: "", device: deviceLabel() })
  localStorage.setItem(KEY, JSON.stringify(guest))
  return guest
}

export function saveGuest(guest: Guest) {
  const next = remember({
    id: guest.id,
    name: guest.name.slice(0, 40),
    device: guest.device.slice(0, 40) || deviceLabel(),
  })
  localStorage.setItem(KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function useGuest(): Guest {
  return useSyncExternalStore(subscribe, ensureGuest, () => SERVER_GUEST)
}

export function useOrigin(): string {
  return useSyncExternalStore(
    () => () => undefined,
    () => window.location.origin,
    () => "",
  )
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia("(prefers-reduced-motion: reduce)")
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  )
}
