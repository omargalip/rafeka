// node publish.js batch.json [--dry] [--auto] [--platforms tiktok,youtube,instagram,facebook] [--only 2027-01-05]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const build = require('./captions');
const { pause, sleep, rnd } = require('./human');
const MAX_PER_RUN = 8; // سقف أمان: عدد الفيديوهات بالتشغيلة الواحدة
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const a = process.argv.slice(2);
const file = a.find(x => x.endsWith('.json')) || 'batch.json';
const DRY = a.includes('--dry');
const AUTO = a.includes('--auto'); // بدونها: البرنامج يعبّي كل شي ويوقف، وأنت بتضغط زر الجدولة/النشر النهائي بنفسك
const opt = n => a.includes(n) ? a[a.indexOf(n) + 1] : null;
const onlyP = opt('--platforms') ? opt('--platforms').split(',') : null;
const onlyD = opt('--only');
const batch = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const donePath = path.join(__dirname, 'done.json');
const done = fs.existsSync(donePath) ? JSON.parse(fs.readFileSync(donePath, 'utf8')) : {};
const shotDir = path.join(__dirname, 'shots'); fs.mkdirSync(shotDir, { recursive: true });
const mods = { tiktok: './platforms/tiktok', youtube: './platforms/youtube', meta: './platforms/meta' };
const group = p => (p === 'instagram' || p === 'facebook') ? 'meta' : p;

(async () => {
  const ctxs = {};
  const getCtx = async g => ctxs[g] ||= await chromium.launchPersistentContext(path.join(__dirname, 'profiles', g), { channel: 'chrome', headless: false, viewport: null, args: ['--start-maximized'] });
  let count = 0;
  for (const it of batch.items) {
    if (++count > MAX_PER_RUN) { console.log('وصلنا السقف', MAX_PER_RUN, '، كمّل بتشغيلة ثانية'); break; }
    if (count > 1 && !DRY) { const w = rnd(120, 300); console.log(`استراحة ${Math.round(w)} ثانية بين الفيديوهات`); await sleep(w * 1000); }
    if (onlyD && it.date !== onlyD) continue;
    it.time ||= cfg.time;
    if (!fs.existsSync(it.video)) { console.log('FILE_MISSING', it.video); continue; }
    const caps = build(it, cfg);
    const plats = (it.platforms || ['instagram', 'facebook', 'youtube', 'tiktok']).filter(p => !onlyP || onlyP.includes(p));
    console.log(`== ${it.date} ${it.time} | ${it.title}`);
    const metaDone = new Set();
    for (const p of plats) {
      const key = `${it.date}|${it.video}|${p}`;
      if (done[key]) { console.log(' -', p, 'سبق وانجدول'); continue; }
      const g = group(p);
      if (g === 'meta' && metaDone.has(g)) continue; // ميتا بتعمل IG+FB بنفس الرفعة
      if (!DRY) await pause(30000, 90000); // فاصل بين المنصات، ما في تشغيل متوازي
      try {
        const ctx = await getCtx(g);
        const arg = g === 'meta' ? { instagram: caps.instagram, facebook: caps.facebook } : caps[p];
        const r = await require(mods[g])(ctx, it, arg, { dry: DRY, auto: AUTO, shotDir, cfg });
        console.log(' -', p, r);
        if (!DRY) { done[key] = true; if (g === 'meta') { done[`${it.date}|${it.video}|instagram`] = done[`${it.date}|${it.video}|facebook`] = true; metaDone.add(g); } fs.writeFileSync(donePath, JSON.stringify(done, null, 2)); }
      } catch (e) { console.log(' x', p, 'فشل:', e.message); if (/^STOP/.test(e.message)) { console.log('أوقفت كل شي احتياطًا.'); for (const c of Object.values(ctxs)) await c.close().catch(() => {}); process.exit(2); } }
    }
  }
  for (const c of Object.values(ctxs)) await c.close().catch(() => {});
})();
