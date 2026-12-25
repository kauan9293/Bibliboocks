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

## Rolagem estável — a tela não sobe mais sozinha (v85)

Correção do bug "ao rolar a tela para baixo, ela sobe sozinha": toda
re-renderização terminava rolando ao topo (e, com a rolagem suave do
CSS, a página deslizava para cima sozinha após curtir, comentar,
seguir, aprovar ou reconectar). Agora re-renderizar a **mesma tela**
preserva a posição de rolagem; só trocar de tela de verdade começa no
topo, de forma instantânea. Pollings (notificações, chat, quem está
online) nunca mexem na rolagem, imagens têm altura reservada e o
navegador segura a posição quando conteúdo entra depois
(scroll anchoring). Chat continua abrindo na última mensagem e o
comunicado destacado continua rolando até o item.

## Crédito do criador no rodapé de todas as páginas (v84)

O rodapé global, no fim do conteúdo de todas as telas, traz o crédito
**"Biblibooks — desenvolvido por Kauan Lima · @kauan_.lds"**, com o @
clicável para o Instagram. O rodapé fica no fluxo da página (aparece ao
rolar até o fim, nunca flutuando por cima) e some apenas onde atrapalharia:
leitura imersiva/Kindle, livro/Biblo em 360° em tela cheia, mensagem de
Natal e conversa aberta do chat (privado ou do clube).

## Quem está online no Painel ADM (v82)

O Painel ADM mostra **quem está online agora**: contagem e lista com foto,
nome, @usuário, selo de admin quando for e há quanto tempo a pessoa foi
vista ("agora", "há 2 min"), atualizando sozinha a cada 30 segundos enquanto
o painel está aberto. Online é quem mandou sinal de vida nos **últimos
3 minutos** — o sinal aproveita o polling de notificações que já existe
(aba visível) e grava no banco no máximo uma vez por minuto por pessoa, sem
pesar. Só administradores veem a lista (rota protegida no servidor);
visitante deslogado não entra, e nenhum IP, localização, aparelho ou página
visitada é mostrado. O último acesso nunca aparece em perfil, busca ou
`/me` para usuário comum.

## Comunicado que avisa todo mundo + comentário direto (v81)

Publicar um **comunicado oficial** no Painel ADM agora notifica todos os
usuários cadastrados na mesma hora (menos quem publicou e quem desligou as
notificações de sistema): aviso na tela para quem está com o site aberto,
notificação na barra do PC/celular para quem ativou e item não lido na central
de notificações, com link que abre o comunicado destacado na Central de
Suporte. O painel confirma quantas pessoas receberam, e clique duplo não
duplica o comunicado nem o aviso.

**Comentário em publicação do feed entra direto**, sem aprovação, visível para
todos na hora, e o autor da publicação é notificado. Comentários antigos que
estavam presos na fila foram aprovados na subida da v81. A moderação continua
depois: dá para denunciar comentário e o admin pode apagar. As outras
aprovações (livro, clube, Radar, galeria, resenha…) não mudaram, e no feed
continua publicando só a equipe.

## Mensagem animada de Natal (v80)

Em **24 e 25 de dezembro de 2026** (data de São Paulo), ao abrir o site aparece
uma vez por pessoa a tela natalina aprovada pelo Kauan: a Yumi de gorro e
cachecol sobre um livro gigante na biblioteca decorada, neve caindo, brilhos
piscando e o botão **“Começar a ler”** fechando (também fecha no X e no Esc).
Fechar guarda no aparelho e, logado, nas preferências da conta — não reaparece
para a mesma pessoa. Fora dessas datas nunca aparece sozinha; o parâmetro
`?natal=1` força a prévia para conferir a qualquer momento. Quem prefere menos
movimento (`prefers-reduced-motion`) vê a mensagem sem neve nem zoom. A arte
otimizada (`public/natal-2026.webp`, ~135 KB) viaja no repositório em base64
(`.b64`), como os demais binários, e é servida pelo próprio site.

## Editar tropes e gatilhos no painel ADM (v79)

Em **Administração → Tropes e gatilhos**, administradores editam o **nome** e a
**descrição** de qualquer trope ou gatilho do catálogo (lista pesquisável, com
contagem de livros e botão **Editar** em cada um). A mudança vale na hora em
todo o site — cartões de seleção, página da trope/gatilho, página do livro,
busca e pesquisa combinada. O **endereço (slug) não muda** ao renomear, para
não quebrar links já compartilhados, e vínculos com livros, favoritos e
preferências de ocultação ficam intactos. Só admin edita (regra no servidor);
nome duplicado no mesmo catálogo é recusado sem diferenciar maiúsculas/acentos,
e reiniciar o servidor não reverte o texto editado ao original do seed.

