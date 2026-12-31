import { CONFIG, isCloudConfigured } from "../config.js";

// Lazily loads the Supabase JS library from CDN only when cloud
// mode is configured, so demo mode stays fast and offline-friendly.
let clientPromise = null;

export function getSupabase() {
  if (!isCloudConfigured()) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm")
      .then(({ createClient }) => createClient(CONFIG.supabase.url, CONFIG.supabase.anonKey));
  }
  return clientPromise;
}
