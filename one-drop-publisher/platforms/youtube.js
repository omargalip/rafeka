// يوتيوب ستوديو. المحددات (selectors) لازم تتأكد بتجربة --dry أول مرة لأن يوتيوب بيغيّرها.
const path = require('path');
const { humanType, pause, assertNoBlock } = require('../human');
module.exports = async function youtube(ctx, item, caption, { dry, auto, shotDir, cfg }) {
  const page = await ctx.newPage();
  await page.goto('https://studio.youtube.com', { waitUntil: 'domcontentloaded' });
  if (/accounts\.google|signin/.test(page.url())) throw new Error('YouTube: غير مسجّل دخول، شغّل: node login.js youtube');
  await assertNoBlock(page, 'youtube');
  await pause(1500, 4000);
  await page.waitForSelector('ytcp-entity-page, #content', { timeout: 60000 }).catch(() => {});
  if (!page.url().includes('UClboDMgAGYiGNfZ6c3fTrRg')) throw new Error('YouTube: القناة المفتوحة مو @Omargalip (UClboDMgAGYiGNfZ6c3fTrRg). بدّل القناة من الأفاتار ثم أعد المحاولة.');
  await page.locator('#upload-icon, #create-icon').first().click();
  const up = page.locator('#text-item-0, tp-yt-paper-item:has-text("Upload videos"), tp-yt-paper-item:has-text("رفع")').first();
  if (await up.count()) await up.click().catch(() => {});
  await page.waitForSelector('input[type=file]', { state: 'attached', timeout: 60000 });
  await page.locator('input[type=file]').first().setInputFiles(item.video);
  const title = page.locator('#title-textarea #textbox');
  await title.waitFor({ timeout: 300000 });
  await title.click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText(item.title.slice(0, 100));
  const desc = page.locator('#description-textarea #textbox');
  await desc.click(); await page.keyboard.press('Control+A');
  await humanType(page, caption);
  await page.keyboard.press('Escape');
  await page.locator('[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]').click();
  for (let i = 0; i < 3; i++) { await page.locator('#next-button').click(); await page.waitForTimeout(1200); }
  await page.locator('#schedule-radio-button, [name="SCHEDULE"]').first().click().catch(async () => {
    await page.getByText(/Schedule|جدولة/).first().click();
  });
  const [y, m, d] = item.date.split('-');
  const dateStr = `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m - 1]} ${+d}, ${y}`;
  await page.locator('#datepicker-trigger').click();
  const di = page.locator('ytcp-date-picker input, tp-yt-paper-input input').first();
  await di.fill(dateStr); await page.keyboard.press('Enter');
  const ti = page.locator('#time-of-day-container input, ytcp-form-input-container#time-of-day-container input').first();
  await ti.click(); await ti.fill(item.time); await page.keyboard.press('Enter');
  await page.screenshot({ path: path.join(shotDir, `youtube_${item.date}.png`), fullPage: true });
  if (dry) { await page.close(); return 'dry (ما انحفظ، سكّر نافذة الرفع يدويًا أو احذف المسودة)'; }
  if (!auto) { console.log('  youtube: جاهز. اضغط «جدولة» بنفسك (بينتظر لحد 30 دقيقة).'); await page.waitForEvent('close', { timeout: 1800000 }).catch(() => {}); return 'ينتظر ضغطتك'; }
  await page.locator('#done-button').click();
  await page.waitForTimeout(8000);
  await page.close();
  return 'scheduled';
};
