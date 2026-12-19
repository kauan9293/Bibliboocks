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


/* ---------- módulos completos (igualando a versão do Muse) ---------- */
db.exec(`
CREATE TABLE IF NOT EXISTS blocks(blocker_id INTEGER NOT NULL, blocked_id INTEGER NOT NULL, PRIMARY KEY(blocker_id,blocked_id));
CREATE TABLE IF NOT EXISTS conversations(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT DEFAULT 'privada', name TEXT DEFAULT '', created_by INTEGER, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS conv_members(conv_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, PRIMARY KEY(conv_id,user_id));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, text TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS rooms(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '', book_id INTEGER, owner_id INTEGER NOT NULL, goal TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS room_members(room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, PRIMARY KEY(room_id,user_id));
CREATE TABLE IF NOT EXISTS room_posts(id INTEGER PRIMARY KEY AUTOINCREMENT, room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, text TEXT NOT NULL, page INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS polls(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, kind TEXT DEFAULT 'enquete', ends_at TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS poll_options(id INTEGER PRIMARY KEY AUTOINCREMENT, poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE, label TEXT NOT NULL, book_id INTEGER);
CREATE TABLE IF NOT EXISTS poll_votes(poll_id INTEGER NOT NULL, user_id INTEGER NOT NULL, option_id INTEGER NOT NULL, PRIMARY KEY(poll_id,user_id));
CREATE TABLE IF NOT EXISTS companions(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, species TEXT DEFAULT '', emoji TEXT DEFAULT 'owl', rarity TEXT DEFAULT 'comum', description TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS user_companions(user_id INTEGER NOT NULL, companion_id INTEGER NOT NULL, nickname TEXT DEFAULT '', level INTEGER DEFAULT 1, xp INTEGER DEFAULT 0, is_active INTEGER DEFAULT 0, acquired_at TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id,companion_id));
CREATE TABLE IF NOT EXISTS map_pins(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, place TEXT NOT NULL, city TEXT DEFAULT '', country TEXT DEFAULT 'Brasil', note TEXT DEFAULT '', book_id INTEGER, is_public INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS encyclopedia(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, kind TEXT DEFAULT 'verbete', body TEXT DEFAULT '', author_id INTEGER, status TEXT DEFAULT 'publicado', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS catalog_requests(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT DEFAULT 'inclusao', title TEXT NOT NULL, details TEXT DEFAULT '', isbn TEXT DEFAULT '', status TEXT DEFAULT 'pendente', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS catalog_history(id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER, user_id INTEGER, action TEXT NOT NULL, details TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS editions(id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, publisher TEXT DEFAULT '', year INTEGER DEFAULT 0, isbn TEXT DEFAULT '', format TEXT DEFAULT 'físico', pages INTEGER DEFAULT 0, cover_url TEXT DEFAULT '', created_by INTEGER);
CREATE TABLE IF NOT EXISTS highlights(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, book_id INTEGER, title TEXT NOT NULL, description TEXT DEFAULT '', link TEXT DEFAULT '', sponsored INTEGER DEFAULT 1, status TEXT DEFAULT 'ativo', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS purchase_links(id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, store TEXT NOT NULL, url TEXT NOT NULL, price TEXT DEFAULT '', is_affiliate INTEGER DEFAULT 0, added_by INTEGER, clicks INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS gallery(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, book_id INTEGER, title TEXT NOT NULL, image_url TEXT DEFAULT '', description TEXT DEFAULT '', credit TEXT DEFAULT '', status TEXT DEFAULT 'pendente', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS shelf_collaborators(shelf_id INTEGER NOT NULL, user_id INTEGER NOT NULL, can_edit INTEGER DEFAULT 1, PRIMARY KEY(shelf_id,user_id));
CREATE TABLE IF NOT EXISTS moods(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, mood TEXT NOT NULL, note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS support_tickets(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, subject TEXT NOT NULL, message TEXT NOT NULL, status TEXT DEFAULT 'aberto', reply TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS announcements(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS opportunities(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, kind TEXT DEFAULT 'oportunidade', description TEXT DEFAULT '', link TEXT DEFAULT '', deadline TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS extra_materials(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, book_id INTEGER, title TEXT NOT NULL, kind TEXT DEFAULT 'material', url TEXT DEFAULT '', description TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS verification_requests(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, details TEXT DEFAULT '', status TEXT DEFAULT 'pendente', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS activity_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, action TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
`);
const COMPANION_SEED=[['Luna','Coruja leitora','owl','comum','Guardiã das madrugadas de leitura.'],['Atlas','Raposa viajante','fox','comum','Conhece todos os mundos dos livros.'],['Nebulosa','Gata estelar','cat','raro','Dorme sobre pilhas de livros e sonha com galáxias.'],['Capitão Maré','Polvo bibliófilo','octopus','raro','Lê oito livros ao mesmo tempo, um por tentáculo.'],['Aurora','Fênix de papel','flame','épico','Renasce a cada releitura.'],['O Guardião','Dragão de biblioteca','dragon','lendário','Protege os livros raros do universo Biblibooks.'],['Bento','Cachorro marcador','dog','comum','Sempre sabe em que página você parou.'],['Íris','Borboleta de quotes','butterfly','raro','Coleciona frases bonitas pelo caminho.']];
/* companheiros antigos guardavam emoji; agora guardam o nome do ícone monocromático */
for(const [e,n] of [['\u{1F989}','owl'],['\u{1F98A}','fox'],['\u{1F431}','cat'],['\u{1F419}','octopus'],['\u{1F525}','flame'],['\u{1F409}','dragon'],['\u{1F436}','dog'],['\u{1F98B}','butterfly']])
  db.prepare('UPDATE companions SET emoji=? WHERE emoji=?').run(n,e);
if(!db.prepare('SELECT COUNT(*) c FROM companions').get().c){const ins=db.prepare('INSERT INTO companions(name,species,emoji,rarity,description) VALUES(?,?,?,?,?)');for(const c of COMPANION_SEED)ins.run(...c);}
if(!db.prepare('SELECT COUNT(*) c FROM encyclopedia').get().c){const ins=db.prepare('INSERT INTO encyclopedia(title,kind,body) VALUES(?,?,?)');
 ins.run('Realismo mágico','gênero','Gênero em que elementos fantásticos aparecem na realidade cotidiana com naturalidade. Expoente: Gabriel García Márquez, Cem Anos de Solidão.');
 ins.run('Enemies to lovers','trope','Trope de romance em que personagens que começam como rivais se apaixonam ao longo da história.');
 ins.run('Domínio público','conceito','Obras cujos direitos autorais expiraram e podem ser lidas e compartilhadas livremente. No Brasil, em regra 70 anos após a morte do autor.');}
function logActivity(userId,action){if(userId)db.prepare('INSERT INTO activity_log(user_id,action) VALUES(?,?)').run(userId,action);}
function ageOf(u){if(!u||!u.birthdate)return 99;const b=new Date(u.birthdate);if(isNaN(b))return 99;const now=new Date();let a=now.getFullYear()-b.getFullYear();if(now<new Date(now.getFullYear(),b.getMonth(),b.getDate()))a--;return a;}
function blockedPair(a,b){return !!db.prepare('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)').get(a,b,b,a);}

