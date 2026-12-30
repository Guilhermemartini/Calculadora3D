-- Imagens do estoque: armazenamento persistente e privado no próprio banco, servido
-- apenas para o usuário autenticado dono do arquivo. Nenhum arquivo fica público.
CREATE TABLE IF NOT EXISTS public.stock_images (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  content_type text NOT NULL,
  size_bytes integer NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_images_user_idx ON public.stock_images (user_id);
