'use strict';
/* Biblibooks — frontend (SPA em português, sem build) */
const app = document.getElementById('app');
let me = null;
const STATUS = { 'quero-ler':'Quero ler', 'lendo':'Lendo', 'lidos':'Lidos', 'quero-reler':'Quero reler',
  'em-pausa':'Em pausa', 'abandonados':'Abandonados' };
const EMOTIONS = ['😊 Felicidade','😢 Tristeza','😡 Raiva','❤️ Amor','😰 Ansiedade','😲 Surpresa','😨 Medo','🥹 Saudade','🤩 Empolgação','😖 Frustração'];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const linkify = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 3200); }
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Algo deu errado. Tente de novo.');
  return data;
}
const initials = name => esc(String(name || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase());
function coverImg(b, cls = 'cover') {
  if (b.cover_url) return `<img class="${cls}" src="${esc(b.cover_url)}" alt="Capa de ${esc(b.title)}" loading="lazy"
    onerror="this.outerHTML='<div class=\\'${cls} cover-fallback\\'>${esc(b.title).replace(/'/g, '')}</div>'">`;
  return `<div class="${cls} cover-fallback">${esc(b.title)}</div>`;
}
function bookCard(b) {
  return `<article class="card book-card"><a href="#/livro/${b.id}">${coverImg(b)}</a>
    <h3><a href="#/livro/${b.id}">${esc(b.title)}</a></h3>
    <div class="muted small">${esc(b.author)}</div>
    <div class="small">${b.avg_rating ? `⭐ ${b.avg_rating} (${b.ratings_count})` : '<span class="muted">sem avaliações</span>'}
    ${b.my_status ? ` · <span class="badge">${STATUS[b.my_status]}</span>` : ''}${b.my_favorite ? ' ❤️' : ''}</div></article>`;
}
function postCard(p) {
  return `<article class="card post"><div class="post-head"><div class="avatar">${initials(p.name)}</div>
    <div><strong>${esc(p.name)}</strong> <span class="muted">@${esc(p.username)}</span>
    <div class="muted small">${esc(p.kind)} · ${esc((p.created_at || '').slice(0, 16))}</div></div></div>
    <p>${linkify(p.text)}</p>
    ${p.book ? `<p class="small">📖 <a href="#/livro/${p.book.id}">${esc(p.book.title)}</a> — ${esc(p.book.author)}</p>` : ''}
    <div class="actions">
      <button class="btn small secondary" data-like="${p.id}">${p.liked ? '❤️' : '🤍'} ${p.likes}</button>
      <button class="btn small secondary" data-comments="${p.id}">💬 ${p.comments_count}</button>
      ${me ? `<button class="btn small secondary" data-repost="${p.id}">🔁 Repostar</button>
      <button class="btn small secondary" data-save-post="${p.id}">🔖 Salvar</button>
      <button class="btn small secondary" data-report="${p.id}">🚩 Denunciar</button>` : ''}
      ${me && (me.id === p.user_id || me.is_admin) ? `<button class="btn small danger" data-del-post="${p.id}">Excluir</button>` : ''}
    </div><div id="comments-${p.id}"></div></article>`;
}
function bindPosts(root = document) {
  root.querySelectorAll('[data-like]').forEach(btn => btn.onclick = async () => {
    if (!me) return location.hash = '#/entrar';
    try { await api(`/posts/${btn.dataset.like}/like`, { method: 'POST' }); render(); } catch (e) { toast(e.message); } });
  root.querySelectorAll('[data-comments]').forEach(btn => btn.onclick = async () => {
    const box = document.getElementById('comments-' + btn.dataset.comments);
    const { comments } = await api(`/posts/${btn.dataset.comments}/comments`);
    box.innerHTML = comments.map(c => `<p class="small"><strong>${esc(c.name)}</strong> @${esc(c.username)}: ${linkify(c.text)}</p>`).join('')
      + (me ? `<form data-comment-form="${btn.dataset.comments}" class="row" style="margin-top:.5rem">
          <input name="text" placeholder="Escreva um comentário…" required><button class="btn small" style="flex:none">Comentar</button></form>` : '');
    const form = box.querySelector('form');
    if (form) form.onsubmit = async ev => { ev.preventDefault();
      await api(`/posts/${btn.dataset.comments}/comments`, { method: 'POST', body: { text: form.text.value } }); render(); };
  });
  root.querySelectorAll('[data-repost]').forEach(btn => btn.onclick = async () => {
    const text = prompt('Repostar com um comentário seu:'); if (text === null) return;
    try { await api('/posts', { method: 'POST', body: { text: text || '🔁 Repost', repost_of: +btn.dataset.repost } });
      toast('Repostado!'); render(); } catch (e) { toast(e.message); } });
  root.querySelectorAll('[data-save-post]').forEach(btn => btn.onclick = async () => {
    const r = await api('/saved', { method: 'POST', body: { kind: 'post', ref_id: +btn.dataset.savePost } });
    toast(r.saved ? 'Salvo nos seus itens 🔖' : 'Removido dos salvos'); });
  root.querySelectorAll('[data-report]').forEach(btn => btn.onclick = async () => {
    const reason = prompt('Motivo da denúncia:'); if (!reason) return;
    await api('/reports', { method: 'POST', body: { target_kind: 'post', target_id: +btn.dataset.report, reason } });
    toast('Denúncia enviada para a moderação. Obrigado!'); });
  root.querySelectorAll('[data-del-post]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir esta publicação?')) return;
    await api(`/posts/${btn.dataset.delPost}`, { method: 'DELETE' }); render(); });
}
function nav() {
  const links = [['#/inicio','Início'],['#/explorar','Explorar'],['#/biblioteca','Minha Biblioteca'],
    ['#/diario','Diário'],['#/comunidade','Comunidade'],['#/clubes','Clubes'],['#/radar','Radar'],['#/universo','Universo']];
  document.getElementById('mainNav').innerHTML = links.map(([h, t]) =>
    `<a href="${h}" class="${location.hash.startsWith(h) ? 'active' : ''}">${t}</a>`).join('');
  document.getElementById('userArea').innerHTML = me
    ? `<a class="btn small secondary" href="#/notificacoes">🔔<span id="unreadBadge"></span></a>
       <a class="btn small" href="#/perfil/${me.id}">@${esc(me.username)}</a>`
    : `<a class="btn small" href="#/entrar">Entrar</a>`;
}
document.getElementById('searchForm').onsubmit = e => { e.preventDefault();
  location.hash = '#/busca/' + encodeURIComponent(document.getElementById('searchInput').value.trim()); };

