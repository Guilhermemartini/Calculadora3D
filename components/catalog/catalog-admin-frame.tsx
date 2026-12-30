"use client"

import { cn } from "@/lib/utils"
import { FolderTree, Settings, Store, Tags } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

const TABS = [
  { href: "/catalogo/produtos", label: "Produtos", icon: Store },
  { href: "/catalogo/categorias", label: "Categorias", icon: Tags },
  { href: "/catalogo/configuracoes", label: "Configurações do catálogo", icon: Settings },
]

export function CatalogAdminFrame({
  title,
  description,
  action,
  children,
}: {
  title: string
  description: string
  action?: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname()
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <FolderTree className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground text-pretty">{description}</p>
          </div>
        </div>
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>

      <div role="tablist" aria-label="Seções do catálogo" className="flex flex-wrap gap-2">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`)
          return (
            <Link
              key={href}
              href={href}
              role="tab"
              aria-selected={active}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          )
        })}
      </div>

      {children}
    </div>
  )
}
