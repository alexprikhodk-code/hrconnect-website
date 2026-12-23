// HRconnect — env config
// IMPORTANT: replace these with your real Supabase values from
// https://supabase.com/dashboard/project/<PROJECT>/settings/api
window.HRC_CONFIG = {
  SUPABASE_URL: "https://tfxodvhqlilqlfviosxx.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmeG9kdmhxbGlscWxmdmlvc3h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEzNjQ0NjYsImV4cCI6MjA5Njk0MDQ2Nn0.ujDurM-auaAiamAJ6TkbSu2w8SgS9a299JHx26pcmhE",
  SITE_NAME: "HRconnect",
  // Публічний ідентифікатор OAuth-клієнта (не секрет), той самий, що в Supabase → Auth → Google
  GOOGLE_CLIENT_ID: "628849815958-63qvltolilbla4la8dfk5t22vjr3r8hf.apps.googleusercontent.com"
};

// Адреса переходу після входу (?next=...): дозволяємо лише сторінки нашого сайту.
// Чужі домени, javascript:, data: тощо → кабінет.
window.safeNext = function (value) {
  const home = window.location.origin + '/app/';
  try {
    const url = new URL(value || '/app/', window.location.origin);
    const own = url.origin === window.location.origin && url.protocol === window.location.protocol;
    return own ? url.href : home;
  } catch (e) {
    return home;
  }
};