/* ---------- telas ---------- */
async function viewHome() {
  const d = await api('/home');
  app.innerHTML = `<section class="hero"><div class="orbit"></div>
    <p class="badge">💙 Biblibooks</p><h1>Seu universo literário em um só lugar.</h1>
    <p>Organize sua biblioteca, registre leituras, descubra livros, participe de clubes e conecte-se com leitores, autores e editoras.</p>
    ${me ? '<a class="btn" href="#/biblioteca">Minha Biblioteca</a>' : '<a class="btn" href="#/entrar">Criar minha conta grátis</a>'}
    </section>
    ${d.continuing.length ? `<h2 class="section">▶️ Continuar lendo</h2><div class="grid">${d.continuing.map(bookCard).join('')}</div>` : ''}
    <h2 class="section">🔥 Em alta no Biblibooks</h2><div class="grid">${d.trending.map(bookCard).join('')}</div>
    <h2 class="section">✨ Atividades recentes da comunidade</h2>
    ${d.activity.length ? d.activity.map(postCard).join('') : '<div class="empty">Ainda não há publicações. Seja a primeira pessoa a compartilhar uma leitura! 💙</div>'}`;
  bindPosts();
  const badge = document.getElementById('unreadBadge');
  if (badge && d.unread) badge.textContent = ' ' + d.unread;
}
async function viewExplore(params) {
  const genre = params.get('genre') || '';
  const { books } = await api('/books' + (genre ? '?genre=' + encodeURIComponent(genre) : ''));
  const genres = [...new Set(books.map(b => b.genre).filter(Boolean))];
  app.innerHTML = `<h1>🔭 Explorar livros</h1>
    <div class="chips"><button class="chip ${!genre ? 'active' : ''}" data-genre="">Todos</button>
    ${genres.map(g => `<button class="chip ${genre === g ? 'active' : ''}" data-genre="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    <div class="grid">${books.map(bookCard).join('') || '<div class="empty">Nenhum livro encontrado.</div>'}</div>
    ${me ? `<div class="card"><h2>➕ Cadastrar livro no catálogo</h2>
      <form id="newBook"><div class="row"><div class="field"><label>Título*</label><input name="title" required></div>
      <div class="field"><label>Autor(a)*</label><input name="author" required></div></div>
      <div class="row"><div class="field"><label>Gênero</label><input name="genre"></div>
      <div class="field"><label>ISBN (busca a capa oficial)</label><input name="isbn" placeholder="978…"></div>
      <div class="field"><label>Páginas</label><input name="pages" type="number" min="0"></div>
      <div class="field"><label>Ano</label><input name="year" type="number"></div></div>
      <div class="field"><label>Sinopse</label><textarea name="synopsis"></textarea></div>
      <div class="row"><div class="field"><label>URL da capa (opcional)</label><input name="cover_url"></div>
      <div class="field"><label>Avisos de gatilhos</label><input name="triggers" placeholder="ex.: violência, luto"></div></div>
      <button class="btn">Cadastrar livro</button></form></div>` : ''}`;
  app.querySelectorAll('[data-genre]').forEach(c => c.onclick = () =>
    location.hash = '#/explorar' + (c.dataset.genre ? '?genre=' + encodeURIComponent(c.dataset.genre) : ''));
  const form = document.getElementById('newBook');
  if (form) form.onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    try { const { book } = await api('/books', { method: 'POST', body });
      toast('Livro cadastrado! 📚'); location.hash = '#/livro/' + book.id; } catch (err) { toast(err.message); } };
}
async function viewBook(id) {
  const { book: b, reviews, similar } = await api('/books/' + id);
  app.innerHTML = `<div class="detail"><div>${coverImg(b)}
    ${me ? `<div class="card" style="margin-top:1rem"><label>Minha estante</label>
      <select id="statusSel"><option value="">— não está na minha biblioteca —</option>
      ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${b.my_status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label style="margin-top:.6rem"><input type="checkbox" id="favChk" ${b.my_favorite ? 'checked' : ''} style="width:auto"> ❤️ Favorito</label>
      <div class="actions"><button class="btn small" id="saveLib">Salvar na biblioteca</button>
      <a class="btn small secondary" href="#/diario?book=${b.id}">📓 Registrar no diário</a></div></div>` : ''}
    </div><div><h1 style="margin-top:0">${esc(b.title)}</h1>
    <p class="muted">por <strong>${esc(b.author)}</strong>${b.year ? ' · ' + b.year : ''}${b.pages ? ' · ' + b.pages + ' páginas' : ''}
    ${b.genre ? ' · ' + esc(b.genre) : ''} · Classificação: ${esc(b.age_rating || 'Livre')}</p>
    <p>${b.avg_rating ? `⭐ <strong>${b.avg_rating}</strong> (${b.ratings_count} avaliações)` : 'Ainda sem avaliações — seja a primeira pessoa a avaliar!'}</p>
    ${b.triggers ? `<p><span class="badge gold">⚠️ Avisos de conteúdo:</span> ${esc(b.triggers)}</p>` : ''}
    <p>${esc(b.synopsis || 'Sem sinopse cadastrada.')}</p>
    ${b.isbn ? `<p class="muted small">ISBN ${esc(b.isbn)}</p>` : ''}
    <h2 class="section">💬 Resenhas dos leitores</h2>
    ${reviews.length ? reviews.map(r => `<div class="card" style="margin-bottom:.7rem">
      <strong>${esc(r.name)}</strong> <span class="muted">@${esc(r.username)}</span> ${r.rating ? '⭐ ' + r.rating : ''}
      <p>${linkify(r.review)}</p></div>`).join('') : '<div class="empty">Nenhuma resenha ainda.</div>'}
    ${similar.length ? `<h2 class="section">🌌 Livros semelhantes</h2><div class="grid">${similar.map(bookCard).join('')}</div>` : ''}
    </div></div>`;
  const save = document.getElementById('saveLib');
  if (save) save.onclick = async () => {
    const status = document.getElementById('statusSel').value;
    try {
      if (!status) { await api('/library/' + b.id, { method: 'DELETE' }); toast('Removido da biblioteca'); }
      else { await api('/library', { method: 'POST', body: { book_id: b.id, status,
        favorite: document.getElementById('favChk').checked } }); toast('Salvo em ' + STATUS[status] + ' 💙'); }
      render();
    } catch (e) { toast(e.message); } };
}
async function viewLibrary() {
  if (!me) return viewAuth();
  const { library, shelves } = await api('/library');
  const filter = new URLSearchParams(location.hash.split('?')[1] || '').get('f') || 'todas';
  const shown = library.filter(b => filter === 'todas' ? true : filter === 'favoritos' ? b.favorite : b.status === filter);
  app.innerHTML = `<h1>📚 Minha Biblioteca</h1>
    <div class="chips">${[['todas','Todas'],['favoritos','❤️ Favoritos'],...Object.entries(STATUS)].map(([k, v]) =>
      `<button class="chip ${filter === k ? 'active' : ''}" data-filter="${k}">${v} (${k === 'todas' ? library.length :
        k === 'favoritos' ? library.filter(b => b.favorite).length : library.filter(b => b.status === k).length})</button>`).join('')}</div>
    ${shown.length ? `<div class="grid">${shown.map(bookCard).join('')}</div>`
      : '<div class="empty">Nenhum livro aqui ainda. Explore o catálogo e adicione suas leituras! 💙</div>'}
    ${library.length ? `<h2 class="section">🏛️ Estante 3D</h2>
      <div class="shelf-3d">${library.slice(0, 14).map(b => b.cover_url
        ? `<a href="#/livro/${b.id}"><img src="${esc(b.cover_url)}" alt="${esc(b.title)}" onerror="this.remove()"></a>` : '').join('')}</div>` : ''}
    <h2 class="section">🎲 Sorteador Literário</h2>
    <div class="card"><div class="row"><div class="field"><label>Sortear quantos?</label>
      <select id="drawCount"><option>1</option><option>3</option><option>5</option></select></div>
      <div class="field"><label><input type="checkbox" id="drawExclude" style="width:auto"> Excluir já lidos</label></div></div>
      <button class="btn" id="drawBtn">Sortear minha próxima leitura 🎲</button><div id="drawResult"></div></div>
    <h2 class="section">🗂️ Minhas estantes personalizadas</h2>
    ${shelves.map(s => `<div class="card" style="margin-bottom:1rem;border-top:6px solid ${esc(s.color)}">
      <strong>${esc(s.name)}</strong> ${s.is_public ? '<span class="badge">pública</span>' : '<span class="badge off">privada</span>'}
      <p class="muted">${esc(s.description)}</p>
      ${s.books.length ? `<div class="grid">${s.books.map(bookCard).join('')}</div>` : '<p class="muted">Estante vazia.</p>'}
      <div class="row"><select id="shelf-add-${s.id}">${library.map(b =>
        `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select>
      <button class="btn small" data-shelf-add="${s.id}" style="flex:none">Adicionar livro</button>
      <button class="btn small danger" data-shelf-del="${s.id}" style="flex:none">Excluir estante</button></div></div>`).join('')}
    <div class="card"><h3>➕ Nova estante</h3><form id="newShelf">
      <div class="row"><div class="field"><label>Nome*</label><input name="name" required placeholder="Meus encalhados"></div>
      <div class="field"><label>Cor</label><input name="color" type="color" value="#38bdf8"></div></div>
      <div class="field"><label>Descrição</label><input name="description"></div>
      <label><input type="checkbox" name="is_public" checked style="width:auto"> Estante pública</label>
      <div style="margin-top:.7rem"><button class="btn">Criar estante</button></div></form></div>`;
  app.querySelectorAll('[data-filter]').forEach(c => c.onclick = () => location.hash = '#/biblioteca?f=' + c.dataset.filter);
  document.getElementById('drawBtn').onclick = async () => {
    const q = `?count=${document.getElementById('drawCount').value}&exclude_read=${document.getElementById('drawExclude').checked ? 1 : 0}`;
    const { books } = await api('/sorteador' + q);
    document.getElementById('drawResult').innerHTML = books.length
      ? `<div class="grid">${books.map(bookCard).join('')}</div>` : '<p class="muted">Sua biblioteca está vazia para o sorteio.</p>'; };
  app.querySelectorAll('[data-shelf-add]').forEach(btn => btn.onclick = async () => {
    const sel = document.getElementById('shelf-add-' + btn.dataset.shelfAdd);
    if (!sel.value) return toast('Adicione livros à biblioteca primeiro.');
    await api(`/shelves/${btn.dataset.shelfAdd}/books`, { method: 'POST', body: { book_id: +sel.value } }); render(); });
  app.querySelectorAll('[data-shelf-del]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir esta estante?')) return;
    await api('/shelves/' + btn.dataset.shelfDel, { method: 'DELETE' }); render(); });
  document.getElementById('newShelf').onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target)); body.is_public = !!body.is_public;
    try { await api('/shelves', { method: 'POST', body }); toast('Estante criada! 🗂️'); render(); }
    catch (err) { toast(err.message); } };
}

