import type { Metadata } from "next"
import { AppShell } from "@/components/app-shell"
import { SettingsTabs } from "@/components/settings/settings-tabs"
import { getCompanySettings } from "@/app/actions/company-settings"
import { listPaymentMethods } from "@/app/actions/payment-methods"
import { getPaymentTermsSettings } from "@/app/actions/payment-terms"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Configurações — Precificação 3D",
  description: "Dados da empresa, formas de pagamento e prazo de recebimento.",
}

export default async function ConfiguracoesPage() {
  await requireApprovedPageAccess("/configuracoes")
  const [company, paymentMethods, paymentTerms] = await Promise.all([
    getCompanySettings(),
    listPaymentMethods(),
    getPaymentTermsSettings(),
  ])
  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl">
          <SettingsTabs initialCompany={company} initialPaymentMethods={paymentMethods} initialPaymentTerms={paymentTerms} />
        </div>
      </main>
    </AppShell>
  )
}
