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
  $$('nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === v));
  history.replaceState(null, '', v === 'home' ? location.pathname : '#' + v);
  if (v === 'ler') iniciarLivro(); if (v === 'reflexoes') iniciarReflexoes();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$$('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));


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
  pf.on('flip', e => {
    const p = e.data + 1, vis = pf.getOrientation() === 'landscape' && p > 1 ? p + 1 : p;
    if (!ME.logado && vis > CFG.amostra) { pf.turnToPage(Math.max(0, CFG.amostra - 2)); abrirModal(() => { pf.turnToPage(p - 1); }); return; }
    $('#pg').textContent = `Página ${p} de ${total}`; carregar(); guardar();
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
async function baixar(d, f) {
  if (!ME.logado) return abrirModal(() => baixar(d, f));
  const r = await fetch(`/api/baixar/${d}/${f}`);
  if (r.status === 402) { toast('Seus 3 downloads grátis acabaram. Assine para baixar todas.'); return ir('assinar'); }
  if (r.status === 429) { const j = await r.json().catch(() => ({})); return toast(j.erro === 'periodo' ? 'Você atingiu o limite de reflexões novas desta assinatura. Ele renova com o próximo mês.' : 'Limite de hoje atingido: você pode baixar até 3 reflexões novas por dia. Volte amanhã!'); }
  if (!r.ok) return toast('Não foi possível baixar agora.');
  const blob = await r.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `A-SENHA-dia-${d}-${f}.png`; document.body.appendChild(a); a.click(); a.remove();
  await carregarMe(); toast(ME.assinante ? `Download feito! Restam ${ME.cota ? ME.cota.hoje : 0} novas hoje.` : `Download feito! Restam ${ME.restantes} grátis.`);
}
function diaHoje() { const hoje = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5); return ((hoje - 1) % 365) + 1; }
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
  [['buy1', CFG.buy1], ['buy2', CFG.buy2]].forEach(([id, u]) => { const a = $('#' + id); if (u) a.href = u; else { a.removeAttribute('href'); a.textContent = 'Em breve'; a.style.opacity = .6; } });
}

(async function init() {
  [CFG, LIVRO] = await Promise.all([api('/api/config'), fetch('livro.json').then(r => r.json())]);
  $$('.preco').forEach(e => e.textContent = CFG.preco);
  $('#irlivro').innerHTML = '<option>Ir para o livro…</option>' + LIVRO.books.map(b => `<option>${b.livro}</option>`).join('');
  await carregarMe(); comprar(); try { const ch = cardDia(diaHoje(), true); ch.querySelector('img').src = `/thumbs/${pad(diaHoje())}.jpg`; $('#hoje-home').appendChild(ch); marcarBaixados(); } catch (e) {}
  const p = new URLSearchParams(location.search), h = location.hash.replace('#', '');
  if (p.get('dia')) { ir('ler'); setTimeout(() => irParaDia(p.get('dia')), 400); }
  else if (['ler', 'reflexoes', 'assinar', 'comprar'].includes(h)) ir(h);
})();

// ---------- Música de fundo (bem baixa) ----------
(() => {
  const a = document.getElementById('bgm'), btn = document.getElementById('musica'); if (!a || !btn) return;
  a.volume = 0.12; let quer = true;
  try { if (localStorage.getItem('senha_musica') === 'off') quer = false; } catch (e) {}
  const atualiza = () => { const lig = quer && !a.paused; btn.classList.toggle('off', !lig); btn.textContent = lig ? '♪ Música: ligada' : '♪ Música: desligada'; };
  const tocar = () => { a.play().then(atualiza).catch(atualiza); };
  btn.onclick = () => { if (!a.paused) { a.pause(); quer = false; } else { quer = true; tocar(); } try { localStorage.setItem('senha_musica', quer ? 'on' : 'off'); } catch (e) {} atualiza(); };
  const primeiro = () => { document.removeEventListener('pointerdown', primeiro); document.removeEventListener('keydown', primeiro); if (quer && a.paused) tocar(); };
  document.addEventListener('pointerdown', primeiro); document.addEventListener('keydown', primeiro);
  if (quer) setTimeout(tocar, 6000); atualiza();
})();

// ---------- Tamanho da letra (zoom do livro) ----------
function mudaZoom(d) {
  const z = Math.min(1.8, Math.max(0.7, Math.round((ZOOM + d) * 10) / 10)); if (z === ZOOM) return;
  ZOOM = z; try { localStorage.setItem('senha_zoom', String(z)); } catch (e) {}
  const p = pf ? pf.getCurrentPageIndex() + 1 : 1; montarLivro(vol, p);
}
$('#letra-menos').onclick = () => mudaZoom(-0.1);
$('#letra-mais').onclick = () => mudaZoom(0.1);