async function viewDiary(params) {
  if (!me) return viewAuth();
  const [{ entries }, { books }] = await Promise.all([api('/diary'), api('/books')]);
  const preselect = params.get('book') || '';
  let rating = 0;
  app.innerHTML = `<h1>📓 Diário de Leitura</h1>
    <div class="card"><h2 style="margin-top:0">Registrar leitura</h2><form id="diaryForm">
      <div class="field"><label>Livro*</label><select name="book_id" required>
        ${books.map(b => `<option value="${b.id}" ${String(b.id) === preselect ? 'selected' : ''}>${esc(b.title)} — ${esc(b.author)}</option>`).join('')}</select></div>
      <div class="row"><div class="field"><label>Início</label><input name="started_at" type="date"></div>
      <div class="field"><label>Término</label><input name="finished_at" type="date"></div>
      <div class="field"><label>Páginas lidas</label><input name="progress_pages" type="number" min="0" value="0"></div>
      <div class="field"><label>Formato</label><select name="format"><option>físico</option><option>e-book</option><option>audiobook</option></select></div></div>
      <div class="field"><label>Avaliação (toque nas estrelas; meia estrela = tocar de novo)</label>
        <div class="stars-input" id="stars">${[1,2,3,4,5].map(i => `<button type="button" data-star="${i}">★</button>`).join('')}
        <span id="ratingLabel" class="muted" style="font-size:1rem"></span></div></div>
      <div class="field"><label>💭 Emoções da leitura (Mapa Emocional)</label>
        <div class="chips">${EMOTIONS.map(e => `<button type="button" class="chip" data-emotion="${esc(e)}">${esc(e)}</button>`).join('')}</div></div>
      <div class="row"><div class="field"><label>Personagem favorito</label><input name="favorite_character"></div>
      <div class="field"><label>Casal favorito</label><input name="favorite_couple"></div>
      <div class="field"><label>Música que lembra o livro</label><input name="song"></div></div>
      <div class="field"><label>Momento favorito</label><input name="favorite_moment"></div>
      <div class="field"><label>Resenha (pública)</label><textarea name="review" placeholder="O que você achou?"></textarea></div>
      <div class="field"><label>Anotações pessoais (privadas)</label><textarea name="notes"></textarea></div>
      <button class="btn">Salvar no diário 💙</button></form></div>
    <h2 class="section">🗓️ Meu histórico</h2>
    ${entries.length ? entries.map(e => { const pct = e.book_pages ? Math.min(100, Math.round(e.progress_pages / e.book_pages * 100)) : 0;
      return `<div class="card" style="margin-bottom:1rem"><div class="row" style="align-items:flex-start">
      <div style="flex:none;width:74px">${coverImg(e)}</div><div>
      <strong><a href="#/livro/${e.book_id}">${esc(e.title)}</a></strong> <span class="muted">${esc(e.author)}</span>
      <div class="small muted">${e.started_at || '?'} → ${e.finished_at || 'lendo…'} · ${esc(e.format)} ${e.rating ? '· ⭐ ' + e.rating : ''}</div>
      <div class="progress" style="margin:.5rem 0"><div style="width:${pct}%"></div></div>
      <div class="small">${e.progress_pages}${e.book_pages ? '/' + e.book_pages : ''} páginas (${pct}%)</div>
      ${e.emotions.length ? `<p>${e.emotions.map(x => `<span class="badge">${esc(x)}</span>`).join(' ')}</p>` : ''}
      ${e.favorite_character ? `<p class="small">💙 Personagem favorito: ${esc(e.favorite_character)}${e.favorite_couple ? ' · Casal: ' + esc(e.favorite_couple) : ''}${e.song ? ' · 🎵 ' + esc(e.song) : ''}</p>` : ''}
      ${e.favorite_moment ? `<p class="small">✨ Momento favorito: ${esc(e.favorite_moment)}</p>` : ''}
      ${e.review ? `<p>${linkify(e.review)}</p>` : ''}${e.notes ? `<p class="muted small">🔒 ${esc(e.notes)}</p>` : ''}
      <button class="btn small danger" data-del-diary="${e.id}">Excluir registro</button>
      </div></div></div>`; }).join('') : '<div class="empty">Nenhum registro ainda. Comece sua primeira leitura! 📖</div>'}`;
  const paintStars = () => { app.querySelectorAll('[data-star]').forEach(b =>
      b.classList.toggle('on', +b.dataset.star <= Math.ceil(rating)));
    document.getElementById('ratingLabel').textContent = rating ? rating + ' de 5' : ''; };
  app.querySelectorAll('[data-star]').forEach(b => b.onclick = () => {
    const v = +b.dataset.star; rating = rating === v ? v - 0.5 : v; paintStars(); });
  const chosen = new Set();
  app.querySelectorAll('[data-emotion]').forEach(c => c.onclick = () => {
    const e = c.dataset.emotion; chosen.has(e) ? chosen.delete(e) : chosen.add(e); c.classList.toggle('active'); });
  document.getElementById('diaryForm').onsubmit = async e => { e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), rating, emotions: [...chosen] };
    body.book_id = +body.book_id; body.progress_pages = +body.progress_pages || 0;
    try { await api('/diary', { method: 'POST', body }); toast('Leitura registrada no diário! 📓'); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-del-diary]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir este registro do diário?')) return;
    await api('/diary/' + btn.dataset.delDiary, { method: 'DELETE' }); render(); });
}
async function viewCommunity() {
  const [{ posts }, { books }, { users }] = await Promise.all([api('/posts'), api('/books'), api('/users')]);
  app.innerHTML = `<h1>🌌 Comunidade</h1>
    ${me ? `<div class="card"><h2 style="margin-top:0">Compartilhar com a comunidade</h2><form id="postForm">
      <div class="row"><div class="field"><label>Tipo</label><select name="kind">
        <option value="post">Publicação</option><option value="resenha">Resenha</option>
        <option value="quote">Quote</option><option value="ilustracao">Galeria de fãs</option></select></div>
      <div class="field"><label>Livro relacionado (opcional)</label><select name="book_id"><option value="">— nenhum —</option>
        ${books.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div></div>
      <div class="field"><textarea name="text" required placeholder="Resenha, quote, recomendação, link… Links viram clicáveis automaticamente."></textarea></div>
      <button class="btn">Publicar 💙</button></form></div>`
    : '<div class="empty"><a href="#/entrar">Entre</a> para publicar, curtir e comentar.</div>'}
    <h2 class="section">📰 Feed</h2>
    ${posts.length ? posts.map(postCard).join('') : '<div class="empty">O feed está quietinho. Publique a primeira leitura!</div>'}
    <h2 class="section">👥 Leitores do Biblibooks</h2>
    <div class="grid">${users.map(u => `<div class="card"><div class="avatar">${initials(u.name)}</div>
      <h3 style="margin:.4rem 0 0"><a href="#/perfil/${u.id}">${esc(u.name)}</a></h3>
      <div class="muted small">@${esc(u.username)} · ${esc(u.role)}</div><p class="small">${esc(u.bio)}</p>
      ${me && me.id !== u.id ? `<button class="btn small ${u.following ? 'secondary' : ''}" data-follow="${u.id}">
        ${u.following ? 'Seguindo' : 'Seguir'}</button>` : ''}</div>`).join('')}</div>`;
  bindPosts();
  const form = document.getElementById('postForm');
  if (form) form.onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(form)); body.book_id = +body.book_id || null;
    try { await api('/posts', { method: 'POST', body }); toast('Publicado! 💙'); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-follow]').forEach(btn => btn.onclick = async () => {
    await api(`/users/${btn.dataset.follow}/follow`, { method: 'POST' }); render(); });
}
async function viewClubs() {
  const [{ clubs }, { books }] = await Promise.all([api('/clubs'), api('/books')]);
  app.innerHTML = `<h1>👥 Clubes de Leitura</h1>
    ${clubs.length ? clubs.map(c => `<div class="card" style="margin-bottom:1rem">
      <strong>${esc(c.name)}</strong> ${c.is_official ? '<span class="badge gold">⭐ Clube oficial</span>' : ''}
      <span class="muted small">· ${c.members} membros · criado por ${esc(c.owner_name)}</span>
      <p>${esc(c.description)}</p>
      ${c.book_title ? `<p class="small">📖 Leitura atual: <strong>${esc(c.book_title)}</strong></p>` : ''}
      ${c.schedule ? `<p class="small muted">🗓️ ${esc(c.schedule)}</p>` : ''}
      <div class="actions">${me ? `<button class="btn small ${c.joined ? 'secondary' : ''}" data-join="${c.id}">
        ${c.joined ? 'Sair do clube' : 'Entrar no clube'}</button>` : ''}
      <button class="btn small secondary" data-club-talk="${c.id}">💬 Conversa do clube</button></div>
      <div id="club-talk-${c.id}"></div></div>`).join('')
    : '<div class="empty">Nenhum clube ainda. Crie o primeiro!</div>'}
    ${me ? `<div class="card"><h2 style="margin-top:0">➕ Criar clube</h2><form id="clubForm">
      <div class="field"><label>Nome*</label><input name="name" required></div>
      <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
      <div class="row"><div class="field"><label>Livro atual</label><select name="current_book_id"><option value="">—</option>
        ${books.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div>
      <div class="field"><label>Cronograma</label><input name="schedule" placeholder="ex.: 2 capítulos por semana"></div></div>
      <button class="btn">Criar clube</button></form></div>` : ''}`;
  app.querySelectorAll('[data-join]').forEach(btn => btn.onclick = async () => {
    await api(`/clubs/${btn.dataset.join}/join`, { method: 'POST' }); render(); });
  app.querySelectorAll('[data-club-talk]').forEach(btn => btn.onclick = async () => {
    const box = document.getElementById('club-talk-' + btn.dataset.clubTalk);
    const { posts } = await api(`/clubs/${btn.dataset.clubTalk}/posts`);
    box.innerHTML = posts.map(p => `<p class="small"><strong>${esc(p.name)}</strong> @${esc(p.username)}: ${linkify(p.text)}</p>`).join('')
      + (me ? `<form data-club-form="${btn.dataset.clubTalk}" class="row" style="margin-top:.5rem">
          <input name="text" placeholder="Mensagem para o clube…" required>
          <button class="btn small" style="flex:none">Enviar</button></form>` : '');
    const form = box.querySelector('form');
    if (form) form.onsubmit = async e => { e.preventDefault();
      try { await api(`/clubs/${btn.dataset.clubTalk}/posts`, { method: 'POST', body: { text: form.text.value } }); render(); }
      catch (err) { toast(err.message); } }; });
  const form = document.getElementById('clubForm');
  if (form) form.onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(form)); body.current_book_id = +body.current_book_id || null;
    try { await api('/clubs', { method: 'POST', body }); toast('Clube criado! 👥'); render(); }
    catch (err) { toast(err.message); } };
}

