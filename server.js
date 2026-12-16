const express = require('express'), cookieParser = require('cookie-parser'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const Database = require('better-sqlite3');
const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const db = new Database(path.join(DATA, 'asenha.db'));
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, token TEXT UNIQUE, nome TEXT, email TEXT UNIQUE, whatsapp TEXT, criado TEXT, assinante_ate TEXT);
CREATE TABLE IF NOT EXISTS baixas(user_id INTEGER, dia INTEGER, ts TEXT, PRIMARY KEY(user_id, dia));`);
const CFG = {
  gratis: 3,
  preco: '9,90',
  subscribeUrl: process.env.SUBSCRIBE_URL || '',   // link do checkout/plano da assinatura no Pagar.me (Clube Eu Vivo Disso)
  buyUrl1: process.env.BUY_URL_V1 || '', buyUrl2: process.env.BUY_URL_V2 || '',
  subDia: +process.env.SUB_DIA || 3, subPeriodo: +process.env.SUB_PERIODO || 31,   // limite justo do assinante: reflexões novas por dia e por período de assinatura
  amostra: 15, siteUrl: process.env.SITE_URL || ''
};
const ADMIN_KEY = process.env.ADMIN_KEY || '', WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' })); app.use(cookieParser());
const q = {
  byToken: db.prepare('SELECT * FROM users WHERE token=?'), byEmail: db.prepare('SELECT * FROM users WHERE email=?'),
  ins: db.prepare('INSERT INTO users(token,nome,email,whatsapp,criado) VALUES(?,?,?,?,?)'),
  upd: db.prepare('UPDATE users SET nome=?, whatsapp=? WHERE id=?'),
  baixas: db.prepare('SELECT dia FROM baixas WHERE user_id=? ORDER BY ts'), baixa: db.prepare('INSERT OR IGNORE INTO baixas(user_id,dia,ts) VALUES(?,?,?)'),
  assin: db.prepare('UPDATE users SET assinante_ate=? WHERE email=?'),
  cont: db.prepare('SELECT COUNT(*) c FROM baixas WHERE user_id=? AND ts>=?')
};
function cotaSub(u) {
  const ini = new Date(new Date(u.assinante_ate).getTime() - 33 * 864e5).toISOString(), dia = new Date(Date.now() - 864e5).toISOString();
  return { hoje: Math.max(0, CFG.subDia - q.cont.get(u.id, dia).c), periodo: Math.max(0, CFG.subPeriodo - q.cont.get(u.id, ini).c) };
}
const isSub = u => !!(u && u.assinante_ate && new Date(u.assinante_ate) > new Date());
function auth(req) { const t = req.cookies.sid; return t ? q.byToken.get(t) : null; }
function setCookie(res, token) { res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', secure: !!process.env.COOKIE_SECURE, maxAge: 1000 * 60 * 60 * 24 * 365 }); }
const emailOk = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

app.get('/api/config', (_, res) => res.json({ gratis: CFG.gratis, preco: CFG.preco, assinaturaAtiva: !!CFG.subscribeUrl, buy1: CFG.buyUrl1, buy2: CFG.buyUrl2, amostra: CFG.amostra }));
app.get('/api/me', (req, res) => {
  const u = auth(req); if (!u) return res.json({ logado: false });
  const b = q.baixas.all(u.id).map(r => r.dia); const sub = isSub(u);
  res.json({ logado: true, nome: u.nome, assinante: sub, assinanteAte: u.assinante_ate, baixados: b, restantes: sub ? null : Math.max(0, CFG.gratis - b.length), cota: sub ? cotaSub(u) : null });
});
app.post('/api/cadastro', (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 80), email = String(req.body.email || '').trim().toLowerCase().slice(0, 120), whatsapp = String(req.body.whatsapp || '').replace(/\D/g, '').slice(0, 15);
  if (!nome || !emailOk(email)) return res.status(400).json({ erro: 'Informe nome e um e-mail válido.' });
  if (whatsapp && whatsapp.length < 10) return res.status(400).json({ erro: 'WhatsApp inválido (com DDD).' });
  if (!req.body.aceite) return res.status(400).json({ erro: 'É preciso aceitar para continuar.' });
  let u = q.byEmail.get(email);
  if (u) q.upd.run(nome, whatsapp || u.whatsapp, u.id);
  else { const token = crypto.randomBytes(24).toString('hex'); q.ins.run(token, nome, email, whatsapp, new Date().toISOString()); u = q.byEmail.get(email); }
  setCookie(res, u.token); res.json({ ok: true });
});
app.post('/api/sair', (req, res) => { res.clearCookie('sid'); res.json({ ok: true }); });

// páginas do livro: as primeiras (amostra) são públicas; o resto exige cadastro
app.get('/pages/:v/:n.webp', (req, res) => {
  const v = req.params.v, n = parseInt(req.params.n, 10);
  if (!['v1', 'v2'].includes(v) || !(n > 0)) return res.sendStatus(404);
  if (n > CFG.amostra && !auth(req)) return res.sendStatus(401);
  const f = path.join(__dirname, 'pages', v, String(n).padStart(4, '0') + '.webp');
  if (!fs.existsSync(f)) return res.sendStatus(404);
  res.set('Cache-Control', 'private, max-age=86400'); res.sendFile(f);
});
// miniaturas das reflexões (públicas, baixa resolução) e página de compartilhamento com preview
app.use('/thumbs', express.static(path.join(__dirname, 'thumbs'), { maxAge: '7d' }));
app.get('/d/:n', (req, res) => {
  const n = parseInt(req.params.n, 10); if (!(n >= 1 && n <= 365)) return res.redirect('/');
  const base = CFG.siteUrl || (req.protocol + '://' + req.get('host'));
  res.type('html').send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Reflexão do ${n}º dia · A SENHA</title>
<meta property="og:title" content="Reflexão do ${n}º dia · A SENHA"><meta property="og:description" content="Leia o Novo Testamento inteiro, todos os dias. Uma reflexão por dia.">
<meta property="og:image" content="${base}/thumbs/${String(n).padStart(3, '0')}_og.jpg"><meta property="og:type" content="article"><meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=/?dia=${n}"></head><body><a href="/?dia=${n}">Abrir A SENHA</a></body></html>`);
});
// download das artes
app.get('/api/baixar/:dia/:fmt', (req, res) => {
  const u = auth(req); if (!u) return res.status(401).json({ erro: 'cadastro' });
  const dia = parseInt(req.params.dia, 10), fmt = req.params.fmt;
  if (!(dia >= 1 && dia <= 365) || !['feed', 'story'].includes(fmt)) return res.sendStatus(400);
  const f = path.join(__dirname, 'artes', `dia${String(dia).padStart(3, '0')}_${fmt}.png`);
  if (!fs.existsSync(f)) return res.sendStatus(404);
  const ja = q.baixas.all(u.id).map(r => r.dia);
  if (!isSub(u) && !ja.includes(dia) && ja.length >= CFG.gratis) return res.status(402).json({ erro: 'limite' });
  if (isSub(u) && !ja.includes(dia)) { const c = cotaSub(u); if (c.hoje <= 0) return res.status(429).json({ erro: 'dia' }); if (c.periodo <= 0) return res.status(429).json({ erro: 'periodo' }); }
  q.baixa.run(u.id, dia, new Date().toISOString());
  res.download(f, `A-SENHA-dia-${dia}-${fmt}.png`);
});
app.post('/api/assinar', (req, res) => {
  const u = auth(req); if (!u) return res.status(401).json({ erro: 'cadastro' });
  if (!CFG.subscribeUrl) return res.status(503).json({ erro: 'Assinatura abrindo em breve.' });
  const url = new URL(CFG.subscribeUrl); url.searchParams.set('email', u.email); res.json({ url: url.toString() });
});
// webhook do Pagar.me (v5): configure em Pagar.me > Webhooks com ?t=WEBHOOK_SECRET. Ajustar aos eventos reais do plano no teste.
app.post('/api/webhook/pagarme', (req, res) => {
  if (!WEBHOOK_SECRET || req.query.t !== WEBHOOK_SECRET) return res.sendStatus(403);
  const ev = req.body || {}, type = String(ev.type || ''), d = ev.data || {};
  const email = String((d.customer && d.customer.email) || (d.subscription && d.subscription.customer && d.subscription.customer.email) || '').toLowerCase();
  if (email) {
    if (/charge\.paid|invoice\.paid/.test(type)) q.assin.run(new Date(Date.now() + 33 * 864e5).toISOString(), email);
    else if (/subscription\.canceled|charge\.refunded|charge\.payment_failed/.test(type)) { if (/canceled|refunded/.test(type)) q.assin.run(new Date().toISOString(), email); }
  }
  res.json({ ok: true });
});
// admin simples
function admin(req, res, next) { if (!ADMIN_KEY || req.query.key !== ADMIN_KEY) return res.sendStatus(403); next(); }
app.get('/admin/stats', admin, (req, res) => {
  const n = db.prepare('SELECT COUNT(*) c FROM users').get().c, s = db.prepare("SELECT COUNT(*) c FROM users WHERE assinante_ate>?").get(new Date().toISOString()).c;
  const b = db.prepare('SELECT COUNT(*) c FROM baixas').get().c; res.json({ cadastros: n, assinantes: s, downloads: b });
});
app.get('/admin/cadastros.csv', admin, (req, res) => {
  const rows = db.prepare('SELECT nome,email,whatsapp,criado,assinante_ate FROM users ORDER BY id DESC').all();
  res.type('text/csv').send('nome,email,whatsapp,criado,assinante_ate\n' + rows.map(r => [r.nome, r.email, r.whatsapp, r.criado, r.assinante_ate || ''].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n'));
});
app.get('/admin/liberar', admin, (req, res) => { q.assin.run(new Date(Date.now() + 33 * 864e5).toISOString(), String(req.query.email || '').toLowerCase()); res.json({ ok: true }); });
app.use('/vendor', express.static(path.join(__dirname, 'public', 'vendor'), { maxAge: '30d' }));
app.use('/musica.mp3', express.static(path.join(__dirname, 'public', 'musica.mp3'), { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.listen(PORT, () => console.log('A SENHA no ar na porta ' + PORT));
