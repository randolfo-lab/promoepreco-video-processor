#!/usr/bin/env node
// Renders synthetic fixtures locally, never calls publication endpoints.
import { mkdir, writeFile, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";
const [modulePath, outputDir] = process.argv.slice(2);
if (!modulePath || !outputDir) throw new Error("usage: node scripts/test-layout.mjs layout.mjs out/");
const { buildPromoSvg, promoFontBuffers } = await import(pathToFileURL(path.resolve(modulePath)).href);
const fontDir=path.join(os.homedir(),".local","share","fonts");
await mkdir(fontDir,{recursive:true});
await writeFile(path.join(fontDir,"PromoBarlowCondensedBold.ttf"),Buffer.from(promoFontBuffers[0]));
execFileSync("fc-cache",["-f",fontDir],{stdio:"ignore"});
await mkdir(outputDir,{recursive:true});
// An artificial sample image and numbers are used only for rendering tests.
const photoPath=path.join(outputDir,"fixture.jpg");
execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","color=c=white:s=600x600:d=0.1","-frames:v","1",photoPath]);
const fs=await import("node:fs/promises");
const photo="data:image/jpeg;base64,"+(await fs.readFile(photoPath)).toString("base64");
const art={title:"Produto de teste para validar layout",marketplace:"Shopee",currentPrice:19.99,referencePrice:39.98,discount:50};
for(const [format,[w,h]] of Object.entries({feed:[1080,1350],square:[1080,1080],story:[1080,1920],horizontal:[1280,720]})){
  const svg=buildPromoSvg(art,photo,format);
  const svgPath=path.join(outputDir,format+".svg"),png=path.join(outputDir,format+".png"),jpg=path.join(outputDir,format+".jpg");
  await writeFile(svgPath,svg);
  execFileSync("rsvg-convert",["-f","png","-o",png,svgPath]);
  execFileSync("ffmpeg",["-v","error","-y","-i",png,"-frames:v","1","-q:v","3",jpg]);
  const dimensions=JSON.parse(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=width,height","-of","json",jpg]).toString()).streams[0];
  const bytes=(await stat(jpg)).size;
  if(dimensions.width!==w || dimensions.height!==h || bytes<3000)throw Error("render_fixture_invalid:"+format);
  console.log(format,w,h,bytes);
}