## Clubes de Leitura completos (v78)

Cada clube (`#/clubes`, página interna em `#/clubes/<id>`) tem abas de **Visão
geral** (apresentação, descrição, regras e leitura atual), **Conversa**,
**Leituras**, **Participantes**, **Cronograma** e **Votações**. Clube pode ser
**público** (entrada direta) ou **privado** (entrada só com aprovação de admin
do clube); criar clube pede nome, descrição, regras e privacidade, e clube novo
de usuário comum continua nascendo aguardando aprovação da plataforma.
Visitante só vê o básico de clube público; clube privado nem aparece para
visitante e, para logado não-membro, só o básico — chat, leituras, cronograma,
votações e participantes do privado são fechados também pela API. No público,
logado não-membro lê leituras/cronograma/votações/participantes, mas a
**conversa é só de membros** (e do admin da plataforma moderando).

Papéis no clube: **criador** (nunca removido, rebaixado nem sai do próprio
clube), **admin do clube** (edita informações/regras, aprova entradas, gerencia
papéis e participantes, leituras, cronograma e votações, e vê a participação
geral), **moderador** (fixa mensagens, exclui mensagens e publica comunicados)
e **membro**. Admin da plataforma modera qualquer clube sem precisar ser membro.

A conversa é **só de texto** — o servidor recusa fotos, vídeos, arquivos e
GIFs — com respostas a mensagem específica, reações com emoji, mensagens
fixadas, comunicados oficiais destacados, livro do catálogo compartilhado como
cartão, spoiler oculto que revela ao tocar, denúncia (admins do clube e equipe
avisados) e exclusão pelo autor, moderadores/admins do clube ou equipe.
Nome, selos de perfil e papel no clube aparecem ao lado de cada mensagem.
Atualização por **polling curto (5s)** com poucas consultas agrupadas,
deduplicando por id; o envio trava o botão e usa `client_msg_id` idempotente
no servidor, então clique duplo/retry não duplica mensagem.

A **biblioteca coletiva** tem leitura atual (uma por vez; a anterior vira
histórico), próximas leituras programadas com data e já lidos, sempre com
livros do catálogo geral e remoção só por admin do clube. Cada livro tem área
própria no clube com informações, progresso dos participantes, cronograma e
discussão ligada. O **progresso individual** (páginas e/ou capítulos, status
não iniciado/lendo/concluído e porcentagem calculada) só é editado pela própria
pessoa e fica registrado em histórico; admins veem média, quantos concluíram e
a lista por participante. O **cronograma por leitura** guarda início/prazo,
metas semanais com faixa de capítulos ou páginas, datas de discussão,
encontros virtuais (data/hora + link http/https opcional) e discussão final
com proteção anti-spoiler.

Nas **votações**, admins do clube criam e encerram; as opções podem ser texto
ou livros do catálogo. Regra do voto: **um voto por membro, pode trocar
enquanto estiver aberta, com resultado parcial visível** para quem pode ver as
votações; encerrada não aceita voto e o livro vencedor vira **próxima leitura
programada** com um toque do admin. Clubes, membros, mensagens e a leitura
atual que já existiam foram migrados sem apagar nada.

## Radar Literário em calendário com aprovação (v77)

O Radar (`#/radar`) virou um **calendário mensal clicável**: mês anterior/próximo,
voltar para hoje, dias com itens marcados (pontinhos + quantidade) e toque no dia
para ver os itens dele, com filtro por categoria — **lançamento, pré-venda,
e-book gratuito, lançamento futuro e evento literário** (ícones monocromáticos).

**Ninguém publica direto** (nem admin): autores, editoras e influenciadores
(regra que já valia; admin sempre pode enviar) preenchem o formulário completo —
nome do livro/evento, capa por URL ou enviada do aparelho, autor/organizador,
editora/assessoria opcional, categoria, data, sinopse, link de compra/acesso e
material de divulgação opcional — e o envio nasce **aguardando aprovação**.
A equipe aprova/recusa no painel (aba do Radar ou fila geral, inclusive
“Aprovar tudo”), o responsável recebe o retorno por notificação interna (com
motivo opcional) e o item aprovado entra no calendário na data. Quem enviou vê
os próprios envios e o estado de cada um em “Meus envios ao Radar”.

