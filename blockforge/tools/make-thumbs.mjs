// Gera as miniaturas da tela inicial (apps/web/src/assets/thumbs.zip).
// uso: npm run dev em outro terminal; depois: node tools/make-thumbs.mjs [id…]   (requer o pacote playwright)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, zipSync } from 'fflate';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv.slice(2);
const out = new URL('../apps/web/src/assets/thumbs.zip', import.meta.url);
const files = {};
let all = [];
if (only.length) for (const [n, b] of Object.entries(unzipSync(readFileSync(out)))) files[n] = [b, { level: 0 }];
const shoot = async (part, of) => {
  const page = await browser.newPage({ viewport: { width: 860, height: 300 } });
  await page.goto('http://localhost:5173');
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(() => { window.__blockforge.viewer.setGhost('off'); window.__blockforge.viewer.setTheme(false); return window.__blockforge.cards.map((c) => c.id); });
  all = ids;
  page.setDefaultTimeout(30_000);
  let n = 0;
  for (const id of ids.filter((id) => !only.length || only.includes(id)).filter((_, i) => i % of === part)) {
    const url = await page.evaluate(async (id) => { const b = window.__blockforge; await b.enter(b.cards.find((c) => c.id === id).open); return b.viewer.snapshot(320, 240); }, id);
    files[`${id}.webp`] = [Buffer.from(url.split(',')[1], 'base64'), { level: 0 }];
    if (++n % 25 === 0) console.log(`parte ${part + 1}: ${n}`);
  }
};
await Promise.all([0, 1, 2, 3].map((i) => shoot(i, 4)));
await browser.close();
for (const n of Object.keys(files)) if (!all.includes(n.slice(0, -5))) delete files[n];
const zip = zipSync(Object.fromEntries(Object.entries(files).sort()), { mtime: new Date('2026-01-01T00:00:00Z') });
writeFileSync(out, zip);
console.log(Object.keys(files).length, 'miniaturas', Math.round(zip.length / 1024), 'KB');
