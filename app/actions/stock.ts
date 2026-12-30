'use server'

import { db, pool } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import {
  OUT_REASONS,
  STOCK_CATEGORIES,
  stockImageId,
  stockPreciseUnitCost,
  stockUnitCost,
  type LegacyCostProposal,
  type OutReason,
  type StockCategory,
  type StockItem,
  type StockMovement,
  type StockStatus,
} from '@/lib/stock'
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

function requireDateOnly(value: unknown, message: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(message)
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(message)
  }
  return value
}

function requireQuantity(value: unknown, message: string, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(message)
  if (allowZero ? value < 0 : value <= 0) throw new Error(message)
  if (value > 1_000_000_000) throw new Error(message)
  return value
}

function requireMoney(value: unknown, message: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1_000_000_000) throw new Error(message)
  return Math.round(value * 100) / 100
}

function todayIso(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function isoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  return String(value ?? '')
}

function mapItem(row: Record<string, unknown>): StockItem {
  return {
    id: String(row.id),
    category: row.category === 'accessory' ? 'accessory' : 'packaging',
    name: text(row.name),
    description: text(row.description),
    supplierId: row.supplier_id ? String(row.supplier_id) : null,
    supplierName: row.supplier_name ? String(row.supplier_name) : null,
    purchaseDate: text(row.purchase_date),
    imagePath: row.image_path ? String(row.image_path) : null,
    quantityAcquired: Number(row.quantity_acquired),
    totalPurchase: Number(row.total_purchase),
    unitCost: Number(row.unit_cost),
    minQuantity: Number(row.min_quantity),
    quantityAvailable: Number(row.quantity_available),
    status: row.status === 'inactive' ? 'inactive' : 'active',
    notes: text(row.notes),
    createdAt: isoString(row.created_at),
  }
}

function mapMovement(row: Record<string, unknown>): StockMovement {
  const type = ['initial', 'in', 'out', 'adjustment'].includes(String(row.type))
    ? (row.type as StockMovement['type'])
    : 'adjustment'
  return {
    id: String(row.id),
    itemId: row.item_id ? String(row.item_id) : null,
    itemName: text(row.item_name),
    itemImagePath: row.item_image_path ? String(row.item_image_path) : null,
    category: row.category === 'accessory' ? 'accessory' : 'packaging',
    type,
    quantity: Number(row.quantity),
    previousBalance: row.previous_balance === null || row.previous_balance === undefined ? null : Number(row.previous_balance),
    newBalance: row.new_balance === null || row.new_balance === undefined ? null : Number(row.new_balance),
    unitCost: row.unit_cost === null || row.unit_cost === undefined ? null : Number(row.unit_cost),
    totalCost: row.total_cost === null || row.total_cost === undefined ? null : Number(row.total_cost),
    supplierId: row.supplier_id ? String(row.supplier_id) : null,
    supplierName: row.supplier_name ? String(row.supplier_name) : null,
    reason: text(row.reason),
    notes: text(row.notes),
    movementDate: text(row.movement_date),
    occurredAt: isoString(row.occurred_at),
    createdByName: text(row.created_by_name),
    createdByEmail: text(row.created_by_email),
  }
}

async function removeOwnedBlob(pathname: string | null, userId: string) {
  const imageId = stockImageId(pathname)
  if (!imageId || !pathname || !pathname.startsWith(`stock/${userId}/`)) return
  try {
    await pool.query('DELETE FROM stock_images WHERE id = $1 AND user_id = $2', [imageId, userId])
  } catch {
    // A remoção da imagem antiga é apenas uma limpeza; o registro já foi atualizado.
  }
}

function validImagePath(value: unknown, userId: string): string | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'string') throw new Error('Imagem inválida.')
  const escapedUser = userId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`^stock/${escapedUser}/[a-f0-9-]+\\.(png|jpg|webp)$`, 'i')
  if (!pattern.test(value)) throw new Error('Imagem inválida.')
  return value
}

async function assertSupplierOwned(client: { query: typeof pool.query }, supplierId: string | null, userId: string) {
  if (!supplierId) return null
  const result = await client.query('SELECT id FROM suppliers WHERE id = $1 AND user_id = $2', [supplierId, userId])
  if (!result.rowCount) throw new Error('Fornecedor não encontrado.')
  return supplierId
}

