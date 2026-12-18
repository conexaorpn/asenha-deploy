const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let ZOOM = 1; try { ZOOM = +localStorage.getItem('senha_zoom') || 1; } catch (e) {}
// lado (L/R) de cada página nas imagens do livro e páginas já com o selo gravado
const LADOS = {1:'------RLLLRRRRLLLRRRLLLRRRRLLRRRRRLLRRRLLLLRRRLLLLRRLLLLRRLLLRRRLLLLRRRLLLRRRLLLRRLLLRRRLLLRRRRLLLRRRLLLRRRLLLRRRLLLLRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLRRRLLLRRRLLLRRRLLLRRRRLLRRRRLLRRRLLLRRRLLLRRRLLLRRRRLLLRRRLLLRRLLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLRRRLLLRRRLLLRRRLLLRRRLLLRRLLLRRRLLLLRRRLLLRRRLLLLRRRLLLRRRRLLLRRRRLLLRRRLLLLRRRLLLRRRLLLRRRLLLRRRLLLLRRRLLLRRRLLLRRRLLLRRLLLLRRLLLRRRLLLRRRLLLRRRLLRRRLLLRRLLLRRRLLLRRRLLLRLLLRRRLLLRRRLLLLRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLRRRLLLLRRLLLRRRRLLLRRRLLLLRRRLLLLRRLLLRRRRL-',2:'-----LRRRRLLLRRRLLLRRRLLLLRRRLLLRRRLLLLRRRLLLLRRRLLLLRRRLLLLRRLLLRRRLLLLRRRRLLLRRRLLLRRRRLLLRRRRLLLRRRRLLLRRRLLLLRRRLLLLRRRLLLRRRLLLLRRRLLLLRRRRLLLRRRRLLLRRRRRLLLRRRLLLRRRRLRRRLLLRRRLLLRRRLLLRRRRLLLLRRRRLLLRRRLLLRRRLLLRRRRLLLRRRLLLLRRRLLLRRRRLRRRLLLLRRRLLLRRRRLLLRRRRLLLRRRRLLLRRRLLLRRRLLLRRRRLLLRRRLLLRRRLLLRRRLRRRRLLLRRRLLLLRRRLLLLRRRRLLLRRRLLLLRRRRRLLLRLLLRRRRLLLRRRLLLRRRLLLRLLLLRRRLLLRRRLLLRRRLLLRRRRLRRRLLLRRRLLLLRRRRLRRRLLLRRRLLLLRRRLRRRRLLLLRRRLLLRLLLLRRRLRRRLLLLRRRLLLLRRRRLRRRLLLLRRRLLLRLLLRRRRLRRRLRRRLLLLRRRRLLLRRRLLLRRRRLLLLRRRLLLLRRRLLLLRRRLLLRRRRLRRRRLLLRRRRLLLRRRLRRRRLLLRRRRLLLLLRRRLRRRRLLLLRRRRLRRRLLLRRRRLLLRRRLRRRLRRRLRRRRRL-'};
const COM_SELO = {1:[2, 7, 168, 269, 440],2:[2, 6, 173, 243, 312, 356, 379, 406, 424, 441, 456, 464, 483, 497, 505, 509, 562, 580, 600, 613, 630, 634, 638]};
let ME = { logado: false }, CFG = {}, LIVRO = null, vol = 1, pf = null, pendente = null;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 3500); };
const pad = (n, l = 3) => String(n).padStart(l, '0');
async function api(url, opt) { const r = await fetch(url, opt); let j = {}; try { j = await r.json(); } catch (e) {} return { status: r.status, ...j }; }

