import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, Receipt } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { SaleForm } from "@/components/sales/sale-form"
import { requireApprovedPageAccess } from "@/lib/authz"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Nova venda — Precificação 3D",
  description: "Registre uma venda avulsa com itens, cliente, vencimento e observações.",
}

export default async function NovaVendaPage() {
  await requireApprovedPageAccess("/vendas")
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())

  return (
    <AppShell>
      <main className="min-h-svh">
        <header className="border-b border-border bg-card/50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Receipt className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-semibold leading-tight text-balance">Nova venda avulsa</h1>
                <p className="text-sm leading-tight text-muted-foreground">
                  Itens, cliente, vencimento e observações da venda
                </p>
              </div>
            </div>
            <Link href="/vendas" className={cn(buttonVariants({ variant: "outline" }), "h-10 gap-1.5 px-4")}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Voltar para vendas
            </Link>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <SaleForm today={today} />
        </div>
      </main>
    </AppShell>
  )
}
