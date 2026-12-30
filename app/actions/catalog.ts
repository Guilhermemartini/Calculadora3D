'use server'

import { pool } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import {
  CATALOG_AVAILABILITIES,
  CATALOG_DEFAULT_COLOR,
  CATALOG_ICON_OPTIONS,
  CATALOG_RESERVED_SLUGS,
  CATALOG_STATUSES,
  CATALOG_VISIBILITIES,
  CATALOG_DAY_TYPES,
  catalogDescriptionText,
  catalogImageId,
  emptyCatalogSettings,
  sanitizeCatalogDescription,
  slugifyCatalogText,
  type CatalogAdminSettings,
  type CatalogAvailability,
  type CatalogCategory,
  type CatalogCompanyIdentity,
  type CatalogDayType,
  type CatalogProduct,
  type CatalogProductImage,
  type CatalogSettings,
  type CatalogStatus,
  type CatalogVisibility,
} from '@/lib/catalog'
import { randomUUID } from 'node:crypto'

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function trimmed(value: unknown, max: number): string {
  return text(value).trim().slice(0, max)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function requireMoney(value: unknown, message: string, allowNull = false): number | null {
  if (value === null || value === undefined || value === '') {
    if (allowNull) return null
    throw new Error(message)
  }
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000_000) throw new Error(message)
  return Math.round(parsed * 100) / 100
}

function requireInteger(value: unknown, message: string, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error(message)
  return parsed
}

function requireBoolean(value: unknown): boolean {
  return value === true
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!isRecord(input)) throw new Error('Dados inválidos.')
  return input
}

function requireOwnCatalogImage(pathname: unknown, userId: string): string | null {
  if (pathname === null || pathname === undefined || pathname === '') return null
  const value = typeof pathname === 'string' ? pathname : ''
  if (!value.startsWith(`catalog/${userId}/`) || value.includes('..') || !catalogImageId(value)) {
    throw new Error('Imagem inválida. Envie novamente a imagem.')
  }
  return value
}

function mapProduct(row: Record<string, unknown>, images: CatalogProductImage[]): CatalogProduct {
  return {
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    slug: String(row.slug),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name ?? ''),
    categoryStatus: (row.category_status as CatalogStatus) ?? 'active',
    description: String(row.description ?? ''),
    productionCost: toNumberOrNull(row.production_cost),
    salePrice: toNumberOrNull(row.sale_price),
    consultPrice: row.consult_price === true,
    availability: (row.availability as CatalogAvailability) ?? 'ready',
    stockQuantity: Number(row.stock_quantity ?? 0),
    productionDays: toNumberOrNull(row.production_days),
    productionDaysType: (row.production_days_type as CatalogDayType) ?? 'business',
    customizable: row.customizable === true,
    featured: row.featured === true,
    visibility: (row.visibility as CatalogVisibility) ?? 'private',
    status: (row.status as CatalogStatus) ?? 'active',
    images,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ''),
  }
}

function mapCategory(row: Record<string, unknown>): CatalogCategory {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    slug: String(row.slug),
    icon: row.icon ? String(row.icon) : null,
    imagePath: row.image_path ? String(row.image_path) : null,
    sortOrder: Number(row.sort_order ?? 0),
    status: (row.status as CatalogStatus) ?? 'active',
    productCount: Number(row.product_count ?? 0),
    publishedProductCount: Number(row.published_product_count ?? 0),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ''),
  }
}

async function loadCompanyIdentity(userId: string): Promise<CatalogCompanyIdentity> {
  const result = await pool.query(
    `SELECT company_name, legal_name, whatsapp, instagram, email, website, logo_data
     FROM company_settings WHERE user_id = $1 LIMIT 1`,
    [userId],
  )
  const row = result.rows[0] as Record<string, unknown> | undefined
  const companyName = text(row?.company_name).trim()
  const legalName = text(row?.legal_name).trim()
  return {
    displayName: companyName || legalName,
    companyName,
    legalName,
    whatsapp: text(row?.whatsapp),
    instagram: text(row?.instagram),
    email: text(row?.email),
    website: text(row?.website),
    logoData: row?.logo_data ? String(row.logo_data) : null,
  }
}

