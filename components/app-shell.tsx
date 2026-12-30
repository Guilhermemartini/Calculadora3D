"use client"

import { cn } from "@/lib/utils"
import { authClient } from "@/lib/auth-client"
import { loginPath } from "@/lib/redirects"
import { getCurrentAccess } from "@/app/actions/session-access"
import { Boxes, Calculator, CalendarDays, FileText, Layers, Link2, Menu, Receipt, Settings, ShieldCheck, StickyNote, Store, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"
import useSWR from "swr"

type NavItem = { href: string; label: string; icon: LucideIcon }

const NAV: NavItem[] = [
  { href: "/", label: "Calculadora", icon: Calculator },
  { href: "/estoque", label: "Estoque", icon: Layers },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/vendas", label: "Vendas", icon: Receipt },
  { href: "/atalhos", label: "Atalhos", icon: Link2 },
  { href: "/catalogo", label: "Catálogo", icon: Store },
  { href: "/orcamentos", label: "Orçamentos", icon: FileText },
  { href: "/notas", label: "Notas", icon: StickyNote },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
]

const ADMIN_NAV_ITEM: NavItem = { href: "/acessos", label: "Acessos", icon: ShieldCheck }

function NavContent({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-5 py-5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Boxes className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">Precificação 3D</p>
          <p className="truncate text-xs text-muted-foreground leading-tight">Impressão FDM</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1 p-3">
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`))
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending, error } = authClient.useSession()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState("")
  const { data: access } = useSWR("current-access", getCurrentAccess)
  const navItems = access?.isAdmin ? [...NAV, ADMIN_NAV_ITEM] : NAV

  useEffect(() => {
    if (!isPending && !error && !session) {
      router.replace(loginPath(`${window.location.pathname}${window.location.search}`))
    }
  }, [error, isPending, pathname, router, session])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  return (
    <div className="min-h-svh">
      {/* Sidebar fixa - desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-card lg:block">
        <NavContent items={navItems} pathname={pathname} />
      </aside>

      {/* Drawer - mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Fechar menu"
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-border bg-card shadow-lg">
            <NavContent items={navItems} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      {/* Conteúdo */}
      <div className="lg:pl-64">
        <div className="flex items-center justify-end gap-3 border-b border-border bg-card/60 px-4 py-2.5 sm:px-6">
          <span className="max-w-[55vw] truncate text-xs text-muted-foreground sm:text-sm">
            {session?.user.email ?? "Sessão verificada"}
          </span>
          {signOutError ? (
            <span role="alert" className="text-xs text-destructive">
              {signOutError}
            </span>
          ) : null}
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true)
              setSignOutError("")
              try {
                const result = await authClient.signOut()
                if (result.error) {
                  setSignOutError("Não foi possível sair. Tente novamente.")
                  return
                }
                router.replace("/login")
                router.refresh()
              } catch {
                setSignOutError("Não foi possível sair. Tente novamente.")
              } finally {
                setSigningOut(false)
              }
            }}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60 sm:text-sm"
          >
            {signingOut ? "Saindo..." : "Sair"}
          </button>
        </div>
        {/* Barra superior - mobile */}
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setMobileOpen(true)}
            className="flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Boxes className="size-4" />
            </div>
            <span className="text-sm font-semibold">Precificação 3D</span>
          </div>
        </div>

        {children}
      </div>
    </div>
  )
}
