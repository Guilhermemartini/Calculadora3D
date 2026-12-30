import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Receipt } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { SaleDetailView } from "@/components/sales/sale-detail"
import { getSaleDetail } from "@/app/actions/sales"
import { listPaymentMethods } from "@/app/actions/payment-methods"
import { requireApprovedPageAccess } from "@/lib/authz"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Detalhes da venda — Precificação 3D",
  description: "Itens, pagamentos, descontos, estornos, vencimento e histórico da venda.",
}

export default async function VendaDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  await requireApprovedPageAccess("/vendas")
  const { id } = await params
  const [sale, methods] = await Promise.all([getSaleDetail(id), listPaymentMethods()])
  if (!sale) notFound()

  return (
    <AppShell>
      <main className="min-h-svh">
        <header className="border-b border-border bg-card/50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Receipt className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{sale.code}</span>
                  <h1 className="truncate text-lg font-semibold leading-tight text-balance">{sale.title}</h1>
                </div>
                <p className="truncate text-sm leading-tight text-muted-foreground">
                  {sale.customerName ?? "Sem cliente informado"}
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
          <SaleDetailView initialSale={sale} methods={methods} />
        </div>
      </main>
    </AppShell>
  )
}
