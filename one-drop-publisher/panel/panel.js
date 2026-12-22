// لوحة النشر المحلية: node panel/panel.js  (بدون أي مكتبات). بتفتح المتصفح عالعنوان http://localhost:4717
const http = require('http'), fs = require('fs'), path = require('path'), { exec } = require('child_process');
const root = path.join(__dirname, '..');
const dropDir = path.join(root, 'drop'), jobsDir = path.join(root, 'jobs');
fs.mkdirSync(dropDir, { recursive: true }); fs.mkdirSync(jobsDir, { recursive: true });
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
const buildCaptions = require(path.join(root, 'captions.js'));
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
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
  send(res, 404, { error: 'not found' });
}).listen(4717, '127.0.0.1', () => { console.log('اللوحة جاهزة: http://localhost:4717'); if (process.platform==="win32") exec("start \"\" http://localhost:4717"); });
