-- Etapa 03 — Calculadora: margem dos itens inclusos e reserva para falha de impressão.
-- Migração aditiva: os campos legados de embalagem/acessório permanecem intactos.
ALTER TABLE public.calculator_settings
  ADD COLUMN IF NOT EXISTS included_items_margin numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS print_failure_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS print_failure_percent numeric NOT NULL DEFAULT 0;
