'use server'

import { supabaseServer } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

/**
 * Signs out the current user session and redirects to login.
 * Frontend usage: no direct page import found; intended for authenticated UI sign-out flows.
 */
export async function signOut() {
  const supabase = await supabaseServer()
  await supabase.auth.signOut()
  redirect('/login')
}
