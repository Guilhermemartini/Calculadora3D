"use client"

import { CompanySettingsForm } from "@/components/company-settings-form"
import { PaymentsManager } from "@/components/settings/payment-methods-manager"
import type { PaymentTermsSettings } from "@/lib/payment-terms"
import type { PaymentMethod } from "@/lib/payment-methods"
import type { CompanyInfo } from "@/lib/quote-details"
import { cn } from "@/lib/utils"
import { Building2, Settings, Wallet } from "lucide-react"
import { useState } from "react"

type SettingsTab = "empresa" | "pagamentos"

const TABS: { id: SettingsTab; label: string; icon: typeof Building2 }[] = [
  { id: "empresa", label: "Empresa", icon: Building2 },
  { id: "pagamentos", label: "Pagamentos", icon: Wallet },
]

export function SettingsTabs({
  initialCompany,
  initialPaymentMethods,
  initialPaymentTerms,
}: {
  initialCompany: CompanyInfo
  initialPaymentMethods: PaymentMethod[]
  initialPaymentTerms: PaymentTermsSettings
}) {
  const [tab, setTab] = useState<SettingsTab>("empresa")

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Settings className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Dados da empresa, formas de pagamento e prazo de recebimento.
            </p>
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Seções de configuração" className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={active}
              aria-controls={`settings-panel-${id}`}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`settings-panel-${tab}`} aria-labelledby={`settings-tab-${tab}`}>
        {tab === "empresa" ? (
          <CompanySettingsForm initialSettings={initialCompany} />
        ) : (
          <PaymentsManager initialMethods={initialPaymentMethods} initialTerms={initialPaymentTerms} />
        )}
      </div>
    </div>
  )
}