async function carregarMe() {
  ME = await api('/api/me');
  $('#conta').innerHTML = ME.logado ? `Olá, ${ME.nome.split(' ')[0]}${ME.assinante ? ' ★' : ''} · <a id="sair">sair</a>` : '';
  const s = $('#sair'); if (s) s.onclick = async () => { await api('/api/sair', { method: 'POST' }); location.href = '/'; };
  const sd = $('#saldo');
  if (sd) sd.textContent = !ME.logado ? 'Cadastre-se para baixar as 3 primeiras reflexões de graça.' : ME.assinante ? `Assinatura ativa: você pode baixar até 3 reflexões novas por dia (restam ${ME.cota ? ME.cota.hoje : 3} hoje e ${ME.cota ? ME.cota.periodo : 31} neste mês). Já baixadas, baixa de novo à vontade.` : `Você ainda tem ${ME.restantes} download(s) grátis (feed + Story do mesmo dia contam como 1).`;
  if (typeof renderGrade === 'function' && $('#grade').children.length) marcarBaixados();
}
function abrirModal(depois) { pendente = depois || null; $('#modal').hidden = false; $('#erro').textContent = ''; setTimeout(() => $('#formcad [name=nome]').focus(), 50); }
$$('[data-close]').forEach(b => b.onclick = () => $('#modal').hidden = true);
$('#formcad').onsubmit = async e => {
  e.preventDefault(); const f = e.target;
  const r = await api('/api/cadastro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: f.nome.value, email: f.email.value, whatsapp: f.whatsapp.value, aceite: f.aceite.checked }) });
  if (r.erro) { $('#erro').textContent = r.erro; return; }
  $('#modal').hidden = true; await carregarMe(); toast('Cadastro feito! Boa leitura.');
  if (pendente) { const p = pendente; pendente = null; p(); }
};

function ir(v) {
  $$('.view').forEach(s => s.classList.toggle('active', s.id === v));
  document.body.classList.toggle('on-home', v === 'home'); const mn = $('#menu'); if (mn) { mn.classList.remove('aberto'); const mb = $('#menubtn'); if (mb) mb.setAttribute('aria-expanded', 'false'); } topoScroll();
  $$('nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === v));
  history.replaceState(null, '', v === 'home' ? location.pathname : '#' + v);
  if (v === 'ler') iniciarLivro(); if (v === 'reflexoes') iniciarReflexoes();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$$('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
function topoScroll() {
  const br = $('#barra-ler'); if (br) { const h = document.body.classList.contains('on-home') && window.scrollY > innerHeight * 0.8; br.classList.toggle('vis', h); document.body.classList.toggle('tem-barra', h); } const t = $('.top'); if (t) t.classList.toggle('rolou', window.scrollY > 40 || !document.body.classList.contains('on-home')); }
window.addEventListener('scroll', topoScroll, { passive: true });
function irSecao(id) {
  const rolar = () => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  if (!$('#home').classList.contains('active')) { ir('home'); setTimeout(rolar, 120); } else rolar();
  const mn = $('#menu'); if (mn) mn.classList.remove('aberto');
}
$$('[data-sec]').forEach(b => b.onclick = () => irSecao(b.dataset.sec));
(() => { const mb = $('#menubtn'), mn = $('#menu'); if (mb) mb.onclick = () => { const a = mn.classList.toggle('aberto'); mb.setAttribute('aria-expanded', a ? 'true' : 'false'); }; })();
const be = $('#btn-entrar'); if (be) be.onclick = () => { if (ME.logado) return; abrirModal(() => ir('ler')); };
// capas dos volumes -> abre o leitor no volume escolhido
$$('[data-ler-vol]').forEach(b => b.onclick = () => { ir('ler'); setTimeout(() => montarLivro(+b.dataset.lerVol, 1), 60); });
// Palavra do Dia (HTML vem do servidor; os botões são ligados por delegação)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pdd]'); if (!b) return;
  const d = +b.dataset.dia;
  if (b.dataset.pdd === 'ler') { ir('ler'); setTimeout(() => irParaDia(d), 300); }
  else if (b.dataset.pdd === 'compartilhar') ir('reflexoes');
  else ir('ler');
});
topoScroll();


// ---------- Livro ----------
function montarLivro(v, paginaInicial) {
  vol = v; const total = LIVRO.paginas[v];
  $$('.tabs button').forEach(b => b.classList.toggle('on', +b.dataset.vol === v));
  if (pf) { try { pf.destroy(); } catch (e) {} }
  const stage = $('#stage'); stage.innerHTML = '<div id="book"></div>';
  const book = $('#book'), pages = [];
  for (let n = 1; n <= total; n++) {
    const d = document.createElement('div'); d.className = 'page' + (n === 1 || n === total ? ' hard' : ''); d.dataset.n = n;
    if (n === 1 || n === total) d.dataset.density = 'hard';
    const img = document.createElement('img'); img.alt = 'Página ' + n; img.draggable = false; d.appendChild(img);
    const frente = vol === 2 ? 5 : 6;   // páginas com cabeçalho (depois da capa e das páginas iniciais)
    if (n > frente && n < total && !COM_SELO[vol].includes(n) && LADOS[vol][n - 1] !== '-') { const s = document.createElement('img'); s.src = '/selo-cab.png'; s.alt = ''; s.draggable = false; s.className = 'selo-cab';
      const cx = 198.425 + (LADOS[vol][n - 1] === 'L' ? -1 : 1) * 3 * 2.8346 * 1;   // centro do cabeçalho: página esquerda (par) / direita (ímpar)
      s.style.left = ((cx - 7.13) / 396.85 * 100).toFixed(3) + '%'; d.appendChild(s); }
    book.appendChild(d); pages.push(d);
  }
  const availW = Math.max(300, stage.clientWidth || window.innerWidth - 32), h0 = Math.max(420, Math.min(window.innerHeight - 230, 960));
  let pw = Math.round(h0 * 2 / 3), ph = h0;
  if (availW >= 720) { if (2 * pw > availW) pw = Math.floor(availW / 2) - 2; ph = Math.round(pw * 1.5); }   // livro aberto (2 páginas) sempre cabe na moldura
  else { pw = Math.min(pw, availW); ph = Math.round(pw * 1.5); }                                          // celular: 1 página
  pw = Math.round(pw * ZOOM); ph = Math.round(ph * ZOOM);
  pf = new St.PageFlip(book, { width: pw, height: ph, size: 'fixed', showCover: true, maxShadowOpacity: .45, mobileScrollSupport: false, usePortrait: true, flippingTime: 700, drawShadow: true, startZIndex: 0 });
  pf.loadFromHTML(pages);
  const carregar = () => { const c = pf.getCurrentPageIndex(); for (let i = Math.max(0, c - 3); i < Math.min(total, c + 14); i++) { const im = pages[i].firstChild; if (!im.src && (ME.logado || i + 1 <= CFG.amostra)) im.src = `/pages/v${v}/${pad(i + 1, 4)}.webp` + ((i === 0 || COM_SELO[v].includes(i + 1)) ? '?r=9' : ''); } };
  let ultSom = 0; pf.on('changeState', e => { if (e.data === 'flipping' && Date.now() - ultSom > 250) { ultSom = Date.now(); somFolha(); } });
  pf.on('flip', e => {
    const p = e.data + 1, vis = pf.getOrientation() === 'landscape' && p > 1 ? p + 1 : p;
    if (!ME.logado && vis > CFG.amostra) { pf.turnToPage(Math.max(0, CFG.amostra - 2)); abrirModal(() => { pf.turnToPage(p - 1); }); return; }
    $('#pg').textContent = `Página ${p} de ${total}`; carregar(); guardar();
    if (vol === 2 && p >= total - 1 && !fimMostrado) { fimMostrado = true; setTimeout(() => { $('#fimciclo').hidden = false; }, 900); }
  });
  pf.on('init', carregar);
  const ini = Math.max(0, Math.min(total - 1, (paginaInicial || 1) - 1));
  setTimeout(() => { if (ini) pf.turnToPage(ini); carregar(); $('#pg').textContent = `Página ${ini + 1} de ${total}`; }, 100);
}
function guardar() { try { localStorage.setItem('senha_pos', JSON.stringify({ vol, p: pf.getCurrentPageIndex() + 1 })); } catch (e) {} }
function irParaPagina(v, p) {
  if (!ME.logado && p > CFG.amostra) return abrirModal(() => irParaPagina(v, p));
  if (v !== vol) montarLivro(v, p); else pf.turnToPage(p - 1);
}
function irParaDia(d) {
  d = +d; if (!(d >= 1 && d <= 365)) return toast('Escolha um dia de 1 a 365.');
  const v = d <= 183 ? 1 : 2, p = LIVRO.daymap['v' + v][d]; if (p) irParaPagina(v, p);
}
function iniciarLivro() {
  if (!LIVRO) return;
  if (pf && $('#book')) return;
  let ini = { vol: 1, p: 1 }; try { const s = JSON.parse(localStorage.getItem('senha_pos')); if (s && (ME.logado || s.p <= CFG.amostra)) ini = s; } catch (e) {}
  montarLivro(ini.vol, ini.p);
}
$$('.tabs button').forEach(b => b.onclick = () => montarLivro(+b.dataset.vol, 1));
$('#prev').onclick = () => pf && pf.flipPrev(); $('#next').onclick = () => pf && pf.flipNext();
$('#irdiabtn').onclick = () => irParaDia($('#irdia').value); $('#irdia').onkeydown = e => { if (e.key === 'Enter') irParaDia(e.target.value); };
$('#irlivro').onchange = e => { const b = LIVRO.books.find(x => x.livro === e.target.value); if (b) irParaPagina(b.vol, b.pagina); e.target.selectedIndex = 0; };
document.addEventListener('keydown', e => { if (!$('#ler').classList.contains('active') || !pf || e.target.matches('input,select')) return; if (e.key === 'ArrowRight') pf.flipNext(); if (e.key === 'ArrowLeft') pf.flipPrev(); });
$('#compartilhar').onclick = async () => {
  const dia = (() => { const p = pf ? pf.getCurrentPageIndex() + 1 : 1; const m = LIVRO.daymap['v' + vol]; let best = 0; for (const [d, pg] of Object.entries(m)) if (pg <= p && +d > best) best = +d; return best || (vol === 1 ? 1 : 184); })();
  const url = `${location.origin}/d/${dia}`, data = { title: `A SENHA · Reflexão do ${dia}º dia`, text: 'Leia o Novo Testamento inteiro, todos os dias.', url };
  if (navigator.share) { try { await navigator.share(data); } catch (e) {} } else { await navigator.clipboard.writeText(url); toast('Link copiado!'); }
};

// ---------- Reflexões ----------
let fimMostrado = false;
$$('[data-close-fim]').forEach(b => b.onclick = () => $('#fimciclo').hidden = true);
const brc = $('#btn-recomecar'); if (brc) brc.onclick = () => { $('#fimciclo').hidden = true; fimMostrado = false; $$('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.vol === '1')); montarLivro(1, 1); };
let gradeFeita = false; const nomeLivro = d => { let l = ''; for (const b of LIVRO.books) if (b.dia <= d) l = b.livro; return l; };
function marcarBaixados() { $$('.dia').forEach(c => c.classList.toggle('baixado', ME.logado && ME.baixados.includes(+c.dataset.d))); }
function cardDia(d, grande) {
  const c = document.createElement('div'); c.className = grande ? 'destaque' : 'dia'; c.dataset.d = d;
  const img = `<img loading="lazy" alt="Reflexão do ${d}º dia" src="/thumbs/${pad(d)}${grande ? '_og' : ''}.jpg">`;
  const acoes = `<div class="acoes"><button class="btn small" data-f="feed">⬇ Post</button><button class="btn small" data-f="story">⬇ Story</button><button class="btn small" data-s="1">Enviar</button></div>`;
  c.innerHTML = grande ? `${img}<div><p class="mini">Reflexão de hoje</p><h3 style="margin:0;color:var(--brown)">${d}º dia · ${nomeLivro(d)}</h3>${acoes}</div>` : `${img}<div class="info"><b>${d}º dia</b> · ${nomeLivro(d)}</div>${acoes}`;
  c.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) { const url = `${location.origin}/d/${d}`; if (navigator.share) { try { await navigator.share({ title: `A SENHA · Reflexão do ${d}º dia`, url }); } catch (x) {} } else { await navigator.clipboard.writeText(url); toast('Link copiado!'); } return; }
    baixar(d, b.dataset.f);
  };
  return c;
}
// artes antigas (JPG) no servidor: aplica o rodapé novo com o selo antes de entregar o PNG
const PATCH = { feed: [326, 1095], story: [326, 1545] };
function carregaImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
async function comSelo(blob, f) {
  const u = URL.createObjectURL(blob), base = await carregaImg(u), pt = await carregaImg(`/img/patch-${f}.webp`);
  const c = document.createElement('canvas'); c.width = base.naturalWidth; c.height = base.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(base, 0, 0); g.drawImage(pt, PATCH[f][0], PATCH[f][1]); URL.revokeObjectURL(u);
  return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/png'));
}
async function baixar(d, f) {
  if (!ME.logado) return abrirModal(() => baixar(d, f));
  const r = await fetch(`/api/baixar/${d}/${f}`);
  if (r.status === 402) { toast('Seus 3 downloads grátis acabaram. Assine para baixar todas.'); return ir('assinar'); }
  if (r.status === 429) { const j = await r.json().catch(() => ({})); return toast(j.erro === 'periodo' ? 'Você atingiu o limite de reflexões novas desta assinatura. Ele renova com o próximo mês.' : 'Limite de hoje atingido: você pode baixar até 3 reflexões novas por dia. Volte amanhã!'); }
  if (!r.ok) return toast('Não foi possível baixar agora.');
  let blob = await r.blob();
  if (r.headers.get('X-Arte-Antiga')) { try { blob = await comSelo(blob, f); } catch (e) {} }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `A-SENHA-dia-${d}-${f}.png`; document.body.appendChild(a); a.click(); a.remove();
  await carregarMe(); toast(ME.assinante ? `Download feito! Restam ${ME.cota ? ME.cota.hoje : 0} novas hoje.` : `Download feito! Restam ${ME.restantes} grátis.`);
}
function diaHoje() { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number); const hoje = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(p[0], 0, 0)) / 864e5); return ((hoje - 1) % 365) + 1; }
function iniciarReflexoes() {
  if (gradeFeita || !LIVRO) return; gradeFeita = true;
  const dia = diaHoje();
  $('#hoje').appendChild(cardDia(dia, true));
  const sel = $('#filtrolivro'); sel.innerHTML = '<option value="">Todos os livros</option>' + LIVRO.books.map(b => `<option>${b.livro}</option>`).join('');
  sel.onchange = renderGrade; renderGrade(); marcarBaixados();
}
function renderGrade() {
  const g = $('#grade'); g.innerHTML = ''; const f = $('#filtrolivro').value;
  for (let d = 1; d <= 365; d++) if (!f || nomeLivro(d) === f) g.appendChild(cardDia(d));
  marcarBaixados();
}