No **painel administrativo**, a área do Radar tem abas de pendentes, aprovadas
(agrupadas por mês, a lista de publicações do calendário), recusadas e
canceladas, com editar, cancelar item aprovado (sai do calendário sem apagar o
histórico), excluir e o **histórico de decisões** (quem aprovou/recusou/editou/
cancelou e quando, tabela `radar_history`). O servidor impõe a visibilidade:
pendente/recusado/cancelado não aparece para usuário comum nem visitante, nem
pela API do calendário; o mês inteiro vem numa consulta só.

Itens antigos do Radar foram migrados sem apagar nada: categoria fora da lista
(ex.: “promoção” ou vazia) virou “lançamento”, “evento” virou “evento
literário” e data vazia/inválida virou a data de criação do item.

## Galeria Literária e de Fãs integrada ao livro (v76)

A galeria (`#/galeria`) mostra a grade de ilustrações **sem o nome de quem
publicou**: ficam o título do livro, o autor (com os selos do autor quando ele
tem perfil de autor/editora/influenciador/parceiro com o mesmo nome) e os
**créditos obrigatórios do ilustrador/artista**. Ao enviar, a pessoa vincula a
ilustração a um livro existente do catálogo (busca + seletor, validado no
servidor) e informa os créditos; ilustrações antigas sem vínculo continuam na
galeria geral. A ilustração aprovada aparece automaticamente na galeria **e**
na seção “Ilustrações de fãs” da página daquele livro, sem cadastrar duas
vezes. Tocar numa ilustração (na galeria ou no livro) abre a visualização
ampliada com imagem, livro, autor, créditos, sinopse, gênero e tropes, com
link para a página do livro; fecha no toque, no X e no Esc. A moderação segue
valendo no servidor: pendente/recusada só aparece para quem enviou e para
admin — nem pela API — e o payload público da galeria e do livro não leva
quem publicou.

## Tropes, gatilhos, busca inteligente e pesquisa combinada (v75)

Catálogo padronizado de **tropes** (Enemies to Lovers, Fake Dating, Slow Burn,
Grumpy x Sunshine, Toque nela e morra e mais) e de **gatilhos/avisos de
conteúdo** (violência doméstica, luto, automutilação e mais), cada um com
descrição em português, contagem real de livros e página própria
(`#/trope/<slug>` e `#/gatilho/<slug>`, índice em `#/tropes`) com mais
populares, lançamentos recentes, nacionais e filtros por gênero, páginas e
avaliação. Cada livro pode ter várias tropes e vários gatilhos, escolhidos no
cadastro e na edição a partir do catálogo (busca + chips, sem texto livre
duplicando); quem cadastrou o livro e administradores editam, com a regra
imposta no servidor. A classificação indicativa (Livre/10/12/14/16/18 ou texto
curto validado) e a nacionalidade do autor(a) também são editáveis.

Autores e editoras podem **sugerir** novas tropes/gatilhos: a sugestão fica
pendente, invisível para leitores e não vinculável a livros, até um
administrador aprovar na fila do painel (o solicitante é avisado). Favoritar
uma trope gera notificação interna quando um livro novo entra nela.

Em **Configurações → Preferências de conteúdo**, cada pessoa escolhe gatilhos
para ocultar (com a contagem “X conteúdos selecionados para ocultação”): os
livros somem da busca, do Explorar e das recomendações só para ela — a
preferência é privada e filtrada no servidor. A página direta do livro
continua acessível, com os avisos recolhidos e opção de mostrar.

A **busca** agrupa Livros / Tropes / Gatilhos / Autores (com contagens) e a
pesquisa combinada **“Encontre sua próxima leitura”** (`#/descobrir`, acessível
do Explorar e da busca) combina tropes desejadas (o livro precisa ter todas),
gatilhos a evitar, gênero, nacionalidade e faixa de páginas. Ao importar por
ISBN/ASIN/escaneamento (ou cadastrar) um livro com sinopse, o site sugere
tropes/gatilhos por **regras locais de palavras-chave PT/EN** sobre a sinopse,
rotulado “sugestão automática — confirme antes de valer”: nada é vinculado sem
confirmação, e sem sinopse não há sugestão.

Migração do campo livre antigo “Avisos de gatilhos”: cada item que casa com o
catálogo (ex.: “violência” → Violência física) vira vínculo e sai do texto; o
que não casa continua preservado e exibido como “outros avisos (texto livre
antigo)” na página do livro. Nenhuma trope/gatilho foi inventado para os
livros existentes — só os avisos que já estavam no texto livre foram
padronizados. A nacionalidade dos clássicos do catálogo inicial foi
preenchida com o dado factual conhecido (só onde estava vazia).

