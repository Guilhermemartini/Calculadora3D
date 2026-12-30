"use client"

import { authClient } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { useState } from "react"

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function signOut() {
    if (pending) return
    setPending(true)
    setError("")
    try {
      const result = await authClient.signOut()
      if (result.error) {
        setError("Não foi possível sair. Tente novamente.")
        return
      }
      router.replace("/login")
      router.refresh()
    } catch {
      setError("Não foi possível sair. Tente novamente.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
      >
        {pending ? "Saindo..." : label}
      </button>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