// ---------- Assinar / Comprar ----------
$('#btn-assinar').onclick = async () => {
  if (!ME.logado) return abrirModal(() => $('#btn-assinar').click());
  const r = await api('/api/assinar', { method: 'POST' });
  if (r.url) location.href = r.url; else $('#msg-assinar').textContent = r.erro || 'Assinatura abrindo em breve.';
};
function comprar() {
  [['.buy-v1', CFG.buy1], ['.buy-v2', CFG.buy2]].forEach(([sel, u]) => $$(sel).forEach(a => { if (u) { a.href = u; a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.textContent = 'Em breve'; } }));
  [['buy1', CFG.buy1], ['buy2', CFG.buy2]].forEach(([id, u]) => { const a = $('#' + id); if (u) a.href = u; else { a.removeAttribute('href'); a.textContent = 'Em breve'; a.style.opacity = .6; } });
}

function homeExtras() {
  const be = $('#btn-entrar'); if (be) be.style.display = ME.logado ? 'none' : '';
  try { const sp = JSON.parse(localStorage.getItem('senha_pos')); const bc = $('#btn-continuar'); if (sp && sp.p > 1 && bc && (ME.logado || sp.p <= CFG.amostra)) { bc.hidden = false; bc.onclick = () => { ir('ler'); setTimeout(() => montarLivro(sp.vol, sp.p), 60); }; } } catch (e) {}
  const els = $$('.rv');
  if (!('IntersectionObserver' in window)) return els.forEach(e => e.classList.add('vis'));
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('vis'); io.unobserve(x.target); } }), { threshold: .12 });
  els.forEach(e => io.observe(e));
}
(async function init() {
  [CFG, LIVRO] = await Promise.all([api('/api/config'), fetch('livro.json').then(r => r.json())]);
  $$('.preco').forEach(e => e.textContent = CFG.preco);
  $('#irlivro').innerHTML = '<option>Ir para o livro…</option>' + LIVRO.books.map(b => `<option>${b.livro}</option>`).join('');
  await carregarMe(); comprar(); homeExtras(); try { const ch = cardDia(diaHoje(), true); ch.querySelector('img').src = `/thumbs/${pad(diaHoje())}.jpg`; $('#hoje-home').appendChild(ch); marcarBaixados(); } catch (e) {}
  const p = new URLSearchParams(location.search), h = location.hash.replace('#', '');
  if (p.get('dia')) { ir('ler'); setTimeout(() => irParaDia(p.get('dia')), 400); }
  else if (['ler', 'reflexoes', 'assinar', 'comprar'].includes(h)) ir(h);
})();

