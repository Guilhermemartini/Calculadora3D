"use client"

import { catalogPublicPath } from "@/lib/catalog"
import type { PublicCatalog } from "@/lib/catalog-public"
import { cn } from "@/lib/utils"
import { ArrowLeft, AtSign, Globe, Mail, MessageCircle, Search, Store } from "lucide-react"
import Link from "next/link"
import type { FormEvent } from "react"

export function StorePreviewBar() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-4 py-2 text-center text-xs font-medium text-amber-950 sm:text-sm">
      <span>Pré-visualização · este catálogo ainda não está publicado e só você pode vê-lo.</span>
      <Link href="/catalogo/configuracoes" className="underline underline-offset-2 hover:opacity-80">
        Publicar em Configurações do catálogo
      </Link>
    </div>
  )
}

export function StoreLogo({ catalog, size = "size-10" }: { catalog: PublicCatalog; size?: string }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground", size)}>
      {catalog.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logotipo vindo do catálogo
        <img src={catalog.logoUrl} alt={`Logotipo de ${catalog.name}`} className="size-full object-contain" />
      ) : (
        <Store className="size-5" aria-hidden="true" />
      )}
    </span>
  )
}

export function StoreHeader({
  catalog,
  searchAction,
  search,
}: {
  catalog: PublicCatalog
  searchAction: string
  search?: { value: string; onChange: (value: string) => void }
}) {
  const rootPath = catalogPublicPath(catalog.slug)
  const hasCategories = catalog.showCategories && catalog.categories.length > 0
  const hasFeatured = catalog.showFeatured && catalog.featured.length > 0
  const hasContact = catalog.showContact && Boolean(catalog.contact.whatsappUrl)
  const hasContactSection =
    catalog.showContact &&
    Boolean(catalog.contact.whatsappUrl || catalog.contact.instagramUrl || catalog.contact.email || catalog.contact.websiteUrl)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (search) event.preventDefault()
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
        <Link href={rootPath} className="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
          <StoreLogo catalog={catalog} />
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold leading-tight">{catalog.name}</span>
            <span className="block text-[11px] uppercase tracking-wider text-muted-foreground">Catálogo digital</span>
          </span>
        </Link>

        <nav aria-label="Navegação do catálogo" className="order-3 hidden flex-1 items-center justify-center gap-1 md:flex md:order-none">
          <Link href={rootPath} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
            Início
          </Link>
          {hasCategories ? (
            <Link href={`${rootPath}#categorias`} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
              Categorias
            </Link>
          ) : null}
          {hasFeatured ? (
            <Link href={`${rootPath}#destaques`} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
              Destaques
            </Link>
          ) : null}
          {hasContactSection ? (
            <Link href={`${rootPath}#contato`} className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
              Contato
            </Link>
          ) : null}
        </nav>

        <form role="search" action={searchAction} method="get" onSubmit={handleSubmit} className="order-4 flex w-full items-center md:order-none md:ml-auto md:w-64">
          <label htmlFor="store-search" className="sr-only">
            Buscar produtos neste catálogo
          </label>
          <div className="relative flex w-full items-center">
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              id="store-search"
              type="search"
              name="q"
              value={search ? search.value : undefined}
              onChange={search ? (event) => search.onChange(event.target.value) : undefined}
              placeholder="Buscar produtos..."
              autoComplete="off"
              className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
            />
          </div>
        </form>

        {hasContact && catalog.contact.whatsappUrl ? (
          <a
            href={catalog.contact.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 lg:inline-flex"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Falar no WhatsApp
          </a>
        ) : null}
      </div>
    </header>
  )
}

export function StoreContactSection({ catalog }: { catalog: PublicCatalog }) {
  if (!catalog.showContact) return null
  const { contact } = catalog
  const hasAny = contact.whatsappUrl || contact.instagramUrl || contact.email || contact.websiteUrl
  if (!hasAny) return null

  return (
    <section id="contato" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pb-12 sm:px-6">
      <div className="rounded-3xl border border-border bg-card px-5 py-6 sm:px-8 sm:py-8">
        <h2 className="text-xl font-semibold text-balance">Fale com {catalog.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground text-pretty">
          Tire dúvidas, peça um orçamento personalizado ou combine a entrega diretamente com quem produz.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {contact.whatsappUrl ? (
            <a
              href={contact.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp{contact.whatsappDisplay ? ` · ${contact.whatsappDisplay}` : ""}
            </a>
          ) : null}
          {contact.instagramUrl ? (
            <a
              href={contact.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <AtSign className="size-4" aria-hidden="true" />
              {contact.instagramDisplay || "Instagram"}
            </a>
          ) : null}
          {contact.email ? (
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Mail className="size-4" aria-hidden="true" />
              {contact.email}
            </a>
          ) : null}
          {contact.websiteUrl ? (
            <a
              href={contact.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Globe className="size-4" aria-hidden="true" />
              {contact.websiteDisplay || "Site"}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export function StoreFooter({ catalog }: { catalog: PublicCatalog }) {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <StoreLogo catalog={catalog} size="size-9" />
          <div>
            <p className="text-sm font-semibold">{catalog.name}</p>
            {catalog.description ? (
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-muted-foreground text-pretty">{catalog.description}</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:items-end">
          <Link href={catalogPublicPath(catalog.slug)} className="inline-flex items-center gap-1.5 font-medium text-foreground transition-opacity hover:opacity-70">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Voltar ao início do catálogo
          </Link>
          <p>Catálogo digital · {catalog.products.length} {catalog.products.length === 1 ? "produto publicado" : "produtos publicados"}</p>
        </div>
      </div>
    </footer>
  )
}
