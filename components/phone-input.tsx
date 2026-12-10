"use client"

import { formatPhone } from "@/lib/phone"
import { cn } from "@/lib/utils"
import type { ComponentProps } from "react"

const INPUT_CLASS = "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40"

type PhoneInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: string
  onValueChange: (value: string) => void
}

export function PhoneInput({ value, onValueChange, className, ...props }: PhoneInputProps) {
  return (
    <input
      placeholder="(00) 00000-0000"
      {...props}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      value={value}
      onChange={(event) => onValueChange(formatPhone(event.target.value))}
      className={cn(INPUT_CLASS, className)}
    />
  )
}
