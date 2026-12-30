import { AppShell } from "@/components/app-shell"
import { PricingCalculator } from "@/components/pricing-calculator"
import { Boxes } from "lucide-react"
import { getBudget } from "@/app/actions/budgets"
import { getCompanySettings } from "@/app/actions/company-settings"
import { listSelectableStockItems } from "@/app/actions/stock"
import { requireLegacyPageAccess } from "@/lib/authz"

export default async function Page({ searchParams }: { searchParams: Promise<{ budget?: string }> }) {
  const [{ budget: budgetId }, user] = await Promise.all([
    searchParams,
    requireLegacyPageAccess("calculator"),
  ])
  const [initialBudget, company, stockItems] = await Promise.all([
    budgetId ? getBudget(budgetId) : Promise.resolve(null),
    getCompanySettings(),
    listSelectableStockItems(),
  ])
  return (
    <AppShell>
      <main className="min-h-svh">
        <header className="border-b border-border bg-card/50">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-5 sm:px-6">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Boxes className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-balance">
                Calculadora de Precificação 3D
              </h1>
              <p className="text-sm text-muted-foreground leading-tight">
                Impressão FDM · cálculo em tempo real
              </p>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          <PricingCalculator userId={user.id} initialBudget={initialBudget} company={company} stockItems={stockItems} />
        </div>
      </main>
    </AppShell>
  )
}
