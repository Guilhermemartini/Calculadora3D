"use client"

import { Field, NumberInput, Select, TextArea } from "@/components/form-controls"
import type { AdjustmentType } from "@/lib/calc"

const ADJUSTMENT_TYPE_OPTIONS: { value: AdjustmentType; label: string }[] = [
  { value: "brl", label: "R$ (Reais)" },
  { value: "percent", label: "% (Percentual)" },
]

export function PriceAdjustmentFields({
  idPrefix,
  label,
  noteLabel,
  notePlaceholder,
  value,
  type,
  note,
  disabled,
  onValueChange,
  onTypeChange,
  onNoteChange,
}: {
  idPrefix: string
  label: string
  noteLabel: string
  notePlaceholder: string
  value: number
  type: AdjustmentType
  note: string
  disabled: boolean
  onValueChange: (value: number) => void
  onTypeChange: (type: AdjustmentType) => void
  onNoteChange: (note: string) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <Field label={label} htmlFor={`${idPrefix}-value`}>
        <div className="grid grid-cols-[1fr_140px] gap-3">
          <NumberInput
            id={`${idPrefix}-value`}
            value={value}
            onChange={onValueChange}
            disabled={disabled}
            allowEmpty
            placeholder="0"
            prefix={type === "brl" ? "R$" : undefined}
            suffix={type === "percent" ? "%" : undefined}
          />
          <Select
            value={type}
            onChange={onTypeChange}
            disabled={disabled}
            options={ADJUSTMENT_TYPE_OPTIONS}
          />
        </div>
      </Field>
      <Field label={noteLabel} htmlFor={`${idPrefix}-note`}>
        <TextArea
          id={`${idPrefix}-note`}
          value={note}
          onChange={onNoteChange}
          placeholder={notePlaceholder}
          disabled={disabled}
          maxLength={300}
        />
      </Field>
    </div>
  )
}
