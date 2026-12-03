import './style.css';
import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { MAX_UPLOAD, kindOf, extOf, fmtSize, fmtDur, tileColor, videoThumb, pdfThumb } from './files.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const NATIVE = Capacitor.isNativePlatform();
const DEMO = import.meta.env.VITE_DEMO === '1';
const COLORS = { red: '#e5484d', orange: '#f76b15', yellow: '#ffc53d', green: '#30a46c', teal: '#12a594', blue: '#0090ff', purple: '#8e4ec6', pink: '#e93d82', brown: '#a07553', black: '#1c1c1f', white: '#f2f1ec', grey: '#8b8d98' };
const KINDS = [['all', 'All'], ['note', 'Notes'], ['link', 'Links'], ['image', 'Images'], ['video', 'Videos'], ['file', 'Files'], ['quote', 'Quotes']];
// Card colours for well-known sites when a link has no cover image
const BRANDS = [[/instagram\.com$/, 'linear-gradient(135deg,#f58529,#dd2a7b 55%,#8134af)', 'Instagram'], [/(youtube\.com|youtu\.be)$/, '#e62117', 'YouTube'],
  [/(twitter\.com|x\.com)$/, '#111214', 'X'], [/pinterest\./, '#d50c22', 'Pinterest'], [/linkedin\.com$/, '#0a66c2', 'LinkedIn'], [/behance\.net$/, '#1769ff', 'Behance'],
  [/dribbble\.com$/, '#ea4c89', 'Dribbble'], [/github\.com$/, '#24292f', 'GitHub'], [/reddit\.com$/, '#ff4500', 'Reddit'], [/amazon\./, '#232f3e', 'Amazon'], [/spotify\.com$/, '#1db954', 'Spotify']];
const brandOf = d => BRANDS.find(([re]) => re.test(d || ''));
const CFG_KEY = 'orbit.supabase';

