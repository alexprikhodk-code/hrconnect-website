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
  const params = new URLSearchParams(window.location.search);
  const classic = params.get('classic') === '1';
  const host = window.location.hostname;
  const direct = host === 'hrconnect.proai.com.ua' || host === 'hrconnect-website.vercel.app';
  if (direct && !classic) return signInWithGoogleDirect(redirectAfter);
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
    <defs><linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12203A"/><stop offset="1" stop-color="#070B16"/></linearGradient><linearGradient id="${id}n" gradientUnits="userSpaceOnUse" x1="8" y1="12" x2="56" y2="54"><stop offset="0" stop-color="#22D3EE"/><stop offset=".5" stop-color="#38BDF8"/><stop offset="1" stop-color="#9B82FF"/></linearGradient></defs>
    <rect width="64" height="64" rx="16" fill="url(#${id}p)"/>
    <g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v24M27 20v24M12 32h15M37 44V20h8a6.7 6.7 0 0 1 0 13.4h-8M45 33.4L52 44"/></g>
    <rect x="2.5" y="2.5" width="59" height="59" rx="13.5" fill="none" stroke="url(#${id}n)" stroke-width="5"/>
  </svg>`;
}


/* ===== Theme menu: dark (brand) / light / aurora / pearl ===== */
(function () {
  const THEMES = [["dark", "Неон", "#05070f"], ["light", "Світла", "#f5f8fc"], ["aurora", "Аврора", "#13061f"], ["pearl", "Перлина", "#f5f0fb"]];
  const root = document.documentElement;
  const cur = () => { const t = root.getAttribute("data-theme"); return THEMES.some(x => x[0] === t) ? t : "light"; };
  function apply(name) {
    root.setAttribute("data-theme", name);
    try { localStorage.setItem("hrc_theme", name); } catch (e) {}
    sync();
  }
  function sync() {
    const t = THEMES.find(x => x[0] === cur());
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t[2];
    const btn = document.querySelector(".hrc-theme"); if (!btn) return;
    btn.firstElementChild.className = "hrc-dot " + t[0];
    btn.title = "Тема: " + t[1]; btn.setAttribute("aria-label", "Змінити тему, зараз «" + t[1] + "»");
    document.querySelectorAll(".hrc-menu button").forEach(b => b.setAttribute("aria-checked", String(b.dataset.t === t[0])));
  }
  // the new theme spreads as a circle from the button
  function change(name, btn) {
    if (name === cur()) return;
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("theme-switching"); setTimeout(() => root.classList.remove("theme-switching"), 450);
      return apply(name);
    }
    const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("theme-vt");
    let done = false;
    const vt = document.startViewTransition(() => { done = true; apply(name); });
    setTimeout(() => { if (!done) vt.skipTransition(); }, 200);
    vt.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    vt.finished.catch(() => {}).finally(() => root.classList.remove("theme-vt"));
  }
  function mount() {
    if (document.querySelector(".hrc-theme")) return;
    const wrap = document.createElement("div"); wrap.className = "hrc-theme-wrap";
    wrap.innerHTML = '<button type="button" class="hrc-theme" aria-haspopup="menu" aria-expanded="false"><span class="hrc-dot"></span></button><div class="hrc-menu" role="menu">' +
      THEMES.map(t => `<button type="button" role="menuitemradio" data-t="${t[0]}"><span class="hrc-dot ${t[0]}"></span>${t[1]}</button>`).join("") + "</div>";
    const host = document.querySelector(".topnav-cta") || document.querySelector(".app-topbar");
    if (host) { host.style.display = host.style.display || "flex"; host.style.alignItems = "center"; host.style.gap = host.style.gap || "10px"; host.appendChild(wrap); }
    else { wrap.classList.add("floating"); document.body.appendChild(wrap); }
    const btn = wrap.firstElementChild, menu = wrap.lastElementChild;
    const open = v => { menu.classList.toggle("open", v); btn.setAttribute("aria-expanded", String(v)); };
    btn.addEventListener("click", () => open(!menu.classList.contains("open")));
    menu.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { open(false); change(b.dataset.t, btn); } });
    document.addEventListener("click", e => { if (!wrap.contains(e.target)) open(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && menu.classList.contains("open")) { open(false); btn.focus(); } });
    sync();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
