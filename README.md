# Biblibooks 💙

**Seu universo literário em um só lugar.**

Plataforma literária completa: biblioteca pessoal com estantes, diário de leitura com mapa
emocional, catálogo com capas oficiais, comunidade, clubes de leitura, radar de lançamentos
e e-books gratuitos, conquistas, perfis de autores/editoras e painel administrativo.

## Tecnologia

- **Node.js puro** (sem dependências, sem build) + **SQLite** embutido (`node:sqlite`)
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
| `DATABASE_PATH` | `./data/biblibooks.db` | Arquivo do banco SQLite |

## Publicar grátis no Render (link público)

1. Crie uma conta gratuita em https://render.com (dá para entrar com o GitHub).
2. Suba esta pasta para um repositório no GitHub (público ou privado).
3. No Render, clique em **New → Web Service** e conecte o repositório.
4. Configure:
   - **Runtime:** Node
   - **Build Command:** *(deixe vazio ou `echo ok` — não há build)*
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
5. Em **Environment**, adicione `NODE_VERSION` = `24`.
6. Clique em **Create Web Service**. Em poucos minutos você recebe um endereço público
   do tipo `https://biblibooks.onrender.com` para compartilhar com qualquer pessoa. 🎉

> ⚠️ **Atenção ao banco no plano gratuito:** o disco do plano free do Render é temporário —
> quando o serviço reinicia, o arquivo SQLite volta ao estado inicial (catálogo semeado de novo,
> contas e dados apagados). Para uso de verdade com dados permanentes, use uma destas opções:
>
> - **Render com disco persistente** (plano pago a partir de ~US$ 7/mês): adicione um *Persistent
>   Disk* montado em `/data` e defina `DATABASE_PATH=/data/biblibooks.db`.
> - **Railway** (https://railway.app): crie um projeto a partir do repositório, adicione um
>   *Volume* montado em `/data` e defina `DATABASE_PATH=/data/biblibooks.db`.
> - **Fly.io** (https://fly.io): `fly launch`, crie um volume (`fly volumes create data`) e
>   monte em `/data`, com `DATABASE_PATH=/data/biblibooks.db`.
>
> O arquivo `render.yaml` incluído já deixa o serviço configurado para o Render
> (New → Blueprint, apontando para o repositório).

## Estrutura

```
biblibooks-app/
├── server.js          # servidor HTTP + API REST + banco SQLite + seed do catálogo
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
- Meu Amigo Literário: companheiros com raridade (comum/raro/épico/lendário), XP e níveis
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
