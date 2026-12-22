#!/usr/bin/env node
/* Biblibooks — exporta o banco inteiro para um arquivo JSON com timestamp.
   Uso:
     node scripts/backup.mjs                 # usa DATABASE_URL (Postgres)
                                             # ou o SQLite local, como o servidor
     node scripts/backup.mjs --out caminho.json
     node scripts/backup.mjs --include-sensitive
        # inclui também sessões e tokens de recuperação (credenciais vivas;
        # por padrão ficam fora — restaurar sem elas só pede novo login)
   O arquivo contém dados reais de usuários (inclusive hashes de senha):
   trate como segredo, guarde fora do repositório e nunca compartilhe. */
import fs from 'node:fs';
import path from 'node:path';
import { connect, listTables, tableColumns, tableDependencies, topoSort,
         quoteIdent, encodeValue, SENSITIVE_TABLES, APP_DIR } from './backup-lib.mjs';

const args = process.argv.slice(2);
const includeSensitive = args.includes('--include-sensitive');
const outIdx = args.indexOf('--out');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const outFile = outIdx >= 0 && args[outIdx + 1]
  ? path.resolve(args[outIdx + 1])
  : path.join(APP_DIR, 'backups', `biblibooks-${stamp}.json`);

const db = await connect();
try {
  const tables = await listTables(db);
  const order = topoSort(tables, await tableDependencies(db, tables));
  const data = {
    format: 'biblibooks-backup',
    version: 1,
    created_at: new Date().toISOString(),
    source: db.kind,
    includes_sensitive: includeSensitive,
    table_order: order,
    tables: {},
  };
  let total = 0;
  for (const table of order) {
    const columns = await tableColumns(db, table);
    const skipRows = SENSITIVE_TABLES.has(table) && !includeSensitive;
    const rows = skipRows ? []
      : (await db.query(`SELECT * FROM ${quoteIdent(table)}`))
          .map(row => Object.fromEntries(
            Object.entries(row).map(([k, v]) => [k, encodeValue(v)])));
    data.tables[table] = { columns, rows, rows_skipped: skipRows };
    total += rows.length;
    console.log(`${table}: ${rows.length} linha(s)${skipRows ? ' (linhas sensíveis fora do backup)' : ''}`);
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(data), { mode: 0o600 });
  const size = fs.statSync(outFile).size;
  console.log(`\nBackup pronto: ${outFile}`);
  console.log(`${order.length} tabelas, ${total} linhas, ${(size / 1024).toFixed(1)} KB (fonte: ${db.kind}).`);
  console.log('Guarde este arquivo como segredo: ele tem dados reais de usuários.');
} finally {
  await db.close();
}
