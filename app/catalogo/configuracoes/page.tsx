import type { Metadata } from "next"
import { getCatalogSettings } from "@/app/actions/catalog"
import { AppShell } from "@/components/app-shell"
import { CatalogAdminFrame } from "@/components/catalog/catalog-admin-frame"
import { CatalogSettingsForm } from "@/components/catalog/catalog-settings-form"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Configurações do catálogo — Precificação 3D",
  description: "Personalize endereço, aparência e publicação do catálogo digital.",
}

export default async function CatalogoConfiguracoesPage() {
  await requireApprovedPageAccess("/catalogo/configuracoes")
  const admin = await getCatalogSettings()

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-7xl">
          <CatalogAdminFrame
            title="Catálogo digital"
            description="Produtos, categorias e aparência da vitrine pública compartilhada pelo link do catálogo."
          >
            <CatalogSettingsForm initial={admin} />
          </CatalogAdminFrame>
        </div>
      </main>
    </AppShell>
  )
}
