-- Etapa 01 — Configurações: dados da empresa, formas de pagamento e prazo de recebimento.
-- Migração aditiva: nenhum dado existente é removido ou reatribuído.
ALTER TABLE public.company_settings
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS tax_id text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS postal_code text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS neighborhood text,
  ADD COLUMN IF NOT EXISTS street text,
  ADD COLUMN IF NOT EXISTS street_number text,
  ADD COLUMN IF NOT EXISTS address_complement text;

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('pix', 'cash', 'debit', 'credit', 'boleto', 'transfer', 'other')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_methods_user_idx ON public.payment_methods (user_id);
CREATE INDEX IF NOT EXISTS payment_methods_user_type_idx ON public.payment_methods (user_id, type);
-- No máximo uma forma padrão por tipo dentro da conta do usuário.
CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_default_per_type_idx
  ON public.payment_methods (user_id, type) WHERE is_default;

CREATE TABLE IF NOT EXISTS public.payment_terms_settings (
  user_id text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  days integer NOT NULL DEFAULT 0 CHECK (days >= 0 AND days <= 365),
  allow_individual_change boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
