// "Ask Masters": website chat. Answers stream from the Masters assistant server (Railway), which holds the OpenRouter key
// and the verified-facts prompt. Nothing here can change what the assistant knows. Conversation is kept for this tab only.
(() => {
  const d = document, box = d.querySelector('.assist'); if (!box) return;
  const API = box.dataset.api, BASE = (box.dataset.base || '/').replace(/\/?$/, '/');
  const panel = box.querySelector('.assist-panel'), log = box.querySelector('.assist-log'), form = box.querySelector('.assist-form'), q = form.querySelector('textarea');
  const chips = box.querySelector('.assist-chips'), fab = box.querySelector('.assist-fab'), openers = [fab, ...d.querySelectorAll('[data-assist]')].filter(Boolean);
  const phone = '203-265-4434', tel = 'tel:+12032654434';
  const HELLO = `Hi! I can answer questions about Masters' heating and air conditioning services and how we work. If I don't know something, I'll say so and point you to the team at ${phone}.`;
  const SUGGEST = ['Are you open now?', 'Do you serve my town?', 'Do you give free estimates?', 'My heat stopped working', 'Do I need a maintenance contract?'];
  let msgs = []; try { msgs = JSON.parse(sessionStorage.getItem('masters-chat') || '[]'); } catch (e) {}
  const save = () => { try { sessionStorage.setItem('masters-chat', JSON.stringify(msgs.slice(-20))); } catch (e) {} };

  // safe, small formatter: escape everything, then add bold, lists, and links for the phone and site pages
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const links = s => s
    .replace(/\(?203\)?[ -.]265[-.]4434/g, m => `<a href="${tel}">${m}</a>`)
    .replace(/\bContact page\b/g, `<a href="${BASE}contact/">Contact page</a>`)
    .replace(/\bServices page\b/g, `<a href="${BASE}services/">Services page</a>`);
  const fmt = t => { const lines = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n'); let html = '', list = null;
    for (const raw of lines) { const l = raw.trim(); const m = l.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
      if (m) { const tag = /^\d/.test(l) ? 'ol' : 'ul'; if (list !== tag) { if (list) html += `</${list}>`; html += `<${tag}>`; list = tag; } html += `<li>${links(m[1])}</li>`; continue; }
      if (list) { html += `</${list}>`; list = null; } if (l) html += `<p>${links(l)}</p>`; }
    if (list) html += `</${list}>`; return html; };

  const bubble = (role, text) => { const el = d.createElement('div'); el.className = 'am ' + role; el.innerHTML = role === 'user' ? `<p>${esc(text)}</p>` : fmt(text); log.appendChild(el); log.scrollTop = log.scrollHeight; return el; };
  const renderAll = () => { log.replaceChildren(); bubble('bot', HELLO); msgs.forEach(m => bubble(m.role === 'user' ? 'user' : 'bot', m.content)); chips.hidden = msgs.length > 0; };
  SUGGEST.forEach(s => { const b = d.createElement('button'); b.type = 'button'; b.textContent = s; b.addEventListener('click', () => ask(s)); chips.appendChild(b); });

  let busy = false;
  async function ask(text) {
    text = text.trim(); if (!text || busy) return; busy = true; chips.hidden = true; form.classList.add('busy');
    msgs.push({ role: 'user', content: text }); bubble('user', text); save();
    const out = bubble('bot', ''); out.classList.add('typing'); out.innerHTML = '<span class="dots" aria-label="Typing"><i></i><i></i><i></i></span>';
    let got = '';
    try {
      const r = await fetch(API + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs }) });
      if (!r.ok) { let t = ''; try { t = (await r.json()).text; } catch (e) {} throw new Error(t || 'HTTP ' + r.status); }
      const rd = r.body.getReader(), dec = new TextDecoder();
      for (;;) { const { done, value } = await rd.read(); if (done) break; got += dec.decode(value, { stream: true });
        const cut = got.lastIndexOf('\u001e'); if (cut >= 0) got = got.slice(cut + 1); // the assistant looked something up: replace the half-answer
        if (!got.trim()) { out.classList.add('typing'); out.innerHTML = '<span class="dots" aria-label="Looking that up"><i></i><i></i><i></i></span>'; continue; }
        out.classList.remove('typing'); out.innerHTML = fmt(got); log.scrollTop = log.scrollHeight; }
    } catch (e) { got = (e && e.message && !/^HTTP|Failed to fetch|NetworkError|Load failed/i.test(e.message)) ? e.message : `I can't reach the assistant right now. Please call the team at ${phone}.`; }
    if (!got.trim()) got = `Sorry, I don't have an answer for that. Please call the team at ${phone}.`;
    out.classList.remove('typing'); out.innerHTML = fmt(got); msgs.push({ role: 'assistant', content: got }); save();
    busy = false; form.classList.remove('busy'); log.scrollTop = log.scrollHeight;
  }
  form.addEventListener('submit', e => { e.preventDefault(); const t = q.value; q.value = ''; grow(); ask(t); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  const grow = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 120) + 'px'; }; q.addEventListener('input', grow);

  // open the connection to the assistant as soon as someone shows interest, so the first answer doesn't wait for a handshake
  let warmed = 0; const warm = () => { if (Date.now() - warmed < 60000) return; warmed = Date.now(); fetch(API + '/health', { mode: 'cors' }).catch(() => {}); };
  openers.forEach(o => ['pointerenter', 'touchstart', 'focus'].forEach(t => o.addEventListener(t, warm, { passive: true })));
  let lastFocus = null; const phoneW = matchMedia('(max-width: 809.98px)');
  const setOpen = on => { panel.hidden = !on; box.classList.toggle('open', on); d.body.classList.toggle('assist-on', on && phoneW.matches);
    openers.forEach(o => o.setAttribute('aria-expanded', on));
    if (on) { warm(); lastFocus = d.activeElement; if (!log.childElementCount) renderAll(); setTimeout(() => q.focus({ preventScroll: true }), 60); log.scrollTop = log.scrollHeight; } else if (lastFocus) lastFocus.focus(); };
  openers.forEach(o => o.addEventListener('click', e => { e.preventDefault(); setOpen(panel.hidden); }));
  box.querySelector('.assist-x').addEventListener('click', () => setOpen(false));
  d.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });
  // a link inside the panel that leads to a page section (Request a visit) closes the panel so the section is in view
  box.querySelectorAll('.assist-acts a:not([href^="tel:"])').forEach(a => a.addEventListener('click', () => setOpen(false)));

  // the floating button appears once the first screen has scrolled away (no pop-ups on the first screen)
  const first = d.querySelector('.hero, .ab-top, .ihero h1');
  if (first && fab) new IntersectionObserver(es => es.forEach(en => fab.classList.toggle('show', !en.isIntersecting)), { rootMargin: '-80px 0px 0px 0px' }).observe(first); else if (fab) fab.classList.add('show');

  // never over Call or Request a visit: while one of those buttons scrolls through the button's corner, the chat button steps aside.
  // (An observer on that corner only, so nothing runs on scroll.)
  if (fab) { const cta = [...d.querySelectorAll('main a[href^="tel:"], main a[href*="#book"], main button[type=submit]')]; let yo = null; const inZone = new Set();
    const zone = () => { if (yo) yo.disconnect(); inZone.clear(); fab.classList.remove('yield'); const cs = getComputedStyle(fab), W = d.documentElement.clientWidth, H = innerHeight, pad = 12;
      const w = fab.offsetWidth + parseFloat(cs.right) + pad, h = fab.offsetHeight + parseFloat(cs.bottom) + pad + 12; // +12: the button's own rise as it appears
      yo = new IntersectionObserver(es => { es.forEach(en => en.isIntersecting ? inZone.add(en.target) : inZone.delete(en.target)); fab.classList.toggle('yield', inZone.size > 0); },
        { rootMargin: `${-Math.max(0, H - h)}px 0px 0px ${-Math.max(0, W - w)}px` }); cta.forEach(a => yo.observe(a)); };
    let rz = 0; zone(); addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(zone, 200); }); }
})();