## Seguidores e seguindo (v70)

No perfil (próprio ou de outra pessoa), os números **“X seguidores”** e
**“seguindo Y”** são tocáveis e abrem a lista com abas **Seguidores |
Seguindo**, busca por nome/@, foto, nome, @usuário e selo de admin.
Em cada pessoa dá para abrir o perfil, seguir/deixar de seguir (seguir
de volta) e mandar mensagem — ou “Seguir para conversar”, seguindo a
regra atual de só iniciar conversa com quem segue. A lista respeita a
privacidade: perfil privado só expõe seguidores/seguindo para o dono,
admin ou quem já segue, e bloqueios ocultam a pessoa da lista. O
endpoint (`GET /api/users/:id/followers` e `/following`) devolve só
dados públicos.

## Mais clássicos em português + recomendação por tempo e humor

O catálogo tem **36 livros, 20 com texto completo em domínio público**
(selo “Ler agora · domínio público”). Na v60 entraram 8 clássicos
brasileiros com o texto integral em português, importado no boot por
migração idempotente por ISBN (rodar de novo não duplica nem apaga
dados de usuários): **Quincas Borba**, **Helena** e **Papéis Avulsos**
(Machado de Assis), **Senhora** e **O Guarani** (José de Alencar),
**A Moreninha** (Joaquim Manuel de Macedo), **O Cortiço** (Aluísio
Azevedo, classificado 18+ com avisos de conteúdo) e **Triste Fim de
Policarpo Quaresma** (Lima Barreto). Fontes verificadas: Project
Gutenberg e Wikisource em português, com a grafia da edição-fonte
(ortografia de época). Os textos viajam no repositório em
`textos/<obra>.json.gz.b64` (gzip+base64, como os GLBs/ícones, porque
o push só aceita texto) e o servidor os importa para
`book_texts`/`book_chapters` preservando capítulos e títulos — sumário,
posição salva, folheio, modo Kindle e baixar offline funcionam igual
aos demais clássicos.

Na tela inicial e em Explorar, o módulo **“Quanto tempo você tem?”**
recomenda por tempo (5/10/20/30+ min) e humor (leve, emocionante,
engraçado, profundo, aventura): sugere capítulos reais que cabem no
tempo, com estimativa pela contagem de caracteres de cada capítulo
(≈200 palavras/min), e um toque abre direto naquele capítulo, no modo
de leitura que a pessoa usa. Também mostra o livro inteiro para
continuar depois, com o tempo total estimado.

## Biblos: missões de leitura

Em **Meu Amigo Literário** (`#/amigo`), ver e girar qualquer Biblo é livre
para todo mundo. Desbloquear libera **escolher o Biblo como companheiro
ativo** (e o selo de desbloqueado na coleção):

- **Yumi, Mochi, Onyx e Stellaryth** (os com modelo 3D real) já vêm
  desbloqueados desde o início e nunca são tomados de quem já os usa.
  Quem já tinha conquistado qualquer Biblo no sorteio antigo mantém.
- Os outros **25 Biblos** desbloqueiam na ordem do catálogo conforme os
  **capítulos de clássicos em domínio público concluídos** nos leitores
  (folheio ou Kindle): 1, 2, 4, 6, 9, 12, 16, 20, 25, 30, 36, 42, 49, 56,
  64, 72, 81, 90, 100, 110, 121, 132, 144, 156 e 169 capítulos no total.
- Capítulo conta **uma única vez** por usuário (reler não soma): é preciso
  chegar ao fim dele e avançar para o próximo (o último capítulo conta ao
  chegar ao fim do livro). Pular pelo sumário não conta os capítulos
  pulados. O progresso anterior à novidade foi aproveitado uma vez —
  capítulos antes da posição salva e livros em domínio público concluídos
  no diário já contavam, para ninguém começar do zero.
- Na tela do amigo aparecem capítulos lidos, a próxima missão com barra de
  progresso e, em cada cartão bloqueado, o cadeado discreto com quantos
  capítulos faltam. Ao concluir o capítulo que completa uma missão, um
  aviso discreto aparece durante a leitura.

## Biblos sem 3D: fotos refeitas em alta qualidade (v63)

