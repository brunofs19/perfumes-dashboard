// Guarda as fotos no aparelho. O link temporário do Notion muda a cada hora, então fica fora da chave.
const CAIXA = 'fotos-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/api/foto/')) return;
  u.searchParams.delete('u'); u.searchParams.delete('n');
  e.respondWith((async () => {
    const caixa = await caches.open(CAIXA).catch(() => null);
    const tem = await caixa?.match(u.href);
    if (tem) return tem;
    const r = await fetch(e.request);
    if (r.ok && caixa) e.waitUntil(caixa.put(u.href, r.clone()).catch(() => {}));
    return r;
  })());
});