/* ---------- seed: catálogo inicial com capas oficiais (Open Library, por ISBN) ---------- */
const cover = isbn => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
/* Capas oficiais verificadas dos livros do catálogo inicial (edição brasileira;
   a Open Library não tem capa para a maioria desses ISBNs, por isso as URLs
   verificadas uma a uma). Livros novos seguem usando cover(isbn) + fallback. */
const SEED_COVERS = {
  '9788572322648': 'https://m.media-amazon.com/images/P/8572322647.01.LZZZZZZZ.jpg', // Dom Casmurro
  '9788572322556': 'https://m.media-amazon.com/images/P/8572322558.01.LZZZZZZZ.jpg', // Memórias Póstumas de Brás Cubas
  '9788520924429': 'https://m.media-amazon.com/images/P/8520924425.01.LZZZZZZZ.jpg', // Grande Sertão: Veredas
  '9788535914064': 'https://m.media-amazon.com/images/P/8535914064.01.LZZZZZZZ.jpg', // Capitães da Areia
  '9788503009494': 'https://m.media-amazon.com/images/P/8503009498.01.LZZZZZZZ.jpg', // Vidas Secas
  '9788572322624': 'https://covers.openlibrary.org/b/id/11818299-L.jpg?default=false', // Iracema
  '9788535914842': 'https://m.media-amazon.com/images/P/8535914846.01.LZZZZZZZ.jpg', // 1984
  '9788572328824': 'https://m.media-amazon.com/images/P/8572328823.01.LZZZZZZZ.jpg', // Orgulho e Preconceito
  '9788532511010': 'https://m.media-amazon.com/images/P/8532511015.01.LZZZZZZZ.jpg', // Harry Potter e a Pedra Filosofal
  '9788595084742': 'https://m.media-amazon.com/images/P/8595084742.01.LZZZZZZZ.jpg', // O Hobbit
  '9788595084759': 'https://m.media-amazon.com/images/P/8595084750.01.LZZZZZZZ.jpg', // O Senhor dos Anéis: A Sociedade do Anel
  '9788598078359': 'https://m.media-amazon.com/images/P/8598078352.01.LZZZZZZZ.jpg', // Percy Jackson e o Ladrão de Raios
  '9788579800248': 'https://m.media-amazon.com/images/P/8579800242.01.LZZZZZZZ.jpg', // Jogos Vorazes
  '9788580572264': 'https://m.media-amazon.com/images/P/8580572266.01.LZZZZZZZ.jpg', // A Culpa é das Estrelas
  '9788522005231': 'https://m.media-amazon.com/images/P/8522005230.01.LZZZZZZZ.jpg', // O Pequeno Príncipe
  '9788576653721': 'https://m.media-amazon.com/images/P/8576653729.01.LZZZZZZZ.jpg', // O Alquimista
  '9788501010836': 'https://covers.openlibrary.org/b/id/12627383-L.jpg?default=false', // Cem Anos de Solidão
  '9788573265368': 'https://m.media-amazon.com/images/P/8573265361.01.LZZZZZZZ.jpg', // Crime e Castigo
  '9788594541475': 'https://m.media-amazon.com/images/P/8594541473.01.LZZZZZZZ.jpg', // Drácula
  '9788525056101': 'https://covers.openlibrary.org/b/id/12460373-L.jpg?default=false', // Alice no País das Maravilhas
  '9788572328381': 'https://m.media-amazon.com/images/P/8572328386.01.LZZZZZZZ.jpg', // Um Estudo em Vermelho
  '9788575421133': 'https://m.media-amazon.com/images/P/8575421131.01.LZZZZZZZ.jpg', // O Código Da Vinci
  '9788580573469': 'https://m.media-amazon.com/images/P/8580573467.01.LZZZZZZZ.jpg', // A Menina que Roubava Livros
  '9788580573018': 'https://m.media-amazon.com/images/P/8580573017.01.LZZZZZZZ.jpg', // Extraordinário
  '9788501112516': 'https://m.media-amazon.com/images/P/8501112518.01.LZZZZZZZ.jpg', // É Assim que Acaba
  '9786580309313': 'https://m.media-amazon.com/images/P/6580309318.01.LZZZZZZZ.jpg', // Torto Arado
  '9786558380543': 'https://m.media-amazon.com/images/P/6558380544.01.LZZZZZZZ.jpg', // A Biblioteca da Meia-Noite
  '9788572328411': 'https://m.media-amazon.com/images/P/8572328416.01.LZZZZZZZ.jpg', // O Morro dos Ventos Uivantes
};
const seedCover = isbn => SEED_COVERS[isbn] || cover(isbn);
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
    for (const [t,a,g,isbn,p,y,s] of SEED_BOOKS) ins.run(t,a,g,isbn,p,y,s,seedCover(isbn));
  }
  // Corrige capas do catálogo inicial em bancos já semeados (URLs antigas da
  // Open Library retornavam 404 para a maioria dos ISBNs brasileiros).
  const fixCover = db.prepare('UPDATE books SET cover_url=? WHERE isbn=? AND cover_url<>?');
  for (const [isbn, url] of Object.entries(SEED_COVERS)) fixCover.run(url, isbn, url);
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
function userPrefs(u) { try { return JSON.parse(u?.prefs || '{}'); } catch { return {}; } }
function notify(userId, text, link = '', kind = 'sistema') {
  if (!userId) return;
  const target = db.prepare('SELECT prefs FROM users WHERE id=?').get(userId);
  const prefs = userPrefs(target);
  if (prefs.notifications && prefs.notifications[kind] === false) return;
  db.prepare('INSERT INTO notifications(user_id,text,link) VALUES(?,?,?)').run(userId, text, link);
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
    const username = body.username !== undefined
      ? esc(body.username).trim().toLowerCase().replace(/[^a-z0-9_.]/g, '') : user.username;
    const email = body.email !== undefined ? esc(body.email).trim().toLowerCase() : user.email;
    if (username.length < 3) return send(res, 400, { error: 'Usuário precisa ter pelo menos 3 caracteres.' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: 'E-mail inválido.' });
    if (db.prepare('SELECT 1 FROM users WHERE (username=? OR email=?) AND id<>?').get(username, email, user.id))
      return send(res, 409, { error: 'Usuário ou e-mail já está em uso por outra conta.' });
    db.prepare('UPDATE users SET name=?, bio=?, role=?, username=?, email=? WHERE id=?')
      .run(esc(body.name).trim() || user.name, body.bio !== undefined ? esc(body.bio) : user.bio,
        ['leitor','autor','editora','influenciador'].includes(body.role) ? body.role : user.role,
        username, email, user.id);
    return send(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(user.id)) });
  }
  if (route === 'me/password' && method === 'POST') {
    if (needAuth()) return;
    if (!verifyPassword(String(body.current_password || ''), user.pass_hash))
      return send(res, 401, { error: 'Senha atual incorreta.' });
    const next = String(body.new_password || '');
    if (next.length < 6) return send(res, 400, { error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
    db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hashPassword(next), user.id);
    const token = parseCookies(req).bb_session;
    db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(user.id, token || '');
    return send(res, 200, { ok: true });
  }
  if (route === 'me' && method === 'DELETE') {
    if (needAuth()) return;
    if (!verifyPassword(String(body.password || ''), user.pass_hash))
      return send(res, 401, { error: 'Senha incorreta. A conta não foi excluída.' });
    const uid = user.id;
    db.exec('BEGIN');
    try {
      for (const sql of [
        'DELETE FROM likes WHERE user_id=?',
        'DELETE FROM follows WHERE follower_id=? OR followed_id=?',
        'DELETE FROM saved_items WHERE user_id=?',
        'DELETE FROM reports WHERE reporter_id=?',
        'DELETE FROM blocks WHERE blocker_id=? OR blocked_id=?',
        'DELETE FROM messages WHERE user_id=?',
        'DELETE FROM conv_members WHERE user_id=?',
        'DELETE FROM room_members WHERE user_id=?',
        'DELETE FROM room_posts WHERE user_id=?',
        'DELETE FROM poll_votes WHERE user_id=?',
        'DELETE FROM user_companions WHERE user_id=?',
        'DELETE FROM shelf_collaborators WHERE user_id=?',
        'DELETE FROM moods WHERE user_id=?',
        'DELETE FROM activity_log WHERE user_id=?',
        'DELETE FROM gallery WHERE user_id=?',
        'DELETE FROM map_pins WHERE user_id=?',
        'DELETE FROM catalog_requests WHERE user_id=?',
        'DELETE FROM verification_requests WHERE user_id=?',
        'DELETE FROM opportunities WHERE user_id=?',
        'DELETE FROM extra_materials WHERE user_id=?',
        'DELETE FROM highlights WHERE user_id=?',
        'DELETE FROM support_tickets WHERE user_id=?',
        'DELETE FROM polls WHERE user_id=?',
        'DELETE FROM rooms WHERE owner_id=?',
        'UPDATE books SET created_by=NULL WHERE created_by=?',
        'UPDATE encyclopedia SET author_id=NULL WHERE author_id=?',
        'UPDATE editions SET created_by=NULL WHERE created_by=?',
        'UPDATE purchase_links SET added_by=NULL WHERE added_by=?',
        'UPDATE catalog_history SET user_id=NULL WHERE user_id=?',
        'UPDATE conversations SET created_by=NULL WHERE created_by=?',
      ]) {
        const stmt = db.prepare(sql);
        if ((sql.match(/\?/g) || []).length === 2) stmt.run(uid, uid); else stmt.run(uid);
      }
      db.prepare('DELETE FROM users WHERE id=?').run(uid);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'bb_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax' });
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
    let rows = db.prepare(`SELECT * FROM books WHERE (title LIKE ? OR author LIKE ?) ${user && ageOf(user)<18 ? "AND age_rating NOT IN ('18','Adulto')" : ''} ${genre ? 'AND genre=?' : ''}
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
      if (post.user_id !== user.id) notify(post.user_id, `${user.name} curtiu sua publicação.`, '#/comunidade', 'curtidas'); }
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
    if (post.user_id !== user.id) notify(post.user_id, `${user.name} comentou na sua publicação.`, '#/comunidade', 'comentarios');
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
      notify(target, `${user.name} começou a seguir você.`, '#/comunidade', 'seguidores'); }
    return send(res, 200, { following: !has });
  }
  const profileMatch = route.match(/^users\/(\d+)$/);
  if (profileMatch && method === 'GET') {
    const u = db.prepare('SELECT id,name,username,bio,role,created_at,prefs FROM users WHERE id=?').get(+profileMatch[1]);
    if (!u) return send(res, 404, { error: 'Usuário não encontrado.' });
    const isPrivate = !!userPrefs(u).private_profile;
    const canSee = !isPrivate || (user && (user.id === u.id ||
      !!db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(user.id, u.id)));
    delete u.prefs; u.private_profile = isPrivate;
    const stats = {
      read: db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'").get(u.id).c,
      reading: db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lendo'").get(u.id).c,
      followers: db.prepare('SELECT COUNT(*) c FROM follows WHERE followed_id=?').get(u.id).c,
      following: db.prepare('SELECT COUNT(*) c FROM follows WHERE follower_id=?').get(u.id).c,
    };
    const posts = canSee ? db.prepare(`SELECT p.*, u.name, u.username FROM posts p JOIN users u ON u.id=p.user_id
      WHERE p.user_id=? ORDER BY p.id DESC LIMIT 50`).all(u.id).map(p => postView(p, user?.id)) : [];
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


  /* ===== módulos completos ===== */
  const R=(re,fn)=>{const m=route.match(re);if(m){fn(m);return true;}return false;};
  // bloqueios e privacidade
  if(route==='blocks'&&method==='GET'){if(needAuth())return;return send(res,200,{blocked:db.prepare('SELECT u.id,u.name,u.username FROM blocks b JOIN users u ON u.id=b.blocked_id WHERE b.blocker_id=?').all(user.id)});}
  if(R(/^users\/(\d+)\/block$/,m=>{if(needAuth())return;const t=+m[1];const has=db.prepare('SELECT 1 FROM blocks WHERE blocker_id=? AND blocked_id=?').get(user.id,t);
    if(has)db.prepare('DELETE FROM blocks WHERE blocker_id=? AND blocked_id=?').run(user.id,t);
    else{db.prepare('INSERT INTO blocks VALUES(?,?)').run(user.id,t);db.prepare('DELETE FROM follows WHERE (follower_id=? AND followed_id=?) OR (follower_id=? AND followed_id=?)').run(user.id,t,t,user.id);}
    send(res,200,{blocked:!has});}))return;
  if(route==='me/prefs'&&method==='PUT'){if(needAuth())return;let prefs={};try{prefs=JSON.parse(user.prefs||'{}')}catch{}
    Object.assign(prefs,body);db.prepare('UPDATE users SET prefs=? WHERE id=?').run(JSON.stringify(prefs),user.id);
    return send(res,200,{prefs});}
  if(route==='me/activity'&&method==='GET'){if(needAuth())return;return send(res,200,{activity:db.prepare('SELECT * FROM activity_log WHERE user_id=? ORDER BY id DESC LIMIT 100').all(user.id)});}
  if(route==='me/verify'&&method==='POST'){if(needAuth())return;
    db.prepare('INSERT INTO verification_requests(user_id,kind,details) VALUES(?,?,?)').run(user.id,esc(body.kind)||'identidade',esc(body.details));
    return send(res,201,{ok:true,note:'Solicitação registrada. A verificação de identidade é feita pela equipe (estrutura interna; sem integração externa automática).'});}

  // chats privados e em grupo
  if(route==='conversations'&&method==='GET'){if(needAuth())return;
    const rows=db.prepare(`SELECT c.*, (SELECT text FROM messages WHERE conv_id=c.id ORDER BY id DESC LIMIT 1) last_text,
      (SELECT created_at FROM messages WHERE conv_id=c.id ORDER BY id DESC LIMIT 1) last_at FROM conversations c
      JOIN conv_members m ON m.conv_id=c.id WHERE m.user_id=? ORDER BY COALESCE(last_at,c.created_at) DESC`).all(user.id);
    return send(res,200,{conversations:rows.map(c=>({...c,members:db.prepare('SELECT u.id,u.name,u.username FROM conv_members m JOIN users u ON u.id=m.user_id WHERE m.conv_id=?').all(c.id)}))});}
  if(route==='conversations'&&method==='POST'){if(needAuth())return;
    const ids=[...new Set((body.member_ids||[]).map(Number).filter(i=>i&&i!==user.id))];
    if(!ids.length)return send(res,400,{error:'Escolha ao menos uma pessoa.'});
    for(const i of ids)if(blockedPair(user.id,i))return send(res,403,{error:'Há um bloqueio entre você e um dos participantes.'});
    for(const i of ids){const t=db.prepare('SELECT name,prefs FROM users WHERE id=?').get(i);if(!t)continue;
      const tp=userPrefs(t);const rule=tp.messages_from||(tp.allow_messages===false?'ninguem':'todos');
      if(rule==='ninguem')return send(res,403,{error:`${t.name} não aceita mensagens novas.`});
      if(rule==='seguidores'&&!db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(i,user.id))
        return send(res,403,{error:`${t.name} só aceita mensagens de quem segue.`});}
    if(ageOf(user)<18)return send(res,403,{error:'Mensagens privadas são apenas para maiores de 18 anos (proteção de menores).'});
    if(ids.length===1){const ex=db.prepare(`SELECT c.id FROM conversations c JOIN conv_members a ON a.conv_id=c.id AND a.user_id=?
      JOIN conv_members b ON b.conv_id=c.id AND b.user_id=? WHERE c.kind='privada'`).get(user.id,ids[0]);
      if(ex)return send(res,200,{id:ex.id});}
    const info=db.prepare('INSERT INTO conversations(kind,name,created_by) VALUES(?,?,?)').run(ids.length>1?'grupo':'privada',esc(body.name),user.id);
    const cid=Number(info.lastInsertRowid);
    for(const i of [user.id,...ids])db.prepare('INSERT OR IGNORE INTO conv_members VALUES(?,?)').run(cid,i);
    logActivity(user.id,'iniciou uma conversa');return send(res,201,{id:cid});}
  if(R(/^conversations\/(\d+)\/messages$/,m=>{if(needAuth())return;const cid=+m[1];
    if(!db.prepare('SELECT 1 FROM conv_members WHERE conv_id=? AND user_id=?').get(cid,user.id))return send(res,403,{error:'Você não participa desta conversa.'});
    if(method==='GET')return send(res,200,{messages:db.prepare('SELECT ms.*,u.name,u.username FROM messages ms JOIN users u ON u.id=ms.user_id WHERE ms.conv_id=? ORDER BY ms.id LIMIT 300').all(cid)});
    if(method==='POST'){const text=esc(body.text).trim();if(!text)return send(res,400,{error:'Escreva uma mensagem.'});
      db.prepare('INSERT INTO messages(conv_id,user_id,text) VALUES(?,?,?)').run(cid,user.id,text);
      for(const mem of db.prepare('SELECT user_id FROM conv_members WHERE conv_id=? AND user_id<>?').all(cid,user.id))
        notify(mem.user_id,`${user.name} enviou uma mensagem para você.`,'#/mensagens','mensagens');
      return send(res,201,{ok:true});}
    send(res,405,{error:'Método não permitido.'});}))return;

  // salas de leitura
  if(route==='rooms'&&method==='GET'){const rows=db.prepare(`SELECT r.*,u.name owner_name,b.title book_title,
    (SELECT COUNT(*) FROM room_members m WHERE m.room_id=r.id) members FROM rooms r JOIN users u ON u.id=r.owner_id
    LEFT JOIN books b ON b.id=r.book_id ORDER BY r.id DESC`).all();
    return send(res,200,{rooms:rows.map(r=>({...r,joined:user?!!db.prepare('SELECT 1 FROM room_members WHERE room_id=? AND user_id=?').get(r.id,user.id):false}))});}
  if(route==='rooms'&&method==='POST'){if(needAuth())return;const name=esc(body.name).trim();if(!name)return send(res,400,{error:'Dê um nome à sala.'});
    const info=db.prepare('INSERT INTO rooms(name,description,book_id,owner_id,goal) VALUES(?,?,?,?,?)').run(name,esc(body.description),+body.book_id||null,user.id,esc(body.goal));
    db.prepare('INSERT INTO room_members VALUES(?,?)').run(Number(info.lastInsertRowid),user.id);return send(res,201,{id:Number(info.lastInsertRowid)});}
  if(R(/^rooms\/(\d+)\/join$/,m=>{if(needAuth())return;const id=+m[1];
    const has=db.prepare('SELECT 1 FROM room_members WHERE room_id=? AND user_id=?').get(id,user.id);
    if(has)db.prepare('DELETE FROM room_members WHERE room_id=? AND user_id=?').run(id,user.id);
    else db.prepare('INSERT INTO room_members VALUES(?,?)').run(id,user.id);
    send(res,200,{joined:!has});}))return;
  if(R(/^rooms\/(\d+)\/posts$/,m=>{const id=+m[1];
    if(method==='GET')return send(res,200,{posts:db.prepare('SELECT p.*,u.name,u.username FROM room_posts p JOIN users u ON u.id=p.user_id WHERE p.room_id=? ORDER BY p.id DESC LIMIT 100').all(id)});
    if(needAuth())return;
    if(!db.prepare('SELECT 1 FROM room_members WHERE room_id=? AND user_id=?').get(id,user.id))return send(res,403,{error:'Entre na sala para participar.'});
    const text=esc(body.text).trim();if(!text)return send(res,400,{error:'Escreva uma mensagem.'});
    db.prepare('INSERT INTO room_posts(room_id,user_id,text,page) VALUES(?,?,?,?)').run(id,user.id,text,+body.page||0);
    send(res,201,{ok:true});}))return;

  // match literário
  if(route==='match'&&method==='GET'){if(needAuth())return;
    const mine=db.prepare('SELECT book_id,status FROM library WHERE user_id=?').all(user.id);
    const myBooks=new Set(mine.map(x=>x.book_id));
    const others=db.prepare('SELECT id,name,username,bio,role FROM users WHERE id<>?').all(user.id);
    const scored=others.map(u=>{const theirs=db.prepare('SELECT book_id FROM library WHERE user_id=?').all(u.id).map(x=>x.book_id);
      const common=theirs.filter(b=>myBooks.has(b));
      const genres=db.prepare(`SELECT b.genre,COUNT(*) c FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? GROUP BY b.genre`).all(u.id);
      const myGenres=new Set(db.prepare(`SELECT DISTINCT b.genre FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=?`).all(user.id).map(x=>x.genre));
      const commonGenres=genres.filter(g=>myGenres.has(g.genre)).map(g=>g.genre);
      const score=common.length*10+commonGenres.length*3;
      return {...u,score,common_books:common.length,common_genres:commonGenres,
        common_titles:common.slice(0,5).map(id=>db.prepare('SELECT title FROM books WHERE id=?').get(id)?.title).filter(Boolean),
        following:!!db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(user.id,u.id)};})
      .filter(u=>!blockedPair(user.id,u.id)).sort((a,b)=>b.score-a.score);
    return send(res,200,{matches:scored.slice(0,30)});}

  // premiações, enquetes e batalhas
  if(route==='polls'&&method==='GET'){const rows=db.prepare('SELECT p.*,u.name,u.username FROM polls p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 50').all();
    return send(res,200,{polls:rows.map(p=>({...p,options:db.prepare(`SELECT o.*,(SELECT COUNT(*) FROM poll_votes v WHERE v.option_id=o.id) votes,
      b.cover_url,b.title book_title FROM poll_options o LEFT JOIN books b ON b.id=o.book_id WHERE o.poll_id=?`).all(p.id),
      my_vote:user?db.prepare('SELECT option_id FROM poll_votes WHERE poll_id=? AND user_id=?').get(p.id,user.id)?.option_id||null:null}))});}
  if(route==='polls'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();
    const options=(body.options||[]).map(o=>({label:esc(o.label||o).trim(),book_id:+o.book_id||null})).filter(o=>o.label);
    if(!title||options.length<2)return send(res,400,{error:'Informe o título e ao menos 2 opções.'});
    const kind=['enquete','premiacao','batalha'].includes(body.kind)?body.kind:'enquete';
    const info=db.prepare('INSERT INTO polls(user_id,title,kind,ends_at) VALUES(?,?,?,?)').run(user.id,title,kind,esc(body.ends_at));
    const pid=Number(info.lastInsertRowid);
    for(const o of options)db.prepare('INSERT INTO poll_options(poll_id,label,book_id) VALUES(?,?,?)').run(pid,o.label,o.book_id);
    return send(res,201,{id:pid});}
  if(R(/^polls\/(\d+)\/vote$/,m=>{if(needAuth())return;
    const opt=db.prepare('SELECT * FROM poll_options WHERE id=? AND poll_id=?').get(+body.option_id,+m[1]);
    if(!opt)return send(res,400,{error:'Opção inválida.'});
    db.prepare('INSERT INTO poll_votes VALUES(?,?,?) ON CONFLICT(poll_id,user_id) DO UPDATE SET option_id=excluded.option_id').run(+m[1],user.id,opt.id);
    send(res,200,{ok:true});}))return;

  // Meu Amigo Literário
  if(route==='companions'&&method==='GET'){if(needAuth())return;
    const mine=db.prepare(`SELECT c.*,uc.nickname,uc.level,uc.xp,uc.is_active FROM user_companions uc JOIN companions c ON c.id=uc.companion_id WHERE uc.user_id=?`).all(user.id);
    if(!mine.length){const first=db.prepare("SELECT * FROM companions WHERE rarity='comum' ORDER BY id LIMIT 1").get();
      db.prepare('INSERT INTO user_companions(user_id,companion_id,is_active) VALUES(?,?,1)').run(user.id,first.id);
      return send(res,200,{mine:[{...first,nickname:'',level:1,xp:0,is_active:1}],catalog:db.prepare('SELECT * FROM companions ORDER BY id').all()});}
    return send(res,200,{mine,catalog:db.prepare('SELECT * FROM companions ORDER BY id').all()});}
  if(route==='companions/claim'&&method==='POST'){if(needAuth())return;
    const read=db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'").get(user.id).c;
    const owned=new Set(db.prepare('SELECT companion_id FROM user_companions WHERE user_id=?').all(user.id).map(x=>x.companion_id));
    const weights={comum:60,raro:28,'épico':9,'lendário':3};
    const pool=db.prepare('SELECT * FROM companions').all().filter(c=>!owned.has(c.id));
    if(!pool.length)return send(res,200,{ok:false,note:'Você já tem todos os companheiros!'});
    let total=pool.reduce((s,c)=>s+(weights[c.rarity]||10),0),roll=Math.random()*total,pick=pool[0];
    for(const c of pool){roll-=weights[c.rarity]||10;if(roll<=0){pick=c;break;}}
    db.prepare('INSERT INTO user_companions(user_id,companion_id) VALUES(?,?)').run(user.id,pick.id);
    logActivity(user.id,'conquistou um companheiro literário');
    return send(res,201,{companion:pick,books_read:read});}
  if(R(/^companions\/(\d+)\/activate$/,m=>{if(needAuth())return;
    db.prepare('UPDATE user_companions SET is_active=0 WHERE user_id=?').run(user.id);
    db.prepare('UPDATE user_companions SET is_active=1,nickname=COALESCE(NULLIF(?,nickname),nickname) WHERE user_id=? AND companion_id=?').run(esc(body.nickname),user.id,+m[1]);
    send(res,200,{ok:true});}))return;
  if(route==='companions/feed'&&method==='POST'){if(needAuth())return;
    const active=db.prepare('SELECT * FROM user_companions WHERE user_id=? AND is_active=1').get(user.id);
    if(!active)return send(res,400,{error:'Nenhum companheiro ativo.'});
    let xp=active.xp+10,level=active.level;while(xp>=level*100){xp-=level*100;level++;}
    db.prepare('UPDATE user_companions SET xp=?,level=? WHERE user_id=? AND companion_id=?').run(xp,level,user.id,active.companion_id);
    return send(res,200,{level,xp});}

  // museu e mapa literário, passaporte
  if(route==='museum'&&method==='GET'){if(needAuth())return;
    const finished=db.prepare(`SELECT d.*,b.title,b.author,b.cover_url FROM diary d JOIN books b ON b.id=d.book_id
      WHERE d.user_id=? AND d.finished_at<>'' ORDER BY d.finished_at`).all(user.id);
    const favs=db.prepare(`SELECT b.* FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? AND l.favorite=1`).all(user.id);
    return send(res,200,{exhibits:finished.map(d=>({...d,emotions:JSON.parse(d.emotions||'[]')})),favorites:favs.map(b=>bookWithStats(b,user.id))});}
  if(route==='map-pins'&&method==='GET'){const rows=db.prepare(`SELECT p.*,u.name,u.username,b.title book_title FROM map_pins p
    JOIN users u ON u.id=p.user_id LEFT JOIN books b ON b.id=p.book_id WHERE p.is_public=1 OR p.user_id=? ORDER BY p.id DESC LIMIT 100`).all(user?.id||0);
    return send(res,200,{pins:rows});}
  if(route==='map-pins'&&method==='POST'){if(needAuth())return;const place=esc(body.place).trim();if(!place)return send(res,400,{error:'Informe o lugar.'});
    db.prepare('INSERT INTO map_pins(user_id,place,city,country,note,book_id,is_public) VALUES(?,?,?,?,?,?,?)')
      .run(user.id,place,esc(body.city),esc(body.country)||'Brasil',esc(body.note),+body.book_id||null,body.is_public===false?0:1);
    return send(res,201,{ok:true});}
  if(R(/^map-pins\/(\d+)$/,m=>{if(needAuth())return;db.prepare('DELETE FROM map_pins WHERE id=? AND user_id=?').run(+m[1],user.id);send(res,200,{ok:true});}))return;
  if(route==='passport'&&method==='GET'){if(needAuth())return;
    const stamps=db.prepare(`SELECT b.genre,COUNT(*) c FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? AND l.status='lidos' GROUP BY b.genre`).all(user.id);
    const years=db.prepare(`SELECT substr(finished_at,1,4) y,COUNT(*) c FROM diary WHERE user_id=? AND finished_at<>'' GROUP BY y ORDER BY y`).all(user.id);
    return send(res,200,{achievements:achievements(user.id),genre_stamps:stamps,year_stamps:years,
      total_read:db.prepare("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'").get(user.id).c});}

  // enciclopédia e catálogo colaborativo
  if(route==='encyclopedia'&&method==='GET'){const q=`%${esc(url.searchParams.get('q')||'')}%`;
    return send(res,200,{entries:db.prepare("SELECT e.*,u.name author_name FROM encyclopedia e LEFT JOIN users u ON u.id=e.author_id WHERE e.status='publicado' AND (e.title LIKE ? OR e.body LIKE ?) ORDER BY e.title LIMIT 100").all(q,q)});}
  if(route==='encyclopedia'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título do verbete.'});
    const info=db.prepare('INSERT INTO encyclopedia(title,kind,body,author_id) VALUES(?,?,?,?)').run(title,esc(body.kind)||'verbete',esc(body.body),user.id);
    return send(res,201,{id:Number(info.lastInsertRowid)});}
  if(route==='catalog/requests'&&method==='GET'){if(needAuth())return;
    const rows=user.is_admin?db.prepare('SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id ORDER BY r.id DESC LIMIT 100').all()
      :db.prepare('SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id WHERE r.user_id=? ORDER BY r.id DESC').all(user.id);
    return send(res,200,{requests:rows});}
  if(route==='catalog/requests'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    db.prepare('INSERT INTO catalog_requests(user_id,kind,title,details,isbn) VALUES(?,?,?,?,?)')
      .run(user.id,esc(body.kind)||'inclusao',title,esc(body.details),esc(body.isbn).replace(/[^0-9Xx]/g,''));
    return send(res,201,{ok:true});}
  if(R(/^catalog\/requests\/(\d+)$/,m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const reqRow=db.prepare('SELECT * FROM catalog_requests WHERE id=?').get(+m[1]);if(!reqRow)return send(res,404,{error:'Solicitação não encontrada.'});
    const status=esc(body.status)||'aprovada';db.prepare('UPDATE catalog_requests SET status=? WHERE id=?').run(status,reqRow.id);
    if(status==='aprovada'&&reqRow.kind==='inclusao'&&!db.prepare('SELECT 1 FROM books WHERE title=?').get(reqRow.title)){
      const info=db.prepare('INSERT INTO books(title,author,synopsis,isbn,cover_url,created_by) VALUES(?,?,?,?,?,?)')
        .run(reqRow.title,esc(body.author)||'Autor a confirmar',reqRow.details,reqRow.isbn,reqRow.isbn?cover(reqRow.isbn):'',reqRow.user_id);
      db.prepare('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)').run(Number(info.lastInsertRowid),user.id,'inclusão aprovada',reqRow.title);}
    notify(reqRow.user_id,`Sua solicitação de catálogo "${reqRow.title}" foi ${status}.`,'#/enciclopedia');
    send(res,200,{ok:true});}))return;
  if(route==='catalog/import-isbn'&&method==='POST'){if(needAuth())return;
    const isbn=esc(body.isbn).replace(/[^0-9Xx]/g,'');if(isbn.length<10)return send(res,400,{error:'ISBN inválido.'});
    let data=null;
    try{const r=await fetch(`https://openlibrary.org/isbn/${isbn}.json`,{signal:AbortSignal.timeout(8000)});
      if(r.ok)data=await r.json();}catch{}
    if(!data)return send(res,404,{error:'ISBN não encontrado na Open Library. Cadastre manualmente ou abra uma solicitação.'});
    let author='Autor desconhecido';
    try{if(data.authors?.[0]?.key){const ar=await fetch(`https://openlibrary.org${data.authors[0].key}.json`,{signal:AbortSignal.timeout(8000)});
      if(ar.ok)author=(await ar.json()).name||author;}}catch{}
    const existing=db.prepare('SELECT * FROM books WHERE isbn=?').get(isbn);
    if(existing)return send(res,200,{book:bookWithStats(existing,user.id),already:true});
    const info=db.prepare('INSERT INTO books(title,author,synopsis,pages,year,isbn,cover_url,publisher,created_by) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(esc(data.title)||'Sem título',author,esc(typeof data.description==='string'?data.description:data.description?.value||''),
        +data.number_of_pages||0,parseInt(String(data.publish_date||'').match(/\d{4}/)?.[0])||0,isbn,cover(isbn),esc((data.publishers||[])[0]||''),user.id);
    const bid=Number(info.lastInsertRowid);
    db.prepare('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)').run(bid,user.id,'importação por ISBN',isbn);
    return send(res,201,{book:bookWithStats(db.prepare('SELECT * FROM books WHERE id=?').get(bid),user.id)});}
  if(R(/^books\/(\d+)\/history$/,m=>{return send(res,200,{history:db.prepare(`SELECT h.*,u.username FROM catalog_history h LEFT JOIN users u ON u.id=h.user_id WHERE h.book_id=? ORDER BY h.id DESC`).all(+m[1])});}))return;
  if(R(/^books\/(\d+)\/editions$/,m=>{const bid=+m[1];
    if(method==='GET')return send(res,200,{editions:db.prepare('SELECT * FROM editions WHERE book_id=? ORDER BY year DESC').all(bid)});
    if(needAuth())return;
    const isbn=esc(body.isbn).replace(/[^0-9Xx]/g,'');
    db.prepare('INSERT INTO editions(book_id,publisher,year,isbn,format,pages,cover_url,created_by) VALUES(?,?,?,?,?,?,?,?)')
      .run(bid,esc(body.publisher),+body.year||0,isbn,esc(body.format)||'físico',+body.pages||0,esc(body.cover_url)||(isbn?cover(isbn):''),user.id);
    db.prepare('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)').run(bid,user.id,'nova edição',esc(body.publisher));
    send(res,201,{ok:true});}))return;

  // destaques patrocinados e links de compra/afiliados
  if(route==='highlights'&&method==='GET'){return send(res,200,{highlights:db.prepare(`SELECT h.*,u.name,u.username,b.title book_title,b.cover_url
    FROM highlights h JOIN users u ON u.id=h.user_id LEFT JOIN books b ON b.id=h.book_id WHERE h.status='ativo' ORDER BY h.id DESC LIMIT 50`).all()});}
  if(route==='highlights'&&method==='POST'){if(needAuth())return;
    if(!['autor','editora','influenciador'].includes(user.role)&&!user.is_admin)return send(res,403,{error:'Destaques são para autores, editoras e influenciadores.'});
    const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título do destaque.'});
    db.prepare('INSERT INTO highlights(user_id,book_id,title,description,link,sponsored) VALUES(?,?,?,?,?,1)')
      .run(user.id,+body.book_id||null,title,esc(body.description),esc(body.link));
    return send(res,201,{ok:true,note:'Destaque identificado como patrocinado. Pagamento de campanhas: estrutura interna, sem cobrança externa.'});}
  if(R(/^books\/(\d+)\/purchase-links$/,m=>{const bid=+m[1];
    if(method==='GET')return send(res,200,{links:db.prepare('SELECT * FROM purchase_links WHERE book_id=? ORDER BY clicks DESC').all(bid)});
    if(needAuth())return;const store=esc(body.store).trim(),url2=esc(body.url).trim();
    if(!store||!/^https?:\/\//.test(url2))return send(res,400,{error:'Informe a loja e uma URL válida.'});
    db.prepare('INSERT INTO purchase_links(book_id,store,url,price,is_affiliate,added_by) VALUES(?,?,?,?,?,?)')
      .run(bid,store,url2,esc(body.price),body.is_affiliate?1:0,user.id);
    send(res,201,{ok:true});}))return;
  if(R(/^purchase-links\/(\d+)\/click$/,m=>{db.prepare('UPDATE purchase_links SET clicks=clicks+1 WHERE id=?').run(+m[1]);
    const l=db.prepare('SELECT url FROM purchase_links WHERE id=?').get(+m[1]);send(res,200,{url:l?.url||''});}))return;

  // galeria de fãs com moderação
  if(route==='gallery'&&method==='GET'){const rows=db.prepare(`SELECT g.*,u.name,u.username,b.title book_title FROM gallery g
    JOIN users u ON u.id=g.user_id LEFT JOIN books b ON b.id=g.book_id
    WHERE g.status='aprovada' OR g.user_id=? OR ?=1 ORDER BY g.id DESC LIMIT 100`).all(user?.id||0,user?.is_admin?1:0);
    return send(res,200,{items:rows});}
  if(route==='gallery'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Dê um título à ilustração.'});
    db.prepare('INSERT INTO gallery(user_id,book_id,title,image_url,description,credit) VALUES(?,?,?,?,?,?)')
      .run(user.id,+body.book_id||null,title,esc(body.image_url),esc(body.description),esc(body.credit)||user.name);
    return send(res,201,{ok:true,note:'Enviado para análise da equipe de moderação.'});}
  if(R(/^gallery\/(\d+)\/moderate$/,m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const status=body.status==='aprovada'?'aprovada':'recusada';
    db.prepare('UPDATE gallery SET status=? WHERE id=?').run(status,+m[1]);
    const g=db.prepare('SELECT * FROM gallery WHERE id=?').get(+m[1]);
    if(g)notify(g.user_id,`Sua ilustração "${g.title}" foi ${status}.`,'#/galeria');
    send(res,200,{ok:true});}))return;

  // estantes colaborativas
  if(R(/^shelves\/(\d+)\/collaborators$/,m=>{const sid=+m[1];
    if(method==='GET')return send(res,200,{collaborators:db.prepare('SELECT u.id,u.name,u.username FROM shelf_collaborators c JOIN users u ON u.id=c.user_id WHERE c.shelf_id=?').all(sid)});
    if(needAuth())return;const shelf=db.prepare('SELECT * FROM shelves WHERE id=?').get(sid);
    if(!shelf||shelf.user_id!==user.id)return send(res,403,{error:'Apenas o dono da estante convida colaboradores.'});
    const target=db.prepare('SELECT * FROM users WHERE username=? OR id=?').get(esc(body.username).toLowerCase(),+body.user_id||0);
    if(!target)return send(res,404,{error:'Usuário não encontrado.'});
    db.prepare('INSERT OR IGNORE INTO shelf_collaborators VALUES(?,?,1)').run(sid,target.id);
    notify(target.id,`${user.name} te convidou para colaborar na estante "${shelf.name}".`,'#/biblioteca');
    send(res,201,{ok:true});}))return;

  // humor, retrospectiva, calendário de atividades, salvos
  if(route==='moods'&&method==='GET'){if(needAuth())return;return send(res,200,{moods:db.prepare('SELECT * FROM moods WHERE user_id=? ORDER BY id DESC LIMIT 60').all(user.id)});}
  if(route==='moods'&&method==='POST'){if(needAuth())return;const mood=esc(body.mood).trim();if(!mood)return send(res,400,{error:'Escolha um humor.'});
    db.prepare('INSERT INTO moods(user_id,mood,note) VALUES(?,?,?)').run(user.id,mood,esc(body.note));return send(res,201,{ok:true});}
  if(route==='retrospective'&&method==='GET'){if(needAuth())return;const year=esc(url.searchParams.get('year'))||String(new Date().getFullYear());
    const entries=db.prepare(`SELECT d.*,b.title,b.author,b.genre,b.cover_url FROM diary d JOIN books b ON b.id=d.book_id
      WHERE d.user_id=? AND substr(COALESCE(NULLIF(d.finished_at,''),d.created_at),1,4)=? ORDER BY d.finished_at`).all(user.id,year);
    const emotionCount={};for(const d of entries)for(const e of JSON.parse(d.emotions||'[]'))emotionCount[e]=(emotionCount[e]||0)+1;
    const byMonth={};for(const d of entries){const m=(d.finished_at||d.created_at||'').slice(5,7);if(m)byMonth[m]=(byMonth[m]||0)+1;}
    const genres={};for(const d of entries)genres[d.genre||'Outro']=(genres[d.genre||'Outro']||0)+1;
    return send(res,200,{year,books:entries.map(d=>({...d,emotions:JSON.parse(d.emotions||'[]')})),
      pages:entries.reduce((s,d)=>s+(d.progress_pages||0),0),
      avg_rating:entries.filter(d=>d.rating>0).length?Math.round(entries.filter(d=>d.rating>0).reduce((s,d)=>s+d.rating,0)/entries.filter(d=>d.rating>0).length*10)/10:0,
      emotions:Object.entries(emotionCount).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count),
      by_month:byMonth,genres:Object.entries(genres).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count),
      best:entries.filter(d=>d.rating>0).sort((a,b)=>b.rating-a.rating)[0]||null});}
  if(route==='calendar'&&method==='GET'){if(needAuth())return;
    const diary=db.prepare(`SELECT d.finished_at date,'leitura concluída' kind,b.title FROM diary d JOIN books b ON b.id=d.book_id WHERE d.user_id=? AND d.finished_at<>''`).all(user.id);
    const posts=db.prepare(`SELECT substr(created_at,1,10) date,'publicação' kind,substr(text,1,60) title FROM posts WHERE user_id=?`).all(user.id);
    const moods=db.prepare(`SELECT substr(created_at,1,10) date,'humor' kind,mood title FROM moods WHERE user_id=?`).all(user.id);
    const releases=db.prepare(`SELECT release_date date,'lançamento' kind,title FROM releases WHERE release_date<>''`).all();
    return send(res,200,{events:[...diary,...posts,...moods,...releases].filter(e=>e.date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,200)});}
  if(route==='saved'&&method==='GET'){if(needAuth())return;
    const items=db.prepare('SELECT * FROM saved_items WHERE user_id=?').all(user.id);
    return send(res,200,{posts:items.filter(i=>i.kind==='post').map(i=>db.prepare('SELECT p.*,u.name,u.username FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?').get(i.ref_id)).filter(Boolean).map(p=>postView(p,user.id)),
      books:items.filter(i=>i.kind==='book').map(i=>db.prepare('SELECT * FROM books WHERE id=?').get(i.ref_id)).filter(Boolean).map(b=>bookWithStats(b,user.id))});}

  // oportunidades, materiais extras, suporte e institucional
  if(route==='opportunities'&&method==='GET'){return send(res,200,{opportunities:db.prepare('SELECT o.*,u.name,u.username FROM opportunities o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC LIMIT 50').all()});}
  if(route==='opportunities'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    db.prepare('INSERT INTO opportunities(user_id,title,kind,description,link,deadline) VALUES(?,?,?,?,?,?)')
      .run(user.id,title,esc(body.kind)||'oportunidade',esc(body.description),esc(body.link),esc(body.deadline));
    return send(res,201,{ok:true});}
  if(route==='materials'&&method==='GET'){return send(res,200,{materials:db.prepare(`SELECT m.*,u.name,b.title book_title FROM extra_materials m
    JOIN users u ON u.id=m.user_id LEFT JOIN books b ON b.id=m.book_id ORDER BY m.id DESC LIMIT 50`).all()});}
  if(route==='materials'&&method==='POST'){if(needAuth())return;
    if(!['autor','editora','influenciador'].includes(user.role)&&!user.is_admin)return send(res,403,{error:'Materiais extras são de autores/editoras.'});
    const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    db.prepare('INSERT INTO extra_materials(user_id,book_id,title,kind,url,description) VALUES(?,?,?,?,?,?)')
      .run(user.id,+body.book_id||null,title,esc(body.kind)||'material',esc(body.url),esc(body.description));
    return send(res,201,{ok:true});}
  if(route==='support'&&method==='GET'){if(needAuth())return;
    const rows=user.is_admin?db.prepare('SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id ORDER BY t.id DESC LIMIT 100').all()
      :db.prepare('SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE t.user_id=? ORDER BY t.id DESC').all(user.id);
    return send(res,200,{tickets:rows});}
  if(route==='support'&&method==='POST'){const subject=esc(body.subject).trim(),message=esc(body.message).trim();
    if(!subject||!message)return send(res,400,{error:'Informe assunto e mensagem.'});
    db.prepare('INSERT INTO support_tickets(user_id,subject,message) VALUES(?,?,?)').run(user?.id||null,subject,message);
    return send(res,201,{ok:true});}
  if(R(/^support\/(\d+)$/,m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    db.prepare('UPDATE support_tickets SET status=?,reply=? WHERE id=?').run(esc(body.status)||'respondido',esc(body.reply),+m[1]);
    send(res,200,{ok:true});}))return;
  if(route==='announcements'&&method==='GET'){return send(res,200,{announcements:db.prepare('SELECT * FROM announcements ORDER BY id DESC LIMIT 20').all()});}
  if(route==='announcements'&&method==='POST'){if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    db.prepare('INSERT INTO announcements(title,body) VALUES(?,?)').run(esc(body.title),esc(body.body));return send(res,201,{ok:true});}

  // estatísticas profissionais e admin completo
  if(route==='pro-stats'&&method==='GET'){if(needAuth())return;
    const myBooks=db.prepare('SELECT * FROM books WHERE created_by=?').all(user.id);
    return send(res,200,{books:myBooks.map(b=>({...bookWithStats(b,user.id),
      readers:db.prepare('SELECT COUNT(*) c FROM library WHERE book_id=?').get(b.id).c,
      reviews:db.prepare("SELECT COUNT(*) c FROM diary WHERE book_id=? AND review<>''").get(b.id).c})),
      followers:db.prepare('SELECT COUNT(*) c FROM follows WHERE followed_id=?').get(user.id).c,
      posts:db.prepare('SELECT COUNT(*) c FROM posts WHERE user_id=?').get(user.id).c,
      likes_received:db.prepare('SELECT COUNT(*) c FROM likes l JOIN posts p ON p.id=l.post_id WHERE p.user_id=?').get(user.id).c});}
  if(route==='admin/full'&&method==='GET'){if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const c=t=>db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
    return send(res,200,{counts:{users:c('users'),books:c('books'),posts:c('posts'),clubs:c('clubs'),rooms:c('rooms'),
      conversations:c('conversations'),messages:c('messages'),polls:c('polls'),gallery_pending:db.prepare("SELECT COUNT(*) c FROM gallery WHERE status='pendente'").get().c,
      catalog_pending:db.prepare("SELECT COUNT(*) c FROM catalog_requests WHERE status='pendente'").get().c,
      support_open:db.prepare("SELECT COUNT(*) c FROM support_tickets WHERE status='aberto'").get().c,
      reports_open:db.prepare("SELECT COUNT(*) c FROM reports WHERE status='aberta'").get().c},
      gallery:db.prepare("SELECT g.*,u.username FROM gallery g JOIN users u ON u.id=g.user_id WHERE g.status='pendente' ORDER BY g.id DESC").all(),
      catalog_requests:db.prepare("SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id WHERE r.status='pendente' ORDER BY r.id DESC").all(),
      support:db.prepare("SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE t.status='aberto' ORDER BY t.id DESC").all(),
      verifications:db.prepare("SELECT v.*,u.username FROM verification_requests v JOIN users u ON u.id=v.user_id WHERE v.status='pendente' ORDER BY v.id DESC").all(),
      recent_activity:db.prepare('SELECT a.*,u.username FROM activity_log a JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 30').all()});}
  if(R(/^admin\/users\/(\d+)$/,m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    if(body.is_admin!==undefined)db.prepare('UPDATE users SET is_admin=? WHERE id=?').run(body.is_admin?1:0,+m[1]);
    if(body.role)db.prepare('UPDATE users SET role=? WHERE id=?').run(esc(body.role),+m[1]);
    send(res,200,{ok:true});}))return;
  if(R(/^admin\/verifications\/(\d+)$/,m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    db.prepare('UPDATE verification_requests SET status=? WHERE id=?').run(esc(body.status)||'aprovada',+m[1]);send(res,200,{ok:true});}))return;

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
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(index));
    }
    const ext = path.extname(full);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream',
      // HTML nunca em cache; JS/CSS revalidam sempre, para atualizações
      // aparecerem sem o usuário precisar limpar o cache do navegador.
      'Cache-Control': ext === '.html' ? 'no-store' : 'no-cache' });
    res.end(fs.readFileSync(full));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: 'Erro interno do servidor.' });
  }
});
server.listen(PORT, () => console.log(`Biblibooks rodando em http://localhost:${PORT}`));