async function viewRadar() {
  const { releases } = await api('/radar');
  const canPost = me && (['autor','editora','influenciador'].includes(me.role) || me.is_admin);
  app.innerHTML = `<h1>📡 Radar Literário</h1>
    <p class="muted">Lançamentos, pré-vendas e e-books gratuitos em um só lugar.</p>
    ${releases.map(r => `<div class="card" style="margin-bottom:.8rem">
      <span class="badge">${esc(r.kind)}</span> <strong>${esc(r.title)}</strong>
      ${r.author ? `<span class="muted">— ${esc(r.author)}</span>` : ''}
      ${r.release_date ? `<span class="muted small">· ${esc(r.release_date)}</span>` : ''}
      <p>${esc(r.description)}</p>
      ${r.link ? `<a class="btn small secondary" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">Abrir link ↗</a>` : ''}
      </div>`).join('')}
    ${canPost ? `<div class="card"><h2 style="margin-top:0">📣 Divulgar no Radar</h2><form id="radarForm">
      <div class="row"><div class="field"><label>Título*</label><input name="title" required></div>
      <div class="field"><label>Autor(a)</label><input name="author"></div></div>
      <div class="row"><div class="field"><label>Tipo</label><select name="kind">
        <option>lançamento</option><option>pré-venda</option><option>e-book gratuito</option><option>promoção</option><option>evento</option></select></div>
      <div class="field"><label>Data</label><input name="release_date" type="date"></div>
      <div class="field"><label>Link</label><input name="link" placeholder="https://…"></div></div>
      <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
      <button class="btn">Publicar no Radar</button></form></div>`
    : '<p class="muted small">Autores, editoras e influenciadores podem divulgar lançamentos aqui (mude seu tipo de perfil nas configurações).</p>'}`;
  const form = document.getElementById('radarForm');
  if (form) form.onsubmit = async e => { e.preventDefault();
    try { await api('/radar', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      toast('Divulgado no Radar! 📡'); render(); } catch (err) { toast(err.message); } };
}
async function viewUniverso() {
  if (!me) return viewAuth();
  const d = await api('/universo');
  const maxEmotion = Math.max(1, ...d.emotions.map(e => e.count));
  app.innerHTML = `<h1>🌌 Meu Universo Literário</h1>
    <div class="grid">
      <div class="card"><h3>📄 Páginas lidas</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.pages_read}</p></div>
      <div class="card"><h3>✅ Livros concluídos</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.books_finished}</p></div>
      <div class="card"><h3>⭐ Avaliação média</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.avg_rating || '—'}</p></div>
    </div>
    <h2 class="section">🛂 Passaporte e Conquistas</h2>
    <div class="grid">${d.achievements.map(a => `<div class="card">
      <span class="badge ${a.earned ? 'gold' : 'off'}">${a.earned ? '🏆 conquistada' : '🔒 a conquistar'}</span>
      <h3 style="margin:.4rem 0">${esc(a.name)}</h3><p class="muted small">${esc(a.desc)}</p></div>`).join('')}</div>
    <h2 class="section">💭 Mapa Emocional (resumo das suas leituras)</h2>
    ${d.emotions.length ? `<div class="card">${d.emotions.map(e => `
      <div class="row" style="align-items:center;margin-bottom:.5rem"><div style="flex:none;width:170px">${esc(e.name)}</div>
      <div class="progress"><div style="width:${Math.round(e.count / maxEmotion * 100)}%"></div></div>
      <div style="flex:none">${e.count}</div></div>`).join('')}</div>`
    : '<div class="empty">Registre emoções no Diário de Leitura para montar seu mapa emocional. 💙</div>'}`;
}
async function viewProfile(id) {
  const { profile: u, stats, posts, achievements } = await api('/users/' + id);
  app.innerHTML = `<div class="card"><div class="post-head"><div class="avatar" style="width:64px;height:64px;font-size:1.4rem">${initials(u.name)}</div>
    <div><h1 style="margin:0">${esc(u.name)}</h1><div class="muted">@${esc(u.username)} · ${esc(u.role)}</div></div></div>
    <p>${esc(u.bio || 'Sem bio ainda.')}</p>
    <p class="small">✅ ${stats.read} lidos · 📖 ${stats.reading} lendo · 👥 ${stats.followers} seguidores · seguindo ${stats.following}</p>
    ${achievements.filter(a => a.earned).map(a => `<span class="badge gold">🏆 ${esc(a.name)}</span>`).join(' ')}
    ${me && me.id === u.id ? `<div class="actions"><a class="btn small" href="#/configuracoes">⚙️ Configurações</a>
      ${['autor','editora'].includes(me.role) ? '<a class="btn small secondary" href="#/escritorio">✍️ Meu escritório</a>' : ''}
      ${me.is_admin ? '<a class="btn small secondary" href="#/admin">🛡️ Painel administrativo</a>' : ''}
      <button class="btn small secondary" id="logoutBtn">Sair</button></div>` : ''}</div>
    <h2 class="section">Publicações</h2>
    ${posts.length ? posts.map(postCard).join('') : '<div class="empty">Nenhuma publicação ainda.</div>'}`;
  bindPosts();
  const out = document.getElementById('logoutBtn');
  if (out) out.onclick = async () => { await api('/auth/logout', { method: 'POST' }); me = null; location.hash = '#/inicio'; render(); };
}
async function viewSettings() {
  if (!me) return viewAuth();
  app.innerHTML = `<h1>⚙️ Configurações da conta</h1><div class="card"><form id="settingsForm">
    <div class="field"><label>Nome</label><input name="name" value="${esc(me.name)}"></div>
    <div class="field"><label>Bio</label><textarea name="bio">${esc(me.bio)}</textarea></div>
    <div class="field"><label>Tipo de perfil</label><select name="role">
      ${['leitor','autor','editora','influenciador'].map(r =>
        `<option ${me.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    <button class="btn">Salvar</button></form></div>
    <div class="card" style="margin-top:1rem"><h2 style="margin-top:0">💾 Backup da minha biblioteca</h2>
    <p class="muted">Baixe um arquivo JSON com sua biblioteca, diário e estantes.</p>
    <button class="btn secondary" id="backupBtn">Baixar backup</button></div>`;
  document.getElementById('settingsForm').onsubmit = async e => { e.preventDefault();
    const { user } = await api('/me', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) });
    me = user; toast('Configurações salvas! ⚙️'); nav(); };
  document.getElementById('backupBtn').onclick = async () => {
    const data = await api('/backup');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'biblibooks-backup.json'; a.click(); };
}
async function viewWorkspace() {
  if (!me) return viewAuth();
  const { items } = await api('/workspace');
  const kinds = { ideia: '💡 Caderno de ideias', projeto: '📚 Projetos', tarefa: '✅ Tarefas', cronograma: '🗓️ Cronogramas' };
  app.innerHTML = `<h1>✍️ Escritório do Autor</h1>
    <div class="card"><form id="wsForm"><div class="row">
      <div class="field"><label>Tipo</label><select name="kind">
        ${Object.entries(kinds).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label>Título*</label><input name="title" required></div></div>
      <div class="field"><label>Detalhes</label><textarea name="body"></textarea></div>
      <button class="btn">Adicionar</button></form></div>
    ${Object.entries(kinds).map(([k, label]) => { const list = items.filter(i => i.kind === k);
      return list.length ? `<h2 class="section">${label}</h2>` + list.map(i => `<div class="card" style="margin-bottom:.6rem">
        <label><input type="checkbox" data-ws-done="${i.id}" ${i.done ? 'checked' : ''} style="width:auto">
        <strong style="${i.done ? 'text-decoration:line-through' : ''}">${esc(i.title)}</strong></label>
        <p class="muted">${esc(i.body)}</p>
        <button class="btn small danger" data-ws-del="${i.id}">Excluir</button></div>`).join('') : ''; }).join('')}`;
  document.getElementById('wsForm').onsubmit = async e => { e.preventDefault();
    try { await api('/workspace', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-ws-done]').forEach(c => c.onchange = async () => {
    await api('/workspace/' + c.dataset.wsDone, { method: 'PUT', body: { done: c.checked } }); render(); });
  app.querySelectorAll('[data-ws-del]').forEach(b => b.onclick = async () => {
    await api('/workspace/' + b.dataset.wsDel, { method: 'DELETE' }); render(); });
}
async function viewNotifications() {
  if (!me) return viewAuth();
  const { notifications } = await api('/notifications');
  app.innerHTML = `<h1>🔔 Notificações</h1>
    ${notifications.length ? notifications.map(n => `<div class="card" style="margin-bottom:.6rem;${n.is_read ? 'opacity:.65' : ''}">
      ${esc(n.text)} <span class="muted small">${esc((n.created_at || '').slice(0, 16))}</span>
      ${n.link ? `<a href="${esc(n.link)}">abrir</a>` : ''}</div>`).join('')
    : '<div class="empty">Nenhuma notificação por aqui. 🌌</div>'}`;
  await api('/notifications/read', { method: 'POST' });
}
async function viewAdmin() {
  if (!me) return viewAuth();
  try {
    const d = await api('/admin');
    app.innerHTML = `<h1>🛡️ Painel Administrativo</h1>
      <div class="grid">${Object.entries(d.counts).map(([k, v]) =>
        `<div class="card"><h3 style="text-transform:capitalize">${esc(k.replace('_', ' '))}</h3>
        <p style="font-size:1.8rem;margin:.2rem 0">${v}</p></div>`).join('')}</div>
      <h2 class="section">🚩 Denúncias</h2>
      ${d.reports.length ? `<div class="card"><table><tr><th>Tipo</th><th>Alvo</th><th>Motivo</th><th>Por</th><th>Status</th><th></th></tr>
        ${d.reports.map(r => `<tr><td>${esc(r.target_kind)}</td><td>${r.target_id}</td><td>${esc(r.reason)}</td>
          <td>@${esc(r.reporter)}</td><td>${esc(r.status)}</td>
          <td>${r.status === 'aberta' ? `<button class="btn small" data-resolve="${r.id}">Resolver</button>` : ''}</td></tr>`).join('')}
        </table></div>` : '<div class="empty">Nenhuma denúncia. 🎉</div>'}
      <h2 class="section">👥 Usuários recentes</h2><div class="card"><table>
        <tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Admin</th><th>Cadastro</th></tr>
        ${d.users.map(u => `<tr><td>${esc(u.name)}</td><td>@${esc(u.username)}</td><td>${esc(u.role)}</td>
          <td>${u.is_admin ? 'sim' : 'não'}</td><td>${esc((u.created_at || '').slice(0, 10))}</td></tr>`).join('')}</table></div>`;
    app.querySelectorAll('[data-resolve]').forEach(b => b.onclick = async () => {
      await api('/admin/reports/' + b.dataset.resolve, { method: 'PUT', body: { status: 'resolvida' } }); render(); });
  } catch (e) { app.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function viewSearch(q) {
  const d = await api('/search?q=' + encodeURIComponent(q));
  app.innerHTML = `<h1>🔎 Busca por “${esc(q)}”</h1>
    <h2 class="section">📚 Livros</h2>${d.books.length ? `<div class="grid">${d.books.map(bookCard).join('')}</div>` : '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">👥 Leitores</h2>${d.users.map(u =>
      `<p><a href="#/perfil/${u.id}">${esc(u.name)}</a> <span class="muted">@${esc(u.username)} · ${esc(u.role)}</span></p>`).join('') || '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">👥 Clubes</h2>${d.clubs.map(c => `<p><a href="#/clubes">${esc(c.name)}</a></p>`).join('') || '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">💬 Publicações</h2>${d.posts.length ? d.posts.map(postCard).join('') : '<p class="muted">Nada encontrado.</p>'}`;
  bindPosts();
}
function viewInstitutional() {
  app.innerHTML = `<h1>💙 Sobre o Biblibooks</h1><div class="card">
    <p><strong>Biblibooks — Seu universo literário em um só lugar.</strong></p>
    <p>Plataforma dedicada ao mundo literário, reunindo leitores, autores, influenciadores, blogueiros,
    assessorias e editoras para organizar bibliotecas, registrar leituras, descobrir livros, compartilhar
    experiências e participar de clubes de leitura.</p>
    <h2>Regras de convivência</h2>
    <p>Respeite os outros leitores; nada de spam, golpes ou links maliciosos; use avisos de gatilhos ao
    falar de conteúdo sensível; conteúdos adultos devem respeitar a classificação etária. Denúncias são
    analisadas pela moderação no painel administrativo.</p>
    <h2>Privacidade</h2>
    <p>Suas anotações pessoais do diário são privadas. Você pode baixar um backup completo dos seus dados
    a qualquer momento em Configurações.</p></div>`;
}
function viewAuth() {
  app.innerHTML = `<section class="hero"><div class="orbit"></div><h1>Bem-vindo(a) ao Biblibooks 💙</h1>
    <p>Seu universo literário em um só lugar: biblioteca, diário de leitura, comunidade e clubes.</p></section>
    <div class="row" style="margin-top:1.2rem;align-items:flex-start">
    <div class="card"><h2 style="margin-top:0">Criar conta</h2><form id="registerForm">
      <div class="field"><label>Nome*</label><input name="name" required></div>
      <div class="field"><label>Usuário (@)*</label><input name="username" required minlength="3"></div>
      <div class="field"><label>E-mail*</label><input name="email" type="email" required></div>
      <div class="field"><label>Senha* (mín. 6)</label><input name="password" type="password" required minlength="6"></div>
      <div class="row"><div class="field"><label>Data de nascimento</label><input name="birthdate" type="date"></div>
      <div class="field"><label>Eu sou</label><select name="role"><option value="leitor">Leitor(a)</option>
        <option value="autor">Autor(a)</option><option value="editora">Editora</option>
        <option value="influenciador">Influenciador(a)</option></select></div></div>
      <button class="btn">Criar minha conta 💙</button></form></div>
    <div class="card"><h2 style="margin-top:0">Entrar</h2><form id="loginForm">
      <div class="field"><label>Usuário ou e-mail</label><input name="identifier" required></div>
      <div class="field"><label>Senha</label><input name="password" type="password" required></div>
      <button class="btn">Entrar</button></form></div></div>`;
  const after = user => { me = user; toast('Olá, ' + user.name + '! 💙'); location.hash = '#/inicio'; render(); };
  document.getElementById('registerForm').onsubmit = async e => { e.preventDefault();
    try { after((await api('/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })).user); }
    catch (err) { toast(err.message); } };
  document.getElementById('loginForm').onsubmit = async e => { e.preventDefault();
    try { after((await api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })).user); }
    catch (err) { toast(err.message); } };
}
async function render() {
  nav();
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query || '');
  const seg = path.split('/').filter(Boolean);
  try {
    if (!seg.length || seg[0] === 'inicio') await viewHome();
    else if (seg[0] === 'explorar') await viewExplore(params);
    else if (seg[0] === 'livro') await viewBook(seg[1]);
    else if (seg[0] === 'biblioteca') await viewLibrary();
    else if (seg[0] === 'diario') await viewDiary(params);
    else if (seg[0] === 'comunidade') await viewCommunity();
    else if (seg[0] === 'clubes') await viewClubs();
    else if (seg[0] === 'radar') await viewRadar();
    else if (seg[0] === 'universo') await viewUniverso();
    else if (seg[0] === 'perfil') await viewProfile(seg[1]);
    else if (seg[0] === 'configuracoes') await viewSettings();
    else if (seg[0] === 'escritorio') await viewWorkspace();
    else if (seg[0] === 'notificacoes') await viewNotifications();
    else if (seg[0] === 'admin') await viewAdmin();
    else if (seg[0] === 'busca') await viewSearch(decodeURIComponent(seg.slice(1).join('/') || ''));
    else if (seg[0] === 'institucional') viewInstitutional();
    else if (seg[0] === 'entrar') viewAuth();
    else await viewHome();
  } catch (e) { app.innerHTML = `<div class="empty">😕 ${esc(e.message)}</div>`; }
  nav(); window.scrollTo(0, 0);
}
(async () => { try { me = (await api('/me')).user; } catch { me = null; }
  window.addEventListener('hashchange', render); render(); })();
