// Hael homepage: 3D "agent core" (canvas, hand-rolled 3D projection, no libraries),
// typed activity terminal, scroll reveals, 3D tilt cards and the login / sign-up dialog.
const $ = (s, el = document) => el.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// 3D agent core
// ---------------------------------------------------------------------------
const canvas = $('#core');
const ctx = canvas.getContext('2d');
const AGENTS = [
  { name: 'ENGINEERING', color: [52, 211, 153] },
  { name: 'SOCIAL', color: [233, 207, 122] },
  { name: 'OUTREACH', color: [245, 222, 179] },
  { name: 'SUPPORT', color: [110, 231, 183] },
  { name: 'ADS', color: [212, 175, 55] },
  { name: 'STRATEGY', color: [244, 239, 227] },
];

// Points spread evenly over a sphere (Fibonacci lattice).
const N = 460;
const points = [];
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N; i++) {
  const y = 1 - (i / (N - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const th = golden * i;
  points.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, glow: 0 });
}
// Connect each point to its nearest neighbours: a fixed mesh, computed once.
const edges = [];
for (let i = 0; i < N; i++) {
  const d = [];
  for (let j = 0; j < N; j++) if (j !== i) {
    const a = points[i], b = points[j];
    d.push([(a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2, j]);
  }
  d.sort((p, q) => p[0] - q[0]);
  for (const [, j] of d.slice(0, 3)) if (i < j) edges.push([i, j]);
}

// Agents orbit on tilted rings and fire data packets into the core.
const satellites = AGENTS.map((a, i) => ({ ...a, phase: (i / AGENTS.length) * Math.PI * 2, tilt: 0.5 + (i % 3) * 0.35, radius: 1.42 + (i % 2) * 0.18, speed: 0.22 + (i % 3) * 0.05 }));
const packets = [];
let nextPacket = 0;

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
addEventListener('resize', resize);

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; });
let scrollY0 = 0;
addEventListener('scroll', () => { scrollY0 = scrollY; }, { passive: true });

function satPos(s, t) {
  const a = s.phase + t * s.speed;
  // circle in the XZ plane, then tilted around the X axis
  const x = Math.cos(a) * s.radius, z = Math.sin(a) * s.radius;
  return { x, y: z * Math.sin(s.tilt) * 0.6, z: z * Math.cos(s.tilt) };
}