async function slugIsAvailable(table: 'catalog_settings' | 'catalog_categories' | 'catalog_products', slug: string, userId: string | null, excludeId?: string | null): Promise<boolean> {
  if (table === 'catalog_settings') {
    const result = await pool.query('SELECT 1 FROM catalog_settings WHERE slug = $1 AND user_id <> $2 LIMIT 1', [slug, userId ?? ''])
    return !result.rowCount
  }
  const result = await pool.query(
    `SELECT 1 FROM ${table} WHERE user_id = $1 AND slug = $2 AND id <> $3 LIMIT 1`,
    [userId, slug, excludeId ?? ''],
  )
  return !result.rowCount
}

async function uniqueCatalogSlug(base: string, excludeUserId?: string): Promise<string> {
  let candidate = base
  let counter = 2
  while (CATALOG_RESERVED_SLUGS.includes(candidate) || !(await slugIsAvailable('catalog_settings', candidate, excludeUserId ?? null))) {
    candidate = `${base}-${counter}`
    counter += 1
    if (counter > 999) {
      candidate = `${base}-${randomUUID().slice(0, 6)}`
      break
    }
  }
  return candidate
}

async function uniqueScopedSlug(table: 'catalog_categories' | 'catalog_products', base: string, userId: string, excludeId?: string | null): Promise<string> {
  const safeBase = base || 'item'
  let candidate = safeBase
  let counter = 2
  while (!(await slugIsAvailable(table, candidate, userId, excludeId))) {
    candidate = `${safeBase}-${counter}`
    counter += 1
    if (counter > 999) {
      candidate = `${safeBase}-${randomUUID().slice(0, 6)}`
      break
    }
  }
  return candidate
}

