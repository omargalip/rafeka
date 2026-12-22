// أدوات إبطاء وأمان: فواصل زمنية، وإيقاف فوري عند أي فحص أمني. (ما فيها أي إخفاء للأتمتة)
const rnd = (a, b) => a + Math.random() * (b - a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pause = (a = 800, b = 2200) => sleep(rnd(a, b));

async function humanType(page, text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    await page.keyboard.insertText(lines[i]);
    if (i < lines.length - 1) await page.keyboard.press('Enter');
  }
}

const BLOCK = /(captcha|verify it'?s you|unusual activity|suspicious|confirm your identity|checkpoint|try again later|temporarily blocked|حظر|نشاط غير معتاد|تأكيد هويتك|تحقق من أنك|رمز التحقق|güvenlik|doğrula)/i;
async function assertNoBlock(page, where) {
  if (/checkpoint|captcha|challenge|two_step|suspended/i.test(page.url())) throw new Error(`STOP: ظهر فحص أمني (${where}). ما راح أكمل، افتح المتصفح وحلّه بنفسك.`);
  const txt = await page.locator('body').innerText({ timeout: 5000 }).catch(() => '');
  if (BLOCK.test(txt.slice(0, 4000))) throw new Error(`STOP: الصفحة بتطلب تحقق أو فيها تحذير (${where}). ما راح أكمل.`);
}
module.exports = { rnd, sleep, pause, humanType, assertNoBlock };
