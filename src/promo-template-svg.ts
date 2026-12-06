// Canonical approved artwork (vendored for a credential-free GitHub runner).
import approvedMark from "./brand-assets/promo-template-approved-mark.ts";
import { boldFontBase64 } from "./brand-assets/barlow-condensed-bold.ts";
import { promoFormats, type PromoFormat } from "./promo-template-formats.ts";

export interface PromoArtworkData {
  title: string;
  marketplace: string;
  currentPrice: number;
  referencePrice: number | null;
  discount: number | null;
  verifiedAttribute?: string;
}
export const promoFontBuffers = [Uint8Array.from(atob(boldFontBase64), (value) => value.charCodeAt(0))];
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const colors = { burgundy: "#680611", gold: "#ffd344", paper: "#fffaf1", ivory: "#fff3d1" };

function xml(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[<>&"']/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;"
  })[char]!);
}

function titleLines(title: string, limit: number, maxLines: number): string[] {
  const words = title.trim().replace(/\s+/g, " ").split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? current + " " + word : word;
    if (next.length <= limit) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (lines.length >= maxLines) break;
    current = word.length > limit ? word.slice(0, limit - 1) + "…" : word;
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.join(" ") !== words.join(" ")) {
    const last = lines.length - 1;
    if (!lines[last]?.endsWith("…")) lines[last] = lines[last].slice(0, limit - 1).trimEnd() + "…";
  }
  return lines;
}

function rect(x: number, y: number, width: number, height: number, fill: string, radius = 0): string {
  return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height
    + '" rx="' + radius + '" fill="' + fill + '"/>';
}

function label(value: string, x: number, y: number, size: number, fill: string, anchor = "start"): string {
  return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill
    + '" text-anchor="' + anchor + '">' + xml(value) + '</text>';
}

function image(href: string, x: number, y: number, width: number, height: number): string {
  return '<image x="' + x + '" y="' + y + '" width="' + width + '" height="' + height
    + '" preserveAspectRatio="xMidYMid meet" href="' + href + '"/>';
}


type Slide = "premium" | "intro" | "detail" | "offer";

export function buildPromoSvg(data: PromoArtworkData, photo: string, format: PromoFormat, slide: Slide = "premium"): string {
  const [w,h] = promoFormats[format];
  if (!Number.isFinite(data.currentPrice) || data.currentPrice <= 0 || !data.title.trim() || !data.marketplace.trim())
    throw new Error("invalid_verified_offer");
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo))
    throw new Error("invalid_original_photo");
  const wide = format === "horizontal";
  const tall = format === "story";
  const split = format === "feed" && (slide === "premium" || slide === "offer");
  const showPrice = slide === "premium" || slide === "offer";
  const titleX = wide ? 675 : split ? 550 : 64;
  const titleY = wide ? 242 : split ? 395 : tall ? 1280 : h - 330;
  const lines = titleLines(data.title, wide ? 24 : split ? 25 : 42, wide ? 3 : split ? 5 : 2);
  const size = wide ? 43 : split ? 44 : 47;
  const imageTop = wide ? 145 : split ? 346 : 175;
  const imageWidth = wide ? 560 : split ? 440 : slide === "detail" ? 770 : w - 128;
  const imageX = wide || split ? 62 : (w - imageWidth) / 2;
  const imageHeight = wide ? 467 : split ? 562 : titleY - imageTop - 68;
  const price = money.format(data.currentPrice);
  const ref = data.referencePrice && data.referencePrice > data.currentPrice ? data.referencePrice : null;
  const saving = ref ? Math.min(99, Math.floor((1 - data.currentPrice / ref) * 100 + 0.0001)) : 0;
  const discount = saving && Number.isInteger(data.discount) && data.discount! > 0 ? Math.min(saving, data.discount!) : 0;
  const priceY = wide ? 506 : split ? 785 : titleY + (tall ? 240 : 172);
  const badgeY = wide ? 153 : split ? 316 : 75;
  const footerY = tall ? 1755 : h - 48;
  const headerLogoWidth = wide ? 291 : split ? 510 : 348;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">',
    '<g font-family="Barlow Condensed" font-weight="700">',
    rect(0,0,w,h,colors.burgundy), rect(0,0,w,8,colors.gold),
    image("data:image/jpeg;base64,"+approvedMark,split ? 285 : 54,22,headerLogoWidth,split ? 193 : 130),
    rect(split ? titleX : w-288,badgeY-38,224,53,colors.paper,8),
    label(data.marketplace,split ? titleX+112 : w-176,badgeY,33,colors.burgundy,"middle"),
    rect(imageX,imageTop,imageWidth,imageHeight,colors.paper,12),
    image(photo,imageX+8,imageTop+8,imageWidth-16,imageHeight-16),
    ...lines.map((line,n)=>label(line,titleX,titleY+n*(size+3),size,"#ffffff")),
    slide === "detail" ? label("Fotografia do catálogo",titleX,titleY+132,32,colors.ivory) : "",
    slide === "intro" && data.verifiedAttribute ? label(titleLines(data.verifiedAttribute,42,1)[0],titleX,titleY+132,32,colors.ivory) : "",
    showPrice ? label(price,titleX,priceY,price.length>14?58:74,colors.gold) : "",
    showPrice && ref ? label("De "+money.format(ref)+(discount?"  ·  "+discount+"% OFF":""),wide||split?titleX:titleX+410,wide||split?priceY+56:priceY-18,31,colors.ivory) : "",
    slide === "offer" ? label("Acesse em promoepreco.shop",titleX,split?priceY+120:priceY+70,32,colors.ivory) : "",
    rect(62,footerY-61,w-124,2,colors.gold),
    label("promoepreco.shop",64,footerY,31,"#fffaf1"),
    label("Preço e disponibilidade podem mudar",w-64,footerY,26,colors.ivory,"end"),
    "</g></svg>"
  ].join("");
}