const ITEM_SELECT = `
  SELECT i.id, i.category, i.name, i.description, i.supplier_id, s.name AS supplier_name,
         to_char(i.purchase_date, 'YYYY-MM-DD') AS purchase_date, i.image_path,
         i.quantity_acquired, i.total_purchase, i.unit_cost, i.min_quantity, i.quantity_available,
         i.status, i.notes, i.created_at
  FROM stock_items i
  LEFT JOIN suppliers s ON s.id = i.supplier_id
  WHERE i.user_id = $1
  ORDER BY i.created_at ASC
`

export async function listStockItems(): Promise<StockItem[]> {
  const user = await requireApprovedUser()
  const result = await pool.query(ITEM_SELECT, [user.id])
  return result.rows.map((row) => mapItem(row as Record<string, unknown>))
}

export async function listStockMovements(): Promise<StockMovement[]> {
  const user = await requireApprovedUser()
  const [movements, filamentUsage] = await Promise.all([
    pool.query(
      `SELECT m.id, m.item_id, i.name AS item_name, i.image_path AS item_image_path, i.category, m.type,
              m.quantity, m.previous_balance, m.new_balance, m.unit_cost, m.total_cost, m.supplier_id,
              s.name AS supplier_name, m.reason, m.notes, to_char(m.movement_date, 'YYYY-MM-DD') AS movement_date,
              m.occurred_at, m.created_by_name, m.created_by_email
       FROM stock_movements m
       JOIN stock_items i ON i.id = m.item_id
       LEFT JOIN suppliers s ON s.id = m.supplier_id
       WHERE m.user_id = $1
       ORDER BY m.occurred_at DESC, m.created_at DESC
       LIMIT 500`,
      [user.id],
    ),
    pool.query(
      `SELECT fu.id, fu.amount, fu.used_at, f.material, f.color
       FROM filament_usage fu
       JOIN filaments f ON f.id = fu.filament_id
       WHERE fu.user_id = $1
       ORDER BY fu.used_at DESC
       LIMIT 300`,
      [user.id],
    ),
  ])
  const stockMovements = movements.rows.map((row) => mapMovement(row as Record<string, unknown>))
  const usageMovements: StockMovement[] = filamentUsage.rows.map((row) => {
    const record = row as Record<string, unknown>
    const occurredAt = isoString(record.used_at)
    return {
      id: `filament:${String(record.id)}`,
      itemId: null,
      itemName: `${text(record.material)} ${text(record.color)}`.trim() || 'Filamento',
      itemImagePath: null,
      category: 'filament',
      type: 'out',
      quantity: Number(record.amount),
      previousBalance: null,
      newBalance: null,
      unitCost: null,
      totalCost: null,
      supplierId: null,
      supplierName: null,
      reason: 'Consumo registrado no estoque de filamentos',
      notes: '',
      movementDate: occurredAt.slice(0, 10),
      occurredAt,
      createdByName: '',
      createdByEmail: '',
    }
  })
  return [...stockMovements, ...usageMovements].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}

const ITEM_BY_ID = `
  SELECT i.id, i.category, i.name, i.description, i.supplier_id, s.name AS supplier_name,
         to_char(i.purchase_date, 'YYYY-MM-DD') AS purchase_date, i.image_path,
         i.quantity_acquired, i.total_purchase, i.unit_cost, i.min_quantity, i.quantity_available,
         i.status, i.notes, i.created_at
  FROM stock_items i
  LEFT JOIN suppliers s ON s.id = i.supplier_id
  WHERE i.user_id = $1 AND i.id = $2
`

async function fetchItem(userId: string, itemId: string): Promise<StockItem> {
  const result = await pool.query(ITEM_BY_ID, [userId, itemId])
  if (!result.rows.length) throw new Error('Item de estoque não encontrado.')
  return mapItem(result.rows[0] as Record<string, unknown>)
}

