// Showcase mode: this public copy of Hael's homepage has no server.
// Sign-up, login and the dashboard are turned off; the real app runs on Brandon's own computer.
(() => {
  const PORTFOLIO = 'https://brandon-lee-portfolio.onrender.com/#projects';
  // Public plan list, copied from Hael's /api/pricing (no account or private data)
  const PRICING = {"plans":[{"id":"starter","name":"Starter","price":19,"credits":600,"blurb":"One company on autopilot","yearlyPrice":228,"yearlyCredits":7200},{"id":"growth","name":"Growth","price":49,"credits":2000,"blurb":"A few companies, working daily","featured":true,"yearlyPrice":588,"yearlyCredits":24000},{"id":"scale","name":"Scale","price":149,"credits":7000,"blurb":"A portfolio of companies","yearlyPrice":1788,"yearlyCredits":84000}],"packs":[{"id":"small","name":"250 credits","price":10,"credits":250},{"id":"large","name":"1,500 credits","price":49,"credits":1500}],"costs":{"plan":2,"chat":1,"task":5,"engineering":10,"research":15,"ideas":2,"photo":1,"cost":2,"review":5},"freeCredits":0};
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, opts) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.startsWith('/api/')) {
      const body = url.startsWith('/api/pricing') ? PRICING : { user: null, canSignUp: false, freeCredits: 0 };
      return Promise.resolve(new Response(JSON.stringify(body),
        { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return realFetch(input, opts);
  };

  const css = document.createElement('style');
  css.textContent = `
    #cookie-note{display:none!important}
    .showcase-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;display:flex;gap:12px;align-items:center;
      max-width:calc(100% - 24px);padding:10px 16px;border-radius:999px;background:rgba(10,12,10,.88);border:1px solid rgba(212,175,55,.45);
      color:#f1ead2;font:500 14px/1.3 "DM Sans",system-ui,sans-serif;backdrop-filter:blur(8px);box-shadow:0 8px 30px rgba(0,0,0,.4)}
    .showcase-bar a{color:#e9c46a;font-weight:700;text-decoration:none;white-space:nowrap}
    .showcase-bar a:hover{text-decoration:underline}
    .showcase-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:10000;padding:14px 18px;border-radius:14px;max-width:min(460px,calc(100% - 24px));
      background:#0f140f;border:1px solid rgba(52,211,153,.5);color:#eaf7ef;font:500 15px/1.45 "DM Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5)}
    @media (max-width:560px){.showcase-bar{font-size:13px;border-radius:16px;flex-direction:column;gap:4px;text-align:center}}`;
  document.head.appendChild(css);

  const bar = document.createElement('div');
  bar.className = 'showcase-bar';
  bar.setAttribute('role', 'note');
  bar.innerHTML = `<span>Live showcase of Hael by Brandon Lee. Sign-up is off; the app runs locally.</span><a href="${PORTFOLIO}">See the portfolio →</a>`;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(bar));

  let toastTimer;
  function note() {
    let t = document.querySelector('.showcase-toast');
    if (!t) { t = document.createElement('div'); t.className = 'showcase-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = 'This is a public showcase of Hael\u2019s homepage. Accounts and the agent dashboard run on Brandon\u2019s own computer, so sign-up is turned off here.';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 5000);
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-auth], a[href="/app"], a[href="/privacy"], a[href="/terms"], a[href="/refunds"], a[href="/cookies"]');
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation(); note();
  }, true);
})();
