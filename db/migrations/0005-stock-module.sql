-- Etapa 02 — Estoque: fornecedores, embalagens/acessórios, movimentações e controle de migração.
-- Migração aditiva: nenhum dado existente é removido. Os campos legados de embalagem/acessório
-- em calculator_settings permanecem intactos até a validação da migração.
CREATE TABLE IF NOT EXISTS public.suppliers (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  name text NOT NULL,
  legal_name text,
  tax_id text,
  phone text,
  whatsapp text,
  email text,
  website text,
  categories text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suppliers_user_idx ON public.suppliers (user_id);

CREATE TABLE IF NOT EXISTS public.stock_items (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  category text NOT NULL CHECK (category IN ('packaging', 'accessory')),
  name text NOT NULL,
  description text,
  supplier_id text REFERENCES public.suppliers (id) ON DELETE SET NULL,
  purchase_date date NOT NULL,
  image_path text,
  quantity_acquired numeric NOT NULL CHECK (quantity_acquired > 0),
  total_purchase numeric NOT NULL CHECK (total_purchase >= 0),
  unit_cost numeric(16, 6) NOT NULL CHECK (unit_cost >= 0),
  min_quantity numeric NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
  quantity_available numeric NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_items_user_idx ON public.stock_items (user_id, category);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  item_id text NOT NULL REFERENCES public.stock_items (id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('initial', 'in', 'out', 'adjustment')),
  quantity numeric NOT NULL,
  previous_balance numeric NOT NULL,
  new_balance numeric NOT NULL CHECK (new_balance >= 0),
  unit_cost numeric(16, 6),
  total_cost numeric,
  supplier_id text REFERENCES public.suppliers (id) ON DELETE SET NULL,
  reason text,
  notes text,
  movement_date date NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_by_name text,
  created_by_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_movements_user_idx ON public.stock_movements (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_item_idx ON public.stock_movements (item_id);

-- Marca a migração dos custos legados da calculadora para evitar registros duplicados.
CREATE TABLE IF NOT EXISTS public.stock_migrations (
  user_id text NOT NULL,
  category text NOT NULL CHECK (category IN ('packaging', 'accessory')),
  item_id text REFERENCES public.stock_items (id) ON DELETE SET NULL,
  migrated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category)
);