function frame(ms) {
  const t = ms / 1000;
  mouse.x += (mouse.tx - mouse.x) * 0.05;
  mouse.y += (mouse.ty - mouse.y) * 0.05;
  ctx.clearRect(0, 0, W, H);

  const mobile = W < 900;
  const cx = mobile ? W * 0.5 : W * 0.72;
  const cy = mobile ? Math.min(H * 0.3, 300) : H * 0.5;
  // Sized so the globe and its orbits stay in the right-hand part of the hero.
  const size = mobile ? Math.min(W * 0.32, 220) : Math.min(W * 0.2, H * 0.34, 340);
  const yaw = t * 0.18 + mouse.x * 0.8 + scrollY0 * 0.0015;
  const pitch = 0.32 + mouse.y * 0.35;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const camera = 4.2;
  const project = (p) => {
    // rotate around Y (yaw), then X (pitch), then perspective-divide
    const x1 = p.x * cyw - p.z * syw, z1 = p.x * syw + p.z * cyw;
    const y2 = p.y * cp - z1 * sp, z2 = p.y * sp + z1 * cp;
    const f = camera / (camera + z2);
    return { x: cx + x1 * size * f, y: cy + y2 * size * f, z: z2, f };
  };

  // Perspective grid floor, sliding towards the viewer.
  ctx.lineWidth = 1;
  const floorY = 1.9, span = 6, steps = 14, slide = (t * 0.25) % (span / steps * 2);
  for (let i = 0; i <= steps; i++) {
    const z = -span + (i / steps) * span * 2 - slide;
    const a = project({ x: -span, y: floorY, z }), b = project({ x: span, y: floorY, z });
    const alpha = Math.max(0, Math.min(1, (1 - Math.abs(z) / span))) * 0.18;
    ctx.strokeStyle = `rgba(212, 175, 55, ${alpha})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i <= steps; i++) {
    const x = -span + (i / steps) * span * 2;
    const a = project({ x, y: floorY, z: -span }), b = project({ x, y: floorY, z: span });
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.07)';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // Core: a breathing mesh sphere.
  const breathe = 1 + Math.sin(t * 1.4) * 0.015;
  const proj = points.map((p) => project({ x: p.x * breathe, y: p.y * breathe, z: p.z * breathe }));
  for (const [i, j] of edges) {
    const a = proj[i], b = proj[j];
    const depth = (2 - (a.z + b.z) / 2) / 3; // nearer = brighter
    const glow = Math.max(points[i].glow, points[j].glow);
    ctx.strokeStyle = glow > 0.05 ? `rgba(52, 211, 153, ${0.15 + glow * 0.8})` : `rgba(212, 175, 55, ${0.05 + depth * 0.16})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i < N; i++) {
    const p = proj[i], pt = points[i];
    const depth = (2 - p.z) / 3;
    const r = (0.9 + depth * 1.3 + pt.glow * 2.5) * p.f;
    const mix = Math.min(1, depth * 0.6 + pt.glow);
    ctx.fillStyle = `rgba(${Math.round(212 + (52 - 212) * mix)}, ${Math.round(175 + (211 - 175) * mix)}, ${Math.round(55 + (153 - 55) * mix)}, ${0.25 + depth * 0.6 + pt.glow * 0.4})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    pt.glow *= 0.94;
  }
  // Inner glow
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 1.2);
  g.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
  g.addColorStop(1, 'rgba(212, 175, 55, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, size * 1.2, 0, Math.PI * 2); ctx.fill();

  // Orbit rings + agents
  for (const s of satellites) {
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.10)';
    ctx.beginPath();
    for (let k = 0; k <= 64; k++) {
      const q = project(satPos({ ...s, phase: (k / 64) * Math.PI * 2, speed: 0 }, 0));
      k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
    }
    ctx.stroke();
  }
  // Packets: fly from an agent to a point on the core, then light it up.
  if (t > nextPacket) {
    const s = satellites[Math.floor(Math.random() * satellites.length)];
    packets.push({ s, target: Math.floor(Math.random() * N), born: t });
    nextPacket = t + 0.35 + Math.random() * 0.5;
  }
  for (let k = packets.length - 1; k >= 0; k--) {
    const pk = packets[k];
    const u = (t - pk.born) / 1.1;
    if (u >= 1) { points[pk.target].glow = 1; packets.splice(k, 1); continue; }
    const from = satPos(pk.s, pk.born), to = points[pk.target];
    const e = u * u * (3 - 2 * u);
    const lift = Math.sin(e * Math.PI) * 0.35;
    const pos = project({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - lift, z: from.z + (to.z - from.z) * e });
    const [r, gg, b] = pk.s.color;
    ctx.fillStyle = `rgba(${r}, ${gg}, ${b}, 0.95)`;
    ctx.shadowColor = `rgb(${r}, ${gg}, ${b})`; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, 2.6 * pos.f, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (const s of satellites) {
    const p = project(satPos(s, t));
    const [r, gg, b] = s.color;
    const alpha = 0.45 + ((2.5 - p.z) / 5) * 0.55;
    ctx.fillStyle = `rgba(${r}, ${gg}, ${b}, ${alpha})`;
    ctx.shadowColor = `rgb(${r}, ${gg}, ${b})`; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 * p.f, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    if (!mobile) { ctx.fillStyle = `rgba(244, 239, 227, ${alpha * 0.75})`; ctx.fillText(s.name, p.x, p.y - 12 * p.f); }
  }
}

// Run only while the hero is on screen and the tab is visible; one still frame for reduced motion.
let running = false, visible = true;
function loop(ms) { if (!running) return; frame(ms); requestAnimationFrame(loop); }
function updateRunning() {
  const should = visible && !document.hidden && !reduceMotion;
  if (should && !running) { running = true; requestAnimationFrame(loop); }
  if (!should) running = false;
}
if (reduceMotion) frame(4000);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; updateRunning(); }).observe(canvas);
document.addEventListener('visibilitychange', updateRunning);
addEventListener('resize', () => { if (reduceMotion) frame(4000); });
updateRunning();

// ---------------------------------------------------------------------------
// Typed activity terminal
// ---------------------------------------------------------------------------
const SCRIPT = [
  ['plan', 'Planning next moves for Lumen Notes…'],
  ['plan', 'Queued 3 tasks: landing page, launch post, nurse interviews'],
  ['start', 'Started: Build the landing page'],
  ['step', '  Design system: Minimalism & Swiss Style · Inter'],
  ['step', '  Saved index.html, style.css, main.js'],
  ['done', 'Published 3 files to /lumen-notes/'],
  ['start', 'Started: Write the launch post'],
  ['step', '  Checked numbers: 0 sign-ups, so no made-up claims'],
  ['done', 'Drafted a post. Waiting for your OK'],
  ['done', 'New waitlist sign-up (1 total)'],
  ['start', 'Started: Email 20 nurses for interviews'],
  ['done', 'Drafted an email. Waiting for your OK'],
];
const term = $('#term');
const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
function addLine(kind, text, typed) {
  const li = document.createElement('li');
  li.className = `k-${kind}`;
  li.innerHTML = `<time>${stamp()}</time><span></span>`;
  term.append(li);
  while (term.children.length > 9) term.firstElementChild.remove();
  const span = li.querySelector('span');
  if (!typed) { span.textContent = text; return Promise.resolve(); }
  return new Promise((resolve) => {
    let i = 0;
    const caret = document.createElement('i');
    caret.className = 'caret';
    li.append(caret);
    const tick = () => {
      span.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(tick, 14 + Math.random() * 22);
      else { caret.remove(); resolve(); }
    };
    tick();
  });
}
(async () => {
  if (reduceMotion) { SCRIPT.slice(-9).forEach(([k, t]) => addLine(k, t, false)); return; }
  // Start with a few lines already there, so the terminal never looks empty.
  for (const [k, t] of SCRIPT.slice(0, 5)) await addLine(k, t, false);
  for (let i = 5; ; i = (i + 1) % SCRIPT.length) {
    await addLine(SCRIPT[i][0], SCRIPT[i][1], true);
    await new Promise((r) => setTimeout(r, 500 + Math.random() * 700));
  }
})();

// ---------------------------------------------------------------------------
// Scroll reveal, nav state, 3D tilt cards
// ---------------------------------------------------------------------------
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 80}ms`; io.observe(el); });
const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 20), { passive: true });