Os **25 Biblos que ainda não têm modelo 3D real** (todos menos Yumi,
Mochi, Onyx e Stellaryth) ganharam foto nova: recorte limpo sem fundo,
**896×896 WebP transparente** (~35–117 KB cada), enquadramento
consistente na grade, no giro solto e no avatar circular. A fonte foi a
melhor vista (frente, três quartos ou lado) das folhas de referência já
existentes, reprocessada localmente **sem custo e sem regeneração por
IA** — as fotos antigas eram pequenas (~130–435 px) e várias estavam
cortadas; as novas mostram o mascote inteiro com os traços da folha
(orelhas, asas, caudas, chifres e cores conferidos um a um, sem halo
branco no tema escuro nem no Verde Sálvia). Exceção honesta: a **Yukiri**
manteve a foto original, só limpa e ampliada, porque na folha os olhos
dela saíram incertos (na foto estavam cobertos) — refazer de verdade
depende de confirmar os olhos ou de regeneração aprovada. As imagens de
prévia de compartilhamento (`/biblo/<chave>`) foram regeneradas com as
fotos novas. Script do reprocessamento: `scripts/reprocessar-biblos-v63.py`.

## Foto de perfil: foto própria ou Biblo desbloqueado

Em **Configurações → Foto de perfil** (ou tocando na foto do seu perfil, ou
em **Foto de perfil** no menu da conta no topo) dá para:

- **Escolher da galeria** ou **tirar foto** com a câmera do celular:
  arraste para enquadrar no círculo, ajuste o zoom e salve. A foto é
  recortada quadrada e comprimida no próprio aparelho (~512px, WebP ou
  JPEG) antes de enviar; o servidor confere a imagem de verdade (só
  JPEG/PNG/WebP, sem SVG, tamanho e dimensões limitados) e guarda no
  banco permanente, servida em `/api/avatar/<id>` com cache/ETag.
- **Usar um Biblo**: só aparecem os Biblos **desbloqueados** da conta
  (Yumi, Mochi, Onyx e Stellaryth desde o início; os demais pelas missões
  de leitura). O servidor recusa Biblo bloqueado mesmo via API. A foto
  aparece em círculo com fundo e anel da cor da raridade.
- **Remover foto**: volta às iniciais e apaga a imagem enviada do banco.

A foto aparece no topo/menu da conta, no perfil próprio e público, nos
posts e comentários, na lista de leitores, no match e nas mensagens; sem
foto (ou se a imagem falhar) caem as iniciais. Só o dono troca a própria
foto, com limite de trocas por hora. No **painel administrativo**, a
coluna “Foto de perfil” permite remover uma foto imprópria (com
confirmação); a pessoa volta às iniciais e é avisada por notificação.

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

## Recuperação de senha por e-mail

Na tela de entrar, **“Esqueci minha senha”** pede o e-mail e envia um link
para criar uma nova senha. O fluxo é seguro por desenho: a resposta é sempre
a mesma (não revela se o e-mail tem conta), o link usa um token aleatório
forte guardado no banco **só como hash**, vale **1 hora**, só pode ser usado
**uma vez**, tem limite de pedidos por e-mail e por IP, e ao redefinir todos
os aparelhos conectados são desconectados.

O envio usa um transporte configurado por variáveis de ambiente — escolha um:

| Opção | Variáveis | Observação |
|---|---|---|
| **Resend** | `RESEND_API_KEY` + `EMAIL_FROM` | Plano gratuito (3.000 e-mails/mês, 100/dia). Para enviar a qualquer pessoa, o remetente precisa ser de um **domínio verificado** no Resend; sem domínio, ele só entrega para o e-mail do dono da conta. |
| **SMTP** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Funciona já, sem domínio: ex. Gmail (`smtp.gmail.com`, porta 587, **senha de app** criada com a verificação em duas etapas ativa — não é a senha da conta) ou Brevo (`smtp-relay.brevo.com`, 587, chave SMTP; plano gratuito de 300 e-mails/dia). |

Defina também `APP_URL=https://biblibooks.onrender.com` para o link do e-mail
apontar para o site. Cole os valores no Render em **Environment** — nunca no
código nem no chat. **Sem credencial configurada, nenhum e-mail é enviado**
(o usuário continua vendo a mensagem genérica) e o **painel administrativo**
do site mostra “E-mail de recuperação de senha: aguardando configuração”;
quando ativar, ele passa a mostrar “Ativo” com o transporte e o remetente.

