export type PaymentTermsSettings = {
  enabled: boolean
  days: number
  allowIndividualChange: boolean
}

// Desativado por padrão: nenhuma venda recebe vencimento automático até o usuário configurar.
export const EMPTY_PAYMENT_TERMS: PaymentTermsSettings = {
  enabled: false,
  days: 0,
  allowIndividualChange: false,
}