// Materiais ativos do usuário para seleção na calculadora, com o custo unitário de duas casas.
export async function listSelectableStockItems() {
  const user = await requireApprovedUser()
  const result = await pool.query(
    `SELECT id, name, category, image_path, unit_cost, quantity_available, min_quantity
     FROM stock_items
     WHERE user_id = $1 AND status = 'active'
     ORDER BY category, name`,
    [user.id],
  )
  return result.rows.map((raw) => {
    const row = raw as Record<string, unknown>
    return {
      id: String(row.id),
      name: text(row.name),
      category: row.category === 'accessory' ? ('accessory' as const) : ('packaging' as const),
      imagePath: row.image_path ? String(row.image_path) : null,
      unitCost: Math.round(Number(row.unit_cost) * 100) / 100,
      quantityAvailable: Number(row.quantity_available),
      minQuantity: Number(row.min_quantity),
    }
  })
}

export async function saveStockItem(input: unknown): Promise<StockItem> {
  const user = await requireApprovedUser()
  if (!isRecord(input)) throw new Error('Revise os dados do item de estoque.')

  const id = typeof input.id === 'string' && input.id ? input.id : null
  const category = input.category
  if (!STOCK_CATEGORIES.includes(category as StockCategory)) throw new Error('Selecione o tipo do item.')
  const name = trimmed(input.name, 120)
  if (!name) throw new Error('Informe o nome do item.')
  const description = trimmed(input.description, 600)
  const notes = trimmed(input.notes, 600)
  const supplierId = typeof input.supplierId === 'string' && input.supplierId ? input.supplierId : null
  const imagePath = validImagePath(input.imagePath, user.id)
  const minQuantity = requireQuantity(input.minQuantity, 'Informe uma quantidade mínima válida.', true)
  const status: StockStatus = input.status === 'inactive' ? 'inactive' : 'active'

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await assertSupplierOwned(client, supplierId, user.id)
    let savedId = id

    if (id) {
      const existing = await client.query<{ image_path: string | null }>(
        'SELECT image_path FROM stock_items WHERE id = $1 AND user_id = $2 FOR UPDATE',
        [id, user.id],
      )
      if (!existing.rowCount) throw new Error('Item de estoque não encontrado.')
      const previousImage = existing.rows[0].image_path
      await client.query(
        `UPDATE stock_items
         SET category = $1, name = $2, description = $3, supplier_id = $4, image_path = $5,
             min_quantity = $6, status = $7, notes = $8, updated_at = now()
         WHERE id = $9 AND user_id = $10`,
        [category, name, description || null, supplierId, imagePath, minQuantity, status, notes || null, id, user.id],
      )
      if (previousImage && previousImage !== imagePath) await removeOwnedBlob(previousImage, user.id)
    } else {
      const purchaseDate = requireDateOnly(input.purchaseDate, 'Informe uma data de compra válida.')
      const quantityAcquired = requireQuantity(input.quantityAcquired, 'Informe a quantidade adquirida (maior que zero).')
      const totalPurchase = requireMoney(input.totalPurchase, 'Informe o valor total da compra.')
      const quantityAvailable = requireQuantity(
        input.quantityAvailable ?? quantityAcquired,
        'Informe a quantidade disponível em estoque.',
        true,
      )
      const unitCost = stockPreciseUnitCost(totalPurchase, quantityAcquired)
      savedId = randomUUID()
      await client.query(
        `INSERT INTO stock_items (
           id, user_id, category, name, description, supplier_id, purchase_date, image_path,
           quantity_acquired, total_purchase, unit_cost, min_quantity, quantity_available, status, notes,
           created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,$9,$10,$11,$12,$13,$14,$15,now(),now())`,
        [
          savedId, user.id, category, name, description || null, supplierId, purchaseDate, imagePath,
          quantityAcquired, totalPurchase, unitCost, minQuantity, quantityAvailable, status, notes || null,
        ],
      )
      await client.query(
        `INSERT INTO stock_movements (
           id, user_id, item_id, type, quantity, previous_balance, new_balance, unit_cost, total_cost,
           supplier_id, reason, notes, movement_date, occurred_at, created_by_name, created_by_email, created_at
         ) VALUES ($1,$2,$3,'initial',$4,0,$4,$5,$6,$7,NULL,$8,$9::date,now(),$10,$11,now())`,
        [
          randomUUID(), user.id, savedId, quantityAvailable, unitCost, totalPurchase, supplierId,
          'Saldo inicial confirmado no cadastro', purchaseDate, user.name ?? '', user.email ?? '',
        ],
      )
    }
    await client.query('COMMIT')
    if (!savedId) throw new Error('Não foi possível salvar o item de estoque.')
    return fetchItem(user.id, savedId)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível salvar o item de estoque.')
  } finally {
    client.release()
  }
}

