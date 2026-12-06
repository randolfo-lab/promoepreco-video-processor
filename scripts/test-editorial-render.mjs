import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = mkdtempSync(join(tmpdir(), "promo-editorial-render-"));
const sizes = {feed:[1080,1350],square:[1080,1080],story:[1080,1920],horizontal:[1280,720],
  "carousel-1":[1080,1350],"carousel-2":[1080,1350],"carousel-3":[1080,1350],reel:[1080,1920]};
try {
  const photo = join(root, "photo.jpg");
  execFileSync("ffmpeg", ["-v","error","-f","lavfi","-i","testsrc=size=720x540:rate=1",
    "-frames:v","1","-threads","1",photo]);
  const mock = join(root,"fetch.mjs");
  writeFileSync(mock, `import { readFileSync } from "node:fs";
    globalThis.fetch = async (url) => {
      if (String(url) !== "https://cf.shopee.com.br/fixture") throw new Error("unexpected_network");
      return new Response(readFileSync(${JSON.stringify(photo)}), {headers:{"content-type":"image/jpeg"}});
    };`);
  const payload = join(root,"job.json");
  writeFileSync(payload,JSON.stringify({id:"isolated",offerId:"fixture",photoUrl:"https://cf.shopee.com.br/fixture",
    formats:Object.keys(sizes),artwork:{title:"Produto sintético de homologação",marketplace:"Shopee",
      currentPrice:31,referencePrice:62,discount:50}}));
  execFileSync(process.execPath, ["--import",pathToFileURL(mock).href,"scripts/render-offer.mjs",payload,
    "src/promo-template-svg.ts",root], {stdio:"inherit",timeout:60000,env:{...process.env,HOME:root}});
  const {rendered,renderMs} = JSON.parse(readFileSync(join(root,"result.json"),"utf-8"));
  assert.ok(renderMs > 0);
  for (const [name,[width,height]] of Object.entries(sizes)) {
    const asset = rendered[name];
    const {streams:[video,...rest]} = JSON.parse(execFileSync("ffprobe",["-v","error",
      "-show_entries","stream=codec_name,width,height,duration","-of","json",asset.file]));
    assert.equal(video.width,width);
    assert.equal(video.height,height);
    assert.equal(video.codec_name,name==="reel"?"h264":"mjpeg");
    assert.equal(asset.mime,name==="reel"?"video/mp4":"image/jpeg");
    if(name==="reel") assert.equal(Number(video.duration),10);
    assert.equal(rest.length,0);
    assert.ok(asset.bytes > 100 && asset.bytes <= 1024 * 1024);
  }
  console.log("OK: four JPEG formats, three carousel JPEGs, one 10-second silent H.264 Reel.");
} finally {
  rmSync(root,{recursive:true,force:true});
}
