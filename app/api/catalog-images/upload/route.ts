import { NextResponse } from "next/server"
import { pool } from "@/lib/db"
import { authorizeApprovedRequest, authorizationFailure } from "@/lib/authz"
import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES } from "@/lib/catalog"
import { randomUUID } from "node:crypto"

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
}

const SIGNATURES: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/png": (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47,
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/webp": (bytes) =>
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP",
}

export async function POST(request: Request) {
  const access = await authorizeApprovedRequest(request.headers)
  if (!access.ok) return authorizationFailure(access)

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) return NextResponse.json({ error: "Selecione uma imagem." }, { status: 400 })
    if (file.size === 0 || file.size > CATALOG_IMAGE_MAX_BYTES) {
      return NextResponse.json({ error: "A imagem deve ter no máximo 5 MB." }, { status: 400 })
    }
    if (!CATALOG_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Use uma imagem JPG, PNG ou WebP." }, { status: 400 })
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!SIGNATURES[file.type](bytes)) {
      return NextResponse.json({ error: "O arquivo não corresponde ao formato de imagem informado." }, { status: 400 })
    }

    const id = randomUUID()
    await pool.query(
      `INSERT INTO catalog_images (id, user_id, content_type, size_bytes, data, created_at)
       VALUES ($1, $2, $3, $4, $5, now())`,
      [id, access.user.id, file.type, bytes.byteLength, Buffer.from(bytes)],
    )
    return NextResponse.json({ pathname: `catalog/${access.user.id}/${id}.${EXTENSIONS[file.type]}` })
  } catch (error) {
    console.error("[catalog] Falha ao enviar imagem:", error)
    return NextResponse.json({ error: "Não foi possível enviar a imagem. Tente novamente." }, { status: 500 })
  }
}
