ALTER TABLE public.budgets ADD COLUMN customer_name text;
ALTER TABLE public.budgets ADD COLUMN customer_phone text;
ALTER TABLE public.budgets ADD COLUMN delivery_date date;
ALTER TABLE public.budgets ADD COLUMN delivery_time text;
ALTER TABLE public.budgets ADD COLUMN product_description text;
ALTER TABLE public.budgets ADD COLUMN product_color text;
ALTER TABLE public.budgets ADD COLUMN product_dimensions text;
ALTER TABLE public.budgets ADD COLUMN validity text;
ALTER TABLE public.budgets ADD COLUMN payment_terms text;
ALTER TABLE public.budgets ADD COLUMN commercial_notes text;
ALTER TABLE public.budgets ADD COLUMN show_material_in_pdf boolean NOT NULL DEFAULT false;
ALTER TABLE public.agenda_tasks ADD COLUMN customer_name text;
ALTER TABLE public.agenda_tasks ADD COLUMN budget_id text REFERENCES public.budgets (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX agenda_tasks_budget_id_unique_idx ON public.agenda_tasks (budget_id) WHERE budget_id IS NOT NULL;
CREATE TABLE public.company_settings (
  user_id text PRIMARY KEY,
  company_name text,
  whatsapp text,
  instagram text,
  email text,
  logo_data text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
