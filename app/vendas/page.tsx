import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Receipt } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { SalesManager } from "@/components/sales/sales-manager"
import { listSales } from "@/app/actions/sales"
import { requireApprovedPageAccess } from "@/lib/authz"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Vendas e Pagamentos — Precificação 3D",
  description: "Vendas, recebimentos, descontos, estornos, vencimentos e status de entrega.",
}

export default async function VendasPage() {
  await requireApprovedPageAccess("/vendas")
  const initial = await listSales()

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
                <h1 className="text-lg font-semibold leading-tight text-balance">Vendas e Pagamentos</h1>
                <p className="text-sm leading-tight text-muted-foreground">
                  Vendas, recebimentos, descontos, estornos e vencimentos
                </p>
              </div>
            </div>
            <Link href="/vendas/nova" className={cn(buttonVariants(), "h-10 gap-1.5 px-4")}>
              <Plus className="size-4" aria-hidden="true" />
              Nova venda
            </Link>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <SalesManager initial={initial} />
        </div>
      </main>
    </AppShell>
  )
}
