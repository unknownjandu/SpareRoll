"use client"

import { useState } from "react"

import { PasswordForm } from "@/components/password-form"

export function HostGate({
  unlocked,
  children,
}: {
  unlocked: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(unlocked)
  if (!open) return <PasswordForm onSuccess={() => setOpen(true)} />
  return children
}