Para testar localmente sem enviar e-mail de verdade, rode com
`EMAIL_CAPTURE_FILE=/tmp/emails.jsonl` (fora de produção): cada e-mail vira
uma linha JSON nesse arquivo, com o link de recuperação.

## Compartilhamento com prévia (Open Graph)

Mandar o link do Biblibooks no WhatsApp/redes mostra prévia bonita
(título, descrição e imagem 1200×630 com a logo oficial). Cada livro e
cada Biblo tem link próprio, com prévia específica:

- **Livro:** `/livro/<id>-<slug>` (ex.: `/livro/1-dom-casmurro`) — prévia
  com título, autor, sinopse e a capa; clicar abre a página do livro.
  Também aceita só o id (`/livro/1`) ou só o slug (`/livro/dom-casmurro`).
- **Biblo:** `/biblo/<chave>` (ex.: `/biblo/biblo-yumi`) — prévia com
  nome, raridade e imagem gerada da foto do mascote; clicar abre o
  mascote em Meu Amigo Literário (se precisar entrar na conta, volta
  para ele depois do login).
- Link de livro/Biblo inexistente responde 404 com caminho de volta.
- Botões **Compartilhar** (ícone monocromático) na página do livro, no
  destaque/companheiro ativo, nos cartões do catálogo e na tela 3D do
  Biblo: usam o compartilhamento do aparelho quando existe, senão
  copiam o link com confirmação "Link copiado".

As imagens de prévia ficam em `public/og/` (no repositório viajam em
`.b64`, como GLB/ícones/sons; o servidor entrega o binário em `/og/...`
com cache de 7 dias) e são geradas localmente, sem custo, a partir da
logo e das fotos dos Biblos: `python3 scripts/gerar-og.py`. Observação:
WhatsApp/redes guardam a prévia em cache — trocar a imagem depois pode
demorar a aparecer em links já compartilhados.

## Backup do banco

`npm run backup` exporta todas as tabelas para
`backups/biblibooks-AAAAMMDD-HHMMSS.json` (Postgres via `DATABASE_URL` ou o
SQLite local) e `npm run restore -- <arquivo>` restaura conferindo as
contagens. Sessões e tokens de recuperação ficam fora do arquivo por
segurança. Guia completo — como rodar, onde guardar, frequência, teste de
restauração e o workflow semanal do GitHub Actions preparado (desativado,
aguardando segredos) — em [`docs/backup.md`](docs/backup.md).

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
| `APP_URL` | *(host da requisição)* | URL pública usada no link de recuperação de senha |
| `RESEND_API_KEY` + `EMAIL_FROM` | *(vazias)* | E-mail de recuperação via Resend |
| `SMTP_HOST/PORT/USER/PASS/FROM` | *(vazias)* | E-mail de recuperação via SMTP genérico |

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
- Clubes de leitura completos (com o Clube dos Encalhados oficial): público/privado com aprovação, abas, chat só de texto com respostas/reações/fixadas/comunicados/spoiler, biblioteca coletiva, progresso, cronograma e votações
- Radar literário em calendário mensal clicável: lançamento, pré-venda, e-book gratuito, lançamento futuro e evento literário, com envio completo e aprovação da equipe (ninguém publica direto)
- Universo: conquistas/passaporte, estatísticas e resumo do mapa emocional
- Escritório do autor: ideias, projetos, tarefas e cronogramas
- Notificações, busca geral, backup da biblioteca (JSON), painel administrativo com moderação
- Mensagens privadas e chats em grupo (18+), salas de leitura com página atual, match literário
- Premiações, enquetes e batalhas de livros com votação
- Meu Amigo Literário: Catálogo Oficial de Biblos com foto (29 Biblos, 31 fotos; Yumi, a kitsune, é a mascote oficial), raridade (comum/raro/épico/lendário), busca/filtros, coleção, XP e níveis, e missões de leitura que desbloqueiam companheiros por capítulos lidos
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

> Pagamentos de campanhas e verificação de identidade estão como estrutura
> interna sinalizada na interface, sem integração externa por enquanto. O
> e-mail de recuperação de senha é real assim que um transporte (Resend ou
> SMTP) é configurado no ambiente; o painel admin mostra o estado atual.

## Segurança

- Senhas nunca são guardadas em texto puro (hash scrypt com salt)
- Recuperação de senha com token de uso único (1h), guardado só como hash,
  resposta genérica que não revela cadastro e limite de tentativas
- Cookie de sessão `httpOnly` + `SameSite=Lax`; validação de entrada nas rotas
- Nenhum segredo no código; configuração só por variáveis de ambiente
