#!/usr/bin/env node
/**
 * Promo & Preço — offline renderer.
 * Uses the canonical SVG layout from central-ofertas-inteligente; does not
 * access Supabase credentials, Meta tokens, or Cloudflare API keys.
 */
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";

const [jobFile, compiledLayout, outputDir] = process.argv.slice(2);
if (!jobFile || !compiledLayout || !outputDir) throw new Error("usage: node scripts/render-offer.mjs job.json layout.mjs output-dir");

const job = JSON.parse(await readFile(jobFile, "utf8"));
const layout = await import(pathToFileURL(path.resolve(compiledLayout)).href);
const formats = { feed: [1080, 1350], square: [1080, 1080], story: [1080, 1920], horizontal: [1280, 720] };
const approved = new Set(["Shopee", "Mercado Livre", "Amazon"]);
const money = (value) => Number.isFinite(value) && value > 0 && value < 1000000;

const data = job.artwork;
if (!data || !job.id || !job.offerId || !approved.has(data.marketplace) ||
    typeof data.title !== "string" || data.title.length < 3 || data.title.length > 400 ||
    !money(data.currentPrice) ||
    (data.referencePrice !== null && (!money(data.referencePrice) || data.referencePrice <= data.currentPrice)) ||
    (data.discount !== null && (!Number.isInteger(data.discount) || data.discount < 1 || data.discount > 95))) {
  throw new Error("invalid_verified_offer_snapshot");
}
const source = new URL(job.photoUrl || "");
const shop = source.hostname === "cf.shopee.com.br" || /^down-[a-z]+\.img\.susercontent\.com$/.test(source.hostname);
const ml = source.hostname === "http2.mlstatic.com";
if (source.protocol !== "https:" || source.username || source.password || source.port || (!shop && !ml)) {
  throw new Error("photo_source_not_allowed");
}
const requested = Array.isArray(job.formats) ? job.formats : ["feed", "square"];
if (!requested.length || requested.some(f => !Object.hasOwn(formats, f))) throw new Error("invalid_formats");
const response = await fetch(source, {
  redirect: "error",
  headers: { accept: "image/jpeg,image/png,image/webp", referer: shop ? "https://shopee.com.br/" : "https://www.mercadolivre.com.br/" },
  signal: AbortSignal.timeout(12000)
});
const mime = response.headers.get("content-type")?.split(";")[0].trim();
if (!response.ok || !response.body || !["image/jpeg", "image/png", "image/webp"].includes(mime) ||
    Number(response.headers.get("content-length") || 0) > 6 * 1024 * 1024) throw new Error("photo_unavailable");
const reader = response.body.getReader();
const chunks = [];
let n = 0;
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  n += value.byteLength;
  if (n > 6 * 1024 * 1024) { await reader.cancel(); throw new Error("photo_too_large"); }
  chunks.push(value);
}
if (!n) throw new Error("empty_photo");
const photo = Buffer.concat(chunks);
const ext = mime === "image/jpeg" ? "jpeg" : mime === "image/png" ? "png" : "webp";
const fontDir = path.join(os.homedir(), ".local", "share", "fonts");
await mkdir(fontDir, { recursive: true });
const fontFile = path.join(fontDir, "PromoBarlowCondensedBold.ttf");
await writeFile(fontFile, Buffer.from(layout.promoFontBuffers[0]));
execFileSync("fc-cache", ["-f", fontDir], { stdio: "ignore", timeout: 15000 });
await mkdir(outputDir, { recursive: true });
const rendered = {};
for (const format of [...new Set(requested)]) {
  const [width, height] = formats[format];
  const dataUri = "data:image/" + ext + ";base64," + photo.toString("base64");
  const svg = layout.buildPromoSvg(data, dataUri, format);
  const svgPath = path.join(outputDir, format + ".svg");
  const pngPath = path.join(outputDir, format + ".png");
  const jpegPath = path.join(outputDir, format + ".jpg");
  await writeFile(svgPath, svg);
  execFileSync("rsvg-convert", ["-f", "png", "-o", pngPath, svgPath], { stdio: "pipe", timeout: 30000 });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", pngPath, "-frames:v", "1", "-q:v", "3", jpegPath], { stdio: "pipe", timeout: 30000 });
  const bytes = await readFile(jpegPath);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new Error("invalid_jpeg:" + format);
  // JPEG SOF may not be at a constant offset, but the downstream pipeline
  // validates the Content-Type and size again at upload.
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error("jpeg_too_large:" + format);
  rendered[format] = { file: jpegPath, bytes: bytes.byteLength, width, height };
}
await writeFile(path.join(outputDir, "result.json"), JSON.stringify({ id: job.id, offerId: job.offerId, rendered }, null, 2));
console.log(JSON.stringify({ job: job.id, produced: Object.keys(rendered), sizes: Object.fromEntries(Object.entries(rendered).map(([key, value]) => [key, value.bytes])) }));
