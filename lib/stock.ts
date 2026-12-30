export const STOCK_CATEGORIES = ["packaging", "accessory"] as const
export type StockCategory = (typeof STOCK_CATEGORIES)[number]
export const STOCK_CATEGORY_LABELS: Record<StockCategory, string> = {
  packaging: "Embalagem",
  accessory: "Acessório",
}
export const STOCK_CATEGORY_PLURALS: Record<StockCategory, string> = {
  packaging: "Embalagens",
  accessory: "Acessórios",
}

export const STOCK_STATUSES = ["active", "inactive"] as const
export type StockStatus = (typeof STOCK_STATUSES)[number]
export const STOCK_STATUS_LABELS: Record<StockStatus, string> = { active: "Ativo", inactive: "Inativo" }

export const SUPPLIER_CATEGORIES = ["filaments", "packaging", "accessory", "other"] as const
export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number]
export const SUPPLIER_CATEGORY_LABELS: Record<SupplierCategory, string> = {
  filaments: "Filamentos",
  packaging: "Embalagens",
  accessory: "Acessórios",
  other: "Outros",
}

export const OUT_REASONS = ["production", "loss", "damaged", "other"] as const
export type OutReason = (typeof OUT_REASONS)[number]
export const OUT_REASON_LABELS: Record<OutReason, string> = {
  production: "Utilização em produção",
  loss: "Perda ou desperdício",
  damaged: "Material danificado",
  other: "Outros",
}

export const STOCK_MOVEMENT_TYPES = ["initial", "in", "out", "adjustment"] as const
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number]
export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  initial: "Cadastro inicial",
  in: "Entrada",
  out: "Saída",
  adjustment: "Ajuste",
}

export type StockSituation = "normal" | "low" | "out"
export const STOCK_SITUATION_LABELS: Record<StockSituation, string> = {
  normal: "Estoque normal",
  low: "Estoque baixo",
  out: "Sem estoque",
}

export const STOCK_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]
export const STOCK_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export type StockItem = {
  id: string
  category: StockCategory
  name: string
  description: string
  supplierId: string | null
  supplierName: string | null
  purchaseDate: string
  imagePath: string | null
  quantityAcquired: number
  totalPurchase: number
  unitCost: number
  minQuantity: number
  quantityAvailable: number
  status: StockStatus
  notes: string
  createdAt: string
}

export type StockMovement = {
  id: string
  itemId: string | null
  itemName: string
  itemImagePath: string | null
  category: StockCategory | "filament"
  type: StockMovementType
  quantity: number
  previousBalance: number | null
  newBalance: number | null
  unitCost: number | null
  totalCost: number | null
  supplierId: string | null
  supplierName: string | null
  reason: string
  notes: string
  movementDate: string
  occurredAt: string
  createdByName: string
  createdByEmail: string
}

export type Supplier = {
  id: string
  name: string
  legalName: string
  taxId: string
  phone: string
  whatsapp: string
  email: string
  website: string
  categories: SupplierCategory[]
  status: StockStatus
  notes: string
  linkedItems: number
}

export type LegacyCostProposal = {
  category: StockCategory
  quantityAcquired: number
  totalPurchase: number
  unitCost: number
}

// Material ativo exposto à calculadora, com custo unitário de duas casas.
export type SelectableStockItem = {
  id: string
  name: string
  category: StockCategory
  imagePath: string | null
  unitCost: number
  quantityAvailable: number
  minQuantity: number
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function localTodayIso(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function supplierOptions(
  suppliers: Supplier[],
  currentSupplierId: string | null,
): { value: string; label: string }[] {
  const options = [{ value: "", label: "Sem fornecedor" }]
  for (const supplier of suppliers) {
    if (supplier.status !== "active" && supplier.id !== currentSupplierId) continue
    options.push({
      value: supplier.id,
      label: supplier.status === "active" ? supplier.name : `${supplier.name} (inativo)`,
    })
  }
  return options
}

function preciseUnitCost(totalPurchase: number, quantityAcquired: number): number {
  if (quantityAcquired <= 0) return 0
  return Math.round((Math.max(0, totalPurchase) / quantityAcquired) * 1_000_000) / 1_000_000
}

// Mesma regra de precisão monetária usada pela calculadora: duas casas decimais.
export function stockUnitCost(totalPurchase: number, quantityAcquired: number): number {
  return roundMoney(preciseUnitCost(totalPurchase, quantityAcquired))
}

// Custo unitário interno com precisão suficiente para o custo médio ponderado.
export function stockPreciseUnitCost(totalPurchase: number, quantityAcquired: number): number {
  return preciseUnitCost(totalPurchase, quantityAcquired)
}

// Custo unitário fornecido à calculadora: sempre com duas casas decimais.
export function calculatorUnitCost(item: Pick<StockItem, "unitCost">): number {
  return roundMoney(item.unitCost)
}

export function stockSituation(item: Pick<StockItem, "quantityAvailable" | "minQuantity">): StockSituation {
  if (item.quantityAvailable <= 0) return "out"
  if (item.quantityAvailable <= item.minQuantity) return "low"
  return "normal"
}

export function stockImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null
  return `/api/stock-images?pathname=${encodeURIComponent(imagePath)}`
}

// Extrai o identificador da imagem a partir do caminho stock/{userId}/{id}.{ext}.
export function stockImageId(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null
  const match = /^stock\/[^/]+\/([a-f0-9-]{36})\.(png|jpg|webp)$/i.exec(imagePath)
  return match ? match[1] : null
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(Number.isFinite(value) ? value : 0)
}
