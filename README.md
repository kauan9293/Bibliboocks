# Biblibooks 💙

**Seu universo literário em um só lugar.**

Plataforma literária completa: biblioteca pessoal com estantes, diário de leitura com mapa
emocional, catálogo com capas oficiais, comunidade, clubes de leitura, radar de lançamentos
e e-books gratuitos, conquistas, perfis de autores/editoras e painel administrativo.

Os clássicos em **domínio público** do catálogo (selo “Ler agora · domínio público”) têm o
**texto completo** para ler dentro do livro aberto: sumário de capítulos, leitura capítulo a
capítulo carregada sob demanda, tamanho de fonte ajustável e posição salva por usuário para
continuar de onde parou. Os textos vêm de fontes públicas (Project Gutenberg, Projecto
Adamastor, Faded Page, Internet Archive), são guardados no banco na primeira carga e, quando
a tradução em português ainda tem direitos do tradutor, entra o texto original com o idioma
sinalizado. Livros protegidos nunca têm o miolo servido.

## Aplicativo instalável e leitura offline (PWA)

O Biblibooks pode ser instalado na tela inicial do celular/computador
(manifest + ícones da logo oficial). O service worker usa rede primeiro
para o código do site, então uma versão nova chega sozinha — com aviso
discreto para atualizar — sem prender ninguém numa versão velha. Na tela
inicial, **Continuar lendo** retoma em um toque, na página salva, no modo
que a pessoa usa (folheio ou Kindle). Livros em domínio público podem ser
**baixados para ler offline** (botão na página do livro e nos modos de
leitura): os capítulos ficam guardados só naquele aparelho (IndexedDB),
com progresso, tamanho aproximado e opção de remover o download.

## Tecnologia

- **Node.js** + **Postgres permanente** (Supabase/Neon gratuitos, via `DATABASE_URL`)
  ou **SQLite** embutido (`node:sqlite`) para rodar local sem configurar nada
- Frontend em HTML/CSS/JS servido pelo próprio servidor, responsivo e em português
- Senhas com hash scrypt, sessão por cookie `httpOnly`

Requer **Node.js 22.5 ou mais novo** (recomendado: 24).

## Rodar no seu computador

```bash
cd biblibooks-app
npm start
```

Abra http://localhost:3000 — o catálogo inicial (28 livros com capas oficiais via Open Library)
e o Clube dos Encalhados são criados automaticamente. **A primeira conta cadastrada vira
administradora** da plataforma.

Variáveis de ambiente (veja `.env.example`):

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3000` | Porta do servidor |
| `DATABASE_URL` | *(vazia)* | Connection string do Postgres (Supabase/Neon). Se definida, é o banco usado |
| `DATABASE_PATH` | `./data/biblibooks.db` | Arquivo do banco SQLite (só sem `DATABASE_URL`) |

## Publicar grátis no Render (link público)

1. Crie uma conta gratuita em https://render.com (dá para entrar com o GitHub).
2. Suba esta pasta para um repositório no GitHub (público ou privado).
3. No Render, clique em **New → Web Service** e conecte o repositório.
4. Configure:
   - **Runtime:** Node
   - **Build Command:** `npm install --omit=dev`
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
5. Em **Environment**, adicione `NODE_VERSION` = `24`.
6. Clique em **Create Web Service**. Em poucos minutos você recebe um endereço público
   do tipo `https://biblibooks.onrender.com` para compartilhar com qualquer pessoa. 🎉

> ⚠️ **Atenção ao banco no plano gratuito:** sem `DATABASE_URL`, o Biblibooks usa um
> arquivo SQLite no disco temporário do Render — quando o serviço reinicia, contas e
> dados podem zerar. Para dados permanentes e gratuitos, conecte um Postgres do
> Supabase ou do Neon (passo a passo abaixo). 👇

## Banco permanente gratuito (Supabase ou Neon) — recomendado

O Biblibooks cria todas as tabelas e o catálogo inicial sozinho na primeira vez que
conecta no Postgres. Você só precisa colar a *connection string* no Render — **não
mande a senha para ninguém no chat; cole direto no painel do Render.**

### Opção A: Supabase (grátis)

1. Crie uma conta gratuita em https://supabase.com (dá para entrar com o GitHub).
2. Clique em **New project**, dê um nome (ex.: `biblibooks`), crie uma **senha do
   banco** (guarde essa senha) e escolha a região mais perto (ex.: São Paulo).
3. Espere o projeto ficar pronto e clique em **Connect** (no topo do painel).
4. Copie a **connection string** do tipo **URI** — prefira a do **Transaction pooler**
   (porta `6543`), que funciona melhor no plano gratuito do Render. Ela tem o formato
   `postgres://postgres.xxxx:SUA_SENHA@aws-0-....pooler.supabase.com:6543/postgres`.
   Troque `SUA_SENHA` pela senha do banco que você criou no passo 2.
