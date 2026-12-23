// ميتا بزنس سويت (ريل واحد على انستغرام + صفحة فيسبوك) عبر Playwright ببروفايل النظام profiles/meta.
// معايَر على واجهة Business Suite الإنكليزية (Create reel): Create → Edit → Share.
// بوضع dry: يعبّي كل شي ويقرأه ويصوّر ثم يخرج بدون جدولة. زر الجدولة النهائي يُضغط فقط إذا auto=true (أي مو dry).
const path = require('path');
const { pause, assertNoBlock } = require('../human');
const ASSET = '805062826034761';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function typeInto(page, locator, text) {
  await locator.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type(text, { delay: 22 });
}

module.exports = async function meta(ctx, item, caps, { dry, auto, shotDir }) {
  const page = await ctx.newPage();
  const notes = [];
  const shot = (n) => page.screenshot({ path: path.join(shotDir, `meta_${item.date}_${n}.png`), fullPage: true }).catch(() => {});
  await page.goto(`https://business.facebook.com/latest/reels_composer?asset_id=${ASSET}`, { waitUntil: 'domcontentloaded' });
  await pause(3000, 5000);
  if (/login|checkpoint/.test(page.url())) return { status: 'STOP', note: 'ميتا تطلب تسجيل دخول/تحقق في بروفايل النظام' };
  await assertNoBlock(page, 'meta');
  // انتظر ظهور اسم الحساب (الصفحة أحياناً بتتأخر بالتحميل) قبل الحكم
  await page.waitForFunction(() => /عمر غالب/.test(document.body.innerText) && /omarghalip/i.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {});
  const body = await page.locator('body').innerText();
  if (!/عمر غالب/.test(body) || !/omarghalip/i.test(body)) return { status: 'STOP', note: 'الحساب الظاهر ليس «عمر غالب / omarghalip»' };

  // 1) رفع الملف (Playwright يلتقط filechooser بدون نافذة ويندوز)
  const addBtn = page.getByRole('button', { name: /^(إضافة فيديو|Add video)$/i }).first();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 20000 }), addBtn.click()]);
  await chooser.setFiles(item.video);
  const nextBtn = () => page.getByRole('button', { name: /^(Next|التالي)$/ }).last();
  let uploaded = false;
  for (let i = 0; i < 600 && !uploaded; i++) { await page.waitForTimeout(3000); uploaded = await nextBtn().isEnabled().catch(() => false); }
  if (!uploaded) return { status: 'ERROR', note: 'الرفع ما خلص خلال 30 دقيقة' };
  await pause(1500, 2500);
  await assertNoBlock(page, 'meta');

  // 2) الكابشن: تخصيص لكل منصة
  const box = () => page.getByRole('textbox', { name: /dialogue box|Write into/i }).first();
  let customized = false, fbText = '', igText = '';
  try {
    const sw = page.getByRole('switch', { name: /Customize post|تخصيص/i });
    if (!(await sw.isChecked())) await sw.click();
    await page.waitForTimeout(1000);
    await page.getByRole('tab', { name: 'Facebook' }).click(); await page.waitForTimeout(600);
    await typeInto(page, box(), caps.facebook);
    await page.getByRole('tab', { name: 'Instagram' }).click(); await page.waitForTimeout(700);
    await typeInto(page, box(), caps.instagram);
    customized = true;
  } catch (e) {
    notes.push('التخصيص ما اشتغل (' + e.message.slice(0, 80) + ')، نفس الكابشن للاثنين');
    await typeInto(page, box(), caps.facebook);
  }
  if (customized) {
    await page.getByRole('tab', { name: 'Facebook' }).click(); await page.waitForTimeout(600); fbText = await box().innerText();
    await page.getByRole('tab', { name: 'Instagram' }).click(); await page.waitForTimeout(600); igText = await box().innerText();
    // ميتا بتعرض السطر الفاضي كعدة أسطر: قارن بعد توحيد الأسطر الفاضية
    const norm = t => t.replace(/\r/g, '').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    if (norm(fbText) !== norm(caps.facebook) || norm(igText) !== norm(caps.instagram)) return { status: 'ERROR', account_seen: 'عمر غالب + omarghalip', note: `الكابشن المقروء ما يطابق: FB="${fbText}" IG="${igText}"` };
  }
  await shot('1_create');

  // 3) التالي ×2 → خطوة Share
  await nextBtn().click(); await page.waitForTimeout(3500); await assertNoBlock(page, 'meta');
  await nextBtn().click(); await page.waitForTimeout(3500); await assertNoBlock(page, 'meta');

  // 4) الجدولة (تبديل فقط؛ الزر النهائي لاحقاً)
  await page.getByRole('button', { name: /^(Schedule|جدولة)$/ }).first().click();
  await page.waitForTimeout(1800);
  const [Y, M, D] = item.date.split('-').map(Number);
  const [hh24, mm] = item.time.split(':').map(Number);
  const mer = hh24 >= 12 ? 'PM' : 'AM', h12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  const pad = (n) => String(n).padStart(2, '0');
  const dateBoxes = page.locator('input[placeholder="mm/dd/yyyy"]');
  const hours = page.getByRole('spinbutton', { name: 'hours' }), mins = page.getByRole('spinbutton', { name: 'minutes' }), meri = page.getByRole('spinbutton', { name: 'meridiem' });
  for (let i = 0; i < 2; i++) {
    await dateBoxes.nth(i).click(); await page.keyboard.press('Control+A');
    await page.keyboard.type(`${pad(M)}/${pad(D)}/${Y}`, { delay: 30 });
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    await hours.nth(i).click(); await page.keyboard.type(pad(h12), { delay: 40 });
    await mins.nth(i).click(); await page.keyboard.type(pad(mm), { delay: 40 });
    await meri.nth(i).click(); await page.keyboard.type(mer[0], { delay: 40 });
    await page.keyboard.press('Tab'); await page.waitForTimeout(500);
  }
  // قراءة ما تعرضه الصفحة فعلاً
  const shown = [];
  for (let i = 0; i < 2; i++) {
    const raw = await page.getByRole('application', { name: /Time input/i }).nth(i).innerText();
    const m = raw.replace(/\s+/g, ' ').match(/(\d{1,2})\s*:\s*(\d{2})\s*([AP]M)/i);
    shown.push({ date: await dateBoxes.nth(i).inputValue(), time: m ? `${pad(m[1])}:${m[2]} ${m[3].toUpperCase()}` : 'RAW:' + raw.replace(/\s+/g, ' ') });
  }
  await shot('2_schedule');
  const tzSeen = /Europe\/Istanbul/.test(await page.locator('body').innerText());
  const readback = JSON.stringify(shown) + (tzSeen ? ' tz=Europe/Istanbul' : ' tz=?');
  const wantDate = `${MONTHS[M - 1]} ${D}, ${Y}`, wantTime = `${pad(h12)}:${pad(mm)} ${mer}`;
  if (!tzSeen) return { status: 'STOP', account_seen: 'عمر غالب + omarghalip', note: 'المنطقة الزمنية الظاهرة ليست Europe/Istanbul: ' + readback };
  if (!shown.every(s => s.date === wantDate && s.time === wantTime)) return { status: 'ERROR', account_seen: 'عمر غالب + omarghalip', note: `التاريخ/الوقت المقروء ما يطابق (المطلوب ${wantDate} ${wantTime}): ${readback}` };

  const result = { account_seen: 'عمر غالب + omarghalip', evidence: `customized=${customized}; FB="${fbText}"; IG="${igText}"; readback=${readback}; shot=${path.join(shotDir, `meta_${item.date}_2_schedule.png`)}`, note: notes.join(' | ') };
  if (dry) return { status: 'DRY_OK', ...result };

  // غير dry: الضغط النهائي (يُنفَّذ فقط من النظام بعد طلب عمر الفعلي)
  await page.getByRole('button', { name: /^(Schedule|جدولة)$/ }).last().click();
  await page.waitForTimeout(8000);
  await shot('3_after_schedule');
  const t = await page.locator('body').innerText();
  if (/scheduled|تمت جدولة/i.test(t) || /content_calendar|\/posts/.test(page.url())) return { status: 'SCHEDULED', ...result };
  return { status: 'ERROR', ...result, note: 'ما قدرت أتأكد إنه انجدول: ' + result.note };
};
