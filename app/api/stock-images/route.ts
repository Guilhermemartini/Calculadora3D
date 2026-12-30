import { NextResponse } from "next/server"
import { pool } from "@/lib/db"
import { authorizeApprovedRequest, authorizationFailure } from "@/lib/authz"
import { stockImageId } from "@/lib/stock"

export async function GET(request: Request) {
  const access = await authorizeApprovedRequest(request.headers)
  if (!access.ok) return authorizationFailure(access)

  const pathname = new URL(request.url).searchParams.get("pathname")
  if (!pathname || !pathname.startsWith(`stock/${access.user.id}/`) || pathname.includes("..")) {
    return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })
  }
  const imageId = stockImageId(pathname)
  if (!imageId) return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })

  try {
    const result = await pool.query<{ content_type: string; data: Buffer }>(
      "SELECT content_type, data FROM stock_images WHERE id = $1 AND user_id = $2",
      [imageId, access.user.id],
    )
    if (!result.rowCount) return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })
    return new NextResponse(new Uint8Array(result.rows[0].data), {
      headers: {
        "Content-Type": result.rows[0].content_type,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[stock] Falha ao ler imagem:", error)
    return NextResponse.json({ error: "Não foi possível carregar a imagem." }, { status: 500 })
  }
}
