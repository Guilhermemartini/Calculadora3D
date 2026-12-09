import { AccessManagement } from "@/components/access/access-management"
import { AppShell } from "@/components/app-shell"
import { listManagedUsers } from "@/lib/access"
import { requireAdminPageAccess } from "@/lib/authz"
import { ShieldCheck } from "lucide-react"

export default async function AccessPage() {
  const admin = await requireAdminPageAccess()
  const users = await listManagedUsers()

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-6xl">
          <header className="mb-8 flex items-center gap-4 border-b border-border pb-5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <ShieldCheck className="size-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Acessos</h1>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">Gerencie as solicitações de acesso à calculadora.</p>
            </div>
          </header>
          <AccessManagement users={users} currentUserId={admin.id} />
        </div>
      </main>
    </AppShell>
  )
}