if (!reduceMotion && matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.transform = `rotateY(${(px - 0.5) * 14}deg) rotateX(${(0.5 - py) * 12}deg) translateZ(0)`;
      card.style.setProperty('--mx', `${px * 100}%`);
      card.style.setProperty('--my', `${py * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}

// ---------------------------------------------------------------------------
// Account: log in, create the owner account, log out
// ---------------------------------------------------------------------------
const dialog = $('#auth');
let me = { user: null, canSignUp: false };

async function api(path, body) {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { field: data.field });
  return data;
}

function showTab(which) {
  const signedIn = Boolean(me.user);
  $('#signed-in').hidden = !signedIn;
  $('.auth-tabs').hidden = signedIn;
  $('#form-login').hidden = signedIn || which !== 'login';
  $('#form-signup').hidden = signedIn || which !== 'signup';
  $('#tab-login').setAttribute('aria-selected', String(which === 'login'));
  $('#tab-signup').setAttribute('aria-selected', String(which === 'signup'));
}

function openAuth(which) {
  if (me.user && which !== 'manage') { location.href = '/app'; return; }
  if (which === 'signup' && !me.canSignUp) which = 'login';
  showTab(which === 'manage' ? 'login' : which);
  if (!dialog.open) dialog.showModal();
  const first = me.user ? $('#signed-in a') : $(`#form-${which === 'signup' ? 'signup' : 'login'} input`);
  first?.focus();
}

function renderNav() {
  const box = $('#nav-actions');
  if (me.user) {
    box.innerHTML = `<button class="btn btn-ghost" data-auth="manage">${escapeHtml(me.user.name)}</button><a class="btn btn-primary" href="/app">Open dashboard</a>`;
    $('#hero-cta').firstChild.textContent = 'Open dashboard ';
    $('#me-name').textContent = me.user.name;
  } else {
    box.innerHTML = me.canSignUp
      ? `<button class="btn btn-ghost" data-auth="login">Log in</button><button class="btn btn-primary" data-auth="signup">Get started</button>`
      : `<button class="btn btn-primary" data-auth="login">Log in</button>`;
  }
  const signupTab = $('#tab-signup');
  signupTab.disabled = !me.canSignUp;
  signupTab.title = me.canSignUp ? '' : 'This Hael already has its owner account';
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-auth]');
  if (trigger) { e.preventDefault(); openAuth(trigger.dataset.auth); }
});
$('#auth-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // click outside the card
$('#tab-login').addEventListener('click', () => { showTab('login'); $('#form-login input').focus(); });
$('#tab-signup').addEventListener('click', () => { if (me.canSignUp) { showTab('signup'); $('#form-signup input').focus(); } });
// Arrow keys move between the two tabs.
$('.auth-tabs').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || !me.canSignUp) return;
  const toSignup = $('#tab-login').getAttribute('aria-selected') === 'true';
  showTab(toSignup ? 'signup' : 'login');
  $(toSignup ? '#tab-signup' : '#tab-login').focus();
});

