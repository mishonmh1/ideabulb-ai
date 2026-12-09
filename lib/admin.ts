
import "server-only";

import { createClient } from "@supabase/supabase-js";

/* =========================================================
   IDEABULB SUPABASE ADMIN CLIENT

   Server-side access only.
   Never import into a client component.
   Never expose administrative credentials.
   ========================================================= */

export function createAdminClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  /* Validate environment configuration */

  if (!supabaseUrl) {
    throw new Error(
      "Missing Supabase project URL."
    );
  }

  if (!supabaseSecretKey) {
    throw new Error(
      "Missing Supabase administrative key."
    );
  }

  /* Create a server-only administrative client */

  return createClient(
    supabaseUrl,
    supabaseSecretKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  );
}
