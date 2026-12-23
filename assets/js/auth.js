// HRconnect — auth helpers
async function currentUser() {
  const { data: { user } } = await window.sb.auth.getUser();
  return user;
}

async function requireAuth(redirectTo = "/login.html") {
  const user = await currentUser();
  if (!user) {
    window.location.href = redirectTo + "?next=" + encodeURIComponent(window.location.pathname);
    return null;
  }
  return user;
}

async function signOut() {
  await window.sb.auth.signOut();
  window.location.href = "/";
}



// === Google OAuth ===
async function signInWithGoogle(redirectAfter = '/app/') {
  // На бойовому сайті — прямий вхід. Старий шлях через Supabase лишається для localhost/preview
  // (їхніх адрес немає в Google Cloud) і як запасний: /login.html?classic=1
  const classic = new URLSearchParams(window.location.search).get('classic') === '1';
  if (window.location.hostname === 'hrconnect-website.vercel.app' && !classic) return signInWithGoogleDirect(redirectAfter);
  const { data, error } = await window.sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/auth/callback.html?next=' + encodeURIComponent(redirectAfter),
      queryParams: { access_type: 'offline', prompt: 'consent' }
    }
  });
  if (error) {
    console.error('Google OAuth error:', error);
    alert('Помилка входу через Google: ' + error.message);
    return null;
  }
  return data;
}

// Прямий вхід: Google повертає на наш сайт, тому у вікні входу видно його адресу, а не *.supabase.co.
// Потрібен redirect URI <сайт>/auth/callback.html у Google Cloud → Clients.
async function signInWithGoogleDirect(redirectAfter = '/app/') {
  const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
  const nonce = random(), state = random();
  const hashedNonce = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)));
  sessionStorage.setItem('hrc_google_login', JSON.stringify({ nonce, state, next: redirectAfter }));
  window.location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: window.HRC_CONFIG.GOOGLE_CLIENT_ID,
    redirect_uri: window.location.origin + '/auth/callback.html',
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: hashedNonce,
    state,
    prompt: 'select_account'
  });
}

async function getMyProfile() {
  const user = await currentUser();
  if (!user) return null;
  const { data } = await window.sb.from("profiles").select("*").eq("id", user.id).single();
  return data;
}

async function getMySubscription() {
  const user = await currentUser();
  if (!user) return null;
  const { data } = await window.sb.from("subscriptions").select("*").eq("user_id", user.id).single();
  return data;
}

// Brand logo SVG inline (reusable)
function brandLogoSvg(size = 36) {
  const id = "hrg" + Math.random().toString(36).slice(2, 7);
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
    <rect width="64" height="64" rx="18" fill="url(#${id})"/>
    <text x="32" y="30" font-family="Manrope, Arial, sans-serif" font-weight="800" font-size="22" fill="white" text-anchor="middle" letter-spacing="-1">HR</text>
    <circle cx="32" cy="42" r="3.2" fill="white" opacity=".9"/>
    <text x="32" y="56" font-family="Manrope, Arial, sans-serif" font-weight="700" font-size="8.5" fill="#ecfeff" text-anchor="middle" letter-spacing="2">CONNECT</text>
  </svg>`;
}


/* ===== Theme switcher: light (default) / dark / aurora — same idea as proai.com.ua ===== */
(function () {
  const THEMES = ["light", "dark", "aurora"], NAMES = { light: "Світла", dark: "Темна", aurora: "Кольорова" };
  const root = document.documentElement;
  const cur = () => (THEMES.includes(root.getAttribute("data-theme")) ? root.getAttribute("data-theme") : "light");
  const ICON =
    '<svg class="t-light" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke-linecap="round"/></svg>' +
    '<svg class="t-dark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" stroke-linejoin="round"/></svg>' +
    '<svg class="t-aurora" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.6-1.7 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-.9.7-1.7 1.7-1.7H16a5 5 0 0 0 5-5C21 6.3 17 3 12 3Z" stroke-linejoin="round"/><circle cx="7.5" cy="11.5" r="1.2" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1.2" fill="currentColor"/><circle cx="15" cy="7.5" r="1.2" fill="currentColor"/></svg>';
  function title(btn) { const n = THEMES[(THEMES.indexOf(cur()) + 1) % 3]; btn.title = "Тема: " + NAMES[cur()] + " — натисніть для «" + NAMES[n] + "»"; btn.setAttribute("aria-label", btn.title); }
  function mount() {
    if (document.querySelector(".hrc-theme")) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "hrc-theme"; btn.innerHTML = ICON;
    const host = document.querySelector(".topnav-cta") || document.querySelector(".app-topbar");
    if (host) { host.style.display = host.style.display || "flex"; host.style.alignItems = "center"; host.style.gap = host.style.gap || "10px"; host.appendChild(btn); }
    else { btn.classList.add("floating"); document.body.appendChild(btn); }
    title(btn);
    btn.addEventListener("click", () => {
      const n = THEMES[(THEMES.indexOf(cur()) + 1) % 3];
      root.classList.add("theme-switching"); setTimeout(() => root.classList.remove("theme-switching"), 450);
      root.setAttribute("data-theme", n); try { localStorage.setItem("hrc_theme", n); } catch (e) {}
      title(btn);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