function clearErrors(form) {
  form.querySelectorAll('.error').forEach((el) => { el.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
}
function fieldError(form, field, message) {
  const input = form.querySelector(`[name="${field}"]`);
  const slot = form.querySelector(`[data-for="${field}"]`);
  if (input) input.setAttribute('aria-invalid', 'true');
  if (slot) slot.textContent = message;
  input?.focus();
}

async function submitForm(form, url, fields, generalErr) {
  clearErrors(form);
  const btn = form.querySelector('button.btn-primary');
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'One moment…';
  try {
    await api(url, Object.fromEntries(fields.map((f) => [f, form[f].type === 'checkbox' ? form[f].checked : form[f].value])));
    location.href = '/app'; // straight into the dashboard
  } catch (err) {
    if (err.field && form.querySelector(`[data-for="${err.field}"]`)) fieldError(form, err.field, err.message);
    else { $(generalErr).textContent = err.message; form.querySelector('input')?.focus(); }
  } finally { btn.disabled = false; btn.textContent = label; }
}

$('#form-login').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  if (!f.email.value.trim() || !f.password.value) { $('#login-err').textContent = 'Enter your email and password.'; return; }
  submitForm(f, '/api/auth/login', ['email', 'password'], '#login-err');
});
$('#form-signup').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  clearErrors(f);
  if (!f.name.value.trim()) return fieldError(f, 'name', 'Enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.value.trim())) return fieldError(f, 'email', 'Enter a valid email address.');
  if (f.password.value.length < 10) return fieldError(f, 'password', 'Use at least 10 characters.');
  if (!f.agree.checked) return fieldError(f, 'agree', 'Please agree to the Terms and Privacy policy.');
  if (!f.adult.checked) return fieldError(f, 'adult', 'You must be 18 or older to use Hael.');
  f.ref.value = localStorage.getItem('hael-ref') || '';
  submitForm(f, '/api/auth/signup', ['name', 'email', 'password', 'agree', 'adult', 'ref'], '#signup-err');
});