async function nextSku(userId: string): Promise<string> {
  const result = await pool.query(
    `SELECT sku FROM catalog_products WHERE user_id = $1 AND sku LIKE 'SKU-%'`,
    [userId],
  )
  let max = 0
  for (const row of result.rows) {
    const match = /^SKU-(\d+)$/.exec(String(row.sku))
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `SKU-${String(max + 1).padStart(4, '0')}`
}

async function ensureSettingsRow(userId: string): Promise<{ settings: CatalogSettings; company: CatalogCompanyIdentity }> {
  const company = await loadCompanyIdentity(userId)
  let result = await pool.query('SELECT * FROM catalog_settings WHERE user_id = $1 LIMIT 1', [userId])
  if (!result.rowCount) {
    const base = slugifyCatalogText(company.displayName) || 'meu-catalogo'
    const slug = await uniqueCatalogSlug(base)
    await pool.query(
      `INSERT INTO catalog_settings (user_id, slug, published, primary_color, created_at, updated_at)
       VALUES ($1, $2, false, $3, now(), now())
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, slug, CATALOG_DEFAULT_COLOR],
    )
    result = await pool.query('SELECT * FROM catalog_settings WHERE user_id = $1 LIMIT 1', [userId])
  }
  const row = result.rows[0] as Record<string, unknown>
  const settings: CatalogSettings = {
    slug: String(row.slug),
    published: row.published === true,
    primaryColor: row.primary_color ? String(row.primary_color) : CATALOG_DEFAULT_COLOR,
    bannerImagePath: row.banner_image_path ? String(row.banner_image_path) : null,
    bannerTitle: text(row.banner_title),
    bannerDescription: text(row.banner_description),
    showCategories: row.show_categories !== false,
    showFeatured: row.show_featured !== false,
    showContact: row.show_contact !== false,
    logoPath: row.logo_path ? String(row.logo_path) : null,
    companyDescription: text(row.company_description),
  }
  return { settings, company }
}

export async function getCatalogSettings(): Promise<CatalogAdminSettings> {
  const user = await requireApprovedUser()
  return ensureSettingsRow(user.id)
}

export async function saveCatalogSettings(input: CatalogSettings): Promise<CatalogAdminSettings> {
  const user = await requireApprovedUser()
  const data = asRecord(input)
  const { settings: current } = await ensureSettingsRow(user.id)

  const rawSlug = slugifyCatalogText(text(data.slug))
  if (!rawSlug) throw new Error('Informe um identificador para o endereço do catálogo.')
  if (CATALOG_RESERVED_SLUGS.includes(rawSlug)) {
    throw new Error('Este identificador é reservado pelo sistema. Escolha outro.')
  }
  const slug = rawSlug === current.slug ? current.slug : await uniqueCatalogSlug(rawSlug, user.id)

  const primaryColor = text(data.primaryColor).trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(primaryColor)) throw new Error('Informe uma cor principal válida no formato hexadecimal.')

  const bannerTitle = trimmed(data.bannerTitle, 90)
  const bannerDescription = trimmed(data.bannerDescription, 300)
  const companyDescription = trimmed(data.companyDescription, 600)
  const bannerImagePath = requireOwnCatalogImage(data.bannerImagePath, user.id)
  const logoPath = requireOwnCatalogImage(data.logoPath, user.id)

  await pool.query(
    `UPDATE catalog_settings
     SET slug = $2, primary_color = $3, banner_image_path = $4, banner_title = $5, banner_description = $6,
         show_categories = $7, show_featured = $8, show_contact = $9, logo_path = $10, company_description = $11,
         updated_at = now()
     WHERE user_id = $1`,
    [
      user.id,
      slug,
      primaryColor.toLowerCase(),
      bannerImagePath,
      bannerTitle,
      bannerDescription,
      requireBoolean(data.showCategories),
      requireBoolean(data.showFeatured),
      requireBoolean(data.showContact),
      logoPath,
      companyDescription,
    ],
  )
  return ensureSettingsRow(user.id)
}

export async function setCatalogPublished(published: boolean): Promise<CatalogAdminSettings> {
  const user = await requireApprovedUser()
  await ensureSettingsRow(user.id)
  await pool.query('UPDATE catalog_settings SET published = $2, updated_at = now() WHERE user_id = $1', [user.id, published === true])
  return ensureSettingsRow(user.id)
}

export async function listCatalogCategories(): Promise<CatalogCategory[]> {
  const user = await requireApprovedUser()
  const result = await pool.query(
    `SELECT c.id, c.name, c.description, c.slug, c.icon, c.image_path, c.sort_order, c.status, c.created_at,
            (SELECT COUNT(*) FROM catalog_products p WHERE p.category_id = c.id AND p.user_id = $1)::int AS product_count,
            (SELECT COUNT(*) FROM catalog_products p WHERE p.category_id = c.id AND p.user_id = $1
               AND p.status = 'active' AND p.visibility = 'public')::int AS published_product_count
     FROM catalog_categories c
     WHERE c.user_id = $1
     ORDER BY c.sort_order ASC, c.name ASC`,
    [user.id],
  )
  return result.rows.map((row) => mapCategory(row as Record<string, unknown>))
}

export async function saveCatalogCategory(input: {
  id?: string | null
  name: string
  description: string
  icon: string | null
  imagePath: string | null
  sortOrder: number
  status: CatalogStatus
}): Promise<CatalogCategory> {
  const user = await requireApprovedUser()
  const data = asRecord(input)
  const name = trimmed(data.name, 80)
  if (!name) throw new Error('Informe o nome da categoria.')
  const description = trimmed(data.description, 400)
  const sortOrder = requireInteger(data.sortOrder, 'Informe uma ordem de apresentação válida.', 0, 999_999)
  const status = text(data.status)
  if (!CATALOG_STATUSES.includes(status as CatalogStatus)) throw new Error('Status inválido.')
  const iconValue = text(data.icon)
  if (iconValue && !CATALOG_ICON_OPTIONS.some((option) => option.value === iconValue)) {
    throw new Error('Ícone inválido.')
  }
  const icon = iconValue || null
  const imagePath = requireOwnCatalogImage(data.imagePath, user.id)
  const id = trimmed(data.id, 64)

  if (id) {
    const existing = await pool.query('SELECT id FROM catalog_categories WHERE id = $1 AND user_id = $2 LIMIT 1', [id, user.id])
    if (!existing.rowCount) throw new Error('Categoria não encontrada.')
    await pool.query(
      `UPDATE catalog_categories
       SET name = $3, description = $4, icon = $5, image_path = $6, sort_order = $7, status = $8, updated_at = now()
       WHERE id = $1 AND user_id = $2`,
      [id, user.id, name, description, icon, imagePath, sortOrder, status],
    )
    const list = await listCatalogCategories()
    const saved = list.find((category) => category.id === id)
    if (!saved) throw new Error('Categoria não encontrada.')
    return saved
  }

  const slug = await uniqueScopedSlug('catalog_categories', slugifyCatalogText(name) || 'categoria', user.id)
  const newId = randomUUID()
  await pool.query(
    `INSERT INTO catalog_categories (id, user_id, name, description, slug, icon, image_path, sort_order, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), now())`,
    [newId, user.id, name, description, slug, icon, imagePath, sortOrder, status],
  )
  const list = await listCatalogCategories()
  const saved = list.find((category) => category.id === newId)
  if (!saved) throw new Error('Não foi possível salvar a categoria.')
  return saved
}

export async function setCatalogCategoryStatus(id: string, status: CatalogStatus): Promise<void> {
  const user = await requireApprovedUser()
  if (!CATALOG_STATUSES.includes(status)) throw new Error('Status inválido.')
  const result = await pool.query(
    'UPDATE catalog_categories SET status = $3, updated_at = now() WHERE id = $1 AND user_id = $2',
    [id, user.id, status],
  )
  if (!result.rowCount) throw new Error('Categoria não encontrada.')
}

export async function moveCatalogCategory(id: string, direction: 'up' | 'down'): Promise<void> {
  const user = await requireApprovedUser()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      'SELECT id FROM catalog_categories WHERE user_id = $1 ORDER BY sort_order ASC, name ASC FOR UPDATE',
      [user.id],
    )
    const ids = result.rows.map((row) => String(row.id))
    const index = ids.indexOf(id)
    const target = direction === 'up' ? index - 1 : index + 1
    if (index < 0) throw new Error('Categoria não encontrada.')
    if (target >= 0 && target < ids.length) {
      ;[ids[index], ids[target]] = [ids[target], ids[index]]
    }
    for (let position = 0; position < ids.length; position += 1) {
      await client.query('UPDATE catalog_categories SET sort_order = $3, updated_at = now() WHERE id = $1 AND user_id = $2', [
        ids[position],
        user.id,
        position + 1,
      ])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function deleteCatalogCategory(id: string): Promise<void> {
  const user = await requireApprovedUser()
  const linked = await pool.query(
    'SELECT COUNT(*)::int AS total FROM catalog_products WHERE category_id = $1 AND user_id = $2',
    [id, user.id],
  )
  if (Number(linked.rows[0]?.total ?? 0) > 0) {
    throw new Error('Esta categoria possui produtos vinculados. Transfira ou desvincule os produtos antes de excluir.')
  }
  const result = await pool.query('DELETE FROM catalog_categories WHERE id = $1 AND user_id = $2', [id, user.id])
  if (!result.rowCount) throw new Error('Categoria não encontrada.')
}

export async function listCatalogProducts(): Promise<CatalogProduct[]> {
  const user = await requireApprovedUser()
  const [products, images] = await Promise.all([
    pool.query(
      `SELECT p.*, c.name AS category_name, c.status AS category_status
       FROM catalog_products p
       JOIN catalog_categories c ON c.id = p.category_id AND c.user_id = p.user_id
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
      [user.id],
    ),
    pool.query(
      `SELECT id, product_id, pathname, position, is_primary
       FROM catalog_product_images WHERE user_id = $1 ORDER BY position ASC, created_at ASC`,
      [user.id],
    ),
  ])
  const imagesByProduct = new Map<string, CatalogProductImage[]>()
  for (const row of images.rows) {
    const list = imagesByProduct.get(String(row.product_id)) ?? []
    list.push({
      id: String(row.id),
      pathname: String(row.pathname),
      position: Number(row.position ?? 0),
      isPrimary: row.is_primary === true,
    })
    imagesByProduct.set(String(row.product_id), list)
  }
  return products.rows.map((row) => mapProduct(row as Record<string, unknown>, imagesByProduct.get(String(row.id)) ?? []))
}

