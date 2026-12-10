"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import type { CalculationResult, CalculatorInput } from "@/lib/calc"
import { generateQuotePDF } from "@/lib/pdf"
import type { QuoteDocumentData } from "@/lib/quote-details"
import {
  buildQuoteDocumentModel,
  buildQuoteText,
  type QuoteDocumentModel,
  type QuoteField,
  type QuoteValueField,
} from "@/lib/quote-document"
import { Check, Copy, FileDown, X } from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"

function QuoteSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-primary">{title}</h3>
      {children}
    </section>
  )
}

function QuoteFieldList({ fields }: { fields: QuoteField[] }) {
  return (
    <dl className="flex flex-col divide-y divide-border">
      {fields.map((field) => (
        <div key={field.label} className="flex items-start justify-between gap-4 py-2 text-sm">
          <dt className="text-muted-foreground">{field.label}</dt>
          <dd className="text-right font-medium tabular-nums text-foreground">{field.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function QuoteValueList({ fields }: { fields: QuoteValueField[] }) {
  return (
    <dl className="flex flex-col divide-y divide-border">
      {fields.map((field) => (
        <div key={field.label} className="flex flex-col gap-1 py-2 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted-foreground">{field.label}</dt>
            <dd className="text-right font-medium tabular-nums text-foreground">{field.value}</dd>
          </div>
          {field.note ? <dd className="text-xs italic text-muted-foreground">Observação: {field.note}</dd> : null}
        </div>
      ))}
    </dl>
  )
}

function QuoteParagraph({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <p className="whitespace-pre-line text-foreground">{text}</p>
    </div>
  )
}

function QuoteBody({ model }: { model: QuoteDocumentModel }) {
  return (
    <>
      {model.customer.length ? (
        <QuoteSection title="Dados do cliente">
          <QuoteFieldList fields={model.customer} />
        </QuoteSection>
      ) : null}

      <QuoteSection title="Produto">
        <QuoteFieldList fields={model.product} />
        {model.productDescription ? <QuoteParagraph label="Descrição" text={model.productDescription} /> : null}
      </QuoteSection>

      <QuoteSection title="Valores">
        <QuoteValueList fields={model.values} />
      </QuoteSection>

      <div className="flex items-center justify-between rounded-xl bg-primary px-4 py-3 text-primary-foreground">
        <span className="text-sm font-medium">Valor total</span>
        <span className="text-2xl font-bold tabular-nums">{model.total}</span>
      </div>

      {model.conditions.length || model.commercialNotes ? (
        <QuoteSection title="Condições comerciais">
          {model.conditions.length ? <QuoteFieldList fields={model.conditions} /> : null}
          {model.commercialNotes ? <QuoteParagraph label="Observações" text={model.commercialNotes} /> : null}
        </QuoteSection>
      ) : null}
    </>
  )
}

export function QuoteDialog({
  open,
  onClose,
  input,
  result,
  quote,
}: {
  open: boolean
  onClose: () => void
  input: CalculatorInput
  result: CalculationResult
  quote: QuoteDocumentData
}) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) setCopied(false)
  }, [open])

  if (!open) return null

  const model = buildQuoteDocumentModel(input, result, quote)
  const companyConfigured = Boolean(
    quote.company.companyName.trim() || quote.company.whatsapp.trim() || quote.company.email.trim(),
  )

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildQuoteText(model))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        aria-label="Fechar"
        className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-title"
        className="relative z-10 flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-2xl border border-border bg-card text-card-foreground shadow-lg"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
          <h2 id="quote-title" className="text-base font-semibold">
            Pré-visualização do orçamento
          </h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Fechar">
            <X />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
          <QuoteBody model={model} />
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-border px-5 py-4">
          {!companyConfigured ? (
            <p className="text-xs text-muted-foreground">
              Cadastre os dados da empresa em{" "}
              <Link href="/orcamentos" className="font-medium text-primary underline-offset-4 hover:underline">
                Orçamentos
              </Link>{" "}
              para que apareçam no PDF.
            </p>
          ) : null}
          <Button className="w-full" onClick={() => generateQuotePDF(input, result, quote)}>
            <FileDown />
            Baixar PDF
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Fechar
            </Button>
            <Button variant="outline" className="flex-1" onClick={handleCopy}>
              {copied ? <Check /> : <Copy />}
              {copied ? "Copiado!" : "Copiar texto"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
