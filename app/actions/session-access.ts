"use server"

import { type AccessProfile, getAccessProfile } from "@/lib/access"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"

export async function getCurrentAccess(): Promise<AccessProfile | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null
  return getAccessProfile(session.user.id)
}
