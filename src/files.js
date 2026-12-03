// File helpers: what kind a file is, and how to make its thumbnail.

export const MAX_UPLOAD = 50 * 1024 * 1024; // Supabase free plan: 50 MB per file

export function kindOf(type = '', name = '') {
  if (/^image\//.test(type) && !/svg|heic|heif/.test(type)) return 'image';
  if (/^video\//.test(type) || /\.(mp4|mov|webm|mkv|3gp|m4v)$/i.test(name)) return 'video';
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return 'file';
}
export function extOf(name = '', type = '') {
  const m = name.match(/\.([a-z0-9]{1,6})$/i);
  if (m) return m[1].toLowerCase();
  const sub = (type.split('/')[1] || 'file').split(/[+.;-]/)[0];
  return ({ mpeg: 'mp3', quicktime: 'mov', plain: 'txt', msword: 'doc' }[sub] || sub || 'file').toLowerCase();
}
export function fmtSize(b) {
  if (!b && b !== 0) return '';
  if (b < 1024) return b + ' B';
  if (b < 1024 ** 2) return (b / 1024).toFixed(0) + ' KB';
  if (b < 1024 ** 3) return (b / 1024 ** 2).toFixed(1) + ' MB';
  return (b / 1024 ** 3).toFixed(2) + ' GB';
}
export function fmtDur(s) {
  if (!s) return '';
  s = Math.round(s); const m = Math.floor(s / 60), r = String(s % 60).padStart(2, '0');
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
// Colour family for file-type tiles
export function tileColor(ext) {
  if (/^(doc|docx|odt|rtf|txt|md|pages)$/.test(ext)) return '#2b6cd8';
  if (/^(xls|xlsx|csv|ods|numbers)$/.test(ext)) return '#1f8a4c';
  if (/^(ppt|pptx|key|odp)$/.test(ext)) return '#d9531e';
  if (/^(mp3|wav|m4a|aac|ogg|opus|flac|amr)$/.test(ext)) return '#8e4ec6';
  if (/^(zip|rar|7z|tar|gz)$/.test(ext)) return '#7a6a55';
  if (/^(ai|psd|fig|sketch|xd|aep|prproj|svg|eps)$/.test(ext)) return '#c2185b';
  if (/^(apk|exe|dmg|msi)$/.test(ext)) return '#3a3d46';
  return '#4a4d57';
}

const toJpeg = (c, q = .82) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
function waitFor(el, ev, ms) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('timeout ' + ev)), ms);
    el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
    el.addEventListener('error', () => { clearTimeout(t); no(new Error('media error')); }, { once: true });
  });
}

// Grab a frame from a video as its thumbnail
export async function videoThumb(blob) {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await waitFor(v, 'loadeddata', 10000);
    const dur = isFinite(v.duration) ? v.duration : 0;
    v.currentTime = Math.min(1.5, dur * 0.1 || 0.1);
    await waitFor(v, 'seeked', 10000);
    const sc = Math.min(1, 1000 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return { blob: await toJpeg(c), duration: dur };
  } finally { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); }
}

// Render page 1 of a PDF as its thumbnail
export async function pdfThumb(blob) {
  if (import.meta.env.VITE_DEMO === '1') throw new Error('PDF previews are off in the demo');
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.min.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(2, 800 / base.width) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { blob: await toJpeg(c), pages: doc.numPages };
  } finally { doc.destroy(); }
}