export async function getCatalogProduct(id: string): Promise<CatalogProduct | null> {
  const user = await requireApprovedUser()
  const productResult = await pool.query(
    `SELECT p.*, c.name AS category_name, c.status AS category_status
     FROM catalog_products p
     JOIN catalog_categories c ON c.id = p.category_id AND c.user_id = p.user_id
     WHERE p.id = $1 AND p.user_id = $2 LIMIT 1`,
    [id, user.id],
  )
  if (!productResult.rowCount) return null
  const imageResult = await pool.query(
    `SELECT id, pathname, position, is_primary FROM catalog_product_images
     WHERE product_id = $1 AND user_id = $2 ORDER BY position ASC, created_at ASC`,
    [id, user.id],
  )
  const images: CatalogProductImage[] = imageResult.rows.map((row) => ({
    id: String(row.id),
    pathname: String(row.pathname),
    position: Number(row.position ?? 0),
    isPrimary: row.is_primary === true,
  }))
  return mapProduct(productResult.rows[0] as Record<string, unknown>, images)
}

export type SaveCatalogProductInput = {
  id?: string | null
  name: string
  categoryId: string
  description: string
  productionCost: number | null
  salePrice: number | null
  consultPrice: boolean
  availability: CatalogAvailability
  stockQuantity: number
  productionDays: number | null
  productionDaysType: CatalogDayType
  customizable: boolean
  featured: boolean
  visibility: CatalogVisibility
  status: CatalogStatus
  images: { pathname: string; isPrimary: boolean }[]
}