// ---------- Música de fundo (começa sozinha, bem baixinha; botão discreto para desligar) ----------
let somOn = true;
(() => {
  const a = document.getElementById('bgm'), btn = document.getElementById('musica'); if (!a || !btn) return;
  a.volume = 0.12; a.preload = 'auto';
  let desligou = false; try { desligou = localStorage.getItem('senha_musica') === 'off'; } catch (e) {}
  somOn = !desligou;
  const atualiza = () => { const lig = !a.paused; btn.classList.toggle('off', !lig); btn.setAttribute('aria-pressed', lig ? 'true' : 'false'); const t = lig ? 'Desligar a música' : 'Ligar a música'; btn.title = t; btn.setAttribute('aria-label', t); };
  const tocar = () => a.play().then(atualiza).catch(atualiza);
  btn.onclick = () => { if (!a.paused) { a.pause(); desligou = true; } else { desligou = false; tocar(); } somOn = !desligou; try { localStorage.setItem('senha_musica', desligou ? 'off' : 'on'); } catch (e) {} atualiza(); };
  const gesto = () => { if (!desligou && a.paused) tocar(); if (!a.paused) ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => document.removeEventListener(ev, gesto)); };
  if (!desligou) { tocar(); ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => document.addEventListener(ev, gesto)); }
  a.addEventListener('pause', atualiza); a.addEventListener('play', atualiza); atualiza();
})();

