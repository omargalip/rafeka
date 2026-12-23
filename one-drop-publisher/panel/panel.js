// لوحة النشر المحلية: node panel/panel.js  (بدون أي مكتبات). بتفتح المتصفح عالعنوان http://localhost:4717
const http = require('http'), fs = require('fs'), path = require('path'), { exec } = require('child_process');
const root = path.join(__dirname, '..');
const dropDir = path.join(root, 'drop'), jobsDir = path.join(root, 'jobs');
fs.mkdirSync(dropDir, { recursive: true }); fs.mkdirSync(jobsDir, { recursive: true });
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
const buildCaptions = require(path.join(root, 'captions.js'));
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };

// ---------- Claude (headless) runner: نفس أسلوب نظام المونتاج ----------
const { spawn } = require('child_process');
const claudeExe = process.env.CLAUDE_EXE || path.join(process.env.USERPROFILE || '', '.local', 'bin', 'claude.exe');
const logs = {}; // jobId -> [lines]
function runClaude(prompt, { chrome = false, resume = '' } = {}) {
  return new Promise(resolve => {
    const args = ['-p', prompt, '--output-format', 'json', '--append-system-prompt',
      'أنت تشتغل لعمر غالب. الأمان أولاً: لا تنشر من أي حساب غير حساباته، وتوقف فوراً عند أي تسجيل دخول أو كابتشا أو تحقق أو تحذير.',
      '--allowedTools', chrome ? 'mcp__claude-in-chrome' : 'Read'];
    if (chrome) args.push('--chrome');
    if (resume) args.push('--resume', resume);
    const p = spawn(claudeExe, args, { windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('close', code => { let text = out, sid = ''; try { const j = JSON.parse(out); text = j.result || out; sid = j.session_id || ''; } catch {} resolve({ code, text, err, sid }); });
    p.on('error', e => resolve({ code: -1, text: '', err: String(e) }));
  });
}
function extractJson(t) { const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error('ما رجع JSON: ' + t.slice(0, 200)); return JSON.parse(m[0]); }
const RULES = fs.readFileSync(path.join(__dirname, '..', 'RULES.md'), 'utf8');
async function writeCaptions(item) {
  const prompt = `${RULES}\n\nاكتب كابشن لكل منصة لهذا الفيديو. الفكرة: ${item.idea || item.title}\nالعنوان: ${item.title}\nالكلمة المفتاحية للـDM: ${item.keyword || 'لا يوجد'}\nكود انستغرام/فيسبوك: ${item.code ? 'OMER' + item.code + ' / FBOMER' + item.code : 'لا يوجد'}\nكل منصة بصياغة مختلفة فعلاً (مو مجرد تبديل كلمات)، وبهاشتاغات مختلفة تناسب المنصة وتساعد عالانتشار (3 إلى 6)، ودائماً معها #عمر_غالب و #OmarGhaleb. رجّع JSON فقط بالشكل: {"instagram":"","facebook":"","facebook_personal":"","youtube":"","tiktok":""}`;
  const r = await runClaude(prompt);
  return extractJson(r.text);
}

let chatSid = '';
async function chat(message) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
  const prompt = (chatSid ? '' : `${RULES}\n\nأنت مساعد «نظام النشر» لعمر. بتحكي شامي باختصار ودفء. مهمتك تفهم طلبه وتحوّله لخطة نشر. تاريخ اليوم بإسطنبول: ${today}.\nدائماً رجّع JSON فقط بهالشكل: {"reply":"ردك لعمر","plan":null أو {"dir":"مسار الفولدر كما كتبه حرفياً","start_date":"YYYY-MM-DD","step_days":1,"time":"19:00"}}\n- «كل يوم» = step_days 1، «يوم إي يوم لا / كل يومين» = 2. إن لم يحدد تاريخ البداية اقترح بكرا. إن نقص المسار اسأله عنه وخلي plan = null.\n- لا تدّعي أنك نشرت شيئاً؛ النشر بيصير لما يضغط «انشر» بعد ما يشوف الكابشنات.\n\n`) + `الأيام المأخوذة سابقاً (لا تقترحها أبداً): ${Object.keys(takenDates()).sort().join(', ')}\nرسالة عمر: ${message}`;
  const r = await runClaude(prompt, { resume: chatSid });
  if (r.sid) chatSid = r.sid;
  try { return extractJson(r.text); } catch { return { reply: r.text || ('تعذر الاتصال بكلاود: ' + r.err.slice(0, 200)), plan: null }; }
}

// ---------- فحص ربط الحسابات (قراءة فقط) ----------
const accFile = path.join(root, 'accounts.json');
let accBusy = false;
async function checkAccounts() {
  if (accBusy) return { busy: true }; accBusy = true;
  try {
    const prompt = `${RULES}\n\nمهمة فحص للقراءة فقط، بدون أي نشر أو تعديل أو ضغط أزرار غير التنقل. ${cfg.browserDeviceId ? 'استخدم فقط المتصفح صاحب deviceId ' + cfg.browserDeviceId + ' (select_browser عليه). إن لم يكن متصلاً قل ذلك وتوقف.' : 'المتصفحات المتصلة أسماؤها عامة (Browser 1/2/3). نادِ list_connected_browsers ثم جرّب كل متصفح بالدور (select_browser) واقرأ فقط اسم قناة يوتيوب ستوديو فيه؛ متصفح عمر «رافقة» هو الذي قناته UClboDMgAGYiGNfZ6c3fTrRg (@Omargalip). اختر هذا المتصفح وأكمل الفحص فيه فقط. إن لم يطابق أي متصفح توقف وقل ذلك.'}\nافتح بالترتيب واقرأ اسم الحساب الظاهر:\n1) https://business.facebook.com/latest/home?asset_id=805062826034761 (اسم الصفحة وحساب انستغرام المربوط)\n2) https://www.facebook.com/me (اسم الحساب الشخصي)\n3) https://studio.youtube.com (اسم القناة ومعرّفها من الرابط)\n4) https://www.tiktok.com/tiktokstudio (اسم الحساب)\nإن ظهرت صفحة تسجيل دخول أو تحقق لأي منها اكتب ok=false و seen="needs login" ولا تحاول تسجيل الدخول.\nرجّع JSON فقط: {"browser":"","deviceId":"","instagram":{"ok":true,"seen":""},"facebook":{"ok":true,"seen":""},"facebook_personal":{"ok":true,"seen":""},"youtube":{"ok":true,"seen":""},"tiktok":{"ok":true,"seen":""}}\nok=true فقط إن كان الحساب مطابقاً لحسابات عمر المسموحة (يوتيوب: القناة UClboDMgAGYiGNfZ6c3fTrRg).`;
    const r = await runClaude(prompt, { chrome: true });
    let j; try { j = extractJson(r.text); } catch (e) { j = { error: (r.text || r.err || String(e.message)).slice(0, 400) }; }
    if (j.deviceId && j.youtube && j.youtube.ok && !cfg.browserDeviceId) { cfg.browserDeviceId = j.deviceId; cfg.browserName = j.browser || ''; fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify(cfg, null, 2)); }
    j.checkedAt = new Date().toISOString();
    fs.writeFileSync(accFile, JSON.stringify(j, null, 2));
    return j;
  } finally { accBusy = false; }
}
// ---------- صورة مصغرة: لقطة من الفيديو عبر ffmpeg (إن وُجد) ----------
function makeThumb(video) {
  return new Promise(resolve => {
    const out = path.join(root, 'thumbs', path.basename(video).replace(/\.[^.]+$/, '') + '.jpg');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const p = spawn('ffmpeg', ['-y', '-ss', '1.5', '-i', video, '-frames:v', '1', '-q:v', '2', out], { windowsHide: true });
    p.on('close', c => resolve(c === 0 && fs.existsSync(out) ? out : ''));
    p.on('error', () => resolve(''));
  });
}
const PLATFORM_STEPS = {
  instagram_facebook: 'ميتا بزنس سويت (business.facebook.com/latest/reels_composer?asset_id=805062826034761): ريل واحد ينزل على انستغرام @omarghalip وصفحة فيسبوك «عمر غالب» معاً (الكابشن مختلف لكل واحد: فعّل تخصيص الكابشن لكل منصة إن وُجد، وإلا نفّذه مرتين). الجدولة من أداة ميتا نفسها.',
  youtube: 'يوتيوب ستوديو لقناة @Omargalip (UClboDMgAGYiGNfZ6c3fTrRg) كـShorts مجدولة.',
  facebook_personal: 'حساب عمر الشخصي على فيسبوك (مو الصفحة). لا تنشر فوراً أبداً. افحص هل الواجهة تسمح بجدولة منشور/ريل على الحساب الشخصي؛ إن لم تسمح رجّع status "NOT_SCHEDULABLE" بدون أي نشر. إن سمحت جدوله بنفس الموعد.',
  tiktok: 'تيك توك ستوديو (tiktok.com/tiktokstudio/upload) بحساب عمر، مجدول.',
};
// منصات بيرفعها النظام بنافذته الخاصة (Playwright): ميتا وتيك توك
function runPlatform(plat, item, caption, dry) {
  return new Promise(resolve => {
    const f = path.join(jobsDir, `_run_${plat}_${Date.now()}.json`);
    fs.writeFileSync(f, JSON.stringify({ item, caption, dry }));
    const p = spawn('node', [path.join(root, 'platforms', 'run.js'), plat, f], { cwd: root, windowsHide: true });
    let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('close', () => { try { fs.unlinkSync(f); } catch {} const m = out.match(/RESULT:(\{.*\})/); resolve(m ? JSON.parse(m[1]) : { status: 'ERROR', note: (err || out).slice(-300) }); });
    p.on('error', e => resolve({ status: 'ERROR', note: String(e) }));
  });
}
const OUTJ = '{"status":"SCHEDULED|DRY_OK|NEEDS_FILE|NOT_SCHEDULABLE|STOP","account_seen":"","evidence":"","note":""}';
async function publishOne(item, platformKey, dry) {
  const caps = item.captions;
  if (platformKey === 'instagram_facebook') return runPlatform('meta', item, { instagram: caps.instagram, facebook: caps.facebook }, dry);
  if (platformKey === 'tiktok') return runPlatform('tiktok', item, caps.tiktok, dry);
  const capText = platformKey === 'facebook_personal' ? `كابشن الحساب الشخصي:\n${caps.facebook_personal || caps.facebook}` : platformKey === 'instagram_facebook' ? `كابشن انستغرام:\n${caps.instagram}\n\nكابشن فيسبوك:\n${caps.facebook}` : `الكابشن:\n${caps[platformKey]}`;
  const browser = cfg.browserDeviceId ? 'استخدم فقط متصفح عمر «رافقة» صاحب deviceId ' + cfg.browserDeviceId + ' (select_browser عليه أولاً). إن لم يكن متصلاً رجّع STOP.' : 'لم يُحدد متصفح رافقة بعد: رجّع STOP واطلب فحص الربط من صفحة الحسابات.';
  const prompt = `${RULES}\n\nمهمة نشر واحدة. ${browser}\nالمنصة: ${PLATFORM_STEPS[platformKey]}\nالفيديو (ملف محلي): ${item.video}\nالموعد: ${item.date} الساعة ${item.time} بتوقيت إسطنبول.\n${capText}\n\nالخطوات:\n1) افتح صفحة الرفع/الإنشاء وتأكد من اسم الحساب/القناة/الصفحة أنه حساب عمر (إن اختلف أو ظهر تسجيل دخول: STOP).\n2) ملف الفيديو يرفعه عمر بنفسه كمسودة (بيرفع الدفعة كلها مرة وحدة). ابحث في قائمة المحتوى (تبويب Shorts والفيديوهات) عن مسودة عنوانها يطابق اسم الملف بدون الامتداد، وافتح «تعديل المسودة». إن لم تجدها رجّع NEEDS_FILE ولا تحاول رفع الملف ولا تلمس أي مسودة أخرى.\n3) ضع العنوان «${item.title}» والوصف (الكابشن أعلاه)، اختر «لا، ليس مخصصاً للأطفال»، ثم بخطوة الظهور اختر «جدولة» واضبط التاريخ والوقت. تأكد بعد الكتابة أن الوصف انحفظ كاملاً (أحياناً قائمة اقتراح الهاشتاغ تمنع الحفظ؛ اضغط Escape بعد الهاشتاغ).\n${dry ? '4) هذه تجربة: لا تضغط زر الجدولة/النشر النهائي أبداً. توقف قبله، تأكد أن الكابشن والموعد ظاهرين صح، ثم اخرج بدون حفظ (تجاهل/Discard/مغادرة) ورجّع status "DRY_OK".' : '4) جدول (لا تنشر فوراً أبداً). 5) تأكد بالقراءة من الصفحة أن الجدولة ظهرت بالتاريخ والوقت الصحيحين.'}\nرجّع JSON فقط: ${OUTJ}`;
  const r = await runClaude(prompt, { chrome: true });
  let j; try { j = extractJson(r.text); } catch (e) { j = { status: 'ERROR', note: String(e.message) + ' ' + r.err.slice(0, 200) }; }
  return j;
}
function withOwnSessions(acc) {
  // ميتا وتيك توك بيشتغلوا من نافذة النظام الخاصة، مو من كروم: الحالة من آخر تشغيل ناجح
  const last = {};
  for (const f of fs.readdirSync(jobsDir).filter(f => f.endsWith('.json')).sort()) {
    try { const j = JSON.parse(fs.readFileSync(path.join(jobsDir, f), 'utf8')); for (const r of j.results || []) if (['DRY_OK', 'SCHEDULED'].includes(r.status)) last[r.platform] = f.slice(0, 10); } catch {}
  }
  const set = (k, pk) => { if (last[pk]) acc[k] = { ok: true, seen: 'جلسة النظام الخاصة · آخر تشغيل ناجح ' + last[pk] }; };
  set('tiktok', 'tiktok'); set('instagram', 'instagram_facebook'); set('facebook', 'instagram_facebook');
  return acc;
}
function takenDates() {
  const t = {};
  try { Object.assign(t, JSON.parse(fs.readFileSync(path.join(root, 'reserved.json'), 'utf8'))); } catch {}
  for (const f of fs.readdirSync(jobsDir).filter(f => f.endsWith('.json'))) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(jobsDir, f), 'utf8'));
      for (const r of j.results || []) if (r.status === 'SCHEDULED' && r.date) t[r.date] = 'مجدول من النظام: ' + (r.title || r.video || '');
    } catch {}
  }
  return t;
}
async function publishJob(jobId, job) {
  const log = logs[jobId] = [];
  const say = m => { log.push(`${new Date().toLocaleTimeString()} ${m}`); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (const [n, item] of job.items.entries()) {
    for (const pk of (item.platforms_keys || ['instagram_facebook', 'facebook_personal', 'youtube', 'tiktok'])) {
      say(`فيديو ${n + 1}: ${pk} ...`);
      const r = await publishOne(item, pk, job.dry);
      say(`  → ${r.status} ${r.account_seen || ''} ${r.note || ''}`);
      job.results = job.results || []; job.results.push({ video: item.video, title: item.title, date: item.date, platform: pk, ...r });
      fs.writeFileSync(path.join(jobsDir, jobId + '.json'), JSON.stringify(job, null, 2));
      if (r.status === 'NOT_SCHEDULABLE' || r.status === 'NEEDS_FILE') { say('  تنبيه: ' + pk + ' يحتاج خطوة يدوية منك.'); }
      else if (r.status === 'STOP' || r.status === 'ERROR') { say('وقفت كل شي احتياطاً. راجع الرسالة أعلاه.'); return; }
      await sleep(job.dry ? 5000 : 30000 + Math.random() * 60000); // فاصل بين المنصات
    }
    if (n < job.items.length - 1) await sleep(job.dry ? 5000 : 120000 + Math.random() * 180000); // فاصل بين الفيديوهات
  }
  say('خلص.');
}

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), 'text/html; charset=utf-8');
  if (req.method === 'GET' && req.url.startsWith('/api/videos')) {
    const q = new URL(req.url, 'http://x').searchParams.get('dir');
    const dropDir = q && q.trim() ? q.trim() : path.join(root, 'drop');
    if (!fs.existsSync(dropDir)) return send(res, 200, { dropDir, cfg, videos: [], error: 'المسار مو موجود' });
    const vids = fs.readdirSync(dropDir).filter(f => /\.(mp4|mov|m4v)$/i.test(f)).map(f => ({ name: f, path: path.join(dropDir, f) }));
    return send(res, 200, { dropDir, cfg, videos: vids });
  }
  if (req.method === 'POST' && req.url === '/api/captions') {
    let b = ''; req.on('data', d => b += d); req.on('end', () => { try { send(res, 200, buildCaptions(JSON.parse(b), cfg)); } catch (e) { send(res, 400, { error: e.message }); } }); return;
  }
  if (req.method === 'POST' && req.url === '/api/job') {
    let b = ''; req.on('data', d => b += d); req.on('end', () => {
      try {
        const data = JSON.parse(b);
        const id = new Date().toISOString().replace(/[:.]/g, '-');
        data.items.forEach(it => { it.time ||= cfg.time; it.captions = buildCaptions(it, cfg); });
        const job = { id, status: 'ready', createdAt: new Date().toISOString(), rules: 'verify account before every schedule; use Rafeka Chrome only; stop on any security check', items: data.items };
        fs.writeFileSync(path.join(jobsDir, id + '.json'), JSON.stringify(job, null, 2));
        send(res, 200, { ok: true, file: path.join(jobsDir, id + '.json') });
      } catch (e) { send(res, 400, { error: e.message }); }
    }); return;
  }
  if (req.method === 'GET' && req.url === '/api/jobs') {
    const list = fs.readdirSync(jobsDir).filter(f => f.endsWith('.json')).sort().reverse().slice(0, 30).map(f => { try { return JSON.parse(fs.readFileSync(path.join(jobsDir, f), 'utf8')); } catch { return null; } }).filter(Boolean);
    return send(res, 200, { jobs: list });
  }
  if (req.method === 'POST' && req.url === '/api/open-youtube') { require('child_process').spawn('cmd', ['/c', 'start', '', 'chrome', 'https://studio.youtube.com/channel/UClboDMgAGYiGNfZ6c3fTrRg/videos/upload?d=ud'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); return send(res, 200, { ok: true }); }
  if (req.method === 'GET' && req.url === '/api/taken') return send(res, 200, takenDates());
  if (req.method === 'GET' && req.url === '/api/config') return send(res, 200, cfg);
  if (req.method === 'POST' && req.url === '/api/config') {
    let b = ''; req.on('data', d => b += d); req.on('end', () => { try { Object.assign(cfg, JSON.parse(b)); fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify(cfg, null, 2)); send(res, 200, { ok: true }); } catch (e) { send(res, 400, { error: e.message }); } }); return;
  }
  if (req.method === 'GET' && req.url === '/api/rules') return send(res, 200, { rules: RULES });
  if (req.method === 'POST' && req.url === '/api/chat') {
    let b = ''; req.on('data', d => b += d); req.on('end', async () => { try { send(res, 200, await chat(JSON.parse(b).message)); } catch (e) { send(res, 500, { reply: 'خطأ: ' + e.message, plan: null }); } }); return;
  }
  if (req.method === 'GET' && req.url.startsWith('/fonts/')) {
    const f = path.join(__dirname, 'fonts', path.basename(req.url));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'font/woff', 'Cache-Control': 'max-age=86400' }); return res.end(fs.readFileSync(f)); }
  }
  if (req.method === 'GET' && req.url === '/api/accounts') return send(res, 200, withOwnSessions(fs.existsSync(accFile) ? JSON.parse(fs.readFileSync(accFile, 'utf8')) : {}));
  if (req.method === 'POST' && req.url === '/api/accounts/check') { checkAccounts().then(j => send(res, 200, withOwnSessions(j))).catch(e => send(res, 500, { error: e.message })); return; }
  if (req.method === 'POST' && req.url === '/api/thumb') {
    let b = ''; req.on('data', d => b += d); req.on('end', async () => { try { send(res, 200, { thumb: await makeThumb(JSON.parse(b).video) }); } catch (e) { send(res, 400, { error: e.message }); } }); return;
  }
  if (req.method === 'GET' && req.url.startsWith('/thumbs/')) {
    const f = path.join(root, 'thumbs', decodeURIComponent(path.basename(req.url)));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(fs.readFileSync(f)); }
  }
  if (req.method === 'POST' && req.url === '/api/write') {
    let b = ''; req.on('data', d => b += d); req.on('end', async () => { try { send(res, 200, await writeCaptions(JSON.parse(b))); } catch (e) { send(res, 500, { error: e.message }); } }); return;
  }
  if (req.method === 'POST' && req.url === '/api/publish') {
    let b = ''; req.on('data', d => b += d); req.on('end', () => {
      try {
        const data = JSON.parse(b); const id = new Date().toISOString().replace(/[:.]/g, '-');
        data.items.forEach(it => { it.time ||= cfg.time; });
        const taken = takenDates(), seen = {};
        const clash = data.items.filter(it => { const c = taken[it.date] || seen[it.date]; seen[it.date] = 'مكرر بنفس الدفعة'; return c; }).map(it => it.date + ': ' + (taken[it.date] || 'مكرر بنفس الدفعة'));
        if (clash.length && !data.dry && !data.force) return send(res, 409, { error: 'في مواعيد مأخوذة سابقاً، غيّر التاريخ: ' + clash.join(' | '), clash });
        const job = { id, status: 'running', dry: !!data.dry, items: data.items };
        fs.writeFileSync(path.join(jobsDir, id + '.json'), JSON.stringify(job, null, 2));
        publishJob(id, job); send(res, 200, { ok: true, id });
      } catch (e) { send(res, 400, { error: e.message }); }
    }); return;
  }
  if (req.method === 'GET' && req.url.startsWith('/api/log/')) return send(res, 200, { lines: logs[req.url.slice(9)] || [] });
  send(res, 404, { error: 'not found' });
}).on('error', e => { if (e.code === 'EADDRINUSE') { openAppWindow(); setTimeout(() => process.exit(0), 1500); return; } throw e; })
  .listen(4717, '127.0.0.1', () => { console.log('نظام النشر جاهز'); openAppWindow(); });

// نافذة برنامج مستقلة (بدون تابات ولا شريط عنوان)، ببروفايل خاص بالبرنامج، مو بروفايل رافقة
function openAppWindow() {
  if (process.platform !== 'win32' || process.env.NO_WINDOW) return;
  const pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const cands = [];
  for (const p of pf) { cands.push(path.join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe')); cands.push(path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe')); }
  const exe = cands.find(f => fs.existsSync(f));
  if (!exe) return;
  const prof = path.join(root, 'app_window');
  spawn(exe, ['--app=http://127.0.0.1:4717', `--user-data-dir=${prof}`, '--window-size=1180,940', '--no-first-run'], { detached: true, stdio: 'ignore' }).unref();
}
