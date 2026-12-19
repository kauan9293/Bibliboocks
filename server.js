'use strict';
/* Biblibooks — servidor standalone (Node.js puro + SQLite, sem dependências) */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'biblibooks.db');
const PUBLIC_DIR = path.join(__dirname, 'public');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, bio TEXT DEFAULT '',
  role TEXT DEFAULT 'leitor', birthdate TEXT DEFAULT '', is_admin INTEGER DEFAULT 0,
  prefs TEXT DEFAULT '{}', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS books(
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT NOT NULL, synopsis TEXT DEFAULT '',
  genre TEXT DEFAULT '', pages INTEGER DEFAULT 0, year INTEGER DEFAULT 0, isbn TEXT DEFAULT '',
  cover_url TEXT DEFAULT '', publisher TEXT DEFAULT '', age_rating TEXT DEFAULT 'Livre',
  triggers TEXT DEFAULT '', created_by INTEGER, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS library(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'quero-ler', favorite INTEGER DEFAULT 0, updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(user_id,book_id));
CREATE TABLE IF NOT EXISTS shelves(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, description TEXT DEFAULT '', color TEXT DEFAULT '#38bdf8', is_public INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS shelf_books(shelf_id INTEGER NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, PRIMARY KEY(shelf_id,book_id));
CREATE TABLE IF NOT EXISTS diary(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, started_at TEXT DEFAULT '', finished_at TEXT DEFAULT '',
  progress_pages INTEGER DEFAULT 0, rating REAL DEFAULT 0, review TEXT DEFAULT '', notes TEXT DEFAULT '',
  emotions TEXT DEFAULT '[]', favorite_character TEXT DEFAULT '', favorite_couple TEXT DEFAULT '',
  favorite_moment TEXT DEFAULT '', song TEXT DEFAULT '', format TEXT DEFAULT 'físico',
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT DEFAULT 'post', text TEXT NOT NULL, book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
  repost_of INTEGER REFERENCES posts(id) ON DELETE SET NULL, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS likes(user_id INTEGER NOT NULL, post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,post_id));
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS follows(follower_id INTEGER NOT NULL, followed_id INTEGER NOT NULL,
  PRIMARY KEY(follower_id,followed_id));
CREATE TABLE IF NOT EXISTS clubs(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '',
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, current_book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
  schedule TEXT DEFAULT '', is_official INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS club_members(club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(club_id,user_id));
CREATE TABLE IF NOT EXISTS club_posts(id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, link TEXT DEFAULT '',
  is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS saved_items(user_id INTEGER NOT NULL, kind TEXT NOT NULL, ref_id INTEGER NOT NULL,
  PRIMARY KEY(user_id,kind,ref_id));
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id INTEGER NOT NULL,
  target_kind TEXT NOT NULL, target_id INTEGER NOT NULL, reason TEXT DEFAULT '', status TEXT DEFAULT 'aberta',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS releases(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT DEFAULT '',
  release_date TEXT DEFAULT '', kind TEXT DEFAULT 'lançamento', description TEXT DEFAULT '', link TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS author_workspace(id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL,
  body TEXT DEFAULT '', done INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
`);

/* ---------- seed: catálogo inicial com capas oficiais (Open Library, por ISBN) ---------- */
const cover = isbn => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
const SEED_BOOKS = [
 ['Dom Casmurro','Machado de Assis','Romance','9788572322648',256,1899,'O ciúme de Bentinho por Capitu, narrado por ele mesmo, em um dos maiores clássicos da literatura brasileira.'],
 ['Memórias Póstumas de Brás Cubas','Machado de Assis','Romance','9788572322556',368,1881,'Um defunto autor conta sua vida com ironia afiada. Marco do realismo no Brasil.'],
 ['Grande Sertão: Veredas','João Guimarães Rosa','Romance','9788520924429',608,1956,'Riobaldo narra sua travessia pelo sertão, entre jagunços, amor e o pacto com o diabo.'],
 ['Capitães da Areia','Jorge Amado','Romance','9788535914064',280,1937,'Meninos de rua em Salvador, entre liberdade, violência e sonhos.'],
 ['Vidas Secas','Graciliano Ramos','Romance','9788503009494',176,1938,'Fabiano, Sinhá Vitória, os filhos e a cachorra Baleia enfrentam a seca do sertão.'],
 ['Iracema','José de Alencar','Romance','9788572322624',160,1865,'A lenda do Ceará: o amor entre a índia Iracema e o português Martim.'],
 ['1984','George Orwell','Distopia','9788535914842',416,1949,'O Grande Irmão vigia tudo. Winston Smith ousa pensar por conta própria.'],
 ['Orgulho e Preconceito','Jane Austen','Romance','9788572328824',424,1813,'Elizabeth Bennet e o Sr. Darcy, entre orgulho, preconceito e amor.'],
 ['Harry Potter e a Pedra Filosofal','J.K. Rowling','Fantasia','9788532511010',264,1997,'Um menino descobre que é bruxo e entra para Hogwarts.'],
 ['O Hobbit','J.R.R. Tolkien','Fantasia','9788595084742',336,1937,'Bilbo Bolseiro parte com Gandalf e treze anões para recuperar um tesouro guardado por Smaug.'],
 ['O Senhor dos Anéis: A Sociedade do Anel','J.R.R. Tolkien','Fantasia','9788595084759',576,1954,'Frodo e a Sociedade partem para destruir o Um Anel.'],
 ['Percy Jackson e o Ladrão de Raios','Rick Riordan','Fantasia','9788598078359',400,2005,'Um semideus de 12 anos precisa recuperar o raio de Zeus.'],
 ['Jogos Vorazes','Suzanne Collins','Distopia','9788579800248',400,2008,'Katniss Everdeen se voluntaria para lutar até a morte em uma arena televisionada.'],
 ['A Culpa é das Estrelas','John Green','Romance','9788580572264',288,2012,'Hazel e Augustus, dois adolescentes com câncer, se apaixonam.'],
 ['O Pequeno Príncipe','Antoine de Saint-Exupéry','Fábula','9788522005231',96,1943,'Um piloto encontra, no deserto, um príncipe vindo de outro planeta.'],
 ['O Alquimista','Paulo Coelho','Ficção','9788576653721',208,1988,'Santiago viaja em busca de um tesouro e da sua Lenda Pessoal.'],
 ['Cem Anos de Solidão','Gabriel García Márquez','Realismo mágico','9788501010836',448,1967,'A saga dos Buendía em Macondo, obra-prima do realismo mágico.'],
 ['Crime e Castigo','Fiódor Dostoiévski','Romance','9788573265368',592,1866,'Raskólnikov comete um crime e é consumido pela culpa.'],
 ['Drácula','Bram Stoker','Terror','9788594541475',480,1897,'O conde vampiro deixa a Transilvânia rumo a Londres.'],
 ['Alice no País das Maravilhas','Lewis Carroll','Fantasia','9788525056101',160,1865,'Alice segue o Coelho Branco e cai em um mundo absurdo e encantador.'],
 ['Um Estudo em Vermelho','Arthur Conan Doyle','Mistério','9788572328381',176,1887,'A estreia de Sherlock Holmes e do Dr. Watson.'],
 ['O Código Da Vinci','Dan Brown','Suspense','9788575421133',480,2003,'Robert Langdon decifra símbolos em uma corrida por Paris e Londres.'],
 ['A Menina que Roubava Livros','Markus Zusak','Drama','9788580573469',480,2005,'Liesel rouba livros na Alemanha nazista; quem narra é a Morte.'],
 ['Extraordinário','R.J. Palacio','Drama','9788580573018',320,2012,'Auggie, um menino com deformidade facial, entra na escola pela primeira vez.'],
 ['É Assim que Acaba','Colleen Hoover','Romance','9788501112516',368,2016,'Lily Bloom entre um novo amor e o passado que volta.'],
 ['Torto Arado','Itamar Vieira Junior','Romance','9786580309313',264,2019,'Bibiana e Belonísia, irmãs no sertão baiano, marcadas por um acidente de infância.'],
 ['A Biblioteca da Meia-Noite','Matt Haig','Ficção','9786558380543',308,2020,'Entre a vida e a morte, Nora Seed pode viver todas as vidas que não viveu.'],
 ['O Morro dos Ventos Uivantes','Emily Brontë','Romance','9788572328411',376,1847,'O amor obsessivo de Heathcliff e Catherine nas charnecas de Yorkshire.'],
];
function seed() {
  const n = db.prepare('SELECT COUNT(*) c FROM books').get().c;
  if (!n) {
    const ins = db.prepare('INSERT INTO books(title,author,genre,isbn,pages,year,synopsis,cover_url) VALUES(?,?,?,?,?,?,?,?)');
    for (const [t,a,g,isbn,p,y,s] of SEED_BOOKS) ins.run(t,a,g,isbn,p,y,s,cover(isbn));
  }
  if (!db.prepare('SELECT COUNT(*) c FROM releases').get().c) {
    const ins = db.prepare('INSERT INTO releases(title,author,kind,description,link) VALUES(?,?,?,?,?)');
    ins.run('Domínio público brasileiro','Vários autores','e-book gratuito','Clássicos brasileiros em domínio público para ler de graça.','https://www.dominiopublico.gov.br');
    ins.run('Project Gutenberg','Vários autores','e-book gratuito','Mais de 70 mil e-books gratuitos de obras em domínio público.','https://www.gutenberg.org');
    ins.run('Biblioteca Brasiliana USP','USP','e-book gratuito','Acervo digital gratuito de obras brasileiras raras e clássicas.','https://www.bbm.usp.br');
  }
}
seed();

/* ---------- utilidades ---------- */
const esc = s => String(s ?? '').slice(0, 5000);
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function currentUser(req) {
  const token = parseCookies(req).bb_session;
  if (!token) return null;
  return db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?`).get(token) || null;
}
function publicUser(u) {
  if (!u) return null;
  const { pass_hash, ...rest } = u; return rest;
}
function notify(userId, text, link = '') {
  if (userId) db.prepare('INSERT INTO notifications(user_id,text,link) VALUES(?,?,?)').run(userId, text, link);
}
function send(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 1_000_000) { reject(new Error('corpo muito grande')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}
const STATUSES = ['quero-ler','lendo','lidos','quero-reler','em-pausa','abandonados'];
function bookWithStats(b, userId) {
  if (!b) return null;
  const agg = db.prepare('SELECT AVG(rating) avg, COUNT(*) c FROM diary WHERE book_id=? AND rating>0').get(b.id);
  const mine = userId ? db.prepare('SELECT status,favorite FROM library WHERE user_id=? AND book_id=?').get(userId, b.id) : null;
  return { ...b, avg_rating: agg.avg ? Math.round(agg.avg * 10) / 10 : 0, ratings_count: agg.c,
           my_status: mine?.status || null, my_favorite: mine?.favorite || 0 };
}
function postView(p, userId) {
  const likes = db.prepare('SELECT COUNT(*) c FROM likes WHERE post_id=?').get(p.id).c;
  const comments = db.prepare('SELECT COUNT(*) c FROM comments WHERE post_id=?').get(p.id).c;
  const liked = userId ? !!db.prepare('SELECT 1 FROM likes WHERE user_id=? AND post_id=?').get(userId, p.id) : false;
  const book = p.book_id ? db.prepare('SELECT id,title,author,cover_url FROM books WHERE id=?').get(p.book_id) : null;
  return { ...p, likes, comments_count: comments, liked, book };
}
function achievements(userId) {
  const q = sql => db.prepare(sql).get(userId).c;
  const read = q("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'");
  const reading = q("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lendo'");
  const reviews = q("SELECT COUNT(*) c FROM diary WHERE user_id=? AND review<>''");
  const posts = q('SELECT COUNT(*) c FROM posts WHERE user_id=?');
  const clubs = q('SELECT COUNT(*) c FROM club_members WHERE user_id=?');
  const shelves = q('SELECT COUNT(*) c FROM shelves WHERE user_id=?');
  const defs = [
    ['Primeira página', 'Adicionou o primeiro livro à biblioteca', read + reading >= 1],
    ['Leitor em órbita', 'Terminou 5 livros', read >= 5],
    ['Constelação completa', 'Terminou 10 livros', read >= 10],
    ['Crítico literário', 'Escreveu 3 resenhas', reviews >= 3],
    ['Voz da comunidade', 'Fez 5 publicações', posts >= 5],
    ['Clube do livro', 'Entrou em um clube de leitura', clubs >= 1],
    ['Curador de estantes', 'Criou uma estante personalizada', shelves >= 1],
  ];
  return defs.map(([name, desc, earned]) => ({ name, desc, earned: !!earned }));
}

/* ---------- API ---------- */
async function api(req, res, url) {
  const user = currentUser(req);
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const route = parts.slice(1).join('/');
  const method = req.method;
  const needAuth = () => { if (!user) { send(res, 401, { error: 'Faça login para continuar.' }); return true; } return false; };
  let body = {};
  if (method !== 'GET') { try { body = await readBody(req); } catch (e) { return send(res, 400, { error: e.message }); } }

  /* autenticação */
  if (route === 'auth/register' && method === 'POST') {
    const name = esc(body.name).trim(), username = esc(body.username).trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
    const email = esc(body.email).trim().toLowerCase(), password = String(body.password || '');
    if (!name || username.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 6)
      return send(res, 400, { error: 'Preencha nome, usuário (mín. 3), e-mail válido e senha (mín. 6).' });
    if (db.prepare('SELECT 1 FROM users WHERE username=? OR email=?').get(username, email))
      return send(res, 409, { error: 'Usuário ou e-mail já cadastrado.' });
    const isFirst = !db.prepare('SELECT COUNT(*) c FROM users').get().c;
    const role = ['leitor','autor','editora','influenciador'].includes(body.role) ? body.role : 'leitor';
    const info = db.prepare('INSERT INTO users(name,username,email,pass_hash,role,birthdate,is_admin) VALUES(?,?,?,?,?,?,?)')
      .run(name, username, email, hashPassword(password), role, esc(body.birthdate), isFirst ? 1 : 0);
    return startSession(res, Number(info.lastInsertRowid));
  }
  if (route === 'auth/login' && method === 'POST') {
    const id = esc(body.identifier).trim().toLowerCase();
    const u = db.prepare('SELECT * FROM users WHERE username=? OR email=?').get(id, id);
    if (!u || !verifyPassword(String(body.password || ''), u.pass_hash))
      return send(res, 401, { error: 'Usuário/e-mail ou senha incorretos.' });
    return startSession(res, u.id);
  }
  if (route === 'auth/logout' && method === 'POST') {
    const token = parseCookies(req).bb_session;
    if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'bb_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax' });
  }
  if (route === 'me' && method === 'GET') return send(res, 200, { user: publicUser(user) });
  if (route === 'me' && method === 'PUT') {
    if (needAuth()) return;
    db.prepare('UPDATE users SET name=?, bio=?, role=? WHERE id=?')
      .run(esc(body.name).trim() || user.name, esc(body.bio), ['leitor','autor','editora','influenciador'].includes(body.role) ? body.role : user.role, user.id);
    return send(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(user.id)) });
  }
  function ensureOfficialClub(ownerId) {
    if (!db.prepare('SELECT 1 FROM clubs WHERE is_official=1').get()) {
      const info = db.prepare(`INSERT INTO clubs(name,description,owner_id,schedule,is_official) VALUES(?,?,?,?,1)`)
        .run('Clube dos Encalhados','Clube oficial do Biblibooks: vamos desencalhar aqueles livros parados na estante, um por mês.',ownerId,'Um livro encalhado por mês, com conversa no clube.');
      db.prepare('INSERT OR IGNORE INTO club_members VALUES(?,?)').run(Number(info.lastInsertRowid), ownerId);
    }
  }
  function startSession(res2, userId) { ensureOfficialClub(userId);
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions(token,user_id) VALUES(?,?)').run(token, userId);
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
    send(res2, 200, { user: publicUser(u) },
      { 'Set-Cookie': `bb_session=${token}; HttpOnly; Path=/; Max-Age=${60*60*24*30}; SameSite=Lax` });
  }

  /* livros */
  if (route === 'books' && method === 'GET') {
    const q = `%${esc(url.searchParams.get('q') || '').trim()}%`;
    const genre = url.searchParams.get('genre') || '';
    let rows = db.prepare(`SELECT * FROM books WHERE (title LIKE ? OR author LIKE ?) ${genre ? 'AND genre=?' : ''}
      ORDER BY title LIMIT 200`).all(...(genre ? [q, q, genre] : [q, q]));
    return send(res, 200, { books: rows.map(b => bookWithStats(b, user?.id)) });
  }
  if (route === 'books' && method === 'POST') {
    if (needAuth()) return;
    const title = esc(body.title).trim(), author = esc(body.author).trim();
    if (!title || !author) return send(res, 400, { error: 'Título e autor são obrigatórios.' });
    const isbn = esc(body.isbn).replace(/[^0-9Xx]/g, '');
    const coverUrl = esc(body.cover_url).trim() || (isbn ? cover(isbn) : '');
    const info = db.prepare(`INSERT INTO books(title,author,synopsis,genre,pages,year,isbn,cover_url,publisher,age_rating,triggers,created_by)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(title, author, esc(body.synopsis), esc(body.genre), +body.pages || 0,
      +body.year || 0, isbn, coverUrl, esc(body.publisher), esc(body.age_rating) || 'Livre', esc(body.triggers), user.id);
    return send(res, 201, { book: bookWithStats(db.prepare('SELECT * FROM books WHERE id=?').get(Number(info.lastInsertRowid)), user.id) });
  }
  const bookMatch = route.match(/^books\/(\d+)$/);
  if (bookMatch && method === 'GET') {
    const b = db.prepare('SELECT * FROM books WHERE id=?').get(+bookMatch[1]);
    if (!b) return send(res, 404, { error: 'Livro não encontrado.' });
    const reviews = db.prepare(`SELECT d.rating,d.review,d.created_at,u.name,u.username FROM diary d
      JOIN users u ON u.id=d.user_id WHERE d.book_id=? AND d.review<>'' ORDER BY d.id DESC LIMIT 50`).all(b.id);
    const similar = db.prepare('SELECT * FROM books WHERE genre=? AND id<>? LIMIT 6').all(b.genre, b.id)
      .map(x => bookWithStats(x, user?.id));
    return send(res, 200, { book: bookWithStats(b, user?.id), reviews, similar });
  }
  if (bookMatch && method === 'PUT') { // trocar capa (quem cadastrou ou admin)
    if (needAuth()) return;
    const b = db.prepare('SELECT * FROM books WHERE id=?').get(+bookMatch[1]);
    if (!b || (b.created_by !== user.id && !user.is_admin)) return send(res, 403, { error: 'Sem permissão.' });
    db.prepare('UPDATE books SET cover_url=? WHERE id=?').run(esc(body.cover_url).trim(), b.id);
    return send(res, 200, { book: bookWithStats(db.prepare('SELECT * FROM books WHERE id=?').get(b.id), user.id) });
  }

  /* biblioteca e estantes */
  if (route === 'library' && method === 'GET') {
    if (needAuth()) return;
    const rows = db.prepare(`SELECT b.*, l.status, l.favorite FROM library l JOIN books b ON b.id=l.book_id
      WHERE l.user_id=? ORDER BY l.updated_at DESC`).all(user.id);
    const shelves = db.prepare('SELECT * FROM shelves WHERE user_id=? ORDER BY id').all(user.id).map(s => ({
      ...s, books: db.prepare(`SELECT b.* FROM shelf_books sb JOIN books b ON b.id=sb.book_id WHERE sb.shelf_id=?`).all(s.id)
        .map(b => bookWithStats(b, user.id)) }));
    return send(res, 200, { library: rows.map(b => ({ ...bookWithStats(b, user.id), status: b.status, favorite: b.favorite })), shelves });
  }
  if (route === 'library' && method === 'POST') {
    if (needAuth()) return;
    const bookId = +body.book_id, status = STATUSES.includes(body.status) ? body.status : 'quero-ler';
    if (!db.prepare('SELECT 1 FROM books WHERE id=?').get(bookId)) return send(res, 404, { error: 'Livro não encontrado.' });
    db.prepare(`INSERT INTO library(user_id,book_id,status,favorite) VALUES(?,?,?,?)
      ON CONFLICT(user_id,book_id) DO UPDATE SET status=excluded.status, favorite=excluded.favorite, updated_at=datetime('now')`)
      .run(user.id, bookId, status, body.favorite ? 1 : 0);
    return send(res, 200, { ok: true });
  }
  const libMatch = route.match(/^library\/(\d+)$/);
  if (libMatch && method === 'DELETE') {
    if (needAuth()) return;
    db.prepare('DELETE FROM library WHERE user_id=? AND book_id=?').run(user.id, +libMatch[1]);
    return send(res, 200, { ok: true });
  }
  if (route === 'shelves' && method === 'POST') {
    if (needAuth()) return;
    const name = esc(body.name).trim(); if (!name) return send(res, 400, { error: 'Dê um nome à estante.' });
    const info = db.prepare('INSERT INTO shelves(user_id,name,description,color,is_public) VALUES(?,?,?,?,?)')
      .run(user.id, name, esc(body.description), esc(body.color) || '#38bdf8', body.is_public === false ? 0 : 1);
    return send(res, 201, { id: Number(info.lastInsertRowid) });
  }
  const shelfBook = route.match(/^shelves\/(\d+)\/books$/);
  if (shelfBook && (method === 'POST' || method === 'DELETE')) {
    if (needAuth()) return;
    const shelf = db.prepare('SELECT * FROM shelves WHERE id=? AND user_id=?').get(+shelfBook[1], user.id);
    if (!shelf) return send(res, 404, { error: 'Estante não encontrada.' });
    if (method === 'POST') db.prepare('INSERT OR IGNORE INTO shelf_books VALUES(?,?)').run(shelf.id, +body.book_id);
    else db.prepare('DELETE FROM shelf_books WHERE shelf_id=? AND book_id=?').run(shelf.id, +body.book_id);
    return send(res, 200, { ok: true });
  }
  const shelfMatch = route.match(/^shelves\/(\d+)$/);
  if (shelfMatch && method === 'DELETE') {
    if (needAuth()) return;
    db.prepare('DELETE FROM shelves WHERE id=? AND user_id=?').run(+shelfMatch[1], user.id);
    return send(res, 200, { ok: true });
  }
  if (route === 'sorteador' && method === 'GET') {
    if (needAuth()) return;
    const count = [1,3,5].includes(+url.searchParams.get('count')) ? +url.searchParams.get('count') : 1;
    const excludeRead = url.searchParams.get('exclude_read') === '1';
    const shelfId = +url.searchParams.get('shelf') || 0;
    let rows;
    if (shelfId) rows = db.prepare(`SELECT b.* FROM shelf_books sb JOIN books b ON b.id=sb.book_id
      JOIN shelves s ON s.id=sb.shelf_id WHERE sb.shelf_id=? AND s.user_id=?`).all(shelfId, user.id);
    else rows = db.prepare(`SELECT b.* FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=?
      ${excludeRead ? "AND l.status<>'lidos'" : ''}`).all(user.id);
    rows.sort(() => Math.random() - 0.5);
    return send(res, 200, { books: rows.slice(0, count).map(b => bookWithStats(b, user.id)) });
  }

  /* diário de leitura + mapa emocional */
  if (route === 'diary' && method === 'GET') {
    if (needAuth()) return;
    const rows = db.prepare(`SELECT d.*, b.title, b.author, b.cover_url, b.pages AS book_pages FROM diary d
      JOIN books b ON b.id=d.book_id WHERE d.user_id=? ORDER BY d.updated_at DESC`).all(user.id);
    return send(res, 200, { entries: rows.map(r => ({ ...r, emotions: JSON.parse(r.emotions || '[]') })) });
  }
  if (route === 'diary' && method === 'POST') {
    if (needAuth()) return;
    const bookId = +body.book_id;
    if (!db.prepare('SELECT 1 FROM books WHERE id=?').get(bookId)) return send(res, 404, { error: 'Livro não encontrado.' });
    const rating = Math.min(5, Math.max(0, Math.round((+body.rating || 0) * 2) / 2));
    const emotions = Array.isArray(body.emotions) ? body.emotions.slice(0, 20).map(e => esc(e).slice(0, 40)) : [];
    const info = db.prepare(`INSERT INTO diary(user_id,book_id,started_at,finished_at,progress_pages,rating,review,notes,
      emotions,favorite_character,favorite_couple,favorite_moment,song,format) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(user.id, bookId, esc(body.started_at), esc(body.finished_at), +body.progress_pages || 0, rating,
        esc(body.review), esc(body.notes), JSON.stringify(emotions), esc(body.favorite_character),
        esc(body.favorite_couple), esc(body.favorite_moment), esc(body.song), esc(body.format) || 'físico');
    if (body.finished_at) db.prepare(`INSERT INTO library(user_id,book_id,status) VALUES(?,?,'lidos')
      ON CONFLICT(user_id,book_id) DO UPDATE SET status='lidos'`).run(user.id, bookId);
    else if (+body.progress_pages > 0) db.prepare(`INSERT INTO library(user_id,book_id,status) VALUES(?,?,'lendo')
      ON CONFLICT(user_id,book_id) DO UPDATE SET status='lendo'`).run(user.id, bookId);
    return send(res, 201, { id: Number(info.lastInsertRowid) });
  }
  const diaryMatch = route.match(/^diary\/(\d+)$/);
  if (diaryMatch && method === 'DELETE') {
    if (needAuth()) return;
    db.prepare('DELETE FROM diary WHERE id=? AND user_id=?').run(+diaryMatch[1], user.id);
    return send(res, 200, { ok: true });
  }

  /* comunidade: publicações, curtidas, comentários, seguir */
  if (route === 'posts' && method === 'GET') {
    const rows = db.prepare(`SELECT p.*, u.name, u.username FROM posts p JOIN users u ON u.id=p.user_id
      ORDER BY p.id DESC LIMIT 100`).all();
    return send(res, 200, { posts: rows.map(p => postView(p, user?.id)) });
  }
  if (route === 'posts' && method === 'POST') {
    if (needAuth()) return;
    const text = esc(body.text).trim(); if (!text) return send(res, 400, { error: 'Escreva algo para publicar.' });
    const kind = ['post','resenha','quote','ilustracao'].includes(body.kind) ? body.kind : 'post';
    const info = db.prepare('INSERT INTO posts(user_id,kind,text,book_id,repost_of) VALUES(?,?,?,?,?)')
      .run(user.id, kind, text, +body.book_id || null, +body.repost_of || null);
    return send(res, 201, { id: Number(info.lastInsertRowid) });
  }
  const likeMatch = route.match(/^posts\/(\d+)\/like$/);
  if (likeMatch && method === 'POST') {
    if (needAuth()) return;
    const post = db.prepare('SELECT * FROM posts WHERE id=?').get(+likeMatch[1]);
    if (!post) return send(res, 404, { error: 'Publicação não encontrada.' });
    const has = db.prepare('SELECT 1 FROM likes WHERE user_id=? AND post_id=?').get(user.id, post.id);
    if (has) db.prepare('DELETE FROM likes WHERE user_id=? AND post_id=?').run(user.id, post.id);
    else { db.prepare('INSERT INTO likes VALUES(?,?)').run(user.id, post.id);
      if (post.user_id !== user.id) notify(post.user_id, `${user.name} curtiu sua publicação.`, '#/comunidade'); }
    return send(res, 200, { liked: !has });
  }
  const commentMatch = route.match(/^posts\/(\d+)\/comments$/);
  if (commentMatch && method === 'GET') {
    const rows = db.prepare(`SELECT c.*, u.name, u.username FROM comments c JOIN users u ON u.id=c.user_id
      WHERE c.post_id=? ORDER BY c.id`).all(+commentMatch[1]);
    return send(res, 200, { comments: rows });
  }
  if (commentMatch && method === 'POST') {
    if (needAuth()) return;
    const post = db.prepare('SELECT * FROM posts WHERE id=?').get(+commentMatch[1]);
    const text = esc(body.text).trim();
    if (!post || !text) return send(res, 400, { error: 'Comentário inválido.' });
    db.prepare('INSERT INTO comments(post_id,user_id,text) VALUES(?,?,?)').run(post.id, user.id, text);
    if (post.user_id !== user.id) notify(post.user_id, `${user.name} comentou na sua publicação.`, '#/comunidade');
    return send(res, 201, { ok: true });
  }
  const postMatch = route.match(/^posts\/(\d+)$/);
  if (postMatch && method === 'DELETE') {
    if (needAuth()) return;
    db.prepare('DELETE FROM posts WHERE id=? AND (user_id=? OR ? =1)').run(+postMatch[1], user.id, user.is_admin ? 1 : 0);
    return send(res, 200, { ok: true });
  }
  if (route === 'users' && method === 'GET') {
    const q = `%${esc(url.searchParams.get('q') || '')}%`;
    const rows = db.prepare(`SELECT id,name,username,bio,role FROM users WHERE name LIKE ? OR username LIKE ? LIMIT 50`).all(q, q);
    return send(res, 200, { users: rows.map(u => ({ ...u,
      following: user ? !!db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(user.id, u.id) : false })) });
  }
  const followMatch = route.match(/^users\/(\d+)\/follow$/);
  if (followMatch && method === 'POST') {
    if (needAuth()) return;
    const target = +followMatch[1];
    if (target === user.id) return send(res, 400, { error: 'Você não pode seguir a si mesmo.' });
    const has = db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(user.id, target);
    if (has) db.prepare('DELETE FROM follows WHERE follower_id=? AND followed_id=?').run(user.id, target);
    else { db.prepare('INSERT INTO follows VALUES(?,?)').run(user.id, target);
      notify(target, `${user.name} começou a seguir você.`, '#/comunidade'); }
    return send(res, 200, { following: !has });
  }
  const profileMatch = route.match(/^users\/(\d+)$/);
  if (profileMatch && method === 'GET') {
    const u = db.prepare('SELECT id,name,username,bio,role,created_at FROM users WHERE id=?').get(+profileMatch[1]);
    if (!u) return send(res, 404, { error: 'Usuário não encontrado.' });
    const stats = {
      read: db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'").get(u.id).c,
      reading: db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lendo'").get(u.id).c,
      followers: db.prepare('SELECT COUNT(*) c FROM follows WHERE followed_id=?').get(u.id).c,
      following: db.prepare('SELECT COUNT(*) c FROM follows WHERE follower_id=?').get(u.id).c,
    };
    const posts = db.prepare(`SELECT p.*, u.name, u.username FROM posts p JOIN users u ON u.id=p.user_id
      WHERE p.user_id=? ORDER BY p.id DESC LIMIT 50`).all(u.id).map(p => postView(p, user?.id));
    return send(res, 200, { profile: u, stats, posts, achievements: achievements(u.id) });
  }

  /* clubes de leitura */
  if (route === 'clubs' && method === 'GET') {
    const rows = db.prepare(`SELECT c.*, u.name AS owner_name, b.title AS book_title, b.cover_url AS book_cover,
      (SELECT COUNT(*) FROM club_members m WHERE m.club_id=c.id) AS members FROM clubs c
      JOIN users u ON u.id=c.owner_id LEFT JOIN books b ON b.id=c.current_book_id ORDER BY c.is_official DESC, c.id DESC`).all();
    return send(res, 200, { clubs: rows.map(c => ({ ...c,
      joined: user ? !!db.prepare('SELECT 1 FROM club_members WHERE club_id=? AND user_id=?').get(c.id, user.id) : false })) });
  }
  if (route === 'clubs' && method === 'POST') {
    if (needAuth()) return;
    const name = esc(body.name).trim(); if (!name) return send(res, 400, { error: 'Dê um nome ao clube.' });
    const info = db.prepare('INSERT INTO clubs(name,description,owner_id,current_book_id,schedule) VALUES(?,?,?,?,?)')
      .run(name, esc(body.description), user.id, +body.current_book_id || null, esc(body.schedule));
    db.prepare('INSERT INTO club_members VALUES(?,?)').run(Number(info.lastInsertRowid), user.id);
    return send(res, 201, { id: Number(info.lastInsertRowid) });
  }
  const clubJoin = route.match(/^clubs\/(\d+)\/join$/);
  if (clubJoin && method === 'POST') {
    if (needAuth()) return;
    const club = db.prepare('SELECT * FROM clubs WHERE id=?').get(+clubJoin[1]);
    if (!club) return send(res, 404, { error: 'Clube não encontrado.' });
    const has = db.prepare('SELECT 1 FROM club_members WHERE club_id=? AND user_id=?').get(club.id, user.id);
    if (has) db.prepare('DELETE FROM club_members WHERE club_id=? AND user_id=?').run(club.id, user.id);
    else db.prepare('INSERT INTO club_members VALUES(?,?)').run(club.id, user.id);
    return send(res, 200, { joined: !has });
  }
  const clubPosts = route.match(/^clubs\/(\d+)\/posts$/);
  if (clubPosts && method === 'GET') {
    const rows = db.prepare(`SELECT cp.*, u.name, u.username FROM club_posts cp JOIN users u ON u.id=cp.user_id
      WHERE cp.club_id=? ORDER BY cp.id DESC LIMIT 100`).all(+clubPosts[1]);
    return send(res, 200, { posts: rows });
  }
  if (clubPosts && method === 'POST') {
    if (needAuth()) return;
    if (!db.prepare('SELECT 1 FROM club_members WHERE club_id=? AND user_id=?').get(+clubPosts[1], user.id))
      return send(res, 403, { error: 'Entre no clube para participar da conversa.' });
    const text = esc(body.text).trim(); if (!text) return send(res, 400, { error: 'Escreva uma mensagem.' });
    db.prepare('INSERT INTO club_posts(club_id,user_id,text) VALUES(?,?,?)').run(+clubPosts[1], user.id, text);
    return send(res, 201, { ok: true });
  }

  /* radar, busca geral, notificações, salvos, denúncias */
  if (route === 'radar' && method === 'GET') {
    return send(res, 200, { releases: db.prepare('SELECT * FROM releases ORDER BY id DESC').all() });
  }
  if (route === 'radar' && method === 'POST') {
    if (needAuth()) return;
    if (!['autor','editora','influenciador'].includes(user.role) && !user.is_admin)
      return send(res, 403, { error: 'Apenas autores, editoras e influenciadores divulgam no Radar.' });
    const title = esc(body.title).trim(); if (!title) return send(res, 400, { error: 'Informe o título.' });
    db.prepare('INSERT INTO releases(title,author,release_date,kind,description,link) VALUES(?,?,?,?,?,?)')
      .run(title, esc(body.author), esc(body.release_date), esc(body.kind) || 'lançamento', esc(body.description), esc(body.link));
    return send(res, 201, { ok: true });
  }
  if (route === 'search' && method === 'GET') {
    const q = `%${esc(url.searchParams.get('q') || '').trim()}%`;
    return send(res, 200, {
      books: db.prepare('SELECT * FROM books WHERE title LIKE ? OR author LIKE ? LIMIT 20').all(q, q).map(b => bookWithStats(b, user?.id)),
      users: db.prepare('SELECT id,name,username,bio,role FROM users WHERE name LIKE ? OR username LIKE ? LIMIT 20').all(q, q),
      clubs: db.prepare('SELECT * FROM clubs WHERE name LIKE ? OR description LIKE ? LIMIT 20').all(q, q),
      posts: db.prepare(`SELECT p.*, u.name, u.username FROM posts p JOIN users u ON u.id=p.user_id
        WHERE p.text LIKE ? ORDER BY p.id DESC LIMIT 20`).all(q).map(p => postView(p, user?.id)),
    });
  }
  if (route === 'notifications' && method === 'GET') {
    if (needAuth()) return;
    const rows = db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(user.id);
    return send(res, 200, { notifications: rows, unread: rows.filter(n => !n.is_read).length });
  }
  if (route === 'notifications/read' && method === 'POST') {
    if (needAuth()) return;
    db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(user.id);
    return send(res, 200, { ok: true });
  }
  if (route === 'saved' && method === 'POST') {
    if (needAuth()) return;
    const kind = esc(body.kind), ref = +body.ref_id;
    const has = db.prepare('SELECT 1 FROM saved_items WHERE user_id=? AND kind=? AND ref_id=?').get(user.id, kind, ref);
    if (has) db.prepare('DELETE FROM saved_items WHERE user_id=? AND kind=? AND ref_id=?').run(user.id, kind, ref);
    else db.prepare('INSERT INTO saved_items VALUES(?,?,?)').run(user.id, kind, ref);
    return send(res, 200, { saved: !has });
  }
  if (route === 'reports' && method === 'POST') {
    if (needAuth()) return;
    db.prepare('INSERT INTO reports(reporter_id,target_kind,target_id,reason) VALUES(?,?,?,?)')
      .run(user.id, esc(body.target_kind), +body.target_id, esc(body.reason));
    return send(res, 201, { ok: true });
  }

  /* universo: conquistas, estatísticas, retrospectiva */
  if (route === 'universo' && method === 'GET') {
    if (needAuth()) return;
    const diary = db.prepare('SELECT * FROM diary WHERE user_id=?').all(user.id);
    const emotionCount = {};
    for (const d of diary) for (const e of JSON.parse(d.emotions || '[]')) emotionCount[e] = (emotionCount[e] || 0) + 1;
    const pages = diary.reduce((s, d) => s + (d.progress_pages || 0), 0);
    const finished = diary.filter(d => d.finished_at);
    return send(res, 200, {
      achievements: achievements(user.id),
      stats: { pages_read: pages, books_finished: finished.length,
        avg_rating: diary.filter(d => d.rating > 0).length
          ? Math.round(diary.filter(d => d.rating > 0).reduce((s, d) => s + d.rating, 0) / diary.filter(d => d.rating > 0).length * 10) / 10 : 0 },
      emotions: Object.entries(emotionCount).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    });
  }

  /* escritório do autor/editora */
  if (route === 'workspace' && method === 'GET') {
    if (needAuth()) return;
    return send(res, 200, { items: db.prepare('SELECT * FROM author_workspace WHERE user_id=? ORDER BY id DESC').all(user.id) });
  }
  if (route === 'workspace' && method === 'POST') {
    if (needAuth()) return;
    const kind = ['ideia','projeto','tarefa','cronograma'].includes(body.kind) ? body.kind : 'ideia';
    const title = esc(body.title).trim(); if (!title) return send(res, 400, { error: 'Informe um título.' });
    db.prepare('INSERT INTO author_workspace(user_id,kind,title,body) VALUES(?,?,?,?)').run(user.id, kind, title, esc(body.body));
    return send(res, 201, { ok: true });
  }
  const wsMatch = route.match(/^workspace\/(\d+)$/);
  if (wsMatch && method === 'PUT') {
    if (needAuth()) return;
    db.prepare('UPDATE author_workspace SET done=? WHERE id=? AND user_id=?').run(body.done ? 1 : 0, +wsMatch[1], user.id);
    return send(res, 200, { ok: true });
  }
  if (wsMatch && method === 'DELETE') {
    if (needAuth()) return;
    db.prepare('DELETE FROM author_workspace WHERE id=? AND user_id=?').run(+wsMatch[1], user.id);
    return send(res, 200, { ok: true });
  }

  /* backup/exportação da biblioteca */
  if (route === 'backup' && method === 'GET') {
    if (needAuth()) return;
    return send(res, 200, {
      exported_at: new Date().toISOString(), user: publicUser(user),
      library: db.prepare(`SELECT b.title,b.author,b.isbn,l.status,l.favorite FROM library l
        JOIN books b ON b.id=l.book_id WHERE l.user_id=?`).all(user.id),
      diary: db.prepare(`SELECT b.title,d.* FROM diary d JOIN books b ON b.id=d.book_id WHERE d.user_id=?`).all(user.id),
      shelves: db.prepare('SELECT * FROM shelves WHERE user_id=?').all(user.id),
    });
  }

  /* painel administrativo */
  if (route === 'admin' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const c = t => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
    return send(res, 200, {
      counts: { users: c('users'), books: c('books'), posts: c('posts'), clubs: c('clubs'), reports_open:
        db.prepare("SELECT COUNT(*) c FROM reports WHERE status='aberta'").get().c },
      reports: db.prepare(`SELECT r.*, u.username AS reporter FROM reports r JOIN users u ON u.id=r.reporter_id
        ORDER BY r.id DESC LIMIT 50`).all(),
      users: db.prepare('SELECT id,name,username,email,role,is_admin,created_at FROM users ORDER BY id DESC LIMIT 100').all(),
    });
  }
  const reportMatch = route.match(/^admin\/reports\/(\d+)$/);
  if (reportMatch && method === 'PUT') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    db.prepare('UPDATE reports SET status=? WHERE id=?').run(esc(body.status) || 'resolvida', +reportMatch[1]);
    return send(res, 200, { ok: true });
  }

  /* início: destaque, continuar lendo, recomendações, atividades */
  if (route === 'home' && method === 'GET') {
    const featured = db.prepare('SELECT * FROM books ORDER BY RANDOM() LIMIT 1').get();
    const trending = db.prepare(`SELECT b.*, COUNT(l.book_id) AS n FROM books b LEFT JOIN library l ON l.book_id=b.id
      GROUP BY b.id ORDER BY n DESC, b.id LIMIT 10`).all().map(b => bookWithStats(b, user?.id));
    const continuing = user ? db.prepare(`SELECT b.*, l.status FROM library l JOIN books b ON b.id=l.book_id
      WHERE l.user_id=? AND l.status='lendo' LIMIT 10`).all(user.id).map(b => bookWithStats(b, user.id)) : [];
    const activity = db.prepare(`SELECT p.*, u.name, u.username FROM posts p JOIN users u ON u.id=p.user_id
      ORDER BY p.id DESC LIMIT 10`).all().map(p => postView(p, user?.id));
    const unread = user ? db.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0').get(user.id).c : 0;
    return send(res, 200, { featured: bookWithStats(featured, user?.id), trending, continuing, activity, unread });
  }

  return send(res, 404, { error: 'Rota não encontrada.' });
}

/* ---------- servidor estático + API ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const full = path.normalize(path.join(PUBLIC_DIR, file));
    if (!full.startsWith(PUBLIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      // SPA: qualquer rota desconhecida devolve o index
      const index = path.join(PUBLIC_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME['.html'] }); return res.end(fs.readFileSync(index));
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600' });
    res.end(fs.readFileSync(full));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: 'Erro interno do servidor.' });
  }
});
server.listen(PORT, () => console.log(`💙 Biblibooks rodando em http://localhost:${PORT}`));
