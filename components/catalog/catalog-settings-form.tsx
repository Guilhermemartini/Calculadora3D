"use client"

import { saveCatalogSettings, setCatalogPublished } from "@/app/actions/catalog"
import { CatalogImageField } from "@/components/catalog/catalog-image-field"
import { CatalogModal } from "@/components/catalog/catalog-modal"
import { Field, Switch } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  CATALOG_COLOR_PRESETS,
  catalogPublicPath,
  catalogWhatsAppHref,
  type CatalogAdminSettings,
  type CatalogSettings,
} from "@/lib/catalog"
import { formatPhoneForDisplay } from "@/lib/phone"
import { cn } from "@/lib/utils"
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe2,
  Palette,
  Save,
  Share2,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useMemo, useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card text-card-foreground">
      <header className="border-b border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="text-primary">{icon}</span>
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        {description ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
      </header>
      <div className="flex flex-col gap-4 px-5 py-5">{children}</div>
    </section>
  )
}

export function CatalogSettingsForm({ initial }: { initial: CatalogAdminSettings }) {
  const router = useRouter()
  const { company } = initial
  const [saved, setSaved] = useState<CatalogSettings>(initial.settings)
  const [slug, setSlug] = useState(initial.settings.slug)
  const [primaryColor, setPrimaryColor] = useState(initial.settings.primaryColor)
  const [bannerImagePath, setBannerImagePath] = useState<string | null>(initial.settings.bannerImagePath)
  const [bannerTitle, setBannerTitle] = useState(initial.settings.bannerTitle)
  const [bannerDescription, setBannerDescription] = useState(initial.settings.bannerDescription)
  const [showCategories, setShowCategories] = useState(initial.settings.showCategories)
  const [showFeatured, setShowFeatured] = useState(initial.settings.showFeatured)
  const [showContact, setShowContact] = useState(initial.settings.showContact)
  const [logoPath, setLogoPath] = useState<string | null>(initial.settings.logoPath)
  const [companyDescription, setCompanyDescription] = useState(initial.settings.companyDescription)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [copied, setCopied] = useState("")
  const [confirmPublish, setConfirmPublish] = useState<boolean | null>(null)

  const whatsappValid = useMemo(() => Boolean(catalogWhatsAppHref(company.whatsapp, "teste")), [company.whatsapp])
  const publicPath = catalogPublicPath(saved.slug)
  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}${publicPath}` : publicPath
  const previewPath = `${publicPath}?preview=1`

  function resetForm(settings: CatalogSettings) {
    setSlug(settings.slug)
    setPrimaryColor(settings.primaryColor)
    setBannerImagePath(settings.bannerImagePath)
    setBannerTitle(settings.bannerTitle)
    setBannerDescription(settings.bannerDescription)
    setShowCategories(settings.showCategories)
    setShowFeatured(settings.showFeatured)
    setShowContact(settings.showContact)
    setLogoPath(settings.logoPath)
    setCompanyDescription(settings.companyDescription)
  }

  function cancelEdits() {
    resetForm(saved)
    setError("")
    setNotice("")
  }

  async function save() {
    if (saving) return
    setError("")
    setNotice("")
    if (!slug.trim()) {
      setError("Informe um identificador para o endereço do catálogo.")
      return
    }
    setSaving(true)
    try {
      const result = await saveCatalogSettings({
        slug,
        published: saved.published,
        primaryColor,
        bannerImagePath,
        bannerTitle,
        bannerDescription,
        showCategories,
        showFeatured,
        showContact,
        logoPath,
        companyDescription,
      })
      setSaved(result.settings)
      resetForm(result.settings)
      setNotice("Configurações do catálogo salvas com sucesso.")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar as configurações.")
    } finally {
      setSaving(false)
    }
  }

  async function applyPublish(next: boolean) {
    setPublishing(true)
    setError("")
    setNotice("")
    try {
      const result = await setCatalogPublished(next)
      setSaved(result.settings)
      setConfirmPublish(null)
      setNotice(next ? "Catálogo publicado. Os links públicos já estão disponíveis." : "Catálogo despublicado. Todos os links públicos deixaram de exibir conteúdo.")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a publicação do catálogo.")
    } finally {
      setPublishing(false)
    }
  }

  async function copyCatalogLink() {
    if (!saved.published) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied("Link do catálogo copiado com sucesso!")
      window.setTimeout(() => setCopied(""), 3000)
    } catch {
      setCopied("Não foi possível copiar o link.")
    }
  }

  function shareCatalogWhatsApp() {
    if (!saved.published || !whatsappValid) return
    window.open(`https://wa.me/?text=${encodeURIComponent(`Confira o catálogo ${company.displayName || ""}: ${publicUrl}`)}`, "_blank", "noopener,noreferrer")
  }

  return (
    <div className="flex flex-col gap-6">
      {notice ? (
        <p role="status" className="rounded-xl border border-status-done/30 bg-status-done/10 px-4 py-3 text-sm text-status-done">{notice}</p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <Section icon={<Building2 className="size-4" />} title="Informações comerciais" description="Reutilizadas de Configurações da empresa para não duplicar dados compartilhados.">
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
                <dt className="text-muted-foreground">Nome comercial</dt>
                <dd className="text-right font-medium">{company.displayName || "Não informado"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
                <dt className="text-muted-foreground">WhatsApp comercial</dt>
                <dd className="text-right font-medium">{company.whatsapp ? formatPhoneForDisplay(company.whatsapp) : "Não informado"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
                <dt className="text-muted-foreground">Instagram</dt>
                <dd className="text-right font-medium">{company.instagram || "Não informado"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
                <dt className="text-muted-foreground">E-mail comercial</dt>
                <dd className="text-right font-medium">{company.email || "Não informado"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm sm:col-span-2">
                <dt className="text-muted-foreground">Logotipo da empresa</dt>
                <dd className="flex items-center gap-2 font-medium">
                  {company.logoData ? (
                    // eslint-disable-next-line @next/next/no-img-element -- logotipo em data URL cadastrado pelo usuário
                    <img src={company.logoData} alt="Logotipo da empresa" className="size-8 rounded-md object-contain" />
                  ) : (
                    "Não informado"
                  )}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <Button render={<Link href="/configuracoes" />} nativeButton={false} variant="outline" size="sm">
                <ExternalLink /> Editar em Configurações da empresa
              </Button>
              {!whatsappValid ? (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-status-today">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  Preencha um WhatsApp comercial válido em Configurações &gt; Empresa para habilitar os botões de compra, contato e compartilhamento do catálogo.
                </p>
              ) : null}
            </div>
            <Field label="Descrição da empresa" htmlFor="catalog-company-description" hint="Texto institucional exibido no catálogo público.">
              <textarea
                id="catalog-company-description"
                value={companyDescription}
                onChange={(event) => setCompanyDescription(event.target.value)}
                maxLength={600}
                rows={3}
                placeholder="Conte um pouco sobre a sua empresa e o que você produz."
                className={cn(INPUT_CLASS, "h-auto min-h-20 resize-y py-2 leading-relaxed")}
              />
            </Field>
          </Section>

          <Section icon={<Palette className="size-4" />} title="Personalização visual" description="A personalização vale apenas para o seu catálogo público e não altera o tema administrativo do sistema.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cor principal do catálogo" htmlFor="catalog-color" hint="Usada em botões, destaques e detalhes da vitrine.">
                <div className="flex items-center gap-2">
                  <input
                    id="catalog-color"
                    type="color"
                    value={primaryColor}
                    onChange={(event) => setPrimaryColor(event.target.value.toLowerCase())}
                    className="size-10 shrink-0 cursor-pointer rounded-lg border border-input bg-background p-1"
                  />
                  <input
                    aria-label="Código hexadecimal da cor principal"
                    value={primaryColor}
                    onChange={(event) => setPrimaryColor(event.target.value.replace(/[^#0-9a-fA-F]/g, "").slice(0, 7).toLowerCase())}
                    maxLength={7}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {CATALOG_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-label={`Usar cor ${preset}`}
                      aria-pressed={primaryColor === preset}
                      onClick={() => setPrimaryColor(preset)}
                      className={cn(
                        "size-7 rounded-lg border-2 transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/40",
                        primaryColor === preset ? "border-foreground" : "border-border",
                      )}
                      style={{ backgroundColor: preset }}
                    />
                  ))}
                </div>
              </Field>
              <Field label="Logotipo do catálogo" htmlFor="catalog-logo" hint="Opcional. Sem logotipo do catálogo, usamos o logotipo da empresa.">
                <CatalogImageField
                  value={logoPath}
                  onChange={setLogoPath}
                  alt="Logotipo do catálogo"
                  previewClassName="size-16 object-contain"
                  emptyLabel="Selecionar logotipo"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Imagem do banner principal" htmlFor="catalog-banner-image" hint="Sem imagem cadastrada, o catálogo usa um cabeçalho simplificado, sem conteúdo fictício.">
                  <CatalogImageField
                    value={bannerImagePath}
                    onChange={setBannerImagePath}
                    alt="Imagem do banner principal"
                    previewClassName="h-28 w-full"
                    emptyLabel="Selecionar imagem do banner"
                  />
                </Field>
              </div>
              <Field label="Título do banner" htmlFor="catalog-banner-title">
                <input
                  id="catalog-banner-title"
                  value={bannerTitle}
                  onChange={(event) => setBannerTitle(event.target.value)}
                  maxLength={90}
                  placeholder="Ex.: Impressão 3D sob medida"
                  className={INPUT_CLASS}
                />
              </Field>
              <Field label="Descrição do banner" htmlFor="catalog-banner-description">
                <textarea
                  id="catalog-banner-description"
                  value={bannerDescription}
                  onChange={(event) => setBannerDescription(event.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Ex.: Peças personalizadas, decoração e utilitários impressos em 3D."
                  className={cn(INPUT_CLASS, "h-auto min-h-16 resize-y py-2 leading-relaxed")}
                />
              </Field>
            </div>
            <div className="grid gap-3">
              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Exibição das categorias</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Mostra a navegação por categorias na vitrine.</p>
                </div>
                <Switch checked={showCategories} onChange={setShowCategories} aria-label="Exibição das categorias" />
              </div>
              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Exibição dos produtos em destaque</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Mostra a seção exclusiva de destaques quando existirem produtos destacados.</p>
                </div>
                <Switch checked={showFeatured} onChange={setShowFeatured} aria-label="Exibição dos produtos em destaque" />
              </div>
              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Informações de contato</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Exibe WhatsApp, Instagram, e-mail e site no rodapé e no cabeçalho do catálogo.</p>
                </div>
                <Switch checked={showContact} onChange={setShowContact} aria-label="Informações de contato" />
              </div>
            </div>
          </Section>

          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/95 py-3 backdrop-blur">
            <Button type="button" variant="outline" size="lg" className="h-10 px-4" onClick={cancelEdits} disabled={saving}>
              Cancelar
            </Button>
            <Button type="button" size="lg" className="h-10 px-4" onClick={() => void save()} disabled={saving}>
              <Save />
              {saving ? "Salvando..." : "Salvar configurações"}
            </Button>
          </div>
        </div>

        <aside className="flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-primary"><Globe2 className="size-4" /></span>
                <h2 className="text-base font-semibold">Publicação</h2>
              </div>
              <Switch
                checked={saved.published}
                onChange={(next) => setConfirmPublish(next)}
                aria-label="Publicar catálogo"
                disabled={publishing}
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {saved.published
                ? "Catálogo publicado: acessível sem autenticação e com links públicos disponíveis."
                : "Catálogo despublicado: os links públicos não exibem conteúdo. A pré-visualização é restrita ao proprietário autenticado."}
            </p>

            <div className="mt-4">
              <Field label="Identificador do endereço público" htmlFor="catalog-slug" hint="Identificador único por catálogo. Não use dados privados como e-mails.">
                <div className="flex items-center rounded-lg border border-input bg-background shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
                  <span className="pl-3 text-sm text-muted-foreground">/catalogo/</span>
                  <input
                    id="catalog-slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60))}
                    placeholder="nome-da-empresa"
                    className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"
                  />
                </div>
              </Field>
              <p className="mt-1 text-[11px] text-muted-foreground">Salve as configurações para aplicar um novo identificador.</p>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <Button
                render={<a href={previewPath} target="_blank" rel="noopener noreferrer" />}
                variant="outline"
                size="sm"
                className="h-9 w-full justify-center"
              >
                <Eye /> Pré-visualizar catálogo
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-9 w-full justify-center" onClick={() => void copyCatalogLink()} disabled={!saved.published}>
                <Copy /> Copiar link do catálogo
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 w-full justify-center"
                onClick={shareCatalogWhatsApp}
                disabled={!saved.published || !whatsappValid}
                title={!saved.published ? "Publique o catálogo para compartilhar." : !whatsappValid ? "Configure um WhatsApp comercial válido." : undefined}
              >
                <Share2 /> Compartilhar pelo WhatsApp
              </Button>
              {saved.published ? (
                <Button
                  render={<a href={publicPath} target="_blank" rel="noopener noreferrer" />}
                  size="sm"
                  className="h-9 w-full justify-center"
                >
                  <ExternalLink /> Abrir catálogo publicado
                </Button>
              ) : null}
              {copied ? <p role="status" className="text-center text-xs text-status-done">{copied}</p> : null}
              {!whatsappValid ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  O compartilhamento e os botões de contato exigem um WhatsApp comercial válido nas Configurações da empresa.
                </p>
              ) : null}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 text-xs leading-relaxed text-muted-foreground text-card-foreground">
            <p className="text-sm font-semibold text-foreground">Links públicos do catálogo</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              <li><span className="font-medium text-foreground">Catálogo:</span> /catalogo/{saved.slug || "identificador"}</li>
              <li><span className="font-medium text-foreground">Categoria:</span> /catalogo/{saved.slug || "identificador"}/categoria/identificador-da-categoria</li>
              <li><span className="font-medium text-foreground">Produto:</span> /catalogo/{saved.slug || "identificador"}/produto/identificador-do-produto</li>
            </ul>
            <p className="mt-3">Os links de categorias e produtos preservam o endereço mesmo quando os nomes são alterados.</p>
          </section>
        </aside>
      </div>

      {confirmPublish !== null ? (
        <CatalogModal
          title={confirmPublish ? "Publicar catálogo?" : "Despublicar catálogo?"}
          description={
            confirmPublish
              ? "O catálogo ficará acessível publicamente sem autenticação e todos os links públicos disponíveis poderão ser compartilhados."
              : "Todos os links públicos (catálogo, categorias e produtos) deixarão de exibir conteúdo. Os cadastros e configurações são preservados."
          }
          onClose={() => setConfirmPublish(null)}
        >
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmPublish(null)} disabled={publishing}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void applyPublish(confirmPublish)} disabled={publishing}>
              <Check /> {publishing ? "Aplicando..." : confirmPublish ? "Confirmar publicação" : "Confirmar despublicação"}
            </Button>
          </div>
        </CatalogModal>
      ) : null}
    </div>
  )
}