// Cookie notice: Hael only sets one essential login cookie, so this informs rather than asks.
if (!localStorage.getItem('hael-cookie-note')) {
  $('#cookie-note').hidden = false;
  $('#cookie-ok').addEventListener('click', () => { localStorage.setItem('hael-cookie-note', '1'); $('#cookie-note').hidden = true; });
}
$('#logout').addEventListener('click', async () => {
  await api('/api/auth/logout', {}).catch(() => {});
  me.user = null;
  dialog.close();
  await loadMe();
});

async function loadMe() {
  try { me = await api('/api/auth/me'); } catch { /* offline: keep defaults */ }
  renderNav();
  const params = new URLSearchParams(location.search);
  // Coming from the dashboard (logged out) means logging back in; #login is a direct link to the form.
  if (params.get('next') === 'app') openAuth('login');
  else if (location.hash === '#login') openAuth(me.canSignUp ? 'signup' : 'login');
}
loadMe();

// ---------------------------------------------------------------------------
// Pricing, from the same plan list the server bills with
// ---------------------------------------------------------------------------
(async () => {
  let p;
  try { p = await api('/api/pricing'); } catch { return; }
  const n = (x) => Number(x).toLocaleString('en-US');
  $('#pricing-lede').textContent = `Choose a plan, and your agents get credits to spend as they work. Unused credits roll over; top up any time with a credit pack.`;
  const draw = (yearly) => {
    $('#price-cards').innerHTML = p.plans.map((pl) => `<article class="price ${pl.featured ? 'featured' : ''}">
    ${pl.featured ? '<span class="tag">Most popular</span>' : ''}
    <h3>${escapeHtml(pl.name)}</h3>
    <div class="amount">$${n(yearly ? pl.yearlyPrice : pl.price)}<small> / ${yearly ? 'yr' : 'mo'}</small></div>
    <div class="credits">${yearly ? `${n(pl.yearlyCredits)} credits a year` : `${n(pl.credits)} credits a month`}</div>
    ${yearly ? `<div class="saving">Billed once a year · all credits up front</div>` : ''}
    <p>${escapeHtml(pl.blurb)}.</p>
    <button class="btn ${pl.featured ? 'btn-primary' : 'btn-ghost'}" data-auth="signup">Get ${escapeHtml(pl.name)}</button>
  </article>`).join('');
    document.querySelectorAll('#price-toggle [data-interval]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.interval === 'year') === yearly)));
  };
  draw(false);
  $('#price-toggle').addEventListener('click', (e) => { const b = e.target.closest('[data-interval]'); if (b) draw(b.dataset.interval === 'year'); });
  const c = p.costs;
  $('#cost-strip').innerHTML = `<span>Website build or change <b>${c.engineering}</b></span><span>Post, email or other task <b>${c.task}</b></span><span>Planning round <b>${c.plan}</b></span><span>Chat reply <b>${c.chat}</b></span><span>Product research <b>${c.research}</b></span><span>Business ideas <b>${c.ideas}</b></span><span>AI product photo <b>${c.photo}</b></span><span>Credit packs from <b>$${Math.min(...p.packs.map((x) => x.price))}</b></span>`;
})();

// Referral (?ref=) and team invite (?team=) links: remember them through sign-up or log-in.
{
  const q = new URLSearchParams(location.search);
  if (q.get('ref')) localStorage.setItem('hael-ref', q.get('ref').slice(0, 20));
  if (q.get('team')) localStorage.setItem('hael-team', q.get('team').slice(0, 40));
  if (q.get('ref') || q.get('team')) history.replaceState(null, '', location.pathname + location.hash);
  if (localStorage.getItem('hael-team')) {
    const n = document.getElementById('invite-note');
    n.hidden = false;
    n.textContent = 'You’ve been invited to join a team on Hael. Create an account or log in to join it.';
  }
}