export async function setStockItemStatus(id: unknown, status: unknown) {
  const user = await requireApprovedUser()
  if (typeof id !== 'string' || !id) throw new Error('Item de estoque não encontrado.')
  const nextStatus: StockStatus = status === 'inactive' ? 'inactive' : 'active'
  const result = await pool.query(
    'UPDATE stock_items SET status = $1, updated_at = now() WHERE id = $2 AND user_id = $3 RETURNING id',
    [nextStatus, id, user.id],
  )
  if (!result.rowCount) throw new Error('Item de estoque não encontrado.')
  return { id, status: nextStatus }
}

export async function registerStockEntry(input: unknown): Promise<StockItem> {
  const user = await requireApprovedUser()
  if (!isRecord(input)) throw new Error('Revise os dados da entrada.')
  const itemId = typeof input.itemId === 'string' ? input.itemId : ''
  if (!itemId) throw new Error('Selecione o material.')
  const quantity = requireQuantity(input.quantityAcquired, 'Informe a quantidade adquirida (maior que zero).')
  const totalPurchase = requireMoney(input.totalPurchase, 'Informe o valor total da compra.')
  const purchaseDate = requireDateOnly(input.purchaseDate, 'Informe uma data de compra válida.')
  const supplierId = typeof input.supplierId === 'string' && input.supplierId ? input.supplierId : null
  const notes = trimmed(input.notes, 600)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const found = await client.query<{
      quantity_available: string
      unit_cost: string
      image_path: string | null
    }>(
      'SELECT quantity_available, unit_cost, image_path FROM stock_items WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [itemId, user.id],
    )
    if (!found.rowCount) throw new Error('Item de estoque não encontrado.')
    await assertSupplierOwned(client, supplierId, user.id)
    const previousBalance = Number(found.rows[0].quantity_available)
    const previousCost = Number(found.rows[0].unit_cost)
    const newBalance = previousBalance + quantity
    const purchaseUnitCost = stockPreciseUnitCost(totalPurchase, quantity)
    // Custo médio ponderado: (saldo anterior × custo anterior + valor da nova compra) ÷ novo saldo.
    const newCost = newBalance > 0 ? Math.round(((previousBalance * previousCost + totalPurchase) / newBalance) * 1_000_000) / 1_000_000 : previousCost
    await client.query(
      `UPDATE stock_items
       SET quantity_available = $1, unit_cost = $2,
           supplier_id = COALESCE($3, supplier_id), updated_at = now()
       WHERE id = $4 AND user_id = $5`,
      [newBalance, newCost, supplierId, itemId, user.id],
    )
    await client.query(
      `INSERT INTO stock_movements (
         id, user_id, item_id, type, quantity, previous_balance, new_balance, unit_cost, total_cost,
         supplier_id, reason, notes, movement_date, occurred_at, created_by_name, created_by_email, created_at
       ) VALUES ($1,$2,$3,'in',$4,$5,$6,$7,$8,$9,NULL,$10,$11::date,now(),$12,$13,now())`,
      [
        randomUUID(), user.id, itemId, quantity, previousBalance, newBalance, purchaseUnitCost, totalPurchase,
        supplierId, notes || null, purchaseDate, user.name ?? '', user.email ?? '',
      ],
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível registrar a entrada.')
  } finally {
    client.release()
  }
  return fetchItem(user.id, itemId)
}

