import { SignOutButton } from "@/components/access/sign-out-button"
import {
  ACCESS_MODULE_LABELS,
  ACCESS_MODULE_ROUTES,
  getAccessProfile,
  hasAccessModule,
  isAccessModuleKey,
  restrictedPathFor,
} from "@/lib/access"
import { auth } from "@/lib/auth"
import { loginPath } from "@/lib/redirects"
import { Lock, ShieldAlert } from "lucide-react"
import { headers } from "next/headers"
import Link from "next/link"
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

const APPROVED_ONLY_LINKS = [
  { href: "/configuracoes", label: "Configurações" },
  { href: "/catalogo/produtos", label: "Catálogo" },
  { href: "/notas", label: "Notas" },
  { href: "/vendas", label: "Vendas" },
] as const

export default async function RestrictedAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ modulo?: string | string[] }>
}) {
  const { modulo: rawModulo } = await searchParams
  const modulo = typeof rawModulo === "string" ? rawModulo : undefined
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(loginPath())

  const profile = await getAccessProfile(session.user.id)
  if (profile.status === "pending") redirect(restrictedPathFor(profile.status))
  if (profile.status === "approved") {
    if (!isAccessModuleKey(modulo)) redirect("/")
    if (await hasAccessModule(session.user.id, profile, modulo)) redirect(ACCESS_MODULE_ROUTES[modulo])
  }

  const moduleDenied = profile.status === "approved"
  const copy = profile.status === "approved"
    ? {
        title: "Acesso não liberado para este módulo",
        body: `Sua conta está aprovada, mas você não tem permissão para acessar ${
          isAccessModuleKey(modulo) ? ACCESS_MODULE_LABELS[modulo] : "este módulo"
        }. Peça a liberação ao responsável ou continue por uma das áreas abaixo.`,
      }
    : RESTRICTED_COPY[profile.status]

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <section
        aria-labelledby="restricted-access-title"
        className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-border bg-card p-7 text-center text-card-foreground shadow-lg sm:p-9"
      >
        <div
          className={
            moduleDenied
              ? "flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary"
              : "flex size-16 items-center justify-center rounded-full bg-destructive/15 text-destructive"
          }
        >
          {moduleDenied ? (
            <Lock aria-hidden="true" className="size-8" />
          ) : (
            <ShieldAlert aria-hidden="true" className="size-8" />
          )}
        </div>
        <h1 id="restricted-access-title" className="text-2xl font-semibold text-balance">
          {copy.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{copy.body}</p>
        {moduleDenied ? (
          <nav aria-label="Áreas disponíveis" className="mt-2 flex w-full flex-wrap justify-center gap-2">
            {APPROVED_ONLY_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        ) : null}
        <div className="mt-2 w-full">
          <SignOutButton label="Voltar para o login" />
        </div>
      </section>
    </main>
  )
}
