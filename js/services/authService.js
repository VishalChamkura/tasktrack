import { isCloudConfigured } from "../config.js";
import { getSupabase } from "./supabaseClient.js";

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(
      () => reject(new Error(`${label} timed out. Check your internet, Supabase URL in js/config.js, and that the Supabase project is not paused.`)),
      ms,
    )),
  ]);
}

// Authentication layer. The rest of the app only talks to this
// service, so swapping Supabase Auth for another provider later
// (e.g. Telegram login) means changing only this file.
export const authService = {
  user: null,
  listeners: new Set(),
  isCloud: isCloudConfigured,

  onChange(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); },
  emit() { this.listeners.forEach((listener) => listener(this.user)); },

  async init() {
    if (!isCloudConfigured()) { this.user = null; this.emit(); return null; }
    const supabase = await getSupabase();
    const { data } = await supabase.auth.getSession();
    this.user = data.session?.user ?? null;
    supabase.auth.onAuthStateChange((_event, session) => {
      this.user = session?.user ?? null;
      this.emit();
    });
    this.emit();
    return this.user;
  },

  async signUp(email, password) {
    const supabase = await withTimeout(getSupabase(), 20000, "Create account");
    const { data, error } = await withTimeout(
      supabase.auth.signUp({ email, password }), 20000, "Create account");
    if (error) throw error;
    return data; // may require email confirmation, depending on Supabase settings
  },

  async signIn(email, password) {
    const supabase = await withTimeout(getSupabase(), 20000, "Log in");
    const { data, error } = await withTimeout(
      supabase.auth.signInWithPassword({ email, password }), 20000, "Log in");
    if (error) throw error;
    return data;
  },

  async signOut() {
    const supabase = await getSupabase();
    if (supabase) await supabase.auth.signOut();
    this.user = null;
    this.emit();
  },
};
