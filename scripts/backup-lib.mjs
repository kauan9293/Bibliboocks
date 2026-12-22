/* Biblibooks — núcleo compartilhado de backup/restauração.
   Funciona nos dois bancos do app: Postgres (DATABASE_URL, produção no
   Supabase) e SQLite local (DATABASE_PATH). O arquivo de backup é JSON
   com todas as tabelas, colunas e linhas, e pode ser restaurado em
   qualquer um dos dois. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
/* Sessões e tokens de recuperação são credenciais vivas: por padrão o
   backup guarda a estrutura dessas tabelas, mas NÃO as linhas.
   Restaurar sem elas só significa entrar de novo / pedir outro link. */
export const SENSITIVE_TABLES = new Set(['sessions', 'password_resets']);

export async function connect({ sqlitePath } = {}) {
  const url = process.env.DATABASE_URL || '';
  if (!sqlitePath && /^postgres(ql)?:\/\//.test(url)) {
    const { default: pg } = await import('pg');
    const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const client = new pg.Client({
      connectionString: url,
      ssl: process.env.DATABASE_SSL === 'disable' || isLocal
        ? false : { rejectUnauthorized: false },
    });
    await client.connect();
    return {
      kind: 'postgres',
      async query(sql, params = []) {
        const r = await client.query(sql, params);
        return r.rows;
      },
      async close() { await client.end(); },
    };
  }
  const { DatabaseSync } = await import('node:sqlite');
  const file = sqlitePath || process.env.DATABASE_PATH
    || path.join(APP_DIR, 'data', 'biblibooks.db');
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  return {
    kind: 'sqlite',
    file,
    async query(sql, params = []) {
      const stmt = db.prepare(sql);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql)) return stmt.all(...params);
      stmt.run(...params);
      return [];
    },
    async close() { db.close(); },
  };
}

export async function listTables(db) {
  if (db.kind === 'postgres') {
    const rows = await db.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`);
    return rows.map(r => r.table_name);
  }
  const rows = await db.query(
    `SELECT name FROM sqlite_master WHERE type='table'
     AND name NOT LIKE 'sqlite_%' ORDER BY name`);
  return rows.map(r => r.name);
}

export async function tableColumns(db, table) {
  if (db.kind === 'postgres') {
    const cols = await db.query(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position`, [table]);
    const pks = await db.query(
      `SELECT a.attname AS column_name FROM pg_index i
       JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey)
       WHERE i.indrelid=$1::regclass AND i.indisprimary`, [table]);
    const pkSet = new Set(pks.map(r => r.column_name));
    return cols.map(c => ({ name: c.column_name, type: c.data_type,
      notnull: c.is_nullable === 'NO', pk: pkSet.has(c.column_name) }));
  }
  const cols = await db.query(`PRAGMA table_info(${quoteIdent(table)})`);
  return cols.map(c => ({ name: c.name, type: c.type || 'TEXT',
    notnull: !!c.notnull, pk: c.pk > 0 }));
}

/* Dependências de chave estrangeira: tabela -> tabelas que ela referencia. */
export async function tableDependencies(db, tables) {
  const deps = new Map(tables.map(t => [t, new Set()]));
  if (db.kind === 'postgres') {
    const rows = await db.query(
      `SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent
       FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace`);
    for (const r of rows) {
      const child = r.child.replace(/^"|"$/g, ''), parent = r.parent.replace(/^"|"$/g, '');
      if (deps.has(child) && deps.has(parent) && child !== parent) deps.get(child).add(parent);
    }
  } else {
    for (const t of tables) {
      const rows = await db.query(`PRAGMA foreign_key_list(${quoteIdent(t)})`);
      for (const r of rows) if (deps.has(r.table) && r.table !== t) deps.get(t).add(r.table);
    }
  }
  return deps;
}

/* Ordem segura p/ inserir (pais antes dos filhos); apagar é o inverso. */
export function topoSort(tables, deps) {
  const out = [], done = new Set(), visiting = new Set();
  const visit = t => {
    if (done.has(t) || visiting.has(t)) return;
    visiting.add(t);
    for (const parent of deps.get(t) || []) visit(parent);
    visiting.delete(t); done.add(t); out.push(t);
  };
  for (const t of tables) visit(t);
  return out;
}

export function quoteIdent(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

export function encodeValue(v) {
  if (v instanceof Date) return { __bb: 'date', value: v.toISOString() };
  if (Buffer.isBuffer(v)) return { __bb: 'buffer', value: v.toString('base64') };
  if (typeof v === 'bigint') return { __bb: 'bigint', value: String(v) };
  return v;
}
export function decodeValue(v) {
  if (v && typeof v === 'object' && v.__bb) {
    if (v.__bb === 'date') return v.value;
    if (v.__bb === 'buffer') return Buffer.from(v.value, 'base64');
    if (v.__bb === 'bigint') return Number(v.value);
  }
  return v;
}

/* Tipo genérico p/ recriar uma tabela que ainda não existe no destino
   (ex.: restaurar num banco limpo, sem subir o servidor antes). */
export function genericType(type, targetKind) {
  const t = String(type || '').toLowerCase();
  if (/int|serial/.test(t)) return targetKind === 'postgres' ? 'BIGINT' : 'INTEGER';
  if (/real|double|numeric|decimal|float/.test(t))
    return targetKind === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
  if (/bool/.test(t)) return targetKind === 'postgres' ? 'BOOLEAN' : 'INTEGER';
  return 'TEXT';
}
