'use strict';
/* Biblibooks — service worker (PWA) · assets v81
   Estratégia rápida sem prender o usuário numa versão velha:
   - Shell e assets versionados (?v=): CACHE-FIRST — abre na hora do
     aparelho, sem esperar o servidor acordar. Versão nova é detectada
     pelo sw.js (no-store, update() ao abrir/voltar à aba), o aviso
     "Nova versão disponível" aparece e, ao atualizar, o SW novo já
     precacheou o shell novo e apaga os caches antigos na ativação.
   - O próprio sw.js é servido com no-store pelo servidor e a página
     chama registration.update() ao abrir e ao voltar para a aba;
     quando uma versão nova do SW instala, a página mostra o aviso
     discreto "nova versão disponível — toque para atualizar".
   - Ícones/vendor/modelos/sons: cache-first com revalidação em
     segundo plano (são arquivos estáveis, versionados pela URL).
   - API: nunca cacheada aqui (dados da conta). Livros baixados para
     ler offline ficam no IndexedDB do aparelho, fora destes caches,
     então atualizar o site nunca apaga um download. */
const VERSION = 'v81';
const SHELL_CACHE = 'bb-shell-' + VERSION;
const RUNTIME_CACHE = 'bb-runtime-' + VERSION;
const KEEP_CACHES = [SHELL_CACHE, RUNTIME_CACHE];
const SHELL_URLS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/styles.css?v=' + VERSION,
  '/app.js?v=' + VERSION,
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/natal-2026.webp?v=' + VERSION,
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // um a um: se um asset falhar, os outros ainda entram
    await Promise.allSettled(SHELL_URLS.map(url => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('bb-') && !KEEP_CACHES.includes(name))
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'GET_VERSION' && event.ports[0])
    event.ports[0].postMessage({ version: VERSION });
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: false })
      || await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw err;
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  // também acha a capa guardada junto do livro baixado (outro cache)
  const cached = await cache.match(request) || await caches.match(request);
  const network = fetch(request).then(fresh => {
    if (fresh && (fresh.ok || fresh.type === 'opaque'))
      cache.put(request, fresh.clone());
    return fresh;
  }).catch(() => null);
  return cached || network.then(fresh => {
    if (fresh) return fresh;
    throw new Error('offline');
  });
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Navegação: rede primeiro; sem rede, o shell guardado (o app abre
  // e mostra os livros baixados); sem shell, a página offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      // Links compartilháveis (/livro/..., /biblo/...): a página de prévia
      // nunca vira o shell guardado. Com rede, ela mesma leva à tela certa;
      // sem rede, cai direto na rota do app (livro baixado abre offline).
      const share = url.pathname.match(/^\/(livro|biblo)\/([^/]+)\/?$/);
      // v66: abertura normal sai do cache na hora (o app não espera o
      // Render acordar); a checagem de versão nova roda em segundo plano.
      if (!share && (url.pathname === '/' || url.pathname === '/index.html')) {
        const cachedShell = await caches.match('/', { ignoreSearch: true });
        if (cachedShell) return cachedShell;
      }
      try {
        const fresh = await fetch(request);
        if (!share && fresh && fresh.ok
            && (url.pathname === '/' || url.pathname === '/index.html')) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put('/', fresh.clone());
        }
        return fresh;
      } catch {
        if (share) {
          const target = share[1] === 'livro'
            ? '/#/livro/' + (share[2].match(/^\d+/) || [''])[0]
            : '/#/amigo?biblo=' + encodeURIComponent(
                share[2].startsWith('biblo-') ? share[2] : 'biblo-' + share[2]);
          return Response.redirect(new URL(target, self.location.origin).href, 302);
        }
        return (await caches.match('/', { ignoreSearch: true }))
          || (await caches.match('/offline.html'))
          || Response.error();
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) {
    // capas de livros e outras imagens externas: cache com revalidação,
    // para a capa do livro baixado continuar aparecendo offline
    if (request.destination === 'image')
      event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE)
        .catch(() => Response.error()));
    return;
  }

  // API nunca entra em cache do SW (conta, sessão, dados vivos).
  // O texto dos livros baixados vive no IndexedDB, não aqui.
  if (url.pathname.startsWith('/api/')) return;

  // Código do app versionado (?v=): cache-first, a URL já diz a versão.
  if ((url.pathname === '/app.js' || url.pathname === '/styles.css')
      && url.searchParams.has('v')) {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE)
      .catch(() => caches.match('/offline.html')));
    return;
  }
  if (url.pathname === '/app.js' || url.pathname === '/styles.css'
      || url.pathname === '/index.html' || url.pathname === '/'
      || url.pathname === '/manifest.webmanifest' || url.pathname === '/sw.js') {
    event.respondWith(networkFirst(request, SHELL_CACHE)
      .catch(() => caches.match('/offline.html')));
    return;
  }

  // Demais arquivos do site (ícones, vendor 3D, modelos, sons):
  // rápidos do cache, revalidados em segundo plano.
  event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE)
    .catch(() => Response.error()));
});

/* ---------- Web Push (v64): notificação na barra do PC/celular ----------
   Chega mesmo com o Biblibooks fechado. Título = quem mandou,
   corpo = prévia curta, toque abre direto a conversa certa. */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const title = data.title || 'Biblibooks';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'Você tem uma notificação nova.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: data.tag || 'biblibooks',
    renotify: true,
    data: { url: data.url || '#/notificacoes' },
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '#/notificacoes';
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus();
        client.postMessage({ type: 'OPEN_ROUTE', route: target });
        if ('navigate' in client) {
          try { await client.navigate('/' + target); } catch { /* postMessage já avisou */ }
        }
        return;
      }
    }
    await self.clients.openWindow('/' + target);
  })());
});
