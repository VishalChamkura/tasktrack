import { CONFIG, isCloudConfigured } from "../config.js";

// Lazily loads the Supabase JS library from CDN only when cloud
// mode is configured, so demo mode stays fast and offline-friendly.
// Two CDNs are tried: if one is slow/blocked on the user's network,
// the other usually works, instead of leaving a blank page.
const CDN_URLS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
  "https://esm.sh/@supabase/supabase-js@2",
];

let clientPromise = null;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s. Check your internet connection.`)),
      ms,
    )),
  ]);
}

async function loadCreateClient() {
  let lastError = null;
  for (const url of CDN_URLS) {
    try {
      const { createClient } = await withTimeout(import(url), 10000, "Loading login library");
      return createClient;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Could not load the Supabase library.");
}

export function getSupabase() {
  if (!isCloudConfigured()) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = loadCreateClient()
      .then((createClient) => createClient(CONFIG.supabase.url, CONFIG.supabase.anonKey))
      .catch((error) => { clientPromise = null; throw error; });
  }
  return clientPromise;
}
