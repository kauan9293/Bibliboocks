#!/usr/bin/env node
/* Biblibooks — restaura um backup JSON (scripts/backup.mjs) num banco.
   Uso:
     node scripts/restore.mjs backups/biblibooks-AAAAMMDD-HHMMSS.json
     node scripts/restore.mjs <arquivo> --sqlite caminho/novo.db
     DATABASE_URL=postgres://... node scripts/restore.mjs <arquivo> [--force]
   O destino é o DATABASE_URL (Postgres) ou o SQLite local, igual ao
   servidor — confira a variável ANTES de rodar. Se o destino já tiver
   dados nas tabelas do backup, a restauração para; --force apaga as
   linhas dessas tabelas e substitui pelo backup (transação única:
   ou restaura tudo, ou nada). */
import fs from 'node:fs';
import { connect, listTables, tableColumns, quoteIdent, decodeValue,
         genericType } from './backup-lib.mjs';

const args = process.argv.slice(2);
const force = args.includes('--force');
const sqliteIdx = args.indexOf('--sqlite');
const sqlitePath = sqliteIdx >= 0 ? args[sqliteIdx + 1] : undefined;
const file = args.find((a, i) => !a.startsWith('--')
  && !(sqliteIdx >= 0 && i === sqliteIdx + 1));
if (!file) {
  console.error('Uso: node scripts/restore.mjs <arquivo-de-backup.json> [--sqlite caminho.db] [--force]');
  process.exit(1);
}
const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (backup.format !== 'biblibooks-backup' || !backup.tables) {
  console.error('Arquivo não é um backup do Biblibooks.');
  process.exit(1);
}
const order = (backup.table_order || Object.keys(backup.tables))
  .filter(t => backup.tables[t]);

const db = await connect({ sqlitePath });
try {
  console.log(`Destino: ${db.kind}${db.file ? ' (' + db.file + ')' : ''} · backup de ${backup.created_at} (fonte: ${backup.source})`);
  const existing = new Set(await listTables(db));
  const nonEmpty = [];
  for (const table of order) {
    if (!existing.has(table)) continue;
    const [{ c }] = await db.query(
      `SELECT COUNT(*) AS c FROM ${quoteIdent(table)}`);
    if (Number(c) > 0) nonEmpty.push(`${table} (${c})`);
  }
  if (nonEmpty.length && !force) {
    console.error('O banco de destino já tem dados em: ' + nonEmpty.join(', '));
    console.error('Nada foi alterado. Use --force para substituir pelo backup.');
    process.exit(1);
  }

  if (db.kind === 'sqlite') await db.query('PRAGMA foreign_keys=OFF');
  await db.query('BEGIN');
  try {
    if (db.kind === 'postgres') {
      // se o papel permitir, desliga gatilhos/FK na transação; senão a
      // ordem pai->filho do backup já mantém as referências válidas
      try { await db.query('SET LOCAL session_replication_role = replica'); } catch {}
    }
    if (force) {
      for (const table of [...order].reverse())
        if (existing.has(table)) await db.query(`DELETE FROM ${quoteIdent(table)}`);
    }
    for (const table of order) {
      const { columns, rows } = backup.tables[table];
      if (!existing.has(table)) {
        const pk = columns.filter(c => c.pk).map(c => quoteIdent(c.name));
        const defs = columns.map(c =>
          `${quoteIdent(c.name)} ${genericType(c.type, db.kind)}${c.notnull && !c.pk ? ' NOT NULL' : ''}`);
        if (pk.length) defs.push(`PRIMARY KEY (${pk.join(', ')})`);
        await db.query(`CREATE TABLE ${quoteIdent(table)} (${defs.join(', ')})`);
        existing.add(table);
      }
      if (!rows.length) continue;
      const targetCols = new Set((await tableColumns(db, table)).map(c => c.name));
      const cols = columns.map(c => c.name).filter(n => targetCols.has(n));
      const placeholders = cols.map((_, i) =>
        db.kind === 'postgres' ? '$' + (i + 1) : '?').join(', ');
      const sql = `INSERT INTO ${quoteIdent(table)} (${cols.map(quoteIdent).join(', ')}) VALUES (${placeholders})`;
      for (const row of rows)
        await db.query(sql, cols.map(c => decodeValue(row[c] ?? null)));
    }
    if (db.kind === 'postgres') {
      for (const table of order) {
        const cols = backup.tables[table].columns;
        if (!cols.some(c => c.name === 'id')) continue;
        try {
          await db.query(
            `SELECT setval(pg_get_serial_sequence($1, 'id'),
                           COALESCE((SELECT MAX(id) FROM ${quoteIdent(table)}), 1))`,
            [table]);
        } catch { /* tabela sem sequência: nada a ajustar */ }
      }
    }
    await db.query('COMMIT');
  } catch (e) {
    try { await db.query('ROLLBACK'); } catch {}
    throw e;
  }

  let total = 0, ok = true;
  for (const table of order) {
    const expected = backup.tables[table].rows.length;
    const [{ c }] = await db.query(`SELECT COUNT(*) AS c FROM ${quoteIdent(table)}`);
    const got = Number(c);
    total += got;
    if (got !== expected) ok = false;
    console.log(`${table}: ${got} linha(s)${got === expected ? '' : ' (esperado ' + expected + ')'}`);
  }
  console.log(`\nRestauração ${ok ? 'conferida' : 'com divergência'}: ${order.length} tabelas, ${total} linhas.`);
  if (!ok) process.exit(1);
} finally {
  await db.close();
}
