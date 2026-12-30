"use client"

import { CategoryGlyph } from "@/components/catalog/catalog-icon"
import { catalogCategoryPath, catalogPublicPath } from "@/lib/catalog"
import type { PublicCatalog, PublicCategory } from "@/lib/catalog-public"
import { ArrowLeft, MessageCircle, Search, Store } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { StoreProductCard } from "./product-card"
import { ShareButton } from "./share-button"
import { StoreContactSection, StoreFooter, StoreHeader, StorePreviewBar } from "./store-chrome"

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function Storefront({
  catalog,
  category,
  initialQuery = "",
}: {
  catalog: PublicCatalog
  category?: PublicCategory
  initialQuery?: string
}) {
  const [search, setSearch] = useState(initialQuery)

  const rootPath = catalogPublicPath(catalog.slug)
  const categoryPath = category ? catalogCategoryPath(catalog.slug, category.slug) : rootPath
  const query = normalize(search)
  const products = query
    ? catalog.products.filter((product) => normalize(`${product.name} ${product.summary} ${product.categoryName}`).includes(query))
    : catalog.products

  const showCategories = !category && catalog.showCategories && catalog.categories.length > 0
  const showFeatured = !category && catalog.showFeatured && catalog.featured.length > 0 && !query
  const heroTitle = catalog.banner.title.trim() || catalog.name
  const heroDescription = catalog.banner.description.trim() || catalog.description

  return (
    <div className="flex min-h-svh flex-col">
      {catalog.isPreview ? <StorePreviewBar /> : null}
      <StoreHeader catalog={catalog} searchAction={categoryPath} search={{ value: search, onChange: setSearch }} />

      <main className="flex-1">
        {category ? (
          <section className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
            <nav aria-label="Trilha de navegação" className="mb-5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Link href={rootPath} className="rounded transition-colors hover:text-foreground">
                Início
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="truncate font-medium text-foreground">
                {category.name}
              </span>
            </nav>
            <div className="flex flex-col gap-5 rounded-3xl border border-border bg-card px-5 py-7 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-9">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                  <CategoryGlyph icon={category.icon} className="size-3.5" />
                  Categoria
                </span>
                <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-4xl">{category.name}</h1>
                {category.description ? (
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">{category.description}</p>
                ) : null}
                <p className="mt-3 text-sm text-muted-foreground">
                  {category.productCount} {category.productCount === 1 ? "produto publicado" : "produtos publicados"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={rootPath}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Catálogo completo
                </Link>
                <ShareButton
                  url={category.url}
                  title={`${category.name} · ${catalog.name}`}
                  text={`Veja a categoria ${category.name} no catálogo ${catalog.name}`}
                  label="Compartilhar categoria"
                />
              </div>
            </div>
          </section>
        ) : (
          <section className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
            {catalog.banner.imageUrl ? (
              <div className="relative overflow-hidden rounded-3xl border border-border bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element -- banner do catálogo servido pela rota interna */}
                <img
                  src={catalog.banner.imageUrl}
                  alt={heroTitle ? `Banner de ${catalog.name}` : ""}
                  className="h-60 w-full object-cover sm:h-80 lg:h-96"
                />
                {heroTitle || heroDescription ? (
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5">
                    <div className="max-w-xl rounded-2xl border border-border bg-card/95 px-4 py-4 shadow-sm backdrop-blur sm:px-5">
                      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-3xl">{heroTitle}</h1>
                      {heroDescription ? (
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground text-pretty sm:line-clamp-3">
                          {heroDescription}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-3xl border border-border bg-card px-5 py-8 sm:px-9 sm:py-12">
                <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Store className="size-3.5" aria-hidden="true" />
                  Catálogo digital
                </span>
                <h1 className="mt-4 max-w-2xl text-3xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-4xl lg:text-5xl">
                  {heroTitle}
                </h1>
                {heroDescription ? (
                  <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty">{heroDescription}</p>
                ) : null}
                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <a
                    href="#produtos"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Ver produtos
                  </a>
                  {catalog.showContact && catalog.contact.whatsappUrl ? (
                    <a
                      href={catalog.contact.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" />
                      Falar no WhatsApp
                    </a>
                  ) : null}
                </div>
              </div>
            )}
          </section>
        )}

        {showCategories ? (
          <section id="categorias" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-balance">Categorias</h2>
              <p className="text-sm text-muted-foreground">Escolha uma categoria para ver apenas os produtos dela.</p>
            </div>
            <div className="flex snap-x gap-3 overflow-x-auto pb-2">
              {catalog.categories.map((item) => (
                <Link
                  key={item.id}
                  href={catalogCategoryPath(catalog.slug, item.slug)}
                  className="group flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card outline-none transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  <span className="block aspect-[4/3] overflow-hidden bg-muted">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- imagem da categoria servida pela rota interna
                      <img
                        src={item.imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-muted-foreground">
                        <CategoryGlyph icon={item.icon} className="size-6" />
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="truncate text-sm font-semibold">{item.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.productCount} {item.productCount === 1 ? "produto" : "produtos"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {showFeatured ? (
          <section id="destaques" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-10 sm:px-6">
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-balance">Destaques</h2>
              <p className="text-sm text-muted-foreground">Selecionados por {catalog.name}.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.featured.slice(0, 6).map((product) => (
                <StoreProductCard key={product.id} catalogSlug={catalog.slug} product={product} />
              ))}
            </div>
          </section>
        ) : null}

        <section id="produtos" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pb-12 pt-10 sm:px-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              {!category ? (
                <h2 className="text-xl font-semibold text-balance">{query ? "Resultados da busca" : "Nossos produtos"}</h2>
              ) : null}
              <p className="text-sm text-muted-foreground">
                {query
                  ? `${products.length} ${products.length === 1 ? "resultado" : "resultados"} para “${search.trim()}”`
                  : `${products.length} ${products.length === 1 ? "produto" : "produtos"} ${category ? "nesta categoria" : "no catálogo"}`}
              </p>
            </div>
            {query ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                Limpar busca
              </button>
            ) : null}
          </div>

          {products.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <StoreProductCard key={product.id} catalogSlug={catalog.slug} product={product} />
              ))}
            </div>
          ) : catalog.products.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Store className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-1 text-base font-semibold text-balance">Este catálogo ainda não tem produtos publicados</p>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
                Volte em breve para conferir as novidades ou fale com {catalog.name}.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Search className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-1 text-base font-semibold text-balance">Nenhum produto encontrado</p>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
                Tente buscar por outro nome ou veja todos os produtos disponíveis.
              </p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                Limpar busca
              </button>
            </div>
          )}
        </section>

        <StoreContactSection catalog={catalog} />
      </main>

      <StoreFooter catalog={catalog} />
    </div>
  )
}
