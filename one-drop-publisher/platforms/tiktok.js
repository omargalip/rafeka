// مأخوذ من upload.js الشغال عند عمر (بدون أي تعديل على الأصل)
const path = require('path');
const { humanType, pause, assertNoBlock } = require('../human');
const L = { schedule: /^(Schedule|جدولة|جدول|Zamanla|Zamanlama)$/i, post: /^(Schedule|Post|جدولة|نشر|Zamanla|Paylaş)$/i };
async function dismiss(page) {
  const c = page.locator('div[role="dialog"], .TUXModal, [class*="modal"]').getByText(/^(إلغاء|Cancel|İptal|Not now)$/).first();
  if (await c.count() && await c.isVisible().catch(() => false)) { await c.click().catch(() => {}); await page.waitForTimeout(1000); }
  for (let k = 0; k < 4; k++) {
    const b = page.getByRole('button', { name: /^(Got it|OK|Okay|فهمت|حسنًا|حسنا|موافق|Tamam|Anladım|إغلاق|Close)$/i }).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await page.waitForTimeout(800); } else break;
  }
}
async function fill(page, text) {
  await dismiss(page);
  const ed = page.locator('.public-DraftEditor-content, [contenteditable="true"]').first();
  await ed.click({ timeout: 15000 });
  await page.keyboard.press('Control+A'); await page.keyboard.press('Delete');
  await humanType(page, text);
  await page.keyboard.press('Escape');
}
async function schedule(page, item) {
  const radio = page.getByText(L.schedule).last();
  await radio.scrollIntoViewIfNeeded(); await radio.click(); await page.waitForTimeout(1000);
  const [y, m, d] = item.date.split('-').map(Number);
  const roots = page.locator('.Picker__root.schedule-picker');
  await roots.nth(0).click();
  await page.waitForSelector('.DatePicker__panel', { timeout: 10000 });
  const mn = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  for (let i = 0; i < 14; i++) {
    const mon = (await page.locator('.DatePicker__titleMonth').first().innerText()).trim();
    const yr = parseInt(await page.locator('.DatePicker__titleYear').first().innerText(), 10);
    if (mn.indexOf(mon) === m - 1 && yr === y) break;
    await page.locator('button[aria-label="Next month"]').first().click(); await page.waitForTimeout(300);
  }
  await page.locator('.DatePicker__day[data-outside="false"]:not([disabled])').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
  await page.waitForTimeout(600);
  const [hh, mm] = item.time.split(':');
  await roots.nth(1).click();
  await page.waitForSelector('.TimePicker__panel', { timeout: 10000 });
  await page.locator(`button[aria-label="Hours ${hh}"]`).click();
  await page.locator(`button[aria-label="Minutes ${mm}"]`).click();
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  return (await page.locator('.scheduled-picker').first().innerText()).replace(/\s+/g, ' ');
}
module.exports = async function tiktok(ctx, item, caption, { dry, auto, shotDir }) {
  const page = await ctx.newPage();
  await page.goto('https://www.tiktok.com/tiktokstudio/upload', { waitUntil: 'domcontentloaded' });
  if (/login/.test(page.url())) throw new Error('TikTok: غير مسجّل دخول، شغّل: node login.js tiktok');
  await assertNoBlock(page, 'tiktok');
  await pause(1500, 4000);
  await page.waitForSelector('input[type=file]', { state: 'attached', timeout: 60000 });
  await page.locator('input[type=file]').first().setInputFiles(item.video);
  await page.waitForSelector('.public-DraftEditor-content', { timeout: 600000 });
  await page.waitForFunction(() => { const b = document.querySelector('[data-e2e="post_video_button"]'); return b && b.getAttribute('aria-disabled') !== 'true'; }, null, { timeout: 1800000 });
  await pause(4000, 9000);
  await assertNoBlock(page, 'tiktok');
  let ok = false;
  for (let t = 0; t < 3 && !ok; t++) {
    await fill(page, caption);
    const got = (await page.locator('.public-DraftEditor-content').first().innerText()).replace(/\s+/g, ' ').trim();
    ok = got.includes('#عمر_غالب');
  }
  if (!ok) throw new Error('TikTok: الكابشن ما انكتب كامل');
  const shown = await schedule(page, item);
  console.log('  tiktok schedule shown:', shown);
  await page.screenshot({ path: path.join(shotDir, `tiktok_${item.date}.png`), fullPage: true });
  // تأكيد الحساب قبل أي جدولة: لازم يظهر اسم عمر بالصفحة
  const who = await page.evaluate(() => document.body.innerText);
  if (!/عمر غالب|omarghaleb/i.test(who)) throw new Error('STOP: حساب تيك توك الظاهر مو حساب عمر غالب');
  if (dry) { await page.close(); return 'dry'; }
  const postBtn = page.getByRole('button', { name: L.post }).last();
  if (!auto) { console.log('  tiktok: جاهز. اضغط زر الجدولة بنفسك بالنافذة (البرنامج بينتظر لحد 30 دقيقة).'); await page.waitForEvent('close', { timeout: 1800000 }).catch(() => {}); return 'ينتظر ضغطتك'; }
  await postBtn.click({ timeout: 1200000 });
  await page.waitForTimeout(10000);
  await page.close();
  return 'scheduled';
};
