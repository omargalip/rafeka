// node platforms/run.js <meta|tiktok> <job-item.json>   → يطبع سطر RESULT:{json}
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
(async () => {
  const [plat, file] = process.argv.slice(2);
  const { item, caption, dry } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const prof = plat === 'tiktok' ? (cfg.tiktokProfile || path.join(root, 'profiles', 'tiktok')) : path.join(root, 'profiles', plat);
  const shotDir = path.join(root, 'shots'); fs.mkdirSync(shotDir, { recursive: true });
  let res, ctx;
  try {
    ctx = await chromium.launchPersistentContext(prof, { channel: 'chrome', headless: false, viewport: null, args: ['--start-maximized'] });
    const r = await require('./' + plat)(ctx, item, caption, { dry, auto: !dry, shotDir, cfg });
    res = typeof r === 'string' ? { status: r === 'scheduled' ? 'SCHEDULED' : r === 'dry' ? 'DRY_OK' : 'STOP', note: r } : r;
  } catch (e) { res = { status: /^STOP/.test(e.message) ? 'STOP' : 'ERROR', note: e.message.slice(0, 400) }; }
  if (ctx) await ctx.close().catch(() => {});
  console.log('RESULT:' + JSON.stringify(res));
})();
