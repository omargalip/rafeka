// ميتا بزنس سويت (ريل واحد على انستغرام + صفحة فيسبوك) عبر Playwright ببروفايل النظام profiles/meta.
// ملاحظة: المحددات تتعاير على جهاز عمر بوضع dry. لا يضغط زر الجدولة النهائي إلا إذا auto=true.
const path = require('path');
const { humanType, pause, assertNoBlock } = require('../human');
const ASSET = '805062826034761';
module.exports = async function meta(ctx, item, caps, { dry, auto, shotDir }) {
  const page = await ctx.newPage();
  await page.goto(`https://business.facebook.com/latest/reels_composer?asset_id=${ASSET}`, { waitUntil: 'domcontentloaded' });
  await pause(3000, 5000);
  if (/login|checkpoint/.test(page.url())) return { status: 'STOP', note: 'ميتا تطلب تسجيل دخول/تحقق في بروفايل النظام' };
  await assertNoBlock(page, 'meta');
  const body = await page.locator('body').innerText();
  if (!/عمر غالب/.test(body) || !/omarghalip/i.test(body)) return { status: 'STOP', note: 'الحساب الظاهر ليس «عمر غالب / omarghalip»' };
  // رفع الملف: Playwright يلتقط نافذة الاختيار بدون نافذة ويندوز
  const addBtn = page.getByRole('button', { name: /إضافة فيديو|Add video|Add Video/ }).first();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), addBtn.click()]);
  await chooser.setFiles(item.video);
  // TODO(معايرة): انتظار اكتمال الرفع، الكابشن (مع تخصيص لكل منصة)، التالي، الجدولة، التاريخ والوقت.
  await page.screenshot({ path: path.join(shotDir, `meta_${item.date}_uploaded.png`), fullPage: true });
  return { status: 'NEEDS_CALIBRATION', account_seen: 'عمر غالب + omarghalip', note: 'الملف انرفع؛ باقي معايرة الكابشن والجدولة' };
};
