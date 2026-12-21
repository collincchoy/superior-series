/**
 * Builds the printed launch sheet: letter paper, landscape, both sides, folded in half.
 *   node docs/launch/build.mjs <path to playwright-core> <path to a Chromium binary>
 * Writes public/arni/launch/arni-launch-sheet.pdf, linked from the sprite inventory page (and page previews
 * with PREVIEW=<dir>). The four boxes are blank: write in a code from src/lib/arni/unlockCodes.ts by hand.
 */
import { writeFileSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const A = pathToFileURL(join(here, "../../public/arni/assets")).href;
const OUT = join(here, "../../public/arni/launch/arni-launch-sheet.pdf");
const I = pathToFileURL(join(here, "img")).href;
const art = (f, style = "", cls = "") => `<img class="${cls}" src="${A}/${f}.svg" style="${style}">`;

const css = `
@page{size:11in 8.5in;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Arial Rounded MT Bold","Nunito",system-ui,sans-serif;color:#2b2050;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-size:10.5pt;line-height:1.25}
.page{width:11in;height:8.5in;display:flex;page-break-after:always;overflow:hidden;background:#fff}
.page:last-child{page-break-after:auto}
.panel{width:5.5in;height:8.5in;padding:.35in;position:relative;display:flex;flex-direction:column;overflow:hidden}
h2{font-size:23pt;line-height:1;color:#4b2fa3;font-weight:400}
h2 b{color:#e8542a;font-weight:400}
.sub{font-size:10.5pt;color:#5b5080;margin-top:.04in}
img{display:block}
/* front */
.front .card{position:relative;flex:1;border-radius:.3in;overflow:hidden;background:#ffe27a;border:.05in solid #2b2050}
.front svg.rays{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute}
.title{position:absolute;left:0;right:0;top:.92in;text-align:center;line-height:.86;color:#fff;-webkit-text-stroke:.13in #2b2050;paint-order:stroke fill}
.kicker{position:absolute;top:.28in;left:.5in;right:.5in;background:#e8542a;color:#fff;text-align:center;font-size:21pt;padding:.08in 0;border-radius:.12in;border:.035in solid #2b2050;transform:rotate(-2deg)}
.live{position:absolute;color:#2b2050;background:#fff;border:.035in solid #2b2050;border-radius:.5in;padding:.07in .28in;font-size:19pt;left:50%;transform:translateX(-50%) rotate(-2deg);top:3.02in;white-space:nowrap}
.stats{position:absolute;left:.18in;right:.18in;bottom:.18in;display:flex;gap:.09in}
.stat{flex:1;background:#fff;border:.03in solid #2b2050;border-radius:.13in;text-align:center;padding:.07in 0;font-size:9pt;line-height:1.1}
.stat b{display:block;font-size:25pt;line-height:1;color:#e8542a;font-weight:400}
/* inside left */
.world{position:relative;border-radius:.16in;overflow:hidden;border:.03in solid #2b2050;height:1.42in;margin-top:.1in;background-repeat:no-repeat}
.world p{position:absolute;left:0;bottom:0;background:#2b2050;color:#fff;font-size:9.5pt;padding:.06in .14in;border-top-right-radius:.14in}
.world p b{color:#ffd95a;font-weight:400;font-size:13pt}
.world p.r{left:auto;right:0;border-radius:.14in 0 0 0}
.bonus{margin-top:.12in;flex:1;border-radius:.16in;background:#33216e;color:#fff;padding:.13in .16in;display:flex;flex-direction:column;border:.03in solid #2b2050}
.bonus h3{font-weight:400;font-size:17pt;color:#ffd95a;text-align:center;line-height:1}
.myst{display:flex;gap:.14in;flex:1;margin-top:.1in}
.myst div{flex:1;border-radius:.12in;background:#6450ad;position:relative;overflow:hidden;text-align:center}
.myst span{position:absolute;left:0;right:0;bottom:.07in;font-size:10pt;color:#fff}
/* inside right */
.powers{display:grid;grid-template-columns:repeat(4,1fr);gap:.09in .06in;margin-top:.1in}
.powers div{text-align:center;font-size:8.8pt;line-height:1.1}
.powers img{width:.6in;height:.6in;margin:0 auto .03in}
.box{border-radius:.16in;padding:.13in .16in;margin-top:.13in}
.babies{display:flex;flex-wrap:wrap;justify-content:center;gap:.02in .05in;margin:.05in 0}
.babies img{width:.59in;height:.59in}
.small{font-size:9.5pt}
.shop{display:flex;align-items:center;justify-content:space-between;height:.48in;margin-top:.07in}
.shop img{height:.4in;max-width:.56in;object-fit:contain}
/* back */
.ticket{border:.04in dashed #a86a00;background:#ffe27a;border-radius:.2in;padding:.2in .2in .18in;text-align:center}
.ticket h2{color:#2b2050}
.code{display:flex;justify-content:center;gap:.14in;margin:.15in 0 .14in}
.code i{font-style:normal;width:.78in;height:.92in;background:#fff;border:.035in solid #2b2050;border-radius:.12in;font-size:44pt;line-height:.85in}
ol{list-style:none;counter-reset:n;text-align:left}
ol li{counter-increment:n;padding-left:.33in;position:relative;margin-top:.07in;font-size:11pt;min-height:.24in}
ol li:before{content:counter(n);position:absolute;left:0;top:-.02in;width:.24in;height:.24in;border-radius:50%;background:#e8542a;color:#fff;text-align:center;font-size:10pt;line-height:.24in}
.race{background:#dff3ff;display:flex;gap:.16in;align-items:center}
.race h2{font-size:18pt}
ul{list-style:none;margin-top:.06in}
ul li{padding-left:.2in;position:relative;margin-top:.05in;font-size:10pt}
ul li:before{content:"★";position:absolute;left:0;color:#e8542a}
.foot{margin-top:auto;display:flex;gap:.18in;align-items:center}
.foot img{width:.95in;height:.95in}
`;

const rays = `<svg class="rays" viewBox="-50 -62 100 150" preserveAspectRatio="xMidYMid slice">${Array.from({ length: 18 }, (_, i) => {
  const a = (i * 20 * Math.PI) / 180, b = a + (10 * Math.PI) / 180;
  return `<path d="M0 0L${200 * Math.cos(a)} ${200 * Math.sin(a)}L${200 * Math.cos(b)} ${200 * Math.sin(b)}Z" fill="#ffcf3f"/>`;
}).join("")}</svg>`;

const front = `<section class="panel front"><div class="card">${rays}
<div class="kicker">MASSIVE UPDATE!</div>
<div class="title"><span style="font-size:78pt">ARNI</span><br><span style="font-size:78pt">REX</span></div>
<div class="title" style="top:1.72in;left:.4in;right:auto;font-size:32pt;color:#ffd95a;-webkit-text-stroke-width:.1in;transform:rotate(-8deg)">vs.</div>
<div class="live">Live today!</div>
<div class="abs" style="left:0;right:0;bottom:0;height:1.62in;background:#6fce4a;border-top:.04in solid #2b2050"></div>
${art("skyrex/idle", "right:.42in;top:3.42in;width:1.72in", "abs")}
${art("skyrex/pod", "right:.12in;top:4.78in;width:2.3in", "abs")}
${art("arni-idle", "left:.22in;top:4.12in;width:2.3in", "abs")}
${art("babies/pip", "left:1.62in;top:5.72in;width:.72in", "abs")}
${art("babies/beep", "left:2.32in;top:5.8in;width:.68in", "abs")}
<div class="stats"><div class="stat"><b>3</b>new worlds</div><div class="stat"><b>21</b>new levels</div><div class="stat"><b>8</b>power-ups</div><div class="stat"><b>90</b>buddies</div></div>
</div></section>`;

const world = (img, size, pos, name, text, side = "") => `<div class="world" style="background-image:url(${I}/${img}.png);background-size:${size};background-position:${pos}"><p class="${side}"><b>${name}</b><br>${text}</p></div>`;
const left = `<section class="panel"><h2><b>3</b> new worlds to explore</h2>
${world("peaks", "150%", "80% 90%", "Frozen Peaks", "Slip, slide and outrun an avalanche", "r")}
${world("lagoon", "150%", "42% 54%", "Lagoon", "Swim with sharks and ride the tide", "r")}
${world("sky", "150%", "19% 31%", "Sky", "Bounce over balloons to Rex’s airship")}
<ul><li>3 new bosses, and Rex has learned some tricks</li><li>Original levels remixed: hunt for a tower, a cave and a sewer</li></ul>
<div class="bonus"><h3>+ 2 BONUS WORLDS?!</h3><div class="myst">
<div><svg class="abs" style="left:0;top:0;width:100%;height:100%" viewBox="0 0 196 150" preserveAspectRatio="xMidYMax slice"><circle cx="128" cy="52" r="30" fill="#ffe9a3"/><path d="M0 150V112Q60 98 110 82Q128 74 146 84Q170 98 196 102V150Z" fill="#33216e"/></svg><img class="abs" src="${I}/mystery.svg" style="width:.5in;left:1.07in;top:.42in"><span>Did you hear something?</span></div>
<div><svg class="abs" style="left:0;top:0;width:100%;height:100%" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M44 0L56 0L78 46L22 46Z" fill="#ffe27a" opacity=".55"/><ellipse cx="50" cy="46" rx="28" ry="4" fill="#ffe27a"/></svg><b class="abs" style="left:0;right:0;top:.17in;font-size:26pt;font-weight:400;color:#33216e">?</b><span>A special VIP appearance</span></div>
</div></div></section>`;

const P = [["powerup-wings", "Wings"], ["powerup-claws", "Climbing claws"], ["powerup-jetpack", "Jet pack"], ["powerup-dig", "Dig claws"], ["peaks/powerup-ice-breath", "Ice breath"], ["powerup-fins", "Swim fins"], ["powerup-baby", "Baby Arni"], ["powerup-mega", "MEGA Arni"]];
const B = ["pip", "fern", "beep", "sprocket", "snowball", "mittens", "yodel", "bubbles", "kelp", "pearl", "breezy", "nimbus", "gusty", "stormy"];
const right = `<section class="panel"><h2><b>8</b> new power-ups</h2>
<div class="powers">${P.map(([f, n]) => `<div>${art(f)}${n}</div>`).join("")}</div>
<div class="box" style="background:#e6f8dc"><h2><b>90</b> buddies to hatch</h2><div class="babies">${B.map((b) => art("babies/" + b)).join("")}</div>
<p class="small">Pick a buddy to follow Arni and use its special power! Every level can earn you 3 eggs:</p><ul><li>Finish the level</li><li>Find all 3 hidden eggs in one run</li><li>Beat every baddie</li></ul></div>
<div class="box" style="background:#ffeede"><h2>A shop!</h2><p class="small">Spend your coins on hats, trails, colors, treats and more.</p>
<div class="shop">${["cosmetics/hat-viking", "cosmetics/hat-propeller", "cosmetics/hat-crown", "cosmetics/hat-party", "cosmetics/arni-blue-idle", "cosmetics/arni-pink-idle", "treats/heart"].map((f) => art(f)).join("")}</div></div>
<div class="box" style="background:#ece6ff;display:flex;gap:.15in;align-items:center;margin-top:auto"><svg viewBox="0 0 60 60" style="width:.72in;flex:none"><circle cx="30" cy="30" r="28" fill="#fff" stroke="#2b2050" stroke-width="3"/><path d="M8 30l7-6v12zM52 30l-7-6v12zM30 52l-6-7h12z" fill="#2b2050"/><circle cx="35" cy="28" r="12" fill="#e8542a" stroke="#2b2050" stroke-width="3"/></svg>
<p class="small"><span style="font-size:14pt;color:#4b2fa3">New touch joystick</span><br>Miss the old buttons? Go to Settings, tap Controls, and pick Buttons.</p></div></section>`;

const race = `<div class="box race"><svg viewBox="0 0 60 66" style="width:.78in;flex:none"><rect x="25" y="1" width="10" height="9" fill="#2b2050"/><circle cx="30" cy="37" r="26" fill="#fff" stroke="#2b2050" stroke-width="4"/><path d="M30 37V20M30 37l10 7" stroke="#e8542a" stroke-width="4" stroke-linecap="round"/></svg><div><h2>Can you beat Collin?</h2><p class="small" style="margin-top:.05in">Win all 3 trophies in a level to unlock Collin’s time. Then race it!</p></div></div>`;
const foot = `<div class="foot"><img src="${I}/qr.svg"><p class="small"><span style="font-size:14pt;color:#4b2fa3">Scan to play</span><br>Already have Arni on your home screen? Open it there to keep your progress. Use Wi-Fi the first time.</p></div>`;
const hub = (h, pos) => `<div class="world" style="height:${h};margin-top:.13in;background-image:url(${I}/hub.png);background-size:112%;background-position:${pos}"><p><b>The World Hub</b><br>Your new home. Your babies live here too!</p></div>`;

const back = `<section class="panel"><div class="ticket"><h2>Your secret code</h2><div class="code">${"<i></i>".repeat(4)}</div>
<ol><li>Open Arni vs. Rex</li><li>Tap “Got a secret code?”</li><li>Type your code to get a special buddy</li></ol></div>
${hub("2.45in", "30% 88%")}${race}${foot}</section>`;

const [pw, chrome] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(join(pw, "index.mjs")).href);
const browser = await chromium.launch({ executablePath: chrome });
const file = join(here, ".sheet.html");
writeFileSync(file, `<!doctype html><meta charset="utf-8"><title>Arni vs. Rex: massive update</title><style>${css}</style><div class="page">${back}${front}</div><div class="page">${left}${right}</div>`);
const page = await browser.newPage({ viewport: { width: 1056, height: 816 }, deviceScaleFactor: 1.8 });
await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
// Nothing may spill out of a panel, and every picture must load.
const bad = await page.evaluate(() => [
  ...[...document.querySelectorAll(".panel,.bonus,.box,.ticket")].filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => `overflow: ${e.className} ${e.scrollHeight}>${e.clientHeight} ${e.textContent.trim().slice(0, 30)}`),
  ...[...document.images].filter((i) => !i.naturalWidth).map((i) => `missing: ${i.src}`),
]);
if (bad.length) { console.error(bad); process.exitCode = 1; }
await page.pdf({ path: OUT, width: "11in", height: "8.5in", printBackground: true });
if (process.env.PREVIEW) for (const [i, el] of (await page.$$(".page")).entries()) await el.screenshot({ path: join(process.env.PREVIEW, `sheet-${i + 1}.png`) });
unlinkSync(file);
await browser.close();
