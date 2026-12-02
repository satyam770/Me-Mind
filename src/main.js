import './style.css';
import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const NATIVE = Capacitor.isNativePlatform();
const COLORS = { red: '#e5484d', orange: '#f76b15', yellow: '#ffc53d', green: '#30a46c', teal: '#12a594', blue: '#0090ff', purple: '#8e4ec6', pink: '#e93d82', brown: '#a07553', black: '#1c1c1f', white: '#f2f1ec', grey: '#8b8d98' };
const KINDS = [['all', 'All'], ['note', 'Notes'], ['link', 'Links'], ['image', 'Images'], ['quote', 'Quotes']];
const CFG_KEY = 'orbit.supabase';

let sb = null, user = null, items = [], urls = {}, kind = 'all', color = '', query = '', openId = null, pollTimer = null;

/* ---------------- config ---------------- */
function getCfg() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL, envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (envUrl && envKey) return { url: envUrl, key: envKey };
  try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch { return null; }
}
function show(id) { for (const s of ['setup', 'auth', 'sharing', 'app']) $('#' + s).hidden = s !== id; }
function status(t) { $('#status').textContent = t || ''; }

/* ---------------- colour from images ---------------- */
function nameOf(r, g, b) {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn, s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < .16) return 'black'; if (l > .9 && s < .35) return 'white'; if (s < .16) return 'grey';
  let h = 0; const R = r / 255, G = g / 255, B = b / 255;
  if (mx === R) h = ((G - B) / d) % 6; else if (mx === G) h = (B - R) / d + 2; else h = (R - G) / d + 4;
  h *= 60; if (h < 0) h += 360;
  if (h >= 15 && h < 45 && l < .42) return 'brown';
  if (h < 15 || h >= 345) return 'red'; if (h < 40) return 'orange'; if (h < 65) return 'yellow'; if (h < 160) return 'green';
  if (h < 195) return 'teal'; if (h < 255) return 'blue'; if (h < 290) return 'purple'; return 'pink';
}
function analyse(img) {
  const c = document.createElement('canvas'), w = 48, h = Math.max(1, Math.round(48 * img.naturalHeight / img.naturalWidth));
  c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, bins = {};
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = nameOf(d[i], d[i + 1], d[i + 2]), b = bins[k] || (bins[k] = { n: 0, c: 0, r: 0, g: 0, b: 0 });
    b.n += (k === 'white' || k === 'grey' || k === 'black') ? .55 : 1; b.c++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
  }
  const top = Object.entries(bins).sort((a, z) => z[1].n - a[1].n)[0];
  if (!top) return { color_name: 'grey', color: '#8b8d98' };
  const [k, b] = top;
  return { color_name: k, color: '#' + [b.r, b.g, b.b].map(v => Math.round(v / b.c).toString(16).padStart(2, '0')).join('') };
}
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function shrink(blob, max = 1600) {
  const u = URL.createObjectURL(blob), img = await loadImg(u), sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
  const out = await new Promise(r => c.toBlob(r, 'image/jpeg', .84));
  return { blob: out, ...analyse(img) };
}

/* ---------------- data ---------------- */
async function load() {
  const { data, error } = await sb.from('items').select('*').order('created_at', { ascending: false }).limit(2000);
  if (error) { status('Could not load: ' + error.message); return; }
  items = data; await signAll(); render(); schedulePoll();
}
async function signAll() {
  const need = items.map(i => i.img_path).filter(p => p && !urls[p]);
  for (let i = 0; i < need.length; i += 100) {
    const { data } = await sb.storage.from('media').createSignedUrls(need.slice(i, i + 100), 60 * 60 * 24 * 7);
    (data || []).forEach(d => { if (d.signedUrl) urls[d.path] = d.signedUrl; });
  }
}
function enrich(id) {
  // Fire-and-forget: the server finishes the work even if this app closes.
  return sb.functions.invoke('enrich', { body: { id } }).catch(() => {});
}
function schedulePoll() {
  clearTimeout(pollTimer);
  if (!items.some(i => !i.enriched && Date.now() - new Date(i.created_at) < 120000)) return;
  pollTimer = setTimeout(async () => {
    const ids = items.filter(i => !i.enriched).map(i => i.id);
    const { data } = await sb.from('items').select('*').in('id', ids);
    (data || []).forEach(n => { const k = items.findIndex(i => i.id === n.id); if (k > -1) items[k] = n; });
    await signAll(); render(); schedulePoll();
  }, 3000);
}
async function insert(row) {
  const { data, error } = await sb.from('items').insert(row).select().single();
  if (error) throw error;
  return data;
}
async function update(id, patch) {
  const k = items.findIndex(i => i.id === id); if (k > -1) items[k] = { ...items[k], ...patch };
  render();
  const { error } = await sb.from('items').update(patch).eq('id', id);
  if (error) status('Could not save: ' + error.message);
}
async function remove(it) {
  items = items.filter(i => i.id !== it.id); render();
  const { error } = await sb.from('items').delete().eq('id', it.id);
  if (error) status('Could not delete: ' + error.message);
}

