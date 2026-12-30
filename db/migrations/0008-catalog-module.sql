-- Etapa 05 — Catálogo: categorias, produtos, imagens privadas e configurações do catálogo público.
-- Migração aditiva: nenhuma tabela ou dado existente é alterado.
CREATE TABLE IF NOT EXISTS public.catalog_categories (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  name text NOT NULL,
  description text,
  slug text NOT NULL,
  icon text,
  image_path text,
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_categories_slug_idx ON public.catalog_categories (user_id, slug);
CREATE INDEX IF NOT EXISTS catalog_categories_user_idx ON public.catalog_categories (user_id, sort_order);

CREATE TABLE IF NOT EXISTS public.catalog_products (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  category_id text NOT NULL REFERENCES public.catalog_categories (id) ON DELETE RESTRICT,
  name text NOT NULL,
  sku text NOT NULL,
  slug text NOT NULL,
  description text NOT NULL DEFAULT '',
  production_cost numeric(14, 2),
  sale_price numeric(14, 2),
  consult_price boolean NOT NULL DEFAULT false,
  availability text NOT NULL DEFAULT 'ready' CHECK (availability IN ('ready', 'preorder')),
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  production_days integer CHECK (production_days IS NULL OR production_days >= 0),
  production_days_type text NOT NULL DEFAULT 'business' CHECK (production_days_type IN ('business', 'calendar')),
  customizable boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_products_sku_idx ON public.catalog_products (user_id, sku);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_products_slug_idx ON public.catalog_products (user_id, slug);
CREATE INDEX IF NOT EXISTS catalog_products_user_idx ON public.catalog_products (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS catalog_products_category_idx ON public.catalog_products (category_id);

CREATE TABLE IF NOT EXISTS public.catalog_product_images (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES public.catalog_products (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  pathname text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS catalog_product_images_product_idx ON public.catalog_product_images (product_id, position);
CREATE INDEX IF NOT EXISTS catalog_product_images_path_idx ON public.catalog_product_images (pathname);

-- Imagens do catálogo ficam privadas no banco e só são servidas quando o dono está
-- autenticado ou quando o catálogo publicado autoriza a exibição daquela imagem.
CREATE TABLE IF NOT EXISTS public.catalog_images (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  content_type text NOT NULL,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS catalog_images_user_idx ON public.catalog_images (user_id);

CREATE TABLE IF NOT EXISTS public.catalog_settings (
  user_id text PRIMARY KEY,
  slug text NOT NULL,
  published boolean NOT NULL DEFAULT false,
  primary_color text NOT NULL DEFAULT '#f97316',
  banner_image_path text,
  banner_title text,
  banner_description text,
  show_categories boolean NOT NULL DEFAULT true,
  show_featured boolean NOT NULL DEFAULT true,
  show_contact boolean NOT NULL DEFAULT true,
  logo_path text,
  company_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_settings_slug_idx ON public.catalog_settings (slug);