let sb = null, user = null, items = [], urls = {}, fileUrls = {}, kind = 'all', color = '', query = '', openId = null, pollTimer = null;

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
  items = data; await signAll(); render();
  backfillCreators(); schedulePoll();
}
// Links saved before creator names existed: look them up once (creator stays null until checked)
const waiting = new Set(); let waitingUntil = 0;
function backfillCreators() {
  const todo = items.filter(i => i.kind === 'link' && i.url && i.creator == null && !waiting.has(i.id)).slice(0, 15);
  todo.forEach(i => { waiting.add(i.id); enrich(i.id); });
  if (todo.length) waitingUntil = Date.now() + 60000;
}
async function signAll() {
  const need = items.map(i => i.img_path).filter(p => p && !urls[p]);
  for (let i = 0; i < need.length; i += 100) {
    const { data } = await sb.storage.from('media').createSignedUrls(need.slice(i, i + 100), 60 * 60 * 24 * 7);
    (data || []).forEach(d => { if (d.signedUrl) urls[d.path] = d.signedUrl; });
  }
}
async function signFile(path) {
  const { data } = await sb.storage.from('media').createSignedUrl(path, 60 * 60 * 6);
  if (data?.signedUrl) { fileUrls[path] = data.signedUrl; if (openId) { $('#panel').dataset.id = ''; drawSheet(); } }
}
function enrich(id) {
  // Fire-and-forget: the server finishes the work even if this app closes.
  return sb.functions.invoke('enrich', { body: { id } }).catch(() => {});
}
function schedulePoll() {
  clearTimeout(pollTimer);
  if (Date.now() > waitingUntil) waiting.clear();
  if (!waiting.size && !items.some(i => !i.enriched && Date.now() - new Date(i.created_at) < 120000)) return;
  pollTimer = setTimeout(async () => {
    const ids = [...new Set([...items.filter(i => !i.enriched).map(i => i.id), ...waiting])];
    const { data } = await sb.from('items').select('*').in('id', ids);
    (data || []).forEach(n => { const k = items.findIndex(i => i.id === n.id); if (k > -1) items[k] = n; if (n.creator != null) waiting.delete(n.id); });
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
let purgeT = null, purgeFiles = [];
async function remove(it) {
  items = items.filter(i => i.id !== it.id); render();
  const { error } = await sb.from('items').delete().eq('id', it.id);
  if (error) { status('Could not delete: ' + error.message); return; }
  // Free the storage once the Undo window has passed
  clearTimeout(purgeT);
  if (purgeFiles.length) sb.storage.from('media').remove(purgeFiles);
  purgeFiles = [it.img_path, it.file_path].filter(Boolean);
  purgeT = setTimeout(() => { if (purgeFiles.length) sb.storage.from('media').remove(purgeFiles); purgeFiles = []; }, 6500);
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
// Any file: video, PDF, document, audio… Makes a thumbnail, uploads (up to 50 MB) and saves.
async function storeFile(blob, name, type, onStep = () => {}) {
  type = type || blob.type || 'application/octet-stream';
  name = name || 'File.' + extOf('', type);
  const kind = kindOf(type, name);
  if (kind === 'image') { onStep('Uploading image…'); return uploadImage(blob, name); }
  const id = crypto.randomUUID(), base = `${user.id}/${id}`, ext = extOf(name, type);
  const row = { id, kind, title: name.replace(/\.[^.]+$/, '').slice(0, 80), file_name: name, file_type: type, file_size: blob.size };
  try {
    onStep('Making thumbnail…');
    let t = null;
    if (kind === 'video') { t = await videoThumb(blob); row.duration = Math.round(t.duration || 0) || null; }
    if (kind === 'pdf') { t = await pdfThumb(blob); row.pages = t.pages; }
    if (t && t.blob) {
      const s = await shrink(t.blob, 1000);
      const { error } = await sb.storage.from('media').upload(base + '-thumb.jpg', s.blob, { contentType: 'image/jpeg' });
      if (!error) { row.img_path = base + '-thumb.jpg'; row.color = s.color; row.color_name = s.color_name; }
    }
  } catch { /* no thumbnail — the card shows a file-type tile instead */ }
  if (blob.size <= MAX_UPLOAD) {
    onStep('Uploading ' + fmtSize(blob.size) + '…');
    const { error } = await sb.storage.from('media').upload(`${base}.${ext}`, blob, { contentType: type });
    if (error) row.too_large = /size|large|exceed|413/i.test(error.message) ? true : (() => { throw error; })();
    else row.file_path = `${base}.${ext}`;
  } else row.too_large = true;
  return insert(row);
}
async function saveFile(file) {
  if (!file) return;
  try {
    const it = await storeFile(file, file.name, file.type, status);
    items.unshift(it); await signAll(); render(); status(it.too_large ? 'Saved the preview — the file is over 50 MB, so it was not uploaded.' : '');
    await enrich(it.id); schedulePoll();
  } catch (e) { status('Could not add file: ' + e.message); }
}

/* ---------------- render ---------------- */
function matches(it) {
  if (kind !== 'all' && it.kind !== kind && !(kind === 'file' && it.kind === 'pdf')) return false;
  if (color && it.color_name !== color) return false;
  if (!query) return true;
  const hay = [it.title, it.text, it.note, it.summary, it.url, it.domain, it.color_name, it.file_name, it.kind, it.creator, it.creator_name, it.caption, (it.tags || []).join(' ')].join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every(w => hay.includes(w));
}
function tile(it) {
  // Picture-less cards still get a "thumbnail": a coloured tile with the file type or site name
  if (it.kind === 'link') {
    const b = brandOf(it.domain);
    const bg = b ? b[1] : (COLORS[it.color_name] || '#2a2b31');
    const dark = !b && (it.color_name === 'white' || it.color_name === 'yellow');
    return `<div class="tile" style="background:${bg};${dark ? 'color:#16171b' : ''}"><span class="tile-big">${esc(b ? b[2] : (it.domain || 'link'))}</span>${b ? `<span class="tile-sub">${esc(it.domain)}</span>` : ''}</div>`;
  }
  const ext = extOf(it.file_name, it.file_type);
  return `<div class="tile ftile" style="background:${tileColor(ext)}"><span class="tile-big">.${esc(ext.toUpperCase())}</span><span class="tile-sub">${esc(fmtSize(it.file_size))}</span></div>`;
}
function thumb(it) {
  const src = it.img_path && urls[it.img_path];
  let badge = '';
  if (it.kind === 'video') badge = `<span class="badge">▶${it.duration ? ' ' + esc(fmtDur(it.duration)) : ''}</span>`;
  if (it.kind === 'pdf') badge = `<span class="badge">PDF${it.pages ? ' · ' + it.pages + (it.pages === 1 ? ' page' : ' pages') : ''}</span>`;
  if (it.kind === 'link' && src) {
    const b = brandOf(it.domain), reel = /instagram\.com\/(?:[^/]+\/)?(?:reels?|tv)\//.test(it.url || '') || /youtube\.com\/shorts\//.test(it.url || '');
    if (reel) badge = `<span class="badge">▶ ${/youtube/.test(it.url) ? 'Short' : 'Reel'}</span>`; else if (b) badge = `<span class="badge">${esc(b[2])}</span>`;
  }
  if (!src) {
    if (it.kind === 'video') return `<div class="thumb">${tile(it)}${badge}</div>`;
    if (it.kind === 'pdf' || it.kind === 'file' || it.kind === 'link') return `<div class="thumb">${tile(it)}</div>`;
    return '';
  }
  return `<div class="thumb"><img src="${esc(src)}" alt="" loading="lazy">${badge}</div>`;
}
const AV = ['#e5484d', '#f76b15', '#30a46c', '#12a594', '#0090ff', '#8e4ec6', '#e93d82', '#a07553'];
function avatar(name, big) {
  const n = String(name || '?').replace(/^@/, ''); let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="av${big ? ' big' : ''}" style="background:${AV[h % AV.length]}" aria-hidden="true">${esc((n[0] || '?').toUpperCase())}</span>`;
}
function byline(it) {
  if (!it.creator) return '';
  return `<div class="by">${avatar(it.creator)}<span class="byn">${esc(it.creator)}</span></div>`;
}
function card(it) {
  const tags = (it.tags || []).slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('');
  const meta = `<div class="meta">${it.pinned ? '<span class="tag pin">★ top of mind</span>' : ''}${it.too_large ? '<span class="tag">preview only</span>' : ''}${tags}${it.enriched ? '' : '<span class="thinking">organising</span>'}</div>`;
  let body;
  if (it.kind === 'quote') body = `<div class="cb"><p class="cs">“${esc(it.text)}”</p>${meta}</div>`;
  else if (it.kind === 'note') body = `<div class="cb"><p class="ct">${esc(it.title)}</p><p class="cs">${esc((it.text || '').split('\n').slice(1).join('\n') || it.summary || '')}</p>${meta}</div>`;
  else {
    const sub = it.kind === 'link' ? (it.summary || (it.creator ? '' : it.url)) : it.kind === 'image' ? '' : (it.summary || it.file_name || '');
    body = `${thumb(it)}<div class="cb">${byline(it)}<p class="ct">${esc(it.title)}</p>${sub ? `<p class="cs">${esc(sub)}</p>` : ''}${meta}</div>`;
  }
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
    : '<div class="empty"><b>Your mind is empty — in a good way</b>Save a link, a thought, an image or any file above — or tap Share → Orbit Mind in Instagram, YouTube, Chrome, Gallery, WhatsApp or Files. AI names and tags it all.</div>');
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
  const furl = it.file_path && fileUrls[it.file_path];
  if (it.file_path && !furl) signFile(it.file_path);
  let media = img ? `<div class="media"><img src="${esc(img)}" alt=""></div>` : (it.kind === 'pdf' || it.kind === 'file' || it.kind === 'video' ? `<div class="media pad">${tile(it)}</div>` : '');
  if (it.kind === 'video' && furl) media = `<div class="media"><video src="${esc(furl)}" ${img ? `poster="${esc(img)}"` : ''} controls playsinline preload="metadata"></video></div>`;
  const fileRow = it.file_name ? `<div class="filerow"><div><b>${esc(it.file_name)}</b><span class="mute">${esc([fmtSize(it.file_size), it.pages ? it.pages + ' pages' : '', it.duration ? fmtDur(it.duration) : ''].filter(Boolean).join(' · '))}</span></div>${
    it.too_large ? '<span class="mute" style="font-size:13px">Over 50 MB — only the preview was saved</span>' : !it.file_path ? '' : furl ? `<a class="primary" href="${esc(furl)}" target="_blank" rel="noopener">Open file</a>` : '<span class="mute" style="font-size:13px">Loading…</span>'}</div>` : '';
  $('#panel').innerHTML = `${media}${fileRow ? '<div class="pb" style="padding-bottom:0">' + fileRow + '</div>' : ''}
  <div class="pb">
    <textarea class="tin" id="eTitle" rows="2" aria-label="Title">${esc(it.title)}</textarea>
    ${it.creator ? `<div class="creator">${avatar(it.creator, true)}<div><b>${esc(it.creator_name || it.creator)}</b>${it.creator_name ? `<span class="mute">${esc(it.creator)}</span>` : ''}</div>${safeUrl(it.creator_url) ? `<a class="ghost" href="${esc(it.creator_url)}" target="_blank" rel="noopener">Profile</a>` : ''}</div>` : ''}
    ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" class="srclink">${esc(it.domain || it.url)} ↗</a>` : ''}
    <div class="sum">${esc(it.summary || (it.enriched ? 'No AI summary yet.' : 'AI is organising this…'))}</div>
    ${it.caption ? `<details class="cap"><summary>Caption</summary><p>${esc(it.caption)}</p></details>` : ''}
    <label>${it.kind === 'note' || it.kind === 'quote' ? 'Text' : 'Your note'}<textarea id="eText">${esc(it.kind === 'note' || it.kind === 'quote' ? it.text : it.note)}</textarea></label>
    <label>Tags, comma separated<input id="eTags" value="${esc((it.tags || []).join(', '))}"></label>
    <div class="row mute" style="font-size:13px">Saved ${new Date(it.created_at).toLocaleString()}${it.color_name ? ` · <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${COLORS[it.color_name] || '#888'}"></span> ${esc(it.color_name)}` : ''}</div>
    <div class="row actions">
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
  const field = it.kind === 'note' || it.kind === 'quote' ? 'text' : 'note';
  if ((it[field] || '') !== text) patch[field] = text;
  if (JSON.stringify(tags) !== JSON.stringify(it.tags || [])) patch.tags = tags;
  if (Object.keys(patch).length) update(it.id, patch);
}
let toastT, lastDeleted = null;
function toast(msg, undo) { $('#toastMsg').textContent = msg; $('#toastBtn').hidden = !undo; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 6000); }

/* ---------------- compose ---------------- */
function openCompose() { $('#compose').classList.add('on'); setTimeout(() => $('#inp').focus(), 60); }
function closeCompose() { $('#compose').classList.remove('on'); }

/* ---------------- events ---------------- */
function bind() {
  addEventListener('scroll', () => $('.topbar')?.classList.toggle('scrolled', scrollY > 4), { passive: true });
  const inp = $('#inp');
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(240, Math.max(96, inp.scrollHeight)) + 'px'; };
  inp.addEventListener('input', grow);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !NATIVE) { e.preventDefault(); $('#saveForm').requestSubmit(); } });
  $('#saveForm').addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; grow(); closeCompose(); saveText(v); });
  $('#fab').onclick = openCompose;
  $('#compose').addEventListener('click', e => { if (e.target === $('#compose')) closeCompose(); });
  $('#pick').onclick = () => $('#file').click();
  $('#file').onchange = e => { closeCompose(); [...e.target.files].forEach(saveFile); e.target.value = ''; };
  document.addEventListener('paste', e => { if ($('#app').hidden) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); f.forEach(saveFile); } });
  document.addEventListener('dragover', e => { e.preventDefault(); $('#saveForm').classList.add('drag'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#saveForm').classList.remove('drag'); });
  document.addEventListener('drop', e => {
    e.preventDefault(); $('#saveForm').classList.remove('drag'); if ($('#app').hidden) return;
    const f = [...(e.dataTransfer?.files || [])]; if (f.length) f.forEach(saveFile); else { const t = e.dataTransfer?.getData('text'); if (t) saveText(t); }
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
    clearTimeout(purgeT); purgeFiles = [];
    const { id, ...rest } = lastDeleted; lastDeleted = null;
    try { const it = await insert({ ...rest, id }); items.unshift(it); items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); render(); } catch (e) { status(e.message); }
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (openId) closeItem(); $('#menu').classList.remove('on'); closeCompose(); } });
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
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', '3gp': 'video/3gpp',
  pdf: 'application/pdf', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', zip: 'application/zip', txt: 'text/plain', csv: 'text/csv',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
// The share plugin copies the shared file into the app's private folder and gives us a file:// address.
async function readSharedFile(uri, type) {
  try {
    const res = await fetch(Capacitor.convertFileSrc(uri));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const b = await res.blob();
    return type ? new Blob([b], { type }) : b;
  } catch {
    const { Filesystem } = await import('@capacitor/filesystem');
    const r = await Filesystem.readFile({ path: uri });
    const bin = atob(r.data); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: type || 'application/octet-stream' });
  }
}
async function dropSharedCopy(uri) {
  try { const { Filesystem } = await import('@capacitor/filesystem'); await Filesystem.deleteFile({ path: uri }); } catch {}
}
async function handleShare() {
  if (!NATIVE) return false;
  let SendIntent;
  try { ({ SendIntent } = await import('send-intent')); } catch { return false; }
  let result;
  try { result = await SendIntent.checkSendIntentReceived(); } catch { return false; }
  if (!result || !(result.url || result.title || result.description)) return false;

  show('sharing');
  const sub = t => { $('#shareSub').textContent = t; };
  const done = (msg, note = '', ms = 1000) => { $('#shareMsg').textContent = msg; sub(note); setTimeout(() => { try { SendIntent.finish(); } catch {} }, ms); };
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { done('Sign in first', 'Open Orbit Mind once and sign in, then share again.', 2600); return true; }
  user = session.user;
  try {
    const all = [result, ...(result.additionalItems || [])];
    let saved = 0, previewOnly = 0;
    for (const r of all) {
      const type = (r.type || '').toLowerCase();
      const url = r.url ? decodeURIComponent(r.url) : '';
      const isFile = url && /^(file|content):/i.test(url);
      if (isFile) {
        if (all.length > 1) $('#shareMsg').textContent = `Saving ${saved + 1} of ${all.length}…`;
        const name = decodeURIComponent(url.split('/').pop() || '') || (r.title ? decodeURIComponent(r.title) : 'File');
        const ext = extOf(name, '');
        const realType = type && type !== '*/*' && !type.endsWith('/*') ? type : (MIME[ext] || (type.startsWith('image') ? 'image/jpeg' : 'application/octet-stream'));
        sub('Reading ' + name + '…');
        const blob = await readSharedFile(url, realType);
        const it = await storeFile(blob, name, realType, sub);
        if (it.too_large) previewOnly++;
        await enrich(it.id);
        dropSharedCopy(url);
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
      saved++;
    }
    done(saved > 1 ? `Saved ${saved} items ✓` : 'Saved ✓', previewOnly ? 'Over 50 MB, so only the preview was saved. AI is tagging it now.' : 'AI is organising it in the background.', previewOnly ? 2400 : 1000);
  } catch (e) { done('Could not save', e.message || String(e), 3200); }
  return true;
}

/* ---------------- boot ---------------- */
async function boot() {
  bind();
  if (DEMO) {
    sb = (await import('./demo.js')).makeDemoClient();
    sb.auth.onAuthStateChange((_ev, session) => { user = session.user; show('app'); load(); });
    setTimeout(() => status('Demo with sample items — try saving, searching, filters and tapping cards. Nothing is stored.'), 400);
    return;
  }
  const cfg = getCfg();
  if (!cfg) { show('setup'); return; }
  if (import.meta.env.VITE_SUPABASE_URL) { $('#resetServer').hidden = true; $('#changeServer').hidden = true; }
  sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  if (await handleShare()) return;

  if (NATIVE) {
    try {
      const { App } = await import('@capacitor/app');
      App.addListener('backButton', () => {
        if ($('#compose').classList.contains('on')) closeCompose();
        else if ($('#sheet').classList.contains('on')) closeItem();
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
