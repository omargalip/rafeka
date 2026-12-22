// أدوات "سلوك بشري" لتقليل خطر الحظر: تأخيرات عشوائية، كتابة بسرعة إنسان، وإيقاف عند أي فحص أمني.
const rnd = (a, b) => a + Math.random() * (b - a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pause = (a = 800, b = 2200) => sleep(rnd(a, b));

async function humanClick(page, locator) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox().catch(() => null);
  if (box) {
    await page.mouse.move(box.x + box.width * rnd(0.3, 0.7), box.y + box.height * rnd(0.3, 0.7), { steps: Math.floor(rnd(8, 20)) });
    await pause(150, 600);
  }
  await locator.click();
  await pause(400, 1400);
}

async function humanType(page, text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    // كتابة على دفعات صغيرة بسرعة متغيرة
    const s = lines[i];
    for (let j = 0; j < s.length; j += 4) {
      await page.keyboard.insertText(s.slice(j, j + 4));
      await sleep(rnd(40, 160));
    }
    if (i < lines.length - 1) { await page.keyboard.press('Enter'); await sleep(rnd(150, 500)); }
  }
}

const BLOCK = /(captcha|verify it'?s you|unusual activity|suspicious|confirm your identity|checkpoint|try again later|temporarily blocked|حظر|نشاط غير معتاد|تأكيد هويتك|تحقق من أنك|رمز التحقق|güvenlik|doğrula)/i;
async function assertNoBlock(page, where) {
  if (/checkpoint|captcha|challenge|two_step|suspended/i.test(page.url())) throw new Error(`STOP: ظهر فحص أمني (${where}). ما راح أكمل، افتح المتصفح وحلّه بنفسك.`);
  const txt = await page.locator('body').innerText({ timeout: 5000 }).catch(() => '');
  if (BLOCK.test(txt.slice(0, 4000))) throw new Error(`STOP: الصفحة بتطلب تحقق أو فيها تحذير (${where}). ما راح أكمل.`);
}
module.exports = { rnd, sleep, pause, humanClick, humanType, assertNoBlock };
