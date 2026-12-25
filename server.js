'use strict';
/* Biblibooks — servidor standalone (Node.js)
   Banco de dados:
   - Com DATABASE_URL definida (postgres://...): usa Postgres permanente
     (Supabase/Neon gratuitos) — recomendado em produção.
   - Sem DATABASE_URL: usa SQLite em arquivo local (desenvolvimento). */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { AsyncLocalStorage } = require('node:async_hooks');
const { BIBLOS_CATALOG, BIBLOS_PHOTOS } = require('./biblos-catalog');
const { sendMail, mailStatus } = require('./lib/mailer');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'biblibooks.db');
const DATABASE_URL = process.env.DATABASE_URL || '';
const USE_PG = /^postgres(ql)?:\/\//.test(DATABASE_URL);
const PUBLIC_DIR = path.join(__dirname, 'public');

/* ---------- camada de banco (Postgres ou SQLite, mesma API) ---------- */
let sqliteDb = null;
let pgPool = null;
const txStore = new AsyncLocalStorage();
const ID_TABLES = new Set(['users','books','shelves','diary','posts','comments','clubs','club_posts',
  'notifications','reports','releases','author_workspace','conversations','messages','rooms','room_posts',
  'polls','poll_options','companions','map_pins','encyclopedia','catalog_requests','catalog_history',
  'editions','highlights','purchase_links','gallery','moods','support_tickets','announcements',
  'opportunities','extra_materials','verification_requests','activity_log','password_resets','catalog_terms','radar_history',
  'club_join_requests','club_books','club_progress_history','club_goals','club_polls','club_poll_options']);
const NOW_PG = "to_char(now() AT TIME ZONE 'utc','YYYY-MM-DD HH24:MI:SS')";
function pgSql(sql) {
  let s = String(sql);
  let ignore = false;
  if (/INSERT OR IGNORE INTO/i.test(s)) { s = s.replace(/INSERT OR IGNORE INTO/i, 'INSERT INTO'); ignore = true; }
  s = s.replace(/datetime\('now'\)/gi, NOW_PG);
  s = s.replace(/\bsubstr\(/gi, 'substring(');
  s = s.replace(/\bLIKE\b/gi, 'ILIKE');
  let n = 0;
  s = s.replace(/\?/g, () => '$' + (++n));
  if (ignore) s += ' ON CONFLICT DO NOTHING';
  const m = s.match(/^\s*INSERT INTO\s+(\w+)/i);
  if (m && ID_TABLES.has(m[1].toLowerCase()) && !/RETURNING/i.test(s)) s += ' RETURNING id';
  return s;
}
function pgSchema(sql) {
  return String(sql)
    .replace(/INTEGER PRIMARY KEY AUTOINCREMENT/gi, 'SERIAL PRIMARY KEY')
    .replace(/datetime\('now'\)/gi, NOW_PG)
    .replace(/\bREAL\b/gi, 'DOUBLE PRECISION');
}
async function dbQuery(sql, params = []) {
  if (USE_PG) {
    const client = txStore.getStore() || pgPool;
    const r = await client.query(pgSql(sql), params);
    return { rows: r.rows, changes: r.rowCount || 0,
             lastInsertRowid: r.rows && r.rows[0] ? r.rows[0].id : undefined };
  }
  const stmt = sqliteDb.prepare(sql);
  if (/^\s*(SELECT|WITH)/i.test(sql)) return { rows: stmt.all(...params), changes: 0 };
  const info = stmt.run(...params);
  return { rows: [], changes: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid) };
}
async function dbGet(sql, ...params) { return (await dbQuery(sql, params)).rows[0]; }
async function dbAll(sql, ...params) { return (await dbQuery(sql, params)).rows; }
async function dbRun(sql, ...params) {
  const r = await dbQuery(sql, params);
  return { changes: r.changes, lastInsertRowid: r.lastInsertRowid };
}
async function dbExec(sql) {
  if (USE_PG) { const client = txStore.getStore() || pgPool; await client.query(pgSchema(sql)); }
  else sqliteDb.exec(sql);
}
async function dbTransaction(fn) {
  if (USE_PG) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      const out = await txStore.run(client, fn);
      await client.query('COMMIT');
      return out;
    } catch (e) { try { await client.query('ROLLBACK'); } catch {} throw e; }
    finally { client.release(); }
  }
  sqliteDb.exec('BEGIN');
  try { const out = await fn(); sqliteDb.exec('COMMIT'); return out; }
  catch (e) { try { sqliteDb.exec('ROLLBACK'); } catch {} throw e; }
}
function openDatabase() {
  if (USE_PG) {
    const { Pool, types } = require('pg');
    // COUNT(*) (int8) e AVG (numeric) voltam como texto no pg; converter p/ número
    types.setTypeParser(20, v => parseInt(v, 10));
    types.setTypeParser(1700, v => parseFloat(v));
    const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL);
    const sslOff = process.env.DATABASE_SSL === 'disable' || isLocal;
    pgPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: sslOff ? false : { rejectUnauthorized: false },
      max: 10, connectionTimeoutMillis: 15000, idleTimeoutMillis: 60000, keepAlive: true,
    });
    pgPool.on('error', err => console.error('Erro no pool do Postgres:', err.message));
    console.log('Banco de dados: Postgres (DATABASE_URL)');
  } else {
    const { DatabaseSync } = require('node:sqlite');
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    sqliteDb = new DatabaseSync(DB_PATH);
    sqliteDb.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    console.log('Banco de dados: SQLite local (' + DB_PATH + ')');
  }
}

const SCHEMA_1 = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, bio TEXT DEFAULT '',
  role TEXT DEFAULT 'leitor', birthdate TEXT DEFAULT '', is_admin INTEGER DEFAULT 0,
  is_founder INTEGER, is_verified INTEGER DEFAULT 0,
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
`;


/* ---------- módulos completos (igualando a versão do Muse) ---------- */
const SCHEMA_2 = `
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
CREATE TABLE IF NOT EXISTS companions(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', species TEXT DEFAULT '', emoji TEXT DEFAULT 'owl', rarity TEXT DEFAULT 'comum', description TEXT DEFAULT '', catalog_key TEXT DEFAULT '', category TEXT DEFAULT '', origin TEXT DEFAULT '', official_owner TEXT DEFAULT '', is_official INTEGER DEFAULT 0, is_legacy INTEGER DEFAULT 0);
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
CREATE TABLE IF NOT EXISTS book_texts(book_id INTEGER PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
  isbn TEXT DEFAULT '', lang TEXT DEFAULT '', source_label TEXT DEFAULT '', source_url TEXT DEFAULT '',
  note TEXT DEFAULT '', chapter_count INTEGER DEFAULT 0, fetched_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS book_chapters(book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL, title TEXT DEFAULT '', body TEXT DEFAULT '', chars INTEGER DEFAULT 0,
  page_count INTEGER DEFAULT 1, PRIMARY KEY(book_id,idx));
CREATE TABLE IF NOT EXISTS reading_positions(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_idx INTEGER DEFAULT 0, page_idx INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id,book_id));
/* Missões de leitura dos Biblos (v61): cada capítulo de domínio público
   concluído conta UMA vez por usuário (chave primária), reler não soma.
   chapter_progress guarda a página mais longe alcançada em cada capítulo
   para só contar quem chegou ao fim dele e avançou — pular pelo sumário
   não conta os capítulos pulados. mission_backfill marca a derivação
   única do progresso que já existia (posição salva + diário concluído)
   para ninguém que já lia começar do zero. */
CREATE TABLE IF NOT EXISTS chapter_reads(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_idx INTEGER NOT NULL, source TEXT DEFAULT 'leitura',
  created_at TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id,book_id,chapter_idx));
CREATE TABLE IF NOT EXISTS chapter_progress(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_idx INTEGER NOT NULL, max_page INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id,book_id,chapter_idx));
CREATE TABLE IF NOT EXISTS mission_backfill(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  done_at TEXT DEFAULT (datetime('now')));
/* Recuperação de senha: só o HASH do token fica no banco (o token puro
   vai apenas no link do e-mail), uso único e expiração curta (1h). */
CREATE TABLE IF NOT EXISTS password_resets(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL, expires_at TEXT NOT NULL,
  used_at TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets(user_id);
/* Foto de perfil (v62): uma por usuário. Upload fica como base64 (texto,
   mesmo formato no Postgres e no SQLite) de uma imagem já recortada e
   comprimida no cliente (~512px); avatar-Biblo guarda só a chave do
   mascote desbloqueado. Remover apaga a linha (binário some do banco) e
   a pessoa volta às iniciais. Listas nunca carregam o base64: só os
   campos avatar_* e a URL /api/avatar/<id>?v=<version>. */
CREATE TABLE IF NOT EXISTS deleted_books(
  id INTEGER PRIMARY KEY AUTOINCREMENT, isbn TEXT DEFAULT '', asin TEXT DEFAULT '',
  title TEXT DEFAULT '', deleted_by INTEGER, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS user_avatars(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'upload', mime TEXT DEFAULT '', data TEXT DEFAULT '',
  biblo_key TEXT DEFAULT '', biblo_name TEXT DEFAULT '', biblo_rarity TEXT DEFAULT '',
  version INTEGER DEFAULT 1, updated_at TEXT DEFAULT (datetime('now')));
`;
/* Catálogo Oficial de Biblos: somente os 29 com foto no documento (31 fotos).
   Companheiros antigos (pré-catálogo) são preservados como clássicos dos
   usuários que já os tinham, mas não entram no catálogo nem no sorteio. */
async function seedBiblos() {
  await Promise.all(['catalog_key TEXT DEFAULT \'\'','category TEXT DEFAULT \'\'','origin TEXT DEFAULT \'\'',
                     'official_owner TEXT DEFAULT \'\'','is_official INTEGER DEFAULT 0','is_legacy INTEGER DEFAULT 0']
    .map(col => dbRun(`ALTER TABLE companions ADD COLUMN ${col}`).catch(() => {})));
  await dbRun("UPDATE companions SET is_legacy=1, category='Companheiros clássicos', origin='Biblibooks', catalog_key='legacy-' || id WHERE catalog_key='' OR catalog_key IS NULL");
  await dbRun("CREATE UNIQUE INDEX IF NOT EXISTS companions_catalog_key_idx ON companions(catalog_key)");
  /* v66: um único upsert com todos os Biblos (antes eram 29 consultas
     sequenciais a cada boot — segundos a mais para o site acordar). */
  const values = BIBLOS_CATALOG.map(() => '(?,?,?,?,?,?,?,?,?,?,0)').join(',');
  const params = [];
  for (const [key,name,species,owner,origin,category,rarity,icon] of BIBLOS_CATALOG) {
    const description = key === 'biblo-yumi'
      ? 'Mascote oficial do Biblibooks, a kitsune guardiã das histórias.'
      : `${species} · ${origin}.`;
    params.push(key,name,species,icon,rarity,description,category,origin,owner,key==='biblo-yumi'?1:0);
  }
  await dbRun(`INSERT INTO companions(catalog_key,name,species,emoji,rarity,description,category,origin,official_owner,is_official,is_legacy)
    VALUES ${values}
    ON CONFLICT(catalog_key) DO UPDATE SET name=excluded.name,species=excluded.species,emoji=excluded.emoji,
      rarity=excluded.rarity,description=excluded.description,category=excluded.category,origin=excluded.origin,
      official_owner=excluded.official_owner,is_official=excluded.is_official,is_legacy=0`, ...params);
}
function companionView(c) {
  if (!c) return c;
  const photos = BIBLOS_PHOTOS[c.catalog_key] || [];
  return { ...c, photo_count: photos.length,
    photo_url: photos.length ? `/api/biblos/photo/${c.catalog_key}/0?v=66` : '' };
}

/* ---------- missões de leitura dos Biblos (v61) ----------
   Regra: ver e girar qualquer Biblo continua livre para todo mundo.
   Desbloquear libera escolher o Biblo como companheiro ativo (e o selo
   de conquistado na coleção). Os 4 com 3D real (Yumi, Mochi, Onyx e
   Stellaryth) são desbloqueados desde o início — nunca são tomados de
   quem já usa — e as missões liberam os outros 25, na ordem do
   catálogo, conforme os capítulos de domínio público concluídos.
   Quem já tinha conquistado qualquer Biblo no sorteio antigo mantém. */
const BIBLO_3D_KEYS = ['biblo-yumi', 'biblo-mochi', 'biblo-onyx', 'biblo-stellaryth'];
const MISSION_KEYS = BIBLOS_CATALOG.map(c => c[0]).filter(k => !BIBLO_3D_KEYS.includes(k));
const MISSION_THRESHOLDS = [1, 2, 4, 6, 9, 12, 16, 20, 25, 30, 36, 42, 49, 56, 64, 72,
  81, 90, 100, 110, 121, 132, 144, 156, 169];
const MISSION_BY_KEY = new Map(MISSION_KEYS.map((key, i) =>
  [key, { order: i + 1, threshold: MISSION_THRESHOLDS[i] }]));

async function chaptersReadCount(userId) {
  return (await dbGet('SELECT COUNT(*) c FROM chapter_reads WHERE user_id=?', userId)).c;
}
/* Derivação única do progresso anterior à v61: capítulos antes da
   posição salva e livros em domínio público concluídos no diário já
   contam, para quem já lia não começar do zero. Roda uma vez por
   usuário (mission_backfill); depois disso só capítulo concluído nos
   leitores soma — pular pelo sumário não vira progresso retroativo. */
const missionBackfillDone = new Set();
async function ensureMissionBackfill(userId) {
  if (missionBackfillDone.has(userId)) return;
  if (await dbGet('SELECT 1 FROM mission_backfill WHERE user_id=?', userId)) {
    missionBackfillDone.add(userId); return;
  }
  const rows = [];
  const positions = await dbAll(`SELECT rp.book_id, rp.chapter_idx, rp.page_idx, bt.chapter_count
    FROM reading_positions rp JOIN book_texts bt ON bt.book_id=rp.book_id AND bt.chapter_count>0
    WHERE rp.user_id=?`, userId);
  for (const p of positions) {
    const upto = Math.max(0, Math.min(p.chapter_idx, p.chapter_count));
    for (let idx = 0; idx < upto; idx++) rows.push([p.book_id, idx, 'posicao-anterior']);
    if (p.chapter_idx >= 0 && p.chapter_idx < p.chapter_count) {
      await dbRun(`INSERT INTO chapter_progress(user_id,book_id,chapter_idx,max_page) VALUES(?,?,?,?)
        ON CONFLICT(user_id,book_id,chapter_idx) DO UPDATE SET max_page=excluded.max_page`,
        userId, p.book_id, p.chapter_idx, Math.max(0, p.page_idx || 0));
      if (p.chapter_idx === p.chapter_count - 1) {
        const last = await dbGet('SELECT page_count FROM book_chapters WHERE book_id=? AND idx=?',
          p.book_id, p.chapter_idx);
        if (last && (p.page_idx || 0) >= Math.max(0, last.page_count - 2))
          rows.push([p.book_id, p.chapter_idx, 'posicao-anterior']);
      }
    }
  }
  const finished = await dbAll(`SELECT DISTINCT d.book_id, bt.chapter_count FROM diary d
    JOIN book_texts bt ON bt.book_id=d.book_id AND bt.chapter_count>0
    WHERE d.user_id=? AND d.finished_at<>''`, userId);
  for (const f of finished)
    for (let idx = 0; idx < f.chapter_count; idx++) rows.push([f.book_id, idx, 'diario-anterior']);
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const values = chunk.map(() => "(?,?,?, ?,datetime('now'))").join(',');
    const params = [];
    for (const [bookId, idx, source] of chunk) params.push(userId, bookId, idx, source);
    await dbRun(`INSERT OR IGNORE INTO chapter_reads(user_id,book_id,chapter_idx,source,created_at)
      VALUES ${values}`, ...params);
  }
  await dbRun('INSERT OR IGNORE INTO mission_backfill(user_id) VALUES(?)', userId);
  missionBackfillDone.add(userId);
}
/* Os 4 com 3D real ficam desbloqueados desde o início, sem mexer no
   companheiro ativo de quem já tem um. */
/* v66: as garantias de missão/iniciais rodavam a cada abertura da tela
   de Biblos (~13 consultas sequenciais). Agora rodam uma vez por usuário
   por processo e em lote; o catálogo de Biblos fica em memória (ele só
   muda no seed do boot). */
const bibloEnsureDone = new Set();
let bibloCatalogCache = null;
async function bibloCatalog() {
  if (!bibloCatalogCache)
    bibloCatalogCache = await dbAll('SELECT * FROM companions WHERE is_legacy=0 ORDER BY id');
  return bibloCatalogCache;
}
async function ensureStarterBiblos(userId) {
  const catalog = await bibloCatalog();
  const starters = catalog.filter(c => BIBLO_3D_KEYS.includes(c.catalog_key));
  if (starters.length)
    await dbRun(`INSERT OR IGNORE INTO user_companions(user_id,companion_id) VALUES ${
      starters.map(() => '(?,?)').join(',')}`,
      ...starters.flatMap(c => [userId, c.id]));
  const active = await dbGet('SELECT 1 FROM user_companions WHERE user_id=? AND is_active=1', userId);
  if (!active) {
    const mochi = starters.find(c => c.catalog_key === 'biblo-mochi') || starters[0];
    if (mochi) await dbRun('UPDATE user_companions SET is_active=1 WHERE user_id=? AND companion_id=?',
      userId, mochi.id);
  }
}
async function ensureBibloSetup(userId) {
  if (bibloEnsureDone.has(userId)) return;
  await ensureMissionBackfill(userId);
  await ensureStarterBiblos(userId);
  bibloEnsureDone.add(userId);
}
/* Desbloqueia os Biblos de missão já alcançados pelos capítulos lidos.
   Devolve os recém-desbloqueados (para a celebração discreta na tela). */
async function unlockMissions(userId) {
  const [read, ownedRows, catalog] = await Promise.all([
    chaptersReadCount(userId),
    dbAll('SELECT companion_id FROM user_companions WHERE user_id=?', userId),
    bibloCatalog(),
  ]);
  const owned = new Set(ownedRows.map(x => x.companion_id));
  const newly = catalog.filter(c => {
    const mission = MISSION_BY_KEY.get(c.catalog_key);
    return mission && !owned.has(c.id) && read >= mission.threshold;
  });
  if (newly.length) {
    await dbRun(`INSERT OR IGNORE INTO user_companions(user_id,companion_id) VALUES ${
      newly.map(() => '(?,?)').join(',')}`, ...newly.flatMap(c => [userId, c.id]));
    for (const c of newly)
      await logActivity(userId, `desbloqueou o Biblo ${c.name || c.species} lendo capítulos`);
  }
  return { read, newly, catalog };
}
function missionView(c, read, owned) {
  const mission = MISSION_BY_KEY.get(c.catalog_key) || null;
  return { ...companionView(c),
    is_3d: BIBLO_3D_KEYS.includes(c.catalog_key),
    unlocked: !!owned,
    mission_order: mission ? mission.order : null,
    mission_threshold: mission ? mission.threshold : null,
    chapters_remaining: owned || !mission ? 0 : Math.max(0, mission.threshold - read) };
}
async function missionsSummary(userId, catalog, ownedIds, readKnown) {
  const read = readKnown ?? await chaptersReadCount(userId);
  const byKey = new Map(catalog.map(c => [c.catalog_key, c]));
  let next = null, unlockedMissions = 0;
  for (const key of MISSION_KEYS) {
    const c = byKey.get(key);
    if (!c) continue;
    if (ownedIds.has(c.id)) { unlockedMissions++; continue; }
    if (!next) {
      const mission = MISSION_BY_KEY.get(key);
      next = { catalog_key: key, name: c.name || c.species, species: c.species,
        rarity: c.rarity, order: mission.order, threshold: mission.threshold,
        remaining: Math.max(0, mission.threshold - read) };
    }
  }
  return { chapters_read: read, starter_keys: BIBLO_3D_KEYS,
    total_missions: MISSION_KEYS.length, unlocked_missions: unlockedMissions, next };
}
/* ---------- foto de perfil (v62) ---------- */
const AVATAR_MAX_BYTES = 512 * 1024;   // binário já comprimido no cliente
const AVATAR_MAX_DIM = 1024;           // cliente manda ~512px
/* Campos leves que acompanham qualquer pessoa nas listas (nunca o
   binário): o cliente monta a URL /api/avatar/<id>?v=<version> ou a
   foto do Biblo. Uso: SELECT ..., AVATAR_COLS ... LEFT JOIN
   user_avatars av ON av.user_id=u.id */
const AVATAR_COLS = 'av.kind AS avatar_kind, av.biblo_key AS avatar_biblo_key, '
  + 'av.biblo_name AS avatar_biblo_name, av.biblo_rarity AS avatar_biblo_rarity, '
  + 'av.version AS avatar_version';
const AVATAR_JOIN = 'LEFT JOIN user_avatars av ON av.user_id=u.id';
/* Selos de perfil (v74): campos públicos leves que acompanham a
   pessoa onde o nome aparece. Fundador é permanente para quem já
   existia na publicação; Verificado só admin concede; o selo do
   tipo nasce do role escolhido (editora/autor/influenciador/parceiro). */
const BADGE_COLS = 'u.role AS role, u.is_founder AS is_founder, u.is_verified AS is_verified';
const PROFILE_ROLES = ['leitor','autor','editora','influenciador','parceiro'];
function avatarFields(row) {
  if (!row) return row;
  return { avatar_kind: row.avatar_kind || null,
    avatar_biblo_key: row.avatar_biblo_key || '',
    avatar_biblo_name: row.avatar_biblo_name || '',
    avatar_biblo_rarity: row.avatar_biblo_rarity || '',
    avatar_version: row.avatar_version || 0 };
}
/* Validação de imagem de verdade no servidor: magic bytes + estrutura
   (marcadores/chunks) + dimensões. Só JPEG, PNG e WebP — SVG, script
   disfarçado e qualquer outro formato são recusados. O cliente já
   recorta quadrado e comprime; aqui conferimos tamanho, dimensão e
   proporção quase quadrada. */
const CRC_TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) {
  let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(buf) { let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0; }
function parseAvatarImage(buf) {
  const fail = error => ({ error });
  if (!buf || !buf.length) return fail('Nenhuma imagem foi enviada.');
  if (buf.length > AVATAR_MAX_BYTES)
    return fail('A foto ficou grande demais (máximo 512 KB depois do recorte). Tente outra imagem.');
  const head = buf.slice(0, 512).toString('latin1').toLowerCase();
  if (head.includes('<svg') || head.includes('<script') || head.includes('<html') || head.includes('<?php'))
    return fail('Esse arquivo não é uma foto válida. Envie uma imagem JPEG, PNG ou WebP.');
  let mime = '', width = 0, height = 0;
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    mime = 'image/jpeg';
    if (buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9)
      return fail('Essa imagem JPEG parece incompleta ou corrompida. Tente outra.');
    let i = 2, sawSof = false, sawSos = false;
    while (i + 4 <= buf.length) {
      if (buf[i] !== 0xff) return fail('Essa imagem JPEG está corrompida. Tente outra.');
      let marker = buf[i + 1];
      while (marker === 0xff && i + 2 < buf.length) { i++; marker = buf[i + 1]; }
      if (marker === 0xd9) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2 || i + 2 + len > buf.length) return fail('Essa imagem JPEG está corrompida. Tente outra.');
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        height = buf.readUInt16BE(i + 5); width = buf.readUInt16BE(i + 7); sawSof = true;
      }
      if (marker === 0xda) { sawSos = true; break; } // início dos dados da imagem
      i += 2 + len;
    }
    if (!sawSof || !sawSos) return fail('Essa imagem JPEG está corrompida. Tente outra.');
  } else if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) {
    mime = 'image/png';
    let i = 8, sawIhdr = false, sawIdat = false, sawIend = false;
    while (i + 12 <= buf.length) {
      const len = buf.readUInt32BE(i), type = buf.slice(i + 4, i + 8).toString('latin1');
      if (i + 12 + len > buf.length) return fail('Essa imagem PNG está corrompida. Tente outra.');
      if (crc32(buf.slice(i + 4, i + 8 + len)) !== buf.readUInt32BE(i + 8 + len))
        return fail('Essa imagem PNG está corrompida. Tente outra.');
      if (!sawIhdr && type !== 'IHDR') return fail('Essa imagem PNG está corrompida. Tente outra.');
      if (type === 'IHDR') { width = buf.readUInt32BE(i + 8); height = buf.readUInt32BE(i + 12); sawIhdr = true; }
      if (type === 'IDAT') sawIdat = true;
      if (['tEXt', 'zTXt', 'iTXt'].includes(type))
        return fail('Essa imagem traz texto embutido e não foi aceita. Envie a foto recortada pelo Biblibooks.');
      if (type === 'IEND') { sawIend = true; break; }
      i += 12 + len;
    }
    if (!sawIhdr || !sawIdat || !sawIend) return fail('Essa imagem PNG está corrompida. Tente outra.');
  } else if (buf.length > 20 && buf.slice(0, 4).toString('latin1') === 'RIFF'
      && buf.slice(8, 12).toString('latin1') === 'WEBP') {
    mime = 'image/webp';
    if (buf.readUInt32LE(4) + 8 > buf.length) return fail('Essa imagem WebP está corrompida. Tente outra.');
    let i = 12, saw = false;
    while (i + 8 <= buf.length) {
      const type = buf.slice(i, i + 4).toString('latin1'), len = buf.readUInt32LE(i + 4);
      if (i + 8 + len > buf.length) return fail('Essa imagem WebP está corrompida. Tente outra.');
      const d = i + 8;
      if (type === 'VP8X' && len >= 10) {
        width = buf.readUIntLE(d + 4, 3) + 1; height = buf.readUIntLE(d + 7, 3) + 1; saw = true;
      } else if (type === 'VP8L' && len >= 5 && buf[d] === 0x2f) {
        const bits = buf.readUInt32LE(d + 1);
        width = (bits & 0x3fff) + 1; height = ((bits >> 14) & 0x3fff) + 1; saw = true;
      } else if (type === 'VP8 ' && len >= 10
          && buf[d + 3] === 0x9d && buf[d + 4] === 0x01 && buf[d + 5] === 0x2a) {
        width = buf.readUInt16LE(d + 6) & 0x3fff; height = buf.readUInt16LE(d + 8) & 0x3fff; saw = true;
      }
      if (saw) break;
      i += 8 + len + (len % 2);
    }
    if (!saw) return fail('Essa imagem WebP está corrompida. Tente outra.');
  } else {
    return fail('Esse arquivo não é uma foto válida. Envie uma imagem JPEG, PNG ou WebP (SVG não é aceito).');
  }
  if (!width || !height || width < 32 || height < 32)
    return fail('A foto é pequena demais. Escolha uma imagem maior um pouco.');
  if (width > AVATAR_MAX_DIM || height > AVATAR_MAX_DIM)
    return fail('A foto é grande demais. Recorte pelo Biblibooks para ela ficar leve.');
  const ratio = width / height;
  if (ratio < 0.75 || ratio > 1.34)
    return fail('A foto de perfil precisa ser quase quadrada. Use o recorte do Biblibooks.');
  return { mime, width, height };
}
async function saveAvatar(userId, fields) {
  const prev = await dbGet('SELECT version FROM user_avatars WHERE user_id=?', userId);
  const version = (prev?.version || 0) + 1;
  await dbRun(`INSERT INTO user_avatars(user_id,kind,mime,data,biblo_key,biblo_name,biblo_rarity,version,updated_at)
    VALUES(?,?,?,?,?,?,?,?,datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET kind=excluded.kind,mime=excluded.mime,data=excluded.data,
      biblo_key=excluded.biblo_key,biblo_name=excluded.biblo_name,biblo_rarity=excluded.biblo_rarity,
      version=excluded.version,updated_at=excluded.updated_at`,
    userId, fields.kind, fields.mime || '', fields.data || '', fields.biblo_key || '',
    fields.biblo_name || '', fields.biblo_rarity || '', version);
  return version;
}
async function logActivity(userId,action){if(userId)(await dbRun('INSERT INTO activity_log(user_id,action) VALUES(?,?)', userId,action));}
/* Data de nascimento obrigatória: ela define as restrições por faixa etária,
   então ausência/invalidade nunca pode ser tratada como "adulto". */
function parseBirthdate(value){
  const s=String(value??'').trim();
  if(!s)return{error:'Informe sua data de nascimento. Ela é obrigatória para aplicar as restrições por faixa etária.'};
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m)return{error:'Data de nascimento inválida. Use o formato dia/mês/ano.'};
  const y=+m[1],mo=+m[2],d=+m[3];
  const b=new Date(y,mo-1,d);
  if(b.getFullYear()!==y||b.getMonth()!==mo-1||b.getDate()!==d)
    return{error:'Data de nascimento inválida. Confira o dia, o mês e o ano.'};
  const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(b>today)return{error:'A data de nascimento não pode estar no futuro.'};
  let age=today.getFullYear()-y;
  if(today<new Date(today.getFullYear(),mo-1,d))age--;
  if(age<5||age>120)return{error:'Confira sua data de nascimento: a idade precisa estar entre 5 e 120 anos.'};
  return{birthdate:s,age};
}
function ageOf(u){const p=parseBirthdate(u?.birthdate);return p.error?0:p.age;}
function needsBirthdate(u){return !!u&&!!parseBirthdate(u.birthdate).error;}
function isAdultBook(b){return ['18','Adulto'].includes(String(b?.age_rating||'').trim());}
function adultBookFilter(user,alias=''){return user&&ageOf(user)<18?` AND ${alias}age_rating NOT IN ('18','Adulto')`:'';}
async function blockedPair(a,b){return !!(await dbGet('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)', a,b,b,a));}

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
  /* Clássicos brasileiros acrescentados na v60 (capas conferidas uma a uma:
     edição brasileira do ISBN, imagem carregando em 2026-12-22) */
  '9788525406682': 'https://m.media-amazon.com/images/P/8525406686.01.LZZZZZZZ.jpg', // Quincas Borba (L&PM Pocket)
  '9788534234764': 'https://m.media-amazon.com/images/P/8534234760.01.LZZZZZZZ.jpg', // Helena (IBEP)
  '9788563560148': 'https://m.media-amazon.com/images/P/856356014X.01.LZZZZZZZ.jpg', // Papéis Avulsos (Penguin-Companhia)
  '9788525406750': 'https://m.media-amazon.com/images/P/8525406759.01.LZZZZZZZ.jpg', // Senhora (L&PM Pocket)
  '9788508154210': 'https://m.media-amazon.com/images/P/8508154216.01.LZZZZZZZ.jpg', // A Moreninha (Ática)
  '9788582850343': 'https://m.media-amazon.com/images/P/8582850344.01.LZZZZZZZ.jpg', // O Cortiço (Penguin-Companhia)
  '9788574806686': 'https://m.media-amazon.com/images/P/8574806684.01.LZZZZZZZ.jpg', // O Guarani (Ateliê Editorial)
  '9788502067196': 'https://m.media-amazon.com/images/P/8502067192.01.LZZZZZZZ.jpg', // Triste Fim de Policarpo Quaresma (Saraiva)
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
async function seed() {
  const n = (await dbGet('SELECT COUNT(*) c FROM books')).c;
  if (!n) {
    for (const [t,a,g,isbn,p,y,s] of SEED_BOOKS) {
      if (await dbGet('SELECT id FROM deleted_books WHERE isbn=?', isbn)) continue;
      await dbRun('INSERT INTO books(title,author,genre,isbn,pages,year,synopsis,cover_url) VALUES(?,?,?,?,?,?,?,?)',t,a,g,isbn,p,y,s,seedCover(isbn));
    }
  }
  // Corrige capas do catálogo inicial em bancos já semeados (URLs antigas da
  // Open Library retornavam 404 para a maioria dos ISBNs brasileiros).
  { const entries = Object.entries(SEED_COVERS);
    const cases = entries.map(() => 'WHEN ? THEN ?').join(' ');
    const isbns = entries.map(() => '?').join(',');
    await dbRun(`UPDATE books SET cover_url=CASE isbn ${cases} ELSE cover_url END
      WHERE isbn IN (${isbns}) AND cover_url<>CASE isbn ${cases} ELSE cover_url END`,
      ...entries.flatMap(([i,u]) => [i,u]), ...entries.map(([i]) => i),
      ...entries.flatMap(([i,u]) => [i,u])); }
  if (!(await dbGet('SELECT COUNT(*) c FROM releases')).c) {
    await dbRun('INSERT INTO releases(title,author,kind,description,link) VALUES(?,?,?,?,?)','Domínio público brasileiro','Vários autores','e-book gratuito','Clássicos brasileiros em domínio público para ler de graça.','https://www.dominiopublico.gov.br');
    await dbRun('INSERT INTO releases(title,author,kind,description,link) VALUES(?,?,?,?,?)','Project Gutenberg','Vários autores','e-book gratuito','Mais de 70 mil e-books gratuitos de obras em domínio público.','https://www.gutenberg.org');
    await dbRun('INSERT INTO releases(title,author,kind,description,link) VALUES(?,?,?,?,?)','Biblioteca Brasiliana USP','USP','e-book gratuito','Acervo digital gratuito de obras brasileiras raras e clássicas.','https://www.bbm.usp.br');
  }
}


/* ---------- textos completos em domínio público ----------
   Somente obras em domínio público no Brasil (autor morto há mais de
   70 anos), com texto de fonte pública confiável. Quando a tradução em
   português ainda tem direitos do tradutor/editora, entra o texto
   original e o idioma é sinalizado na tela. Livros protegidos nunca
   têm o miolo servido: continuam com capa, sinopse e dados.
   O texto é baixado uma vez, dividido em capítulos e guardado no
   banco (permanente no Supabase); a leitura carrega capítulo a
   capítulo, sob demanda, sem pesar no celular. */
const gutenberg = id => [
  `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
  `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
  `https://www.gutenberg.org/files/${id}/${id}-8.txt`,
];
const PUBLIC_DOMAIN_TEXTS = {
  // português (original brasileiro)
  '9788572322648': { lang: 'pt', lang_label: 'português', source_label: 'Project Gutenberg (eBook 55752)',
    source_url: 'https://www.gutenberg.org/ebooks/55752', urls: gutenberg(55752) }, // Dom Casmurro
  '9788572322556': { lang: 'pt', lang_label: 'português', source_label: 'Project Gutenberg (eBook 54829)',
    source_url: 'https://www.gutenberg.org/ebooks/54829', urls: gutenberg(54829) }, // Memórias Póstumas de Brás Cubas
  '9788572322624': { lang: 'pt', lang_label: 'português', source_label: 'Project Gutenberg (eBook 67740)',
    source_url: 'https://www.gutenberg.org/ebooks/67740', urls: gutenberg(67740) }, // Iracema
  '9788503009494': { lang: 'pt', lang_label: 'português',
    source_label: 'Projecto Adamastor (edição CC BY-SA 4.0, texto da 1ª edição de 1938)',
    source_url: 'https://archive.org/details/vidas-secas-v-1.00',
    headings: ['MUDANÇA','FABIANO','CADEIA','SINHA VITÓRIA','SINHÁ VITÓRIA','O MENINO MAIS NOVO','O MENINO MAIS VELHO',
      'INVERNO','FESTA','BALEIA','CONTAS','O SOLDADO AMARELO','O MUNDO COBERTO DE PENAS','FUGA'],
    urls: ['https://archive.org/download/vidas-secas-v-1.00/Vidas_Secas_v1.00_djvu.txt',
           'https://archive.org/stream/vidas-secas-v-1.00/Vidas_Secas_v1.00_djvu.txt'] }, // Vidas Secas
  /* Clássicos brasileiros da v60: o texto completo, já limpo e dividido
     em capítulos a partir da fonte indicada, viaja no repositório em
     textos/<obra>.json.gz.b64 (gzip+base64, como os GLBs/ícones, porque
     o push só aceita texto) e é importado para o banco no boot pela
     migração idempotente — sem depender de baixar a fonte de novo.
     Grafia da edição-fonte (ortografia de época), sem modernização. */
  '9788525406682': { lang: 'pt', lang_label: 'português', bundled: 'quincas-borba',
    source_label: 'Project Gutenberg (eBook 55682, edição Garnier de 1891)',
    source_url: 'https://www.gutenberg.org/ebooks/55682', urls: gutenberg(55682) }, // Quincas Borba
  '9788534234764': { lang: 'pt', lang_label: 'português', bundled: 'helena',
    source_label: 'Project Gutenberg (eBook 67162, edição Garnier de 1876)',
    source_url: 'https://www.gutenberg.org/ebooks/67162', urls: gutenberg(67162) }, // Helena
  '9788563560148': { lang: 'pt', lang_label: 'português', bundled: 'papeis-avulsos',
    source_label: 'Project Gutenberg (eBook 57001, edição Lombaerts de 1882)',
    source_url: 'https://www.gutenberg.org/ebooks/57001', urls: gutenberg(57001) }, // Papéis Avulsos
  '9788525406750': { lang: 'pt', lang_label: 'português', bundled: 'senhora',
    source_label: 'Wikisource em português (transcrição da obra de 1875)',
    source_url: 'https://pt.wikisource.org/wiki/Senhora', urls: [] }, // Senhora
  '9788508154210': { lang: 'pt', lang_label: 'português', bundled: 'a-moreninha',
    source_label: 'Wikisource em português (4ª edição, 1860, páginas revisadas do djvu)',
    source_url: 'https://pt.wikisource.org/wiki/A_Moreninha_(1860)', urls: [] }, // A Moreninha
  '9788582850343': { lang: 'pt', lang_label: 'português', bundled: 'o-cortico',
    source_label: 'Project Gutenberg (eBook 69187, 4ª edição Garnier de 1897)',
    source_url: 'https://www.gutenberg.org/ebooks/69187', urls: gutenberg(69187) }, // O Cortiço
  '9788574806686': { lang: 'pt', lang_label: 'português', bundled: 'o-guarani',
    source_label: 'Project Gutenberg (eBooks 67724 e 67725, 5ª edição Garnier de 1883, tomos 1 e 2)',
    source_url: 'https://www.gutenberg.org/ebooks/67724', urls: gutenberg(67724) }, // O Guarani
  '9788502067196': { lang: 'pt', lang_label: 'português', bundled: 'triste-fim-de-policarpo-quaresma',
    source_label: 'Project Gutenberg (eBook 67535, edição Revista dos Tribunais de 1915)',
    source_url: 'https://www.gutenberg.org/ebooks/67535', urls: gutenberg(67535) }, // Triste Fim de Policarpo Quaresma
  // original em outro idioma (tradução portuguesa ainda protegida)
  '9788535914842': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Faded Page / Distributed Proofreaders Canada',
    source_url: 'https://www.fadedpage.com/showbook.php?pid=20120511',
    note: 'Texto original em inglês: a tradução em português ainda tem direitos do tradutor.',
    urls: ['https://www.fadedpage.com/books/20120511/20120511.txt',
           'https://www.fadedpage.com/books/20120511/20120511-h.html'] }, // 1984
  '9788572328824': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Project Gutenberg (eBook 1342)',
    source_url: 'https://www.gutenberg.org/ebooks/1342',
    note: 'Texto original em inglês (Pride and Prejudice).', urls: gutenberg(1342) }, // Orgulho e Preconceito
  '9788522005231': { lang: 'fr', lang_label: 'francês (original)', source_label: 'Internet Archive (texto original)',
    source_url: 'https://archive.org/details/le-petit-prince-antoine-st-ex-livre',
    note: 'Texto original em francês (Le Petit Prince), sem as ilustrações.',
    start_after: /Lorsque j.avais six ans/,
    urls: ['https://archive.org/download/le-petit-prince-antoine-st-ex-livre/%20Le_petit_prince%20Antoine%20St%20Ex%20Livre_djvu.txt',
           'https://archive.org/stream/le-petit-prince-antoine-st-ex-livre/%20Le_petit_prince%20Antoine%20St%20Ex%20Livre_djvu.txt'] }, // O Pequeno Príncipe
  '9788573265368': { lang: 'en', lang_label: 'inglês (tradução em domínio público)',
    source_label: 'Project Gutenberg (eBook 2554, tradução de Constance Garnett)',
    source_url: 'https://www.gutenberg.org/ebooks/2554',
    note: 'Texto em inglês, na tradução clássica de Constance Garnett (domínio público).',
    urls: gutenberg(2554) }, // Crime e Castigo
  '9788594541475': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Project Gutenberg (eBook 345)',
    source_url: 'https://www.gutenberg.org/ebooks/345',
    note: 'Texto original em inglês (Dracula).', urls: gutenberg(345) }, // Drácula
  '9788525056101': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Project Gutenberg (eBook 11)',
    source_url: 'https://www.gutenberg.org/ebooks/11',
    note: 'Texto original em inglês (Alice’s Adventures in Wonderland).', urls: gutenberg(11) }, // Alice
  '9788572328381': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Project Gutenberg (eBook 244)',
    source_url: 'https://www.gutenberg.org/ebooks/244',
    note: 'Texto original em inglês (A Study in Scarlet).', urls: gutenberg(244) }, // Um Estudo em Vermelho
  '9788572328411': { lang: 'en', lang_label: 'inglês (original)', source_label: 'Project Gutenberg (eBook 768)',
    source_url: 'https://www.gutenberg.org/ebooks/768',
    note: 'Texto original em inglês (Wuthering Heights).', urls: gutenberg(768) }, // O Morro dos Ventos Uivantes
};
const pdConfig = book => (book && PUBLIC_DOMAIN_TEXTS[String(book.isbn || '').replace(/[^0-9Xx]/g, '')]) || null;
/* Orçamento de caracteres por página do folheio. O servidor usa o mesmo
   cálculo do cliente para informar quantas páginas cada capítulo tem,
   sem precisar enviar o capítulo inteiro para montar o sumário. */
const READER_PAGE_CHARS = 1150;
/* Mesma paginação do cliente (public/app.js): o servidor informa quantas
   páginas cada capítulo tem sem enviar o texto inteiro no sumário. */
function paginateParagraphs(paragraphs) {
  const pages = []; let cur = [], used = 0;
  const flush = () => { if (cur.length) { pages.push(cur); cur = []; used = 0; } };
  for (const p of paragraphs) {
    let rest = p;
    while (rest.length > READER_PAGE_CHARS) {
      flush();
      let cut = rest.lastIndexOf(' ', READER_PAGE_CHARS);
      if (cut < 600) cut = READER_PAGE_CHARS;
      pages.push([rest.slice(0, cut).trim()]);
      rest = rest.slice(cut).trim();
    }
    if (!rest) continue;
    if (used > 0 && used + rest.length > READER_PAGE_CHARS) flush();
    cur.push(rest); used += rest.length + 2;
  }
  flush();
  return pages.length ? pages : [[]];
}
const chapterPageCount = paragraphs => paginateParagraphs(paragraphs).length;
function decodeEntities(s) {
  return s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}
function cleanBookText(raw) {
  let text = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  if (/<(html|body|p|div|h[1-6])[\s>]/i.test(text.slice(0, 4000))) {
    text = text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ');
    text = decodeEntities(text);
  }
  // cabeçalho/rodapé do Project Gutenberg (a obra é livre; a marca, não)
  const start = text.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^*]*\*\*\*/i);
  if (start >= 0) text = text.slice(text.indexOf('\n', start) + 1);
  const end = text.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
  if (end >= 0) text = text.slice(0, end);
  text = text.replace(/\n[ \t]*End of (the )?Project Gutenberg[^\n]*/gi, '\n');
  return text;
}
const HEADING_RE = /^(CAP[ÍI]TULO|Cap[íi]tulo|CHAPTER|Chapter|PARTE|Parte|PART|Part|Livro|LIVRO|BOOK|Book)\s+([IVXLCDM]+|\d{1,3})\b[.:)\-—– ]*(.*)$/;
const ROMAN_RE = /^[IVXLCDM]{1,7}\.?$/;
const NUMBER_RE = /^\d{1,3}\.?$/;
function splitChapters(rawText, cfg) {
  let text = cleanBookText(rawText);
  if (cfg.start_after) {
    const at = text.search(cfg.start_after);
    if (at > 0) text = text.slice(at);
  }
  const paras = text.split(/\n\s*\n/).map(p => p.replace(/[ \t]*\n[ \t]*/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const custom = new Set((cfg.headings || []).map(h => h.toUpperCase()));
  const isHeading = p => p.length <= 95 && (HEADING_RE.test(p) || ROMAN_RE.test(p) || NUMBER_RE.test(p) ||
    custom.has(p.toUpperCase().replace(/[.:]+$/, '')));
  const chapters = [];
  let current = null;
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (isHeading(p)) {
      // título do capítulo pode vir no parágrafo seguinte (curto, sem ponto final de frase longa)
      let title = p.replace(/[\].]+$/, '');
      const next = paras[i + 1];
      if (next && next.length <= 72 && !isHeading(next) &&
          (ROMAN_RE.test(p) || NUMBER_RE.test(p) || /^(CAP[ÍI]TULO|Cap[íi]tulo|CHAPTER|Chapter)\s+([IVXLCDM]+|\d{1,3})\.?$/.test(p)) &&
          (!/[.!?…:;]$/.test(next) || (next.length <= 45 && next.split(/\s+/).length <= 6 && /\.$/.test(next))))
        { title = `${title} — ${next.replace(/\.$/, '')}`; i++; }
      current = { title, paras: [] };
      chapters.push(current);
      continue;
    }
    if (!current) { current = { title: 'Abertura', paras: [] }; chapters.push(current); }
    current.paras.push(p);
  }
  // funde capítulos vazios/curtíssimos (ex.: "PARTE I" seguido de "Capítulo 1")
  const merged = [];
  for (const ch of chapters) {
    const chars = ch.paras.join(' ').length;
    const prev = merged[merged.length - 1];
    if (prev && prev.paras.join(' ').length < 240 && ch.title !== 'Abertura') {
      prev.title = prev.title === 'Abertura' ? ch.title : `${prev.title} · ${ch.title}`;
      prev.paras.push(...ch.paras);
    } else if (chars > 0 || !merged.length) merged.push(ch);
  }
  /* Abertura: tira só o que é da fonte (sumário/ficha), nunca o começo
     da obra. Se o capítulo seguinte é o II, a abertura é o capítulo I
     (algumas fontes não marcam o primeiro capítulo). */
  if (merged.length > 1) {
    const first = merged[0];
    first.paras = first.paras.filter(p =>
      !/^(contents|índice|indice|table des matières|ficha técnica)\b/i.test(p) &&
      (p.match(/\b(chapter|cap[íi]tulo)\s+([ivxlcdm]+|\d+)\b/gi) || []).length < 4 &&
      !/^(produced by|transcribed by|e-?text prepared by)/i.test(p));
    const chars = first.paras.join(' ').length;
    if (chars < 300 || (chars < 1500 && first.title.includes('·'))) merged.shift();
    else {
      if (first.title.length > 80) first.title = 'Abertura';
      if (first.title === 'Abertura' && /^II\b/.test(merged[1].title)) first.title = 'I';
      if (first.title === 'Abertura' && /^2\b/.test(merged[1].title)) first.title = '1';
    }
  }
  const real = merged.filter(c => c.paras.join(' ').length >= 240);
  if (real.length >= 3) return real;
  // sem capítulos detectáveis: partes de tamanho parecido, sem inventar títulos
  const parts = []; let cur = [], used = 0;
  for (const p of paras) {
    if (used > 14000 && cur.length) { parts.push(cur); cur = []; used = 0; }
    cur.push(p); used += p.length;
  }
  if (cur.length) parts.push(cur);
  return parts.map((ps, i) => ({ title: `Parte ${i + 1}`, paras: ps }));
}
/* Texto embutido no repositório (textos/<obra>.json.gz.b64): JSON
   {titulo,autor,ano,fonte,capitulos:[{titulo,texto}]} comprimido em
   gzip e codificado em base64 para o push só de texto. O servidor
   monta de volta aqui; nada é baixado de fora para estas obras. */
const bundledTextCache = new Map();
function loadBundledText(slug) {
  if (bundledTextCache.has(slug)) return bundledTextCache.get(slug);
  let data = null;
  try {
    const file = path.join(__dirname, 'textos', slug + '.json.gz.b64');
    const b64 = fs.readFileSync(file, 'utf8').replace(/\s+/g, '');
    data = JSON.parse(zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'));
    if (!data || !Array.isArray(data.capitulos) || !data.capitulos.length) data = null;
  } catch (e) {
    console.error(`Texto embutido indisponível (${slug}):`, e.message);
    data = null;
  }
  bundledTextCache.set(slug, data);
  return data;
}
/* Grava o texto embutido em book_texts/book_chapters preservando os
   capítulos e títulos da fonte. Idempotente: apaga os capítulos do
   livro e regrava na mesma transação (mesmo padrão do download). */
async function importBundledBookText(book, cfg) {
  const data = loadBundledText(cfg.bundled);
  if (!data) return null;
  const chapters = data.capitulos
    .map(c => ({ title: String(c.titulo || '').slice(0, 180), body: String(c.texto || '') }))
    .filter(c => c.body.trim().length > 0);
  if (!chapters.length) return null;
  await dbTransaction(async () => {
    await dbRun('DELETE FROM book_chapters WHERE book_id=?', book.id);
    await dbRun(`INSERT INTO book_texts(book_id,isbn,lang,source_label,source_url,note,chapter_count)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(book_id) DO UPDATE SET isbn=excluded.isbn,lang=excluded.lang,
      source_label=excluded.source_label,source_url=excluded.source_url,note=excluded.note,
      chapter_count=excluded.chapter_count,fetched_at=datetime('now')`,
      book.id, book.isbn, cfg.lang, cfg.source_label, cfg.source_url, cfg.note || '', chapters.length);
    for (let i = 0; i < chapters.length; i++) {
      const body = chapters[i].body;
      await dbRun('INSERT INTO book_chapters(book_id,idx,title,body,chars,page_count) VALUES(?,?,?,?,?,?)',
        book.id, i, chapters[i].title, body, body.length, chapterPageCount(body.split('\n\n')));
    }
  });
  const totalChars = chapters.reduce((s, c) => s + c.body.length, 0);
  console.log(`Texto em domínio público importado do repositório: ${book.title} (${chapters.length} capítulos, ${totalChars} caracteres, fonte: ${cfg.source_label})`);
  return await dbGet('SELECT * FROM book_texts WHERE book_id=?', book.id);
}
const bookTextInFlight = new Map();
async function ensureBookText(book) {
  const cfg = pdConfig(book);
  if (!cfg) return null;
  const existing = await dbGet('SELECT * FROM book_texts WHERE book_id=?', book.id);
  if (existing && existing.chapter_count > 0) return existing;
  if (bookTextInFlight.has(book.id)) return bookTextInFlight.get(book.id);
  const job = (async () => {
    let lastErr = null;
    /* Obras com texto embutido no repositório: importa dele (capítulos
       e títulos fiéis à fonte), sem baixar nada. As urls ficam só como
       reserva se o arquivo embutido faltar. */
    if (cfg.bundled) {
      try {
        const imported = await importBundledBookText(book, cfg);
        if (imported && imported.chapter_count > 0) return imported;
      } catch (e) { lastErr = e; }
    }
    for (const url of cfg.urls || []) {
      try {
        const r = await fetch(url, { redirect: 'follow',
          headers: { 'User-Agent': 'Biblibooks/1.1 (leitura em dominio publico)' },
          signal: AbortSignal.timeout(45000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const raw = await r.text();
        if (raw.length < 15000) throw new Error('texto curto demais (' + raw.length + ' caracteres)');
        const chapters = splitChapters(raw, cfg);
        const totalChars = chapters.reduce((s, c) => s + c.paras.join(' ').length, 0);
        if (chapters.length < 2 || totalChars < 12000) throw new Error('não foi possível dividir em capítulos');
        await dbTransaction(async () => {
          await dbRun('DELETE FROM book_chapters WHERE book_id=?', book.id);
          await dbRun(`INSERT INTO book_texts(book_id,isbn,lang,source_label,source_url,note,chapter_count)
            VALUES(?,?,?,?,?,?,?) ON CONFLICT(book_id) DO UPDATE SET isbn=excluded.isbn,lang=excluded.lang,
            source_label=excluded.source_label,source_url=excluded.source_url,note=excluded.note,
            chapter_count=excluded.chapter_count,fetched_at=datetime('now')`,
            book.id, book.isbn, cfg.lang, cfg.source_label, cfg.source_url, cfg.note || '', chapters.length);
          for (let i = 0; i < chapters.length; i++) {
            const body = chapters[i].paras.join('\n\n');
            await dbRun('INSERT INTO book_chapters(book_id,idx,title,body,chars,page_count) VALUES(?,?,?,?,?,?)',
              book.id, i, chapters[i].title.slice(0, 180), body, body.length, chapterPageCount(chapters[i].paras));
          }
        });
        console.log(`Texto em domínio público guardado: ${book.title} (${chapters.length} capítulos, ${totalChars} caracteres, fonte: ${cfg.source_label})`);
        return await dbGet('SELECT * FROM book_texts WHERE book_id=?', book.id);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('fonte indisponível');
  })();
  bookTextInFlight.set(book.id, job);
  try { return await job; } finally { bookTextInFlight.delete(book.id); }
}
/* Baixa os textos que faltam logo após subir, um de cada vez e sem
   bloquear o site; o que já está no banco não baixa de novo. */
async function prefetchPublicDomainTexts() {
  try {
    const books = await dbAll('SELECT * FROM books ORDER BY id');
    for (const b of books) {
      if (!pdConfig(b)) continue;
      const have = await dbGet('SELECT chapter_count FROM book_texts WHERE book_id=?', b.id);
      if (have && have.chapter_count > 0) continue;
      try { await ensureBookText(b); }
      catch (e) { console.error(`Texto em domínio público pendente (${b.title}):`, e.message); }
      await new Promise(r => setTimeout(r, 800));
    }
  } catch (e) { console.error('Pré-carga de textos em domínio público falhou:', e.message); }
}

/* ---------- clássicos brasileiros da v60 (mais leitura em português) ----------
   8 obras em domínio público com texto completo embutido (textos/).
   O seed() só insere em tabela vazia, então a entrada em produção é
   esta migração por ISBN, rodada em todo boot e idempotente:
   - livro que falta é inserido; o que já existe tem só os dados do
     catálogo oficial atualizados (capa/sinopse/classificação), sem
     tocar em biblioteca, diário, posições ou qualquer dado de usuário;
   - o texto é importado se faltar ou se a contagem de capítulos
     divergir da fonte embutida; rodar de novo não duplica nada.
   ISBN = edição brasileira atual (chave de casamento, como nos 12
   textos anteriores), capa oficial dessa edição conferida uma a uma.
   Páginas estimadas das palavras do texto (÷ ~250), como no staging. */
const NEW_CLASSICS = [
  { isbn: '9788525406682', title: 'Quincas Borba', author: 'Machado de Assis', genre: 'Romance',
    pages: 302, year: 1891, publisher: 'L&PM', age_rating: 'Livre', triggers: 'loucura, exploração social',
    synopsis: 'Rubião, ex-professor do interior, herda a fortuna e o cachorro do filósofo Quincas Borba e se muda para o Rio de Janeiro, onde o casal Palha o envolve em negócios e no amor por Sofia. A ascensão vira exploração, ciúme e loucura, sob a filosofia do “ao vencedor, as batatas”.' },
  { isbn: '9788534234764', title: 'Helena', author: 'Machado de Assis', genre: 'Romance',
    pages: 223, year: 1876, publisher: 'IBEP', age_rating: 'Livre', triggers: '',
    synopsis: 'Ao morrer, o conselheiro Vale reconhece em testamento uma filha, Helena, que passa a viver com a família no Rio Comprido e desperta o amor de Estácio, o filho legítimo. Um segredo sobre a origem dela ameaça o romance e a honra da casa.' },
  { isbn: '9788563560148', title: 'Papéis Avulsos', author: 'Machado de Assis', genre: 'Contos',
    pages: 214, year: 1882, publisher: 'Penguin-Companhia', age_rating: 'Livre', triggers: 'loucura, sátira social',
    synopsis: 'Doze contos, incluindo “O Alienista” (o Dr. Simão Bacamarte interna a cidade de Itaguaí na Casa Verde), “Teoria do Medalhão”, “O Espelho” e “A Sereníssima República”. Sátira da ciência, da vaidade e da política do Segundo Reinado.' },
  { isbn: '9788525406750', title: 'Senhora', author: 'José de Alencar', genre: 'Romance',
    pages: 308, year: 1875, publisher: 'L&PM', age_rating: 'Livre', triggers: '',
    synopsis: 'Aurélia Camargo, moça pobre rejeitada por Fernando Seixas, herda uma fortuna e “compra” o casamento com ele por cem contos de réis, invertendo a relação de poder entre os dois. Em quatro partes (O Preço, Quitação, Posse, Resgate), o contrato vira disputa de orgulho e amor.' },
  { isbn: '9788508154210', title: 'A Moreninha', author: 'Joaquim Manuel de Macedo', genre: 'Romance',
    pages: 191, year: 1844, publisher: 'Ática', age_rating: 'Livre', triggers: '',
    synopsis: 'Augusto, estudante de medicina que se diz incapaz de amar por mais de quinze dias, aposta com os amigos e se apaixona por Carolina, a travessa “moreninha”, durante um fim de semana na ilha da avó dela. O primeiro best-seller brasileiro.' },
  { isbn: '9788582850343', title: 'O Cortiço', author: 'Aluísio Azevedo', genre: 'Romance',
    pages: 318, year: 1890, publisher: 'Penguin-Companhia', age_rating: '18',
    triggers: 'violência, sexualidade, exploração social',
    synopsis: 'João Romão, vendeiro português ambicioso, constrói um cortiço no Rio e enriquece explorando os moradores, enquanto o ambiente mistura trabalhadores, lavadeiras, capoeiras e o vizinho Miranda. Romance naturalista em que o cortiço vira personagem coletiva, entre desejo, violência e determinismo social.' },
  { isbn: '9788574806686', title: 'O Guarani', author: 'José de Alencar', genre: 'Romance',
    pages: 434, year: 1857, publisher: 'Ateliê Editorial', age_rating: 'Livre', triggers: 'violência (batalhas)',
    synopsis: 'Em 1604, o índio goitacá Peri serve com devoção absoluta a Cecília, filha do fidalgo português D. Antônio de Mariz, numa casa-fortaleza cercada pela mata. Traição de Loredano, ataque dos aimorés e a catástrofe final testam essa lealdade.' },
  { isbn: '9788502067196', title: 'Triste Fim de Policarpo Quaresma', author: 'Lima Barreto', genre: 'Romance',
    pages: 262, year: 1915, publisher: 'Saraiva', age_rating: 'Livre', triggers: 'violência política, desilusão',
    synopsis: 'O major Policarpo Quaresma, funcionário público patriota e idealista, tenta reformar o Brasil pelo tupi-guarani, pela agricultura e, por fim, alistando-se na Revolta da Armada ao lado de Floriano Peixoto. Cada projeto esbarra na burocracia, no interesse e na violência do poder.' },
];
async function migrateNewClassics() {
  for (const c of NEW_CLASSICS) {
    /* Livro excluído pelo ADM não volta na migração do boot. */
    if (await dbGet('SELECT id FROM deleted_books WHERE isbn=?', c.isbn)) continue;
    const existing = await dbGet('SELECT * FROM books WHERE isbn=?', c.isbn);
    let book;
    if (!existing) {
      const info = await dbRun(`INSERT INTO books(title,author,synopsis,genre,pages,year,isbn,cover_url,publisher,age_rating,triggers)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`, c.title, c.author, c.synopsis, c.genre, c.pages, c.year,
        c.isbn, seedCover(c.isbn), c.publisher, c.age_rating, c.triggers);
      book = await dbGet('SELECT * FROM books WHERE id=?', Number(info.lastInsertRowid));
      console.log(`Catálogo: clássico acrescentado — ${c.title} (${c.author})`);
    } else {
      /* Só os dados do catálogo oficial; nunca apaga nem altera dados
         de usuários ligados ao livro (biblioteca, diário, posição). */
      /* classificação e avisos editados pelo admin não voltam ao
         padrão do catálogo a cada boot (v75) */
      await dbRun(`UPDATE books SET title=?,author=?,synopsis=?,genre=?,pages=?,year=?,
        cover_url=?,publisher=?,
        age_rating=CASE WHEN age_rating IS NULL OR age_rating='' THEN ? ELSE age_rating END,
        triggers=CASE WHEN triggers IS NULL THEN ? ELSE triggers END WHERE id=?`,
        c.title, c.author, c.synopsis, c.genre, c.pages, c.year,
        seedCover(c.isbn), c.publisher, c.age_rating, c.triggers, existing.id);
      book = await dbGet('SELECT * FROM books WHERE id=?', existing.id);
    }
    const cfg = pdConfig(book);
    if (!cfg || !cfg.bundled) continue;
    const data = loadBundledText(cfg.bundled);
    if (!data) continue;
    const have = await dbGet('SELECT chapter_count FROM book_texts WHERE book_id=?', book.id);
    const stored = have ? (await dbGet('SELECT COUNT(*) c FROM book_chapters WHERE book_id=?', book.id)).c : 0;
    if (!have || have.chapter_count !== data.capitulos.length || stored !== data.capitulos.length)
      await importBundledBookText(book, cfg);
  }
}

/* Humor/temas dos livros com texto completo, para a recomendação por
   tempo+humor. Metadados reais do catálogo/staging (gênero, temas e
   tom de cada obra); o tempo vem da contagem real de caracteres dos
   capítulos guardados, nunca de chute sobre o conteúdo. */
const READING_MOODS = {
  '9788572322648': { moods: ['profundo', 'emocionante'], themes: 'ciúme, memória, ironia' }, // Dom Casmurro
  '9788572322556': { moods: ['engracado', 'profundo'], themes: 'ironia, vaidade, morte' }, // Memórias Póstumas
  '9788572322624': { moods: ['emocionante', 'aventura'], themes: 'amor, natureza, lenda' }, // Iracema
  '9788503009494': { moods: ['profundo', 'emocionante'], themes: 'seca, família, dignidade' }, // Vidas Secas
  '9788525406682': { moods: ['profundo', 'engracado'], themes: 'ambição, loucura, ironia' }, // Quincas Borba
  '9788534234764': { moods: ['emocionante', 'leve'], themes: 'amor impossível, segredo de família' }, // Helena
  '9788563560148': { moods: ['engracado', 'profundo', 'leve'], themes: 'sátira, loucura e razão, vaidade' }, // Papéis Avulsos
  '9788525406750': { moods: ['emocionante', 'leve'], themes: 'dinheiro e casamento, orgulho, amor' }, // Senhora
  '9788508154210': { moods: ['leve', 'engracado', 'emocionante'], themes: 'amor juvenil, aposta, costumes da Corte' }, // A Moreninha
  '9788582850343': { moods: ['profundo', 'emocionante'], themes: 'ambição, exploração, cidade' }, // O Cortiço
  '9788574806686': { moods: ['aventura', 'emocionante'], themes: 'honra, natureza brasileira, lealdade' }, // O Guarani
  '9788502067196': { moods: ['profundo', 'engracado'], themes: 'nacionalismo, burocracia, desilusão' }, // Policarpo Quaresma
  '9788535914842': { moods: ['profundo', 'emocionante'], themes: 'vigilância, poder, liberdade' }, // 1984 (inglês)
  '9788572328824': { moods: ['leve', 'emocionante', 'engracado'], themes: 'orgulho, preconceito, amor' }, // Orgulho e Preconceito (inglês)
  '9788522005231': { moods: ['leve', 'profundo'], themes: 'amizade, infância, imaginação' }, // O Pequeno Príncipe (francês)
  '9788573265368': { moods: ['profundo', 'emocionante'], themes: 'culpa, crime, redenção' }, // Crime e Castigo (inglês)
  '9788594541475': { moods: ['emocionante', 'aventura'], themes: 'terror, vampiro, mistério' }, // Drácula (inglês)
  '9788525056101': { moods: ['leve', 'engracado', 'aventura'], themes: 'absurdo, imaginação, infância' }, // Alice (inglês)
  '9788572328381': { moods: ['aventura', 'emocionante'], themes: 'mistério, investigação' }, // Um Estudo em Vermelho (inglês)
  '9788572328411': { moods: ['emocionante', 'profundo'], themes: 'amor obsessivo, vingança' }, // O Morro dos Ventos Uivantes (inglês)
};
const MOOD_LABELS = { leve: 'leve', emocionante: 'emocionante', engracado: 'engraçado',
  profundo: 'profundo', aventura: 'aventura' };
/* Estimativa honesta a partir dos caracteres reais do capítulo:
   ~5,8 caracteres por palavra (com espaço) e 200 palavras/minuto,
   a mesma base das estimativas do staging. */
const estWords = chars => Math.max(1, Math.round((chars || 0) / 5.8));
const estMinutes = chars => Math.max(1, Math.round(estWords(chars) / 200));

/* ---------- chat organizado + notificações (v64) ----------
   - messages.client_msg_id: id gerado no aparelho de quem envia.
     Reenviar o mesmo id (clique duplo, Enter repetido, retry de rede)
     devolve a mensagem que já existe em vez de criar outra — era a
     causa das mensagens duplicadas/triplicadas.
   - conv_members.last_read_id: até onde cada pessoa leu (não lidas).
   - notifications ganha kind/actor_id/conv_id para o aviso na tela
     mostrar foto/nome de quem mandou e abrir a conversa certa.
   - push_subscriptions + app_settings: Web Push (notificação na
     barra do PC/celular) sem serviço pago; as chaves VAPID nascem
     uma vez e ficam no banco permanente — se ficassem em arquivo do
     Render, cada deploy trocaria as chaves e quebraria as assinaturas.
   A limpeza das duplicatas antigas roda só na migração (primeiro
   boot da v64), com critério conservador e cópia de segurança. */
async function migrateChatAndPush() {
  let firstRun = false;
  try { await dbRun("ALTER TABLE messages ADD COLUMN client_msg_id TEXT DEFAULT ''"); firstRun = true; } catch {}
  try { await dbRun('ALTER TABLE conv_members ADD COLUMN last_read_id INTEGER DEFAULT 0'); } catch {}
  for (const col of ["kind TEXT DEFAULT 'sistema'", 'actor_id INTEGER', 'conv_id INTEGER']) {
    try { await dbRun(`ALTER TABLE notifications ADD COLUMN ${col}`); } catch {}
  }
  await dbExec(`CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY, value TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS push_subscriptions(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')));`);
  await dbRun(`CREATE UNIQUE INDEX IF NOT EXISTS messages_client_msg_idx
    ON messages(conv_id,user_id,client_msg_id) WHERE client_msg_id<>''`);
  if (!firstRun) return;
  /* Duplicatas já existentes: só apaga cópias idênticas (mesma
     conversa, mesmo remetente, mesmo texto) criadas a até 10s da
     mensagem mantida — o padrão do clique duplo/Enter repetido.
     Repetição legítima em outro horário fica. As removidas vão
     para messages_dup_backup_v64 antes de apagar (reversível). */
  const rows = await dbAll('SELECT id,conv_id,user_id,text,created_at FROM messages ORDER BY conv_id,id');
  const parseTs = s => Date.parse(String(s || '').replace(' ', 'T') + 'Z') || 0;
  const keptByKey = new Map(); const dupIds = [];
  for (const m of rows) {
    const key = m.conv_id + '|' + m.user_id + '|' + m.text;
    const kept = keptByKey.get(key);
    if (kept && Math.abs(parseTs(m.created_at) - parseTs(kept.created_at)) <= 10000) dupIds.push(m.id);
    else keptByKey.set(key, m);
  }
  if (dupIds.length) {
    await dbExec(`CREATE TABLE IF NOT EXISTS messages_dup_backup_v64(
      id INTEGER, conv_id INTEGER, user_id INTEGER, text TEXT, created_at TEXT,
      removed_at TEXT DEFAULT (datetime('now')))`);
    for (let i = 0; i < dupIds.length; i += 200) {
      const chunk = dupIds.slice(i, i + 200);
      const marks = chunk.map(() => '?').join(',');
      await dbRun(`INSERT INTO messages_dup_backup_v64(id,conv_id,user_id,text,created_at)
        SELECT id,conv_id,user_id,text,created_at FROM messages WHERE id IN (${marks})`, ...chunk);
      await dbRun(`DELETE FROM messages WHERE id IN (${marks})`, ...chunk);
    }
  }
  console.log(`Chat v64: ${dupIds.length} mensagem(ns) duplicada(s) antiga(s) removida(s) (cópia em messages_dup_backup_v64).`);
}

/* Moderação (v65): feed só do admin; o resto do conteúdo público
   criado por usuário entra pendente até o admin aprovar. Conteúdo
   antigo ganha 'aprovado' pelo padrão da coluna (não volta à fila). */
async function migrateModeration() {
  for (const t of ['books','comments','clubs','club_posts','rooms','room_posts','polls',
                   'map_pins','releases','opportunities','extra_materials','editions',
                   'purchase_links','shelves']) {
    try { await dbRun(`ALTER TABLE ${t} ADD COLUMN mod_status TEXT DEFAULT 'aprovado'`); } catch {}
  }
  try { await dbRun("ALTER TABLE diary ADD COLUMN review_status TEXT DEFAULT 'aprovado'"); } catch {}
  try { await dbRun('ALTER TABLE releases ADD COLUMN created_by INTEGER'); } catch {}
  await dbExec(`CREATE TABLE IF NOT EXISTS message_reactions(
    message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY(message_id,user_id))`);
}

/* ---------- Radar Literário em calendário (v77) ----------
   Categorias fixas do calendário; ninguém publica direto — todo
   envio (inclusive de admin) nasce 'pendente' e só aparece no
   calendário depois da aprovação no painel. Quem pode enviar:
   perfis autor/editora/influenciador (regra que já valia) e admin.
   Estados: pendente/aprovado/recusado/cancelado (cancelado = item
   aprovado retirado do ar pelo admin, sem apagar o histórico).
   radar_history guarda quem aprovou/recusou/editou/cancelou e
   quando (não existia admin_logs; activity_log é genérico).
   Migração idempotente dos itens antigos: categoria fora da lista
   (ex.: 'promoção', vazia) vira 'lançamento', 'evento' vira
   'evento literário' e data vazia/inválida vira a data de criação
   do item. Nada é apagado. */
const RADAR_KINDS = ['lançamento', 'pré-venda', 'e-book gratuito', 'lançamento futuro', 'evento literário'];
const RADAR_ROLES = ['autor', 'editora', 'influenciador'];
function normRadarKind(v) {
  const k = String(v || '').trim().toLowerCase();
  if (k === 'evento') return 'evento literário';
  return RADAR_KINDS.includes(k) ? k : null;
}
function validRadarDate(v, minYear = 2000) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (y < minYear || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) ? m[0] : null;
}
function validHttpUrl(v, max = 500) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s.length > max) return null;
  try {
    const u = new URL(s);
    return (u.protocol === 'http:' || u.protocol === 'https:') ? s : null;
  } catch { return null; }
}
/* Validação completa do formulário do Radar (servidor impõe).
   Obrigatórios: título, autor/organizador, categoria, data e
   sinopse/descrição. Capa (URL http(s) ou upload em data URL
   reduzido no aparelho), editora/assessoria, link e material de
   divulgação são opcionais; link/capa, quando vêm, precisam ser
   http(s) válidos. */
function validateRadarPayload(body) {
  const title = esc(body.title).trim().slice(0, 200);
  if (!title) return { error: 'Informe o nome do livro (ou do evento).' };
  const author = esc(body.author).trim().slice(0, 160);
  if (!author) return { error: 'Informe o autor (ou o organizador do evento).' };
  const kind = normRadarKind(body.kind);
  if (!kind) return { error: 'Escolha uma categoria válida do Radar.' };
  const release_date = validRadarDate(body.release_date);
  if (!release_date) return { error: 'Informe uma data válida (lançamento, início da pré-venda ou do evento).' };
  const description = esc(body.description).trim().slice(0, 3000);
  if (!description) return { error: 'Escreva a sinopse (ou a descrição do evento).' };
  const link = validHttpUrl(body.link);
  if (link === null) return { error: 'O link de compra/acesso precisa começar com http:// ou https://.' };
  const publisher = esc(body.publisher).trim().slice(0, 160);
  const promo_material = esc(body.promo_material).trim().slice(0, 2000);
  let cover_url = String(body.cover_url || '').trim();
  if (cover_url) {
    if (/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(cover_url)) {
      if (cover_url.length > 800000)
        return { error: 'A capa enviada ficou grande demais. Tente uma imagem menor.' };
    } else {
      const u = validHttpUrl(cover_url);
      if (u === null) return { error: 'A capa precisa ser uma URL http(s) válida ou uma imagem enviada do aparelho.' };
      cover_url = u;
    }
  }
  return { fields: { title, author, kind, release_date, description, link, publisher, promo_material, cover_url } };
}
async function recordRadarHistory(releaseId, actorId, action, note = '') {
  try {
    await dbRun('INSERT INTO radar_history(release_id,actor_id,action,note) VALUES(?,?,?,?)',
      releaseId, actorId || null, action, String(note || '').slice(0, 500));
  } catch (e) { console.error('radar_history:', e.message); }
}
async function migrateRadarV77() {
  for (const col of ["cover_url TEXT DEFAULT ''", "publisher TEXT DEFAULT ''",
                     "promo_material TEXT DEFAULT ''", 'decided_by INTEGER',
                     "decided_at TEXT DEFAULT ''", "decision_note TEXT DEFAULT ''"]) {
    try { await dbRun(`ALTER TABLE releases ADD COLUMN ${col}`); } catch {}
  }
  await dbExec(`CREATE TABLE IF NOT EXISTS radar_history(id INTEGER PRIMARY KEY AUTOINCREMENT,
    release_id INTEGER, actor_id INTEGER, action TEXT NOT NULL, note TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')))`);
  try { await dbRun('CREATE INDEX IF NOT EXISTS idx_releases_radar ON releases(mod_status, release_date)'); } catch {}
  try { await dbRun('CREATE INDEX IF NOT EXISTS idx_radar_history_release ON radar_history(release_id, id)'); } catch {}
  const rows = await dbAll('SELECT id,kind,release_date,created_at FROM releases');
  let fixed = 0;
  for (const r of rows) {
    const kind = normRadarKind(r.kind) || 'lançamento';
    let date = validRadarDate(r.release_date, 1900);
    if (!date) date = validRadarDate(String(r.created_at || '').slice(0, 10), 1900)
      || new Date().toISOString().slice(0, 10);
    if (kind !== r.kind || date !== r.release_date) {
      await dbRun('UPDATE releases SET kind=?,release_date=? WHERE id=?', kind, date, r.id);
      fixed++;
    }
  }
  if (fixed) console.log(`Radar v77: ${fixed} item(ns) antigo(s) normalizado(s) (categoria/data padrão, sem apagar nada).`);
}


/* ---------- Clubes de Leitura completos (v78) ----------
   Reaproveita clubs/club_members/club_posts sem apagar nada:
   - clubs ganha regras e privacidade (público = entrada direta;
     privado = entrada só com aprovação de admin do clube).
   - club_members ganha papel (membro/moderador/admin; o criador é
     clubs.owner_id e nunca pode ser removido/rebaixado por outro).
   - club_posts vira o chat só de texto do clube: resposta, livro
     compartilhado, comunicado, spoiler, fixada, client_msg_id
     (idempotência, mesmo padrão do chat privado) e exclusão suave
     (o texto some; respostas antigas mostram "mensagem removida").
   - Novas tabelas: solicitações de entrada, biblioteca coletiva
     (club_books: atual/próximas/já lidos), progresso individual +
     histórico, cronograma por leitura (metas/discussões/encontros),
     votações (um voto por membro, pode trocar enquanto aberta;
     resultado parcial visível para quem pode ver as votações) e
     reações do chat do clube.
   - Leitura atual antiga (clubs.current_book_id) é migrada para
     club_books como 'atual' e os dois campos ficam sincronizados.
   - Chat é só para membros (e admin da plataforma moderando):
     mensagem de membro entra direto, como no chat privado, e a
     moderação é dos admins/moderadores do clube + denúncia para
     a plataforma. Clube novo de usuário comum continua nascendo
     pendente de aprovação da plataforma, como já era. */
async function migrateClubsV78() {
  for (const col of ["rules TEXT DEFAULT ''", "privacy TEXT DEFAULT 'publico'",
                     "updated_at TEXT DEFAULT ''"]) {
    try { await dbRun(`ALTER TABLE clubs ADD COLUMN ${col}`); } catch {}
  }
  for (const col of ["role TEXT DEFAULT 'membro'", "joined_at TEXT DEFAULT ''"]) {
    try { await dbRun(`ALTER TABLE club_members ADD COLUMN ${col}`); } catch {}
  }
  for (const col of ['reply_to_id INTEGER', 'book_id INTEGER', 'club_book_id INTEGER',
                     "kind TEXT DEFAULT 'mensagem'", 'is_spoiler INTEGER DEFAULT 0',
                     'is_pinned INTEGER DEFAULT 0', 'pinned_by INTEGER',
                     "pinned_at TEXT DEFAULT ''", "client_msg_id TEXT DEFAULT ''",
                     'is_deleted INTEGER DEFAULT 0', 'deleted_by INTEGER']) {
    try { await dbRun(`ALTER TABLE club_posts ADD COLUMN ${col}`); } catch {}
  }
  await dbExec(`
CREATE TABLE IF NOT EXISTS club_join_requests(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pendente', message TEXT DEFAULT '',
  decided_by INTEGER, decided_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')), UNIQUE(club_id,user_id));
CREATE TABLE IF NOT EXISTS club_books(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'proxima', scheduled_date TEXT DEFAULT '',
  start_date TEXT DEFAULT '', end_date TEXT DEFAULT '',
  total_chapters INTEGER DEFAULT 0, sort_order INTEGER DEFAULT 0,
  added_by INTEGER, started_at TEXT DEFAULT '', finished_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')), UNIQUE(club_id,book_id));
CREATE TABLE IF NOT EXISTS club_progress(
  club_book_id INTEGER NOT NULL REFERENCES club_books(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pages_read INTEGER DEFAULT 0, chapters_read INTEGER DEFAULT 0,
  percent INTEGER DEFAULT 0, status TEXT DEFAULT 'nao-iniciado',
  started_at TEXT DEFAULT '', finished_at TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(club_book_id,user_id));
CREATE TABLE IF NOT EXISTS club_progress_history(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_book_id INTEGER NOT NULL REFERENCES club_books(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pages_read INTEGER DEFAULT 0, chapters_read INTEGER DEFAULT 0,
  percent INTEGER DEFAULT 0, status TEXT DEFAULT 'nao-iniciado',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS club_goals(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  club_book_id INTEGER NOT NULL REFERENCES club_books(id) ON DELETE CASCADE,
  kind TEXT DEFAULT 'meta', title TEXT NOT NULL, description TEXT DEFAULT '',
  range_text TEXT DEFAULT '', due_date TEXT DEFAULT '', starts_at TEXT DEFAULT '',
  link TEXT DEFAULT '', sort_order INTEGER DEFAULT 0, created_by INTEGER,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS club_polls(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT DEFAULT '', kind TEXT DEFAULT 'texto',
  status TEXT DEFAULT 'aberta', created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ends_at TEXT DEFAULT '', closed_at TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS club_poll_options(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL REFERENCES club_polls(id) ON DELETE CASCADE,
  label TEXT NOT NULL, book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
  sort_order INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS club_poll_votes(
  poll_id INTEGER NOT NULL REFERENCES club_polls(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_id INTEGER NOT NULL REFERENCES club_poll_options(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(poll_id,user_id));
CREATE TABLE IF NOT EXISTS club_post_reactions(
  post_id INTEGER NOT NULL REFERENCES club_posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY(post_id,user_id));`);
  for (const idx of [
    'CREATE INDEX IF NOT EXISTS idx_club_posts_club ON club_posts(club_id, id)',
    'CREATE INDEX IF NOT EXISTS idx_club_posts_pinned ON club_posts(club_id, is_pinned)',
    'CREATE INDEX IF NOT EXISTS idx_club_posts_book ON club_posts(club_book_id, id)',
    `CREATE UNIQUE INDEX IF NOT EXISTS club_posts_client_msg_idx
       ON club_posts(club_id,user_id,client_msg_id) WHERE client_msg_id<>''`,
    'CREATE INDEX IF NOT EXISTS idx_club_requests ON club_join_requests(club_id, status)',
    'CREATE INDEX IF NOT EXISTS idx_club_books_club ON club_books(club_id, status)',
    'CREATE INDEX IF NOT EXISTS idx_club_progress_book ON club_progress(club_book_id)',
    'CREATE INDEX IF NOT EXISTS idx_club_goals_book ON club_goals(club_book_id, due_date)',
    'CREATE INDEX IF NOT EXISTS idx_club_polls_club ON club_polls(club_id, status)',
    'CREATE INDEX IF NOT EXISTS idx_club_poll_options ON club_poll_options(poll_id)',
    'CREATE INDEX IF NOT EXISTS idx_club_poll_votes ON club_poll_votes(poll_id)',
  ]) { try { await dbRun(idx); } catch {} }
  await dbRun("UPDATE clubs SET privacy='publico' WHERE privacy IS NULL OR privacy=''");
  await dbRun("UPDATE clubs SET rules='' WHERE rules IS NULL");
  await dbRun("UPDATE club_members SET role='membro' WHERE role IS NULL OR role=''");
  await dbRun("UPDATE club_posts SET kind='mensagem' WHERE kind IS NULL OR kind=''");
  /* criador sempre é membro admin do próprio clube */
  await dbRun(`INSERT OR IGNORE INTO club_members(club_id,user_id,role)
    SELECT id, owner_id, 'admin' FROM clubs`);
  await dbRun(`UPDATE club_members SET role='admin' WHERE EXISTS
    (SELECT 1 FROM clubs c WHERE c.id=club_members.club_id AND c.owner_id=club_members.user_id)`);
  /* leitura atual antiga entra na biblioteca coletiva */
  await dbRun(`INSERT OR IGNORE INTO club_books(club_id,book_id,status,added_by,started_at)
    SELECT c.id, c.current_book_id, 'atual', c.owner_id, datetime('now') FROM clubs c
    WHERE c.current_book_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM books b WHERE b.id=c.current_book_id)`);
}

/* Índices das consultas quentes (v66): sem eles, cada tela varria as
   tabelas inteiras no Postgres. IF NOT EXISTS = seguro a cada boot. */
const INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_diary_book ON diary(book_id);
CREATE INDEX IF NOT EXISTS idx_diary_user ON diary(user_id);
CREATE INDEX IF NOT EXISTS idx_library_book ON library(book_id);
CREATE INDEX IF NOT EXISTS idx_likes_post ON likes(post_id);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conv_id, id);
CREATE INDEX IF NOT EXISTS idx_conv_members_user ON conv_members(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_followed ON follows(followed_id);
CREATE INDEX IF NOT EXISTS idx_blocks_blocker ON blocks(blocker_id);
CREATE INDEX IF NOT EXISTS idx_shelf_books_shelf ON shelf_books(shelf_id);
CREATE INDEX IF NOT EXISTS idx_shelves_user ON shelves(user_id);
CREATE INDEX IF NOT EXISTS idx_club_members_user ON club_members(user_id);
CREATE INDEX IF NOT EXISTS idx_club_members_club ON club_members(club_id);
CREATE INDEX IF NOT EXISTS idx_room_members_user ON room_members(user_id);
CREATE INDEX IF NOT EXISTS idx_chapter_reads_user ON chapter_reads(user_id);
CREATE INDEX IF NOT EXISTS idx_user_companions_user ON user_companions(user_id);
CREATE INDEX IF NOT EXISTS idx_reading_positions_user ON reading_positions(user_id);
CREATE INDEX IF NOT EXISTS idx_books_mod ON books(mod_status);
CREATE INDEX IF NOT EXISTS idx_gallery_book_status ON gallery(book_id, status);
CREATE INDEX IF NOT EXISTS idx_gallery_status ON gallery(status, id);
`;
/* Admins-chefe (v67): Kauan (@kauanls) e Yana (@bibliverso) são os
   chefes permanentes — ninguém tira o admin deles, nem outro chefe,
   nem eles mesmos (trava na rota admin/users). A migração roda uma
   única vez, quando a coluna nasce: marca os dois como chefes e
   promove a Yana a admin. Admin comum pode promover/remover admin
   comum, mas nunca vira chefe pela API. */
async function migrateChiefAdmins() {
  let firstRun = false;
  try { await dbRun('ALTER TABLE users ADD COLUMN is_chief_admin INTEGER DEFAULT 0'); firstRun = true; } catch {}
  if (!firstRun) return;
  await dbRun(`UPDATE users SET is_admin=1, is_chief_admin=1
    WHERE username IN ('kauanls','bibliverso')`);
  const chiefs = await dbAll(
    'SELECT name,username FROM users WHERE is_chief_admin=1 ORDER BY id');
  console.log('Admins-chefe v67:', chiefs.map(c => `${c.name} (@${c.username})`).join(', ') || 'nenhum encontrado');
}
/* Selos de perfil (v74): Fundador para TODOS que já existem na
   publicação, uma única vez. A coluna nasce NULL nos antigos e a
   migração marca 1 só nesse primeiro boot; cadastro novo grava 0
   explicitamente, então reiniciar o servidor nunca transforma
   usuário novo em fundador. Verificado nasce 0 para todo mundo e
   só admin coloca/tira pela rota do painel. */
async function migrateProfileBadges() {
  let firstRun = false;
  try { await dbRun('ALTER TABLE users ADD COLUMN is_founder INTEGER'); firstRun = true; } catch {}
  try { await dbRun('ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 0'); } catch {}
  if (firstRun) {
    const r = await dbRun('UPDATE users SET is_founder=1 WHERE is_founder IS NULL');
    console.log('Selos v74: fundadores marcados:', r.changes ?? '?');
  }
  await dbRun('UPDATE users SET is_verified=0 WHERE is_verified IS NULL');
}
/* Formato do livro (v72): físico (padrão, catálogo antigo) ou e-book.
   O ISBN identifica a edição: importar o mesmo ISBN em outro formato
   vira uma edição daquele formato no livro existente, sem duplicar. */
const BOOK_FORMATS = ['físico', 'e-book'];
const normBookFormat = v => {
  const f = String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (f === 'e-book' || f === 'ebook') return 'e-book';
  if (f === 'fisico' || f === '') return 'físico';
  return null;
};
async function migrateBookFormat() {
  try { await dbRun("ALTER TABLE books ADD COLUMN format TEXT DEFAULT 'físico'"); } catch {}
  try { await dbRun("ALTER TABLE books ADD COLUMN asin TEXT DEFAULT ''"); } catch {}
  try { await dbRun("ALTER TABLE editions ADD COLUMN asin TEXT DEFAULT ''"); } catch {}
  await dbRun("UPDATE books SET format='físico' WHERE format IS NULL OR format=''");
  await dbRun("UPDATE editions SET format='físico' WHERE format IS NULL OR format=''");
}
/* ASIN do Kindle (e-book Amazon): 10 caracteres começando com B.
   Aceita colar o link da Amazon e extrai de /dp/<ASIN> ou
   /gp/product/<ASIN>. Vazio = sem ASIN; inválido = null. */
const normAsin = v => {
  let a = String(v || '').trim();
  if (!a) return '';
  const m = a.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Za-z0-9]{10})(?:[/?#]|$)/);
  if (m) a = m[1];
  a = a.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^B[0-9A-Z]{9}$/.test(a) ? a : null;
};
const asinCoverCandidate = asin =>
  `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_.jpg`;
/* Capa original pelo ASIN, validada de verdade (2026-12-22, ASIN
   B0G26ZDT1J: JPEG 349x500, ~30 KB). ASIN sem capa devolve um GIF
   1x1 de 43 bytes — por isso só aceita imagem de verdade, com
   content-type de foto e tamanho mínimo; senão, sem capa (manual). */
async function fetchAsinCover(asin) {
  if (!asin) return '';
  try {
    const r = await fetch(asinCoverCandidate(asin), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return '';
    const type = String(r.headers.get('content-type') || '');
    if (!/^image\/(jpeg|png|webp)/.test(type)) return '';
    const buf = await r.arrayBuffer();
    return buf.byteLength > 2000 ? asinCoverCandidate(asin) : '';
  } catch { return ''; }
}
/* Importar só pelo ASIN: título/autor da página pública da Amazon
   (best-effort; se a Amazon bloquear, o cadastro manual em Explorar
   com título/autor + ASIN continua valendo, com capa automática). */
/* Sinopse automática (v74): descrição da fonte (Open Library /
   Amazon), limpa de HTML/entidades e limitada sem cortar no meio
   de uma frase. Sem descrição na fonte = sem sinopse inventada. */
function cleanSynopsis(raw, max = 1800) {
  let t = String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
  t = t.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (sentence > max * 0.55) return cut.slice(0, sentence + 1).trim();
  return cut.slice(0, cut.lastIndexOf(' ')).trim() + '…';
}
const synopsisOf = d => cleanSynopsis(typeof d?.description === 'string'
  ? d.description : d?.description?.value || '');
/* Open Library: descrição da edição; se não tiver, a da obra. */
async function fetchOpenLibrarySynopsis(isbn, editionData) {
  const own = synopsisOf(editionData);
  if (own) return own;
  try {
    let data = editionData;
    if (!data) {
      const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`,
        { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return '';
      data = await r.json();
      const s = synopsisOf(data);
      if (s) return s;
    }
    const workKey = data.works?.[0]?.key;
    if (!workKey) return '';
    const wr = await fetch(`https://openlibrary.org${workKey}.json`,
      { signal: AbortSignal.timeout(8000) });
    if (!wr.ok) return '';
    return synopsisOf(await wr.json());
  } catch { return ''; }
}
/* Preenche a sinopse só se estiver vazia — nunca sobrescreve uma
   existente (nem por vazia, nem por outra da fonte). */
async function fillSynopsisIfEmpty(book, synopsis) {
  if (!book || String(book.synopsis || '').trim() || !synopsis) return false;
  await dbRun('UPDATE books SET synopsis=? WHERE id=? AND (synopsis IS NULL OR synopsis=\'\')',
    synopsis, book.id);
  book.synopsis = synopsis;
  return true;
}
async function fetchAmazonBook(asin) {
  try {
    const r = await fetch(`https://www.amazon.com.br/dp/${asin}`, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
        'Accept-Language': 'pt-BR' } });
    if (!r.ok) return null;
    const html = await r.text();
    const clean = t => String(t || '').replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, ' ').trim();
    const title = clean((html.match(/id="productTitle"[^>]*>([^<]+)</) || [])[1]);
    if (!title) return null;
    const author = clean((html.match(/class="author[^"]*"[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/) || [])[1])
      || 'Autor desconhecido';
    /* Sinopse: descrição do produto (best-effort; captcha/bloqueio
       devolve vazio e o livro entra sem sinopse, editável depois). */
    const descHtml = (html.match(/<div[^>]*id="bookDescription_feature_div"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/) || [])[1]
      || (html.match(/<div[^>]*id="productDescription"[^>]*>([\s\S]*?)<\/div>/) || [])[1]
      || (html.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
    const synopsis = cleanSynopsis(descHtml);
    return { title, author, synopsis };
  } catch { return null; }
}

/* ---------- tropes + gatilhos (v75) ----------
   Catálogo padronizado único (catalog_terms: kind 'trope' ou
   'gatilho'), com descrição em português e página própria.
   - Livro tem várias tropes e vários gatilhos (book_tropes /
     book_triggers); só termo APROVADO pode ser vinculado.
   - Autor/editora (e admin) sugerem termo novo: entra 'pendente',
     invisível para leitores e não vinculável, até o admin aprovar
     na fila de moderação (MOD_KINDS trope_suggestion /
     gatilho_suggestion). Sugestão do próprio admin já nasce aprovada.
   - O campo livre antigo books.triggers é migrado sem perder dado:
     cada item separado por vírgula que casa com o catálogo (mapa de
     apelidos abaixo) vira vínculo e sai do texto; o que não casa
     continua no texto e segue exibido como "outros avisos (texto
     livre antigo)" na página do livro. Rodar de novo não duplica.
   - Preferência de ocultação (user_hidden_triggers) é privada:
     filtra busca/Explorar/recomendações no servidor para aquela
     pessoa e nunca aparece em resposta pública nem para terceiros.
   - Trope favoritada (user_favorite_tropes) gera notificação
     interna quando um livro aprovado entra na trope.
   - books.nationality: nacionalidade do autor(a), editável no
     cadastro/edição; os clássicos do catálogo inicial ganham o
     dado factual conhecido por ISBN (só onde estava vazio). */
const TROPE_SEED = [
  ['Enemies to Lovers', 'Personagens que começam como rivais ou inimigos e, ao longo da história, se apaixonam.'],
  ['Fake Dating', 'Um namoro de mentira, combinado por conveniência, que aos poucos vira sentimento de verdade.'],
  ['Friends to Lovers', 'Amigos (muitas vezes melhores amigos) que percebem que o carinho virou amor.'],
  ['Forbidden Love', 'Um amor proibido pelas regras, pela família, pela sociedade ou pelas circunstâncias.'],
  ['Slow Burn', 'A tensão romântica cresce devagar, capítulo a capítulo, até finalmente acontecer.'],
  ['Age Gap', 'Romance entre pessoas com uma diferença de idade significativa.'],
  ['Found Family', 'Personagens que encontram, em amigos e aliados, a família que escolheram.'],
  ['Grumpy x Sunshine', 'Uma pessoa mal-humorada e fechada encontra alguém ensolarado e otimista — e os opostos se atraem.'],
  ['Segunda Chance', 'Um amor do passado ganha uma nova oportunidade de dar certo.'],
  ['Casamento de Conveniência', 'Um casamento arranjado ou por contrato, sem amor no início, que muda com a convivência.'],
  ['Amor à Primeira Vista', 'A paixão acontece logo no primeiro encontro.'],
  ['Triângulo Amoroso', 'Uma pessoa dividida entre dois interesses amorosos.'],
  ['Proximidade Forçada', 'As circunstâncias obrigam os personagens a conviver de perto — mesma casa, viagem, trabalho ou até uma cama só.'],
  ['Ele se Apaixona Primeiro', 'Ele percebe (e muitas vezes demonstra) que está apaixonado bem antes dela.'],
  ['Toque nela e morra', 'O protagonista protetor e possessivo deixa claro: ninguém mexe com ela.'],
  ['Dark Romance', 'Romance sombrio, com temas pesados e relacionamentos intensos ou moralmente cinzentos.'],
  ['Máfia', 'Romance ambientado no mundo do crime organizado, com suas regras e perigos.'],
  ['Romance de Época', 'História de amor ambientada em outra época, com os costumes e limites daquele tempo.'],
  ['Namoro Secreto', 'O relacionamento precisa ficar escondido de todo mundo.'],
  ['Chefe e Funcionária', 'Romance no ambiente de trabalho, entre chefia e equipe.'],
];
const TRIGGER_SEED = [
  ['Violência doméstica', 'Agressões ou controle dentro de casa ou de um relacionamento.'],
  ['Abuso psicológico', 'Manipulação, humilhação, chantagem emocional ou controle mental sobre outra pessoa.'],
  ['Violência sexual', 'Abuso ou agressão de natureza sexual, sem consentimento.'],
  ['Luto', 'Morte de alguém querido e o processo de lidar com a perda.'],
  ['Automutilação', 'Personagem que se machuca de propósito.'],
  ['Suicídio', 'Pensamentos, tentativas ou morte por suicídio.'],
  ['Gravidez', 'Gravidez presente na história, planejada ou não.'],
  ['Drogas', 'Uso, tráfico ou dependência de drogas e outras substâncias.'],
  ['Transtornos alimentares', 'Anorexia, bulimia ou relação adoecida com comida e corpo.'],
  ['Violência física', 'Agressões, brigas, batalhas ou cenas de violência corporal.'],
  ['Abuso infantil', 'Violência ou abuso contra crianças.'],
  ['Morte de animal', 'Um animal querido morre ao longo da história.'],
  ['Doença terminal', 'Doença grave sem cura, com a proximidade da morte presente na narrativa.'],
];
const slugifyTerm = name => String(name || '').trim().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const normText = s => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* Apelidos do campo livre antigo -> slug do catálogo. Só mapeia o
   que casa de verdade; o resto fica preservado no texto livre. */
const LEGACY_TRIGGER_ALIASES = {
  'violencia': 'violencia-fisica',
  'violencia fisica': 'violencia-fisica',
  'violencia (batalhas)': 'violencia-fisica',
  'batalhas': 'violencia-fisica',
  'violencia domestica': 'violencia-domestica',
  'violencia sexual': 'violencia-sexual',
  'abuso psicologico': 'abuso-psicologico',
  'abuso emocional': 'abuso-psicologico',
  'luto': 'luto',
  'automutilacao': 'automutilacao',
  'suicidio': 'suicidio',
  'gravidez': 'gravidez',
  'drogas': 'drogas',
  'transtornos alimentares': 'transtornos-alimentares',
  'transtorno alimentar': 'transtornos-alimentares',
  'abuso infantil': 'abuso-infantil',
  'morte de animal': 'morte-de-animal',
  'doenca terminal': 'doenca-terminal',
};
/* Nacionalidade factual dos autores do catálogo inicial (por ISBN
   da edição brasileira cadastrada); só preenche onde está vazio. */
const SEED_NATIONALITIES = {
  '9788572322648':'brasileira','9788572322556':'brasileira','9788520924429':'brasileira',
  '9788535914064':'brasileira','9788503009494':'brasileira','9788572322624':'brasileira',
  '9788535914842':'britânica','9788572328824':'britânica','9788532511010':'britânica',
  '9788595084742':'britânica','9788595084759':'britânica','9788598078359':'estadunidense',
  '9788579800248':'estadunidense','9788580572264':'estadunidense','9788522005231':'francesa',
  '9788576653721':'brasileira','9788501010836':'colombiana','9788573265368':'russa',
  '9788594541475':'irlandesa','9788525056101':'britânica','9788572328381':'britânica',
  '9788575421133':'estadunidense','9788580573469':'australiana','9788580573018':'estadunidense',
  '9788501112516':'estadunidense','9786580309313':'brasileira','9786558380543':'britânica',
  '9788572328411':'britânica','9788525406682':'brasileira','9788534234764':'brasileira',
  '9788563560148':'brasileira','9788525406750':'brasileira','9788508154210':'brasileira',
  '9788582850343':'brasileira','9788574806686':'brasileira','9788502067196':'brasileira',
};
async function migrateTermsV75() {
  try { await dbRun("ALTER TABLE books ADD COLUMN nationality TEXT DEFAULT ''"); } catch {}
  await dbExec(`CREATE TABLE IF NOT EXISTS catalog_terms(
      id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, slug TEXT NOT NULL,
      name TEXT NOT NULL, description TEXT DEFAULT '', status TEXT DEFAULT 'pendente',
      suggested_by INTEGER, decided_by INTEGER, decision_note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')), decided_at TEXT DEFAULT '',
      UNIQUE(kind, slug));
    CREATE TABLE IF NOT EXISTS book_tropes(
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      trope_id INTEGER NOT NULL REFERENCES catalog_terms(id) ON DELETE CASCADE,
      PRIMARY KEY(book_id, trope_id));
    CREATE TABLE IF NOT EXISTS book_triggers(
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      trigger_id INTEGER NOT NULL REFERENCES catalog_terms(id) ON DELETE CASCADE,
      PRIMARY KEY(book_id, trigger_id));
    CREATE TABLE IF NOT EXISTS user_hidden_triggers(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trigger_id INTEGER NOT NULL REFERENCES catalog_terms(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id, trigger_id));
    CREATE TABLE IF NOT EXISTS user_favorite_tropes(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trope_id INTEGER NOT NULL REFERENCES catalog_terms(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id, trope_id));
    CREATE INDEX IF NOT EXISTS idx_book_tropes_trope ON book_tropes(trope_id);
    CREATE INDEX IF NOT EXISTS idx_book_triggers_trigger ON book_triggers(trigger_id);
    CREATE INDEX IF NOT EXISTS idx_catalog_terms_kind_status ON catalog_terms(kind, status);
    CREATE INDEX IF NOT EXISTS idx_fav_tropes_trope ON user_favorite_tropes(trope_id);`);
  /* seed idempotente: só insere o que ainda não existe (v79).
     DO NOTHING de propósito: nome/descrição editados pelo admin
     no painel NÃO podem voltar ao texto original a cada reboot. */
  const seedRows = [
    ...TROPE_SEED.map(([name, description]) => ['trope', slugifyTerm(name), name, description]),
    ...TRIGGER_SEED.map(([name, description]) => ['gatilho', slugifyTerm(name), name, description]),
  ];
  const values = seedRows.map(() => "(?,?,?,?,'aprovada')").join(',');
  await dbRun(`INSERT INTO catalog_terms(kind,slug,name,description,status) VALUES ${values}
    ON CONFLICT(kind,slug) DO NOTHING`,
    ...seedRows.flat());
  /* nacionalidade conhecida do catálogo inicial (só onde vazio) */
  const natEntries = Object.entries(SEED_NATIONALITIES);
  const natCases = natEntries.map(() => 'WHEN ? THEN ?').join(' ');
  await dbRun(`UPDATE books SET nationality=CASE isbn ${natCases} ELSE nationality END
    WHERE (nationality IS NULL OR nationality='') AND isbn IN (${natEntries.map(() => '?').join(',')})`,
    ...natEntries.flatMap(([i, n]) => [i, n]), ...natEntries.map(([i]) => i));
  /* campo livre antigo -> vínculos do catálogo, sem perder o resto */
  const legacyBooks = await dbAll(
    "SELECT id, triggers FROM books WHERE triggers IS NOT NULL AND triggers<>''");
  if (legacyBooks.length) {
    const approved = await dbAll(
      "SELECT id, slug FROM catalog_terms WHERE kind='gatilho' AND status='aprovada'");
    const bySlug = new Map(approved.map(t => [t.slug, t.id]));
    for (const b of legacyBooks) {
      const tokens = String(b.triggers).split(/[,;]/).map(t => t.trim()).filter(Boolean);
      const kept = [];
      for (const token of tokens) {
        const slug = LEGACY_TRIGGER_ALIASES[normText(token)] || slugifyTerm(token);
        const termId = bySlug.get(slug);
        if (termId) await dbRun(
          'INSERT OR IGNORE INTO book_triggers(book_id,trigger_id) VALUES(?,?)', b.id, termId);
        else kept.push(token);
      }
      const rest = kept.join(', ');
      if (rest !== b.triggers)
        await dbRun('UPDATE books SET triggers=? WHERE id=?', rest, b.id);
    }
  }
}
/* Filtro de ocultação pessoal: fragmento SQL com o id inteiro do
   usuário (nunca texto vindo do cliente). Sem login, sem filtro. */
function hiddenTriggerFilter(user, alias = '') {
  if (!user) return '';
  return ` AND NOT EXISTS (SELECT 1 FROM book_triggers bt_h
    JOIN user_hidden_triggers uht ON uht.trigger_id=bt_h.trigger_id
    WHERE bt_h.book_id=${alias}id AND uht.user_id=${Number(user.id) || 0})`;
}
const AGE_RATINGS = ['Livre', '10', '12', '14', '16', '18'];
function normAgeRating(v) {
  const raw = String(v ?? '').trim();
  if (!raw) return 'Livre';
  const low = normText(raw);
  if (low === 'livre' || low === 'l') return 'Livre';
  const m = low.match(/^(10|12|14|16|18)(\s*anos?|\+)?$/);
  if (m) return m[1];
  if (low === 'adulto') return '18';
  /* texto curto validado (ex.: "12+", "juvenil") */
  if (raw.length <= 20 && /^[\p{L}\p{N} +.\-]+$/u.test(raw)) return raw;
  return null;
}
/* Valida ids de termos: só aprovados e do tipo certo podem vincular.
   Sugestão pendente/recusada ou id inventado = erro, nada é gravado. */
async function validateTermIds(ids, kind) {
  if (ids === undefined || ids === null) return { ids: null };
  if (!Array.isArray(ids)) return { error: 'Lista de tropes/gatilhos inválida.' };
  const clean = [...new Set(ids.map(Number).filter(n => Number.isInteger(n) && n > 0))];
  if (clean.length !== ids.length && ids.some(x => !Number.isInteger(Number(x)) || Number(x) <= 0))
    return { error: 'Lista de tropes/gatilhos inválida.' };
  if (clean.length > 30) return { error: 'Muitos itens selecionados (máximo 30).' };
  if (!clean.length) return { ids: [] };
  const rows = await dbAll(`SELECT id FROM catalog_terms
    WHERE kind=? AND status='aprovada' AND id IN (${clean.map(() => '?').join(',')})`,
    kind, ...clean);
  if (rows.length !== clean.length)
    return { error: kind === 'trope'
      ? 'Uma das tropes selecionadas não está no catálogo aprovado.'
      : 'Um dos gatilhos selecionados não está no catálogo aprovado.' };
  return { ids: clean };
}
async function setBookTerms(bookId, tropeIds, triggerIds) {
  const addedTropes = [];
  if (tropeIds) {
    const before = new Set((await dbAll(
      'SELECT trope_id FROM book_tropes WHERE book_id=?', bookId)).map(r => r.trope_id));
    await dbRun('DELETE FROM book_tropes WHERE book_id=?', bookId);
    for (const id of tropeIds) {
      await dbRun('INSERT OR IGNORE INTO book_tropes(book_id,trope_id) VALUES(?,?)', bookId, id);
      if (!before.has(id)) addedTropes.push(id);
    }
  }
  if (triggerIds) {
    await dbRun('DELETE FROM book_triggers WHERE book_id=?', bookId);
    for (const id of triggerIds)
      await dbRun('INSERT OR IGNORE INTO book_triggers(book_id,trigger_id) VALUES(?,?)', bookId, id);
  }
  return addedTropes;
}
/* Avisa quem favoritou as tropes quando um livro APROVADO entra
   nelas. Quem ocultou algum gatilho do livro não recebe o aviso. */
async function notifyTropeFollowers(book, tropeIds, actorId) {
  if (!book || !tropeIds?.length || book.mod_status !== 'aprovado') return;
  const rows = await dbAll(`SELECT uft.user_id, t.name AS trope_name
    FROM user_favorite_tropes uft JOIN catalog_terms t ON t.id=uft.trope_id
    WHERE uft.trope_id IN (${tropeIds.map(() => '?').join(',')})
      AND NOT EXISTS (SELECT 1 FROM book_triggers bt
        JOIN user_hidden_triggers uht ON uht.trigger_id=bt.trigger_id
        WHERE bt.book_id=? AND uht.user_id=uft.user_id)`, ...tropeIds, book.id);
  const byUser = new Map();
  for (const r of rows) {
    if (r.user_id === actorId || r.user_id === book.created_by) continue;
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
    byUser.get(r.user_id).push(r.trope_name);
  }
  for (const [userId, names] of byUser)
    await notify(userId,
      `Novo livro numa trope que você acompanha (${names.join(', ')}): “${book.title}”, de ${book.author}.`,
      '#/livro/' + book.id, 'tropes',
      { actor_id: actorId || null, push_title: 'Nova leitura na sua trope',
        push_body: `${book.title} · ${names.join(', ')}` });
}
/* Sugestão automática por palavras-chave locais (PT/EN) sobre a
   sinopse — regras honestas, sem IA externa. Só sugere; nada é
   vinculado sem a pessoa confirmar na revisão. */
const TERM_KEYWORD_RULES = {
  'enemies-to-lovers': ['enemies to lovers', 'de inimigos a amantes', 'inimigos que se apaixonam', 'rivais que se apaixonam', 'odio e amor', 'se odeiam'],
  'fake-dating': ['fake dating', 'namoro de mentira', 'namoro falso', 'fingem namorar', 'fingir um namoro', 'relacionamento de fachada', 'namoro de fachada'],
  'friends-to-lovers': ['friends to lovers', 'de amigos a amantes', 'melhores amigos que se apaixonam', 'amigos de infancia que se apaixonam'],
  'forbidden-love': ['forbidden love', 'amor proibido', 'relacionamento proibido', 'paixao proibida'],
  'slow-burn': ['slow burn', 'queima lenta', 'aos poucos se apaixonam', 'lentamente se apaixona', 'se apaixonam aos poucos'],
  'age-gap': ['age gap', 'diferenca de idade', 'anos mais velho', 'muito mais velho que ela', 'muito mais velha que ele'],
  'found-family': ['found family', 'familia encontrada', 'familia que escolheu', 'familia escolhida', 'familia que eles escolheram'],
  'grumpy-x-sunshine': ['grumpy', 'mal-humorado e ensolarada', 'mal-humorado e otimista', 'sunshine'],
  'segunda-chance': ['segunda chance', 'second chance', 'ex-namorado', 'ex-namorada', 'ex-marido', 'ex-esposa', 'anos depois se reencontram'],
  'casamento-de-conveniencia': ['casamento de conveniencia', 'casamento arranjado', 'casamento por contrato', 'marriage of convenience', 'arranged marriage', 'casam por conveniencia'],
  'amor-a-primeira-vista': ['amor a primeira vista', 'love at first sight', 'a primeira vista'],
  'triangulo-amoroso': ['triangulo amoroso', 'love triangle', 'dividida entre dois', 'entre dois amores'],
  'proximidade-forcada': ['proximidade forcada', 'forced proximity', 'presos juntos', 'dividir o mesmo teto', 'so ha uma cama', 'only one bed', 'mesma casa'],
  'ele-se-apaixona-primeiro': ['ele se apaixona primeiro', 'he falls first', 'apaixonado por ela desde', 'ele ja estava apaixonado'],
  'toque-nela-e-morra': ['touch her and die', 'toque nela', 'ninguem toca nela', 'protetor possessivo'],
  'dark-romance': ['dark romance', 'romance sombrio'],
  'mafia': ['mafia', 'crime organizado', 'chefao da mafia'],
  'romance-de-epoca': ['romance de epoca', 'seculo xix', 'era vitoriana', 'regencia inglesa'],
  'namoro-secreto': ['namoro secreto', 'relacionamento secreto', 'secret relationship', 'escondem o namoro'],
  'chefe-e-funcionaria': ['chefe e funcionaria', 'seu chefe', 'nova chefe', 'workplace romance'],
  'violencia-domestica': ['violencia domestica', 'domestic violence', 'relacionamento abusivo', 'marido abusivo', 'agressoes do marido', 'abusive husband', 'abusive relationship'],
  'abuso-psicologico': ['abuso psicologico', 'abuso emocional', 'manipulacao emocional', 'gaslighting', 'psychological abuse', 'emotional abuse'],
  'violencia-sexual': ['violencia sexual', 'abuso sexual', 'estupro', 'sexual assault', 'sexual abuse'],
  'luto': ['luto', 'grief', 'mourning', 'viuva', 'viuvo', 'morte da mae', 'morte do pai', 'perdeu o marido', 'perdeu a esposa'],
  'automutilacao': ['automutilacao', 'self-harm', 'self harm', 'se corta', 'se machuca de proposito'],
  'suicidio': ['suicidio', 'suicide', 'tirou a propria vida', 'tentativa de suicidio'],
  'gravidez': ['gravidez', 'gravida', 'pregnancy', 'pregnant', 'esperando um bebe'],
  'drogas': ['drogas', 'dependencia quimica', 'vicio em drogas', 'drug addiction', 'trafico de drogas'],
  'transtornos-alimentares': ['anorexia', 'bulimia', 'transtorno alimentar', 'eating disorder'],
  'violencia-fisica': ['violencia', 'agressao', 'espancamento', 'violence', 'batalhas sangrentas'],
  'abuso-infantil': ['abuso infantil', 'child abuse', 'abusada na infancia', 'abusado na infancia'],
  'morte-de-animal': ['morte do cachorro', 'cachorro morre', 'morte de animal', 'dog dies', 'morte da cachorra'],
  'doenca-terminal': ['doenca terminal', 'cancer terminal', 'terminal illness', 'doenca incuravel', 'poucos meses de vida'],
};
async function suggestTermsFromSynopsis(book) {
  const synopsis = String(book?.synopsis || '').trim();
  if (!synopsis) return null;
  const text = ' ' + normText(synopsis).replace(/[^a-z0-9]+/g, ' ') + ' ';
  const terms = await dbAll(
    "SELECT id,kind,slug,name FROM catalog_terms WHERE status='aprovada'");
  const linked = new Set((await dbAll(
    `SELECT trope_id AS id FROM book_tropes WHERE book_id=?
     UNION ALL SELECT trigger_id AS id FROM book_triggers WHERE book_id=?`,
    book.id, book.id)).map(r => r.id));
  const tropes = [], gatilhos = [];
  for (const t of terms) {
    if (linked.has(t.id)) continue;
    const rules = TERM_KEYWORD_RULES[t.slug] || [];
    const matched = rules.find(kw => text.includes(' ' + normText(kw).replace(/[^a-z0-9]+/g, ' ').trim() + ' ')
      || text.includes(normText(kw)));
    if (matched) (t.kind === 'trope' ? tropes : gatilhos)
      .push({ id: t.id, slug: t.slug, name: t.name, matched });
  }
  if (!tropes.length && !gatilhos.length) return null;
  return { tropes, gatilhos,
    label: 'Sugestão automática por palavras-chave da sinopse — confirme antes de valer. Nada é vinculado sem a sua confirmação.' };
}
const canEditBook = (book, user) => !!user && (user.is_admin || book.created_by === user.id);
async function withTermSuggestions(payload, book, user) {
  if (book && canEditBook(book, user)) {
    const suggestions = await suggestTermsFromSynopsis(book);
    if (suggestions) payload.term_suggestions = suggestions;
  }
  return payload;
}

/* ---------- comunicado oficial notifica todo mundo (v81) ----------
   announcements ganha author_id, notified_count (para o toast do
   Painel ADM mostrar quantas pessoas receberam) e client_key
   idempotente: clique duplo/Enter repetido/retry com a mesma chave
   devolve o comunicado já publicado em vez de duplicar e notificar
   duas vezes (mesmo padrão do client_msg_id do chat). */
async function migrateAnnouncementsV81() {
  for (const col of ['author_id INTEGER', 'notified_count INTEGER DEFAULT 0',
                     "client_key TEXT DEFAULT ''"]) {
    try { await dbRun(`ALTER TABLE announcements ADD COLUMN ${col}`); } catch {}
  }
  await dbRun(`CREATE UNIQUE INDEX IF NOT EXISTS announcements_client_key_idx
    ON announcements(client_key) WHERE client_key<>''`);
  /* Comentário direto (v81, pedido do Kauan): comentários antigos
     presos na fila de aprovação viram visíveis na subida da versão,
     sem notificar retroativamente. Comentário novo já nasce
     aprovado (rota de comentários); a moderação continua depois,
     com denúncia e exclusão pelo admin. */
  await dbRun("UPDATE comments SET mod_status='aprovado' WHERE mod_status='pendente'");
}

/* ---------- quem está online no Painel ADM (v82) ----------
   Presença leve: o polling de notificações (12s, só com a aba
   visível) marca last_seen_at no máximo 1x por minuto por pessoa
   (trava em memória + UPDATE condicional), sem requisição nova e
   sem martelar o banco. Online = sinal nos últimos 3 minutos.
   Só admin vê a lista; last_seen_at nunca sai em perfil/busca/me. */
const PRESENCE_WINDOW_S = 180;
const presenceTouchedAt = new Map();
async function migratePresenceV82() {
  try { await dbRun('ALTER TABLE users ADD COLUMN last_seen_at INTEGER DEFAULT 0'); } catch {}
  await dbRun('CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen_at)');
}
function touchPresence(userId) {
  if (!userId) return Promise.resolve();
  const now = Math.floor(Date.now() / 1000);
  if (now - (presenceTouchedAt.get(userId) || 0) < 55) return Promise.resolve();
  presenceTouchedAt.set(userId, now);
  if (presenceTouchedAt.size > 5000) presenceTouchedAt.clear();
  return dbRun('UPDATE users SET last_seen_at=? WHERE id=? AND COALESCE(last_seen_at,0)<?',
    now, userId, now - 55).catch(() => {});
}

async function initDb() {
  openDatabase();
  await dbExec(SCHEMA_1);
  await dbExec(SCHEMA_2);
  await migrateChatAndPush();
  await migrateModeration();
  await migrateChiefAdmins();
  await migrateProfileBadges();
  await migrateBookFormat();
  await dbExec(INDEXES_SQL);
/* companheiros antigos guardavam emoji; agora guardam o nome do ícone monocromático */
await dbRun(`UPDATE companions SET emoji=CASE emoji
  WHEN '\u{1F989}' THEN 'owl' WHEN '\u{1F98A}' THEN 'fox' WHEN '\u{1F431}' THEN 'cat'
  WHEN '\u{1F419}' THEN 'octopus' WHEN '\u{1F525}' THEN 'flame' WHEN '\u{1F409}' THEN 'dragon'
  WHEN '\u{1F436}' THEN 'dog' WHEN '\u{1F98B}' THEN 'butterfly' ELSE emoji END
  WHERE emoji IN ('\u{1F989}','\u{1F98A}','\u{1F431}','\u{1F419}','\u{1F525}','\u{1F409}','\u{1F436}','\u{1F98B}')`);
await seedBiblos();
if(!(await dbGet('SELECT COUNT(*) c FROM encyclopedia')).c){
 await dbRun('INSERT INTO encyclopedia(title,kind,body) VALUES(?,?,?)','Realismo mágico','gênero','Gênero em que elementos fantásticos aparecem na realidade cotidiana com naturalidade. Expoente: Gabriel García Márquez, Cem Anos de Solidão.');
 await dbRun('INSERT INTO encyclopedia(title,kind,body) VALUES(?,?,?)','Enemies to lovers','trope','Trope de romance em que personagens que começam como rivais se apaixonam ao longo da história.');
 await dbRun('INSERT INTO encyclopedia(title,kind,body) VALUES(?,?,?)','Domínio público','conceito','Obras cujos direitos autorais expiraram e podem ser lidas e compartilhadas livremente. No Brasil, em regra 70 anos após a morte do autor.');}
  await seed();
  await migrateNewClassics();
  await migrateTermsV75();
  await migrateRadarV77();
  await migrateClubsV78();
  await migrateAnnouncementsV81();
  await migratePresenceV82();
}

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
/* ---------- recuperação de senha ---------- */
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora
const FORGOT_GENERIC_MSG = 'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha. Confira sua caixa de entrada e também o spam.';
const resetTokenHash = token => crypto.createHash('sha256').update(String(token)).digest('hex');
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'desconhecido';
}
/* Limite de tentativas em memória (por processo): segura abuso sem vazar
   se o e-mail existe — a contagem é pela string enviada, exista conta ou não. */
const rateBuckets = new Map();
function rateLimited(key, max, windowMs) {
  const now = Date.now();
  const hits = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 5000) { // poda simples p/ não crescer sem fim
    for (const [k, v] of rateBuckets) if (!v.some(t => now - t < windowMs)) rateBuckets.delete(k);
  }
  return hits.length > max;
}
function appBaseUrl(req) {
  const configured = String(process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (/^https?:\/\//.test(configured)) return configured;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers.host || 'localhost').replace(/[^a-zA-Z0-9.:-]/g, '');
  return proto + '://' + host;
}
async function processForgotPassword(email, req) {
  const user = await dbGet('SELECT id, name, email FROM users WHERE email=?', email);
  if (!user) return; // resposta já foi genérica; nada a fazer
  await dbRun('DELETE FROM password_resets WHERE expires_at < ?', new Date().toISOString());
  await dbRun("DELETE FROM password_resets WHERE user_id=? AND used_at=''", user.id);
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
  await dbRun('INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES(?,?,?)',
    user.id, resetTokenHash(token), expiresAt);
  const link = appBaseUrl(req) + '/#/redefinir-senha?token=' + encodeURIComponent(token);
  const firstName = String(user.name || '').split(' ')[0];
  const text = [
    'Olá' + (firstName ? ', ' + firstName : '') + '!',
    '',
    'Recebemos um pedido para redefinir a senha da sua conta no Biblibooks.',
    'Para criar uma nova senha, abra este link (vale por 1 hora e só pode ser usado uma vez):',
    '',
    link,
    '',
    'Ao redefinir, todos os aparelhos conectados à sua conta serão desconectados.',
    'Se você não pediu isso, ignore este e-mail: sua senha continua a mesma.',
    '',
    'Biblibooks — Seu universo literário em um só lugar.',
  ].join('\n');
  const html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#10233f">'
    + '<h2 style="color:#0b3d91">Redefinir sua senha</h2>'
    + '<p>Olá' + (firstName ? ', ' + firstName.replace(/[<>&"]/g, '') : '') + '! Recebemos um pedido para redefinir a senha da sua conta no <strong>Biblibooks</strong>.</p>'
    + '<p><a href="' + link + '" style="display:inline-block;background:#0b6bcb;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Criar nova senha</a></p>'
    + '<p>O link vale por <strong>1 hora</strong> e só pode ser usado uma vez. Ao redefinir, todos os aparelhos conectados serão desconectados.</p>'
    + '<p style="color:#5b6b82;font-size:14px">Se o botão não funcionar, copie e cole este endereço no navegador:<br>' + link + '</p>'
    + '<p style="color:#5b6b82;font-size:14px">Se você não pediu isso, ignore este e-mail: sua senha continua a mesma.</p></div>';
  const result = await sendMail({ to: user.email,
    subject: 'Biblibooks — redefinir sua senha', text, html });
  if (!result.configured)
    console.warn('Recuperação de senha: e-mail não configurado (defina RESEND_API_KEY+EMAIL_FROM ou SMTP_* no ambiente). Nenhum e-mail foi enviado.');
}
async function findValidReset(token) {
  if (!token || String(token).length < 20) return null;
  const row = await dbGet('SELECT * FROM password_resets WHERE token_hash=?', resetTokenHash(token));
  if (!row || row.used_at) return null;
  if (!(Date.parse(row.expires_at) > Date.now())) return null;
  return row;
}
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
/* Cache curto da sessão (v66): o banco fica longe do servidor e cada
   consulta custa uma viagem longa; sem isto, TODA chamada de API pagava
   essa viagem só para saber quem é o usuário. 10s de validade e qualquer
   escrita do próprio usuário (ou do admin) invalida na hora. */
const sessionCache = new Map();
function invalidateSessionCache(userId) {
  for (const [token, entry] of sessionCache)
    if (!userId || entry.user?.id === userId) sessionCache.delete(token);
}
async function currentUser(req) {
  const token = parseCookies(req).bb_session;
  if (!token) return null;
  const hit = sessionCache.get(token);
  if (hit && Date.now() - hit.at < 10000) return hit.user ? { ...hit.user } : null;
  const user = (await dbGet(`SELECT u.*, ${AVATAR_COLS} FROM sessions s JOIN users u ON u.id=s.user_id
    ${AVATAR_JOIN} WHERE s.token=?`, token)) || null;
  if (sessionCache.size > 2000) sessionCache.clear();
  sessionCache.set(token, { at: Date.now(), user });
  return user ? { ...user } : null;
}
function publicUser(u) {
  if (!u) return null;
  const { pass_hash, last_seen_at, ...rest } = u;
  return { ...rest, ...avatarFields(u), age: ageOf(u), needs_birthdate: needsBirthdate(u) };
}
async function userWithAvatar(userId) {
  return dbGet(`SELECT u.*, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} WHERE u.id=?`, userId);
}
function userPrefs(u) { try { return JSON.parse(u?.prefs || '{}'); } catch { return {}; } }
async function notify(userId, text, link = '', kind = 'sistema', extra = {}) {
  if (!userId) return;
  const target = (await dbGet('SELECT prefs FROM users WHERE id=?', userId));
  const prefs = userPrefs(target);
  if (prefs.notifications && prefs.notifications[kind] === false) return;
  const info = await dbRun(
    'INSERT INTO notifications(user_id,text,link,kind,actor_id,conv_id) VALUES(?,?,?,?,?,?)',
    userId, text, link, kind, extra.actor_id || null, extra.conv_id || null);
  /* Notificação na barra do PC/celular (Web Push), mesmo com o
     site/app fechado. Dispara sem travar a resposta de quem enviou;
     falha de push nunca derruba a ação principal. */
  sendPushToUser(userId, {
    title: extra.push_title || 'Biblibooks',
    body: extra.push_body || text,
    url: link || '#/notificacoes',
    tag: 'bb-notif-' + Number(info.lastInsertRowid),
  }).catch(e => console.error('Push:', e.message));
}

/* Notifica todos os usuários de uma vez (comunicado oficial, v81):
   1 consulta para listar quem recebe (respeitando a preferência
   'sistema' de cada um, como o notify), inserções em lote de 200
   e Web Push em paralelo com limite — nada de centenas de consultas
   sequenciais travando a publicação. Falha de push de uma pessoa
   nunca derruba as demais nem a publicação. Retorna quantas
   pessoas foram notificadas na central. */
async function notifyEveryone(authorId, text, link, announcementId) {
  const rows = await dbAll('SELECT id,prefs FROM users WHERE id<>?', authorId);
  const targets = rows.filter(r => {
    const prefs = userPrefs(r);
    return !(prefs.notifications && prefs.notifications.sistema === false);
  }).map(r => r.id);
  for (let i = 0; i < targets.length; i += 200) {
    const chunk = targets.slice(i, i + 200);
    const values = chunk.map(() => '(?,?,?,?,?,?)').join(',');
    const params = [];
    for (const id of chunk) params.push(id, text, link, 'sistema', authorId, null);
    await dbRun(`INSERT INTO notifications(user_id,text,link,kind,actor_id,conv_id) VALUES${values}`, ...params);
  }
  /* Push na barra do PC/celular para quem ativou: busca as
     assinaturas em lote e dispara sem travar a resposta. */
  (async () => {
    const subs = [];
    for (let i = 0; i < targets.length; i += 200) {
      const chunk = targets.slice(i, i + 200);
      if (!chunk.length) continue;
      const ph = chunk.map(() => '?').join(',');
      subs.push(...await dbAll(`SELECT * FROM push_subscriptions WHERE user_id IN (${ph})`, ...chunk));
    }
    const payload = { title: 'Comunicado oficial — Biblibooks', body: text,
      url: link, tag: 'bb-comunicado-' + announcementId };
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(10, subs.length) }, async () => {
      while (next < subs.length) {
        const sub = subs[next++];
        await sendPushToSubs([sub], payload).catch(e => console.error('Push:', e.message));
      }
    }));
  })().catch(e => console.error('Push comunicado:', e.message));
  return targets.length;
}

/* ---------- moderação de conteúdo público (v65) ----------
   Feed: só admin publica (trava na rota de posts). Todo o resto que
   aparece publicamente para outros usuários entra PENDENTE quando
   criado por usuário comum: invisível para os outros, autor vê com
   selo "Aguardando aprovação", admin é notificado (central + aviso
   na tela + push) e aprova/recusa na fila do painel. Conteúdo do
   admin entra direto. Chat, biblioteca/diário pessoal, curtidas,
   seguir e perfil/foto próprios continuam diretos. */
const MOD_KINDS = {
  comment:       { table: 'comments',         author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Comentário',            link: '#/comunidade' },
  club:          { table: 'clubs',            author: 'owner_id',   status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Clube de leitura',      link: '#/clubes' },
  club_post:     { table: 'club_posts',       author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Mensagem em clube',     link: '#/clubes' },
  room:          { table: 'rooms',            author: 'owner_id',   status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Sala de leitura',       link: '#/salas' },
  room_post:     { table: 'room_posts',       author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Mensagem em sala',      link: '#/salas' },
  poll:          { table: 'polls',            author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Enquete/batalha',       link: '#/premiacoes' },
  map_pin:       { table: 'map_pins',         author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Pin do mapa literário', link: '#/mapa' },
  encyclopedia:  { table: 'encyclopedia',     author: 'author_id',  status: 'status',        pending: 'pendente', approved: 'publicado', rejected: 'recusado', label: 'Verbete da enciclopédia', link: '#/enciclopedia' },
  radar:         { table: 'releases',         author: 'created_by', status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Divulgação no Radar',   link: '#/radar' },
  highlight:     { table: 'highlights',       author: 'user_id',    status: 'status',        pending: 'pendente', approved: 'ativo',     rejected: 'recusado', label: 'Destaque patrocinado',  link: '#/destaques' },
  opportunity:   { table: 'opportunities',    author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Oportunidade',          link: '#/oportunidades' },
  material:      { table: 'extra_materials',  author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Material extra',        link: '#/materiais' },
  edition:       { table: 'editions',         author: 'created_by', status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Edição de livro',       link: '#/explorar' },
  purchase_link: { table: 'purchase_links',   author: 'added_by',   status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Link de compra',        link: '#/explorar' },
  book:          { table: 'books',            author: 'created_by', status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Livro no catálogo',     link: '#/explorar' },
  review:        { table: 'diary',            author: 'user_id',    status: 'review_status', pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Resenha/avaliação',     link: '#/diario' },
  gallery:       { table: 'gallery',          author: 'user_id',    status: 'status',        pending: 'pendente', approved: 'aprovada',  rejected: 'recusada', label: 'Ilustração da galeria', link: '#/galeria' },
  catalog:       { table: 'catalog_requests', author: 'user_id',    status: 'status',        pending: 'pendente', approved: 'aprovada',  rejected: 'recusada', label: 'Solicitação de catálogo', link: '#/enciclopedia' },
  shelf:         { table: 'shelves',          author: 'user_id',    status: 'mod_status',    pending: 'pendente', approved: 'aprovado',  rejected: 'recusado', label: 'Estante pública',       link: '#/biblioteca' },
  trope_suggestion:   { table: 'catalog_terms', author: 'suggested_by', status: 'status', pending: 'pendente', approved: 'aprovada', rejected: 'recusada', label: 'Sugestão de trope',   link: '#/tropes',   where: "t.kind='trope'",   termKind: 'trope' },
  gatilho_suggestion: { table: 'catalog_terms', author: 'suggested_by', status: 'status', pending: 'pendente', approved: 'aprovada', rejected: 'recusada', label: 'Sugestão de gatilho', link: '#/tropes',   where: "t.kind='gatilho'", termKind: 'gatilho' },
};
const modStatusFor = (user, kind) => user && user.is_admin ? MOD_KINDS[kind].approved : MOD_KINDS[kind].pending;
const PENDING_NOTE = 'Enviado para aprovação do administrador. Só você vê por enquanto; você será avisado quando for aprovado.';
function modTitlePreview(kind, r) {
  const t = r.title || r.name || r.place || r.store || '';
  const body = r.text || r.description || r.body || r.review || r.details || r.note || r.synopsis || '';
  const preview = String(body || t || '').slice(0, 140);
  return { title: String(t || preview).slice(0, 120), preview };
}
async function notifyAdmins(author, label, preview, link, pushTitle) {
  const admins = await dbAll('SELECT id FROM users WHERE is_admin=1');
  for (const a of admins) {
    if (author && a.id === author.id) continue;
    await notify(a.id,
      `${author ? author.name : 'Um usuário'} enviou ${label.toLowerCase()} para aprovação${preview ? `: “${String(preview).slice(0, 90)}”` : ''}.`,
      link, 'moderacao',
      { actor_id: author?.id || null, push_title: pushTitle || 'Aguardando aprovação',
        push_body: `${author ? author.name : 'Usuário'} · ${label}${preview ? ': ' + String(preview).slice(0, 80) : ''}` });
  }
}
/* Chamado logo depois de inserir conteúdo de usuário comum: avisa o
   admin uma única vez (na criação). Admin nunca entra na fila. */
async function submitForApproval(user, kind, id, preview) {
  if (!user || user.is_admin) return false;
  const cfg = MOD_KINDS[kind];
  await notifyAdmins(user, cfg.label, preview, `#/admin?mod=${kind}:${id}`);
  return true;
}
/* v66: só a CONTAGEM de pendências numa consulta só. Antes, contar
   buscava os itens dos 19 tipos um a um (19 viagens ao banco) — e isso
   rodava no polling de notificações do admin a cada 12s, travando o
   site inteiro para ele. */
async function pendingModerationCount() {
  const parts = Object.values(MOD_KINDS)
    .map(cfg => `(SELECT COUNT(*) FROM ${cfg.table} t WHERE t.${cfg.status}='${cfg.pending}'${cfg.where ? ' AND ' + cfg.where : ''})`);
  const row = await dbGet(`SELECT (${parts.join(' + ')}) c`);
  return row.c;
}
async function pendingModerationItems(onlyAuthorId = null) {
  const items = [];
  const perKind = await Promise.all(Object.entries(MOD_KINDS).map(async ([kind, cfg]) => {
    const rows = await dbAll(`SELECT t.*, u.name AS author_name, u.username AS author_username,
        ${AVATAR_COLS.replaceAll('ua.', 'ua.')}
      FROM ${cfg.table} t LEFT JOIN users u ON u.id=t.${cfg.author} ${AVATAR_JOIN}
      WHERE t.${cfg.status}=? ${cfg.where ? 'AND ' + cfg.where : ''} ${onlyAuthorId ? `AND t.${cfg.author}=?` : ''}
      ORDER BY t.id DESC LIMIT 100`,
      ...(onlyAuthorId ? [cfg.pending, onlyAuthorId] : [cfg.pending]));
    return [kind, cfg, rows];
  }));
  for (const [kind, cfg, rows] of perKind) {
    for (const r of rows) {
      const { title, preview: rawPreview } = modTitlePreview(kind, r);
      const preview = kind === 'radar'
        ? `${r.kind} · ${r.release_date}${rawPreview ? ' — ' + rawPreview : ''}` : rawPreview;
      items.push({ kind, label: cfg.label, id: r.id, title, preview,
        author_id: r[cfg.author], author_name: r.author_name, author_username: r.author_username,
        avatar_kind: r.avatar_kind, avatar_biblo_key: r.avatar_biblo_key,
        avatar_biblo_name: r.avatar_biblo_name, avatar_biblo_rarity: r.avatar_biblo_rarity,
        avatar_version: r.avatar_version, image_url: r.image_url || r.cover_url || '',
        created_at: r.created_at || '', link: cfg.link });
    }
  }
  return items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id);
}
async function decideModeration(kind, id, decision, admin, opts = {}) {
  const cfg = MOD_KINDS[kind];
  if (!cfg) return { error: 'Tipo de conteúdo desconhecido.' };
  const row = await dbGet(`SELECT * FROM ${cfg.table} WHERE id=?`, id);
  if (!row || (cfg.termKind && row.kind !== cfg.termKind)) return { error: 'Item não encontrado.' };
  const target = decision === 'aprovado' ? cfg.approved : cfg.rejected;
  if (row[cfg.status] === target) return { ok: true, already: true };
  if (row[cfg.status] !== cfg.pending) return { error: 'Este item já foi decidido.' };
  await dbRun(`UPDATE ${cfg.table} SET ${cfg.status}=? WHERE id=?`, target, id);
  const { title } = modTitlePreview(kind, row);
  if (kind === 'radar') {
    await dbRun(`UPDATE releases SET decided_by=?, decided_at=datetime('now'), decision_note=? WHERE id=?`,
      admin.id, String(opts.note || '').slice(0, 500), id);
    await recordRadarHistory(id, admin.id,
      decision === 'aprovado' ? 'aprovado' : 'recusado', opts.note || '');
  }
  if (kind === 'catalog' && decision === 'aprovado' && row.kind === 'inclusao'
      && !(await dbGet('SELECT 1 FROM books WHERE title=?', row.title))) {
    const info = await dbRun(`INSERT INTO books(title,author,synopsis,isbn,cover_url,created_by,mod_status)
      VALUES(?,?,?,?,?,?, 'aprovado')`, row.title, 'Autor a confirmar', row.details, row.isbn,
      row.isbn ? cover(row.isbn) : '', row.user_id);
    await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)',
      Number(info.lastInsertRowid), admin.id, 'inclusão aprovada', row.title);
  }
  const authorId = row[cfg.author];
  if (authorId && authorId !== admin.id && !opts.quietAuthor) {
    const noteText = opts.note ? ` Motivo: ${String(opts.note).slice(0, 300)}` : '';
    const text = kind === 'radar'
      ? (decision === 'aprovado'
        ? `Sua divulgação no Radar foi aprovada e já está no calendário: “${title}” (${row.kind}, ${row.release_date}).`
        : `Sua divulgação no Radar não foi aprovada desta vez: “${title}”. Ela não aparece para os outros leitores.${noteText}`)
      : (decision === 'aprovado'
        ? `Seu conteúdo foi aprovado e já está no ar: ${cfg.label.toLowerCase()}${title ? ` “${title}”` : ''}.`
        : `Seu conteúdo não foi aprovado desta vez: ${cfg.label.toLowerCase()}${title ? ` “${title}”` : ''}. Ele não aparece para os outros leitores.`);
    await notify(authorId, text, cfg.link, 'moderacao', { actor_id: admin.id,
      push_title: decision === 'aprovado' ? 'Conteúdo aprovado' : 'Conteúdo não aprovado',
      push_body: `${cfg.label}${title ? ': ' + title : ''}` });
  }
  if (kind === 'book' && decision === 'aprovado') {
    const book = await dbGet('SELECT * FROM books WHERE id=?', id);
    const tropeIds = (await dbAll('SELECT trope_id FROM book_tropes WHERE book_id=?', id))
      .map(r => r.trope_id);
    await notifyTropeFollowers(book, tropeIds, admin.id);
  }
  if (kind === 'comment' && decision === 'aprovado') {
    const post = await dbGet('SELECT user_id FROM posts WHERE id=?', row.post_id);
    if (post && post.user_id !== authorId && post.user_id !== admin.id) {
      const commenter = await dbGet('SELECT name FROM users WHERE id=?', authorId);
      await notify(post.user_id, `${commenter?.name || 'Alguém'} comentou na sua publicação.`,
        '#/comunidade', 'comentarios', { actor_id: authorId });
    }
  }
  return { ok: true, status: target, author_id: authorId };
}
const bookVisible = (b, user) => !!b && (b.mod_status === 'aprovado' || !b.mod_status
  || (user && (user.is_admin || b.created_by === user.id)));

/* ---------- Web Push (v64) — sem serviço pago ----------
   Protocolo padrão do navegador (RFC 8030/8291/8292) implementado
   com o crypto do Node: VAPID (JWT ES256) + payload cifrado
   aes128gcm (ECDH P-256 + HKDF). As chaves VAPID são geradas uma
   vez e guardadas no banco (app_settings); as assinaturas de cada
   aparelho ficam em push_subscriptions. */
const b64url = buf => Buffer.from(buf).toString('base64url');
let vapidCache = null;
async function vapidKeys() {
  if (vapidCache) return vapidCache;
  const row = await dbGet("SELECT value FROM app_settings WHERE key='vapid_keys'");
  if (row && row.value) { vapidCache = JSON.parse(row.value); return vapidCache; }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const privJwk = privateKey.export({ format: 'jwk' });
  const rawPub = Buffer.concat([Buffer.from([4]),
    Buffer.from(pubJwk.x, 'base64url'), Buffer.from(pubJwk.y, 'base64url')]);
  vapidCache = { publicKey: b64url(rawPub), privateJwk: privJwk };
  await dbRun(`INSERT INTO app_settings(key,value) VALUES('vapid_keys',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value`, JSON.stringify(vapidCache));
  return vapidCache;
}
async function vapidAuthHeader(endpoint) {
  const { publicKey, privateJwk } = await vapidKeys();
  const aud = new URL(endpoint).origin;
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payload = b64url(JSON.stringify({
    aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: 'mailto:biblibooks@biblibooks.onrender.com' }));
  const signingInput = header + '.' + payload;
  const key = crypto.createPrivateKey({ key: privateJwk, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(signingInput),
    { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${signingInput}.${b64url(sig)}, k=${publicKey}`;
}
function hkdfExpand(prk, info, len) {
  const out = []; let prev = Buffer.alloc(0);
  for (let i = 1; Buffer.concat(out).length < len; i++) {
    prev = crypto.createHmac('sha256', prk)
      .update(Buffer.concat([prev, info, Buffer.from([i])])).digest();
    out.push(prev);
  }
  return Buffer.concat(out).subarray(0, len);
}
function hkdf(salt, ikm, info, len) {
  const prk = crypto.createHmac('sha256', salt).update(ikm).digest();
  return hkdfExpand(prk, info, len);
}
/* Cifra o payload para uma assinatura (RFC 8291, aes128gcm). */
function encryptPushPayload(sub, plaintext) {
  const uaPublic = Buffer.from(sub.p256dh, 'base64url');   // 65 bytes
  const authSecret = Buffer.from(sub.auth, 'base64url');   // 16 bytes
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();                    // 65 bytes
  const shared = ecdh.computeSecret(uaPublic);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = hkdf(authSecret, shared, keyInfo, 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])),
    cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);                          // record size
  header[20] = asPublic.length;
  return Buffer.concat([header, asPublic, ciphertext]);
}
async function sendPushToUser(userId, payload) {
  const subs = await dbAll('SELECT * FROM push_subscriptions WHERE user_id=?', userId);
  return sendPushToSubs(subs, payload);
}
async function sendPushToSubs(subs, payload) {
  if (!subs.length) return { sent: 0 };
  const body = JSON.stringify(payload);
  let sent = 0;
  for (const sub of subs) {
    try {
      const res = await fetch(sub.endpoint, {
        method: 'POST',
        headers: {
          Authorization: await vapidAuthHeader(sub.endpoint),
          'Content-Type': 'application/octet-stream',
          'Content-Encoding': 'aes128gcm',
          TTL: '86400', Urgency: 'high',
        },
        body: encryptPushPayload(sub, body),
      });
      if (res.status === 404 || res.status === 410)
        await dbRun('DELETE FROM push_subscriptions WHERE id=?', sub.id); // assinatura expirada
      else if (res.ok || res.status === 201) sent++;
      else console.error('Push recusado:', res.status, sub.endpoint.slice(0, 60));
    } catch (e) { console.error('Push falhou:', e.message); }
  }
  return { sent };
}
function send(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, tooBig = false; const chunks = [];
    req.on('data', c => { size += c.length;
      if (size > 1_000_000) { tooBig = true; chunks.length = 0; if (size > 8_000_000) req.destroy(); }
      else if (!tooBig) chunks.push(c); });
    req.on('end', () => {
      if (tooBig) return reject(new Error('O envio ficou grande demais. Se for uma foto, recorte pelo Biblibooks para ela ficar leve.'));
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}
const STATUSES = ['quero-ler','lendo','lidos','quero-reler','em-pausa','abandonados'];
/* v66 — fim do N+1: antes cada livro/post fazia 2-4 consultas próprias
   (36 livros = 72 viagens ao banco, segundos de espera). Agora a lista
   inteira resolve em 2 consultas agrupadas, seja qual for o tamanho. */
async function mapBooks(rows, userId) {
  if (!rows.length) return [];
  const ids = rows.map(b => b.id);
  const ph = ids.map(() => '?').join(',');
  const [aggs, mine, termRows] = await Promise.all([
    dbAll(`SELECT book_id, AVG(rating) avg, COUNT(*) c FROM diary
      WHERE book_id IN (${ph}) AND rating>0 AND review_status='aprovado' GROUP BY book_id`, ...ids),
    userId ? dbAll(`SELECT book_id,status,favorite FROM library WHERE user_id=? AND book_id IN (${ph})`,
      userId, ...ids) : Promise.resolve([]),
    dbAll(`SELECT bt.book_id, t.id, t.kind, t.slug, t.name, t.description
        FROM book_tropes bt JOIN catalog_terms t ON t.id=bt.trope_id AND t.status='aprovada'
        WHERE bt.book_id IN (${ph})
      UNION ALL
      SELECT bg.book_id, t.id, t.kind, t.slug, t.name, t.description
        FROM book_triggers bg JOIN catalog_terms t ON t.id=bg.trigger_id AND t.status='aprovada'
        WHERE bg.book_id IN (${ph})
      ORDER BY name`, ...ids, ...ids),
  ]);
  const termsByBook = new Map();
  for (const r of termRows) {
    if (!termsByBook.has(r.book_id)) termsByBook.set(r.book_id, { tropes: [], gatilhos: [] });
    termsByBook.get(r.book_id)[r.kind === 'trope' ? 'tropes' : 'gatilhos']
      .push({ id: r.id, kind: r.kind, slug: r.slug, name: r.name, description: r.description });
  }
  const aggBy = new Map(aggs.map(a => [a.book_id, a]));
  const mineBy = new Map(mine.map(m => [m.book_id, m]));
  return rows.map(b => {
    const agg = aggBy.get(b.id); const my = mineBy.get(b.id); const pd = pdConfig(b);
    const terms = termsByBook.get(b.id) || { tropes: [], gatilhos: [] };
    return { ...b, avg_rating: agg?.avg ? Math.round(agg.avg * 10) / 10 : 0,
      ratings_count: agg?.c || 0, my_status: my?.status || b.my_status || null,
      my_favorite: my?.favorite || 0, public_domain: !!pd,
      tropes: terms.tropes, gatilhos: terms.gatilhos,
      text_lang: pd ? pd.lang : '', text_lang_label: pd ? pd.lang_label : '' };
  });
}
async function bookWithStats(b, userId) {
  if (!b) return null;
  return (await mapBooks([b], userId))[0];
}
/* ---------- galeria integrada ao livro (v76) ----------
   Uma consulta principal + tropes e selos do autor em lote (3 no
   total, sem N+1). O payload público NUNCA leva quem publicou
   (sem user_id/nome/@/avatar do publicador): só a ilustração, os
   créditos do ilustrador e os dados do livro vinculado, com os
   selos do autor quando o autor do livro tem perfil de autor/
   editora/influenciador/parceiro com o mesmo nome. Moderação no
   servidor: pendente/recusada só aparece para quem enviou e admin.
   Ilustração antiga sem livro continua na galeria geral. */
async function galleryItems(user, { bookId = null, limit = 100 } = {}) {
  const uid = user?.id || 0, isAdmin = user?.is_admin ? 1 : 0;
  const minor = user && ageOf(user) < 18;
  const where = `(g.status='aprovada' OR g.user_id=? OR ?=1)
    AND (g.book_id IS NULL OR b.id IS NULL OR b.mod_status='aprovado' OR g.user_id=? OR ?=1)
    ${minor ? "AND (b.id IS NULL OR b.age_rating NOT IN ('18','Adulto'))" : ''}
    ${bookId ? 'AND g.book_id=?' : ''}`;
  const whereParams = [uid, isAdmin, uid, isAdmin, ...(bookId ? [bookId] : [])];
  const [rows, countRow] = await Promise.all([
    dbAll(`SELECT g.id,g.book_id,g.title,g.image_url,g.description,g.credit,g.status,g.created_at,
        (g.user_id=?) AS mine,
        b.title AS book_title,b.author AS book_author,b.genre AS book_genre,
        b.synopsis AS book_synopsis,b.cover_url AS book_cover_url,
        b.year AS book_year,b.pages AS book_pages,b.age_rating AS book_age_rating
      FROM gallery g LEFT JOIN books b ON b.id=g.book_id
      WHERE ${where} ORDER BY g.id DESC LIMIT ${Math.max(1, Math.min(200, limit | 0))}`,
      uid, ...whereParams),
    bookId ? dbGet(`SELECT COUNT(*) c FROM gallery g LEFT JOIN books b ON b.id=g.book_id
      WHERE ${where}`, ...whereParams) : Promise.resolve(null),
  ]);
  const bookIds = [...new Set(rows.map(r => r.book_id).filter(Boolean))];
  const authorNames = [...new Set(rows.map(r => r.book_author).filter(Boolean))];
  const [tropeRows, badgeRows] = await Promise.all([
    bookIds.length ? dbAll(`SELECT bt.book_id,t.id,t.kind,t.slug,t.name
        FROM book_tropes bt JOIN catalog_terms t ON t.id=bt.trope_id AND t.status='aprovada'
        WHERE bt.book_id IN (${bookIds.map(() => '?').join(',')}) ORDER BY t.name`, ...bookIds)
      : Promise.resolve([]),
    authorNames.length ? dbAll(`SELECT name,role,is_founder,is_verified FROM users
        WHERE role IN ('autor','editora','influenciador','parceiro')
          AND (name IN (${authorNames.map(() => '?').join(',')})
            OR lower(name) IN (${authorNames.map(() => '?').join(',')})) ORDER BY id`,
        ...authorNames, ...authorNames.map(n => n.toLowerCase()))
      : Promise.resolve([]),
  ]);
  const tropesByBook = new Map();
  for (const r of tropeRows) {
    if (!tropesByBook.has(r.book_id)) tropesByBook.set(r.book_id, []);
    tropesByBook.get(r.book_id).push({ id: r.id, kind: r.kind, slug: r.slug, name: r.name });
  }
  const badgesByAuthor = new Map();
  for (const r of badgeRows) {
    const key = String(r.name).toLowerCase();
    if (!badgesByAuthor.has(key))
      badgesByAuthor.set(key, { role: r.role, is_founder: r.is_founder || 0,
        is_verified: r.is_verified || 0 });
  }
  const items = rows.map(r => ({
    id: r.id, book_id: r.book_id || null, title: r.title,
    image_url: r.image_url || '', description: r.description || '',
    credit: r.credit || '', status: r.status, created_at: r.created_at,
    mine: !!r.mine && r.mine !== 'f',
    book_title: r.book_title || null,
    book: r.book_id && r.book_title ? {
      id: r.book_id, title: r.book_title, author: r.book_author || '',
      genre: r.book_genre || '', synopsis: r.book_synopsis || '',
      cover_url: r.book_cover_url || '', year: r.book_year || 0,
      pages: r.book_pages || 0, age_rating: r.book_age_rating || 'Livre',
      tropes: tropesByBook.get(r.book_id) || [],
      author_badges: badgesByAuthor.get(String(r.book_author || '').toLowerCase()) || null,
    } : null,
  }));
  return { items, total: countRow ? countRow.c : items.length };
}
async function mapPosts(rows, userId) {
  if (!rows.length) return [];
  const ids = rows.map(p => p.id);
  const ph = ids.map(() => '?').join(',');
  const bookIds = [...new Set(rows.map(p => p.book_id).filter(Boolean))];
  const [likes, comments, liked, books] = await Promise.all([
    dbAll(`SELECT post_id, COUNT(*) c FROM likes WHERE post_id IN (${ph}) GROUP BY post_id`, ...ids),
    dbAll(`SELECT post_id, COUNT(*) c FROM comments WHERE post_id IN (${ph})
      AND mod_status='aprovado' GROUP BY post_id`, ...ids),
    userId ? dbAll(`SELECT post_id FROM likes WHERE user_id=? AND post_id IN (${ph})`, userId, ...ids)
      : Promise.resolve([]),
    bookIds.length ? dbAll(`SELECT id,title,author,cover_url FROM books
      WHERE id IN (${bookIds.map(() => '?').join(',')})`, ...bookIds) : Promise.resolve([]),
  ]);
  const likeBy = new Map(likes.map(r => [r.post_id, r.c]));
  const commentBy = new Map(comments.map(r => [r.post_id, r.c]));
  const likedSet = new Set(liked.map(r => r.post_id));
  const bookBy = new Map(books.map(b => [b.id, b]));
  return rows.map(p => ({ ...p, likes: likeBy.get(p.id) || 0,
    comments_count: commentBy.get(p.id) || 0, liked: likedSet.has(p.id),
    book: p.book_id ? (bookBy.get(p.book_id) || null) : null }));
}
async function achievements(userId) {
  const r = await dbGet(`SELECT
    (SELECT COUNT(*) FROM library WHERE user_id=? AND status='lidos') read,
    (SELECT COUNT(*) FROM library WHERE user_id=? AND status='lendo') reading,
    (SELECT COUNT(*) FROM diary WHERE user_id=? AND review<>'') reviews,
    (SELECT COUNT(*) FROM posts WHERE user_id=?) posts,
    (SELECT COUNT(*) FROM club_members WHERE user_id=?) clubs,
    (SELECT COUNT(*) FROM shelves WHERE user_id=?) shelves`,
    userId, userId, userId, userId, userId, userId);
  const { read, reading, reviews, posts, clubs, shelves } = r;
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


/* ---------- Clubes de Leitura completos (v78): regras no servidor ----------
   Quem vê o quê (imposto aqui, não só na tela):
   - Visitante: só o básico de clube público aprovado (nome,
     descrição, regras, privacidade, nº de membros, criador e
     leitura atual). Clube privado nem aparece para visitante.
   - Logado não-membro: básico de qualquer clube aprovado (para
     pedir entrada no privado) e, no público, leituras/cronograma/
     votações/participantes em leitura. Chat e progresso detalhado
     são só de membros.
   - Membro: tudo do clube; progresso só edita o próprio; voto é
     um por pessoa e pode ser trocado enquanto a votação estiver
     aberta, com resultado parcial visível para quem vê votações.
   - Moderador do clube: fixa/desafixa, exclui mensagens e publica
     comunicados. Admin do clube (e criador): além disso edita o
     clube, aprova entradas, gerencia papéis/participantes,
     leituras, cronograma e votações, e vê a participação geral.
   - Criador nunca é removido, rebaixado nem sai do próprio clube.
   - Admin da plataforma modera qualquer clube (mesmos poderes de
     admin do clube), sem precisar ser membro; votar e progresso
     continuam exigindo ser membro.
   Atualização do chat: polling curto (5s) buscando as últimas
   mensagens + fixadas + reações em poucas consultas agrupadas,
   deduplicando por id no cliente e com client_msg_id idempotente
   no servidor — o mesmo padrão do chat privado. */
const CLUB_ROLES = ['membro', 'moderador', 'admin'];
const CLUB_BOOK_STATUSES = ['atual', 'proxima', 'lido'];
const CLUB_GOAL_KINDS = ['meta', 'discussao', 'encontro', 'final', 'outro'];
const CLUB_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍', '👏', '🔥', '📚', '🦊'];
const clubPrivacy = v => ['publico', 'privado'].includes(String(v || '').trim().toLowerCase())
  ? String(v).trim().toLowerCase() : null;
const clubDateOpt = v => {
  const s = String(v || '').trim();
  if (!s) return '';
  return validRadarDate(s, 1900) || null;
};
const clubDateTimeOpt = v => {
  const s = String(v || '').trim();
  if (!s) return '';
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (!m || !validRadarDate(m[1], 1900) || +m[2] > 23 || +m[3] > 59) return null;
  return `${m[1]}T${m[2]}:${m[3]}`;
};
function clubProgressPercent(pages, chapters, bookPages, totalChapters, status) {
  if (status === 'concluido') return 100;
  if (status === 'nao-iniciado') return 0;
  const byPages = bookPages > 0 ? (pages / bookPages) * 100 : 0;
  const byChapters = totalChapters > 0 ? (chapters / totalChapters) * 100 : 0;
  return Math.max(0, Math.min(100, Math.round(Math.max(byPages, byChapters))));
}
async function clubContext(clubId, user) {
  const uid = user?.id || 0;
  const club = await dbGet(`SELECT c.*, u.name AS owner_name, u.username AS owner_username,
      u.role AS owner_role, u.is_founder AS owner_is_founder,
      u.is_verified AS owner_is_verified, ${AVATAR_COLS},
      b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
      b.pages AS book_pages, b.age_rating AS book_age_rating,
      (SELECT COUNT(*) FROM club_members m WHERE m.club_id=c.id) AS members,
      m.role AS my_role_raw,
      r.status AS request_status, r.id AS request_id
    FROM clubs c JOIN users u ON u.id=c.owner_id ${AVATAR_JOIN}
    LEFT JOIN books b ON b.id=c.current_book_id
    LEFT JOIN club_members m ON m.club_id=c.id AND m.user_id=?
    LEFT JOIN club_join_requests r ON r.club_id=c.id AND r.user_id=?
    WHERE c.id=?`, uid, uid, clubId);
  if (!club) return null;
  const isPlatformAdmin = !!user?.is_admin;
  if (club.mod_status !== 'aprovado' && club.owner_id !== uid && !isPlatformAdmin) return null;
  if (club.privacy === 'privado' && !user) return null;
  const isCreator = !!user && club.owner_id === user.id;
  const member = !!user && (isCreator || !!club.my_role_raw);
  const role = isCreator ? 'criador' : (club.my_role_raw || null);
  const isClubAdmin = isCreator || role === 'admin';
  const isModerator = isClubAdmin || role === 'moderador';
  return { club, user, member, role, isCreator, isClubAdmin, isModerator,
    isPlatformAdmin,
    canManage: isClubAdmin || isPlatformAdmin,
    canModerateChat: isModerator || isPlatformAdmin,
    canViewContent: member || isPlatformAdmin || (club.privacy === 'publico' && !!user),
    canViewChat: member || isPlatformAdmin };
}
function clubView(ctx) {
  const c = ctx.club;
  const basicOnly = !ctx.canViewContent;
  const minor = ctx.user && ageOf(ctx.user) < 18;
  const adultCurrent = minor && ['18', 'Adulto'].includes(String(c.book_age_rating || ''));
  return {
    id: c.id, name: c.name, description: c.description || '', rules: c.rules || '',
    privacy: c.privacy || 'publico', is_official: c.is_official || 0,
    mod_status: (ctx.isCreator || ctx.isPlatformAdmin) ? c.mod_status : 'aprovado',
    members: c.members || 0, created_at: c.created_at,
    owner_id: c.owner_id, owner_name: c.owner_name, owner_username: c.owner_username,
    owner_role: c.owner_role, owner_is_founder: c.owner_is_founder || 0,
    owner_is_verified: c.owner_is_verified || 0,
    avatar_kind: c.avatar_kind, avatar_biblo_key: c.avatar_biblo_key,
    avatar_biblo_name: c.avatar_biblo_name, avatar_biblo_rarity: c.avatar_biblo_rarity,
    avatar_version: c.avatar_version,
    schedule: basicOnly ? '' : (c.schedule || ''),
    current_book: (!basicOnly || c.privacy === 'publico') && c.current_book_id ? {
      id: c.current_book_id,
      title: adultCurrent ? 'Livro 18+' : (c.book_title || ''),
      author: adultCurrent ? '' : (c.book_author || ''),
      cover_url: adultCurrent ? '' : (c.book_cover || ''),
      pages: c.book_pages || 0, restricted: !!adultCurrent,
    } : null,
    joined: ctx.member, my_role: ctx.role,
    request_status: ctx.member ? null : (c.request_status || null),
    can_manage: ctx.canManage, can_moderate_chat: ctx.canModerateChat,
    can_view_content: ctx.canViewContent, can_view_chat: ctx.canViewChat,
    is_creator: ctx.isCreator, is_platform_admin: ctx.isPlatformAdmin,
  };
}
async function notifyClubPeople(clubId, exceptId, text, link, roles = null) {
  const rows = roles
    ? await dbAll(`SELECT m.user_id FROM club_members m JOIN clubs c ON c.id=m.club_id
        WHERE m.club_id=? AND (m.role IN (${roles.map(() => '?').join(',')}) OR c.owner_id=m.user_id)`,
        clubId, ...roles)
    : await dbAll('SELECT user_id FROM club_members WHERE club_id=?', clubId);
  const ids = [...new Set(rows.map(r => r.user_id))].filter(id => id && id !== exceptId);
  await Promise.all(ids.map(id => notify(id, text, link, 'clubes', {}).catch(() => {})));
}
async function syncClubCurrent(clubId) {
  const row = await dbGet(`SELECT book_id FROM club_books
    WHERE club_id=? AND status='atual' ORDER BY id LIMIT 1`, clubId);
  await dbRun('UPDATE clubs SET current_book_id=? WHERE id=?', row?.book_id || null, clubId);
}
async function setClubBookStatus(clubId, clubBookId, status) {
  if (status === 'atual') {
    await dbRun(`UPDATE club_books SET status='lido', finished_at=datetime('now')
      WHERE club_id=? AND status='atual' AND id<>?`, clubId, clubBookId);
    await dbRun(`UPDATE club_books SET status='atual', finished_at='',
      started_at=CASE WHEN started_at='' OR started_at IS NULL THEN datetime('now') ELSE started_at END
      WHERE id=?`, clubBookId);
  } else if (status === 'lido') {
    await dbRun(`UPDATE club_books SET status='lido', finished_at=datetime('now') WHERE id=?`, clubBookId);
  } else {
    await dbRun(`UPDATE club_books SET status='proxima', finished_at='' WHERE id=?`, clubBookId);
  }
  await syncClubCurrent(clubId);
}
async function validClubBook(bookId, user) {
  const book = await dbGet('SELECT * FROM books WHERE id=?', bookId);
  if (!book || !bookVisible(book, user)) return { error: 'Livro não encontrado no catálogo.' };
  if (user && ageOf(user) < 18 && isAdultBook(book))
    return { error: 'Esse livro é 18+ e não pode entrar aqui para a sua idade.' };
  return { book };
}
function clubBookRowView(r, user, withProgressDetail = true) {
  const minor = user && ageOf(user) < 18;
  const restricted = minor && ['18', 'Adulto'].includes(String(r.age_rating || ''));
  return {
    id: r.id, club_id: r.club_id, book_id: r.book_id, status: r.status,
    scheduled_date: r.scheduled_date || '', start_date: r.start_date || '',
    end_date: r.end_date || '', total_chapters: r.total_chapters || 0,
    sort_order: r.sort_order || 0, started_at: r.started_at || '',
    finished_at: r.finished_at || '', created_at: r.created_at,
    book: { id: r.book_id, title: restricted ? 'Livro 18+' : r.title,
      author: restricted ? '' : (r.author || ''), genre: r.genre || '',
      synopsis: restricted ? '' : (r.synopsis || ''),
      cover_url: restricted ? '' : (r.cover_url || ''),
      pages: r.pages || 0, year: r.year || 0, age_rating: r.age_rating || 'Livre',
      format: r.format || 'físico', restricted: !!restricted },
    participants: r.participants || 0,
    avg_percent: r.avg_percent ? Math.round(r.avg_percent) : 0,
    completed: r.completed || 0,
    my_progress: withProgressDetail && r.my_status ? {
      pages_read: r.my_pages || 0, chapters_read: r.my_chapters || 0,
      percent: r.my_percent || 0, status: r.my_status,
      updated_at: r.my_updated_at || '',
    } : null,
  };
}
const CLUB_BOOKS_SQL = `SELECT cb.*, b.title, b.author, b.genre, b.synopsis, b.cover_url,
    b.pages, b.year, b.age_rating, b.format,
    COALESCE(p.participants,0) AS participants, COALESCE(p.avg_percent,0) AS avg_percent,
    COALESCE(p.completed,0) AS completed,
    mp.pages_read AS my_pages, mp.chapters_read AS my_chapters,
    mp.percent AS my_percent, mp.status AS my_status, mp.updated_at AS my_updated_at
  FROM club_books cb JOIN books b ON b.id=cb.book_id
  LEFT JOIN (SELECT club_book_id, COUNT(*) AS participants, AVG(percent) AS avg_percent,
      SUM(CASE WHEN status='concluido' THEN 1 ELSE 0 END) AS completed
    FROM club_progress GROUP BY club_book_id) p ON p.club_book_id=cb.id
  LEFT JOIN club_progress mp ON mp.club_book_id=cb.id AND mp.user_id=?`;
async function clubPostsView(ctx, rows, sharedReactions = null) {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const reactions = sharedReactions || await dbAll(`SELECT r.post_id, r.emoji, r.user_id, u.name
    FROM club_post_reactions r JOIN users u ON u.id=r.user_id
    WHERE r.post_id IN (${ids.map(() => '?').join(',')}) ORDER BY r.created_at`, ...ids);
  const byPost = new Map();
  for (const r of reactions) {
    if (!byPost.has(r.post_id)) byPost.set(r.post_id, { list: [], mine: '' });
    const entry = byPost.get(r.post_id);
    let g = entry.list.find(x => x.emoji === r.emoji);
    if (!g) { g = { emoji: r.emoji, count: 0, users: [] }; entry.list.push(g); }
    g.count++; g.users.push({ id: r.user_id, name: r.name });
    if (ctx.user && r.user_id === ctx.user.id) entry.mine = r.emoji;
  }
  const minor = ctx.user && ageOf(ctx.user) < 18;
  return rows.map(r => {
    const restricted = minor && ['18', 'Adulto'].includes(String(r.book_age_rating || ''));
    return {
      id: r.id, club_id: r.club_id, user_id: r.user_id,
      text: r.is_deleted ? '' : (r.text || ''),
      kind: r.kind || 'mensagem', is_spoiler: r.is_spoiler || 0,
      is_pinned: r.is_pinned || 0, is_deleted: r.is_deleted || 0,
      mod_status: r.mod_status, created_at: r.created_at,
      client_msg_id: r.client_msg_id || '',
      name: r.name, username: r.username, role: r.role,
      is_founder: r.is_founder || 0, is_verified: r.is_verified || 0,
      is_admin: r.is_admin || 0, is_chief_admin: r.is_chief_admin || 0,
      avatar_kind: r.avatar_kind, avatar_biblo_key: r.avatar_biblo_key,
      avatar_biblo_name: r.avatar_biblo_name, avatar_biblo_rarity: r.avatar_biblo_rarity,
      avatar_version: r.avatar_version,
      club_role: r.user_id === ctx.club.owner_id ? 'criador' : (r.author_club_role || null),
      reply_to: r.reply_to_id ? { id: r.reply_to_id,
        author_name: r.reply_author_name || '',
        text: r.reply_is_deleted ? '' : String(r.reply_text || '').slice(0, 160),
        is_deleted: r.reply_is_deleted || 0 } : null,
      book: r.book_id && r.book_title ? { id: r.book_id,
        title: restricted ? 'Livro 18+' : r.book_title,
        author: restricted ? '' : (r.book_author || ''),
        cover_url: restricted ? '' : (r.book_cover || ''),
        pages: r.book_pages || 0, restricted: !!restricted } : null,
      club_book_id: r.club_book_id || null,
      reactions: byPost.get(r.id)?.list || [],
      my_reaction: byPost.get(r.id)?.mine || '',
    };
  });
}
async function fetchClubPosts(ctx, { afterId = 0, clubBookId = 0, limit = 100, exactId = 0, pinnedOnly = false } = {}) {
  const uid = ctx.user?.id || 0;
  const mod = ctx.canModerateChat ? 1 : 0;
  const where = `cp.club_id=? AND (cp.mod_status='aprovado' OR cp.user_id=? OR ?=1)
    ${clubBookId ? 'AND cp.club_book_id=?' : ''} ${afterId ? 'AND cp.id>?' : ''}
    ${exactId ? 'AND cp.id=?' : ''}`;
  const params = [ctx.club.id, uid, mod,
    ...(clubBookId ? [clubBookId] : []), ...(afterId ? [afterId] : []),
    ...(exactId ? [exactId] : [])];
  const cols = `cp.*, u.name, u.username, u.is_admin, u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS},
    m.role AS author_club_role,
    b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
    b.pages AS book_pages, b.age_rating AS book_age_rating,
    rp.text AS reply_text, rp.is_deleted AS reply_is_deleted,
    ru.name AS reply_author_name`;
  const joins = `FROM club_posts cp JOIN users u ON u.id=cp.user_id ${AVATAR_JOIN}
    LEFT JOIN club_members m ON m.club_id=cp.club_id AND m.user_id=cp.user_id
    LEFT JOIN books b ON b.id=cp.book_id
    LEFT JOIN club_posts rp ON rp.id=cp.reply_to_id
    LEFT JOIN users ru ON ru.id=rp.user_id`;
  const [rows, pinnedRows] = await Promise.all([
    pinnedOnly ? Promise.resolve([]) : (afterId || exactId)
      ? dbAll(`SELECT ${cols} ${joins} WHERE ${where} ORDER BY cp.id LIMIT ${limit}`, ...params)
      : dbAll(`SELECT ${cols} ${joins} WHERE ${where}
          AND cp.id IN (SELECT id FROM club_posts WHERE club_id=? ${clubBookId ? 'AND club_book_id=?' : ''}
            ORDER BY id DESC LIMIT ${limit}) ORDER BY cp.id`,
          ...params, ctx.club.id, ...(clubBookId ? [clubBookId] : [])),
    clubBookId ? Promise.resolve([]) : dbAll(`SELECT ${cols} ${joins}
      WHERE cp.club_id=? AND cp.is_pinned=1 AND cp.is_deleted=0
        AND (cp.mod_status='aprovado' OR cp.user_id=? OR ?=1)
      ORDER BY cp.id DESC LIMIT 20`, ctx.club.id, uid, mod),
  ]);
  const allIds = [...new Set([...rows, ...pinnedRows].map(r => r.id))];
  const reactions = allIds.length ? await dbAll(
    `SELECT r.post_id, r.emoji, r.user_id, u.name
     FROM club_post_reactions r JOIN users u ON u.id=r.user_id
     WHERE r.post_id IN (${allIds.map(() => '?').join(',')}) ORDER BY r.created_at`,
    ...allIds) : [];
  const [posts, pinned] = await Promise.all([
    clubPostsView(ctx, rows, reactions), clubPostsView(ctx, pinnedRows, reactions)]);
  return { posts, pinned };
}

async function handleClubs(req, res, url, route, method, body, user, needAuth) {
  const fail = (status, error) => { send(res, status, { error }); return true; };

  if (route === 'clubs' && method === 'GET') {
    const uid = user?.id || 0;
    const rows = await dbAll(`SELECT c.*, u.name AS owner_name, u.username AS owner_username,
        u.role AS owner_role, u.is_founder AS owner_is_founder,
        u.is_verified AS owner_is_verified, ${AVATAR_COLS},
        b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
        b.pages AS book_pages, b.age_rating AS book_age_rating,
        (SELECT COUNT(*) FROM club_members m WHERE m.club_id=c.id) AS members,
        m.role AS my_role_raw, r.status AS request_status, r.id AS request_id
      FROM clubs c JOIN users u ON u.id=c.owner_id ${AVATAR_JOIN}
      LEFT JOIN books b ON b.id=c.current_book_id
      LEFT JOIN club_members m ON m.club_id=c.id AND m.user_id=?
      LEFT JOIN club_join_requests r ON r.club_id=c.id AND r.user_id=?
      WHERE (c.mod_status='aprovado' OR c.owner_id=? OR ?=1)
        AND (?=1 OR c.privacy='publico' OR m.user_id IS NOT NULL OR c.owner_id=?)
      ORDER BY c.is_official DESC, c.id DESC`,
      uid, uid, uid, user?.is_admin ? 1 : 0, user ? 1 : 0, uid);
    return send(res, 200, { clubs: rows.map(c => clubView({
      club: c, user,
      member: !!user && (c.owner_id === uid || !!c.my_role_raw),
      role: c.owner_id === uid && user ? 'criador' : (c.my_role_raw || null),
      isCreator: !!user && c.owner_id === uid,
      isClubAdmin: !!user && (c.owner_id === uid || c.my_role_raw === 'admin'),
      isModerator: !!user && (c.owner_id === uid || ['admin', 'moderador'].includes(c.my_role_raw)),
      isPlatformAdmin: !!user?.is_admin,
      canManage: !!user && (c.owner_id === uid || c.my_role_raw === 'admin' || user.is_admin),
      canModerateChat: !!user && (c.owner_id === uid || ['admin', 'moderador'].includes(c.my_role_raw) || user.is_admin),
      canViewContent: !!user && (c.owner_id === uid || !!c.my_role_raw || user.is_admin || c.privacy === 'publico'),
      canViewChat: !!user && (c.owner_id === uid || !!c.my_role_raw || user.is_admin),
    })) }), true;
  }

  if (route === 'clubs' && method === 'POST') {
    if (needAuth()) return true;
    const name = esc(body.name).trim().slice(0, 120);
    if (!name) return fail(400, 'Dê um nome ao clube.');
    const privacy = clubPrivacy(body.privacy || 'publico');
    if (!privacy) return fail(400, 'Escolha se o clube é público ou privado.');
    let currentBook = null;
    if (+body.current_book_id) {
      const check = await validClubBook(+body.current_book_id, user);
      if (check.error) return fail(400, check.error);
      currentBook = check.book;
    }
    const info = await dbRun(`INSERT INTO clubs(name,description,rules,privacy,owner_id,
        current_book_id,schedule,mod_status) VALUES(?,?,?,?,?,?,?,?)`,
      name, esc(body.description).trim().slice(0, 2000),
      esc(body.rules).trim().slice(0, 3000), privacy, user.id,
      currentBook?.id || null, esc(body.schedule).trim().slice(0, 500),
      modStatusFor(user, 'club'));
    const clubId = Number(info.lastInsertRowid);
    await dbRun(`INSERT INTO club_members(club_id,user_id,role,joined_at)
      VALUES(?,?,?,datetime('now'))`, clubId, user.id, 'admin');
    if (currentBook)
      await dbRun(`INSERT INTO club_books(club_id,book_id,status,added_by,started_at)
        VALUES(?,?,'atual',?,datetime('now'))`, clubId, currentBook.id, user.id);
    const pending = await submitForApproval(user, 'club', clubId, name);
    await logActivity(user.id, `criou o clube ${name}`);
    return send(res, 201, { id: clubId, pending, note: pending ? PENDING_NOTE : '' }), true;
  }

  const idMatch = route.match(/^clubs\/(\d+)(?:\/(.*))?$/);
  if (!idMatch) return false;
  const clubId = +idMatch[1];
  const rest = idMatch[2] || '';
  const ctx = await clubContext(clubId, user);
  if (!ctx) return fail(404, 'Clube não encontrado.');
  const club = ctx.club;
  const link = '#/clubes/' + clubId;

  if (!rest && method === 'GET') {
    let currentReading = null, pinned = [], requestsPending = 0;
    const jobs = [];
    if (ctx.canViewContent) jobs.push((async () => {
      const row = await dbGet(`${CLUB_BOOKS_SQL}
        WHERE cb.club_id=? AND cb.status='atual' ORDER BY cb.id LIMIT 1`,
        user?.id || 0, clubId);
      currentReading = row ? clubBookRowView(row, user, ctx.member) : null;
    })());
    if (ctx.canViewChat) jobs.push((async () => {
      pinned = (await fetchClubPosts(ctx, { pinnedOnly: true })).pinned;
    })());
    if (ctx.canManage) jobs.push((async () => {
      requestsPending = (await dbGet(`SELECT COUNT(*) c FROM club_join_requests
        WHERE club_id=? AND status='pendente'`, clubId)).c;
    })());
    await Promise.all(jobs);
    return send(res, 200, { club: clubView(ctx), current_reading: currentReading,
      pinned, requests_pending: requestsPending }), true;
  }

  if (!rest && method === 'PUT') {
    if (needAuth()) return true;
    if (!ctx.canManage) return fail(403, 'Só admins do clube podem editar as informações do clube.');
    const name = body.name === undefined ? club.name : esc(body.name).trim().slice(0, 120);
    if (!name) return fail(400, 'Dê um nome ao clube.');
    const privacy = body.privacy === undefined ? club.privacy : clubPrivacy(body.privacy);
    if (!privacy) return fail(400, 'Escolha se o clube é público ou privado.');
    await dbRun(`UPDATE clubs SET name=?, description=?, rules=?, privacy=?, schedule=?,
        updated_at=datetime('now') WHERE id=?`, name,
      body.description === undefined ? club.description : esc(body.description).trim().slice(0, 2000),
      body.rules === undefined ? (club.rules || '') : esc(body.rules).trim().slice(0, 3000),
      privacy,
      body.schedule === undefined ? (club.schedule || '') : esc(body.schedule).trim().slice(0, 500),
      clubId);
    const fresh = await clubContext(clubId, user);
    return send(res, 200, { ok: true, club: clubView(fresh) }), true;
  }

  if (rest === 'join' && method === 'POST') {
    if (needAuth()) return true;
    if (ctx.member) return send(res, 200, { joined: true, already: true }), true;
    if (club.privacy === 'privado' && !ctx.isPlatformAdmin) {
      await dbRun(`INSERT INTO club_join_requests(club_id,user_id,status,message)
        VALUES(?,?,'pendente',?)
        ON CONFLICT(club_id,user_id) DO UPDATE SET status='pendente',
          message=excluded.message, decided_by=NULL, decided_at='',
          created_at=datetime('now')`,
        clubId, user.id, esc(body.message).trim().slice(0, 500));
      await notifyClubPeople(clubId, user.id,
        `${user.name} pediu para entrar no clube “${club.name}”.`,
        link + '?aba=participantes', ['admin']);
      return send(res, 200, { joined: false, requested: true,
        note: 'Pedido enviado. Um admin do clube precisa aprovar sua entrada.' }), true;
    }
    await dbRun(`INSERT OR IGNORE INTO club_members(club_id,user_id,role,joined_at)
      VALUES(?,?,'membro',datetime('now'))`, clubId, user.id);
    await dbRun('DELETE FROM club_join_requests WHERE club_id=? AND user_id=?', clubId, user.id);
    await logActivity(user.id, `entrou no clube ${club.name}`);
    return send(res, 200, { joined: true }), true;
  }

  if (rest === 'leave' && method === 'POST') {
    if (needAuth()) return true;
    if (ctx.isCreator)
      return fail(403, 'Quem criou o clube não pode sair dele. Passe a administração para outra pessoa ou fale com a equipe do Biblibooks.');
    if (!ctx.member) return fail(400, 'Você não participa deste clube.');
    await dbRun('DELETE FROM club_members WHERE club_id=? AND user_id=?', clubId, user.id);
    await dbRun('DELETE FROM club_join_requests WHERE club_id=? AND user_id=?', clubId, user.id);
    return send(res, 200, { joined: false }), true;
  }

  if (rest === 'members' && method === 'GET') {
    if (!ctx.canViewContent)
      return fail(403, 'Os participantes de um clube privado só aparecem para quem participa dele.');
    const rows = await dbAll(`SELECT u.id, u.name, u.username, u.bio, u.is_admin,
        u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS},
        m.role AS club_role, m.joined_at,
        COALESCE(ms.messages,0) AS messages,
        COALESCE(pr.completed,0) AS books_completed,
        COALESCE(pr.avg_percent,0) AS avg_percent,
        COALESCE(pr.participations,0) AS participations,
        ms.last_message_at
      FROM club_members m JOIN users u ON u.id=m.user_id ${AVATAR_JOIN}
      LEFT JOIN (SELECT user_id, COUNT(*) AS messages, MAX(created_at) AS last_message_at
        FROM club_posts WHERE club_id=? AND is_deleted=0 GROUP BY user_id) ms ON ms.user_id=u.id
      LEFT JOIN (SELECT p.user_id, COUNT(*) AS participations,
          SUM(CASE WHEN p.status='concluido' THEN 1 ELSE 0 END) AS completed,
          AVG(p.percent) AS avg_percent
        FROM club_progress p JOIN club_books cb ON cb.id=p.club_book_id
        WHERE cb.club_id=? GROUP BY p.user_id) pr ON pr.user_id=u.id
      WHERE m.club_id=?
      ORDER BY CASE WHEN u.id=? THEN 0 WHEN m.role='admin' THEN 1
        WHEN m.role='moderador' THEN 2 ELSE 3 END, u.name`,
      clubId, clubId, clubId, club.owner_id);
    return send(res, 200, { members: rows.map(r => ({
      id: r.id, name: r.name, username: r.username, bio: r.bio || '',
      role: r.role, is_founder: r.is_founder || 0, is_verified: r.is_verified || 0,
      is_admin: r.is_admin || 0, is_chief_admin: r.is_chief_admin || 0,
      avatar_kind: r.avatar_kind, avatar_biblo_key: r.avatar_biblo_key,
      avatar_biblo_name: r.avatar_biblo_name, avatar_biblo_rarity: r.avatar_biblo_rarity,
      avatar_version: r.avatar_version,
      club_role: r.id === club.owner_id ? 'criador' : (r.club_role || 'membro'),
      joined_at: r.joined_at || '',
      ...(ctx.canManage || (user && r.id === user.id) ? {
        participation: { messages: r.messages || 0,
          books_completed: r.books_completed || 0,
          avg_percent: r.avg_percent ? Math.round(r.avg_percent) : 0,
          participations: r.participations || 0,
          last_message_at: r.last_message_at || '' },
      } : {}),
    })) }), true;
  }

  if (rest === 'participation' && method === 'GET') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'A participação geral do clube só aparece para admins do clube.');
    const [members, current] = await Promise.all([
      dbAll(`SELECT u.id, u.name, u.username, m.role AS club_role,
          COALESCE(ms.messages,0) AS messages, ms.last_message_at,
          COALESCE(pr.completed,0) AS books_completed,
          COALESCE(pr.avg_percent,0) AS avg_percent,
          COALESCE(pr.participations,0) AS participations
        FROM club_members m JOIN users u ON u.id=m.user_id
        LEFT JOIN (SELECT user_id, COUNT(*) AS messages, MAX(created_at) AS last_message_at
          FROM club_posts WHERE club_id=? AND is_deleted=0 GROUP BY user_id) ms ON ms.user_id=u.id
        LEFT JOIN (SELECT p.user_id, COUNT(*) AS participations,
            SUM(CASE WHEN p.status='concluido' THEN 1 ELSE 0 END) AS completed,
            AVG(p.percent) AS avg_percent
          FROM club_progress p JOIN club_books cb ON cb.id=p.club_book_id
          WHERE cb.club_id=? GROUP BY p.user_id) pr ON pr.user_id=u.id
        WHERE m.club_id=? ORDER BY u.name`, clubId, clubId, clubId),
      dbGet(`SELECT cb.id, b.title,
          (SELECT COUNT(*) FROM club_members WHERE club_id=?) AS members,
          COALESCE(p.participants,0) AS participants,
          COALESCE(p.completed,0) AS completed,
          COALESCE(p.avg_percent,0) AS avg_percent
        FROM club_books cb JOIN books b ON b.id=cb.book_id
        LEFT JOIN (SELECT club_book_id, COUNT(*) AS participants,
            SUM(CASE WHEN status='concluido' THEN 1 ELSE 0 END) AS completed,
            AVG(percent) AS avg_percent FROM club_progress GROUP BY club_book_id) p
          ON p.club_book_id=cb.id
        WHERE cb.club_id=? AND cb.status='atual' ORDER BY cb.id LIMIT 1`, clubId, clubId),
    ]);
    return send(res, 200, {
      members: members.map(r => ({ ...r,
        club_role: r.id === club.owner_id ? 'criador' : (r.club_role || 'membro'),
        avg_percent: r.avg_percent ? Math.round(r.avg_percent) : 0 })),
      current_reading: current ? { ...current,
        avg_percent: current.avg_percent ? Math.round(current.avg_percent) : 0 } : null,
    }), true;
  }

  const memberMatch = rest.match(/^members\/(\d+)(?:\/(role))?$/);
  if (memberMatch && (method === 'POST' || method === 'DELETE')) {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem gerenciar participantes e papéis.');
    const targetId = +memberMatch[1];
    if (targetId === club.owner_id)
      return fail(403, 'Quem criou o clube não pode ser removido nem rebaixado por outra pessoa.');
    const target = await dbGet(`SELECT m.role, u.name FROM club_members m
      JOIN users u ON u.id=m.user_id WHERE m.club_id=? AND m.user_id=?`, clubId, targetId);
    if (!target) return fail(404, 'Essa pessoa não participa do clube.');
    if (memberMatch[2] === 'role' && method === 'POST') {
      const role = String(body.role || '').trim().toLowerCase();
      if (!CLUB_ROLES.includes(role)) return fail(400, 'Escolha um papel válido: membro, moderador ou admin.');
      await dbRun('UPDATE club_members SET role=? WHERE club_id=? AND user_id=?',
        role, clubId, targetId);
      if (targetId !== user.id)
        await notify(targetId,
          `Seu papel no clube “${club.name}” agora é ${role === 'admin' ? 'admin do clube' : role}.`,
          link, 'clubes', { actor_id: user.id }).catch(() => {});
      return send(res, 200, { ok: true, role }), true;
    }
    if (method === 'DELETE' && !memberMatch[2]) {
      await dbRun('DELETE FROM club_members WHERE club_id=? AND user_id=?', clubId, targetId);
      await dbRun('DELETE FROM club_join_requests WHERE club_id=? AND user_id=?', clubId, targetId);
      if (targetId !== user.id)
        await notify(targetId, `Você foi removido(a) do clube “${club.name}”.`,
          '#/clubes', 'clubes', { actor_id: user.id }).catch(() => {});
      return send(res, 200, { ok: true, removed: true }), true;
    }
    return fail(405, 'Método não permitido.');
  }

  if (rest === 'requests' && method === 'GET') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'As solicitações de entrada só aparecem para admins do clube.');
    const rows = await dbAll(`SELECT r.id, r.user_id, r.status, r.message, r.created_at,
        u.name, u.username, u.is_admin, u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS}
      FROM club_join_requests r JOIN users u ON u.id=r.user_id ${AVATAR_JOIN}
      WHERE r.club_id=? ORDER BY CASE WHEN r.status='pendente' THEN 0 ELSE 1 END, r.id DESC
      LIMIT 100`, clubId);
    return send(res, 200, { requests: rows }), true;
  }
  const requestMatch = rest.match(/^requests\/(\d+)\/decide$/);
  if (requestMatch && method === 'POST') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem aprovar ou recusar entradas.');
    const decision = String(body.decision || '').trim().toLowerCase();
    if (!['aprovada', 'recusada'].includes(decision))
      return fail(400, 'Escolha aprovar ou recusar a solicitação.');
    const request = await dbGet('SELECT * FROM club_join_requests WHERE id=? AND club_id=?',
      +requestMatch[1], clubId);
    if (!request) return fail(404, 'Solicitação não encontrada.');
    if (request.status !== 'pendente')
      return fail(400, 'Essa solicitação já foi decidida.');
    await dbRun(`UPDATE club_join_requests SET status=?, decided_by=?,
      decided_at=datetime('now') WHERE id=?`, decision, user.id, request.id);
    if (decision === 'aprovada')
      await dbRun(`INSERT OR IGNORE INTO club_members(club_id,user_id,role,joined_at)
        VALUES(?,?,'membro',datetime('now'))`, clubId, request.user_id);
    await notify(request.user_id, decision === 'aprovada'
      ? `Sua entrada no clube “${club.name}” foi aprovada. Bem-vindo(a)!`
      : `Sua solicitação para entrar no clube “${club.name}” não foi aprovada desta vez.`,
      decision === 'aprovada' ? link : '#/clubes', 'clubes',
      { actor_id: user.id }).catch(() => {});
    return send(res, 200, { ok: true, status: decision }), true;
  }

  /* ----- conversa do clube: só texto, só membros ----- */
  if (rest === 'posts' && method === 'GET') {
    if (needAuth()) return true;
    if (!ctx.canViewChat)
      return fail(403, club.privacy === 'privado'
        ? 'A conversa de um clube privado só aparece para quem participa dele.'
        : 'Entre no clube para participar da conversa.');
    const afterId = Math.max(0, +url.searchParams.get('after_id') || 0);
    const clubBookId = Math.max(0, +url.searchParams.get('club_book_id') || 0);
    if (clubBookId && !(await dbGet(
      'SELECT 1 FROM club_books WHERE id=? AND club_id=?', clubBookId, clubId)))
      return fail(404, 'Leitura não encontrada neste clube.');
    const { posts, pinned } = await fetchClubPosts(ctx,
      { afterId, clubBookId, limit: 100 });
    return send(res, 200, { posts, pinned }), true;
  }
  if (rest === 'posts' && method === 'POST') {
    if (needAuth()) return true;
    if (!ctx.canViewChat)
      return fail(403, 'Entre no clube para participar da conversa.');
    const mediaFields = ['image_url', 'video_url', 'file_url', 'gif_url', 'attachment',
      'attachments', 'media', 'image', 'video', 'file', 'gif', 'audio_url', 'sticker'];
    if (mediaFields.some(f => body[f] !== undefined && body[f] !== null && body[f] !== ''))
      return fail(400, 'A conversa do clube é só de texto: sem fotos, vídeos, arquivos ou GIFs.');
    const text = esc(body.text).trim().slice(0, 2000);
    if (/data:(image|video|audio|application)\//i.test(text)
        || /!\[[^\]]*\]\(/.test(text) || /<(img|video|audio|iframe)\b/i.test(text))
      return fail(400, 'A conversa do clube é só de texto: sem fotos, vídeos, arquivos ou GIFs.');
    const kind = String(body.kind || 'mensagem').trim().toLowerCase();
    if (!['mensagem', 'comunicado'].includes(kind))
      return fail(400, 'Tipo de mensagem inválido.');
    if (kind === 'comunicado' && !ctx.canModerateChat)
      return fail(403, 'Só admins e moderadores do clube podem publicar comunicados oficiais.');
    let book = null;
    if (+body.book_id) {
      const check = await validClubBook(+body.book_id, user);
      if (check.error) return fail(400, check.error);
      book = check.book;
    }
    if (!text && !book) return fail(400, 'Escreva uma mensagem ou compartilhe um livro do catálogo.');
    let replyTo = null;
    if (+body.reply_to_id) {
      replyTo = await dbGet('SELECT id FROM club_posts WHERE id=? AND club_id=?',
        +body.reply_to_id, clubId);
      if (!replyTo) return fail(400, 'A mensagem respondida não está neste clube.');
    }
    let clubBookId = null;
    if (+body.club_book_id) {
      const row = await dbGet('SELECT id FROM club_books WHERE id=? AND club_id=?',
        +body.club_book_id, clubId);
      if (!row) return fail(400, 'Essa leitura não está neste clube.');
      clubBookId = row.id;
    }
    const clientMsgId = /^[A-Za-z0-9-]{8,80}$/.test(String(body.client_msg_id || ''))
      ? String(body.client_msg_id) : '';
    const existingPost = async () => clientMsgId
      ? dbGet('SELECT id FROM club_posts WHERE club_id=? AND user_id=? AND client_msg_id=?',
          clubId, user.id, clientMsgId) : null;
    const dup = await existingPost();
    if (dup) {
      const { posts } = await fetchClubPosts(ctx, { exactId: dup.id, limit: 1 });
      return send(res, 200, { ok: true, duplicate: true,
        message: posts.find(p => p.id === dup.id) || null }), true;
    }
    let info;
    try {
      info = await dbRun(`INSERT INTO club_posts(club_id,user_id,text,kind,is_spoiler,
          is_pinned,pinned_by,pinned_at,reply_to_id,book_id,club_book_id,
          client_msg_id,mod_status)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?, 'aprovado')`,
        clubId, user.id, text, kind, body.is_spoiler ? 1 : 0,
        kind === 'comunicado' ? 1 : 0,
        kind === 'comunicado' ? user.id : null,
        kind === 'comunicado' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '',
        replyTo?.id || null, book?.id || null, clubBookId, clientMsgId);
    } catch (e) {
      const raced = await existingPost();
      if (raced) {
        const { posts } = await fetchClubPosts(ctx, { exactId: raced.id, limit: 1 });
        return send(res, 200, { ok: true, duplicate: true,
          message: posts.find(p => p.id === raced.id) || null }), true;
      }
      throw e;
    }
    const postId = Number(info.lastInsertRowid);
    if (kind === 'comunicado')
      await notifyClubPeople(clubId, user.id,
        `Comunicado no clube “${club.name}”: ${text.slice(0, 120)}`,
        link + '?aba=conversa');
    const { posts } = await fetchClubPosts(ctx, { exactId: postId, limit: 1 });
    return send(res, 201, { ok: true,
      message: posts.find(p => p.id === postId) || null }), true;
  }
  const postMatch = rest.match(/^posts\/(\d+)(?:\/(react|pin|report))?$/);
  if (postMatch) {
    if (needAuth()) return true;
    if (!ctx.canViewChat)
      return fail(403, 'A conversa do clube só aparece para quem participa dele.');
    const postId = +postMatch[1];
    const post = await dbGet('SELECT * FROM club_posts WHERE id=? AND club_id=?', postId, clubId);
    if (!post) return fail(404, 'Mensagem não encontrada neste clube.');
    const action = postMatch[2] || '';
    if (action === 'react' && method === 'POST') {
      if (post.is_deleted) return fail(400, 'Essa mensagem foi removida.');
      const emoji = String(body.emoji || '');
      if (!CLUB_REACTIONS.includes(emoji)) return fail(400, 'Reação inválida.');
      const existing = await dbGet(
        'SELECT emoji FROM club_post_reactions WHERE post_id=? AND user_id=?', postId, user.id);
      let result;
      if (existing && existing.emoji === emoji) {
        await dbRun('DELETE FROM club_post_reactions WHERE post_id=? AND user_id=?', postId, user.id);
        result = 'removed';
      } else {
        await dbRun(`INSERT INTO club_post_reactions(post_id,user_id,emoji) VALUES(?,?,?)
          ON CONFLICT(post_id,user_id) DO UPDATE SET emoji=excluded.emoji,
            created_at=datetime('now')`, postId, user.id, emoji);
        result = existing ? 'changed' : 'added';
      }
      const { posts } = await fetchClubPosts(ctx, { exactId: postId, limit: 1 });
      const message = posts.find(p => p.id === postId);
      return send(res, 200, { ok: true, action: result,
        reactions: message?.reactions || [], my_reaction: message?.my_reaction || '' }), true;
    }
    if (action === 'pin' && method === 'POST') {
      if (!ctx.canModerateChat)
        return fail(403, 'Só admins e moderadores do clube podem fixar mensagens.');
      if (post.is_deleted) return fail(400, 'Essa mensagem foi removida.');
      const pinned = body.pinned === undefined ? !post.is_pinned : !!body.pinned;
      await dbRun(`UPDATE club_posts SET is_pinned=?, pinned_by=?,
        pinned_at=CASE WHEN ?=1 THEN datetime('now') ELSE '' END WHERE id=?`,
        pinned ? 1 : 0, pinned ? user.id : null, pinned ? 1 : 0, postId);
      return send(res, 200, { ok: true, pinned }), true;
    }
    if (action === 'report' && method === 'POST') {
      if (post.user_id === user.id)
        return fail(400, 'Você não precisa denunciar a própria mensagem; pode excluí-la.');
      const reason = esc(body.reason).trim().slice(0, 500) || 'Mensagem denunciada no clube';
      const open = await dbGet(`SELECT id FROM reports WHERE reporter_id=?
        AND target_kind='club_post' AND target_id=? AND status='aberta'`, user.id, postId);
      if (!open) {
        await dbRun(`INSERT INTO reports(reporter_id,target_kind,target_id,reason)
          VALUES(?,'club_post',?,?)`, user.id, postId, reason);
        await notifyAdmins(user, 'Denúncia em clube',
          `${club.name}: ${reason}`, '#/admin', 'Nova denúncia em clube');
        await notifyClubPeople(clubId, user.id,
          `Uma mensagem do clube “${club.name}” foi denunciada.`,
          link + '?aba=conversa', ['admin', 'moderador']);
      }
      return send(res, 201, { ok: true, already: !!open,
        note: 'Denúncia registrada. Admins do clube e a equipe do Biblibooks foram avisados.' }), true;
    }
    if (!action && method === 'DELETE') {
      if (!(post.user_id === user.id || ctx.canModerateChat))
        return fail(403, 'Só quem escreveu, admins/moderadores do clube ou a equipe do Biblibooks podem excluir esta mensagem.');
      await dbRun(`UPDATE club_posts SET text='', book_id=NULL, is_deleted=1,
        deleted_by=?, is_pinned=0, pinned_by=NULL, pinned_at='' WHERE id=?`,
        user.id, postId);
      return send(res, 200, { ok: true, deleted: true }), true;
    }
    return fail(405, 'Método não permitido.');
  }

  /* ----- biblioteca coletiva, progresso e cronograma ----- */
  if (rest === 'books' && method === 'GET') {
    if (!ctx.canViewContent)
      return fail(403, 'As leituras de um clube privado só aparecem para quem participa dele.');
    const rows = await dbAll(`${CLUB_BOOKS_SQL} WHERE cb.club_id=?
      ORDER BY CASE cb.status WHEN 'atual' THEN 0 WHEN 'proxima' THEN 1 ELSE 2 END,
        CASE WHEN cb.scheduled_date='' THEN '9999' ELSE cb.scheduled_date END,
        cb.sort_order, cb.id`, user?.id || 0, clubId);
    return send(res, 200, { books: rows.map(r => clubBookRowView(r, user, ctx.member)) }), true;
  }
  if (rest === 'books' && method === 'POST') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem gerenciar as leituras do clube.');
    const check = await validClubBook(+body.book_id, user);
    if (check.error) return fail(400, check.error);
    const status = String(body.status || 'proxima').trim().toLowerCase();
    if (!CLUB_BOOK_STATUSES.includes(status))
      return fail(400, 'Escolha se é a leitura atual, uma próxima leitura ou um livro já lido.');
    const scheduled = clubDateOpt(body.scheduled_date);
    const start = clubDateOpt(body.start_date);
    const end = clubDateOpt(body.end_date);
    if (scheduled === null || start === null || end === null)
      return fail(400, 'Confira as datas da leitura.');
    if (start && end && end < start)
      return fail(400, 'A data de fim precisa ser depois da data de início.');
    const totalChapters = Math.max(0, Math.min(10000, +body.total_chapters || 0));
    const existing = await dbGet('SELECT * FROM club_books WHERE club_id=? AND book_id=?',
      clubId, check.book.id);
    let clubBookId;
    if (existing) {
      clubBookId = existing.id;
      await dbRun(`UPDATE club_books SET scheduled_date=?, start_date=?, end_date=?,
        total_chapters=? WHERE id=?`,
        scheduled || existing.scheduled_date || '', start || existing.start_date || '',
        end || existing.end_date || '',
        totalChapters || existing.total_chapters || 0, clubBookId);
    } else {
      const info = await dbRun(`INSERT INTO club_books(club_id,book_id,status,
          scheduled_date,start_date,end_date,total_chapters,added_by)
        VALUES(?,?,?,?,?,?,?,?)`, clubId, check.book.id, 'proxima',
        scheduled, start, end, totalChapters, user.id);
      clubBookId = Number(info.lastInsertRowid);
    }
    await setClubBookStatus(clubId, clubBookId, status);
    const row = await dbGet(`${CLUB_BOOKS_SQL} WHERE cb.id=?`, user.id, clubBookId);
    return send(res, existing ? 200 : 201,
      { ok: true, book: clubBookRowView(row, user, ctx.member) }), true;
  }

  const clubBookMatch = rest.match(/^books\/(\d+)(?:\/(progress))?$/);
  if (clubBookMatch) {
    const clubBookId = +clubBookMatch[1];
    const row = await dbGet(`${CLUB_BOOKS_SQL} WHERE cb.id=? AND cb.club_id=?`,
      user?.id || 0, clubBookId, clubId);
    if (!row) return fail(404, 'Leitura não encontrada neste clube.');
    if (!clubBookMatch[2] && method === 'GET') {
      if (!ctx.canViewContent)
        return fail(403, 'As leituras de um clube privado só aparecem para quem participa dele.');
      const [goals, progressRows, discussion] = await Promise.all([
        dbAll(`SELECT * FROM club_goals WHERE club_book_id=?
          ORDER BY CASE WHEN COALESCE(NULLIF(starts_at,''), due_date)=''
            THEN '9999' ELSE COALESCE(NULLIF(starts_at,''), due_date) END,
            sort_order, id`, clubBookId),
        ctx.member || ctx.isPlatformAdmin ? dbAll(`SELECT p.*, u.name, u.username,
            u.is_admin, u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS},
            m.role AS club_role
          FROM club_progress p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
          LEFT JOIN club_members m ON m.club_id=? AND m.user_id=p.user_id
          WHERE p.club_book_id=? ORDER BY p.percent DESC, u.name`, clubId, clubBookId)
          : Promise.resolve([]),
        ctx.canViewChat
          ? fetchClubPosts(ctx, { clubBookId, limit: 100 })
          : Promise.resolve({ posts: [], pinned: [] }),
      ]);
      return send(res, 200, {
        book: clubBookRowView(row, user, ctx.member),
        schedule: goals,
        progress: progressRows.map(p => ({
          user_id: p.user_id, name: p.name, username: p.username,
          role: p.role, is_founder: p.is_founder || 0,
          is_verified: p.is_verified || 0,
          avatar_kind: p.avatar_kind, avatar_biblo_key: p.avatar_biblo_key,
          avatar_biblo_name: p.avatar_biblo_name,
          avatar_biblo_rarity: p.avatar_biblo_rarity,
          avatar_version: p.avatar_version,
          club_role: p.user_id === club.owner_id ? 'criador' : (p.club_role || null),
          pages_read: p.pages_read || 0, chapters_read: p.chapters_read || 0,
          percent: p.percent || 0, status: p.status, updated_at: p.updated_at || '',
        })),
        discussion: discussion.posts,
      }), true;
    }
    if (!clubBookMatch[2] && method === 'PUT') {
      if (needAuth()) return true;
      if (!ctx.canManage)
        return fail(403, 'Só admins do clube podem gerenciar as leituras do clube.');
      const scheduled = body.scheduled_date === undefined
        ? (row.scheduled_date || '') : clubDateOpt(body.scheduled_date);
      const start = body.start_date === undefined
        ? (row.start_date || '') : clubDateOpt(body.start_date);
      const end = body.end_date === undefined
        ? (row.end_date || '') : clubDateOpt(body.end_date);
      if (scheduled === null || start === null || end === null)
        return fail(400, 'Confira as datas da leitura.');
      if (start && end && end < start)
        return fail(400, 'A data de fim precisa ser depois da data de início.');
      const totalChapters = body.total_chapters === undefined
        ? (row.total_chapters || 0)
        : Math.max(0, Math.min(10000, +body.total_chapters || 0));
      await dbRun(`UPDATE club_books SET scheduled_date=?, start_date=?, end_date=?,
        total_chapters=? WHERE id=?`, scheduled, start, end, totalChapters, clubBookId);
      if (body.status !== undefined) {
        const status = String(body.status).trim().toLowerCase();
        if (!CLUB_BOOK_STATUSES.includes(status))
          return fail(400, 'Escolha se é a leitura atual, uma próxima leitura ou um livro já lido.');
        await setClubBookStatus(clubId, clubBookId, status);
      }
      if (totalChapters !== (row.total_chapters || 0)) {
        const progresses = await dbAll(
          'SELECT * FROM club_progress WHERE club_book_id=?', clubBookId);
        for (const p of progresses)
          await dbRun('UPDATE club_progress SET percent=? WHERE club_book_id=? AND user_id=?',
            clubProgressPercent(p.pages_read, p.chapters_read, row.pages, totalChapters, p.status),
            clubBookId, p.user_id);
      }
      const fresh = await dbGet(`${CLUB_BOOKS_SQL} WHERE cb.id=?`, user.id, clubBookId);
      return send(res, 200, { ok: true, book: clubBookRowView(fresh, user, ctx.member) }), true;
    }
    if (!clubBookMatch[2] && method === 'DELETE') {
      if (needAuth()) return true;
      if (!ctx.canManage)
        return fail(403, 'Só admins do clube podem remover livros da lista do clube.');
      await dbRun('UPDATE club_posts SET club_book_id=NULL WHERE club_book_id=?', clubBookId);
      await dbRun('DELETE FROM club_books WHERE id=?', clubBookId);
      await syncClubCurrent(clubId);
      return send(res, 200, { ok: true, removed: true }), true;
    }
    if (clubBookMatch[2] === 'progress' && method === 'PUT') {
      if (needAuth()) return true;
      if (!ctx.member)
        return fail(403, 'Entre no clube para registrar seu progresso nesta leitura.');
      if (body.user_id !== undefined && +body.user_id !== user.id)
        return fail(403, 'Cada pessoa só edita o próprio progresso.');
      const status = String(body.status || 'lendo').trim().toLowerCase();
      if (!['nao-iniciado', 'lendo', 'concluido'].includes(status))
        return fail(400, 'Escolha o status: não iniciado, lendo ou concluído.');
      let pages = Math.max(0, Math.min(100000, Math.round(+body.pages_read || 0)));
      let chapters = Math.max(0, Math.min(10000, Math.round(+body.chapters_read || 0)));
      if (row.pages > 0) pages = Math.min(pages, row.pages);
      if (row.total_chapters > 0) chapters = Math.min(chapters, row.total_chapters);
      if (status === 'nao-iniciado') { pages = 0; chapters = 0; }
      const percent = clubProgressPercent(pages, chapters, row.pages,
        row.total_chapters, status);
      const finalStatus = percent >= 100 ? 'concluido' : status;
      await dbRun(`INSERT INTO club_progress(club_book_id,user_id,pages_read,
          chapters_read,percent,status,started_at,finished_at,updated_at)
        VALUES(?,?,?,?,?,?,CASE WHEN ?='nao-iniciado' THEN '' ELSE datetime('now') END,
          CASE WHEN ?='concluido' THEN datetime('now') ELSE '' END,datetime('now'))
        ON CONFLICT(club_book_id,user_id) DO UPDATE SET
          pages_read=excluded.pages_read, chapters_read=excluded.chapters_read,
          percent=excluded.percent, status=excluded.status,
          started_at=CASE WHEN excluded.status='nao-iniciado' THEN ''
            WHEN club_progress.started_at='' OR club_progress.started_at IS NULL
              THEN datetime('now') ELSE club_progress.started_at END,
          finished_at=CASE WHEN excluded.status='concluido' THEN datetime('now') ELSE '' END,
          updated_at=datetime('now')`,
        clubBookId, user.id, pages, chapters, percent, finalStatus, finalStatus, finalStatus);
      await dbRun(`INSERT INTO club_progress_history(club_book_id,user_id,pages_read,
          chapters_read,percent,status) VALUES(?,?,?,?,?,?)`,
        clubBookId, user.id, pages, chapters, percent, finalStatus);
      return send(res, 200, { ok: true, progress: {
        pages_read: pages, chapters_read: chapters, percent, status: finalStatus } }), true;
    }
    if (clubBookMatch[2] === 'progress' && method === 'GET') {
      if (needAuth()) return true;
      if (!ctx.canManage && !ctx.member)
        return fail(403, 'O progresso desta leitura só aparece para quem participa do clube.');
      const rows = await dbAll(`SELECT p.*, u.name, u.username
        FROM club_progress p JOIN users u ON u.id=p.user_id
        WHERE p.club_book_id=? ${ctx.canManage ? '' : 'AND p.user_id=?'}
        ORDER BY p.percent DESC, u.name`,
        ...(ctx.canManage ? [clubBookId] : [clubBookId, user.id]));
      const agg = await dbGet(`SELECT COUNT(*) AS participants,
          COALESCE(AVG(percent),0) AS avg_percent,
          COALESCE(SUM(CASE WHEN status='concluido' THEN 1 ELSE 0 END),0) AS completed
        FROM club_progress WHERE club_book_id=?`, clubBookId);
      return send(res, 200, { progress: rows,
        summary: { participants: agg.participants || 0,
          avg_percent: agg.avg_percent ? Math.round(agg.avg_percent) : 0,
          completed: agg.completed || 0 } }), true;
    }
    return fail(405, 'Método não permitido.');
  }

  if (rest === 'schedule' && method === 'GET') {
    if (!ctx.canViewContent)
      return fail(403, 'O cronograma de um clube privado só aparece para quem participa dele.');
    const [books, goals] = await Promise.all([
      dbAll(`${CLUB_BOOKS_SQL} WHERE cb.club_id=?
        ORDER BY CASE cb.status WHEN 'atual' THEN 0 WHEN 'proxima' THEN 1 ELSE 2 END,
          CASE WHEN cb.scheduled_date='' THEN '9999' ELSE cb.scheduled_date END, cb.id`,
        user?.id || 0, clubId),
      dbAll(`SELECT g.*, b.title AS book_title
        FROM club_goals g JOIN club_books cb ON cb.id=g.club_book_id
        JOIN books b ON b.id=cb.book_id WHERE g.club_id=?
        ORDER BY CASE WHEN COALESCE(NULLIF(g.starts_at,''), g.due_date)=''
          THEN '9999' ELSE COALESCE(NULLIF(g.starts_at,''), g.due_date) END,
          g.sort_order, g.id`, clubId),
    ]);
    return send(res, 200, {
      books: books.map(r => clubBookRowView(r, user, ctx.member)),
      schedule: goals,
    }), true;
  }
  const goalCreate = rest.match(/^books\/(\d+)\/schedule$/);
  if (goalCreate && method === 'POST') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem gerenciar o cronograma.');
    const clubBookId = +goalCreate[1];
    if (!(await dbGet('SELECT 1 FROM club_books WHERE id=? AND club_id=?', clubBookId, clubId)))
      return fail(404, 'Leitura não encontrada neste clube.');
    const kind = String(body.kind || 'meta').trim().toLowerCase();
    if (!CLUB_GOAL_KINDS.includes(kind)) return fail(400, 'Escolha um tipo válido para o cronograma.');
    const title = esc(body.title).trim().slice(0, 200);
    if (!title) return fail(400, 'Dê um título para esta meta, discussão ou encontro.');
    const due = clubDateOpt(body.due_date);
    const starts = clubDateTimeOpt(body.starts_at);
    if (due === null || starts === null) return fail(400, 'Confira a data e a hora.');
    const linkUrl = validHttpUrl(body.link);
    if (linkUrl === null)
      return fail(400, 'O link do encontro precisa começar com http:// ou https://.');
    const info = await dbRun(`INSERT INTO club_goals(club_id,club_book_id,kind,title,
        description,range_text,due_date,starts_at,link,created_by)
      VALUES(?,?,?,?,?,?,?,?,?,?)`, clubId, clubBookId, kind, title,
      esc(body.description).trim().slice(0, 1000),
      esc(body.range_text).trim().slice(0, 200), due, starts, linkUrl, user.id);
    const goal = await dbGet('SELECT * FROM club_goals WHERE id=?', Number(info.lastInsertRowid));
    return send(res, 201, { ok: true, goal }), true;
  }
  const goalMatch = rest.match(/^schedule\/(\d+)$/);
  if (goalMatch && (method === 'PUT' || method === 'DELETE')) {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem gerenciar o cronograma.');
    const goal = await dbGet('SELECT * FROM club_goals WHERE id=? AND club_id=?',
      +goalMatch[1], clubId);
    if (!goal) return fail(404, 'Item do cronograma não encontrado.');
    if (method === 'DELETE') {
      await dbRun('DELETE FROM club_goals WHERE id=?', goal.id);
      return send(res, 200, { ok: true, removed: true }), true;
    }
    const kind = body.kind === undefined ? goal.kind : String(body.kind).trim().toLowerCase();
    if (!CLUB_GOAL_KINDS.includes(kind)) return fail(400, 'Escolha um tipo válido para o cronograma.');
    const title = body.title === undefined ? goal.title : esc(body.title).trim().slice(0, 200);
    if (!title) return fail(400, 'Dê um título para esta meta, discussão ou encontro.');
    const due = body.due_date === undefined ? (goal.due_date || '') : clubDateOpt(body.due_date);
    const starts = body.starts_at === undefined ? (goal.starts_at || '') : clubDateTimeOpt(body.starts_at);
    if (due === null || starts === null) return fail(400, 'Confira a data e a hora.');
    const linkUrl = body.link === undefined ? (goal.link || '') : validHttpUrl(body.link);
    if (linkUrl === null)
      return fail(400, 'O link do encontro precisa começar com http:// ou https://.');
    await dbRun(`UPDATE club_goals SET kind=?, title=?, description=?, range_text=?,
        due_date=?, starts_at=?, link=? WHERE id=?`, kind, title,
      body.description === undefined ? (goal.description || '')
        : esc(body.description).trim().slice(0, 1000),
      body.range_text === undefined ? (goal.range_text || '')
        : esc(body.range_text).trim().slice(0, 200),
      due, starts, linkUrl, goal.id);
    const fresh = await dbGet('SELECT * FROM club_goals WHERE id=?', goal.id);
    return send(res, 200, { ok: true, goal: fresh }), true;
  }

  /* ----- votações do clube ----- */
  async function pollsView() {
    const [polls, options] = await Promise.all([
      dbAll(`SELECT p.*, u.name AS creator_name, u.username AS creator_username
        FROM club_polls p LEFT JOIN users u ON u.id=p.created_by
        WHERE p.club_id=? ORDER BY CASE WHEN p.status='aberta' THEN 0 ELSE 1 END, p.id DESC
        LIMIT 50`, clubId),
      dbAll(`SELECT o.*, b.title AS book_title, b.author AS book_author,
          b.cover_url AS book_cover, b.pages AS book_pages,
          b.age_rating AS book_age_rating,
          COUNT(v.user_id) AS votes,
          MAX(CASE WHEN v.user_id=? THEN 1 ELSE 0 END) AS mine
        FROM club_poll_options o
        JOIN club_polls p ON p.id=o.poll_id AND p.club_id=?
        LEFT JOIN books b ON b.id=o.book_id
        LEFT JOIN club_poll_votes v ON v.option_id=o.id
        GROUP BY o.id, b.title, b.author, b.cover_url, b.pages, b.age_rating
        ORDER BY o.sort_order, o.id`, user?.id || 0, clubId),
    ]);
    const minor = user && ageOf(user) < 18;
    const byPoll = new Map();
    for (const o of options) {
      if (!byPoll.has(o.poll_id)) byPoll.set(o.poll_id, []);
      const restricted = minor && ['18', 'Adulto'].includes(String(o.book_age_rating || ''));
      byPoll.get(o.poll_id).push({
        id: o.id, label: restricted ? 'Livro 18+' : o.label,
        book_id: o.book_id || null, votes: o.votes || 0, mine: !!o.mine && o.mine !== 'f',
        book: o.book_id && o.book_title ? { id: o.book_id,
          title: restricted ? 'Livro 18+' : o.book_title,
          author: restricted ? '' : (o.book_author || ''),
          cover_url: restricted ? '' : (o.book_cover || ''),
          pages: o.book_pages || 0, restricted: !!restricted } : null,
      });
    }
    return polls.map(p => {
      const opts = byPoll.get(p.id) || [];
      const total = opts.reduce((s, o) => s + o.votes, 0);
      const winner = opts.length
        ? [...opts].sort((a, b) => b.votes - a.votes || a.id - b.id)[0] : null;
      return { id: p.id, club_id: p.club_id, title: p.title,
        description: p.description || '', kind: p.kind, status: p.status,
        created_by: p.created_by, creator_name: p.creator_name || '',
        creator_username: p.creator_username || '', ends_at: p.ends_at || '',
        closed_at: p.closed_at || '', created_at: p.created_at,
        options: opts, total_votes: total,
        my_option_id: opts.find(o => o.mine)?.id || null,
        winner_option_id: p.status === 'encerrada' && winner && total > 0 ? winner.id : null,
        leading_option_id: winner && total > 0 ? winner.id : null };
    });
  }
  if (rest === 'polls' && method === 'GET') {
    if (!ctx.canViewContent)
      return fail(403, 'As votações de um clube privado só aparecem para quem participa dele.');
    return send(res, 200, { polls: await pollsView() }), true;
  }
  if (rest === 'polls' && method === 'POST') {
    if (needAuth()) return true;
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem criar votações.');
    const title = esc(body.title).trim().slice(0, 200);
    if (!title) return fail(400, 'Dê um título para a votação.');
    const kind = String(body.kind || 'texto').trim().toLowerCase();
    if (!['texto', 'livro'].includes(kind)) return fail(400, 'Escolha votação de texto ou de livros.');
    const rawOptions = Array.isArray(body.options) ? body.options : [];
    if (rawOptions.length < 2 || rawOptions.length > 10)
      return fail(400, 'A votação precisa de 2 a 10 opções.');
    const ends = clubDateTimeOpt(body.ends_at);
    if (ends === null) return fail(400, 'Confira a data de encerramento.');
    const options = [];
    const seen = new Set();
    for (const raw of rawOptions) {
      const item = typeof raw === 'string' ? { label: raw } : (raw || {});
      if (kind === 'livro') {
        const check = await validClubBook(+item.book_id, user);
        if (check.error) return fail(400, check.error);
        if (seen.has('book:' + check.book.id))
          return fail(400, 'Não repita o mesmo livro na votação.');
        seen.add('book:' + check.book.id);
        options.push({ label: esc(item.label).trim().slice(0, 200) || check.book.title,
          book_id: check.book.id });
      } else {
        const label = esc(item.label ?? item.text).trim().slice(0, 200);
        if (!label) return fail(400, 'Escreva todas as opções da votação.');
        if (seen.has('text:' + label.toLowerCase()))
          return fail(400, 'Não repita a mesma opção na votação.');
        seen.add('text:' + label.toLowerCase());
        options.push({ label, book_id: null });
      }
    }
    const info = await dbRun(`INSERT INTO club_polls(club_id,title,description,kind,
        status,created_by,ends_at) VALUES(?,?,?,?,'aberta',?,?)`,
      clubId, title, esc(body.description).trim().slice(0, 1000), kind, user.id, ends);
    const pollId = Number(info.lastInsertRowid);
    for (let i = 0; i < options.length; i++)
      await dbRun(`INSERT INTO club_poll_options(poll_id,label,book_id,sort_order)
        VALUES(?,?,?,?)`, pollId, options[i].label, options[i].book_id, i);
    await notifyClubPeople(clubId, user.id,
      `Nova votação no clube “${club.name}”: ${title}`,
      link + '?aba=votacoes');
    const polls = await pollsView();
    return send(res, 201, { ok: true, poll: polls.find(p => p.id === pollId) }), true;
  }
  const pollMatch = rest.match(/^polls\/(\d+)\/(vote|close|schedule-winner)$/);
  if (pollMatch && method === 'POST') {
    if (needAuth()) return true;
    const poll = await dbGet('SELECT * FROM club_polls WHERE id=? AND club_id=?',
      +pollMatch[1], clubId);
    if (!poll) return fail(404, 'Votação não encontrada neste clube.');
    const action = pollMatch[2];
    if (action === 'vote') {
      if (!ctx.member)
        return fail(403, 'Entre no clube para votar.');
      if (poll.status !== 'aberta')
        return fail(400, 'Essa votação já foi encerrada e não aceita mais votos.');
      const option = await dbGet(
        'SELECT * FROM club_poll_options WHERE id=? AND poll_id=?',
        +body.option_id, poll.id);
      if (!option) return fail(400, 'Escolha uma opção válida da votação.');
      await dbRun(`INSERT INTO club_poll_votes(poll_id,user_id,option_id)
        VALUES(?,?,?) ON CONFLICT(poll_id,user_id) DO UPDATE SET
          option_id=excluded.option_id, updated_at=datetime('now')`,
        poll.id, user.id, option.id);
      const polls = await pollsView();
      return send(res, 200, { ok: true, poll: polls.find(p => p.id === poll.id) }), true;
    }
    if (!ctx.canManage)
      return fail(403, 'Só admins do clube podem encerrar votações e programar a leitura vencedora.');
    if (action === 'close') {
      if (poll.status !== 'aberta')
        return fail(400, 'Essa votação já foi encerrada.');
      await dbRun(`UPDATE club_polls SET status='encerrada',
        closed_at=datetime('now') WHERE id=?`, poll.id);
      const polls = await pollsView();
      return send(res, 200, { ok: true, poll: polls.find(p => p.id === poll.id) }), true;
    }
    if (action === 'schedule-winner') {
      if (poll.kind !== 'livro')
        return fail(400, 'Só votação de livros pode virar a próxima leitura.');
      if (poll.status !== 'encerrada')
        return fail(400, 'Encerre a votação antes de programar o livro vencedor.');
      const winner = await dbGet(`SELECT o.*, COUNT(v.user_id) AS votes
        FROM club_poll_options o LEFT JOIN club_poll_votes v ON v.option_id=o.id
        WHERE o.poll_id=? GROUP BY o.id ORDER BY votes DESC, o.id LIMIT 1`, poll.id);
      if (!winner || !winner.book_id || !winner.votes)
        return fail(400, 'Essa votação terminou sem votos, então não há livro vencedor.');
      const scheduled = clubDateOpt(body.scheduled_date);
      if (scheduled === null) return fail(400, 'Confira a data programada.');
      const existing = await dbGet('SELECT * FROM club_books WHERE club_id=? AND book_id=?',
        clubId, winner.book_id);
      let clubBookId;
      if (existing) {
        clubBookId = existing.id;
        if (existing.status !== 'atual') {
          await dbRun('UPDATE club_books SET scheduled_date=? WHERE id=?',
            scheduled || existing.scheduled_date || '', clubBookId);
          await setClubBookStatus(clubId, clubBookId, 'proxima');
        } else if (scheduled) {
          await dbRun('UPDATE club_books SET scheduled_date=? WHERE id=?', scheduled, clubBookId);
        }
      } else {
        const info = await dbRun(`INSERT INTO club_books(club_id,book_id,status,
            scheduled_date,added_by) VALUES(?,?,'proxima',?,?)`,
          clubId, winner.book_id, scheduled, user.id);
        clubBookId = Number(info.lastInsertRowid);
      }
      const row = await dbGet(`${CLUB_BOOKS_SQL} WHERE cb.id=?`, user.id, clubBookId);
      return send(res, 200, { ok: true,
        book: clubBookRowView(row, user, ctx.member),
        note: existing?.status === 'atual'
          ? 'O livro vencedor já é a leitura atual do clube.'
          : 'Livro vencedor programado como próxima leitura.' }), true;
    }
  }

  return fail(404, 'Rota do clube não encontrada.');
}

/* ---------- API ---------- */
async function api(req, res, url) {
  const user = await currentUser(req);
  if (req.method !== 'GET' && user) invalidateSessionCache(user.is_admin ? null : user.id);
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const route = parts.slice(1).join('/');
  const method = req.method;
  const needAuth = () => { if (!user) { send(res, 401, { error: 'Faça login para continuar.' }); return true; } return false; };
  let body = {};
  if (method !== 'GET') { try { body = await readBody(req); } catch (e) { return send(res, /grande demais/.test(e.message) ? 413 : 400, { error: e.message }); } }

  /* autenticação */
  if (route === 'auth/register' && method === 'POST') {
    const name = esc(body.name).trim(), username = esc(body.username).trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
    const email = esc(body.email).trim().toLowerCase(), password = String(body.password || '');
    if (!name || username.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 6)
      return send(res, 400, { error: 'Preencha nome, usuário (mín. 3), e-mail válido e senha (mín. 6).' });
    const birth = parseBirthdate(body.birthdate);
    if (birth.error) return send(res, 400, { error: birth.error });
    if ((await dbGet('SELECT 1 FROM users WHERE username=? OR email=?', username, email)))
      return send(res, 409, { error: 'Usuário ou e-mail já cadastrado.' });
    const isFirst = !(await dbGet('SELECT COUNT(*) c FROM users')).c;
    const role = PROFILE_ROLES.includes(body.role) ? body.role : 'leitor';
    const info = (await dbRun('INSERT INTO users(name,username,email,pass_hash,role,birthdate,is_admin,is_founder,is_verified) VALUES(?,?,?,?,?,?,?,0,0)', name, username, email, hashPassword(password), role, birth.birthdate, isFirst ? 1 : 0));
    return await startSession(res, Number(info.lastInsertRowid));
  }
  if (route === 'auth/login' && method === 'POST') {
    const id = esc(body.identifier).trim().toLowerCase();
    const u = (await dbGet('SELECT * FROM users WHERE username=? OR email=?', id, id));
    if (!u || !verifyPassword(String(body.password || ''), u.pass_hash))
      return send(res, 401, { error: 'Usuário/e-mail ou senha incorretos.' });
    return await startSession(res, u.id);
  }
  if (route === 'auth/logout' && method === 'POST') {
    const token = parseCookies(req).bb_session;
    if (token) (await dbRun('DELETE FROM sessions WHERE token=?', token));
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'bb_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax' });
  }
  if (route === 'auth/forgot-password' && method === 'POST') {
    const email = esc(body.email).trim().toLowerCase();
    const overLimit =
      rateLimited('forgot-email:' + resetTokenHash(email), 3, 60 * 60 * 1000) ||
      rateLimited('forgot-ip:' + clientIp(req), 10, 60 * 60 * 1000);
    /* Resposta SEMPRE igual, exista a conta ou não (e mesmo no limite):
       nada aqui revela se o e-mail está cadastrado. O trabalho pesado
       (buscar conta, gerar token, enviar) roda depois da resposta, o
       que também iguala o tempo de resposta dos dois casos. */
    send(res, 200, { ok: true, message: FORGOT_GENERIC_MSG });
    if (!overLimit && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      processForgotPassword(email, req)
        .catch(e => console.error('Falha no fluxo de recuperação de senha:', e.message));
    return;
  }
  if (route === 'auth/reset-password/validate' && method === 'POST') {
    if (rateLimited('reset-ip:' + clientIp(req), 30, 60 * 60 * 1000))
      return send(res, 200, { ok: false });
    return send(res, 200, { ok: !!(await findValidReset(body.token)) });
  }
  if (route === 'auth/reset-password' && method === 'POST') {
    if (rateLimited('reset-ip:' + clientIp(req), 30, 60 * 60 * 1000))
      return send(res, 429, { error: 'Muitas tentativas. Aguarde um pouco e peça um novo link.' });
    const password = String(body.password || '');
    if (password.length < 6)
      return send(res, 400, { error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
    const reset = await findValidReset(body.token);
    if (!reset)
      return send(res, 400, { error: 'Este link é inválido, já foi usado ou expirou. Peça um novo em “Esqueci minha senha”.' });
    await dbTransaction(async () => {
      await dbRun('UPDATE users SET pass_hash=? WHERE id=?', hashPassword(password), reset.user_id);
      await dbRun('UPDATE password_resets SET used_at=? WHERE id=?', new Date().toISOString(), reset.id);
      await dbRun('DELETE FROM password_resets WHERE user_id=? AND id<>?', reset.user_id, reset.id);
      await dbRun('DELETE FROM sessions WHERE user_id=?', reset.user_id);
    });
    await logActivity(reset.user_id, 'senha-redefinida-por-email');
    await notify(reset.user_id, 'Sua senha foi redefinida pelo link enviado ao seu e-mail. Todos os aparelhos foram desconectados.', '#/configuracoes', 'sistema');
    return send(res, 200, { ok: true, message: 'Senha redefinida! Entre com a nova senha.' });
  }
  if (route === 'me' && method === 'GET') return send(res, 200, { user: publicUser(user) });
  if (route === 'me' && method === 'PUT') {
    if (needAuth()) return;
    const username = body.username !== undefined
      ? esc(body.username).trim().toLowerCase().replace(/[^a-z0-9_.]/g, '') : user.username;
    const email = body.email !== undefined ? esc(body.email).trim().toLowerCase() : user.email;
    if (username.length < 3) return send(res, 400, { error: 'Usuário precisa ter pelo menos 3 caracteres.' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: 'E-mail inválido.' });
    if ((await dbGet('SELECT 1 FROM users WHERE (username=? OR email=?) AND id<>?', username, email, user.id)))
      return send(res, 409, { error: 'Usuário ou e-mail já está em uso por outra conta.' });
    const birth = parseBirthdate(body.birthdate !== undefined ? body.birthdate : user.birthdate);
    if (birth.error) return send(res, 400, { error: birth.error });
    (await dbRun('UPDATE users SET name=?, bio=?, role=?, username=?, email=?, birthdate=? WHERE id=?', esc(body.name).trim() || user.name, body.bio !== undefined ? esc(body.bio) : user.bio,
        PROFILE_ROLES.includes(body.role) ? body.role : user.role,
        username, email, birth.birthdate, user.id));
    return send(res, 200, { user: publicUser(await userWithAvatar(user.id)) });
  }
  if (route === 'me/password' && method === 'POST') {
    if (needAuth()) return;
    if (!verifyPassword(String(body.current_password || ''), user.pass_hash))
      return send(res, 401, { error: 'Senha atual incorreta.' });
    const next = String(body.new_password || '');
    if (next.length < 6) return send(res, 400, { error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
    (await dbRun('UPDATE users SET pass_hash=? WHERE id=?', hashPassword(next), user.id));
    const token = parseCookies(req).bb_session;
    (await dbRun('DELETE FROM sessions WHERE user_id=? AND token<>?', user.id, token || ''));
    return send(res, 200, { ok: true });
  }
  /* foto de perfil (v62): upload recortado/comprimido no cliente ou
     Biblo desbloqueado. Só o dono troca a própria foto; a imagem é
     servida por rota própria com cache + ETag (listas usam só a URL). */
  const avatarImgMatch = route.match(/^avatar\/(\d+)$/);
  if (avatarImgMatch && (method === 'GET' || method === 'HEAD')) {
    const row = await dbGet('SELECT * FROM user_avatars WHERE user_id=?', +avatarImgMatch[1]);
    if (!row) return send(res, 404, { error: 'Sem foto de perfil.' });
    let buf = null, mime = row.mime;
    if (row.kind === 'biblo') {
      const photos = BIBLOS_PHOTOS[row.biblo_key] || [];
      if (!photos.length) return send(res, 404, { error: 'Sem foto de perfil.' });
      buf = Buffer.from(photos[0], 'base64'); mime = 'image/webp';
    } else {
      if (!row.data) return send(res, 404, { error: 'Sem foto de perfil.' });
      buf = Buffer.from(row.data, 'base64');
    }
    const etag = `"av-${row.user_id}-${row.version}-${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)}"`;
    const headers = { 'Content-Type': mime, 'Content-Length': buf.length, ETag: etag,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Disposition': 'inline' };
    if (String(req.headers['if-none-match'] || '').includes(etag)) {
      res.writeHead(304, headers); return res.end();
    }
    res.writeHead(200, headers);
    return res.end(method === 'HEAD' ? undefined : buf);
  }
  if (route === 'me/avatar/upload' && method === 'POST') {
    if (needAuth()) return;
    if (rateLimited('avatar-upload:' + user.id, 20, 60 * 60 * 1000)
        || rateLimited('avatar-upload-ip:' + clientIp(req), 60, 60 * 60 * 1000))
      return send(res, 429, { error: 'Muitas trocas de foto em pouco tempo. Aguarde um pouco e tente de novo.' });
    const raw = String(body.image || '');
    const m = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return send(res, 400, { error: 'Envie a foto recortada pelo Biblibooks (JPEG, PNG ou WebP). SVG não é aceito.' });
    if (m[2].length > Math.ceil(AVATAR_MAX_BYTES * 4 / 3) + 8)
      return send(res, 413, { error: 'A foto ficou grande demais (máximo 512 KB depois do recorte). Tente outra imagem.' });
    let buf;
    try { buf = Buffer.from(m[2], 'base64'); } catch { buf = null; }
    const parsed = parseAvatarImage(buf);
    if (parsed.error) return send(res, 400, { error: parsed.error });
    if (parsed.mime !== m[1])
      return send(res, 400, { error: 'O tipo da imagem não confere com o arquivo enviado. Tente de novo pelo recorte.' });
    await saveAvatar(user.id, { kind: 'upload', mime: parsed.mime, data: buf.toString('base64') });
    await logActivity(user.id, 'trocou a foto de perfil');
    return send(res, 200, { user: publicUser(await userWithAvatar(user.id)) });
  }
  if (route === 'me/avatar/biblo' && method === 'POST') {
    if (needAuth()) return;
    if (rateLimited('avatar-biblo:' + user.id, 60, 60 * 60 * 1000))
      return send(res, 429, { error: 'Muitas trocas de foto em pouco tempo. Aguarde um pouco e tente de novo.' });
    /* mesma regra das missões (v61): reaproveita o desbloqueio existente */
    await ensureBibloSetup(user.id);
    await unlockMissions(user.id);
    const key = esc(body.catalog_key).trim();
    const companion = key
      ? await dbGet('SELECT * FROM companions WHERE catalog_key=? AND is_legacy=0', key)
      : await dbGet('SELECT * FROM companions WHERE id=? AND is_legacy=0', +body.companion_id || 0);
    if (!companion) return send(res, 404, { error: 'Biblo não encontrado no catálogo.' });
    const owned = await dbGet('SELECT 1 FROM user_companions WHERE user_id=? AND companion_id=?',
      user.id, companion.id);
    if (!owned) {
      const mission = MISSION_BY_KEY.get(companion.catalog_key);
      const read = await chaptersReadCount(user.id);
      const remaining = mission ? Math.max(0, mission.threshold - read) : 0;
      return send(res, 403, { error: mission
        ? `${companion.name || companion.species} ainda está bloqueado: leia mais ${remaining} ${remaining === 1 ? 'capítulo' : 'capítulos'} de clássicos em domínio público para desbloquear e usar como foto de perfil.`
        : 'Você ainda não desbloqueou este Biblo.' });
    }
    await saveAvatar(user.id, { kind: 'biblo', biblo_key: companion.catalog_key,
      biblo_name: companion.name || companion.species, biblo_rarity: companion.rarity });
    await logActivity(user.id, `usou o Biblo ${companion.name || companion.species} como foto de perfil`);
    return send(res, 200, { user: publicUser(await userWithAvatar(user.id)) });
  }
  if (route === 'me/avatar' && method === 'DELETE') {
    if (needAuth()) return;
    await dbRun('DELETE FROM user_avatars WHERE user_id=?', user.id);
    await logActivity(user.id, 'removeu a foto de perfil');
    return send(res, 200, { user: publicUser(await userWithAvatar(user.id)) });
  }
  if (route === 'me' && method === 'DELETE') {
    if (needAuth()) return;
    if (!verifyPassword(String(body.password || ''), user.pass_hash))
      return send(res, 401, { error: 'Senha incorreta. A conta não foi excluída.' });
    const uid = user.id;
    await dbTransaction(async () => {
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
        'DELETE FROM club_post_reactions WHERE user_id=?',
        'DELETE FROM club_progress_history WHERE user_id=?',
        'DELETE FROM club_progress WHERE user_id=?',
        'DELETE FROM club_poll_votes WHERE user_id=?',
        'DELETE FROM club_join_requests WHERE user_id=?',
        'DELETE FROM club_members WHERE user_id=?',
        'UPDATE club_polls SET created_by=NULL WHERE created_by=?',
        'UPDATE club_books SET added_by=NULL WHERE added_by=?',
        'UPDATE club_goals SET created_by=NULL WHERE created_by=?',
        'DELETE FROM user_companions WHERE user_id=?',
        'DELETE FROM reading_positions WHERE user_id=?',
        'DELETE FROM chapter_reads WHERE user_id=?',
        'DELETE FROM chapter_progress WHERE user_id=?',
        'DELETE FROM mission_backfill WHERE user_id=?',
        'DELETE FROM password_resets WHERE user_id=?',
        'DELETE FROM user_avatars WHERE user_id=?',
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
        if ((sql.match(/\?/g) || []).length === 2) await dbRun(sql, uid, uid); else await dbRun(sql, uid);
      }
      await dbRun('DELETE FROM users WHERE id=?', uid);
    });
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'bb_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax' });
  }
  async function ensureOfficialClub(ownerId) {
    if (!(await dbGet('SELECT 1 FROM clubs WHERE is_official=1'))) {
      const info = (await dbRun(`INSERT INTO clubs(name,description,owner_id,schedule,is_official) VALUES(?,?,?,?,1)`, 'Clube dos Encalhados','Clube oficial do Biblibooks: vamos desencalhar aqueles livros parados na estante, um por mês.',ownerId,'Um livro encalhado por mês, com conversa no clube.'));
      (await dbRun("INSERT OR IGNORE INTO club_members(club_id,user_id,role,joined_at) VALUES(?,?,'admin',datetime('now'))", Number(info.lastInsertRowid), ownerId));
    }
  }
  async function startSession(res2, userId) { await ensureOfficialClub(userId);
    const token = crypto.randomBytes(32).toString('hex');
    (await dbRun('INSERT INTO sessions(token,user_id) VALUES(?,?)', token, userId));
    const u = await userWithAvatar(userId);
    send(res2, 200, { user: publicUser(u) },
      { 'Set-Cookie': `bb_session=${token}; HttpOnly; Path=/; Max-Age=${60*60*24*30}; SameSite=Lax` });
  }

  /* livros */
  if (route === 'books' && method === 'GET') {
    const q = `%${esc(url.searchParams.get('q') || '').trim()}%`;
    const genre = url.searchParams.get('genre') || '';
    const format = normBookFormat(url.searchParams.get('format') || '');
    const args = [q, q, user?.id || 0, user?.is_admin ? 1 : 0];
    if (genre) args.push(genre);
    if (format && url.searchParams.get('format')) args.push(format);
    let rows = (await dbAll(`SELECT * FROM books WHERE (title LIKE ? OR author LIKE ?)${adultBookFilter(user)}${hiddenTriggerFilter(user)}
      AND (mod_status='aprovado' OR created_by=? OR ?=1) ${genre ? 'AND genre=?' : ''} ${format && url.searchParams.get('format') ? 'AND format=?' : ''}
      ORDER BY title LIMIT 200`, ...args));
    return send(res, 200, { books: await mapBooks(rows, user?.id) });
  }
  /* Recomendação por tempo + humor: "tenho 10 minutos, quero algo
     leve". Só livros com texto completo já guardado; o tempo de cada
     capítulo sai dos caracteres reais dele (estMinutes). Um toque no
     cliente abre direto naquele capítulo. Livro 18+ só entra para
     quem está logado e é maior de idade confirmado. */
  if (route === 'recomendacao' && method === 'GET') {
    const minutos = [5, 10, 20, 30].includes(+url.searchParams.get('minutos'))
      ? +url.searchParams.get('minutos') : 10;
    const humor = MOOD_LABELS[url.searchParams.get('humor')] ? url.searchParams.get('humor') : 'leve';
    /* 30 = "30+ min": sem pressa, aceita capítulo de até ~45 min e
       prefere os mais substanciosos; nos demais, o capítulo precisa
       caber no tempo escolhido. */
    const maxMinutes = minutos === 30 ? 45 : minutos;
    const target = minutos === 30 ? 32 : minutos;
    const canAdult = !!(user && ageOf(user) >= 18);
    const rows = await dbAll(`SELECT b.*, bc.idx AS ch_idx, bc.title AS ch_title, bc.chars AS ch_chars,
        (SELECT COALESCE(SUM(chars),0) FROM book_chapters t WHERE t.book_id=b.id) AS total_chars,
        (SELECT COUNT(*) FROM book_chapters t WHERE t.book_id=b.id) AS total_chapters
      FROM books b JOIN book_chapters bc ON bc.book_id=b.id
      JOIN book_texts bt ON bt.book_id=b.id AND bt.chapter_count > 0
      WHERE bc.chars >= 900 AND b.mod_status='aprovado'${hiddenTriggerFilter(user, 'b.')}`);
    /* Diário/biblioteca reais de quem está logado: gênero bem avaliado
       ganha um empurrão; livro já lido sai da frente (sem inventar). */
    const likedGenres = new Set(); const finished = new Set();
    if (user) {
      for (const r of await dbAll(`SELECT DISTINCT b.genre FROM diary d JOIN books b ON b.id=d.book_id
        WHERE d.user_id=? AND d.rating>=4`, user.id)) if (r.genre) likedGenres.add(r.genre);
      for (const r of await dbAll("SELECT book_id FROM library WHERE user_id=? AND status='lidos'", user.id))
        finished.add(r.book_id);
    }
    const frontMatter = /^(advert[êe]ncia|ao leitor|dedicat[óo]ria|duas palavras|notas do autor|pref[áa]cio|pr[óo]logo do autor)/i;
    const byBook = new Map();
    for (const r of rows) {
      const cfg = pdConfig(r);
      if (!cfg) continue;
      if (!canAdult && isAdultBook(r)) continue;
      if (frontMatter.test(String(r.ch_title || '').trim())) continue;
      const meta = READING_MOODS[String(r.isbn || '').replace(/[^0-9Xx]/g, '')] || { moods: [], themes: '' };
      const mins = estMinutes(r.ch_chars);
      if (mins > maxMinutes) continue;
      const moodHit = meta.moods.includes(humor);
      let score = (moodHit ? 100 : 0)
        + (cfg.lang === 'pt' ? 20 : 0)
        - Math.abs(Math.log(Math.max(mins, 1) / target)) * 42
        - Math.min(r.ch_idx, 24) * 0.45
        + (r.ch_idx <= 1 ? 8 : 0)
        + (likedGenres.has(r.genre) ? 10 : 0)
        - (finished.has(r.id) ? 60 : 0);
      const prev = byBook.get(r.id);
      if (!prev || score > prev.score)
        byBook.set(r.id, { row: r, cfg, meta, moodHit, score, mins });
    }
    let picks = [...byBook.values()].sort((a, b) => b.score - a.score);
    /* Humor pedido primeiro; só relaxa se quase nada couber no tempo. */
    const moodPicks = picks.filter(p => p.moodHit);
    if (moodPicks.length >= 3) picks = moodPicks;
    picks = picks.slice(0, 6);
    const items = [];
    for (const p of picks) {
      const book = await bookWithStats(p.row, user?.id);
      items.push({
        book,
        chapter: { idx: p.row.ch_idx, title: p.row.ch_title, chars: p.row.ch_chars,
          words_est: estWords(p.row.ch_chars), minutes_est: p.mins },
        themes: p.meta.themes,
        reason: (p.moodHit
            ? `${MOOD_LABELS[humor][0].toUpperCase() + MOOD_LABELS[humor].slice(1)}`
              + (p.meta.themes ? ` · ${p.meta.themes}` : '')
            : `Também cabe no seu tempo${p.meta.themes ? ` · ${p.meta.themes}` : ''}`)
          + (p.cfg.lang !== 'pt' ? ` · texto em ${p.cfg.lang_label}` : ''),
      });
    }
    /* E o livro inteiro, para continuar depois: mesmo humor, tempo
       total estimado dos caracteres reais de todos os capítulos. */
    const wholeSeen = new Set(items.map(i => i.book.id));
    const whole = [];
    const wholeRows = await dbAll(`SELECT b.*,
        (SELECT COALESCE(SUM(chars),0) FROM book_chapters t WHERE t.book_id=b.id) AS total_chars,
        (SELECT COUNT(*) FROM book_chapters t WHERE t.book_id=b.id) AS total_chapters
      FROM books b JOIN book_texts bt ON bt.book_id=b.id AND bt.chapter_count > 0
      WHERE b.mod_status='aprovado'${hiddenTriggerFilter(user, 'b.')}`);
    for (const r of wholeRows) {
      const cfg = pdConfig(r);
      if (!cfg || wholeSeen.has(r.id)) continue;
      if (!canAdult && isAdultBook(r)) continue;
      const meta = READING_MOODS[String(r.isbn || '').replace(/[^0-9Xx]/g, '')] || { moods: [], themes: '' };
      if (!meta.moods.includes(humor)) continue;
      whole.push({ row: r, cfg, meta,
        score: (cfg.lang === 'pt' ? 20 : 0) + (likedGenres.has(r.genre) ? 10 : 0)
          - (finished.has(r.id) ? 60 : 0) - estMinutes(r.total_chars) / 60 });
    }
    whole.sort((a, b) => b.score - a.score);
    const books = [];
    for (const p of whole.slice(0, 4)) {
      books.push({ book: await bookWithStats(p.row, user?.id),
        total_chapters: p.row.total_chapters,
        total_minutes_est: estMinutes(p.row.total_chars), themes: p.meta.themes });
    }
    return send(res, 200, { minutos, humor, humor_label: MOOD_LABELS[humor], items, books });
  }
  if (route === 'books' && method === 'POST') {
    if (needAuth()) return;
    const title = esc(body.title).trim(), author = esc(body.author).trim();
    if (!title || !author) return send(res, 400, { error: 'Título e autor são obrigatórios.' });
    const isbn = esc(body.isbn).replace(/[^0-9Xx]/g, '');
    let format = normBookFormat(body.format);
    if (!format) return send(res, 400, { error: 'Formato inválido: escolha Físico ou E-book.' });
    const asin = normAsin(body.asin);
    if (asin === null) return send(res, 400, { error: 'ASIN inválido: são 10 caracteres começando com B (ou cole o link da Amazon).' });
    if (asin) format = 'e-book'; /* ASIN do Kindle é sempre e-book */
    if (asin) {
      const dup = await dbGet('SELECT * FROM books WHERE asin=?', asin);
      if (dup && bookVisible(dup, user))
        return send(res, 200, { book: await bookWithStats(dup, user.id), already: true,
          note: 'Esse ASIN já está no catálogo.' });
      if (dup) return send(res, 200, { already: true, pending: true,
        note: 'Esse e-book já foi enviado e aguarda aprovação do administrador.' });
    }
    const ageRating = normAgeRating(body.age_rating);
    if (ageRating === null) return send(res, 400, { error: 'Classificação indicativa inválida: use Livre, 10, 12, 14, 16, 18 ou um texto curto.' });
    const tropeSel = await validateTermIds(body.trope_ids, 'trope');
    if (tropeSel.error) return send(res, 400, { error: tropeSel.error });
    const triggerSel = await validateTermIds(body.trigger_ids, 'gatilho');
    if (triggerSel.error) return send(res, 400, { error: triggerSel.error });
    const coverUrl = esc(body.cover_url).trim() || (asin ? await fetchAsinCover(asin) : '')
      || (isbn ? cover(isbn) : '');
    /* Sinopse vazia + código: busca na fonte (Amazon/Open Library). */
    let synopsis = cleanSynopsis(body.synopsis);
    if (!synopsis && asin) synopsis = (await fetchAmazonBook(asin))?.synopsis || '';
    if (!synopsis && isbn.length >= 10) synopsis = await fetchOpenLibrarySynopsis(isbn);
    const info = (await dbRun(`INSERT INTO books(title,author,synopsis,genre,pages,year,isbn,cover_url,publisher,age_rating,triggers,created_by,mod_status,format,asin,nationality)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, title, author, synopsis, esc(body.genre), +body.pages || 0,
      +body.year || 0, isbn, coverUrl, esc(body.publisher), ageRating, esc(body.triggers), user.id,
      modStatusFor(user, 'book'), format, asin, esc(body.nationality).trim().slice(0, 40)));
    const newBookId = Number(info.lastInsertRowid);
    const addedTropes = await setBookTerms(newBookId, tropeSel.ids || [], triggerSel.ids || []);
    const pending = await submitForApproval(user, 'book', newBookId, `${title} — ${author}`);
    const created = await dbGet('SELECT * FROM books WHERE id=?', newBookId);
    if (!pending) await notifyTropeFollowers(created, addedTropes, user.id);
    return send(res, 201, await withTermSuggestions(
      { book: await bookWithStats(created, user.id),
        pending, note: pending ? PENDING_NOTE : '' }, created, user));
  }
  const folhearMatch = route.match(/^books\/(\d+)\/folhear$/);
  if (folhearMatch && method === 'GET') {
    const b = (await dbGet('SELECT * FROM books WHERE id=?', +folhearMatch[1]));
    if (!bookVisible(b, user)) return send(res, 404, { error: 'Livro não encontrado.' });
    if (user && ageOf(user) < 18 && isAdultBook(b)) return send(res, 403, { error: 'Este livro é apenas para maiores de 18 anos.' });
    const editions = (await dbAll('SELECT publisher,year,isbn,format,pages FROM editions WHERE book_id=? ORDER BY id', b.id));
    const quotes = (await dbAll(`SELECT p.text,p.created_at,p.user_id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
      WHERE p.book_id=? AND p.kind='quote' ORDER BY p.id DESC LIMIT 12`, b.id));
    const reviews = (await dbAll(`SELECT d.rating,d.review,d.review_status,d.user_id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM diary d JOIN users u ON u.id=d.user_id ${AVATAR_JOIN}
      WHERE d.book_id=? AND d.review<>'' AND (d.review_status='aprovado' OR d.user_id=? OR ?=1) ORDER BY d.id DESC LIMIT 12`, b.id, user?.id || 0, user?.is_admin ? 1 : 0));
    const otherBooks = (await dbAll("SELECT id,title,year,genre,pages FROM books WHERE author=? AND id<>? AND mod_status='aprovado' ORDER BY year,title LIMIT 12", b.author, b.id));
    const myDiary = user ? (await dbAll(`SELECT started_at,finished_at,progress_pages,rating,review,notes,emotions,
      favorite_character,favorite_couple,favorite_moment,song,format,created_at FROM diary
      WHERE user_id=? AND book_id=? ORDER BY id DESC`, user.id, b.id))
      .map(r => ({ ...r, emotions: JSON.parse(r.emotions || '[]') })) : [];
    const myLibrary = user ? (await dbGet('SELECT status,favorite FROM library WHERE user_id=? AND book_id=?', user.id, b.id)) : null;
    return send(res, 200, { book: await bookWithStats(b, user?.id), editions, quotes, reviews, otherBooks, myDiary, myLibrary });
  }
  /* leitura completa: só domínio público, capítulo a capítulo */
  const leituraMatch = route.match(/^books\/(\d+)\/leitura(?:\/(\d+))?$/);
  if (leituraMatch && method === 'GET') {
    const b = (await dbGet('SELECT * FROM books WHERE id=?', +leituraMatch[1]));
    if (!bookVisible(b, user)) return send(res, 404, { error: 'Livro não encontrado.' });
    if (user && ageOf(user) < 18 && isAdultBook(b)) return send(res, 403, { error: 'Este livro é apenas para maiores de 18 anos.' });
    const cfg = pdConfig(b);
    if (!cfg) return send(res, 404, { error: 'Este livro não está em domínio público, então o texto completo não fica disponível no Biblibooks.', available: false });
    let meta;
    try { meta = await ensureBookText(b); }
    catch (e) { return send(res, 502, { error: 'Não foi possível carregar o texto desta obra agora. Tente de novo em instantes.', available: true }); }
    if (leituraMatch[2] === undefined) {
      const chapters = await dbAll('SELECT idx,title,chars,page_count FROM book_chapters WHERE book_id=? ORDER BY idx', b.id);
      const pos = user ? await dbGet('SELECT chapter_idx,page_idx FROM reading_positions WHERE user_id=? AND book_id=?', user.id, b.id) : null;
      return send(res, 200, { available: true, lang: meta.lang, lang_label: cfg.lang_label,
        source_label: meta.source_label, source_url: meta.source_url, note: meta.note,
        chapters, position: pos ? { chapter: pos.chapter_idx, page: pos.page_idx } : null });
    }
    const ch = await dbGet('SELECT idx,title,body,page_count FROM book_chapters WHERE book_id=? AND idx=?', b.id, +leituraMatch[2]);
    if (!ch) return send(res, 404, { error: 'Capítulo não encontrado.' });
    return send(res, 200, { chapter: { idx: ch.idx, title: ch.title, page_count: ch.page_count,
      paragraphs: ch.body.split('\n\n') } });
  }
  const posicaoMatch = route.match(/^books\/(\d+)\/leitura\/posicao$/);
  if (posicaoMatch && method === 'PUT') {
    if (needAuth()) return;
    const b = (await dbGet('SELECT * FROM books WHERE id=?', +posicaoMatch[1]));
    if (!b || !pdConfig(b)) return send(res, 404, { error: 'Livro sem texto em domínio público.' });
    /* progresso anterior é derivado ANTES de gravar a posição nova,
       para um salto pelo sumário não virar capítulos lidos */
    await ensureMissionBackfill(user.id);
    const chaptersMeta = await dbAll(
      'SELECT idx,page_count FROM book_chapters WHERE book_id=? ORDER BY idx', b.id);
    let chapter = Math.max(0, Math.min(10000, Math.floor(+body.chapter || 0)));
    let page = Math.max(0, Math.min(10000, Math.floor(+body.page || 0)));
    if (chaptersMeta.length) {
      chapter = Math.min(chapter, chaptersMeta.length - 1);
      page = Math.min(page, Math.max(0, (chaptersMeta[chapter]?.page_count || 1) - 1));
    }
    const prev = await dbGet(
      'SELECT chapter_idx,page_idx FROM reading_positions WHERE user_id=? AND book_id=?', user.id, b.id);
    await dbRun(`INSERT INTO reading_positions(user_id,book_id,chapter_idx,page_idx) VALUES(?,?,?,?)
      ON CONFLICT(user_id,book_id) DO UPDATE SET chapter_idx=excluded.chapter_idx,
      page_idx=excluded.page_idx,updated_at=datetime('now')`, user.id, b.id, chapter, page);
    /* Missões (v61): capítulo conta uma única vez, quando a pessoa
       chegou ao fim dele (última ou penúltima página — no folheio o
       fim do capítulo pode estar na página da direita) e avançou para
       o capítulo seguinte; o último capítulo conta ao chegar ao fim
       do livro. Pular pelo sumário não conta os capítulos pulados. */
    let completedChapter = null, newlyUnlocked = [], missions = null;
    if (chaptersMeta.length) {
      const prevProgress = await dbGet(`SELECT max_page FROM chapter_progress
        WHERE user_id=? AND book_id=? AND chapter_idx=?`, user.id, b.id, chapter);
      const maxPage = Math.max(page, prevProgress?.max_page || 0);
      await dbRun(`INSERT INTO chapter_progress(user_id,book_id,chapter_idx,max_page) VALUES(?,?,?,?)
        ON CONFLICT(user_id,book_id,chapter_idx) DO UPDATE SET max_page=excluded.max_page,
        updated_at=datetime('now')`, user.id, b.id, chapter, maxPage);
      const reachedEnd = async idx => {
        const meta = chaptersMeta[idx];
        if (!meta) return false;
        const need = Math.max(0, (meta.page_count || 1) - 2);
        if (idx === chapter && maxPage >= need) return true;
        const prog = await dbGet(`SELECT max_page FROM chapter_progress
          WHERE user_id=? AND book_id=? AND chapter_idx=?`, user.id, b.id, idx);
        return (prog?.max_page || 0) >= need;
      };
      const candidates = [];
      if (prev && chapter === prev.chapter_idx + 1 && await reachedEnd(prev.chapter_idx))
        candidates.push(prev.chapter_idx);
      if (chapter === chaptersMeta.length - 1 && await reachedEnd(chapter))
        candidates.push(chapter);
      for (const idx of candidates) {
        const r = await dbRun(`INSERT OR IGNORE INTO chapter_reads(user_id,book_id,chapter_idx,source)
          VALUES(?,?,?,'leitura')`, user.id, b.id, idx);
        if (r.changes) completedChapter = idx;
      }
      if (completedChapter !== null) {
        await ensureStarterBiblos(user.id);
        const { read, newly, catalog } = await unlockMissions(user.id);
        newlyUnlocked = newly.map(c => missionView(c, read, true));
        const ownedIds = new Set((await dbAll(
          'SELECT companion_id FROM user_companions WHERE user_id=?', user.id)).map(x => x.companion_id));
        missions = await missionsSummary(user.id, catalog, ownedIds);
      }
    }
    return send(res, 200, { ok: true, position: { chapter, page },
      completed_chapter: completedChapter, newly_unlocked: newlyUnlocked, missions });
  }
  const bookMatch = route.match(/^books\/(\d+)$/);
  if (bookMatch && method === 'GET') {
    const b = (await dbGet('SELECT * FROM books WHERE id=?', +bookMatch[1]));
    if (!bookVisible(b, user)) return send(res, 404, { error: 'Livro não encontrado.' });
    if (user && ageOf(user) < 18 && isAdultBook(b)) return send(res, 403, { error: 'Este livro é apenas para maiores de 18 anos.' });
    const [reviews, similarRows, fanGallery] = await Promise.all([
      dbAll(`SELECT d.rating,d.review,d.review_status,d.created_at,d.user_id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM diary d
        JOIN users u ON u.id=d.user_id ${AVATAR_JOIN} WHERE d.book_id=? AND d.review<>''
        AND (d.review_status='aprovado' OR d.user_id=? OR ?=1) ORDER BY d.id DESC LIMIT 50`, b.id, user?.id || 0, user?.is_admin ? 1 : 0),
      dbAll(`SELECT * FROM books WHERE genre=? AND id<>? AND mod_status='aprovado'${adultBookFilter(user)}${hiddenTriggerFilter(user)} LIMIT 6`, b.genre, b.id),
      galleryItems(user, { bookId: b.id, limit: 24 }),
    ]);
    const similar = await mapBooks(similarRows, user?.id);
    return send(res, 200, { book: await bookWithStats(b, user?.id), reviews, similar,
      gallery: fanGallery.items, gallery_total: fanGallery.total });
  }
  if (bookMatch && method === 'PUT') { // editar livro (quem cadastrou ou admin; servidor impõe)
    if (needAuth()) return;
    const b = (await dbGet('SELECT * FROM books WHERE id=?', +bookMatch[1]));
    if (!b || (b.created_by !== user.id && !user.is_admin)) return send(res, 403, { error: 'Sem permissão para editar este livro.' });
    const newCover = body.cover_url !== undefined ? esc(body.cover_url).trim() : b.cover_url;
    const backToPending = !user.is_admin && b.mod_status === 'aprovado' && newCover !== b.cover_url;
    const newSynopsis = body.synopsis !== undefined ? cleanSynopsis(body.synopsis) : b.synopsis;
    let newAge = b.age_rating;
    if (body.age_rating !== undefined) {
      newAge = normAgeRating(body.age_rating);
      if (newAge === null) return send(res, 400, { error: 'Classificação indicativa inválida: use Livre, 10, 12, 14, 16, 18 ou um texto curto.' });
    }
    const tropeSel = await validateTermIds(body.trope_ids, 'trope');
    if (tropeSel.error) return send(res, 400, { error: tropeSel.error });
    const triggerSel = await validateTermIds(body.trigger_ids, 'gatilho');
    if (triggerSel.error) return send(res, 400, { error: triggerSel.error });
    const newNationality = body.nationality !== undefined
      ? esc(body.nationality).trim().slice(0, 40) : (b.nationality || '');
    const newGenre = body.genre !== undefined ? esc(body.genre).trim().slice(0, 60) : b.genre;
    (await dbRun(`UPDATE books SET cover_url=?, synopsis=?, mod_status=?, age_rating=?,
        nationality=?, genre=? WHERE id=?`, newCover, newSynopsis,
      backToPending ? 'pendente' : b.mod_status, newAge, newNationality, newGenre, b.id));
    const addedTropes = await setBookTerms(b.id, tropeSel.ids, triggerSel.ids);
    if (backToPending) await submitForApproval(user, 'book', b.id, `Nova capa de “${b.title}”`);
    const updated = await dbGet('SELECT * FROM books WHERE id=?', b.id);
    if (!backToPending) await notifyTropeFollowers(updated, addedTropes, user.id);
    return send(res, 200, { book: await bookWithStats(updated, user.id),
      pending: backToPending, note: backToPending ? PENDING_NOTE : '' });
  }

  /* Excluir livro (v74): SÓ admin (comum e admin-chefe seguem a
     mesma regra — quem manda é is_admin, imposto no servidor).
     Dependentes que só existem por causa do livro são apagados
     (bibliotecas, estantes, diário/resenhas, edições, links de
     compra, texto de domínio público, posições/progresso de
     leitura, salvos); conteúdo da pessoa que só apontava para o
     livro é desvinculado e continua no ar (posts/citações, clubes,
     salas, enquetes, mapa, destaques, galeria, materiais).
     O histórico do catálogo fica, sem o vínculo, com o título.
     deleted_books impede o seed/migração de recriar o livro. */
  if (bookMatch && method === 'DELETE') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Só administradores podem excluir um livro.' });
    const b = await dbGet('SELECT * FROM books WHERE id=?', +bookMatch[1]);
    if (!b) return send(res, 404, { error: 'Livro não encontrado.' });
    const editionIds = (await dbAll('SELECT id FROM editions WHERE book_id=?', b.id)).map(e => e.id);
    for (const sql of [
      'DELETE FROM book_tropes WHERE book_id=?',
      'DELETE FROM book_triggers WHERE book_id=?',
      'DELETE FROM editions WHERE book_id=?',
      'DELETE FROM purchase_links WHERE book_id=?',
      'DELETE FROM library WHERE book_id=?',
      'DELETE FROM shelf_books WHERE book_id=?',
      'DELETE FROM diary WHERE book_id=?',
      'DELETE FROM reading_positions WHERE book_id=?',
      'DELETE FROM chapter_reads WHERE book_id=?',
      'DELETE FROM chapter_progress WHERE book_id=?',
      'DELETE FROM book_chapters WHERE book_id=?',
      'DELETE FROM book_texts WHERE book_id=?',
      "DELETE FROM saved_items WHERE kind IN ('book','livro') AND ref_id=?",
      "DELETE FROM reports WHERE target_kind IN ('book','livro') AND target_id=?",
      'UPDATE posts SET book_id=NULL WHERE book_id=?',
      'UPDATE clubs SET current_book_id=NULL WHERE current_book_id=?',
      'UPDATE club_posts SET book_id=NULL WHERE book_id=?',
      'UPDATE club_poll_options SET book_id=NULL WHERE book_id=?',
      'DELETE FROM club_books WHERE book_id=?',
      'UPDATE rooms SET book_id=NULL WHERE book_id=?',
      'UPDATE poll_options SET book_id=NULL WHERE book_id=?',
      'UPDATE map_pins SET book_id=NULL WHERE book_id=?',
      'UPDATE highlights SET book_id=NULL WHERE book_id=?',
      'UPDATE gallery SET book_id=NULL WHERE book_id=?',
      'UPDATE extra_materials SET book_id=NULL WHERE book_id=?',
    ]) await dbRun(sql, b.id);
    for (const eid of editionIds)
      await dbRun("DELETE FROM reports WHERE target_kind='edition' AND target_id=?", eid);
    await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)',
      null, user.id, 'livro excluído', `“${b.title}” — ${b.author}${b.isbn ? ' · ISBN ' + b.isbn : ''}${b.asin ? ' · ASIN ' + b.asin : ''}`);
    await dbRun('UPDATE catalog_history SET book_id=NULL WHERE book_id=?', b.id);
    if (b.isbn || b.asin)
      await dbRun('INSERT INTO deleted_books(isbn,asin,title,deleted_by) VALUES(?,?,?,?)',
        b.isbn || '', b.asin || '', b.title, user.id);
    await dbRun('DELETE FROM books WHERE id=?', b.id);
    await dbRun('INSERT INTO activity_log(user_id,action) VALUES(?,?)', user.id,
      `excluiu o livro “${b.title}” (${b.author})`);
    return send(res, 200, { ok: true, deleted: { id: b.id, title: b.title },
      note: `Livro “${b.title}” excluído do catálogo.` });
  }


  /* ---------- tropes + gatilhos (v75) ---------- */
  if (route === 'terms' && method === 'GET') {
    const kind = url.searchParams.get('kind') === 'gatilho' ? 'gatilho' : 'trope';
    const q = `%${esc(url.searchParams.get('q') || '').trim()}%`;
    const linkTable = kind === 'trope' ? 'book_tropes' : 'book_triggers';
    const linkCol = kind === 'trope' ? 'trope_id' : 'trigger_id';
    const rows = await dbAll(`SELECT t.id,t.kind,t.slug,t.name,t.description,
        (SELECT COUNT(*) FROM ${linkTable} lk JOIN books bk ON bk.id=lk.book_id
          AND bk.mod_status='aprovado'${adultBookFilter(user, 'bk.')}
          WHERE lk.${linkCol}=t.id) AS book_count
      FROM catalog_terms t
      WHERE t.kind=? AND t.status='aprovada' AND (t.name LIKE ? OR t.description LIKE ?)
      ORDER BY book_count DESC, t.name`, kind, q, q);
    let favIds = new Set(), hiddenIds = new Set();
    if (user) {
      const [favs, hids] = await Promise.all([
        dbAll('SELECT trope_id FROM user_favorite_tropes WHERE user_id=?', user.id),
        dbAll('SELECT trigger_id FROM user_hidden_triggers WHERE user_id=?', user.id),
      ]);
      favIds = new Set(favs.map(r => r.trope_id));
      hiddenIds = new Set(hids.map(r => r.trigger_id));
    }
    return send(res, 200, { kind, terms: rows.map(t => ({ ...t,
      is_favorite: favIds.has(t.id), is_hidden: hiddenIds.has(t.id) })) });
  }
  const termPageMatch = route.match(/^terms\/(trope|gatilho)\/([a-z0-9-]+)$/);
  if (termPageMatch && method === 'GET') {
    const [, kind, slug] = termPageMatch;
    const term = await dbGet(
      "SELECT id,kind,slug,name,description FROM catalog_terms WHERE kind=? AND slug=? AND status='aprovada'",
      kind, slug);
    if (!term) return send(res, 404, { error: kind === 'trope' ? 'Trope não encontrada.' : 'Gatilho não encontrado.' });
    const linkTable = kind === 'trope' ? 'book_tropes' : 'book_triggers';
    const linkCol = kind === 'trope' ? 'trope_id' : 'trigger_id';
    /* Na página do próprio gatilho a visita é explícita (como abrir
       o livro direto): a ocultação pessoal não esconde a lista aqui.
       Na página de trope, a ocultação vale como em Explorar. */
    const visibility = `b.mod_status='aprovado'${adultBookFilter(user, 'b.')}`
      + (kind === 'trope' ? hiddenTriggerFilter(user, 'b.') : '');
    const baseFrom = `FROM books b JOIN ${linkTable} lk ON lk.book_id=b.id AND lk.${linkCol}=?
      WHERE ${visibility}`;
    const genre = esc(url.searchParams.get('genre') || '').trim();
    const pagesBand = url.searchParams.get('pages') || '';
    const minRating = Math.min(5, Math.max(0, parseFloat(url.searchParams.get('rating')) || 0));
    const filterSql = [], filterArgs = [];
    if (genre) { filterSql.push('b.genre=?'); filterArgs.push(genre); }
    if (pagesBand === 'curtos') filterSql.push('b.pages>0 AND b.pages<=200');
    else if (pagesBand === 'medios') filterSql.push('b.pages>200 AND b.pages<=400');
    else if (pagesBand === 'longos') filterSql.push('b.pages>400');
    if (minRating) {
      filterSql.push(`EXISTS (SELECT 1 FROM diary d WHERE d.book_id=b.id AND d.rating>0
        AND d.review_status='aprovado' GROUP BY d.book_id HAVING AVG(d.rating)>=?)`);
      filterArgs.push(minRating);
    }
    const [countRow, genreRows, popularRows, recentRows, nationalRows, filteredRows, myFlags] =
      await Promise.all([
        dbGet(`SELECT COUNT(*) c ${baseFrom}`, term.id),
        dbAll(`SELECT b.genre, COUNT(*) c ${baseFrom} AND b.genre<>''
          GROUP BY b.genre ORDER BY c DESC, b.genre`, term.id),
        dbAll(`SELECT b.*, COUNT(DISTINCT l.user_id) AS readers
          FROM books b JOIN ${linkTable} lk ON lk.book_id=b.id AND lk.${linkCol}=?
          LEFT JOIN library l ON l.book_id=b.id
          WHERE ${visibility}
          GROUP BY b.id ORDER BY readers DESC, b.title LIMIT 8`, term.id),
        dbAll(`SELECT b.* ${baseFrom} ORDER BY b.year DESC, b.created_at DESC, b.id DESC LIMIT 8`, term.id),
        dbAll(`SELECT b.* ${baseFrom} AND b.nationality LIKE 'brasil%'
          ORDER BY b.year DESC, b.title LIMIT 8`, term.id),
        dbAll(`SELECT b.* ${baseFrom} ${filterSql.length ? 'AND ' + filterSql.join(' AND ') : ''}
          ORDER BY b.title LIMIT 60`, term.id, ...filterArgs),
        user ? Promise.all([
          dbGet('SELECT 1 FROM user_favorite_tropes WHERE user_id=? AND trope_id=?', user.id, term.id),
          dbGet('SELECT 1 FROM user_hidden_triggers WHERE user_id=? AND trigger_id=?', user.id, term.id),
        ]) : Promise.resolve([null, null]),
      ]);
    const [popular, recent, nacionais, books] = await Promise.all([
      mapBooks(popularRows, user?.id), mapBooks(recentRows, user?.id),
      mapBooks(nationalRows, user?.id), mapBooks(filteredRows, user?.id),
    ]);
    return send(res, 200, { term: { ...term, book_count: countRow.c,
        is_favorite: !!myFlags[0], is_hidden: !!myFlags[1] },
      genres: genreRows, popular, recent, nacionais, books,
      filters: { genre, pages: pagesBand, rating: minRating || '' } });
  }
  const termFavMatch = route.match(/^terms\/(\d+)\/favorite$/);
  if (termFavMatch && method === 'POST') {
    if (needAuth()) return;
    const term = await dbGet(
      "SELECT * FROM catalog_terms WHERE id=? AND kind='trope' AND status='aprovada'", +termFavMatch[1]);
    if (!term) return send(res, 404, { error: 'Trope não encontrada.' });
    const has = await dbGet(
      'SELECT 1 FROM user_favorite_tropes WHERE user_id=? AND trope_id=?', user.id, term.id);
    if (has) await dbRun(
      'DELETE FROM user_favorite_tropes WHERE user_id=? AND trope_id=?', user.id, term.id);
    else await dbRun(
      'INSERT OR IGNORE INTO user_favorite_tropes(user_id,trope_id) VALUES(?,?)', user.id, term.id);
    return send(res, 200, { favorite: !has,
      note: has ? `Você deixou de acompanhar ${term.name}.`
        : `Você está acompanhando ${term.name}: avisamos quando um livro novo entrar nessa trope.` });
  }
  if (route === 'terms/suggest' && method === 'POST') {
    if (needAuth()) return;
    if (!['autor', 'editora'].includes(user.role) && !user.is_admin)
      return send(res, 403, { error: 'Sugestões de novas tropes e gatilhos são para autores, editoras e administradores.' });
    const kind = body.kind === 'gatilho' ? 'gatilho' : body.kind === 'trope' ? 'trope' : null;
    const name = esc(body.name).trim().slice(0, 60);
    const description = esc(body.description).trim().slice(0, 500);
    if (!kind || name.length < 2 || description.length < 10)
      return send(res, 400, { error: 'Informe o tipo, o nome e uma descrição curta (mín. 10 caracteres) para a equipe avaliar.' });
    const slug = slugifyTerm(name);
    if (!slug) return send(res, 400, { error: 'Nome inválido para o catálogo.' });
    const existing = await dbGet(
      'SELECT * FROM catalog_terms WHERE kind=? AND slug=?', kind, slug);
    if (existing && existing.status === 'aprovada')
      return send(res, 409, { error: `“${existing.name}” já está no catálogo.`, term: { id: existing.id, slug: existing.slug, name: existing.name } });
    if (existing && existing.status === 'pendente')
      return send(res, 409, { error: 'Essa sugestão já está aguardando aprovação da equipe.' });
    if (user.is_admin) {
      if (existing) await dbRun(
        "UPDATE catalog_terms SET name=?,description=?,status='aprovada',suggested_by=? WHERE id=?",
        name, description, user.id, existing.id);
      else await dbRun(
        "INSERT INTO catalog_terms(kind,slug,name,description,status,suggested_by) VALUES(?,?,?,?,'aprovada',?)",
        kind, slug, name, description, user.id);
      const term = await dbGet('SELECT id,kind,slug,name FROM catalog_terms WHERE kind=? AND slug=?', kind, slug);
      return send(res, 201, { ok: true, pending: false, term,
        note: `${kind === 'trope' ? 'Trope' : 'Gatilho'} “${name}” entrou no catálogo.` });
    }
    let termId;
    if (existing) {
      await dbRun(`UPDATE catalog_terms SET name=?,description=?,status='pendente',
        suggested_by=?,decided_by=NULL,created_at=datetime('now') WHERE id=?`,
        name, description, user.id, existing.id);
      termId = existing.id;
    } else {
      const info = await dbRun(
        "INSERT INTO catalog_terms(kind,slug,name,description,status,suggested_by) VALUES(?,?,?,?,'pendente',?)",
        kind, slug, name, description, user.id);
      termId = Number(info.lastInsertRowid);
    }
    await submitForApproval(user, kind === 'trope' ? 'trope_suggestion' : 'gatilho_suggestion',
      termId, name);
    return send(res, 201, { ok: true, pending: true,
      note: 'Sugestão enviada para aprovação. Ela só entra no catálogo (e só pode ser vinculada a livros) depois que a equipe aprovar; você será avisado.' });
  }
  /* Editar nome/descrição de trope ou gatilho (v79): só admin.
     O slug NÃO muda ao renomear, para não quebrar links já
     compartilhados; vínculos, favoritos e ocultações ficam
     intactos porque apontam para o id do termo. */
  const termEditMatch = route.match(/^admin\/terms\/(\d+)$/);
  if (termEditMatch && method === 'PUT') {
    if (needAuth()) return;
    if (!user.is_admin)
      return send(res, 403, { error: 'Só administradores podem editar tropes e gatilhos.' });
    const term = await dbGet('SELECT * FROM catalog_terms WHERE id=?', +termEditMatch[1]);
    if (!term || term.status !== 'aprovada')
      return send(res, 404, { error: 'Trope ou gatilho não encontrado no catálogo.' });
    const kindLabel = term.kind === 'trope' ? 'trope' : 'gatilho';
    const name = esc(body.name).replace(/\s+/g, ' ').trim();
    const description = esc(body.description).replace(/\r\n?/g, '\n').trim();
    if (name.length < 2)
      return send(res, 400, { error: `Informe o nome da ${kindLabel} (mínimo 2 caracteres).` });
    if (name.length > 60)
      return send(res, 400, { error: `O nome da ${kindLabel} pode ter no máximo 60 caracteres.` });
    if (description.length > 2000)
      return send(res, 400, { error: 'A descrição pode ter no máximo 2.000 caracteres.' });
    const others = await dbAll(
      'SELECT id,name,slug FROM catalog_terms WHERE kind=? AND id<>?', term.kind, term.id);
    const normName = normText(name).replace(/\s+/g, ' ').trim();
    const dup = others.find(o => normText(o.name).replace(/\s+/g, ' ').trim() === normName
      || slugifyTerm(o.name) === slugifyTerm(name));
    if (dup)
      return send(res, 409, { error: `Já existe ${term.kind === 'trope' ? 'uma trope' : 'um gatilho'} com o nome “${dup.name}”. Escolha outro nome.` });
    await dbRun('UPDATE catalog_terms SET name=?,description=? WHERE id=?',
      name, description, term.id);
    const updated = await dbGet(
      'SELECT id,kind,slug,name,description FROM catalog_terms WHERE id=?', term.id);
    return send(res, 200, { ok: true, term: updated,
      note: `${term.kind === 'trope' ? 'Trope' : 'Gatilho'} “${name}” atualizada em todo o site.` });
  }
  /* preferências de conteúdo: privadas, só da própria pessoa */
  if (route === 'me/content-prefs' && method === 'GET') {
    if (needAuth()) return;
    const hidden = await dbAll(`SELECT t.id,t.slug,t.name FROM user_hidden_triggers uht
      JOIN catalog_terms t ON t.id=uht.trigger_id AND t.status='aprovada'
      WHERE uht.user_id=? ORDER BY t.name`, user.id);
    return send(res, 200, { hidden, count: hidden.length });
  }
  if (route === 'me/content-prefs' && method === 'PUT') {
    if (needAuth()) return;
    const sel = await validateTermIds(body.trigger_ids, 'gatilho');
    if (sel.error || !sel.ids) return send(res, 400, { error: sel.error || 'Informe os gatilhos.' });
    await dbRun('DELETE FROM user_hidden_triggers WHERE user_id=?', user.id);
    for (const id of sel.ids)
      await dbRun('INSERT OR IGNORE INTO user_hidden_triggers(user_id,trigger_id) VALUES(?,?)',
        user.id, id);
    return send(res, 200, { ok: true, count: sel.ids.length,
      note: sel.ids.length
        ? `${sel.ids.length} ${sel.ids.length === 1 ? 'conteúdo selecionado' : 'conteúdos selecionados'} para ocultação.`
        : 'Nenhum conteúdo oculto: você vê o catálogo inteiro.' });
  }
  /* pesquisa combinada: "Encontre sua próxima leitura" */
  if (route === 'discover/meta' && method === 'GET') {
    const [genres, nationalities] = await Promise.all([
      dbAll(`SELECT genre, COUNT(*) c FROM books WHERE mod_status='aprovado' AND genre<>''
        GROUP BY genre ORDER BY c DESC, genre`),
      dbAll(`SELECT nationality, COUNT(*) c FROM books WHERE mod_status='aprovado'
        AND nationality IS NOT NULL AND nationality<>''
        GROUP BY nationality ORDER BY c DESC, nationality`),
    ]);
    return send(res, 200, { genres, nationalities });
  }
  if (route === 'discover' && method === 'GET') {
    const parseIds = raw => [...new Set(String(raw || '').split(',')
      .map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 30);
    const tropeIds = parseIds(url.searchParams.get('tropes'));
    const avoidIds = parseIds(url.searchParams.get('avoid'));
    const tropeCheck = await validateTermIds(tropeIds, 'trope');
    if (tropeCheck.error) return send(res, 400, { error: tropeCheck.error });
    const avoidCheck = await validateTermIds(avoidIds, 'gatilho');
    if (avoidCheck.error) return send(res, 400, { error: avoidCheck.error });
    const genre = esc(url.searchParams.get('genre') || '').trim();
    const nationality = esc(url.searchParams.get('nationality') || '').trim();
    const author = esc(url.searchParams.get('author') || '').trim();
    const pagesMin = Math.max(0, parseInt(url.searchParams.get('pages_min')) || 0);
    const pagesMax = Math.max(0, parseInt(url.searchParams.get('pages_max')) || 0);
    const where = [`b.mod_status='aprovado'${adultBookFilter(user, 'b.')}${hiddenTriggerFilter(user, 'b.')}`];
    const args = [];
    if (tropeIds.length) {
      /* o livro precisa ter TODAS as tropes pedidas */
      where.push(`(SELECT COUNT(DISTINCT bt.trope_id) FROM book_tropes bt
        WHERE bt.book_id=b.id AND bt.trope_id IN (${tropeIds.map(() => '?').join(',')})) = ?`);
      args.push(...tropeIds, tropeIds.length);
    }
    if (avoidIds.length) {
      where.push(`NOT EXISTS (SELECT 1 FROM book_triggers bg
        WHERE bg.book_id=b.id AND bg.trigger_id IN (${avoidIds.map(() => '?').join(',')}))`);
      args.push(...avoidIds);
    }
    if (genre) { where.push('b.genre=?'); args.push(genre); }
    if (nationality) { where.push('b.nationality=?'); args.push(nationality); }
    if (author) { where.push('b.author LIKE ?'); args.push(`%${author}%`); }
    if (pagesMin) { where.push('b.pages>=?'); args.push(pagesMin); }
    if (pagesMax) { where.push('b.pages>0 AND b.pages<=?'); args.push(pagesMax); }
    const rows = await dbAll(`SELECT b.* FROM books b WHERE ${where.join(' AND ')}
      ORDER BY b.title LIMIT 60`, ...args);
    return send(res, 200, { books: await mapBooks(rows, user?.id), count: rows.length });
  }

  /* biblioteca e estantes */
  if (route === 'library' && method === 'GET') {
    if (needAuth()) return;
    const rows = (await dbAll(`SELECT b.*, l.status, l.favorite FROM library l JOIN books b ON b.id=l.book_id
      WHERE l.user_id=? ORDER BY l.updated_at DESC`, user.id));
    const shelfRows = await dbAll('SELECT * FROM shelves WHERE user_id=? ORDER BY id', user.id);
    const shelfBooks = shelfRows.length ? await dbAll(`SELECT sb.shelf_id, b.* FROM shelf_books sb
      JOIN books b ON b.id=sb.book_id
      WHERE sb.shelf_id IN (${shelfRows.map(() => '?').join(',')})`,
      ...shelfRows.map(s => s.id)) : [];
    const [mappedShelfBooks, mappedLibrary] = await Promise.all([
      mapBooks(shelfBooks, user.id), mapBooks(rows, user.id)]);
    const shelves = shelfRows.map(s => ({ ...s,
      books: mappedShelfBooks.filter((b, i) => shelfBooks[i].shelf_id === s.id) }));
    const library = mappedLibrary.map((b, i) => ({ ...b, status: rows[i].status, favorite: rows[i].favorite }));
    return send(res, 200, { library, shelves });
  }
  if (route === 'library' && method === 'POST') {
    if (needAuth()) return;
    const bookId = +body.book_id, status = STATUSES.includes(body.status) ? body.status : 'quero-ler';
    if (!bookVisible(await dbGet('SELECT * FROM books WHERE id=?', bookId), user))
      return send(res, 404, { error: 'Livro não encontrado.' });
    (await dbRun(`INSERT INTO library(user_id,book_id,status,favorite) VALUES(?,?,?,?)
      ON CONFLICT(user_id,book_id) DO UPDATE SET status=excluded.status, favorite=excluded.favorite, updated_at=datetime('now')`, user.id, bookId, status, body.favorite ? 1 : 0));
    return send(res, 200, { ok: true });
  }
  const libMatch = route.match(/^library\/(\d+)$/);
  if (libMatch && method === 'DELETE') {
    if (needAuth()) return;
    (await dbRun('DELETE FROM library WHERE user_id=? AND book_id=?', user.id, +libMatch[1]));
    return send(res, 200, { ok: true });
  }
  if (route === 'shelves' && method === 'POST') {
    if (needAuth()) return;
    const name = esc(body.name).trim(); if (!name) return send(res, 400, { error: 'Dê um nome à estante.' });
    const isPublic = body.is_public === false ? 0 : 1;
    const info = (await dbRun('INSERT INTO shelves(user_id,name,description,color,is_public,mod_status) VALUES(?,?,?,?,?,?)', user.id, name, esc(body.description), esc(body.color) || '#38bdf8', isPublic,
      isPublic ? modStatusFor(user, 'shelf') : 'aprovado'));
    const pending = isPublic && await submitForApproval(user, 'shelf', Number(info.lastInsertRowid), name);
    return send(res, 201, { id: Number(info.lastInsertRowid), pending: !!pending, note: pending ? PENDING_NOTE : '' });
  }
  const shelfBook = route.match(/^shelves\/(\d+)\/books$/);
  if (shelfBook && (method === 'POST' || method === 'DELETE')) {
    if (needAuth()) return;
    const shelf = (await dbGet('SELECT * FROM shelves WHERE id=? AND user_id=?', +shelfBook[1], user.id));
    if (!shelf) return send(res, 404, { error: 'Estante não encontrada.' });
    if (method === 'POST') {
      if (!bookVisible(await dbGet('SELECT * FROM books WHERE id=?', +body.book_id), user))
        return send(res, 404, { error: 'Livro não encontrado.' });
      (await dbRun('INSERT OR IGNORE INTO shelf_books VALUES(?,?)', shelf.id, +body.book_id));
    } else (await dbRun('DELETE FROM shelf_books WHERE shelf_id=? AND book_id=?', shelf.id, +body.book_id));
    let pending = false;
    if (shelf.is_public && shelf.mod_status === 'aprovado' && !user.is_admin) {
      await dbRun("UPDATE shelves SET mod_status='pendente' WHERE id=?", shelf.id);
      pending = await submitForApproval(user, 'shelf', shelf.id, `Estante pública “${shelf.name}” atualizada`);
    }
    return send(res, 200, { ok: true, pending, note: pending ? PENDING_NOTE : '' });
  }
  const shelfMatch = route.match(/^shelves\/(\d+)$/);
  if (shelfMatch && method === 'DELETE') {
    if (needAuth()) return;
    (await dbRun('DELETE FROM shelves WHERE id=? AND user_id=?', +shelfMatch[1], user.id));
    return send(res, 200, { ok: true });
  }
  if (route === 'sorteador' && method === 'GET') {
    if (needAuth()) return;
    const count = [1,3,5].includes(+url.searchParams.get('count')) ? +url.searchParams.get('count') : 1;
    const excludeRead = url.searchParams.get('exclude_read') === '1';
    const shelfId = +url.searchParams.get('shelf') || 0;
    let rows;
    if (shelfId) rows = (await dbAll(`SELECT b.* FROM shelf_books sb JOIN books b ON b.id=sb.book_id
      JOIN shelves s ON s.id=sb.shelf_id WHERE sb.shelf_id=? AND s.user_id=?`, shelfId, user.id));
    else rows = (await dbAll(`SELECT b.* FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=?
      ${excludeRead ? "AND l.status<>'lidos'" : ''}`, user.id));
    rows.sort(() => Math.random() - 0.5);
    return send(res, 200, { books: await mapBooks(rows.slice(0, count), user.id) });
  }

  /* diário de leitura + mapa emocional */
  if (route === 'diary' && method === 'GET') {
    if (needAuth()) return;
    const rows = (await dbAll(`SELECT d.*, b.title, b.author, b.cover_url, b.pages AS book_pages FROM diary d
      JOIN books b ON b.id=d.book_id WHERE d.user_id=? ORDER BY d.updated_at DESC`, user.id));
    return send(res, 200, { entries: rows.map(r => ({ ...r, emotions: JSON.parse(r.emotions || '[]') })) });
  }
  if (route === 'diary' && method === 'POST') {
    if (needAuth()) return;
    const bookId = +body.book_id;
    const diaryBook = await dbGet('SELECT * FROM books WHERE id=?', bookId);
    if (!bookVisible(diaryBook, user)) return send(res, 404, { error: 'Livro não encontrado.' });
    const rating = Math.min(5, Math.max(0, Math.round((+body.rating || 0) * 2) / 2));
    const emotions = Array.isArray(body.emotions) ? body.emotions.slice(0, 20).map(e => esc(e).slice(0, 40)) : [];
    const hasPublicReview = !!(esc(body.review).trim() || rating > 0);
    const info = (await dbRun(`INSERT INTO diary(user_id,book_id,started_at,finished_at,progress_pages,rating,review,notes,
      emotions,favorite_character,favorite_couple,favorite_moment,song,format,review_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, user.id, bookId, esc(body.started_at), esc(body.finished_at), +body.progress_pages || 0, rating,
        esc(body.review), esc(body.notes), JSON.stringify(emotions), esc(body.favorite_character),
        esc(body.favorite_couple), esc(body.favorite_moment), esc(body.song), esc(body.format) || 'físico',
        hasPublicReview ? modStatusFor(user, 'review') : 'aprovado'));
    const pending = hasPublicReview && await submitForApproval(user, 'review', Number(info.lastInsertRowid),
      `${diaryBook.title}${rating ? ` · ${rating} estrela(s)` : ''}${esc(body.review).trim() ? ': ' + esc(body.review).trim().slice(0, 90) : ''}`);
    if (body.finished_at) (await dbRun(`INSERT INTO library(user_id,book_id,status) VALUES(?,?,'lidos')
      ON CONFLICT(user_id,book_id) DO UPDATE SET status='lidos'`, user.id, bookId));
    else if (+body.progress_pages > 0) (await dbRun(`INSERT INTO library(user_id,book_id,status) VALUES(?,?,'lendo')
      ON CONFLICT(user_id,book_id) DO UPDATE SET status='lendo'`, user.id, bookId));
    return send(res, 201, { id: Number(info.lastInsertRowid), pending: !!pending,
      note: pending ? 'Diário salvo. Sua resenha/avaliação pública aguarda aprovação do administrador.' : '' });
  }
  const diaryMatch = route.match(/^diary\/(\d+)$/);
  if (diaryMatch && method === 'DELETE') {
    if (needAuth()) return;
    (await dbRun('DELETE FROM diary WHERE id=? AND user_id=?', +diaryMatch[1], user.id));
    return send(res, 200, { ok: true });
  }

  /* comunidade: publicações, curtidas, comentários, seguir */
  if (route === 'posts' && method === 'GET') {
    const rows = (await dbAll(`SELECT p.*, u.name, u.username, u.is_admin,u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
      ORDER BY p.id DESC LIMIT 100`));
    return send(res, 200, { posts: await mapPosts(rows, user?.id) });
  }
  if (route === 'posts' && method === 'POST') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'No feed, só a equipe do Biblibooks publica. Você pode curtir, comentar direto e publicar nas outras áreas, que passam pela aprovação do administrador.' });
    const text = esc(body.text).trim(); if (!text) return send(res, 400, { error: 'Escreva algo para publicar.' });
    const kind = ['post','resenha','quote','ilustracao'].includes(body.kind) ? body.kind : 'post';
    const info = (await dbRun('INSERT INTO posts(user_id,kind,text,book_id,repost_of) VALUES(?,?,?,?,?)', user.id, kind, text, +body.book_id || null, +body.repost_of || null));
    return send(res, 201, { id: Number(info.lastInsertRowid) });
  }
  const likeMatch = route.match(/^posts\/(\d+)\/like$/);
  if (likeMatch && method === 'POST') {
    if (needAuth()) return;
    const post = (await dbGet('SELECT * FROM posts WHERE id=?', +likeMatch[1]));
    if (!post) return send(res, 404, { error: 'Publicação não encontrada.' });
    const has = (await dbGet('SELECT 1 FROM likes WHERE user_id=? AND post_id=?', user.id, post.id));
    if (has) (await dbRun('DELETE FROM likes WHERE user_id=? AND post_id=?', user.id, post.id));
    else { (await dbRun('INSERT INTO likes VALUES(?,?)', user.id, post.id));
      if (post.user_id !== user.id) await notify(post.user_id, `${user.name} curtiu sua publicação.`, '#/comunidade', 'curtidas'); }
    return send(res, 200, { liked: !has });
  }
  const commentMatch = route.match(/^posts\/(\d+)\/comments$/);
  if (commentMatch && method === 'GET') {
    const rows = (await dbAll(`SELECT c.*, u.name, u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM comments c JOIN users u ON u.id=c.user_id ${AVATAR_JOIN}
      WHERE c.post_id=? AND (c.mod_status='aprovado' OR c.user_id=? OR ?=1) ORDER BY c.id`,
      +commentMatch[1], user?.id || 0, user?.is_admin ? 1 : 0));
    return send(res, 200, { comments: rows });
  }
  if (commentMatch && method === 'POST') {
    if (needAuth()) return;
    const post = (await dbGet('SELECT * FROM posts WHERE id=?', +commentMatch[1]));
    const text = esc(body.text).trim();
    if (!post || !text) return send(res, 400, { error: 'Comentário inválido.' });
    /* Comentário entra direto, sem aprovação (v81): nasce aprovado,
       visível para todos na hora, e o autor do post é notificado.
       Moderação é depois: denúncia e exclusão pelo admin. */
    const info = (await dbRun('INSERT INTO comments(post_id,user_id,text,mod_status) VALUES(?,?,?,?)',
      post.id, user.id, text, 'aprovado'));
    if (post.user_id !== user.id)
      await notify(post.user_id, `${user.name} comentou na sua publicação.`, '#/comunidade', 'comentarios',
        { actor_id: user.id });
    return send(res, 201, { ok: true, id: Number(info.lastInsertRowid), pending: false, note: '' });
  }
  const commentDelMatch = route.match(/^posts\/(\d+)\/comments\/(\d+)$/);
  if (commentDelMatch && method === 'DELETE') {
    if (needAuth()) return;
    const info = await dbRun('DELETE FROM comments WHERE id=? AND post_id=? AND (user_id=? OR ?=1)',
      +commentDelMatch[2], +commentDelMatch[1], user.id, user.is_admin ? 1 : 0);
    if (!info.changes) return send(res, 403, { error: 'Você não pode apagar este comentário.' });
    return send(res, 200, { ok: true });
  }
  const postMatch = route.match(/^posts\/(\d+)$/);
  if (postMatch && method === 'DELETE') {
    if (needAuth()) return;
    (await dbRun('DELETE FROM posts WHERE id=? AND (user_id=? OR ? =1)', +postMatch[1], user.id, user.is_admin ? 1 : 0));
    return send(res, 200, { ok: true });
  }
  if (route === 'users' && method === 'GET') {
    const q = `%${esc(url.searchParams.get('q') || '')}%`;
    const rows = (await dbAll(`SELECT u.id,u.name,u.username,u.bio,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} WHERE u.name LIKE ? OR u.username LIKE ? LIMIT 50`, q, q));
    const followedSet = new Set(user && rows.length
      ? (await dbAll(`SELECT followed_id FROM follows WHERE follower_id=?
          AND followed_id IN (${rows.map(() => '?').join(',')})`,
          user.id, ...rows.map(u => u.id))).map(r => r.followed_id) : []);
    return send(res, 200, { users: rows.map(u => ({ ...u, following: followedSet.has(u.id) })) });
  }
  const followMatch = route.match(/^users\/(\d+)\/follow$/);
  if (followMatch && method === 'POST') {
    if (needAuth()) return;
    const target = +followMatch[1];
    if (target === user.id) return send(res, 400, { error: 'Você não pode seguir a si mesmo.' });
    const has = (await dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', user.id, target));
    if (has) (await dbRun('DELETE FROM follows WHERE follower_id=? AND followed_id=?', user.id, target));
    else { (await dbRun('INSERT INTO follows VALUES(?,?)', user.id, target));
      await notify(target, `${user.name} começou a seguir você.`, '#/comunidade', 'seguidores'); }
    return send(res, 200, { following: !has });
  }
  /* Lista de seguidores/seguindo (v70): só dados públicos, com a
     mesma regra de privacidade do perfil (privado: dono, admin ou
     quem já segue) e bloqueios ocultando a pessoa da lista. */
  const followListMatch = route.match(/^users\/(\d+)\/(followers|following)$/);
  if (followListMatch && method === 'GET') {
    const targetId = +followListMatch[1], kind = followListMatch[2];
    const target = (await dbGet(`SELECT u.id,u.name,u.username,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified,u.prefs, ${AVATAR_COLS}
      FROM users u ${AVATAR_JOIN} WHERE u.id=?`, targetId));
    if (!target) return send(res, 404, { error: 'Usuário não encontrado.' });
    const isPrivate = !!userPrefs(target).private_profile;
    const [viewerFollows, blocked] = await Promise.all([
      user ? dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', user.id, targetId)
        : Promise.resolve(null),
      user && user.id !== targetId ? blockedPair(user.id, targetId) : Promise.resolve(false),
    ]);
    const canSee = !blocked && (!isPrivate
      || (user && (user.id === targetId || user.is_admin || viewerFollows)));
    if (!canSee) return send(res, 403, { error: blocked
      ? 'Há um bloqueio entre vocês.'
      : `Este perfil é privado. Siga @${target.username} para ver quem segue e é seguido.` });
    const viewerId = user?.id || 0;
    const joinOn = kind === 'followers' ? 'u.id=f.follower_id' : 'u.id=f.followed_id';
    const whereCol = kind === 'followers' ? 'f.followed_id' : 'f.follower_id';
    const [rows, counts] = await Promise.all([
      dbAll(`SELECT u.id,u.name,u.username,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified,u.prefs, ${AVATAR_COLS},
          EXISTS(SELECT 1 FROM follows vf WHERE vf.follower_id=? AND vf.followed_id=u.id) AS following,
          EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=u.id AND mf.followed_id=?) AS follows_me
        FROM follows f JOIN users u ON ${joinOn} ${AVATAR_JOIN}
        WHERE ${whereCol}=?
          AND NOT EXISTS(SELECT 1 FROM blocks b
            WHERE (b.blocker_id=? AND b.blocked_id=u.id)
               OR (b.blocker_id=u.id AND b.blocked_id=?))
        ORDER BY LOWER(u.name), u.username LIMIT 500`,
        viewerId, viewerId, targetId, viewerId, viewerId),
      dbGet(`SELECT
          (SELECT COUNT(*) FROM follows WHERE followed_id=?) followers,
          (SELECT COUNT(*) FROM follows WHERE follower_id=?) following`,
        targetId, targetId),
    ]);
    const pub = u => ({ id: u.id, name: u.name, username: u.username, role: u.role,
      is_admin: !!u.is_admin, is_chief_admin: !!u.is_chief_admin,
      is_founder: !!u.is_founder, is_verified: !!u.is_verified,
      private_profile: !!userPrefs(u).private_profile, ...avatarFields(u) });
    return send(res, 200, { profile: pub(target), kind, counts,
      users: rows.map(u => ({ ...pub(u), following: !!u.following,
        follows_me: !!u.follows_me, blocked: false })) });
  }
  const profileMatch = route.match(/^users\/(\d+)$/);
  if (profileMatch && method === 'GET') {
    const u = (await dbGet(`SELECT u.id,u.name,u.username,u.bio,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified,u.created_at,u.prefs, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} WHERE u.id=?`, +profileMatch[1]));
    if (!u) return send(res, 404, { error: 'Usuário não encontrado.' });
    const isPrivate = !!userPrefs(u).private_profile;
    const [followingRow, blocked, iBlockedRow] = await Promise.all([
      user ? dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', user.id, u.id)
        : Promise.resolve(null),
      user && user.id !== u.id ? blockedPair(user.id, u.id) : Promise.resolve(false),
      user ? dbGet('SELECT 1 FROM blocks WHERE blocker_id=? AND blocked_id=?', user.id, u.id)
        : Promise.resolve(null),
    ]);
    const following = !!followingRow, iBlocked = !!iBlockedRow;
    const canSee = !blocked && (!isPrivate || (user && (user.id === u.id || user.is_admin || following)));
    delete u.prefs; u.private_profile = isPrivate; u.following = following;
    u.blocked = blocked; u.i_blocked = iBlocked;
    /* v66: estatísticas numa consulta só e seções em paralelo
       (antes eram ~20 consultas sequenciais — perfil levava 7s) */
    const [stats, posts, companion, shelfRows, reviews, ach] = await Promise.all([
      dbGet(`SELECT
        (SELECT COUNT(*) FROM library WHERE user_id=? AND status='lidos') read,
        (SELECT COUNT(*) FROM library WHERE user_id=? AND status='lendo') reading,
        (SELECT COUNT(*) FROM follows WHERE followed_id=?) followers,
        (SELECT COUNT(*) FROM follows WHERE follower_id=?) following,
        (SELECT COUNT(*) FROM posts WHERE user_id=?) posts,
        (SELECT COUNT(*) FROM diary WHERE user_id=? AND review<>'' AND review_status='aprovado') reviews,
        (SELECT COUNT(*) FROM club_members WHERE user_id=?) clubs`,
        u.id, u.id, u.id, u.id, u.id, u.id, u.id),
      canSee ? dbAll(`SELECT p.*, u.name, u.username, u.is_admin,u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
        WHERE p.user_id=? ORDER BY p.id DESC LIMIT 50`, u.id).then(rows => mapPosts(rows, user?.id))
        : Promise.resolve([]),
      canSee ? dbGet(`SELECT c.name,c.species,c.catalog_key,c.rarity,uc.nickname,uc.level
        FROM user_companions uc JOIN companions c ON c.id=uc.companion_id
        WHERE uc.user_id=? AND uc.is_active=1`, u.id) : Promise.resolve(null),
      canSee ? dbAll(`SELECT * FROM shelves WHERE user_id=? AND is_public=1
        AND (mod_status='aprovado' OR user_id=? OR ?=1) ORDER BY id`,
        u.id, user?.id || 0, user?.is_admin ? 1 : 0) : Promise.resolve([]),
      canSee ? dbAll(`SELECT d.rating,d.review,d.created_at,b.id AS book_id,b.title,b.cover_url
        FROM diary d JOIN books b ON b.id=d.book_id
        WHERE d.user_id=? AND d.review<>'' AND d.review_status='aprovado' ORDER BY d.id DESC LIMIT 20`, u.id)
        : Promise.resolve([]),
      achievements(u.id),
    ]);
    let shelves = [];
    if (shelfRows.length) {
      const shelfIds = shelfRows.map(sh => sh.id);
      const shelfBooks = await dbAll(`SELECT sb.shelf_id, b.* FROM shelf_books sb
        JOIN books b ON b.id=sb.book_id
        WHERE sb.shelf_id IN (${shelfIds.map(() => '?').join(',')}) AND b.mod_status='aprovado'`,
        ...shelfIds);
      const mapped = await mapBooks(shelfBooks, user?.id);
      shelves = shelfRows.map(sh => ({ ...sh,
        books: mapped.filter((b, i) => shelfBooks[i].shelf_id === sh.id) }));
    }
    return send(res, 200, { profile: u, stats, posts, companion, shelves, reviews,
      achievements: ach });
  }

  /* clubes de leitura completos (v78): abas, chat só de texto,
     biblioteca coletiva, progresso, cronograma e votações.
     Todas as permissões são impostas em handleClubs. */
  if (route === 'clubs' || route.startsWith('clubs/')) {
    if (await handleClubs(req, res, url, route, method, body, user, needAuth)) return;
  }

  /* radar, busca geral, notificações, salvos, denúncias */
  /* Radar em calendário (v77): o mês inteiro numa consulta só.
     Servidor impõe a visibilidade: aprovado para todo mundo;
     pendente/recusado/cancelado só para quem enviou e para admin —
     nunca vaza para usuário comum nem visitante, nem pela API.
     my_items traz os envios da própria pessoa (qualquer estado). */
  if (route === 'radar' && method === 'GET') {
    const monthParam = String(url.searchParams.get('month') || '');
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam
      : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
          year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
    const kindParam = normRadarKind(url.searchParams.get('kind'));
    const uid = user?.id || 0, isAdmin = user?.is_admin ? 1 : 0;
    const cols = `r.id,r.title,r.author,r.release_date,r.kind,r.description,r.link,
      r.cover_url,r.publisher,r.promo_material,r.mod_status,r.created_by,r.created_at,
      u.name AS creator_name, u.username AS creator_username, ${AVATAR_COLS}`;
    const [monthRows, myRows] = await Promise.all([
      dbAll(`SELECT ${cols} FROM releases r LEFT JOIN users u ON u.id=r.created_by ${AVATAR_JOIN}
        WHERE substr(r.release_date,1,7)=?
          AND (r.mod_status='aprovado' OR r.created_by=? OR ?=1)
          ${kindParam ? 'AND r.kind=?' : ''} ORDER BY r.release_date, r.id`,
        ...(kindParam ? [month, uid, isAdmin, kindParam] : [month, uid, isAdmin])),
      user ? dbAll(`SELECT ${cols}, r.decision_note, r.decided_at
        FROM releases r LEFT JOIN users u ON u.id=r.created_by ${AVATAR_JOIN}
        WHERE r.created_by=? ORDER BY r.id DESC LIMIT 50`, uid)
        : Promise.resolve([]),
    ]);
    return send(res, 200, { month, categories: RADAR_KINDS,
      can_submit: !!user && (RADAR_ROLES.includes(user.role) || !!user.is_admin),
      releases: monthRows, my_items: myRows });
  }
  /* Envio ao Radar: NINGUÉM publica direto (nem admin). Nasce
     'pendente', os admins são avisados e o responsável recebe o
     retorno por notificação interna ao aprovar/recusar. */
  if (route === 'radar' && method === 'POST') {
    if (needAuth()) return;
    if (!RADAR_ROLES.includes(user.role) && !user.is_admin)
      return send(res, 403, { error: 'Apenas autores, editoras e influenciadores divulgam no Radar. Mude seu tipo de perfil nas configurações.' });
    const { fields, error } = validateRadarPayload(body);
    if (error) return send(res, 400, { error });
    /* envio duplicado (clique repetido/retry) não cria dois itens */
    const dup = await dbGet(`SELECT id,mod_status,created_at FROM releases
      WHERE created_by=? AND title=? AND kind=? AND release_date=?
      ORDER BY id DESC LIMIT 1`, user.id, fields.title, fields.kind, fields.release_date);
    if (dup && Date.now() - Date.parse(String(dup.created_at).replace(' ', 'T') + 'Z') < 120000)
      return send(res, 200, { ok: true, duplicate: true, id: dup.id, pending: true,
        note: 'Esse envio já foi registrado e aguarda aprovação do administrador.' });
    const info = await dbRun(`INSERT INTO releases(title,author,release_date,kind,description,link,
      cover_url,publisher,promo_material,created_by,mod_status) VALUES(?,?,?,?,?,?,?,?,?,?,'pendente')`,
      fields.title, fields.author, fields.release_date, fields.kind, fields.description,
      fields.link, fields.cover_url, fields.publisher, fields.promo_material, user.id);
    const id = Number(info.lastInsertRowid);
    await recordRadarHistory(id, user.id, 'enviado');
    await notifyAdmins(user, 'Divulgação no Radar', fields.title, `#/admin?mod=radar:${id}`);
    return send(res, 201, { ok: true, id, pending: true,
      note: 'Enviado para aprovação! Você será avisado quando entrar no calendário.' });
  }
  if (route === 'search' && method === 'GET') {
    const rawQ = esc(url.searchParams.get('q') || '').trim();
    const q = `%${rawQ}%`;
    /* contagem de livros por termo, com a mesma visibilidade da lista */
    const termCount = linkTable => `(SELECT COUNT(*) FROM ${linkTable} lk
      JOIN books bk ON bk.id=lk.book_id AND bk.mod_status='aprovado'${adultBookFilter(user, 'bk.')}
      WHERE lk.${linkTable === 'book_tropes' ? 'trope_id' : 'trigger_id'}=t.id)`;
    const [tropesFound, gatilhosFound, authorsFound] = rawQ ? await Promise.all([
      dbAll(`SELECT t.id,t.kind,t.slug,t.name,t.description, ${termCount('book_tropes')} AS book_count
        FROM catalog_terms t WHERE t.kind='trope' AND t.status='aprovada'
          AND (t.name LIKE ? OR t.description LIKE ?) ORDER BY book_count DESC, t.name LIMIT 12`, q, q),
      dbAll(`SELECT t.id,t.kind,t.slug,t.name,t.description, ${termCount('book_triggers')} AS book_count
        FROM catalog_terms t WHERE t.kind='gatilho' AND t.status='aprovada'
          AND (t.name LIKE ? OR t.description LIKE ?) ORDER BY book_count DESC, t.name LIMIT 12`, q, q),
      dbAll(`SELECT author AS name, COUNT(*) AS book_count FROM books
        WHERE author LIKE ? AND mod_status='aprovado'${adultBookFilter(user)}${hiddenTriggerFilter(user)}
        GROUP BY author ORDER BY book_count DESC, author LIMIT 12`, q),
    ]) : [[], [], []];
    return send(res, 200, {
      tropes: tropesFound, gatilhos: gatilhosFound, authors: authorsFound,
      books: await mapBooks((await dbAll(`SELECT * FROM books WHERE (title LIKE ? OR author LIKE ?)${adultBookFilter(user)}${hiddenTriggerFilter(user)}
        AND (mod_status='aprovado' OR created_by=? OR ?=1) LIMIT 20`, q, q, user?.id || 0, user?.is_admin ? 1 : 0)), user?.id),
      users: (await dbAll(`SELECT u.id,u.name,u.username,u.bio,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} WHERE u.name LIKE ? OR u.username LIKE ? LIMIT 20`, q, q)),
      clubs: (await dbAll(`SELECT id,name,description,privacy,is_official,owner_id,current_book_id
        FROM clubs WHERE (name LIKE ? OR description LIKE ?)
        AND (mod_status='aprovado' OR owner_id=? OR ?=1)
        AND (?=1 OR privacy='publico') LIMIT 20`,
        q, q, user?.id || 0, user?.is_admin ? 1 : 0, user ? 1 : 0)),
      posts: await mapPosts((await dbAll(`SELECT p.*, u.name, u.username, u.is_admin,u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
        WHERE p.text LIKE ? ORDER BY p.id DESC LIMIT 20`, q)), user?.id),
    });
  }
  if (route === 'notifications' && method === 'GET') {
    if (needAuth()) return;
    touchPresence(user.id); /* sinal de vida p/ "quem está online" (v82) */
    /* after_id: polling leve do aviso na tela — só o que chegou
       depois do último id visto, sem repetir aviso. Sem after_id:
       a central de notificações (50 mais recentes). */
    const afterId = +url.searchParams.get('after_id') || 0;
    const rows = afterId
      ? (await dbAll(`SELECT n.*, u.name actor_name, u.username actor_username, ${AVATAR_COLS}
          FROM notifications n LEFT JOIN users u ON u.id=n.actor_id ${AVATAR_JOIN}
          WHERE n.user_id=? AND n.id>? ORDER BY n.id LIMIT 20`, user.id, afterId))
      : (await dbAll(`SELECT n.*, u.name actor_name, u.username actor_username, ${AVATAR_COLS}
          FROM notifications n LEFT JOIN users u ON u.id=n.actor_id ${AVATAR_JOIN}
          WHERE n.user_id=? ORDER BY n.id DESC LIMIT 50`, user.id));
    const [unreadRow, chatRow, modPending] = await Promise.all([
      dbGet('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0', user.id),
      dbGet(`SELECT COUNT(*) c FROM messages ms
        JOIN conv_members m ON m.conv_id=ms.conv_id AND m.user_id=?
        WHERE ms.user_id<>? AND ms.id>COALESCE(m.last_read_id,0)`, user.id, user.id),
      user.is_admin ? pendingModerationCount() : Promise.resolve(0),
    ]);
    const unread = unreadRow.c, chatUnread = chatRow.c;
    return send(res, 200, { notifications: rows, unread, chat_unread: chatUnread, mod_pending: modPending });
  }
  if (route === 'notifications/read' && method === 'POST') {
    if (needAuth()) return;
    (await dbRun('UPDATE notifications SET is_read=1 WHERE user_id=?', user.id));
    return send(res, 200, { ok: true });
  }
  const notifReadMatch = route.match(/^notifications\/(\d+)\/read$/);
  if (notifReadMatch && method === 'POST') {
    if (needAuth()) return;
    (await dbRun('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?',
      +notifReadMatch[1], user.id));
    return send(res, 200, { ok: true });
  }

  /* Web Push: chave pública VAPID + assinatura por aparelho */
  if (route === 'push/key' && method === 'GET') {
    const { publicKey } = await vapidKeys();
    return send(res, 200, { public_key: publicKey });
  }
  if (route === 'push/subscribe' && method === 'POST') {
    if (needAuth()) return;
    const endpoint = String(body.endpoint || '');
    const p256dh = String(body.keys?.p256dh || '');
    const auth = String(body.keys?.auth || '');
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 2000
        || Buffer.from(p256dh, 'base64url').length !== 65
        || Buffer.from(auth, 'base64url').length < 16)
      return send(res, 400, { error: 'Assinatura de notificação inválida.' });
    await dbRun(`INSERT INTO push_subscriptions(user_id,endpoint,p256dh,auth) VALUES(?,?,?,?)
      ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,
        p256dh=excluded.p256dh, auth=excluded.auth`, user.id, endpoint, p256dh, auth);
    return send(res, 201, { ok: true });
  }
  if (route === 'push/unsubscribe' && method === 'POST') {
    if (needAuth()) return;
    await dbRun('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?',
      String(body.endpoint || ''), user.id);
    return send(res, 200, { ok: true });
  }
  if (route === 'push/test' && method === 'POST') {
    if (needAuth()) return;
    const { sent } = await sendPushToUser(user.id, {
      title: 'Biblibooks', body: 'Notificações ativadas neste aparelho.',
      url: '#/notificacoes', tag: 'bb-teste-' + Date.now() });
    return send(res, 200, { ok: true, sent });
  }
  if (route === 'saved' && method === 'POST') {
    if (needAuth()) return;
    const kind = esc(body.kind), ref = +body.ref_id;
    const has = (await dbGet('SELECT 1 FROM saved_items WHERE user_id=? AND kind=? AND ref_id=?', user.id, kind, ref));
    if (has) (await dbRun('DELETE FROM saved_items WHERE user_id=? AND kind=? AND ref_id=?', user.id, kind, ref));
    else (await dbRun('INSERT INTO saved_items VALUES(?,?,?)', user.id, kind, ref));
    return send(res, 200, { saved: !has });
  }
  if (route === 'reports' && method === 'POST') {
    if (needAuth()) return;
    (await dbRun('INSERT INTO reports(reporter_id,target_kind,target_id,reason) VALUES(?,?,?,?)', user.id, esc(body.target_kind), +body.target_id, esc(body.reason)));
    await notifyAdmins(user, 'Denúncia', `${esc(body.target_kind)}: ${esc(body.reason)}`, '#/admin', 'Nova denúncia');
    return send(res, 201, { ok: true });
  }

  /* universo: conquistas, estatísticas, retrospectiva */
  if (route === 'universo' && method === 'GET') {
    if (needAuth()) return;
    const diary = (await dbAll('SELECT * FROM diary WHERE user_id=?', user.id));
    const emotionCount = {};
    for (const d of diary) for (const e of JSON.parse(d.emotions || '[]')) emotionCount[e] = (emotionCount[e] || 0) + 1;
    const pages = diary.reduce((s, d) => s + (d.progress_pages || 0), 0);
    const finished = diary.filter(d => d.finished_at);
    return send(res, 200, {
      achievements: await achievements(user.id),
      stats: { pages_read: pages, books_finished: finished.length,
        avg_rating: diary.filter(d => d.rating > 0).length
          ? Math.round(diary.filter(d => d.rating > 0).reduce((s, d) => s + d.rating, 0) / diary.filter(d => d.rating > 0).length * 10) / 10 : 0 },
      emotions: Object.entries(emotionCount).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    });
  }

  /* escritório do autor/editora */
  if (route === 'workspace' && method === 'GET') {
    if (needAuth()) return;
    return send(res, 200, { items: (await dbAll('SELECT * FROM author_workspace WHERE user_id=? ORDER BY id DESC', user.id)) });
  }
  if (route === 'workspace' && method === 'POST') {
    if (needAuth()) return;
    const kind = ['ideia','projeto','tarefa','cronograma'].includes(body.kind) ? body.kind : 'ideia';
    const title = esc(body.title).trim(); if (!title) return send(res, 400, { error: 'Informe um título.' });
    (await dbRun('INSERT INTO author_workspace(user_id,kind,title,body) VALUES(?,?,?,?)', user.id, kind, title, esc(body.body)));
    return send(res, 201, { ok: true });
  }
  const wsMatch = route.match(/^workspace\/(\d+)$/);
  if (wsMatch && method === 'PUT') {
    if (needAuth()) return;
    (await dbRun('UPDATE author_workspace SET done=? WHERE id=? AND user_id=?', body.done ? 1 : 0, +wsMatch[1], user.id));
    return send(res, 200, { ok: true });
  }
  if (wsMatch && method === 'DELETE') {
    if (needAuth()) return;
    (await dbRun('DELETE FROM author_workspace WHERE id=? AND user_id=?', +wsMatch[1], user.id));
    return send(res, 200, { ok: true });
  }

  /* backup/exportação da biblioteca */
  if (route === 'backup' && method === 'GET') {
    if (needAuth()) return;
    return send(res, 200, {
      exported_at: new Date().toISOString(), user: publicUser(user),
      library: (await dbAll(`SELECT b.title,b.author,b.isbn,l.status,l.favorite FROM library l
        JOIN books b ON b.id=l.book_id WHERE l.user_id=?`, user.id)),
      diary: (await dbAll(`SELECT b.title,d.* FROM diary d JOIN books b ON b.id=d.book_id WHERE d.user_id=?`, user.id)),
      shelves: (await dbAll('SELECT * FROM shelves WHERE user_id=?', user.id)),
    });
  }

  /* fila de aprovação (v65) + itens pendentes do próprio usuário */
  if (route === 'admin/moderation' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const items = await pendingModerationItems();
    return send(res, 200, { items, pending: items.length });
  }
  if (route === 'admin/moderation' && method === 'POST') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const decision = body.decision === 'aprovado' ? 'aprovado' : 'recusado';
    const r = await decideModeration(esc(body.kind), +body.id, decision, user);
    if (r.error) return send(res, 400, { error: r.error });
    return send(res, 200, { ok: true, already: !!r.already, pending: (await pendingModerationCount()) });
  }
  /* aprovar tudo (v69): todos os pendentes de todos os tipos, mesma
     regra da aprovação individual; falha num item não derruba os
     outros, autores avisados agrupados por pessoa. */
  if (route === 'admin/moderation/approve-all' && method === 'POST') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const items = await pendingModerationItems();
    let approved = 0; const failed = []; const byAuthor = new Map();
    for (const i of items) {
      try {
        const r = await decideModeration(i.kind, i.id, 'aprovado', user, { quietAuthor: true });
        if (r.error) { failed.push({ kind: i.kind, label: i.label, error: r.error }); continue; }
        approved++;
        if (r.author_id && r.author_id !== user.id)
          byAuthor.set(r.author_id, (byAuthor.get(r.author_id) || 0) + 1);
      } catch (e) { failed.push({ kind: i.kind, label: i.label, error: 'erro ao aprovar este item' }); }
    }
    for (const [authorId, n] of byAuthor)
      await notify(authorId, n === 1
        ? 'Seu conteúdo foi aprovado e já está no ar.'
        : `${n} conteúdos seus foram aprovados e já estão no ar.`,
        '#/inicio', 'moderacao', { actor_id: user.id,
          push_title: 'Conteúdo aprovado',
          push_body: n === 1 ? 'Seu conteúdo foi aprovado.' : `${n} conteúdos seus foram aprovados.` });
    await logActivity(user.id, `aprovou em massa ${approved} requisições da fila de moderação`);
    return send(res, 200, { ok: true, approved, failed: failed.length,
      failures: failed.slice(0, 10), pending: (await pendingModerationCount()) });
  }
  if (route === 'me/pending' && method === 'GET') {
    if (needAuth()) return;
    return send(res, 200, { items: await pendingModerationItems(user.id) });
  }

  /* Área administrativa do Radar (v77): pendentes/aprovadas/
     recusadas/canceladas, editar, cancelar item aprovado, excluir
     e histórico de decisões. Aprovar/recusar aqui usa a mesma
     decideModeration da fila geral (e do "Aprovar tudo"), então o
     histórico é registrado em qualquer caminho. */
  if (route === 'admin/radar' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const statusParam = String(url.searchParams.get('status') || 'pendente');
    const status = ['pendente', 'aprovado', 'recusado', 'cancelado'].includes(statusParam)
      ? statusParam : null; /* null = todos */
    const [countsRow, items] = await Promise.all([
      dbGet(`SELECT
        SUM(CASE WHEN mod_status='pendente' THEN 1 ELSE 0 END) AS pendente,
        SUM(CASE WHEN mod_status='aprovado' THEN 1 ELSE 0 END) AS aprovado,
        SUM(CASE WHEN mod_status='recusado' THEN 1 ELSE 0 END) AS recusado,
        SUM(CASE WHEN mod_status='cancelado' THEN 1 ELSE 0 END) AS cancelado
        FROM releases`),
      dbAll(`SELECT r.*, u.name AS creator_name, u.username AS creator_username,
          d.name AS decided_by_name, ${AVATAR_COLS}
        FROM releases r LEFT JOIN users u ON u.id=r.created_by
        LEFT JOIN users d ON d.id=r.decided_by ${AVATAR_JOIN}
        ${status ? 'WHERE r.mod_status=?' : ''}
        ORDER BY r.release_date DESC, r.id DESC LIMIT 200`,
        ...(status ? [status] : [])),
    ]);
    const counts = { pendente: countsRow.pendente || 0, aprovado: countsRow.aprovado || 0,
      recusado: countsRow.recusado || 0, cancelado: countsRow.cancelado || 0 };
    return send(res, 200, { counts, status: status || 'todos', categories: RADAR_KINDS, items });
  }
  if (route === 'admin/radar/history' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const history = await dbAll(`SELECT h.id,h.release_id,h.action,h.note,h.created_at,
        u.name AS actor_name, u.username AS actor_username,
        r.title AS release_title, r.kind AS release_kind, r.release_date
      FROM radar_history h LEFT JOIN users u ON u.id=h.actor_id
      LEFT JOIN releases r ON r.id=h.release_id
      ORDER BY h.id DESC LIMIT 100`);
    return send(res, 200, { history });
  }
  const adminRadarMatch = route.match(/^admin\/radar\/(\d+)(?:\/(decide|cancel))?$/);
  if (adminRadarMatch) {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const radarId = +adminRadarMatch[1], action = adminRadarMatch[2] || '';
    const item = await dbGet('SELECT * FROM releases WHERE id=?', radarId);
    if (!item) return send(res, 404, { error: 'Item do Radar não encontrado.' });
    if (action === 'decide' && method === 'POST') {
      const decision = body.decision === 'aprovado' ? 'aprovado' : 'recusado';
      const r = await decideModeration('radar', radarId, decision, user,
        { note: esc(body.note).trim().slice(0, 500) });
      if (r.error) return send(res, 400, { error: r.error });
      return send(res, 200, { ok: true, already: !!r.already,
        pending: (await pendingModerationCount()) });
    }
    if (action === 'cancel' && method === 'POST') {
      if (item.mod_status !== 'aprovado')
        return send(res, 400, { error: 'Só item aprovado (no ar) pode ser cancelado. Pendente se recusa na fila.' });
      const note = esc(body.note).trim().slice(0, 500);
      await dbRun(`UPDATE releases SET mod_status='cancelado', decided_by=?,
        decided_at=datetime('now'), decision_note=? WHERE id=?`, user.id, note, radarId);
      await recordRadarHistory(radarId, user.id, 'cancelado', note);
      if (item.created_by && item.created_by !== user.id)
        await notify(item.created_by,
          `Sua divulgação no Radar foi retirada do calendário: “${item.title}” (${item.kind}, ${item.release_date}).${note ? ' Motivo: ' + note : ''}`,
          '#/radar', 'moderacao', { actor_id: user.id,
            push_title: 'Divulgação retirada do Radar', push_body: item.title });
      return send(res, 200, { ok: true, status: 'cancelado' });
    }
    if (!action && method === 'PUT') {
      const { fields, error } = validateRadarPayload(body);
      if (error) return send(res, 400, { error });
      await dbRun(`UPDATE releases SET title=?,author=?,release_date=?,kind=?,description=?,
        link=?,cover_url=?,publisher=?,promo_material=? WHERE id=?`,
        fields.title, fields.author, fields.release_date, fields.kind, fields.description,
        fields.link, fields.cover_url, fields.publisher, fields.promo_material, radarId);
      await recordRadarHistory(radarId, user.id, 'editado');
      if (item.created_by && item.created_by !== user.id)
        await notify(item.created_by,
          `A equipe ajustou sua divulgação no Radar: “${fields.title}” (${fields.kind}, ${fields.release_date}).`,
          '#/radar', 'moderacao', { actor_id: user.id,
            push_title: 'Divulgação ajustada', push_body: fields.title });
      return send(res, 200, { ok: true });
    }
    if (!action && method === 'DELETE') {
      await recordRadarHistory(radarId, user.id, 'excluído', item.title);
      await dbRun('DELETE FROM releases WHERE id=?', radarId);
      if (item.created_by && item.created_by !== user.id)
        await notify(item.created_by,
          `Sua divulgação no Radar foi removida pela equipe: “${item.title}”.`,
          '#/radar', 'moderacao', { actor_id: user.id,
            push_title: 'Divulgação removida', push_body: item.title });
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'Método não suportado.' });
  }

  /* quem está online (v82): só admin, só contas logadas com sinal
     nos últimos 3 minutos; nome/@/foto/tempo, nada de IP/página. */
  if (route === 'admin/online' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    await touchPresence(user.id);
    const now = Math.floor(Date.now() / 1000);
    const rows = await dbAll(`SELECT u.id,u.name,u.username,u.is_admin,u.is_chief_admin,
      u.last_seen_at, ${BADGE_COLS}, ${AVATAR_COLS}
      FROM users u ${AVATAR_JOIN}
      WHERE COALESCE(u.last_seen_at,0) >= ?
      ORDER BY u.last_seen_at DESC, u.id LIMIT 200`, now - PRESENCE_WINDOW_S);
    return send(res, 200, { online: rows.map(r => ({ ...r,
      seconds_ago: Math.max(0, now - (r.last_seen_at || now)) })),
      count: rows.length, window_seconds: PRESENCE_WINDOW_S });
  }

  /* painel administrativo */
  if (route === 'admin' && method === 'GET') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    const c = async t => (await dbGet(`SELECT COUNT(*) c FROM ${t}`)).c;
    return send(res, 200, {
      counts: { users: await c('users'), books: await c('books'), posts: await c('posts'), clubs: await c('clubs'), reports_open:
        (await dbGet("SELECT COUNT(*) c FROM reports WHERE status='aberta'")).c,
        moderation_pending: (await pendingModerationCount()) },
      reports: (await dbAll(`SELECT r.*, u.username AS reporter FROM reports r JOIN users u ON u.id=r.reporter_id
        ORDER BY r.id DESC LIMIT 50`)),
      users: (await dbAll(`SELECT u.id,u.name,u.username,u.email,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified,u.created_at, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} ORDER BY u.id DESC LIMIT 100`)),
      email: mailStatus(),
    });
  }
  const reportMatch = route.match(/^admin\/reports\/(\d+)$/);
  if (reportMatch && method === 'PUT') {
    if (needAuth()) return;
    if (!user.is_admin) return send(res, 403, { error: 'Apenas administradores.' });
    (await dbRun('UPDATE reports SET status=? WHERE id=?', esc(body.status) || 'resolvida', +reportMatch[1]));
    return send(res, 200, { ok: true });
  }

  /* início: destaque, continuar lendo, recomendações, atividades */
  if (route === 'home' && method === 'GET') {
    /* v66: tudo em paralelo (antes era uma consulta atrás da outra) */
    const [featuredRow, trendingRows, continuingRows, activityRows, unreadRow] = await Promise.all([
      dbGet(`SELECT * FROM books WHERE mod_status='aprovado'${adultBookFilter(user)}${hiddenTriggerFilter(user)} ORDER BY RANDOM() LIMIT 1`),
      dbAll(`SELECT b.*, COUNT(l.book_id) AS n FROM books b LEFT JOIN library l ON l.book_id=b.id
        WHERE b.mod_status='aprovado'${adultBookFilter(user, 'b.')}${hiddenTriggerFilter(user, 'b.')} GROUP BY b.id ORDER BY n DESC, b.id LIMIT 10`),
      user ? dbAll(`SELECT b.*, l.status,
          rp.chapter_idx AS pos_chapter, rp.page_idx AS pos_page, rp.updated_at AS pos_updated_at,
          (SELECT COALESCE(SUM(page_count),0) FROM book_chapters bc WHERE bc.book_id=b.id) AS text_total_pages,
          (SELECT COALESCE(SUM(page_count),0) FROM book_chapters bc WHERE bc.book_id=b.id AND bc.idx<rp.chapter_idx) AS text_pages_before,
          (SELECT title FROM book_chapters bc WHERE bc.book_id=b.id AND bc.idx=rp.chapter_idx) AS pos_chapter_title
        FROM books b
        LEFT JOIN library l ON l.book_id=b.id AND l.user_id=?
        LEFT JOIN reading_positions rp ON rp.book_id=b.id AND rp.user_id=?
        WHERE l.status='lendo' OR rp.book_id IS NOT NULL
        ORDER BY COALESCE(rp.updated_at,'') DESC, b.id LIMIT 10`, user.id, user.id)
        : Promise.resolve([]),
      dbAll(`SELECT p.*, u.name, u.username, u.is_admin,u.is_chief_admin, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
        ORDER BY p.id DESC LIMIT 10`),
      user ? dbGet('SELECT COUNT(*) c FROM notifications WHERE user_id=? AND is_read=0', user.id)
        : Promise.resolve({ c: 0 }),
    ]);
    const [featured, trending, continuing, activity] = await Promise.all([
      bookWithStats(featuredRow, user?.id),
      mapBooks(trendingRows, user?.id),
      mapBooks(continuingRows, user?.id),
      mapPosts(activityRows, user?.id),
    ]);
    return send(res, 200, { featured, trending, continuing, activity, unread: unreadRow.c });
  }


  /* ===== módulos completos ===== */
  const R=async(re,fn)=>{const m=route.match(re);if(m){await fn(m);return true;}return false;};
  // bloqueios e privacidade
  if(route==='blocks'&&method==='GET'){if(needAuth())return;return send(res,200,{blocked:(await dbAll(`SELECT u.id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM blocks b JOIN users u ON u.id=b.blocked_id ${AVATAR_JOIN} WHERE b.blocker_id=?`, user.id))});}
  if(await R(/^users\/(\d+)\/block$/,async m=>{if(needAuth())return;const t=+m[1];const has=(await dbGet('SELECT 1 FROM blocks WHERE blocker_id=? AND blocked_id=?', user.id,t));
    if(has)(await dbRun('DELETE FROM blocks WHERE blocker_id=? AND blocked_id=?', user.id,t));
    else{(await dbRun('INSERT INTO blocks VALUES(?,?)', user.id,t));(await dbRun('DELETE FROM follows WHERE (follower_id=? AND followed_id=?) OR (follower_id=? AND followed_id=?)', user.id,t,t,user.id));}
    send(res,200,{blocked:!has});}))return;
  if(route==='me/prefs'&&method==='PUT'){if(needAuth())return;let prefs={};try{prefs=JSON.parse(user.prefs||'{}')}catch{}
    Object.assign(prefs,body);(await dbRun('UPDATE users SET prefs=? WHERE id=?', JSON.stringify(prefs),user.id));
    return send(res,200,{prefs});}
  if(route==='me/activity'&&method==='GET'){if(needAuth())return;return send(res,200,{activity:(await dbAll('SELECT * FROM activity_log WHERE user_id=? ORDER BY id DESC LIMIT 100', user.id))});}
  if(route==='me/verify'&&method==='POST'){if(needAuth())return;
    (await dbRun('INSERT INTO verification_requests(user_id,kind,details) VALUES(?,?,?)', user.id,esc(body.kind)||'identidade',esc(body.details)));
    await notifyAdmins(user,'Solicitação de verificação',esc(body.kind)||'identidade','#/admin','Verificação pendente');
    return send(res,201,{ok:true,note:'Solicitação registrada. A verificação de identidade é feita pela equipe (estrutura interna; sem integração externa automática).'});}

  // chats privados e em grupo
  if(route==='conversations'&&method==='GET'){if(needAuth())return;
    const rows=(await dbAll(`SELECT c.*, (SELECT text FROM messages WHERE conv_id=c.id ORDER BY id DESC LIMIT 1) last_text,
      (SELECT user_id FROM messages WHERE conv_id=c.id ORDER BY id DESC LIMIT 1) last_sender_id,
      (SELECT created_at FROM messages WHERE conv_id=c.id ORDER BY id DESC LIMIT 1) last_at,
      (SELECT COUNT(*) FROM messages ms WHERE ms.conv_id=c.id AND ms.user_id<>?
        AND ms.id>COALESCE(m.last_read_id,0)) unread_count
      FROM conversations c
      JOIN conv_members m ON m.conv_id=c.id WHERE m.user_id=?
      ORDER BY COALESCE((SELECT MAX(id) FROM messages WHERE conv_id=c.id),0) DESC, c.id DESC`, user.id, user.id));
    const memberRows=rows.length?await dbAll(`SELECT m.conv_id,u.id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM conv_members m JOIN users u ON u.id=m.user_id ${AVATAR_JOIN} WHERE m.conv_id IN (${rows.map(()=>'?').join(',')})`,...rows.map(c=>c.id)):[];
    return send(res,200,{conversations:rows.map(c=>({...c,members:memberRows.filter(m=>m.conv_id===c.id)}))});}
  if(route==='conversations/unread'&&method==='GET'){if(needAuth())return;
    const row=(await dbGet(`SELECT COUNT(*) c FROM messages ms
      JOIN conv_members m ON m.conv_id=ms.conv_id AND m.user_id=?
      WHERE ms.user_id<>? AND ms.id>COALESCE(m.last_read_id,0)`, user.id, user.id));
    return send(res,200,{unread:row.c});}
  if(route==='conversations'&&method==='POST'){if(needAuth())return;
    const ids=[...new Set((body.member_ids||[]).map(Number).filter(i=>i&&i!==user.id))];
    if(!ids.length)return send(res,400,{error:'Escolha ao menos uma pessoa.'});
    for(const i of ids)if(await blockedPair(user.id,i))return send(res,403,{error:'Há um bloqueio entre você e um dos participantes.'});
    for(const i of ids){const t=(await dbGet('SELECT name,prefs FROM users WHERE id=?', i));if(!t)continue;
      const tp=userPrefs(t);const rule=tp.messages_from||(tp.allow_messages===false?'ninguem':'todos');
      if(rule==='ninguem')return send(res,403,{error:`${t.name} não aceita mensagens novas.`});
      if(rule==='seguidores'&&!(await dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', i,user.id)))
        return send(res,403,{error:`${t.name} só aceita mensagens de quem segue.`});}
    if(ageOf(user)<18)return send(res,403,{error:'Mensagens privadas são apenas para maiores de 18 anos (proteção de menores).'});
    if(ids.length===1){const ex=(await dbGet(`SELECT c.id FROM conversations c JOIN conv_members a ON a.conv_id=c.id AND a.user_id=?
      JOIN conv_members b ON b.conv_id=c.id AND b.user_id=? WHERE c.kind='privada'`, user.id,ids[0]));
      if(ex)return send(res,200,{id:ex.id,existing:true});}
    /* Nova conversa (privada ou grupo) só com quem a pessoa segue.
       Conversa que já existe continua, mesmo se deixar de seguir. */
    for(const i of ids){
      if(!(await dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', user.id,i))){
        const t=await dbGet('SELECT name,username FROM users WHERE id=?', i);
        return send(res,403,{error:`Você só pode iniciar conversa com quem você segue. Siga ${t?'@'+t.username:'essa pessoa'} para conversar.`,code:'follow_to_chat',user_id:i});
      }
    }
    const info=(await dbRun('INSERT INTO conversations(kind,name,created_by) VALUES(?,?,?)', ids.length>1?'grupo':'privada',esc(body.name),user.id));
    const cid=Number(info.lastInsertRowid);
    for(const i of [user.id,...ids])(await dbRun('INSERT OR IGNORE INTO conv_members(conv_id,user_id) VALUES(?,?)', cid,i));
    await logActivity(user.id,'iniciou uma conversa');return send(res,201,{id:cid});}
  if(await R(/^conversations\/(\d+)\/read$/,async m=>{if(needAuth())return;const cid=+m[1];
    if(!(await dbGet('SELECT 1 FROM conv_members WHERE conv_id=? AND user_id=?', cid,user.id)))return send(res,403,{error:'Você não participa desta conversa.'});
    const upTo=+body.up_to_id||0;
    const last=upTo||(await dbGet('SELECT COALESCE(MAX(id),0) id FROM messages WHERE conv_id=?',cid)).id;
    await dbRun(`UPDATE conv_members SET last_read_id=? WHERE conv_id=? AND user_id=?
      AND COALESCE(last_read_id,0)<?`, last,cid,user.id,last);
    /* abrir a conversa também limpa os avisos dela na central */
    await dbRun('UPDATE notifications SET is_read=1 WHERE user_id=? AND conv_id=?', user.id,cid);
    return send(res,200,{ok:true,last_read_id:last});}))return;
  if(await R(/^conversations\/(\d+)\/messages$/,async m=>{if(needAuth())return;const cid=+m[1];
    if(!(await dbGet('SELECT 1 FROM conv_members WHERE conv_id=? AND user_id=?', cid,user.id)))return send(res,403,{error:'Você não participa desta conversa.'});
    const reactionsFor=async ids=>{
      if(!ids.length)return new Map();
      const rows=await dbAll(`SELECT r.message_id,r.emoji,r.user_id,u.name FROM message_reactions r
        JOIN users u ON u.id=r.user_id WHERE r.message_id IN (${ids.map(()=>'?').join(',')}) ORDER BY r.created_at`, ...ids);
      const map=new Map();
      for(const r of rows){
        if(!map.has(r.message_id))map.set(r.message_id,{list:[],mine:''});
        const entry=map.get(r.message_id);
        let g=entry.list.find(x=>x.emoji===r.emoji);
        if(!g){g={emoji:r.emoji,count:0,users:[]};entry.list.push(g);}
        g.count++;g.users.push({id:r.user_id,name:r.name});
        if(r.user_id===user.id)entry.mine=r.emoji;
      }
      return map;
    };
    const withReactions=async msgs=>{
      const map=await reactionsFor(msgs.map(m=>m.id));
      return msgs.map(m=>({...m,reactions:map.get(m.id)?.list||[],my_reaction:map.get(m.id)?.mine||''}));
    };
    const msgView=async id=>{const m=(await dbGet(`SELECT ms.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM messages ms JOIN users u ON u.id=ms.user_id ${AVATAR_JOIN} WHERE ms.id=?`, id));
      return m?(await withReactions([m]))[0]:m;};
    if(method==='GET'){const afterId=+url.searchParams.get('after_id')||0;
      const messages=afterId
        ? (await dbAll(`SELECT ms.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM messages ms JOIN users u ON u.id=ms.user_id ${AVATAR_JOIN} WHERE ms.conv_id=? AND ms.id>? ORDER BY ms.id LIMIT 300`, cid,afterId))
        : (await dbAll(`SELECT ms.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM messages ms JOIN users u ON u.id=ms.user_id ${AVATAR_JOIN} WHERE ms.conv_id=? AND ms.id IN (SELECT id FROM messages WHERE conv_id=? ORDER BY id DESC LIMIT 300) ORDER BY ms.id`, cid,cid));
      return send(res,200,{messages:await withReactions(messages)});}
    if(method==='POST'){const text=esc(body.text).trim();if(!text)return send(res,400,{error:'Escreva uma mensagem.'});
      if(ageOf(user)<18)return send(res,403,{error:'Mensagens privadas são apenas para maiores de 18 anos (proteção de menores).'});
      for(const mem of (await dbAll('SELECT user_id FROM conv_members WHERE conv_id=? AND user_id<>?', cid,user.id)))
        if(await blockedPair(user.id,mem.user_id))return send(res,403,{error:'Há um bloqueio entre você e um dos participantes.'});
      /* Idempotência: o aparelho gera um client_msg_id por envio.
         Clique duplo, Enter repetido ou retry com o mesmo id
         devolve a mensagem existente — nunca cria cópia. */
      const clientMsgId=/^[A-Za-z0-9-]{8,80}$/.test(String(body.client_msg_id||''))?String(body.client_msg_id):'';
      if(clientMsgId){const ex=(await dbGet('SELECT id FROM messages WHERE conv_id=? AND user_id=? AND client_msg_id=?',cid,user.id,clientMsgId));
        if(ex)return send(res,200,{ok:true,duplicate:true,message:await msgView(ex.id)});}
      let info;
      try{info=(await dbRun('INSERT INTO messages(conv_id,user_id,text,client_msg_id) VALUES(?,?,?,?)', cid,user.id,text,clientMsgId));}
      catch(e){/* corrida entre dois envios simultâneos: o índice único segura */
        if(clientMsgId){const ex=(await dbGet('SELECT id FROM messages WHERE conv_id=? AND user_id=? AND client_msg_id=?',cid,user.id,clientMsgId));
          if(ex)return send(res,200,{ok:true,duplicate:true,message:await msgView(ex.id)});}
        throw e;}
      const mid=Number(info.lastInsertRowid);
      await dbRun(`UPDATE conv_members SET last_read_id=? WHERE conv_id=? AND user_id=?
        AND COALESCE(last_read_id,0)<?`, mid,cid,user.id,mid);
      const preview=text.length>90?text.slice(0,90)+'…':text;
      for(const mem of (await dbAll('SELECT user_id FROM conv_members WHERE conv_id=? AND user_id<>?', cid,user.id)))
        await notify(mem.user_id,`${user.name} te mandou mensagem: “${preview}”`,'#/mensagens/'+cid,'mensagens',
          {actor_id:user.id,conv_id:cid,push_title:user.name,push_body:preview});
      return send(res,201,{ok:true,message:await msgView(mid)});}
    send(res,405,{error:'Método não permitido.'});}))return;

  if(await R(/^conversations\/(\d+)\/messages\/(\d+)\/react$/,async m=>{if(needAuth())return;
    const cid=+m[1],mid=+m[2];
    if(!(await dbGet('SELECT 1 FROM conv_members WHERE conv_id=? AND user_id=?', cid,user.id)))
      return send(res,403,{error:'Você não participa desta conversa.'});
    const msg=await dbGet('SELECT * FROM messages WHERE id=? AND conv_id=?', mid,cid);
    if(!msg)return send(res,404,{error:'Mensagem não encontrada.'});
    const ALLOWED=['❤️','😂','😮','😢','😡','👍','👏','🔥','📚','🦊'];
    const emoji=String(body.emoji||'');
    if(!ALLOWED.includes(emoji))return send(res,400,{error:'Reação inválida.'});
    const existing=await dbGet('SELECT emoji FROM message_reactions WHERE message_id=? AND user_id=?', mid,user.id);
    let action;
    if(existing&&existing.emoji===emoji){
      await dbRun('DELETE FROM message_reactions WHERE message_id=? AND user_id=?', mid,user.id);action='removed';
    }else{
      await dbRun(`INSERT INTO message_reactions(message_id,user_id,emoji) VALUES(?,?,?)
        ON CONFLICT(message_id,user_id) DO UPDATE SET emoji=excluded.emoji,created_at=datetime('now')`,
        mid,user.id,emoji);action=existing?'changed':'added';
      /* aviso discreto ao autor, sem spam: se já há aviso de reação
         não lido desta conversa, não empilha outro */
      if(msg.user_id!==user.id){
        const unreadReact=await dbGet(`SELECT 1 FROM notifications WHERE user_id=? AND kind='reacoes'
          AND conv_id=? AND is_read=0`, msg.user_id,cid);
        if(!unreadReact)await notify(msg.user_id,`${user.name} reagiu ${emoji} à sua mensagem.`,
          '#/mensagens/'+cid,'reacoes',{actor_id:user.id,conv_id:cid,
            push_title:user.name,push_body:`Reagiu ${emoji} à sua mensagem`});
      }
    }
    const rows=await dbAll(`SELECT r.emoji,r.user_id,u.name FROM message_reactions r
      JOIN users u ON u.id=r.user_id WHERE r.message_id=? ORDER BY r.created_at`, mid);
    const list=[];let mine='';
    for(const r of rows){let g=list.find(x=>x.emoji===r.emoji);
      if(!g){g={emoji:r.emoji,count:0,users:[]};list.push(g);}
      g.count++;g.users.push({id:r.user_id,name:r.name});
      if(r.user_id===user.id)mine=r.emoji;}
    send(res,200,{ok:true,action,reactions:list,my_reaction:mine});}))return;

  // salas de leitura
  if(route==='rooms'&&method==='GET'){const rows=(await dbAll(`SELECT r.*,u.name owner_name,u.username owner_username, ${AVATAR_COLS},b.title book_title,
    (SELECT COUNT(*) FROM room_members m WHERE m.room_id=r.id) members FROM rooms r JOIN users u ON u.id=r.owner_id ${AVATAR_JOIN}
    LEFT JOIN books b ON b.id=r.book_id
    WHERE r.mod_status='aprovado' OR r.owner_id=? OR ?=1 ORDER BY r.id DESC`, user?.id||0,user?.is_admin?1:0));
    const joinedRooms=new Set(user&&rows.length
      ?(await dbAll(`SELECT room_id FROM room_members WHERE user_id=? AND room_id IN (${rows.map(()=>'?').join(',')})`,
          user.id,...rows.map(r=>r.id))).map(r=>r.room_id):[]);
    return send(res,200,{rooms:rows.map(r=>({...r,joined:joinedRooms.has(r.id)}))});}
  if(route==='rooms'&&method==='POST'){if(needAuth())return;const name=esc(body.name).trim();if(!name)return send(res,400,{error:'Dê um nome à sala.'});
    const info=(await dbRun('INSERT INTO rooms(name,description,book_id,owner_id,goal,mod_status) VALUES(?,?,?,?,?,?)', name,esc(body.description),+body.book_id||null,user.id,esc(body.goal),modStatusFor(user,'room')));
    (await dbRun('INSERT INTO room_members VALUES(?,?)', Number(info.lastInsertRowid),user.id));
    const pending=await submitForApproval(user,'room',Number(info.lastInsertRowid),name);
    return send(res,201,{id:Number(info.lastInsertRowid),pending,note:pending?PENDING_NOTE:''});}
  if(await R(/^rooms\/(\d+)\/join$/,async m=>{if(needAuth())return;const id=+m[1];
    const room=await dbGet('SELECT * FROM rooms WHERE id=?', id);
    if(!room||(room.mod_status!=='aprovado'&&room.owner_id!==user.id&&!user.is_admin))
      return send(res,404,{error:'Sala não encontrada.'});
    const has=(await dbGet('SELECT 1 FROM room_members WHERE room_id=? AND user_id=?', id,user.id));
    if(has)(await dbRun('DELETE FROM room_members WHERE room_id=? AND user_id=?', id,user.id));
    else (await dbRun('INSERT INTO room_members VALUES(?,?)', id,user.id));
    send(res,200,{joined:!has});}))return;
  if(await R(/^rooms\/(\d+)\/posts$/,async m=>{const id=+m[1];
    if(method==='GET'){const room=await dbGet('SELECT * FROM rooms WHERE id=?', id);
      if(!room||(room.mod_status!=='aprovado'&&room.owner_id!==user?.id&&!user?.is_admin))
        return send(res,404,{error:'Sala não encontrada.'});
      return send(res,200,{posts:(await dbAll(`SELECT p.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM room_posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
        WHERE p.room_id=? AND (p.mod_status='aprovado' OR p.user_id=? OR ?=1) ORDER BY p.id DESC LIMIT 100`,
        id,user?.id||0,user?.is_admin?1:0))});}
    if(needAuth())return;
    if(!(await dbGet('SELECT 1 FROM room_members WHERE room_id=? AND user_id=?', id,user.id)))return send(res,403,{error:'Entre na sala para participar.'});
    const text=esc(body.text).trim();if(!text)return send(res,400,{error:'Escreva uma mensagem.'});
    const info=(await dbRun('INSERT INTO room_posts(room_id,user_id,text,page,mod_status) VALUES(?,?,?,?,?)', id,user.id,text,+body.page||0,modStatusFor(user,'room_post')));
    const pending=await submitForApproval(user,'room_post',Number(info.lastInsertRowid),text);
    send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}))return;

  // match literário
  if(route==='match'&&method==='GET'){if(needAuth())return;
    const mine=(await dbAll('SELECT book_id,status FROM library WHERE user_id=?', user.id));
    const myBooks=new Set(mine.map(x=>x.book_id));
    const others=(await dbAll(`SELECT u.id,u.name,u.username,u.bio,u.role,u.is_admin,u.is_chief_admin,u.is_founder,u.is_verified, ${AVATAR_COLS} FROM users u ${AVATAR_JOIN} WHERE u.id<>?`, user.id));
    const scored=(await Promise.all(others.map(async u=>{const theirs=(await dbAll('SELECT book_id FROM library WHERE user_id=?', u.id)).map(x=>x.book_id);
      const common=theirs.filter(b=>myBooks.has(b));
      const genres=(await dbAll(`SELECT b.genre,COUNT(*) c FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? GROUP BY b.genre`, u.id));
      const myGenres=new Set((await dbAll(`SELECT DISTINCT b.genre FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=?`, user.id)).map(x=>x.genre));
      const commonGenres=genres.filter(g=>myGenres.has(g.genre)).map(g=>g.genre);
      const score=common.length*10+commonGenres.length*3;
      return {...u,score,common_books:common.length,common_genres:commonGenres,
        common_titles:(await Promise.all(common.slice(0,5).map(async id=>(await dbGet('SELECT title FROM books WHERE id=?', id))?.title))).filter(Boolean),
        blocked:await blockedPair(user.id,u.id),
        following:!!(await dbGet('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?', user.id,u.id))};})))
      .filter(u=>!u.blocked).sort((a,b)=>b.score-a.score);
    return send(res,200,{matches:scored.slice(0,30)});}

  // premiações, enquetes e batalhas
  if(route==='polls'&&method==='GET'){const rows=(await dbAll(`SELECT p.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM polls p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN}
    WHERE p.mod_status='aprovado' OR p.user_id=? OR ?=1 ORDER BY p.id DESC LIMIT 50`, user?.id||0,user?.is_admin?1:0));
    return send(res,200,{polls:await Promise.all(rows.map(async p=>({...p,options:(await dbAll(`SELECT o.*,(SELECT COUNT(*) FROM poll_votes v WHERE v.option_id=o.id) votes,
      b.cover_url,b.title book_title FROM poll_options o LEFT JOIN books b ON b.id=o.book_id WHERE o.poll_id=?`, p.id)),
      my_vote:user?(await dbGet('SELECT option_id FROM poll_votes WHERE poll_id=? AND user_id=?', p.id,user.id))?.option_id||null:null})))});}
  if(route==='polls'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();
    const options=(body.options||[]).map(o=>({label:esc(o.label||o).trim(),book_id:+o.book_id||null})).filter(o=>o.label);
    if(!title||options.length<2)return send(res,400,{error:'Informe o título e ao menos 2 opções.'});
    const kind=['enquete','premiacao','batalha'].includes(body.kind)?body.kind:'enquete';
    const info=(await dbRun('INSERT INTO polls(user_id,title,kind,ends_at,mod_status) VALUES(?,?,?,?,?)', user.id,title,kind,esc(body.ends_at),modStatusFor(user,'poll')));
    const pid=Number(info.lastInsertRowid);
    for(const o of options)(await dbRun('INSERT INTO poll_options(poll_id,label,book_id) VALUES(?,?,?)', pid,o.label,o.book_id));
    const pending=await submitForApproval(user,'poll',pid,title);
    return send(res,201,{id:pid,pending,note:pending?PENDING_NOTE:''});}
  if(await R(/^polls\/(\d+)\/vote$/,async m=>{if(needAuth())return;
    const poll=await dbGet('SELECT * FROM polls WHERE id=?', +m[1]);
    if(!poll||poll.mod_status!=='aprovado')return send(res,404,{error:'Enquete não encontrada.'});
    const opt=(await dbGet('SELECT * FROM poll_options WHERE id=? AND poll_id=?', +body.option_id,+m[1]));
    if(!opt)return send(res,400,{error:'Opção inválida.'});
    (await dbRun('INSERT INTO poll_votes VALUES(?,?,?) ON CONFLICT(poll_id,user_id) DO UPDATE SET option_id=excluded.option_id', +m[1],user.id,opt.id));
    send(res,200,{ok:true});}))return;

  // Meu Amigo Literário — Catálogo Oficial de Biblos (somente os com foto)
  if(await R(/^biblos\/photo\/([a-z0-9-]+)\/(\d+)$/,async m=>{
    const photos=BIBLOS_PHOTOS[m[1]]||[];const data=photos[+m[2]];
    if(!data)return send(res,404,{error:'Foto não encontrada.'});
    res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable'});
    res.end(Buffer.from(data,'base64'));
  }))return;
  if(route==='companions'&&method==='GET'){if(needAuth())return;
    /* missões de leitura (v61): progresso anterior aproveitado, os 4
       com 3D desbloqueados desde o início e os demais liberados pelos
       capítulos concluídos — sem tirar nada de quem já tinha Biblos */
    await ensureBibloSetup(user.id);
    const {read,catalog}=await unlockMissions(user.id);
    const mine=(await dbAll(`SELECT c.*,uc.nickname,uc.level,uc.xp,uc.is_active,uc.acquired_at FROM user_companions uc JOIN companions c ON c.id=uc.companion_id WHERE uc.user_id=? ORDER BY c.is_legacy,c.id`, user.id));
    const ownedIds=new Set(mine.map(c=>c.id));
    return send(res,200,{mine:mine.map(c=>({...missionView(c,read,true),
        nickname:c.nickname,level:c.level,xp:c.xp,is_active:c.is_active,acquired_at:c.acquired_at})),
      catalog:catalog.map(c=>missionView(c,read,ownedIds.has(c.id))),
      total:catalog.length,owned:mine.filter(c=>!c.is_legacy).length,
      missions:await missionsSummary(user.id,catalog,ownedIds,read)});}
  if(route==='companions/claim'&&method==='POST'){if(needAuth())return;
    /* o sorteio antigo virou missão de leitura: esta rota só confere o
       progresso e desbloqueia o que os capítulos já alcançaram */
    await ensureBibloSetup(user.id);
    const {read,newly,catalog}=await unlockMissions(user.id);
    const ownedIds=new Set((await dbAll('SELECT companion_id FROM user_companions WHERE user_id=?', user.id)).map(x=>x.companion_id));
    const missions=await missionsSummary(user.id,catalog,ownedIds);
    if(!newly.length)return send(res,200,{ok:false,missions,
      note:missions.next?`Leia mais ${missions.next.remaining} ${missions.next.remaining===1?'capítulo':'capítulos'} de um clássico em domínio público para desbloquear ${missions.next.name}.`
        :'Você já desbloqueou todos os Biblos do catálogo!'});
    return send(res,201,{companion:missionView(newly[0],read,true),
      newly_unlocked:newly.map(c=>missionView(c,read,true)),missions});}
  if(await R(/^companions\/(\d+)\/activate$/,async m=>{if(needAuth())return;
    await ensureBibloSetup(user.id);
    await unlockMissions(user.id);
    const owned=await dbGet('SELECT 1 FROM user_companions WHERE user_id=? AND companion_id=?', user.id,+m[1]);
    if(!owned){const c=await dbGet('SELECT * FROM companions WHERE id=?', +m[1]);
      const mission=c?MISSION_BY_KEY.get(c.catalog_key):null;
      const read=await chaptersReadCount(user.id);
      return send(res,403,{error:mission
        ?`Este Biblo ainda está bloqueado: leia mais ${Math.max(0,mission.threshold-read)} ${mission.threshold-read===1?'capítulo':'capítulos'} de clássicos em domínio público para desbloquear ${c.name||c.species}. Ver e girar continua livre.`
        :'Você ainda não conquistou este Biblo.'});}
    (await dbRun('UPDATE user_companions SET is_active=0 WHERE user_id=?', user.id));
    (await dbRun('UPDATE user_companions SET is_active=1 WHERE user_id=? AND companion_id=?', user.id,+m[1]));
    send(res,200,{ok:true});}))return;
  if(await R(/^companions\/(\d+)\/nickname$/,async m=>{if(needAuth())return;
    const nickname=esc(body.nickname).trim().slice(0,40);
    const r=await dbRun('UPDATE user_companions SET nickname=? WHERE user_id=? AND companion_id=?', nickname,user.id,+m[1]);
    if(!r.changes)return send(res,404,{error:'Desbloqueie este Biblo lendo capítulos para dar um nome a ele.'});
    send(res,200,{ok:true,nickname});}))return;
  if(route==='companions/feed'&&method==='POST'){if(needAuth())return;
    const active=(await dbGet('SELECT * FROM user_companions WHERE user_id=? AND is_active=1', user.id));
    if(!active)return send(res,400,{error:'Nenhum companheiro ativo.'});
    let xp=active.xp+10,level=active.level;while(xp>=level*100){xp-=level*100;level++;}
    (await dbRun('UPDATE user_companions SET xp=?,level=? WHERE user_id=? AND companion_id=?', xp,level,user.id,active.companion_id));
    return send(res,200,{level,xp});}

  // museu e mapa literário, passaporte
  if(route==='museum'&&method==='GET'){if(needAuth())return;
    const finished=(await dbAll(`SELECT d.*,b.title,b.author,b.cover_url FROM diary d JOIN books b ON b.id=d.book_id
      WHERE d.user_id=? AND d.finished_at<>'' ORDER BY d.finished_at`, user.id));
    const favs=(await dbAll(`SELECT b.* FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? AND l.favorite=1`, user.id));
    return send(res,200,{exhibits:finished.map(d=>({...d,emotions:JSON.parse(d.emotions||'[]')})),favorites:await mapBooks(favs,user.id)});}
  if(route==='map-pins'&&method==='GET'){const rows=(await dbAll(`SELECT p.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS},b.title book_title FROM map_pins p
    JOIN users u ON u.id=p.user_id ${AVATAR_JOIN} LEFT JOIN books b ON b.id=p.book_id
    WHERE (p.is_public=1 AND p.mod_status='aprovado') OR p.user_id=? OR ?=1 ORDER BY p.id DESC LIMIT 100`, user?.id||0,user?.is_admin?1:0));
    return send(res,200,{pins:rows});}
  if(route==='map-pins'&&method==='POST'){if(needAuth())return;const place=esc(body.place).trim();if(!place)return send(res,400,{error:'Informe o lugar.'});
    const isPublic=body.is_public===false?0:1;
    const info=(await dbRun('INSERT INTO map_pins(user_id,place,city,country,note,book_id,is_public,mod_status) VALUES(?,?,?,?,?,?,?,?)', user.id,place,esc(body.city),esc(body.country)||'Brasil',esc(body.note),+body.book_id||null,isPublic,
      isPublic?modStatusFor(user,'map_pin'):'aprovado'));
    const pending=isPublic&&await submitForApproval(user,'map_pin',Number(info.lastInsertRowid),place);
    return send(res,201,{ok:true,pending:!!pending,note:pending?PENDING_NOTE:''});}
  if(await R(/^map-pins\/(\d+)$/,async m=>{if(needAuth())return;(await dbRun('DELETE FROM map_pins WHERE id=? AND user_id=?', +m[1],user.id));send(res,200,{ok:true});}))return;
  if(route==='passport'&&method==='GET'){if(needAuth())return;
    const stamps=(await dbAll(`SELECT b.genre,COUNT(*) c FROM library l JOIN books b ON b.id=l.book_id WHERE l.user_id=? AND l.status='lidos' GROUP BY b.genre`, user.id));
    const years=(await dbAll(`SELECT substr(finished_at,1,4) y,COUNT(*) c FROM diary WHERE user_id=? AND finished_at<>'' GROUP BY y ORDER BY y`, user.id));
    return send(res,200,{achievements:await achievements(user.id),genre_stamps:stamps,year_stamps:years,
      total_read:(await dbGet("SELECT COUNT(*) c FROM library WHERE user_id=? AND status='lidos'", user.id)).c});}

  // enciclopédia e catálogo colaborativo
  if(route==='encyclopedia'&&method==='GET'){const q=`%${esc(url.searchParams.get('q')||'')}%`;
    return send(res,200,{entries:(await dbAll(`SELECT e.*,u.name author_name,u.username author_username, ${AVATAR_COLS}
      FROM encyclopedia e LEFT JOIN users u ON u.id=e.author_id ${AVATAR_JOIN}
      WHERE (e.status='publicado' OR e.author_id=? OR ?=1) AND (e.title LIKE ? OR e.body LIKE ?)
      ORDER BY e.title LIMIT 100`, user?.id||0,user?.is_admin?1:0,q,q))});}
  if(route==='encyclopedia'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título do verbete.'});
    const info=(await dbRun('INSERT INTO encyclopedia(title,kind,body,author_id,status) VALUES(?,?,?,?,?)', title,esc(body.kind)||'verbete',esc(body.body),user.id,modStatusFor(user,'encyclopedia')));
    const pending=await submitForApproval(user,'encyclopedia',Number(info.lastInsertRowid),title);
    return send(res,201,{id:Number(info.lastInsertRowid),pending,note:pending?PENDING_NOTE:''});}
  if(route==='catalog/requests'&&method==='GET'){if(needAuth())return;
    const rows=user.is_admin?(await dbAll('SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id ORDER BY r.id DESC LIMIT 100'))
      :(await dbAll('SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id WHERE r.user_id=? ORDER BY r.id DESC', user.id));
    return send(res,200,{requests:rows});}
  if(route==='catalog/requests'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    const info=(await dbRun('INSERT INTO catalog_requests(user_id,kind,title,details,isbn) VALUES(?,?,?,?,?)', user.id,esc(body.kind)||'inclusao',title,esc(body.details),esc(body.isbn).replace(/[^0-9Xx]/g,'')));
    if(user.is_admin){await decideModeration('catalog',Number(info.lastInsertRowid),'aprovado',user);
      return send(res,201,{ok:true,pending:false});}
    const pending=await submitForApproval(user,'catalog',Number(info.lastInsertRowid),title);
    return send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}
  if(await R(/^catalog\/requests\/(\d+)$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const r=await decideModeration('catalog',+m[1],esc(body.status)==='recusada'?'recusado':'aprovado',user);
    if(r.error)return send(res,400,{error:r.error});
    send(res,200,{ok:true,already:!!r.already});}))return;
  if(route==='catalog/import-isbn'&&method==='POST'){if(needAuth())return;
    const isbn=esc(body.isbn).replace(/[^0-9Xx]/g,'');
    let format=normBookFormat(body.format);
    if(!format)return send(res,400,{error:'Formato inválido: escolha Físico ou E-book.'});
    const asin=normAsin(body.asin);
    if(asin===null)return send(res,400,{error:'ASIN inválido: são 10 caracteres começando com B (ou cole o link da Amazon).'});
    if(asin)format='e-book';
    if(isbn.length<10&&!asin)return send(res,400,{error:'Informe o ISBN ou o ASIN (Kindle).'});
    if(isbn&&isbn.length<10)return send(res,400,{error:'ISBN inválido.'});
    if(asin){
      const dupAsin=await dbGet('SELECT * FROM books WHERE asin=?',asin);
      if(dupAsin&&bookVisible(dupAsin,user)){
        const filled=!String(dupAsin.synopsis||'').trim()&&await fillSynopsisIfEmpty(dupAsin,(await fetchAmazonBook(asin))?.synopsis||'');
        return send(res,200,{book:await bookWithStats(dupAsin,user.id),already:true,note:'Esse ASIN já está no catálogo.'+(filled?' A sinopse veio junto da Amazon.':'')});}
      if(dupAsin)return send(res,200,{already:true,pending:true,note:'Esse e-book já foi enviado e aguarda aprovação do administrador.'});
    }
    if(!isbn&&asin){
      /* Só ASIN: título/autor da Amazon + capa validada pelo ASIN. */
      const amz=await fetchAmazonBook(asin);
      if(!amz)return send(res,404,{error:'Não consegui ler os dados desse ASIN na Amazon agora. Cadastre em Explorar com título, autor e o ASIN — a capa vem automática.'});
      const amzCover=await fetchAsinCover(asin);
      const info2=await dbRun('INSERT INTO books(title,author,synopsis,pages,year,isbn,cover_url,publisher,created_by,mod_status,format,asin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        amz.title,amz.author,amz.synopsis||'',0,0,'',amzCover,'Amazon (Kindle)',user.id,modStatusFor(user,'book'),'e-book',asin);
      const bid2=Number(info2.lastInsertRowid);
      await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)',bid2,user.id,'importação por ASIN',asin);
      const pending2=await submitForApproval(user,'book',bid2,`${amz.title} — ${amz.author}`);
      const importedAsin=await dbGet('SELECT * FROM books WHERE id=?',bid2);
      return send(res,201,await withTermSuggestions({book:await bookWithStats(importedAsin,user.id),
        pending:pending2,note:pending2?PENDING_NOTE:('E-book importado pelo ASIN'+(amzCover?', com a capa original':'')+(amz.synopsis?', com a sinopse da Amazon.':'. A Amazon não devolveu a sinopse; dá para escrever depois na página do livro.'))},importedAsin,user));
    }
    /* ISBN já no catálogo: resolve sem depender da Open Library
       (ISBN brasileiro muitas vezes não está lá). Outro formato
       vira edição no livro existente; mesmo formato = já existe. */
    const existingEarly=await dbGet('SELECT * FROM books WHERE isbn=?',isbn);
    if(existingEarly&&bookVisible(existingEarly,user)&&!String(existingEarly.synopsis||'').trim()){
      const srcSyn=asin?(await fetchAmazonBook(asin))?.synopsis||'':await fetchOpenLibrarySynopsis(isbn);
      await fillSynopsisIfEmpty(existingEarly,srcSyn);
    }
    if(existingEarly&&bookVisible(existingEarly,user)){
      if(normBookFormat(existingEarly.format)!==format){
        const dupEd=await dbGet('SELECT id FROM editions WHERE book_id=? AND isbn=? AND format=?',existingEarly.id,isbn,format);
        if(!dupEd){
          const edInfo=await dbRun('INSERT INTO editions(book_id,publisher,year,isbn,format,pages,cover_url,created_by,mod_status,asin) VALUES(?,?,?,?,?,?,?,?,?,?)',
            existingEarly.id,existingEarly.publisher||'',existingEarly.year||0,isbn,format,existingEarly.pages||0,
            (asin?await fetchAsinCover(asin):'')||cover(isbn),user.id,modStatusFor(user,'edition'),asin);
          await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)',existingEarly.id,user.id,'nova edição',format+' · ISBN '+isbn);
          const edPending=await submitForApproval(user,'edition',Number(edInfo.lastInsertRowid),existingEarly.publisher||'Nova edição');
          return send(res,200,{book:await bookWithStats(existingEarly,user.id),already:true,edition_added:true,pending:edPending,
            note:edPending?PENDING_NOTE:`Esse ISBN já estava no catálogo como ${existingEarly.format||'físico'}; adicionei a edição ${format} no mesmo livro.`});
        }
        return send(res,200,{book:await bookWithStats(existingEarly,user.id),already:true,
          note:`Esse ISBN já está no catálogo, com edição ${format} cadastrada.`});
      }
      return send(res,200,{book:await bookWithStats(existingEarly,user.id),already:true,
        note:`Esse ISBN já está no catálogo (${format}).`});
    }
    if(existingEarly)return send(res,200,{already:true,pending:true,note:'Este livro já foi enviado e aguarda aprovação do administrador.'});
    let data=null;
    try{const r=await fetch(`https://openlibrary.org/isbn/${isbn}.json`,{signal:AbortSignal.timeout(8000)});
      if(r.ok)data=await r.json();}catch{}
    if(!data)return send(res,404,{error:'ISBN não encontrado na Open Library. Cadastre manualmente ou abra uma solicitação.'});
    let author='Autor desconhecido';
    try{if(data.authors?.[0]?.key){const ar=await fetch(`https://openlibrary.org${data.authors[0].key}.json`,{signal:AbortSignal.timeout(8000)});
      if(ar.ok)author=(await ar.json()).name||author;}}catch{}
    const existing=(await dbGet('SELECT * FROM books WHERE isbn=?', isbn));
    if(existing&&bookVisible(existing,user)){
      /* Mesmo ISBN em outro formato: vira edição daquele formato no
         livro que já existe (capa pelo ISBN), sem duplicar o livro. */
      if(normBookFormat(existing.format)!==format){
        const dupEd=await dbGet('SELECT id FROM editions WHERE book_id=? AND isbn=? AND format=?',existing.id,isbn,format);
        if(!dupEd){
          const edInfo=await dbRun('INSERT INTO editions(book_id,publisher,year,isbn,format,pages,cover_url,created_by,mod_status,asin) VALUES(?,?,?,?,?,?,?,?,?,?)',
            existing.id,esc((data.publishers||[])[0]||existing.publisher||''),parseInt(String(data.publish_date||'').match(/\d{4}/)?.[0])||existing.year||0,
            isbn,format,+data.number_of_pages||existing.pages||0,(asin?await fetchAsinCover(asin):'')||cover(isbn),user.id,modStatusFor(user,'edition'),asin);
          await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)',existing.id,user.id,'nova edição',format+' · ISBN '+isbn);
          const edPending=await submitForApproval(user,'edition',Number(edInfo.lastInsertRowid),esc((data.publishers||[])[0]||'')||'Nova edição');
          return send(res,200,{book:await bookWithStats(existing,user.id),already:true,edition_added:true,pending:edPending,
            note:edPending?PENDING_NOTE:`Esse ISBN já estava no catálogo como ${existing.format||'físico'}; adicionei a edição ${format} no mesmo livro.`});
        }
        return send(res,200,{book:await bookWithStats(existing,user.id),already:true,
          note:`Esse ISBN já está no catálogo, com edição ${format} cadastrada.`});
      }
      return send(res,200,{book:await bookWithStats(existing,user.id),already:true,
        note:`Esse ISBN já está no catálogo (${format}).`});
    }
    if(existing)return send(res,200,{already:true,pending:true,note:'Este livro já foi enviado e aguarda aprovação do administrador.'});
    const importCover=(asin?await fetchAsinCover(asin):'')||cover(isbn);
    let importSynopsis=await fetchOpenLibrarySynopsis(isbn,data);
    if(!importSynopsis&&asin)importSynopsis=(await fetchAmazonBook(asin))?.synopsis||'';
    const info=(await dbRun('INSERT INTO books(title,author,synopsis,pages,year,isbn,cover_url,publisher,created_by,mod_status,format,asin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', esc(data.title)||'Sem título',author,importSynopsis,
        +data.number_of_pages||0,parseInt(String(data.publish_date||'').match(/\d{4}/)?.[0])||0,isbn,importCover,esc((data.publishers||[])[0]||''),user.id,modStatusFor(user,'book'),format,asin));
    const bid=Number(info.lastInsertRowid);
    (await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)', bid,user.id,'importação por ISBN',isbn));
    const pending=await submitForApproval(user,'book',bid,`${esc(data.title)||'Sem título'} — ${author}`);
    const importedIsbn=await dbGet('SELECT * FROM books WHERE id=?', bid);
      return send(res,201,await withTermSuggestions({book:await bookWithStats(importedIsbn,user.id),
      pending,note:pending?PENDING_NOTE:(importSynopsis?'Livro importado com a sinopse da fonte.':'Livro importado; a fonte não tinha sinopse — dá para escrever depois na página do livro.')},importedIsbn,user));}
  if(await R(/^books\/(\d+)\/history$/,async m=>{return send(res,200,{history:(await dbAll(`SELECT h.*,u.username FROM catalog_history h LEFT JOIN users u ON u.id=h.user_id WHERE h.book_id=? ORDER BY h.id DESC`, +m[1]))});}))return;
  if(await R(/^books\/(\d+)\/editions$/,async m=>{const bid=+m[1];
    if(method==='GET')return send(res,200,{editions:(await dbAll(`SELECT e.*,u.name creator_name,u.username creator_username, ${AVATAR_COLS}
      FROM editions e LEFT JOIN users u ON u.id=e.created_by ${AVATAR_JOIN}
      WHERE e.book_id=? AND (e.mod_status='aprovado' OR e.created_by=? OR ?=1) ORDER BY e.year DESC`,
      bid,user?.id||0,user?.is_admin?1:0))});
    if(needAuth())return;
    const isbn=esc(body.isbn).replace(/[^0-9Xx]/g,'');
    let format=normBookFormat(body.format);
    if(!format)return send(res,400,{error:'Formato inválido: escolha Físico ou E-book.'});
    const asin=normAsin(body.asin);
    if(asin===null)return send(res,400,{error:'ASIN inválido: são 10 caracteres começando com B (ou cole o link da Amazon).'});
    if(asin)format='e-book';
    if(asin&&await dbGet('SELECT id FROM editions WHERE asin=?',asin))
      return send(res,200,{ok:true,already:true,note:'Esse ASIN já está cadastrado como edição.'});
    const edCover=esc(body.cover_url).trim()||(asin?await fetchAsinCover(asin):'')||(isbn?cover(isbn):'');
    const edBook=await dbGet('SELECT * FROM books WHERE id=?',bid);
    if(edBook&&!String(edBook.synopsis||'').trim()){
      const srcSyn=asin?(await fetchAmazonBook(asin))?.synopsis||''
        :(isbn.length>=10?await fetchOpenLibrarySynopsis(isbn):'');
      await fillSynopsisIfEmpty(edBook,srcSyn);
    }
    const info=(await dbRun('INSERT INTO editions(book_id,publisher,year,isbn,format,pages,cover_url,created_by,mod_status,asin) VALUES(?,?,?,?,?,?,?,?,?,?)', bid,esc(body.publisher),+body.year||0,isbn,format,+body.pages||0,edCover,user.id,modStatusFor(user,'edition'),asin));
    (await dbRun('INSERT INTO catalog_history(book_id,user_id,action,details) VALUES(?,?,?,?)', bid,user.id,'nova edição',esc(body.publisher)));
    const pending=await submitForApproval(user,'edition',Number(info.lastInsertRowid),esc(body.publisher)||'Nova edição');
    send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}))return;

  // destaques patrocinados e links de compra/afiliados
  if(route==='highlights'&&method==='GET'){return send(res,200,{highlights:(await dbAll(`SELECT h.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS},b.title book_title,b.cover_url
    FROM highlights h JOIN users u ON u.id=h.user_id ${AVATAR_JOIN} LEFT JOIN books b ON b.id=h.book_id
    WHERE h.status='ativo' OR h.user_id=? OR ?=1 ORDER BY h.id DESC LIMIT 50`, user?.id||0,user?.is_admin?1:0))});}
  if(route==='highlights'&&method==='POST'){if(needAuth())return;
    if(!['autor','editora','influenciador'].includes(user.role)&&!user.is_admin)return send(res,403,{error:'Destaques são para autores, editoras e influenciadores.'});
    const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título do destaque.'});
    const info=(await dbRun('INSERT INTO highlights(user_id,book_id,title,description,link,sponsored,status) VALUES(?,?,?,?,?,1,?)', user.id,+body.book_id||null,title,esc(body.description),esc(body.link),modStatusFor(user,'highlight')));
    const pending=await submitForApproval(user,'highlight',Number(info.lastInsertRowid),title);
    return send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:'Destaque identificado como patrocinado. Pagamento de campanhas: estrutura interna, sem cobrança externa.'});}
  if(await R(/^books\/(\d+)\/purchase-links$/,async m=>{const bid=+m[1];
    if(method==='GET')return send(res,200,{links:(await dbAll(`SELECT l.*,u.name creator_name,u.username creator_username, ${AVATAR_COLS}
      FROM purchase_links l LEFT JOIN users u ON u.id=l.added_by ${AVATAR_JOIN}
      WHERE l.book_id=? AND (l.mod_status='aprovado' OR l.added_by=? OR ?=1) ORDER BY l.clicks DESC`,
      bid,user?.id||0,user?.is_admin?1:0))});
    if(needAuth())return;const store=esc(body.store).trim(),url2=esc(body.url).trim();
    if(!store||!/^https?:\/\//.test(url2))return send(res,400,{error:'Informe a loja e uma URL válida.'});
    const info=(await dbRun('INSERT INTO purchase_links(book_id,store,url,price,is_affiliate,added_by,mod_status) VALUES(?,?,?,?,?,?,?)', bid,store,url2,esc(body.price),body.is_affiliate?1:0,user.id,modStatusFor(user,'purchase_link')));
    const pending=await submitForApproval(user,'purchase_link',Number(info.lastInsertRowid),store);
    send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}))return;
  if(await R(/^purchase-links\/(\d+)\/click$/,async m=>{
    const l=(await dbGet("SELECT url FROM purchase_links WHERE id=? AND mod_status='aprovado'", +m[1]));
    if(l)await dbRun('UPDATE purchase_links SET clicks=clicks+1 WHERE id=?', +m[1]);
    send(res,200,{url:l?.url||''});}))return;

  // galeria literária e de fãs integrada ao livro (v76), com moderação.
  // Payload público sem quem publicou; vínculo e créditos obrigatórios
  // nos envios novos (as antigas sem vínculo seguem na galeria geral).
  if(route==='gallery'&&method==='GET'){
    const bookId=+url.searchParams.get('book_id')||null;
    const {items,total}=await galleryItems(user,{bookId,limit:100});
    return send(res,200,{items,total});}
  if(route==='gallery'&&method==='POST'){if(needAuth())return;
    const title=esc(body.title).trim().slice(0,160);
    if(!title)return send(res,400,{error:'Dê um título à ilustração.'});
    const credit=esc(body.credit).trim().slice(0,160);
    if(!credit)return send(res,400,{error:'Informe os créditos do ilustrador/artista.'});
    const bookId=+body.book_id||0;
    if(!bookId)return send(res,400,{error:'Vincule a ilustração a um livro do catálogo.'});
    const linkedBook=await dbGet('SELECT id,mod_status,created_by FROM books WHERE id=?',bookId);
    if(!linkedBook||(linkedBook.mod_status!=='aprovado'&&!user.is_admin&&linkedBook.created_by!==user.id))
      return send(res,400,{error:'Livro não encontrado no catálogo. Escolha um livro existente.'});
    const imageUrl=esc(body.image_url).trim();
    if(imageUrl&&!/^https?:\/\//.test(imageUrl)&&!/^data:image\/(png|jpe?g|webp);base64,/.test(imageUrl))
      return send(res,400,{error:'Informe uma URL de imagem válida (https://…).'});
    const description=esc(body.description).trim().slice(0,2000);
    // envio duplicado (clique repetido/retry) não cria duas ilustrações
    const dup=await dbGet(`SELECT id,status,created_at FROM gallery
      WHERE user_id=? AND book_id=? AND title=? AND image_url=? AND credit=?
      ORDER BY id DESC LIMIT 1`,user.id,bookId,title,imageUrl,credit);
    if(dup&&Date.now()-Date.parse(String(dup.created_at).replace(' ','T')+'Z')<120000)
      return send(res,200,{ok:true,duplicate:true,pending:dup.status==='pendente',
        note:dup.status==='pendente'?PENDING_NOTE:'Ilustração já enviada.'});
    const info=(await dbRun('INSERT INTO gallery(user_id,book_id,title,image_url,description,credit,status) VALUES(?,?,?,?,?,?,?)', user.id,bookId,title,imageUrl,description,credit,modStatusFor(user,'gallery')));
    const pending=await submitForApproval(user,'gallery',Number(info.lastInsertRowid),title);
    return send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:'Ilustração publicada na galeria e na página do livro.'});}
  if(await R(/^gallery\/(\d+)\/moderate$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const r=await decideModeration('gallery',+m[1],body.status==='aprovada'?'aprovado':'recusado',user);
    if(r.error)return send(res,400,{error:r.error});
    send(res,200,{ok:true,already:!!r.already});}))return;

  // estantes colaborativas
  if(await R(/^shelves\/(\d+)\/collaborators$/,async m=>{const sid=+m[1];
    if(method==='GET')return send(res,200,{collaborators:(await dbAll(`SELECT u.id,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM shelf_collaborators c JOIN users u ON u.id=c.user_id ${AVATAR_JOIN} WHERE c.shelf_id=?`, sid))});
    if(needAuth())return;const shelf=(await dbGet('SELECT * FROM shelves WHERE id=?', sid));
    if(!shelf||shelf.user_id!==user.id)return send(res,403,{error:'Apenas o dono da estante convida colaboradores.'});
    const target=(await dbGet('SELECT * FROM users WHERE username=? OR id=?', esc(body.username).toLowerCase(),+body.user_id||0));
    if(!target)return send(res,404,{error:'Usuário não encontrado.'});
    (await dbRun('INSERT OR IGNORE INTO shelf_collaborators VALUES(?,?,1)', sid,target.id));
    await notify(target.id,`${user.name} te convidou para colaborar na estante "${shelf.name}".`,'#/biblioteca');
    send(res,201,{ok:true});}))return;

  // humor, retrospectiva, calendário de atividades, salvos
  if(route==='moods'&&method==='GET'){if(needAuth())return;return send(res,200,{moods:(await dbAll('SELECT * FROM moods WHERE user_id=? ORDER BY id DESC LIMIT 60', user.id))});}
  if(route==='moods'&&method==='POST'){if(needAuth())return;const mood=esc(body.mood).trim();if(!mood)return send(res,400,{error:'Escolha um humor.'});
    (await dbRun('INSERT INTO moods(user_id,mood,note) VALUES(?,?,?)', user.id,mood,esc(body.note)));return send(res,201,{ok:true});}
  if(route==='retrospective'&&method==='GET'){if(needAuth())return;const year=esc(url.searchParams.get('year'))||String(new Date().getFullYear());
    const entries=(await dbAll(`SELECT d.*,b.title,b.author,b.genre,b.cover_url FROM diary d JOIN books b ON b.id=d.book_id
      WHERE d.user_id=? AND substr(COALESCE(NULLIF(d.finished_at,''),d.created_at),1,4)=? ORDER BY d.finished_at`, user.id,year));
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
    const diary=(await dbAll(`SELECT d.finished_at date,'leitura concluída' kind,b.title FROM diary d JOIN books b ON b.id=d.book_id WHERE d.user_id=? AND d.finished_at<>''`, user.id));
    const posts=(await dbAll(`SELECT substr(created_at,1,10) date,'publicação' kind,substr(text,1,60) title FROM posts WHERE user_id=?`, user.id));
    const moods=(await dbAll(`SELECT substr(created_at,1,10) date,'humor' kind,mood title FROM moods WHERE user_id=?`, user.id));
    const releases=(await dbAll(`SELECT release_date date,kind,title FROM releases WHERE release_date<>'' AND (mod_status='aprovado' OR created_by=? OR ?=1)`, user.id, user.is_admin?1:0));
    return send(res,200,{events:[...diary,...posts,...moods,...releases].filter(e=>e.date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,200)});}
  if(route==='saved'&&method==='GET'){if(needAuth())return;
    const items=(await dbAll('SELECT * FROM saved_items WHERE user_id=?', user.id));
    const savedPosts=(await Promise.all(items.filter(i=>i.kind==='post').map(async i=>(await dbGet(`SELECT p.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM posts p JOIN users u ON u.id=p.user_id ${AVATAR_JOIN} WHERE p.id=?`, i.ref_id))))).filter(Boolean);
    const savedBooks=(await Promise.all(items.filter(i=>i.kind==='book').map(async i=>(await dbGet('SELECT * FROM books WHERE id=?', i.ref_id))))).filter(Boolean);
    return send(res,200,{posts:await mapPosts(savedPosts,user.id),books:await mapBooks(savedBooks,user.id)});}

  // oportunidades, materiais extras, suporte e institucional
  if(route==='opportunities'&&method==='GET'){return send(res,200,{opportunities:(await dbAll(`SELECT o.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS} FROM opportunities o JOIN users u ON u.id=o.user_id ${AVATAR_JOIN}
    WHERE o.mod_status='aprovado' OR o.user_id=? OR ?=1 ORDER BY o.id DESC LIMIT 50`, user?.id||0,user?.is_admin?1:0))});}
  if(route==='opportunities'&&method==='POST'){if(needAuth())return;const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    const info=(await dbRun('INSERT INTO opportunities(user_id,title,kind,description,link,deadline,mod_status) VALUES(?,?,?,?,?,?,?)', user.id,title,esc(body.kind)||'oportunidade',esc(body.description),esc(body.link),esc(body.deadline),modStatusFor(user,'opportunity')));
    const pending=await submitForApproval(user,'opportunity',Number(info.lastInsertRowid),title);
    return send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}
  if(route==='materials'&&method==='GET'){return send(res,200,{materials:(await dbAll(`SELECT m.*,u.name,u.username, ${BADGE_COLS}, ${AVATAR_COLS},b.title book_title FROM extra_materials m
    JOIN users u ON u.id=m.user_id ${AVATAR_JOIN} LEFT JOIN books b ON b.id=m.book_id
    WHERE m.mod_status='aprovado' OR m.user_id=? OR ?=1 ORDER BY m.id DESC LIMIT 50`, user?.id||0,user?.is_admin?1:0))});}
  if(route==='materials'&&method==='POST'){if(needAuth())return;
    if(!['autor','editora','influenciador'].includes(user.role)&&!user.is_admin)return send(res,403,{error:'Materiais extras são de autores/editoras.'});
    const title=esc(body.title).trim();if(!title)return send(res,400,{error:'Informe o título.'});
    const info=(await dbRun('INSERT INTO extra_materials(user_id,book_id,title,kind,url,description,mod_status) VALUES(?,?,?,?,?,?,?)', user.id,+body.book_id||null,title,esc(body.kind)||'material',esc(body.url),esc(body.description),modStatusFor(user,'material')));
    const pending=await submitForApproval(user,'material',Number(info.lastInsertRowid),title);
    return send(res,201,{ok:true,pending,note:pending?PENDING_NOTE:''});}
  if(route==='support'&&method==='GET'){if(needAuth())return;
    const rows=user.is_admin?(await dbAll('SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id ORDER BY t.id DESC LIMIT 100'))
      :(await dbAll('SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE t.user_id=? ORDER BY t.id DESC', user.id));
    return send(res,200,{tickets:rows});}
  if(route==='support'&&method==='POST'){const subject=esc(body.subject).trim(),message=esc(body.message).trim();
    if(!subject||!message)return send(res,400,{error:'Informe assunto e mensagem.'});
    (await dbRun('INSERT INTO support_tickets(user_id,subject,message) VALUES(?,?,?)', user?.id||null,subject,message));
    await notifyAdmins(user,'Chamado de suporte',subject,'#/suporte','Novo chamado de suporte');
    return send(res,201,{ok:true});}
  if(await R(/^support\/(\d+)$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    (await dbRun('UPDATE support_tickets SET status=?,reply=? WHERE id=?', esc(body.status)||'respondido',esc(body.reply),+m[1]));
    send(res,200,{ok:true});}))return;
  if(route==='announcements'&&method==='GET'){return send(res,200,{announcements:(await dbAll('SELECT * FROM announcements ORDER BY id DESC LIMIT 20'))});}
  if(route==='announcements'&&method==='POST'){if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const title=esc(body.title).trim(), annBody=esc(body.body).trim();
    if(!title)return send(res,400,{error:'Informe o título do comunicado.'});
    const clientKey=/^[A-Za-z0-9-]{8,80}$/.test(String(body.client_key||''))?String(body.client_key):'';
    if(clientKey){const ex=(await dbGet('SELECT id,notified_count FROM announcements WHERE client_key=?',clientKey));
      if(ex)return send(res,200,{ok:true,duplicated:true,announcement_id:ex.id,notified:ex.notified_count||0});}
    let info;
    try{info=(await dbRun('INSERT INTO announcements(title,body,author_id,client_key) VALUES(?,?,?,?)',title,annBody,user.id,clientKey));}
    catch(e){if(clientKey){const ex=(await dbGet('SELECT id,notified_count FROM announcements WHERE client_key=?',clientKey));
      if(ex)return send(res,200,{ok:true,duplicated:true,announcement_id:ex.id,notified:ex.notified_count||0});}throw e;}
    const annId=Number(info.lastInsertRowid);
    const excerpt=annBody.replace(/\s+/g,' ');
    let text='Comunicado oficial: '+title;
    if(excerpt)text+=' — '+(excerpt.length>110?excerpt.slice(0,107).trimEnd()+'…':excerpt);
    const notified=await notifyEveryone(user.id,text,'#/suporte?comunicado='+annId,annId);
    await dbRun('UPDATE announcements SET notified_count=? WHERE id=?',notified,annId);
    return send(res,201,{ok:true,announcement_id:annId,notified});}

  // estatísticas profissionais e admin completo
  if(route==='pro-stats'&&method==='GET'){if(needAuth())return;
    const myBooks=(await dbAll('SELECT * FROM books WHERE created_by=?', user.id));
    return send(res,200,{books:await Promise.all(myBooks.map(async b=>({...(await bookWithStats(b,user.id)),
      readers:(await dbGet('SELECT COUNT(*) c FROM library WHERE book_id=?', b.id)).c,
      reviews:(await dbGet("SELECT COUNT(*) c FROM diary WHERE book_id=? AND review<>''", b.id)).c}))),
      followers:(await dbGet('SELECT COUNT(*) c FROM follows WHERE followed_id=?', user.id)).c,
      posts:(await dbGet('SELECT COUNT(*) c FROM posts WHERE user_id=?', user.id)).c,
      likes_received:(await dbGet('SELECT COUNT(*) c FROM likes l JOIN posts p ON p.id=l.post_id WHERE p.user_id=?', user.id)).c});}
  if(route==='admin/full'&&method==='GET'){if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const c=async t=>(await dbGet(`SELECT COUNT(*) c FROM ${t}`)).c;
    return send(res,200,{counts:{users:await c('users'),books:await c('books'),posts:await c('posts'),clubs:await c('clubs'),rooms:await c('rooms'),
      conversations:await c('conversations'),messages:await c('messages'),polls:await c('polls'),moderation_pending:(await pendingModerationCount()),
      gallery_pending:(await dbGet("SELECT COUNT(*) c FROM gallery WHERE status='pendente'")).c,
      catalog_pending:(await dbGet("SELECT COUNT(*) c FROM catalog_requests WHERE status='pendente'")).c,
      support_open:(await dbGet("SELECT COUNT(*) c FROM support_tickets WHERE status='aberto'")).c,
      reports_open:(await dbGet("SELECT COUNT(*) c FROM reports WHERE status='aberta'")).c},
      gallery:(await dbAll("SELECT g.*,u.username FROM gallery g JOIN users u ON u.id=g.user_id WHERE g.status='pendente' ORDER BY g.id DESC")),
      catalog_requests:(await dbAll("SELECT r.*,u.username FROM catalog_requests r JOIN users u ON u.id=r.user_id WHERE r.status='pendente' ORDER BY r.id DESC")),
      support:(await dbAll("SELECT t.*,u.username FROM support_tickets t LEFT JOIN users u ON u.id=t.user_id WHERE t.status='aberto' ORDER BY t.id DESC")),
      verifications:(await dbAll("SELECT v.*,u.username FROM verification_requests v JOIN users u ON u.id=v.user_id WHERE v.status='pendente' ORDER BY v.id DESC")),
      recent_activity:(await dbAll('SELECT a.*,u.username FROM activity_log a JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 30'))});}
  if(await R(/^admin\/users\/(\d+)\/avatar$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    if(method!=='DELETE')return send(res,405,{error:'Método não permitido.'});
    const target=await dbGet('SELECT id,name,username FROM users WHERE id=?', +m[1]);
    if(!target)return send(res,404,{error:'Usuário não encontrado.'});
    const had=await dbGet('SELECT kind FROM user_avatars WHERE user_id=?', target.id);
    await dbRun('DELETE FROM user_avatars WHERE user_id=?', target.id);
    if(had){await logActivity(target.id,'foto de perfil removida pela moderação');
      await notify(target.id,'Sua foto de perfil foi removida pela moderação por não seguir as regras de convivência. Você voltou às iniciais e pode escolher outra foto em Configurações.','#/configuracoes','sistema');}
    send(res,200,{ok:true,had_avatar:!!had,username:target.username});}))return;
  /* Gestão de admins (v67): admin promove usuário comum a admin e
     remove admin de admin comum. Admin-chefe é permanente: ninguém
     remove (nem outro chefe, nem ele mesmo) e ninguém vira chefe
     por aqui. Mudança avisa a pessoa, registra quem fez e derruba o
     cache de sessão dela — cargo removido perde o painel na hora. */
  if(await R(/^admin\/users\/(\d+)$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const target=await dbGet('SELECT id,name,username,is_admin,is_chief_admin,is_founder,is_verified FROM users WHERE id=?', +m[1]);
    if(!target)return send(res,404,{error:'Usuário não encontrado.'});
    if(body.is_chief_admin!==undefined)
      return send(res,403,{error:'Admin-chefe é permanente e não pode ser criado nem removido por aqui.'});
    if(body.is_founder!==undefined)
      return send(res,403,{error:'O selo de Fundador é permanente e não pode ser colocado nem removido.'});
    let changed=false;
    if(body.is_admin!==undefined){
      const want=body.is_admin?1:0;
      if(!want&&target.is_chief_admin)
        return send(res,403,{error:`${target.name} é admin-chefe: o cargo de administrador dela(e) não pode ser removido.`});
      if(!want&&target.id===user.id)
        return send(res,403,{error:'Você não pode remover o seu próprio cargo de administrador. Peça para outro administrador.'});
      if(want!==target.is_admin){
        await dbRun('UPDATE users SET is_admin=? WHERE id=?', want,target.id);
        invalidateSessionCache(target.id);
        changed=true;
        await logActivity(user.id, want
          ? `promoveu @${target.username} a administrador`
          : `removeu o cargo de administrador de @${target.username}`);
        await notify(target.id, want
          ? `${user.name} te tornou administrador(a) do Biblibooks. O painel fica no menu da sua foto de perfil, em Administração.`
          : `${user.name} removeu seu cargo de administrador do Biblibooks.`,
          want?'#/admin':'#/inicio','sistema',
          {actor_id:user.id,push_title:want?'Você virou administrador(a)':'Cargo de administrador removido',
           push_body:want?'Toque para abrir o painel administrativo.':'Seu acesso ao painel administrativo foi encerrado.'});
      }
    }
    /* Selo de Perfil Verificado (v74): só admin coloca/tira, por
       aqui. Usuário comum nem chega nesta rota (403 acima) e o
       PUT /me ignora is_verified — não há auto-verificação. */
    if(body.is_verified!==undefined){
      const want=body.is_verified?1:0;
      if(want!==target.is_verified){
        await dbRun('UPDATE users SET is_verified=? WHERE id=?', want,target.id);
        invalidateSessionCache(target.id);
        changed=true;
        await logActivity(user.id, want
          ? `concedeu o selo de Perfil Verificado a @${target.username}`
          : `removeu o selo de Perfil Verificado de @${target.username}`);
        if(target.id!==user.id) await notify(target.id, want
          ? 'Você ganhou o selo de Perfil Verificado do Biblibooks. Ele aparece ao lado do seu nome no perfil.'
          : 'O selo de Perfil Verificado foi removido do seu perfil pela equipe do Biblibooks.',
          '#/perfil/'+target.id,'sistema',
          {actor_id:user.id,push_title:want?'Perfil Verificado':'Selo de verificação removido',
           push_body:want?'Seu perfil ganhou o selo de Perfil Verificado.':'O selo foi removido do seu perfil.'});
      }
    }
    if(body.role&&PROFILE_ROLES.includes(body.role))
      (await dbRun('UPDATE users SET role=? WHERE id=?', body.role,target.id));
    const now=await dbGet('SELECT is_admin,is_chief_admin,is_founder,is_verified FROM users WHERE id=?', target.id);
    send(res,200,{ok:true,changed,username:target.username,
      is_admin:now.is_admin,is_chief_admin:now.is_chief_admin,
      is_founder:now.is_founder,is_verified:now.is_verified});}))return;
  if(await R(/^admin\/verifications\/(\d+)$/,async m=>{if(needAuth())return;if(!user.is_admin)return send(res,403,{error:'Apenas administradores.'});
    const vr=await dbGet('SELECT * FROM verification_requests WHERE id=?', +m[1]);
    if(!vr)return send(res,404,{error:'Solicitação não encontrada.'});
    const status=body.status==='recusada'?'recusada':'aprovada';
    await dbRun('UPDATE verification_requests SET status=? WHERE id=?', status,vr.id);
    if(status==='aprovada'){
      await dbRun('UPDATE users SET is_verified=1 WHERE id=?', vr.user_id);
      invalidateSessionCache(vr.user_id);
      await logActivity(user.id,`aprovou a verificação e concedeu o selo a @${(await dbGet('SELECT username FROM users WHERE id=?',vr.user_id))?.username||vr.user_id}`);
      if(vr.user_id!==user.id)await notify(vr.user_id,
        'Sua verificação foi aprovada: você ganhou o selo de Perfil Verificado do Biblibooks.',
        '#/perfil/'+vr.user_id,'sistema',{actor_id:user.id,
          push_title:'Perfil Verificado',push_body:'Sua verificação foi aprovada.'});
    }
    send(res,200,{ok:true,status});}))return;

  return send(res, 404, { error: 'Rota não encontrada.' });
}

/* ---------- servidor estático + API ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json; charset=utf-8' };
/* Modelo 3D real da Yumi (otimizado, ~2,1 MB). No repositório ele viaja em
   base64 (public/yumi.glb.b64, arquivo de texto) porque o push pelo GitHub
   aqui só aceita texto; localmente o binário public/yumi.glb tem prioridade.
   A rota /yumi.glb sempre entrega o binário de verdade. */
const glbCache = new Map();
function glbFile(rel) {
  if (glbCache.has(rel)) return glbCache.get(rel);
  const bin = path.join(PUBLIC_DIR, rel);
  let data = null;
  if (fs.existsSync(bin)) data = fs.readFileSync(bin);
  else if (fs.existsSync(bin + '.b64')) data = Buffer.from(fs.readFileSync(bin + '.b64', 'utf8'), 'base64');
  glbCache.set(rel, data);
  return data;
}
function yumiGlb() { return glbFile('yumi.glb'); }

/* ---------- compartilhamento (Open Graph) ----------
   Links bonitos para mandar no WhatsApp/redes:
   - /livro/<id>-<slug>  (também aceita só o id ou só o slug)
   - /biblo/<chave>      (ex.: /biblo/biblo-yumi, também aceita /biblo/yumi)
   O robô da prévia só lê o HTML: ele recebe título, descrição e imagem
   específicos (og:/twitter:). Quem clica é levado para a tela certa do
   app (meta refresh + JS + link visível, nessa ordem de reserva).
   Livro/Biblo inexistente: 404 digno, com caminho de volta ao início. */
const htmlEsc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const trunc = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
function sharePage(req, res, { status = 200, title, description, image, imageAlt = '',
    url, type = 'website', extraMeta = '', redirect = '', heading = '', body = '' }) {
  const meta = [
    `<title>${htmlEsc(title)}</title>`,
    `<meta name="description" content="${htmlEsc(description)}">`,
    `<link rel="canonical" href="${htmlEsc(url)}">`,
    `<meta property="og:site_name" content="Biblibooks">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta property="og:type" content="${htmlEsc(type)}">`,
    `<meta property="og:title" content="${htmlEsc(title)}">`,
    `<meta property="og:description" content="${htmlEsc(description)}">`,
    `<meta property="og:url" content="${htmlEsc(url)}">`,
    `<meta property="og:image" content="${htmlEsc(image)}">`,
    imageAlt ? `<meta property="og:image:alt" content="${htmlEsc(imageAlt)}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${htmlEsc(title)}">`,
    `<meta name="twitter:description" content="${htmlEsc(description)}">`,
    `<meta name="twitter:image" content="${htmlEsc(image)}">`,
    extraMeta,
    redirect ? `<meta http-equiv="refresh" content="0; url=${htmlEsc(redirect)}">` : '',
  ].filter(Boolean).join('\n');
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071633">
${meta}
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;
    background:radial-gradient(900px 520px at 85% -10%,#0b3d91 0%,#071633 55%,#050f28 100%);
    color:#eaf2ff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
  main{max-width:520px}
  img{width:min(320px,80vw);border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.45)}
  h1{font-size:1.7rem;line-height:1.2;margin:22px 0 8px}
  p{color:#bcd6f7;line-height:1.55;margin:0 0 22px}
  a.btn{display:inline-block;background:#0284c7;color:#fff;text-decoration:none;font-weight:700;
    padding:13px 26px;border-radius:999px}
  .brand{letter-spacing:.14em;font-size:.78rem;font-weight:700;color:#7dd3fc;text-transform:uppercase}
</style>
</head>
<body>
<main>
  <p class="brand">Biblibooks</p>
  <img src="${htmlEsc(image)}" alt="${htmlEsc(imageAlt)}">
  <h1>${htmlEsc(heading || title)}</h1>
  <p>${htmlEsc(body || description)}</p>
  <a class="btn" href="${htmlEsc(redirect || '/')}">${redirect ? 'Abrir no Biblibooks' : 'Ir para o início'}</a>
</main>
${redirect ? `<script>location.replace(${JSON.stringify(redirect)});</script>` : ''}
</body>
</html>`;
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    // prévia pode ser cacheada um pouco pelos robôs; a página em si é leve
    'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store' });
  res.end(req.method === 'HEAD' ? undefined : html);
}
async function shareBook(req, res, param) {
  const base = appBaseUrl(req);
  let book = null;
  const idMatch = param.match(/^(\d+)(?:-.*)?$/);
  if (idMatch) book = await dbGet("SELECT * FROM books WHERE id=? AND mod_status='aprovado'", +idMatch[1]);
  if (!book && param) { // só o slug: procura pelo título (catálogo é pequeno)
    const rows = await dbAll("SELECT * FROM books WHERE mod_status='aprovado' ORDER BY id LIMIT 5000");
    book = rows.find(b => slugify(b.title) === param) || null;
  }
  if (!book) return sharePage(req, res, { status: 404,
    title: 'Livro não encontrado | Biblibooks',
    description: 'Este livro não está no catálogo do Biblibooks. Explore outros títulos no seu universo literário.',
    image: base + '/og/biblibooks.png', imageAlt: 'Biblibooks — Seu universo literário em um só lugar',
    url: base + '/livro/' + encodeURIComponent(param),
    heading: 'Livro não encontrado',
    body: 'Este link não aponta para um livro do catálogo. Volte ao início para explorar outros títulos.' });
  const canonical = base + '/livro/' + book.id + '-' + slugify(book.title);
  const adult = isAdultBook(book);
  const cover = /^https:\/\//.test(String(book.cover_url || '')) ? book.cover_url : '';
  const description = adult
    ? `“${book.title}”, de ${book.author}, no Biblibooks. Livro classificado para maiores de 18 anos.`
    : trunc(`“${book.title}”, de ${book.author}. ${book.synopsis || 'Veja este livro no Biblibooks.'}`, 220);
  return sharePage(req, res, {
    title: `${book.title}, de ${book.author} | Biblibooks`,
    description,
    image: cover || base + '/og/biblibooks.png',
    imageAlt: `Capa de ${book.title}, de ${book.author}`,
    url: canonical, type: 'book',
    extraMeta: `<meta property="book:author" content="${htmlEsc(book.author)}">`
      + (book.isbn ? `\n<meta property="book:isbn" content="${htmlEsc(book.isbn)}">` : ''),
    redirect: '/#/livro/' + book.id,
    heading: book.title,
    body: `de ${book.author} — abrindo no Biblibooks…` });
}
async function shareBiblo(req, res, param) {
  const base = appBaseUrl(req);
  const key = param.startsWith('biblo-') ? param : 'biblo-' + param;
  const c = /^[a-z0-9-]+$/.test(key)
    ? await dbGet('SELECT * FROM companions WHERE catalog_key=? AND is_legacy=0', key) : null;
  if (!c) return sharePage(req, res, { status: 404,
    title: 'Biblo não encontrado | Biblibooks',
    description: 'Este Biblo não está no Catálogo Oficial do Biblibooks. Conheça os mascotes em Meu Amigo Literário.',
    image: base + '/og/biblibooks.png', imageAlt: 'Biblibooks — Seu universo literário em um só lugar',
    url: base + '/biblo/' + encodeURIComponent(param),
    heading: 'Biblo não encontrado',
    body: 'Este link não aponta para um Biblo do catálogo oficial. Volte ao início para conhecer os mascotes.' });
  const name = c.name || c.species;
  // prévia 1200x630 gerada da foto (public/og/<chave>.jpg); sem ela, a foto
  const ogFile = glbFile(path.join('og', c.catalog_key + '.jpg'));
  const image = ogFile ? base + '/og/' + c.catalog_key + '.jpg'
    : base + '/api/biblos/photo/' + c.catalog_key + '/0?v=66';
  const description = trunc(
    `${name} é um Biblo ${c.rarity} (${c.species}${c.origin ? ' · ' + c.origin : ''}) `
    + `do Catálogo Oficial do Biblibooks. Leia, registre no diário e conquiste o seu em Meu Amigo Literário.`, 220);
  return sharePage(req, res, {
    title: `${name} (${c.rarity}) — Biblo no Biblibooks`,
    description, image,
    imageAlt: `${name}, Biblo ${c.rarity} do Biblibooks`,
    url: base + '/biblo/' + c.catalog_key,
    redirect: '/#/amigo?biblo=' + encodeURIComponent(c.catalog_key),
    heading: name,
    body: `${c.species} · Biblo ${c.rarity} — abrindo em Meu Amigo Literário…` });
}
async function shareUser(req, res, param) {
  const base = appBaseUrl(req);
  const u = /^[a-z0-9_.-]+$/.test(param)
    ? await dbGet('SELECT id,name,username,bio,role,prefs FROM users WHERE username=?', param) : null;
  if (!u) return sharePage(req, res, { status: 404,
    title: 'Leitor não encontrado | Biblibooks',
    description: 'Este perfil não está no Biblibooks. Conheça outros leitores no seu universo literário.',
    image: base + '/og/biblibooks.png', imageAlt: 'Biblibooks — Seu universo literário em um só lugar',
    url: base + '/usuario/' + encodeURIComponent(param),
    heading: 'Leitor não encontrado',
    body: 'Este link não aponta para um perfil do Biblibooks.' });
  const isPrivate = !!userPrefs(u).private_profile;
  const description = isPrivate
    ? `${u.name} (@${u.username}) está no Biblibooks. Perfil privado — siga para ver as publicações e estantes.`
    : trunc(`${u.name} (@${u.username}) no Biblibooks. ${u.bio || 'Veja o perfil, as estantes e as leituras.'}`, 220);
  return sharePage(req, res, {
    title: `${u.name} (@${u.username}) | Biblibooks`,
    description,
    image: base + '/og/biblibooks.png',
    imageAlt: `Perfil de ${u.name} no Biblibooks`,
    url: base + '/usuario/' + u.username,
    redirect: '/#/perfil/' + u.id,
    heading: u.name,
    body: `@${u.username} — abrindo o perfil no Biblibooks…` });
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    /* Links compartilháveis com prévia (WhatsApp/redes): /livro/... e
       /biblo/... servem HTML com Open Graph específico e levam quem
       clica para a tela certa do app. */
    const shareMatch = url.pathname.match(/^\/(livro|biblo|usuario)\/([^/]+)\/?$/);
    if (shareMatch) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Método não permitido.');
      }
      let param = '';
      try { param = decodeURIComponent(shareMatch[2]).toLowerCase(); } catch { param = ''; }
      return shareMatch[1] === 'livro'
        ? await shareBook(req, res, param)
        : shareMatch[1] === 'biblo'
          ? await shareBiblo(req, res, param)
          : await shareUser(req, res, param);
    }
    /* Imagens de prévia (1200x630): mesmo esquema dos ícones — no
       repositório viajam em base64 (public/og/<nome>.png.b64|.jpg.b64),
       a rota entrega a imagem de verdade, com cache longo. */
    const ogMatch = url.pathname.match(/^\/og\/([a-z0-9-]+)\.(png|jpg)$/);
    if (ogMatch) {
      const img = glbFile(path.join('og', ogMatch[1] + '.' + ogMatch[2]));
      if (!img) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Imagem não encontrada.'); }
      res.writeHead(200, { 'Content-Type': ogMatch[2] === 'png' ? MIME['.png'] : MIME['.jpg'],
        'Content-Length': img.length,
        'Cache-Control': 'public, max-age=604800' });
      return res.end(req.method === 'HEAD' ? undefined : img);
    }
    /* Arte da mensagem de Natal 2026 (aprovada pelo Kauan): mesmo
       esquema base64 dos demais binários do repositório. */
    if (url.pathname === '/natal-2026.webp') {
      const img = glbFile('natal-2026.webp');
      if (!img) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Imagem não encontrada.'); }
      res.writeHead(200, { 'Content-Type': MIME['.webp'], 'Content-Length': img.length,
        'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end(req.method === 'HEAD' ? undefined : img);
    }
    const modelMatch = url.pathname.match(/^\/models\/([a-z0-9-]+)\.glb$/);
    if (url.pathname === '/yumi.glb' || modelMatch) {
      const glb = modelMatch ? glbFile(path.join('models', modelMatch[1] + '.glb')) : yumiGlb();
      if (!glb) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Modelo não encontrado.'); }
      res.writeHead(200, { 'Content-Type': MIME['.glb'], 'Content-Length': glb.length,
        'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end(req.method === 'HEAD' ? undefined : glb);
    }
    /* Sons dos mascotes (áudios que o Kauan mandou, recortados e
       normalizados): mesmo esquema dos GLBs — no repositório viajam em
       base64 (public/sounds/<nome>.mp3.b64), a rota entrega o mp3. */
    const soundMatch = url.pathname.match(/^\/sounds\/([a-z0-9-]+)\.mp3$/);
    if (soundMatch) {
      const mp3 = glbFile(path.join('sounds', soundMatch[1] + '.mp3'));
      if (!mp3) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Som não encontrado.'); }
      res.writeHead(200, { 'Content-Type': MIME['.mp3'], 'Content-Length': mp3.length,
        'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end(req.method === 'HEAD' ? undefined : mp3);
    }
    /* Ícones do PWA (gerados da logo oficial): mesmo esquema dos GLBs —
       no repositório viajam em base64 (public/icons/<nome>.png.b64),
       a rota entrega o PNG de verdade. */
    const iconMatch = url.pathname.match(/^\/icons\/([a-z0-9-]+)\.png$/);
    if (iconMatch) {
      const png = glbFile(path.join('icons', iconMatch[1] + '.png'));
      if (!png) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Ícone não encontrado.'); }
      res.writeHead(200, { 'Content-Type': MIME['.png'], 'Content-Length': png.length,
        'Cache-Control': 'public, max-age=86400' });
      return res.end(req.method === 'HEAD' ? undefined : png);
    }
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
      // O service worker e o manifest também nunca ficam em cache HTTP:
      // é isso que garante que uma versão nova seja detectada na hora.
      /* v66: asset com ?v=<versão> nunca muda — cache eterno no
         aparelho. HTML/sw/manifest seguem no-store para a versão nova
         ser detectada; o resto revalida. */
      'Cache-Control': (ext === '.html' || url.pathname === '/sw.js'
        || url.pathname === '/manifest.webmanifest') ? 'no-store'
        : url.searchParams.has('v') ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      ...(url.pathname === '/sw.js' ? { 'Service-Worker-Allowed': '/' } : {}) });
    res.end(fs.readFileSync(full));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: 'Erro interno do servidor.' });
  }
});
initDb().then(() => {
  server.listen(PORT, () => { console.log(`Biblibooks rodando em http://localhost:${PORT}`);
    const mail = mailStatus();
    console.log(mail.configured ? `E-mail de recuperação: ativo (${mail.transport})` : 'E-mail de recuperação: NÃO configurado (aguardando RESEND_API_KEY+EMAIL_FROM ou SMTP_*)');
    prefetchPublicDomainTexts(); });
}).catch(err => {
  console.error('Falha ao inicializar o banco de dados:', err.message);
  if (USE_PG) console.error('Confira a variável DATABASE_URL (connection string do Supabase/Neon) no Render.');
  process.exit(1);
});
