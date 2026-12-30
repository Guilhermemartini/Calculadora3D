-- Etapa 06 — Vendas e Pagamentos: vendas avulsas e vinculadas, itens, pagamentos, estornos,
-- histórico de alterações de valor e links públicos de cobrança PIX.
-- Migração aditiva: nenhum registro existente é alterado.
CREATE TABLE IF NOT EXISTS public.sales (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  code text NOT NULL,
  title text NOT NULL,
  customer_name text,
  source text NOT NULL DEFAULT 'standalone' CHECK (source IN ('standalone', 'schedule')),
  sale_date date NOT NULL,
  original_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (original_amount >= 0),
  discount_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  final_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (final_amount >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid', 'cancelled')),
  due_date date,
  notes text,
  budget_id text,
  agenda_task_id text,
  agenda_code text,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sales_user_code_idx ON public.sales (user_id, code);
CREATE INDEX IF NOT EXISTS sales_user_date_idx ON public.sales (user_id, sale_date DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS sales_agenda_task_idx ON public.sales (agenda_task_id) WHERE agenda_task_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.sale_items (
  id text PRIMARY KEY,
  sale_id text NOT NULL REFERENCES public.sales (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  description text NOT NULL,
  quantity numeric(12, 3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14, 2) NOT NULL CHECK (unit_price >= 0),
  subtotal numeric(14, 2) NOT NULL CHECK (subtotal >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sale_items_sale_idx ON public.sale_items (sale_id, position);

CREATE TABLE IF NOT EXISTS public.sale_payments (
  id text PRIMARY KEY,
  sale_id text NOT NULL REFERENCES public.sales (id),
  user_id text NOT NULL,
  payment_method_id text REFERENCES public.payment_methods (id) ON DELETE SET NULL,
  method_name text NOT NULL,
  method_type text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL,
  installments integer CHECK (installments IS NULL OR installments >= 1),
  card_brand text,
  transaction_code text,
  note text,
  client_token text,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'partially_refunded', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sale_payments_sale_idx ON public.sale_payments (sale_id, payment_date, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS sale_payments_client_token_idx ON public.sale_payments (user_id, client_token) WHERE client_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.sale_refunds (
  id text PRIMARY KEY,
  sale_id text NOT NULL REFERENCES public.sales (id),
  payment_id text NOT NULL REFERENCES public.sale_payments (id),
  user_id text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  reason text NOT NULL,
  refund_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sale_refunds_payment_idx ON public.sale_refunds (payment_id);
CREATE INDEX IF NOT EXISTS sale_refunds_sale_idx ON public.sale_refunds (sale_id);

CREATE TABLE IF NOT EXISTS public.sale_adjustments (
  id text PRIMARY KEY,
  sale_id text NOT NULL REFERENCES public.sales (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('discount', 'cancel')),
  previous_final numeric(14, 2) NOT NULL,
  new_final numeric(14, 2) NOT NULL,
  amount numeric(14, 2) NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sale_adjustments_sale_idx ON public.sale_adjustments (sale_id, created_at);

CREATE TABLE IF NOT EXISTS public.sale_payment_links (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  sale_id text NOT NULL REFERENCES public.sales (id) ON DELETE CASCADE,
  payment_method_id text NOT NULL REFERENCES public.payment_methods (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sale_payment_links_sale_idx ON public.sale_payment_links (sale_id, created_at DESC);

-- Marcação de agendamento cancelado usada pelo cancelamento vinculado entre Vendas e Agenda.
ALTER TABLE public.agenda_tasks ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