5. No Render, abra o serviço **biblibooks** → **Environment** → **Add Environment
   Variable**: chave `DATABASE_URL`, valor = a connection string completa. Salve —
   o Render redeploya sozinho.
6. Abra o site e crie sua conta de novo (a primeira conta no banco novo vira
   administradora). Pronto: os dados agora ficam permanentes. 🎉

### Opção B: Neon (grátis)

1. Crie uma conta gratuita em https://neon.tech (dá para entrar com o GitHub).
2. Crie um projeto (ex.: `biblibooks`) e copie a **connection string** que ele mostra
   (formato `postgres://usuario:senha@ep-....aws.neon.tech/banco?sslmode=require`).
3. Cole no Render em **Environment** → `DATABASE_URL`, como no passo 5 acima.

> Observações:
> - A troca vale a partir do redeploy: contas criadas antes (no SQLite temporário)
>   não migram automaticamente — cadastre-se de novo no banco permanente.
> - Se a `DATABASE_URL` estiver errada, o site não sobe e o log do Render mostra
>   "Falha ao inicializar o banco de dados" — confira a senha e a string copiada.
> - Alternativas pagas continuam valendo: Render com disco persistente, Railway ou
>   Fly.io com volume, usando `DATABASE_PATH` (SQLite) em vez de `DATABASE_URL`.

## Estrutura

```
biblibooks-app/
├── server.js          # servidor HTTP + API REST + banco (Postgres/SQLite) + seed
├── public/
│   ├── index.html     # página principal
│   ├── styles.css     # identidade azul-marinho/celeste com estrelas e órbitas
│   └── app.js         # telas: início, explorar, biblioteca, diário, comunidade,
│                      # clubes, radar, universo, perfil, configurações, admin…
├── package.json
├── render.yaml        # deploy no Render (Blueprint)
├── .env.example
└── data/              # banco SQLite (criado ao rodar)
```

## O que já funciona

- Cadastro/login, perfil (leitor, autor, editora, influenciador), seguir leitores
- Catálogo com busca, filtro por gênero, capas oficiais (Open Library por ISBN),
  cadastro de livros novos, página do livro com resenhas e semelhantes, avisos de gatilhos
- Minha Biblioteca: estantes padrão (Quero ler, Lendo, Lidos, Favoritos, Quero reler,
  Em pausa, Abandonados), estantes personalizadas, estante 3D e Sorteador Literário
- Diário de leitura: progresso, avaliação de 0,5 a 5 estrelas, resenha, anotações privadas,
  emoções/mapa emocional, personagem/casal/momento favoritos e música
- Comunidade: publicações, resenhas, quotes, galeria de fãs, links clicáveis, curtidas,
  comentários, repostagens, itens salvos e denúncias
- Clubes de leitura (com o Clube dos Encalhados oficial), conversa interna e cronograma
- Radar literário: lançamentos, pré-vendas e e-books gratuitos
- Universo: conquistas/passaporte, estatísticas e resumo do mapa emocional
- Escritório do autor: ideias, projetos, tarefas e cronogramas
- Notificações, busca geral, backup da biblioteca (JSON), painel administrativo com moderação
- Mensagens privadas e chats em grupo (18+), salas de leitura com página atual, match literário
- Premiações, enquetes e batalhas de livros com votação
- Meu Amigo Literário: Catálogo Oficial de Biblos com foto (29 Biblos, 31 fotos; Yumi, a kitsune, é a mascote oficial), raridade (comum/raro/épico/lendário), busca/filtros, coleção, XP e níveis
- Museu literário, mapa literário, passaporte com carimbos por gênero/ano
- Enciclopédia colaborativa e catálogo colaborativo: solicitações, histórico de alterações,
  edições e importação de livros por ISBN (Open Library)
- Destaques patrocinados identificados e links de compra/afiliados identificados, com cliques
- Galeria de fãs com envio e moderação, estantes colaborativas com convites
- Retrospectiva anual, humor de leitura, calendário de atividades, central de itens salvos
- Oportunidades literárias, materiais extras de autores/editoras, central de suporte e comunicados
- Configurações completas: tema claro/escuro/automático, cor do tema (azul, roxo, verde,
  rosa, âmbar, grafite), tamanho da fonte, densidade, trocar de conta (com contas recentes
  no aparelho), editar perfil/@usuário/e-mail, trocar senha, privacidade (perfil privado,
  quem pode mandar mensagem), notificações por tipo, backup/exportação e excluir conta
- Segurança: bloqueios, filtros por faixa etária, privacidade detalhada, histórico de atividades
- Painel administrativo completo: filas de moderação (galeria, catálogo, suporte, verificações)

> Pagamentos de campanhas, e-mails oficiais e verificação de identidade estão como
> estrutura interna sinalizada na interface, sem integração externa por enquanto.

## Segurança

- Senhas nunca são guardadas em texto puro (hash scrypt com salt)
- Cookie de sessão `httpOnly` + `SameSite=Lax`; validação de entrada nas rotas
- Nenhum segredo no código; configuração só por variáveis de ambiente
