import { SignOutButton } from "@/components/access/sign-out-button"
import { getAccessProfile, restrictedPathFor } from "@/lib/access"
import { auth } from "@/lib/auth"
import { ShieldAlert } from "lucide-react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

const RESTRICTED_COPY = {
  rejected: {
    title: "Acesso não liberado",
    body: "Sua solicitação de acesso à calculadora não foi aprovada. Entre em contato com o responsável para mais informações.",
  },
  blocked: {
    title: "Acesso bloqueado",
    body: "Seu acesso à calculadora está bloqueado. Entre em contato com o responsável para mais informações.",
  },
} as const

export default async function RestrictedAccessPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/login?reason=session-expired")

  const profile = await getAccessProfile(session.user.id)
  if (profile.status === "approved") redirect("/")
  if (profile.status === "pending") redirect(restrictedPathFor(profile.status))

  const copy = RESTRICTED_COPY[profile.status]

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <section
        aria-labelledby="restricted-access-title"
        className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-border bg-card p-7 text-center text-card-foreground shadow-lg sm:p-9"
      >
        <div className="flex size-16 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <ShieldAlert aria-hidden="true" className="size-8" />
        </div>
        <h1 id="restricted-access-title" className="text-2xl font-semibold text-balance">
          {copy.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{copy.body}</p>
        <div className="mt-2 w-full">
          <SignOutButton label="Voltar para o login" />
        </div>
      </section>
    </main>
  )
}
