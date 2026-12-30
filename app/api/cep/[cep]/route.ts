const DIGITS_ONLY = /\D/g

type CepResult = {
  street: string
  neighborhood: string
  city: string
  state: string
}

function normalize(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export async function GET(_request: Request, { params }: { params: Promise<{ cep: string }> }) {
  const { cep } = await params
  const digits = cep.replace(DIGITS_ONLY, "")
  if (digits.length !== 8) {
    return Response.json({ error: "Informe um CEP com 8 dígitos." }, { status: 400 })
  }

  try {
    const response = await fetch(`https://brasilapi.com.br/api/cep/v2/${digits}`, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86400 },
    })
    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>
      const result: CepResult = {
        street: normalize(data.street),
        neighborhood: normalize(data.neighborhood),
        city: normalize(data.city),
        state: normalize(data.state).toUpperCase(),
      }
      return Response.json(result)
    }
  } catch {
    // Serviço indisponível: o formulário segue com preenchimento manual.
  }

  return Response.json({ error: "CEP não encontrado. Preencha o endereço manualmente." }, { status: 404 })
}