function sanitizeProductImages(value: unknown, userId: string): { pathname: string; isPrimary: boolean }[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const images: { pathname: string; isPrimary: boolean }[] = []
  for (const entry of value.slice(0, 12)) {
    if (!isRecord(entry)) continue
    const pathname = requireOwnCatalogImage(entry.pathname, userId)
    if (!pathname || seen.has(pathname)) continue
    seen.add(pathname)
    images.push({ pathname, isPrimary: entry.isPrimary === true })
  }
  return images
}

function validatePublicationInputs(input: {
  images: { pathname: string; isPrimary: boolean }[]
  categoryStatus: CatalogStatus
  visibility: CatalogVisibility
}) {
  if (input.visibility !== 'public') return
  const hasPrimary = input.images.some((image) => image.isPrimary) || input.images.length > 0
  if (!hasPrimary) throw new Error('Adicione uma imagem principal para publicar o produto.')
  if (input.categoryStatus !== 'active') {
    throw new Error('Produtos de categorias inativas não podem ser publicados. Ative a categoria ou mantenha o produto privado.')
  }
}

async function loadCategoryForUser(categoryId: string, userId: string): Promise<{ id: string; status: CatalogStatus }> {
  const result = await pool.query('SELECT id, status FROM catalog_categories WHERE id = $1 AND user_id = $2 LIMIT 1', [categoryId, userId])
  const row = result.rows[0] as { id: string; status: CatalogStatus } | undefined
  if (!row) throw new Error('Selecione uma categoria válida.')
  return row
}

