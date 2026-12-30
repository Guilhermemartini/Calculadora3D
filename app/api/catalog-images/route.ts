import { NextResponse } from "next/server"
import { pool } from "@/lib/db"
import { authorizeApprovedRequest } from "@/lib/authz"

const PATH_PATTERN = /^catalog\/([^/]+)\/([a-f0-9-]{36})\.(png|jpg|webp)$/i

// Imagem do catálogo: liberada para o proprietário autenticado (administração e pré-visualização)
// ou publicamente apenas quando o catálogo está publicado e a imagem pertence a um item público.
export async function GET(request: Request) {
  const pathname = new URL(request.url).searchParams.get("pathname")
  const match = pathname ? PATH_PATTERN.exec(pathname) : null
  if (!pathname || !match) {
    return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })
  }
  const ownerId = match[1]
  const imageId = match[2]

  try {
    const access = await authorizeApprovedRequest(request.headers)
    const isOwner = access.ok && access.user.id === ownerId

    if (!isOwner) {
      const publicRef = await pool.query(
        `SELECT 1
         FROM catalog_settings cs
         WHERE cs.user_id = $2 AND cs.published = true
           AND (
             cs.banner_image_path = $1
             OR cs.logo_path = $1
             OR EXISTS (
               SELECT 1 FROM catalog_categories c
               WHERE c.user_id = $2 AND c.image_path = $1 AND c.status = 'active'
             )
             OR EXISTS (
               SELECT 1
               FROM catalog_product_images pi
               JOIN catalog_products p ON p.id = pi.product_id AND p.user_id = $2
               JOIN catalog_categories c ON c.id = p.category_id AND c.status = 'active'
               WHERE pi.pathname = $1 AND p.status = 'active' AND p.visibility = 'public'
             )
           )
         LIMIT 1`,
        [pathname, ownerId],
      )
      if (!publicRef.rowCount) {
        return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })
      }
    }

    const result = await pool.query<{ content_type: string; data: Buffer }>(
      "SELECT content_type, data FROM catalog_images WHERE id = $1 AND user_id = $2",
      [imageId, ownerId],
    )
    if (!result.rowCount) return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 })
    return new NextResponse(new Uint8Array(result.rows[0].data), {
      headers: {
        "Content-Type": result.rows[0].content_type,
        "Cache-Control": isOwner ? "private, max-age=3600" : "public, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[catalog] Falha ao ler imagem:", error)
    return NextResponse.json({ error: "Não foi possível carregar a imagem." }, { status: 500 })
  }
}
