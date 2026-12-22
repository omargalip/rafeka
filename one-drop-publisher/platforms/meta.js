// ميتا بزنس سويت: ريلز انستغرام + فيسبوك بنفس العملية. المحددات تحتاج معايرة حيّة أول مرة (--dry).
const path = require('path');
const PAGE_ASSET = '805062826034761';
module.exports = async function meta(ctx, item, captions, { dry, shotDir }) {
  const page = await ctx.newPage();
  await page.goto(`https://business.facebook.com/latest/reels_composer?asset_id=${PAGE_ASSET}`, { waitUntil: 'domcontentloaded' });
  if (/login/.test(page.url())) throw new Error('Meta: غير مسجّل دخول، شغّل: node login.js meta');
  await page.waitForSelector('input[type=file]', { state: 'attached', timeout: 60000 });
  await page.locator('input[type=file]').first().setInputFiles(item.video);
  // TODO معايرة: مربع الوصف، تفعيل/تعطيل انستغرام وفيسبوك، خيار الجدولة، التاريخ والوقت.
  throw new Error('Meta: المعايرة الحيّة لسه ما انعملت (تحتاج جلسة تسجيل دخول لميتا على جهازك)');
};
