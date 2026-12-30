import type { Metadata } from "next"
import { PixPaymentCard } from "@/components/payment/pix-payment-card"
import { loadPublicPixPayment } from "@/lib/sales-public"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Pagamento via PIX",
  description: "Página de pagamento PIX com valor, chave e QR Code.",
  robots: { index: false, follow: false },
}

export default async function PagamentoPixPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const payment = await loadPublicPixPayment(token)

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-10 sm:px-6">
      <div className="w-full max-w-lg">
        <PixPaymentCard payment={payment} />
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Página segura de cobrança. Nenhum dado de cartão ou acesso à sua conta bancária é solicitado aqui.
        </p>
      </div>
    </main>
  )
}
