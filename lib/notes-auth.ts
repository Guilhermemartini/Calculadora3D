import { auth } from "@/lib/auth"
import { getAccessProfile, restrictedPathFor } from "@/lib/access"
import { loginPath } from "@/lib/redirects"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export async function getNotesUserId(requestHeaders?: Headers) {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? (await headers()),
  })

  if (!session?.user?.id) throw new Error("Authentication required.")
  const { status } = await getAccessProfile(session.user.id)
  if (status !== "approved") throw new Error("Access denied.")
  return session.user.id
}

export async function requireNotesPageAccess(returnTo = "/notas") {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(loginPath(returnTo))
  const { status } = await getAccessProfile(session.user.id)
  if (status !== "approved") redirect(restrictedPathFor(status))
  return session.user
}