export async function registerStockExit(input: unknown): Promise<StockItem> {
  const user = await requireApprovedUser()
  if (!isRecord(input)) throw new Error('Revise os dados da saída.')
  const itemId = typeof input.itemId === 'string' ? input.itemId : ''
  if (!itemId) throw new Error('Selecione o material.')
  const quantity = requireQuantity(input.quantity, 'Informe uma quantidade de saída maior que zero.')
  const movementDate = requireDateOnly(input.movementDate, 'Informe uma data válida para a movimentação.')
  const reason = input.reason
  if (!OUT_REASONS.includes(reason as OutReason)) throw new Error('Selecione o motivo da saída.')
  const notes = trimmed(input.notes, 600)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const found = await client.query<{ quantity_available: string; unit_cost: string }>(
      'SELECT quantity_available, unit_cost FROM stock_items WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [itemId, user.id],
    )
    if (!found.rowCount) throw new Error('Item de estoque não encontrado.')
    const previousBalance = Number(found.rows[0].quantity_available)
    if (quantity > previousBalance) {
      throw new Error('A quantidade de saída não pode ser superior ao saldo disponível.')
    }
    const newBalance = previousBalance - quantity
    await client.query('UPDATE stock_items SET quantity_available = $1, updated_at = now() WHERE id = $2 AND user_id = $3', [
      newBalance,
      itemId,
      user.id,
    ])
    await client.query(
      `INSERT INTO stock_movements (
         id, user_id, item_id, type, quantity, previous_balance, new_balance, unit_cost, total_cost,
         supplier_id, reason, notes, movement_date, occurred_at, created_by_name, created_by_email, created_at
       ) VALUES ($1,$2,$3,'out',$4,$5,$6,$7,NULL,NULL,$8,$9,$10::date,now(),$11,$12,now())`,
      [randomUUID(), user.id, itemId, quantity, previousBalance, newBalance, Number(found.rows[0].unit_cost), reason, notes || null, movementDate, user.name ?? '', user.email ?? ''],
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível registrar a saída.')
  } finally {
    client.release()
  }
  return fetchItem(user.id, itemId)
}

export async function adjustStock(input: unknown): Promise<StockItem> {
  const user = await requireApprovedUser()
  if (!isRecord(input)) throw new Error('Revise os dados do ajuste.')
  const itemId = typeof input.itemId === 'string' ? input.itemId : ''
  if (!itemId) throw new Error('Selecione o material.')
  const newQuantity = requireQuantity(input.newQuantity, 'Informe uma nova quantidade válida (zero ou maior).', true)
  const reason = trimmed(input.reason, 200)
  if (!reason) throw new Error('Informe a justificativa do ajuste.')
  const notes = trimmed(input.notes, 600)
  const movementDate = input.movementDate ? requireDateOnly(input.movementDate, 'Informe uma data válida para o ajuste.') : todayIso()

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const found = await client.query<{ quantity_available: string; unit_cost: string }>(
      'SELECT quantity_available, unit_cost FROM stock_items WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [itemId, user.id],
    )
    if (!found.rowCount) throw new Error('Item de estoque não encontrado.')
    const previousBalance = Number(found.rows[0].quantity_available)
    const difference = newQuantity - previousBalance
    if (difference === 0) throw new Error('A nova quantidade é igual ao saldo atual.')
    await client.query('UPDATE stock_items SET quantity_available = $1, updated_at = now() WHERE id = $2 AND user_id = $3', [
      newQuantity,
      itemId,
      user.id,
    ])
    await client.query(
      `INSERT INTO stock_movements (
         id, user_id, item_id, type, quantity, previous_balance, new_balance, unit_cost, total_cost,
         supplier_id, reason, notes, movement_date, occurred_at, created_by_name, created_by_email, created_at
       ) VALUES ($1,$2,$3,'adjustment',$4,$5,$6,$7,NULL,NULL,$8,$9,$10::date,now(),$11,$12,now())`,
      [randomUUID(), user.id, itemId, difference, previousBalance, newQuantity, Number(found.rows[0].unit_cost), reason, notes || null, movementDate, user.name ?? '', user.email ?? ''],
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível ajustar o estoque.')
  } finally {
    client.release()
  }
  return fetchItem(user.id, itemId)
}

export async function listLegacyCostProposals(): Promise<LegacyCostProposal[]> {
  const user = await requireApprovedUser()
  try {
    const settings = await pool.query(
      `SELECT packaging_quantity, packaging_total_cost, accessory_quantity, accessory_total_cost
       FROM calculator_settings WHERE id = 'default' AND user_id = $1 LIMIT 1`,
      [user.id],
    )
    const row = settings.rows[0] as Record<string, unknown> | undefined
    if (!row) return []
    const migrated = await pool.query('SELECT category FROM stock_migrations WHERE user_id = $1', [user.id])
    const migratedCategories = new Set(migrated.rows.map((item) => String((item as { category: string }).category)))
    const proposals: LegacyCostProposal[] = []
    const packagingQuantity = Number(row.packaging_quantity ?? 0)
    const packagingTotal = Number(row.packaging_total_cost ?? 0)
    if (packagingQuantity > 0 && packagingTotal > 0 && !migratedCategories.has('packaging')) {
      proposals.push({
        category: 'packaging',
        quantityAcquired: packagingQuantity,
        totalPurchase: packagingTotal,
        unitCost: stockUnitCost(packagingTotal, packagingQuantity),
      })
    }
    const accessoryQuantity = Number(row.accessory_quantity ?? 0)
    const accessoryTotal = Number(row.accessory_total_cost ?? 0)
    if (accessoryQuantity > 0 && accessoryTotal > 0 && !migratedCategories.has('accessory')) {
      proposals.push({
        category: 'accessory',
        quantityAcquired: accessoryQuantity,
        totalPurchase: accessoryTotal,
        unitCost: stockUnitCost(accessoryTotal, accessoryQuantity),
      })
    }
    return proposals
  } catch {
    return []
  }
}