/* ---------------- create ---------------- */
const firstUrl = s => (String(s || '').match(/https?:\/\/[^\s"'<>]+/i) || [])[0];
function rowFromText(raw) {
  const t = raw.trim(); if (!t) return null;
  const onlyUrl = /^https?:\/\/\S+$/i.test(t), isQuote = /^["“]/.test(t);
  if (onlyUrl) {
    let domain = t; try { domain = new URL(t).hostname.replace(/^www\./, ''); } catch {}
    return { kind: 'link', url: t, domain, title: domain };
  }
  const text = isQuote ? t.replace(/^["“]|["”]$/g, '') : t;
  return { kind: isQuote ? 'quote' : 'note', text, title: text.split('\n')[0].slice(0, 60) };
}
async function saveText(raw) {
  const row = rowFromText(raw); if (!row) return;
  status('Saving…');
  try { const it = await insert(row); items.unshift(it); render(); status(''); await enrich(it.id); schedulePoll(); }
  catch (e) { status('Could not save: ' + e.message); }
}
async function uploadImage(blob, name = 'Image') {
  const s = await shrink(blob);
  const path = `${user.id}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from('media').upload(path, s.blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return insert({ kind: 'image', img_path: path, title: name.replace(/\.[^.]+$/, '').slice(0, 60), color: s.color, color_name: s.color_name });
}
async function saveImage(file) {
  if (!file || !/^image\//.test(file.type)) return;
  status('Uploading image…');
  try { const it = await uploadImage(file, file.name); items.unshift(it); await signAll(); render(); status(''); await enrich(it.id); schedulePoll(); }
  catch (e) { status('Could not add image: ' + e.message); }
}

/* ---------------- render ---------------- */
function matches(it) {
  if (kind !== 'all' && it.kind !== kind) return false;
  if (color && it.color_name !== color) return false;
  if (!query) return true;
  const hay = [it.title, it.text, it.note, it.summary, it.url, it.domain, it.color_name, (it.tags || []).join(' ')].join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every(w => hay.includes(w));
}
function card(it) {
  const tags = (it.tags || []).slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('');
  const meta = `<div class="meta">${it.pinned ? '<span class="tag pin">★ top of mind</span>' : ''}${tags}${it.enriched ? '' : '<span class="thinking">organising</span>'}</div>`;
  const img = it.img_path && urls[it.img_path] ? `<img src="${esc(urls[it.img_path])}" alt="" loading="lazy">` : '';
  let body;
  if (it.kind === 'image') body = `${img}<div class="cb"><p class="ct">${esc(it.title)}</p>${meta}</div>`;
  else if (it.kind === 'link') body = `${img || `<div class="lk" style="background:${COLORS[it.color_name] || '#2a2b31'};${it.color_name === 'white' || it.color_name === 'yellow' ? 'color:#16171b' : ''}">${esc(it.domain || 'link')}</div>`}<div class="cb"><p class="ct">${esc(it.title)}</p><p class="cs">${esc(it.summary || it.url)}</p>${meta}</div>`;
  else if (it.kind === 'quote') body = `<div class="cb"><p class="cs">“${esc(it.text)}”</p>${meta}</div>`;
  else body = `<div class="cb"><p class="ct">${esc(it.title)}</p><p class="cs">${esc((it.text || '').split('\n').slice(1).join('\n') || it.summary || '')}</p>${meta}</div>`;
  return `<button class="card ${esc(it.kind)}" data-id="${esc(it.id)}">${body}</button>`;
}
function render() {
  $('#kinds').innerHTML = KINDS.map(([k, l]) => `<button class="chip" data-k="${k}" aria-pressed="${kind === k}">${l}</button>`).join('');
  const used = new Set(items.map(i => i.color_name).filter(Boolean));
  $('#colors').innerHTML = Object.entries(COLORS).filter(([n]) => used.has(n)).map(([n, h]) => `<button class="dot" data-c="${n}" style="background:${h}" aria-pressed="${color === n}" aria-label="${n}"></button>`).join('');
  const list = items.filter(matches), pins = list.filter(i => i.pinned);
  $('#topWrap').hidden = !pins.length; $('#top').innerHTML = pins.map(card).join(''); $('#topN').textContent = pins.length;
  $('#count').textContent = list.length + (list.length === items.length ? '' : ' of ' + items.length);
  $('#board').innerHTML = list.length ? list.map(card).join('') : (items.length
    ? '<div class="empty"><b>Nothing matches</b>Try another word, or clear the filters.</div>'
    : '<div class="empty"><b>Your mind is empty — in a good way</b>Save a link, a thought or a screenshot above — or share anything to Orbit Mind from Instagram, Chrome or your gallery. AI names and tags it all.</div>');
  if (openId && $('#sheet').classList.contains('on')) drawSheet(true);
}

/* ---------------- detail sheet ---------------- */
function openItem(id) { openId = id; drawSheet(); $('#sheet').classList.add('on'); }
function closeItem() { commit(); openId = null; $('#sheet').classList.remove('on'); }
function drawSheet(soft) {
  const it = items.find(x => x.id === openId); if (!it) { openId = null; $('#sheet').classList.remove('on'); return; }
  if (soft && $('#panel').dataset.id === it.id) { const s = $('#panel .sum'); if (s) s.textContent = it.summary || 'AI is organising this…'; return; }
  $('#panel').dataset.id = it.id;
  const img = it.img_path && urls[it.img_path];
  const link = safeUrl(it.url);
  $('#panel').innerHTML = `${img ? `<div class="media"><img src="${esc(img)}" alt=""></div>` : ''}
  <div class="pb">
    <input class="tin" id="eTitle" value="${esc(it.title)}" aria-label="Title">
    ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" style="color:var(--acc);overflow-wrap:anywhere">${esc(it.url)}</a>` : ''}
    <div class="sum">${esc(it.summary || (it.enriched ? 'No summary.' : 'AI is organising this…'))}</div>
    <label>${it.kind === 'image' || it.kind === 'link' ? 'Your note' : 'Text'}<textarea id="eText">${esc(it.kind === 'image' || it.kind === 'link' ? it.note : it.text)}</textarea></label>
    <label>Tags, comma separated<input id="eTags" value="${esc((it.tags || []).join(', '))}"></label>
    <div class="row mute" style="font-size:13px">Saved ${new Date(it.created_at).toLocaleString()}${it.color_name ? ` · <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${COLORS[it.color_name] || '#888'}"></span> ${esc(it.color_name)}` : ''}</div>
    <div class="row">
      <button class="ghost" id="ePin">${it.pinned ? '★ Unpin' : '☆ Top of mind'}</button>
      <button class="ghost" id="eAI">Re-tag with AI</button>
      ${it.text || it.url ? '<button class="ghost" id="eCopy">Copy</button>' : ''}
      <span class="sp"></span>
      <button class="ghost danger" id="eDel">Delete</button>
      <button class="primary" id="eDone">Done</button>
    </div>
  </div>`;
}
function commit() {
  const it = items.find(x => x.id === openId); if (!it || !$('#eTitle')) return;
  const title = $('#eTitle').value.trim() || it.title, text = $('#eText').value;
  const tags = $('#eTags').value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const patch = {};
  if (title !== it.title) { patch.title = title; patch.user_title = true; }
  const field = it.kind === 'image' || it.kind === 'link' ? 'note' : 'text';
  if ((it[field] || '') !== text) patch[field] = text;
  if (JSON.stringify(tags) !== JSON.stringify(it.tags || [])) patch.tags = tags;
  if (Object.keys(patch).length) update(it.id, patch);
}
let toastT, lastDeleted = null;
function toast(msg, undo) { $('#toastMsg').textContent = msg; $('#toastBtn').hidden = !undo; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 6000); }

/* ---------------- events ---------------- */
function bind() {
  const inp = $('#inp');
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(200, inp.scrollHeight) + 'px'; };
  inp.addEventListener('input', grow);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !NATIVE) { e.preventDefault(); $('#saveForm').requestSubmit(); } });
  $('#saveForm').addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; grow(); saveText(v); });
  $('#pick').onclick = () => $('#file').click();
  $('#file').onchange = e => { [...e.target.files].forEach(saveImage); e.target.value = ''; };
  document.addEventListener('paste', e => { if ($('#app').hidden) return; const f = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type)); if (f.length) { e.preventDefault(); f.forEach(saveImage); } });
  document.addEventListener('dragover', e => { e.preventDefault(); $('#saveForm').classList.add('drag'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#saveForm').classList.remove('drag'); });
  document.addEventListener('drop', e => {
    e.preventDefault(); $('#saveForm').classList.remove('drag'); if ($('#app').hidden) return;
    const f = [...(e.dataTransfer?.files || [])]; if (f.length) f.forEach(saveImage); else { const t = e.dataTransfer?.getData('text'); if (t) saveText(t); }
  });
  $('#q').addEventListener('input', e => { query = e.target.value.trim(); render(); });
  $('#rail').addEventListener('click', e => {
    const k = e.target.closest('[data-k]'), c = e.target.closest('[data-c]');
    if (k) { kind = k.dataset.k; render(); } if (c) { color = color === c.dataset.c ? '' : c.dataset.c; render(); }
  });
  document.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openItem(c.dataset.id); });
  $('#sheet').addEventListener('click', async e => {
    const id = e.target.id;
    if (e.target === $('#sheet') || id === 'eDone') return closeItem();
    const it = items.find(x => x.id === openId); if (!it) return;
    if (id === 'ePin') { commit(); await update(it.id, { pinned: !it.pinned }); $('#panel').dataset.id = ''; drawSheet(); }
    if (id === 'eAI') { commit(); await update(it.id, { enriched: false, user_title: false }); await enrich(it.id); schedulePoll(); $('#panel').dataset.id = ''; drawSheet(); }
    if (id === 'eCopy') { try { await navigator.clipboard.writeText(it.text || it.url); toast('Copied'); } catch { toast('Copy was blocked'); } }
    if (id === 'eDel') { lastDeleted = it; openId = null; $('#sheet').classList.remove('on'); await remove(it); toast('Deleted “' + (it.title || 'item').slice(0, 30) + '”', true); }
  });
  $('#toastBtn').onclick = async () => {
    $('#toast').classList.remove('on'); if (!lastDeleted) return;
    const { id, ...rest } = lastDeleted; lastDeleted = null;
    try { const it = await insert({ ...rest, id }); items.unshift(it); items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); render(); } catch (e) { status(e.message); }
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (openId) closeItem(); $('#menu').classList.remove('on'); } });
  $('#serendip').onclick = () => {
    if (!items.length) return toast('Save a few things first');
    const old = [...items].reverse(), pool = old.slice(0, Math.max(1, Math.ceil(old.length * .6)));
    openItem(pool[Math.floor(Math.random() * pool.length)].id);
  };
  $('#menuBtn').onclick = () => { $('#who').textContent = 'Signed in as ' + (user?.email || ''); $('#menu').classList.add('on'); };
  $('#menuClose').onclick = () => $('#menu').classList.remove('on');
  $('#menu').addEventListener('click', e => { if (e.target === $('#menu')) $('#menu').classList.remove('on'); });
  $('#signOut').onclick = async () => { $('#menu').classList.remove('on'); await sb.auth.signOut(); items = []; urls = {}; show('auth'); };
  const reset = () => { try { localStorage.removeItem(CFG_KEY); } catch {} location.reload(); };
  $('#changeServer').onclick = reset; $('#resetServer').onclick = reset;

  // Setup
  $('#setupForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#setupErr').textContent = '';
    const url = $('#sUrl').value.trim().replace(/\/+$/, ''), key = $('#sKey').value.trim();
    if (!/^https:\/\/.+/.test(url)) { $('#setupErr').textContent = 'The URL should start with https://'; return; }
    try {
      const r = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
    } catch (err) { $('#setupErr').textContent = 'Could not reach that project — check the URL and key. (' + err.message + ')'; return; }
    localStorage.setItem(CFG_KEY, JSON.stringify({ url, key })); location.reload();
  });
  // Auth
  let signup = false;
  $('#aSwap').onclick = () => { signup = !signup; $('#aGo').textContent = signup ? 'Create account' : 'Sign in'; $('#aSwap').textContent = signup ? 'Have an account? Sign in' : 'New here? Create account'; $('#authErr').textContent = ''; };
  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#authErr').textContent = ''; $('#aGo').disabled = true;
    const email = $('#aEmail').value.trim(), password = $('#aPass').value;
    const { data, error } = signup ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
    $('#aGo').disabled = false;
    if (error) { $('#authErr').textContent = error.message; return; }
    if (signup && !data.session) { $('#authErr').textContent = 'Check your email to confirm, then sign in. (Tip: turn off "Confirm email" in Supabase → Authentication → Sign In / Providers → Email.)'; return; }
  });
}

/* ---------------- Android share target ---------------- */
async function readSharedFile(uri) {
  try {
    const { Filesystem } = await import('@capacitor/filesystem');
    const r = await Filesystem.readFile({ path: uri });
    const bin = atob(r.data); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'image/jpeg' });
  } catch {
    const res = await fetch(Capacitor.convertFileSrc(uri)); return res.blob();
  }
}
async function handleShare() {
  if (!NATIVE) return false;
  let SendIntent;
  try { ({ SendIntent } = await import('send-intent')); } catch { return false; }
  let result;
  try { result = await SendIntent.checkSendIntentReceived(); } catch { return false; }
  if (!result || !(result.url || result.title || result.description)) return false;

  show('sharing');
  const done = (msg, sub = '', ms = 900) => { $('#shareMsg').textContent = msg; $('#shareSub').textContent = sub; setTimeout(() => { try { SendIntent.finish(); } catch {} }, ms); };
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { done('Sign in first', 'Open Orbit Mind once and sign in, then share again.', 2600); return true; }
  user = session.user;
  try {
    const all = [result, ...(result.additionalItems || [])];
    for (const r of all) {
      const type = r.type || '';
      const url = r.url ? decodeURIComponent(r.url) : '';
      if (type.startsWith('image') && url) {
        $('#shareSub').textContent = 'Uploading image…';
        const blob = await readSharedFile(url);
        const it = await uploadImage(blob, decodeURIComponent(r.title || 'Shared image'));
        await enrich(it.id);
      } else {
        const text = [r.title, r.description, url].map(x => x ? decodeURIComponent(x) : '').filter(Boolean).join('\n').trim();
        const link = firstUrl(text);
        let row;
        if (link) {
          let domain = link; try { domain = new URL(link).hostname.replace(/^www\./, ''); } catch {}
          const extra = text.replace(link, '').trim();
          row = { kind: 'link', url: link, domain, title: domain, note: extra && extra !== link ? extra.slice(0, 2000) : null };
        } else row = rowFromText(text);
        if (row) { const it = await insert(row); await enrich(it.id); }
      }
    }
    done('Saved ✓', 'AI is organising it in the background.');
  } catch (e) { done('Could not save', e.message || String(e), 3200); }
  return true;
}

/* ---------------- boot ---------------- */
async function boot() {
  bind();
  const cfg = getCfg();
  if (!cfg) { show('setup'); return; }
  sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  if (await handleShare()) return;

  if (NATIVE) {
    try {
      const { App } = await import('@capacitor/app');
      App.addListener('backButton', () => {
        if ($('#sheet').classList.contains('on')) closeItem();
        else if ($('#menu').classList.contains('on')) $('#menu').classList.remove('on');
        else App.minimizeApp();
      });
      App.addListener('resume', () => { if (user) load(); });
    } catch {}
  }
  sb.auth.onAuthStateChange((_ev, session) => {
    const was = user?.id; user = session?.user || null;
    if (user && user.id !== was) { show('app'); load(); }
    if (!user) show('auth');
  });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) show('auth');
}
boot();
