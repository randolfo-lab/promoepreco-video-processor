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
}
export const promoFontBuffers = [Uint8Array.from(atob(boldFontBase64), (value) => value.charCodeAt(0))];
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const colors = { red: "#a50e19", burgundy: "#680611", gold: "#ffd344", paper: "#fffaf1", ivory: "#fff3d1" };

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

const layouts = {
  feed: {
    brand: [44, 19, 520, 186], flag: [811, 110], panel: [53, 227, 475, 727],
    text: [563, 366, 51, 23], marketplace: 609, price: [552, 705, 469, 145],
    cta: [118, 1011, 844, 100], footer: [1182, 1228, 1266]
  },
  square: {
    brand: [39, 11, 460, 164], flag: [807, 99], panel: [52, 190, 470, 577],
    text: [553, 286, 46, 24], marketplace: 470, price: [540, 545, 483, 127],
    cta: [123, 815, 834, 83], footer: [956, 1000, 1033]
  },
  story: {
    brand: [165, 138, 750, 169], flag: [540, 368], panel: [65, 406, 950, 591],
    text: [82, 1102, 58, 37], marketplace: 1283, price: [69, 1380, 942, 141],
    cta: [124, 1594, 832, 101], footer: [1763, 1809, 1845]
  },
  horizontal: {
    brand: [32, 3, 386, 126], flag: [1009, 81], panel: [47, 139, 532, 411],
    text: [613, 203, 47, 29], marketplace: 374, price: [610, 435, 623, 105],
    cta: [178, 568, 924, 69], footer: [673, 702, 0]
  }
} as const;

export function buildPromoSvg(data: PromoArtworkData, photo: string, format: PromoFormat): string {
  const [width, height] = promoFormats[format];
  const { brand, flag, panel, text, marketplace, price, cta, footer } = layouts[format];
  const [bx, by, bw, bh] = brand;
  const [px, py, pw, ph] = panel;
  const [tx, ty, font, lineLimit] = text;
  const [vx, vy, vw, vh] = price;
  const [cx, cy, cw, ch] = cta;
  const [fx, fy] = flag;
  const reference = data.referencePrice === null ? "" : "DE " + money.format(data.referencePrice);
  const discount = data.discount !== null && data.discount > 0 ? String(data.discount) + "% OFF" : "";
  const priceText = money.format(data.currentPrice);
  const priceSpace = vw - (discount ? 174 : 34);
  const priceSize = Math.min(77, Math.floor(priceSpace / (priceText.length * .49)));
  const compact = format === "horizontal";
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">',
    '<defs><linearGradient id="red" x2="100%" y2="100%"><stop stop-color="#bf1717"/><stop offset=".56" stop-color="#750008"/><stop offset="1" stop-color="#270007"/></linearGradient>'
      + '<linearGradient id="gold" x2="0" y2="100%"><stop stop-color="#fff8a0"/><stop offset=".57" stop-color="#ffd036"/><stop offset="1" stop-color="#e68c02"/></linearGradient>'
      + '<linearGradient id="price" x2="0" y2="100%"><stop stop-color="#dc2318"/><stop offset="1" stop-color="#95070d"/></linearGradient></defs>',
    '<g font-family="Barlow Condensed" font-weight="700">',
    rect(0, 0, width, height, "url(#red)"),
    '<path d="M0 ' + Math.round(height * .23) + ' C ' + Math.round(width * .35) + ' ' + Math.round(height * .35)
      + ', ' + Math.round(width * .55) + ' ' + Math.round(height * .12) + ', ' + width + ' ' + Math.round(height * .2)
      + '" stroke="#ffb52c" stroke-width="5" opacity=".65" fill="none"/>',
    '<path d="M0 ' + Math.round(height * .96) + ' Q ' + Math.round(width * .45) + ' ' + Math.round(height * 1.06) + ', ' + width + ' ' + Math.round(height * .97)
      + '" stroke="#ffbf2d" stroke-width="5" opacity=".70" fill="none"/>',
    image("data:image/jpeg;base64," + approvedMark, bx, by, bw, bh),
    label("OFERTA DO DIA", fx, fy, compact ? 41 : 48, colors.gold, "middle"),
    rect(fx - 115, fy + 14, 230, 5, colors.gold, 3),
    rect(px - 4, py - 4, pw + 8, ph + 8, "url(#gold)", 32),
    rect(px, py, pw, ph, colors.paper, 29),
    image(photo, px + 16, py + 18, pw - 32, ph - 36),
    ...titleLines(data.title, lineLimit, 3).map((line, index) => (
      label(line, tx, ty + index * Math.round(font * 1.06), font, "#ffffff")
    )),
    rect(tx - 1, marketplace - 35, 218, 48, colors.paper, 14),
    label(data.marketplace.slice(0, 23), tx + 108, marketplace, 34, colors.burgundy, "middle"),
    reference ? label(reference, vx, vy - 16, 31, colors.ivory) : "",
    rect(vx - 3, vy - 3, vw + 6, vh + 6, colors.ivory, 21),
    rect(vx, vy, vw, vh, "url(#price)", 19),
    label(priceText, vx + 18, vy + Math.round(vh * 0.75), priceSize, "#ffe33d"),
    discount ? rect(vx + vw - 153, vy + 14, 139, vh - 28, "url(#gold)", 16) : "",
    discount ? label(discount, vx + vw - 84, vy + Math.round(vh * .63), 38, colors.burgundy, "middle") : "",
    rect(cx - 4, cy - 4, cw + 8, ch + 8, colors.ivory, 31),
    rect(cx, cy, cw, ch, "url(#gold)", 28),
    label("VER OFERTA AGORA!", width / 2, cy + Math.round(ch * .67), compact ? 41 : 53, colors.burgundy, "middle"),
    label("promoepreco.shop", width / 2, footer[0], compact ? 30 : 49, "#ffffff", "middle"),
    label(compact ? "Preço e disponibilidade podem mudar." : "@promo.preco.achadinhos", width / 2, footer[1], compact ? 20 : 27, colors.ivory, "middle"),
    footer[2] ? label("Preço e disponibilidade podem mudar.", width / 2, footer[2], 24, "#ffffff", "middle") : "",
    "</g></svg>"
  ].join("");
}

