# Backup e restauração do Biblibooks

O banco de produção é o Postgres do Supabase (via `DATABASE_URL` no Render).
Estes scripts exportam **todas as tabelas** para um arquivo JSON e restauram
esse arquivo em outro banco (Postgres ou SQLite), sem depender de ferramenta
externa — só Node e o `pg` que o app já usa.

> **O arquivo de backup é segredo.** Ele contém dados reais de usuários,
> inclusive hashes de senha. Nunca commite no repositório, nunca mande por
> chat/e-mail sem criptografia e guarde em lugar privado. A pasta `backups/`
> já está no `.gitignore`.
>
> Por segurança, as linhas de `sessions` e `password_resets` (credenciais
> vivas) ficam **fora** do backup por padrão — a estrutura das tabelas vai,
> as linhas não. Restaurar sem elas só significa que todo mundo entra de
> novo e links de recuperação pendentes deixam de valer. Para incluir mesmo
> assim: `node scripts/backup.mjs --include-sensitive`.

## Fazer backup

Com a connection string do Supabase (a mesma do Render — pegue no painel do
Supabase em **Connect**, ou copie do Render em **Environment**; não cole a
senha em chat nem em arquivo versionado):

```bash
cd biblibooks-app
DATABASE_URL='postgres://...' node scripts/backup.mjs
# -> backups/biblibooks-AAAAMMDD-HHMMSS.json  (permissão 600)
```

Sem `DATABASE_URL`, o script exporta o SQLite local (`DATABASE_PATH` ou
`data/biblibooks.db`), igual ao servidor. Para escolher o destino:
`node scripts/backup.mjs --out /caminho/seguro/biblibooks.json`.

O comando imprime a contagem de linhas por tabela — confira se faz sentido
(ex.: `users`, `books`, `library`) antes de guardar.

## Restaurar

**Confira o destino antes**: a restauração usa `DATABASE_URL` (Postgres) ou
o SQLite local. Se o destino já tiver dados nas tabelas do backup, ela para
sem alterar nada; `--force` substitui o conteúdo pelo backup, numa transação
única (ou restaura tudo, ou nada). No fim, ela confere a contagem de cada
tabela contra o arquivo.

```bash
# Restaurar num SQLite novo, para conferir (não toca produção):
node scripts/restore.mjs backups/biblibooks-AAAAMMDD-HHMMSS.json --sqlite /tmp/conferencia.db

# Restaurar de verdade no Postgres (ex.: banco novo no Supabase):
DATABASE_URL='postgres://...' node scripts/restore.mjs backups/biblibooks-AAAAMMDD-HHMMSS.json

# Substituir um banco que já tem dados (cuidado!):
DATABASE_URL='postgres://...' node scripts/restore.mjs backups/arquivo.json --force
```

O destino pode ser um banco limpo: as tabelas que ainda não existirem são
criadas a partir do backup. Se o servidor já tiver subido uma vez no banco
novo (ele cria o esquema completo no boot), a restauração usa as tabelas
existentes. Depois de restaurar no Postgres, as sequências de `id` são
ajustadas para os próximos cadastros não colidirem.

### Teste de restauração (faça de vez em quando)

Backup que nunca foi restaurado é só uma esperança. Teste assim, sem tocar
produção:

```bash
DATABASE_URL='postgres://...' node scripts/backup.mjs
node scripts/restore.mjs backups/biblibooks-*.json --sqlite /tmp/teste-restauracao.db
DATABASE_PATH=/tmp/teste-restauracao.db PORT=3100 node server.js
# abra http://localhost:3100 e entre com uma conta conhecida
```

## Onde guardar e com que frequência

- **Frequência sugerida:** semanal enquanto a base é pequena; diário quando
  houver leitores ativos todo dia. Guarde pelo menos as últimas 4 cópias.
- **Onde:** fora do servidor e fora do repositório — por exemplo uma pasta
  privada no Google Drive, um HD externo, ou os dois. Se for para a nuvem,
  prefira criptografar antes (ex.: `openssl enc -aes-256-cbc -pbkdf2` com
  uma senha guardada em gerenciador de senhas).
- **Confira também o painel do Supabase** (Database → Backups): dependendo
  do plano, pode haver backups automáticos da plataforma. Eles complementam,
  mas não substituem, uma cópia sua fora do Supabase.

## Backup automático (preparado, aguardando ativação)

`docs/backup-workflow.example.yml` é um workflow do GitHub Actions pronto,
mas **desativado** (está fora de `.github/workflows/` de propósito). Ele roda
o backup toda semana, criptografa o arquivo com uma senha e guarda como
artefato da execução. Para ativar, o dono do repositório precisa:

1. No GitHub, em **Settings → Secrets and variables → Actions**, criar dois
   segredos: `DATABASE_URL` (a connection string do Supabase) e
   `BACKUP_PASSPHRASE` (uma senha forte só para os backups, guardada também
   num gerenciador de senhas — sem ela o arquivo criptografado não abre).
2. Mover o arquivo para `.github/workflows/backup.yml` e fazer commit.
3. Rodar uma vez na mão (aba **Actions → Backup semanal → Run workflow**) e
   conferir o artefato; depois ele roda sozinho toda segunda-feira.

Atenção: artefatos do GitHub expiram (o exemplo usa 30 dias) e, num
repositório público, não devem guardar dado sensível sem criptografia — por
isso o workflow criptografa antes de subir. Para retenção longa, baixe o
artefato de tempos em tempos para o seu armazenamento privado.
