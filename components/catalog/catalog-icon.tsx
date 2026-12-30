import { Box, Car, Gamepad2, Gift, Heart, Home, Lamp, Package, Smartphone, Sparkles, ToyBrick, Wrench, type LucideIcon } from "lucide-react"

const CATALOG_ICONS: Record<string, LucideIcon> = {
  box: Box,
  lamp: Lamp,
  toy: ToyBrick,
  gamepad: Gamepad2,
  wrench: Wrench,
  heart: Heart,
  sparkles: Sparkles,
  gift: Gift,
  package: Package,
  car: Car,
  home: Home,
  smartphone: Smartphone,
}

export function catalogIconComponent(name: string | null | undefined): LucideIcon {
  return (name && CATALOG_ICONS[name]) || Package
}

export function CategoryGlyph({ icon, className }: { icon?: string | null; className?: string }) {
  const Icon = catalogIconComponent(icon)
  return <Icon className={className} aria-hidden="true" />
}
