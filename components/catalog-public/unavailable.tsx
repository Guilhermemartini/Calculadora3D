import { Store } from "lucide-react"

export function CatalogUnavailable() {
  return (
    <div className="catalog-store flex min-h-svh items-center justify-center px-4 py-16">
      <main className="w-full max-w-md rounded-3xl border border-border bg-card px-6 py-10 text-center shadow-sm">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Store className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-xl font-semibold text-balance">Conteúdo não disponível</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          Este catálogo não está publicado no momento ou o item que você procura não está mais disponível.
        </p>
      </main>
    </div>
  )
}
