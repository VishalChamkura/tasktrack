// Telegram Mini App integration (optional, auto-detected).
// When TaskTrack is opened inside Telegram as a Mini App, this
// expands the view and follows Telegram's light/dark theme.
// Outside Telegram it does nothing, so the same build works as a
// normal website and as a Mini App. See telegram/README.md.
//
// SECURITY: window.Telegram.WebApp.initDataUnsafe is NOT verified.
// Never trust it for login. Verified Telegram login must check the
// signed initData on a server (Supabase Edge Function or Telegram
// Serverless endpoint) — planned as a future auth provider in
// authService.js. In v2, Mini App users log in with email as usual.
export function initTelegram() {
  const webApp = window.Telegram?.WebApp;
  if (!webApp?.initData) return { inTelegram: false };
  try {
    webApp.ready();
    webApp.expand();
  } catch { /* older Telegram clients */ }
  return {
    inTelegram: true,
    colorScheme: webApp.colorScheme, // "light" | "dark"
    platform: webApp.platform,
  };
}
