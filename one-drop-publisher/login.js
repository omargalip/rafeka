// تسجيل دخول مرة واحدة لكل منصة. الجلسة بتنحفظ في profiles/<منصة>
const { chromium } = require('playwright');
const path = require('path');
const urls = { tiktok: 'https://www.tiktok.com/login/qrcode', youtube: 'https://studio.youtube.com', meta: 'https://business.facebook.com/latest/home' };
(async () => {
  const p = process.argv[2];
  if (!urls[p]) { console.log('استخدم: node login.js tiktok|youtube|meta'); process.exit(1); }
  const ctx = await chromium.launchPersistentContext(path.join(__dirname, 'profiles', p), { channel: 'chrome', headless: false, viewport: null, ignoreDefaultArgs: ['--enable-automation'], args: ['--start-maximized'] });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto(urls[p]);
  console.log('سجّل دخولك بالنافذة، وبس تخلص سكّرها.');
  await new Promise(r => ctx.on('close', r));
})();
