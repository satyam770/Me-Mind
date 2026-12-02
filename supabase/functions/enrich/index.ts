// Orbit Mind — "enrich" Edge Function
// Gives every saved item a title, summary, tags and colour using Claude.
// For links it also reads the page's preview (title, description, cover image).
// Needs one secret: ANTHROPIC_API_KEY  (optional: CLAUDE_MODEL)

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const COLORS = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink", "brown", "black", "white", "grey"];
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).trim();
}
function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1] || "") : "";
}

async function readPage(url: string) {
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Accept-Language": "en" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok || !(r.headers.get("content-type") || "").includes("html")) return null;
    const html = (await r.text()).slice(0, 1_500_000);
    const title = meta(html, "og:title") || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || "");
    const description = meta(html, "og:description") || meta(html, "description");
    let image = meta(html, "og:image") || meta(html, "twitter:image");
    if (image) { try { image = new URL(image, r.url).href; } catch { image = ""; } }
    return { title, description, image };
  } catch { return null; }
}

function youtubeId(url: string) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}
const IMG_TYPES = /image\/(png|jpeg|jpg|webp|gif)/;

// Save a cover image for a link into the person's storage folder
async function saveCover(sb: ReturnType<typeof createClient>, it: Record<string, any>, imageUrl: string, content: unknown[], patch: Record<string, unknown>) {
  try {
    const ir = await fetch(imageUrl, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
    const type = (ir.headers.get("content-type") || "image/jpeg").split(";")[0];
    const buf = await ir.arrayBuffer();
    if (!ir.ok || !type.startsWith("image/") || buf.byteLength < 1500 || buf.byteLength > 4_500_000) return false;
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const path = `${it.user_id}/${it.id}-cover.${ext}`;
    const up = await sb.storage.from("media").upload(path, buf, { contentType: type, upsert: true });
    if (up.error) return false;
    patch.img_path = path;
    if (IMG_TYPES.test(type)) content.push({ type: "image", source: { type: "base64", media_type: type, data: toBase64(buf) } });
    return true;
  } catch { return false; }
}

async function askClaude(content: unknown[]) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5",
      max_tokens: 400,
      messages: [{ role: "user", content }],
    }),
  });
  if (!r.ok) throw new Error("Claude " + r.status + ": " + (await r.text()).slice(0, 300));
  const data = await r.json();
  const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
  const m = text.match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : {};
}

async function work(sb: ReturnType<typeof createClient>, id: string) {
  const { data: it, error } = await sb.from("items").select("*").eq("id", id).single();
  if (error || !it) return;
  const patch: Record<string, unknown> = { enriched: true };
  try {
    const content: unknown[] = [];
    let context = "";

    if (it.kind === "link" && it.url) {
      const yt = youtubeId(it.url);
      const page = await readPage(it.url);
      if (page) context = `Page title: ${page.title}\nPage description: ${page.description}`;
      if (!it.img_path) {
        let ok = false;
        if (yt) ok = await saveCover(sb, it, `https://i.ytimg.com/vi/${yt}/maxresdefault.jpg`, content, patch)
          || await saveCover(sb, it, `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, content, patch);
        if (!ok && page?.image) await saveCover(sb, it, page.image, content, patch);
      }
    }

    // Pictures the AI can look at: the image itself, or a video/PDF thumbnail
    if (it.kind !== "link" && it.img_path) {
      const { data: blob } = await sb.storage.from("media").download(it.img_path);
      if (blob && blob.size < 4_500_000) content.push({ type: "image", source: { type: "base64", media_type: blob.type || "image/jpeg", data: toBase64(await blob.arrayBuffer()) } });
    }
    // Small PDFs: let the AI read the document itself
    if (it.kind === "pdf" && it.file_path && it.file_size && it.file_size < 8_000_000) {
      const { data: blob } = await sb.storage.from("media").download(it.file_path);
      if (blob) content.unshift({ type: "document", source: { type: "base64", media_type: "application/pdf", data: toBase64(await blob.arrayBuffer()) } });
    }

    content.push({
      type: "text",
      text: `You organise a private visual bookmark library (like a moodboard + notes app).
Describe the saved item. Reply with JSON only:
{"title":"<= 8 words, specific","summary":"1-2 plain sentences: what it is and why it might be useful","tags":["3-6 short lowercase tags"],"color":"one of ${COLORS.join(", ")} — the item's dominant or brand colour"}

Kind: ${it.kind}
${it.url ? "URL: " + it.url : ""}
${context}
${it.text ? "Text: " + String(it.text).slice(0, 6000) : ""}
${it.note ? "User note: " + String(it.note).slice(0, 2000) : ""}
${it.file_name ? `File: ${it.file_name} (${it.file_type || "unknown type"}, ${Math.round((it.file_size || 0) / 1024)} KB${it.pages ? ", " + it.pages + " pages" : ""}${it.duration ? ", " + it.duration + "s long" : ""})` : ""}
${it.kind === "video" ? "The attached image is a frame from the video." : ""}
${it.kind === "file" ? "You only have the file name and type — keep the summary to what they reveal." : ""}`,
    });

    const j = await askClaude(content);
    if (j.title && !it.user_title) patch.title = String(j.title).slice(0, 90);
    if (j.summary) patch.summary = String(j.summary).slice(0, 500);
    if (Array.isArray(j.tags)) {
      patch.tags = [...new Set([...(it.tags || []), ...j.tags.map((t: unknown) => String(t).toLowerCase().trim()).filter(Boolean)])].slice(0, 8);
    }
    if (!it.color_name && COLORS.includes(j.color)) patch.color_name = j.color;
  } catch (e) {
    console.error("enrich failed", id, e);
  }
  await sb.from("items").update(patch).eq("id", id);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Not signed in" }, 401);
  let id = "";
  try { ({ id } = await req.json()); } catch { /* empty */ }
  if (!id) return json({ error: "Missing id" }, 400);

  // Act as the signed-in person, so database rules keep everyone's items private.
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: "Not signed in" }, 401);

  // Answer straight away; keep working after the phone app has closed.
  // @ts-ignore EdgeRuntime is provided by Supabase
  EdgeRuntime.waitUntil(work(sb, id));
  return json({ ok: true }, 202);
});