// ---------- Som sutil de folha virando ----------
let audioCtx = null;
function acordaSom() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {} }
['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => document.addEventListener(ev, acordaSom, { passive: true }));
function somFolha() {
  if (!somOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume();
    const dur = 0.42, n = Math.floor(audioCtx.sampleRate * dur), buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 2) * (0.6 + 0.4 * Math.random()); }
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.setValueAtTime(1400, audioCtx.currentTime); bp.frequency.exponentialRampToValueAtTime(4200, audioCtx.currentTime + dur);
    const g = audioCtx.createGain(); g.gain.value = 0.35;
    src.connect(bp); bp.connect(g); g.connect(audioCtx.destination); src.start();
  } catch (e) {}
}

// ---------- Tamanho da letra (zoom do livro) ----------
function mudaZoom(d) {
  const z = Math.min(1.8, Math.max(0.7, Math.round((ZOOM + d) * 10) / 10)); if (z === ZOOM) return;
  ZOOM = z; try { localStorage.setItem('senha_zoom', String(z)); } catch (e) {}
  const p = pf ? pf.getCurrentPageIndex() + 1 : 1; montarLivro(vol, p);
}
$('#letra-menos').onclick = () => mudaZoom(-0.1);
$('#letra-mais').onclick = () => mudaZoom(0.1);
