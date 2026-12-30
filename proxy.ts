import { auth } from "@/lib/auth"
import { loginPath } from "@/lib/redirects"
import { NextRequest, NextResponse } from "next/server"

export async function proxy(request: NextRequest) {
  let session = null
  try {
    session = await auth.api.getSession({ headers: request.headers })
  } catch {
    return NextResponse.json({ error: "Não foi possível verificar a sessão." }, { status: 503 })
  }

  if (session) return NextResponse.next()

  const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`
  return NextResponse.redirect(new URL(loginPath(returnTo), request.url))
}

export const config = {
  matcher: [
    "/",
    "/estoque/:path*",
    "/agenda/:path*",
    "/atalhos/:path*",
    "/orcamentos/:path*",
    "/notas/:path*",
    "/configuracoes/:path*",
    "/vendas/:path*",
    "/catalogo/produtos/:path*",
    "/catalogo/categorias/:path*",
    "/catalogo/configuracoes/:path*",
    "/acessos",
  ],
}
