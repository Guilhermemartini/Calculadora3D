import { SignOutButton } from "@/components/access/sign-out-button"
import { getAccessProfile, restrictedPathFor } from "@/lib/access"
import { auth } from "@/lib/auth"
import { loginPath } from "@/lib/redirects"
import { Clock } from "lucide-react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export default async function AwaitingApprovalPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(loginPath())

  const profile = await getAccessProfile(session.user.id)
  if (profile.status === "approved") redirect("/")
  if (profile.status !== "pending") redirect(restrictedPathFor(profile.status))

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <section
        aria-labelledby="awaiting-approval-title"
        className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-border bg-card p-7 text-center text-card-foreground shadow-lg sm:p-9"
      >
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Clock aria-hidden="true" className="size-8" />
        </div>
        <h1 id="awaiting-approval-title" className="text-2xl font-semibold text-balance">
          Aguardando aprovação
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Seu cadastro foi realizado com sucesso! Aguarde a aprovação do administrador para acessar a calculadora.
        </p>
        <div className="mt-2 w-full">
          <SignOutButton label="Voltar para o login" />
        </div>
      </section>
    </main>
  )
}
