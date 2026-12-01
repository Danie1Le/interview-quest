// The Supabase project behind Sync (ADR 0004). While either is empty, Sync is hidden and sends nothing.
// The anon key is public by design; row-level security (docs/supabase.sql) is what guards each learner's data.
const SUPABASE_URL = "https://cqveydrsfsriwnyqznkq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_D_JYKz1ligG3LDP7kCqnQg_PD6nyQXM"; // publishable key

/** The project address. For local testing, `VITE_SUPABASE_URL` in `web/.env.local` (gitignored) overrides it. */
export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL;
/** The public (anon) key. For local testing, `VITE_SUPABASE_ANON_KEY` in `web/.env.local` overrides it. */
export const supabaseAnonKey: string = import.meta.env.VITE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