export async function migrateLegacyCost(input: unknown): Promise<StockItem> {
  const user = await requireApprovedUser()
  if (!isRecord(input)) throw new Error('Revise os dados da migração.')
  const category = input.category
  if (!STOCK_CATEGORIES.includes(category as StockCategory)) throw new Error('Categoria inválida para migração.')
  const name = trimmed(input.name, 120)
  if (!name) throw new Error('Informe o nome do item migrado.')
  const initialBalance = requireQuantity(input.initialBalance, 'Confirme o saldo inicial (zero ou maior).', true)

  let createdId = ''
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const already = await client.query('SELECT 1 FROM stock_migrations WHERE user_id = $1 AND category = $2', [
      user.id,
      category,
    ])
    if (already.rowCount) throw new Error('Os custos desta categoria já foram migrados para o estoque.')
    const settings = await client.query(
      `SELECT packaging_quantity, packaging_total_cost, accessory_quantity, accessory_total_cost
       FROM calculator_settings WHERE id = 'default' AND user_id = $1 LIMIT 1`,
      [user.id],
    )
    const row = settings.rows[0] as Record<string, unknown> | undefined
    if (!row) throw new Error('Não há parâmetros legados para migrar.')
    const legacyQuantity = Number(category === 'packaging' ? row.packaging_quantity : row.accessory_quantity)
    const legacyTotal = Number(category === 'packaging' ? row.packaging_total_cost : row.accessory_total_cost)
    if (!(legacyQuantity > 0) || !(legacyTotal > 0)) throw new Error('Não há parâmetros legados para migrar.')

    const itemId = randomUUID()
    const unitCost = stockPreciseUnitCost(legacyTotal, legacyQuantity)
    const purchaseDate = todayIso()
    await client.query(
      `INSERT INTO stock_items (
         id, user_id, category, name, description, supplier_id, purchase_date, image_path,
         quantity_acquired, total_purchase, unit_cost, min_quantity, quantity_available, status, notes,
         created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,NULL,$6::date,NULL,$7,$8,$9,0,$10,'active',$11,now(),now())`,
      [
        itemId, user.id, category, name,
        'Item criado a partir dos Parâmetros avançados da calculadora.',
        purchaseDate, legacyQuantity, legacyTotal, unitCost, initialBalance,
        'Migrado dos Parâmetros avançados. Saldo inicial confirmado pelo usuário.',
      ],
    )
    await client.query(
      `INSERT INTO stock_movements (
         id, user_id, item_id, type, quantity, previous_balance, new_balance, unit_cost, total_cost,
         supplier_id, reason, notes, movement_date, occurred_at, created_by_name, created_by_email, created_at
       ) VALUES ($1,$2,$3,'initial',$4,0,$4,$5,$6,NULL,$7,$8,$9::date,now(),$10,$11,now())`,
      [
        randomUUID(), user.id, itemId, initialBalance, unitCost, legacyTotal,
        'Migração dos Parâmetros avançados da calculadora', 'Saldo inicial confirmado na migração',
        purchaseDate, user.name ?? '', user.email ?? '',
      ],
    )
    await client.query(
      'INSERT INTO stock_migrations (user_id, category, item_id, migrated_at) VALUES ($1,$2,$3,now())',
      [user.id, category, itemId],
    )
    await client.query('COMMIT')
    createdId = itemId
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível concluir a migração.')
  } finally {
    client.release()
  }
  return fetchItem(user.id, createdId)
}

