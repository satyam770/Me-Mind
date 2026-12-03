// Demo mode: a stand-in for Supabase so the app can run in a browser with sample data.
// Only used in the preview build (VITE_DEMO=1); the real app never loads this file.

function art(w, h, cols, shape) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, h);
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (shape === 'orb') { const r = x.createRadialGradient(w * .55, h * .45, 10, w * .55, h * .45, w * .45); r.addColorStop(0, '#fff8'); r.addColorStop(1, '#0000'); x.fillStyle = r; x.beginPath(); x.arc(w * .55, h * .45, w * .45, 0, 7); x.fill(); }
  if (shape === 'bars') for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(255,255,255,${.08 + i * .05})`; x.fillRect(w * .1 + i * w * .13, h * (.75 - i * .08), w * .09, h * (.2 + i * .08)); }
  if (shape === 'face') { x.fillStyle = '#0004'; x.beginPath(); x.ellipse(w * .5, h * .48, w * .22, h * .3, 0, 0, 7); x.fill(); x.fillStyle = '#fff3'; x.beginPath(); x.arc(w * .5, h * .3, w * .12, 0, 7); x.fill(); }
  if (shape === 'type') { x.fillStyle = '#fff'; x.font = `700 ${w * .16}px sans-serif`; x.fillText('SOFAR', w * .12, h * .55); }
  if (shape === 'lines') { x.strokeStyle = '#ffffff55'; x.lineWidth = w * .01; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(w * .5, h * 1.1, w * (.15 + i * .09), Math.PI, 0); x.stroke(); } }
  return c.toDataURL('image/jpeg', .85);
}

export function makeDemoClient() {
  const ago = m => new Date(Date.now() - m * 60000).toISOString();
  const urls = {
    a: art(640, 800, ['#2b1055', '#d53369', '#ff9a5a'], 'face'), b: art(640, 640, ['#0f2027', '#203a43', '#2c5364'], 'lines'),
    c: art(640, 900, ['#ff5f2e', '#ffb347'], 'orb'), d: art(1280, 720, ['#141e30', '#243b55'], 'bars'),
    e: art(720, 1280, ['#1d2b64', '#f8cdda'], 'orb'), f: art(640, 640, ['#4b134f', '#c94b4b'], 'type'),
    g: art(600, 780, ['#fafafa', '#e8e8e8'], ''), h: art(800, 600, ['#11998e', '#38ef7d'], 'bars'),
  };
  const files = {};
  let rows = [
    { id: '1', kind: 'link', url: 'https://www.instagram.com/reel/DUA7_dtkrSd/', domain: 'instagram.com', title: 'ab gemini aapka face change nahi karega', creator: '@arvind.techies', creator_name: 'Arvind kumawat | Tech & Ai', creator_url: 'https://www.instagram.com/arvind.techies/', caption: 'ab gemini aapka face change nahi karega 😳⚠️\n\njust Comment “GEMINI”\nprompt DM me udta hua aa jayega 🚀👀\n\n#GeminiAI #AIViral', img_path: 'a', color_name: 'pink', enriched: true, tags: ['gemini', 'ai', 'prompt'], summary: 'A reel showing a Gemini prompt that keeps your face consistent across generated photos.', created_at: ago(5) },
    { id: '5', kind: 'quote', text: 'Make the thing you wish existed.', enriched: true, tags: ['motivation'], created_at: ago(30) },
    { id: '2', kind: 'link', url: 'https://www.instagram.com/reel/DfIgZoUi5aa/', domain: 'instagram.com', title: 'One static camera, any angle you want', creator: '@higgsfield.ai', creator_name: 'Higgsfield AI', creator_url: 'https://www.instagram.com/higgsfield.ai/', img_path: 'b', color_name: 'teal', enriched: true, pinned: true, tags: ['higgsfield', 'camera', 'ai video'], summary: 'One static shot turned into a full 360 orbit and new camera angles with AI.', created_at: ago(60) },
    { id: '3', kind: 'image', title: 'Poster study — orange orb', img_path: 'c', color_name: 'orange', enriched: true, tags: ['poster', 'gradient'], summary: 'A warm orange gradient poster with a glowing orb.', created_at: ago(120) },
    { id: '4', kind: 'link', url: 'https://youtu.be/dQw4w9WgXcQ', domain: 'youtube.com', title: 'Motion design principles in 10 minutes', creator: 'School of Motion', creator_url: 'https://www.youtube.com/', img_path: 'd', color_name: 'blue', enriched: true, tags: ['motion', 'learning'], summary: 'A quick guide to timing, spacing and easing in motion design.', created_at: ago(200) },
    { id: '6', kind: 'note', title: 'Sajan Sajan — part 2', text: 'Sajan Sajan — part 2\nOpen on the chase, cut to slow-mo, end on a freeze frame with the title card.', enriched: true, tags: ['idea', 'reel'], created_at: ago(300) },
    { id: '7', kind: 'video', title: 'Nutriburst recovery reel v3', file_name: 'recovery_v3.mp4', file_size: 23e6, duration: 42, img_path: 'e', color_name: 'purple', enriched: true, tags: ['nutriburst', 'edit'], created_at: ago(400) },
    { id: '8', kind: 'image', title: 'Album art reference', img_path: 'f', color_name: 'red', enriched: true, tags: ['typography', 'album'], created_at: ago(500) },
    { id: '9', kind: 'pdf', title: 'Brand guidelines 2026', file_name: 'guide.pdf', file_size: 4.2e6, pages: 36, img_path: 'g', color_name: 'white', enriched: true, tags: ['brand'], created_at: ago(700) },
    { id: '10', kind: 'link', url: 'https://www.behance.net/', domain: 'behance.net', title: 'Packaging system for a protein brand', creator: 'Studio Nine', img_path: 'h', color_name: 'green', enriched: true, tags: ['packaging'], created_at: ago(900) },
    { id: '11', kind: 'file', title: 'Q4 budget', file_name: 'Q4 budget.xlsx', file_size: 88000, enriched: true, tags: ['budget'], created_at: ago(1200) },
  ].map(r => ({ tags: [], pinned: false, ...r }));

  const user = { id: 'demo', email: 'demo@orbit.mind' };
  const session = { user };
  const ok = data => Promise.resolve({ data, error: null });
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

  // Pretend AI: tidy the title and add tags a moment after saving
  function fakeEnrich(id) {
    setTimeout(() => {
      const r = rows.find(x => x.id === id); if (!r) return;
      if (r.kind === 'link') {
        const ig = /instagram\.com/.test(r.url || '');
        Object.assign(r, { creator: ig ? '@creator.demo' : '', creator_name: ig ? 'Demo Creator' : '', title: r.user_title ? r.title : (ig ? 'A reel you saved' : (r.domain || 'Saved link')), tags: ig ? ['reel', 'inspiration'] : ['link'] });
      } else if (!r.tags.length) r.tags = [r.kind];
      r.summary = r.summary || 'In the real app, AI writes a short summary here.';
      r.enriched = true;
    }, 1600);
  }

  function query(table) {
    let filter = null, single = false, op = 'select', payload = null;
    const q = {
      select() { return q; }, order() { return q; }, limit() { return q; },
      in(_c, ids) { filter = r => ids.includes(r.id); return q; },
      eq(_c, v) { filter = r => r.id === v; return run(); },
      single() { single = true; return run(); },
      insert(row) { op = 'insert'; payload = row; return q; },
      update(p) { op = 'update'; payload = p; return q; },
      delete() { op = 'delete'; return q; },
      then(res, rej) { return run().then(res, rej); },
    };
    function run() {
      if (op === 'insert') {
        const r = { id: uid(), created_at: new Date().toISOString(), tags: [], pinned: false, enriched: false, user_title: false, ...payload };
        rows.unshift(r); return ok(single ? { ...r } : [{ ...r }]);
      }
      if (op === 'update') { rows.filter(filter || (() => false)).forEach(r => Object.assign(r, payload)); return ok(null); }
      if (op === 'delete') { rows = rows.filter(r => !(filter && filter(r))); return ok(null); }
      const out = rows.filter(filter || (() => true)).map(r => ({ ...r, tags: [...(r.tags || [])] }));
      return ok(single ? out[0] : out);
    }
    return q;
  }

  return {
    from: query,
    auth: {
      getSession: () => ok({ session }),
      onAuthStateChange: cb => { setTimeout(() => cb('SIGNED_IN', session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      signOut: () => ok(null), signInWithPassword: () => ok({ session }), signUp: () => ok({ session }),
    },
    storage: {
      from: () => ({
        upload: (path, blob) => { files[path] = URL.createObjectURL(blob); return ok({ path }); },
        createSignedUrls: paths => ok(paths.map(p => ({ path: p, signedUrl: urls[p] || files[p] || null }))),
        createSignedUrl: p => ok({ signedUrl: urls[p] || files[p] || null }),
        remove: () => ok(null),
      }),
    },
    functions: { invoke: (_n, { body }) => { fakeEnrich(body.id); return ok({ ok: true }); } },
  };
}