export async function saveCatalogProduct(input: SaveCatalogProductInput): Promise<{ id: string }> {
  const user = await requireApprovedUser()
  const data = asRecord(input)

  const name = trimmed(data.name, 120)
  if (!name) throw new Error('Informe o nome do produto.')

  const categoryId = trimmed(data.categoryId, 64)
  if (!categoryId) throw new Error('Selecione uma categoria.')

  const description = sanitizeCatalogDescription(text(data.description))
  if (!catalogDescriptionText(description)) throw new Error('Informe a descrição do produto.')

  const productionCost = requireMoney(data.productionCost, 'Informe um custo de produção válido.', true)
  const consultPrice = requireBoolean(data.consultPrice)
  const salePriceInput = requireMoney(data.salePrice, 'Informe um preço de venda válido.', true)
  let salePrice: number | null = salePriceInput
  if (!consultPrice) {
    if (salePriceInput === null || salePriceInput <= 0) throw new Error('Informe um preço de venda válido ou habilite Consultar preço.')
    salePrice = salePriceInput
  }

  const availability = text(data.availability)
  if (!CATALOG_AVAILABILITIES.includes(availability as CatalogAvailability)) throw new Error('Disponibilidade inválida.')

  const productionDaysType = text(data.productionDaysType)
  if (!CATALOG_DAY_TYPES.includes(productionDaysType as CatalogDayType)) throw new Error('Tipo de prazo inválido.')

  let stockQuantity = 0
  let productionDays: number | null = null
  if (availability === 'ready') {
    stockQuantity = requireInteger(data.stockQuantity, 'Informe uma quantidade disponível inteira, igual ou maior que zero.', 0, 1_000_000_000)
  } else {
    productionDays = requireInteger(data.productionDays, 'Informe o prazo estimado de produção em dias.', 1, 3_650)
  }

  const customizable = requireBoolean(data.customizable)
  const featured = requireBoolean(data.featured)

  const visibility = text(data.visibility)
  if (!CATALOG_VISIBILITIES.includes(visibility as CatalogVisibility)) throw new Error('Visibilidade inválida.')
  const status = text(data.status)
  if (!CATALOG_STATUSES.includes(status as CatalogStatus)) throw new Error('Status inválido.')

  const images = sanitizeProductImages(data.images, user.id)
  if (images.length > 0 && !images.some((image) => image.isPrimary)) images[0].isPrimary = true

  const id = trimmed(data.id, 64)
  const category = await loadCategoryForUser(categoryId, user.id)

  const existing = id
    ? await pool.query('SELECT id, category_id FROM catalog_products WHERE id = $1 AND user_id = $2 LIMIT 1', [id, user.id])
    : { rowCount: 0, rows: [] as Record<string, unknown>[] }
  if (id && !existing.rowCount) throw new Error('Produto não encontrado.')

  // Categoria inativa só é aceita quando o produto já estava vinculado a ela.
  const previousCategoryId = existing.rows[0] ? String(existing.rows[0].category_id) : null
  if (category.status !== 'active' && previousCategoryId !== category.id) {
    throw new Error('Categorias inativas não podem ser selecionadas em novos cadastros.')
  }

  validatePublicationInputs({ images, categoryStatus: category.status, visibility: visibility as CatalogVisibility })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    let productId = id
    if (id) {
      await client.query(
        `UPDATE catalog_products
         SET category_id = $3, name = $4, description = $5, production_cost = $6, sale_price = $7, consult_price = $8,
             availability = $9, stock_quantity = $10, production_days = $11, production_days_type = $12,
             customizable = $13, featured = $14, visibility = $15, status = $16, updated_at = now()
         WHERE id = $1 AND user_id = $2`,
        [
          id, user.id, category.id, name, description, productionCost, salePrice, consultPrice,
          availability, stockQuantity, productionDays, productionDaysType,
          customizable, featured, visibility, status,
        ],
      )
      await client.query('DELETE FROM catalog_product_images WHERE product_id = $1 AND user_id = $2', [id, user.id])
    } else {
      productId = randomUUID()
      const sku = await nextSku(user.id)
      const slug = await uniqueScopedSlug('catalog_products', slugifyCatalogText(name) || 'produto', user.id)
      await client.query(
        `INSERT INTO catalog_products
           (id, user_id, category_id, name, sku, slug, description, production_cost, sale_price, consult_price,
            availability, stock_quantity, production_days, production_days_type, customizable, featured,
            visibility, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, now(), now())`,
        [
          productId, user.id, category.id, name, sku, slug, description, productionCost, salePrice, consultPrice,
          availability, stockQuantity, productionDays, productionDaysType, customizable, featured,
          visibility, status,
        ],
      )
    }
    for (let index = 0; index < images.length; index += 1) {
      await client.query(
        `INSERT INTO catalog_product_images (id, product_id, user_id, pathname, position, is_primary, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, now())`,
        [randomUUID(), productId, user.id, images[index].pathname, index, images[index].isPrimary],
      )
    }
    await client.query('COMMIT')
    return { id: productId }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function duplicateCatalogProduct(id: string): Promise<{ id: string }> {
  const user = await requireApprovedUser()
  const original = await getCatalogProduct(id)
  if (!original) throw new Error('Produto não encontrado.')

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const newId = randomUUID()
    const sku = await nextSku(user.id)
    const baseName = `${original.name} (cópia)`.slice(0, 120)
    const slug = await uniqueScopedSlug('catalog_products', slugifyCatalogText(baseName) || 'produto', user.id)
    await client.query(
      `INSERT INTO catalog_products
         (id, user_id, category_id, name, sku, slug, description, production_cost, sale_price, consult_price,
          availability, stock_quantity, production_days, production_days_type, customizable, featured,
          visibility, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, false, 'private', $16, now(), now())`,
      [
        newId, user.id, original.categoryId, baseName, sku, slug, original.description, original.productionCost,
        original.salePrice, original.consultPrice, original.availability, original.stockQuantity,
        original.productionDays, original.productionDaysType, original.customizable, original.status,
      ],
    )
    for (let index = 0; index < original.images.length; index += 1) {
      await client.query(
        `INSERT INTO catalog_product_images (id, product_id, user_id, pathname, position, is_primary, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, now())`,
        [randomUUID(), newId, user.id, original.images[index].pathname, index, original.images[index].isPrimary],
      )
    }
    await client.query('COMMIT')
    return { id: newId }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function setCatalogProductStatus(id: string, status: CatalogStatus): Promise<void> {
  const user = await requireApprovedUser()
  if (!CATALOG_STATUSES.includes(status)) throw new Error('Status inválido.')
  const result = await pool.query(
    'UPDATE catalog_products SET status = $3, updated_at = now() WHERE id = $1 AND user_id = $2',
    [id, user.id, status],
  )
  if (!result.rowCount) throw new Error('Produto não encontrado.')
}

export async function setCatalogProductVisibility(id: string, visibility: CatalogVisibility): Promise<void> {
  const user = await requireApprovedUser()
  if (!CATALOG_VISIBILITIES.includes(visibility)) throw new Error('Visibilidade inválida.')
  const product = await getCatalogProduct(id)
  if (!product) throw new Error('Produto não encontrado.')
  if (visibility === 'public') {
    validatePublicationInputs({
      images: product.images.map((image) => ({ pathname: image.pathname, isPrimary: image.isPrimary })),
      categoryStatus: product.categoryStatus,
      visibility: 'public',
    })
  }
  await pool.query('UPDATE catalog_products SET visibility = $3, updated_at = now() WHERE id = $1 AND user_id = $2', [
    id,
    user.id,
    visibility,
  ])
}

export async function setCatalogProductFeatured(id: string, featured: boolean): Promise<void> {
  const user = await requireApprovedUser()
  const result = await pool.query(
    'UPDATE catalog_products SET featured = $3, updated_at = now() WHERE id = $1 AND user_id = $2',
    [id, user.id, featured === true],
  )
  if (!result.rowCount) throw new Error('Produto não encontrado.')
}

export async function getCatalogDefaults(): Promise<CatalogSettings> {
  const user = await requireApprovedUser()
  const { settings } = await ensureSettingsRow(user.id)
  return settings ?? emptyCatalogSettings()
}
