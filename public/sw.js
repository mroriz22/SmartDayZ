// Service worker do SmartDayZ (PWA).
// O app (/app, e /br/app na versão em português) é um HTML único que já roda offline: fontes
// embutidas e dados no localStorage. Aqui só guardamos a última versão dele para abrir sem rede.
// Regras:
//  - /api/** nunca passa pelo cache (sessão, sync, paywall e IA são sempre ao vivo).
//  - Navegação: rede primeiro; sem rede, a cópia guardada (ou o app da mesma língua como reserva).
//  - Ícones e manifest: cache primeiro.
// Ao mudar a lista abaixo, suba a versão para limpar o cache antigo.
const VERSION = "smartdayz-v4";
// Os textos dos lembretes, que a agenda grava aqui (não é cache de página: nunca se apaga na troca de versão).
const LEMBRETES = "smartdayz-lembretes";
const APPS = ["/app", "/br/app"];
const MANIFESTOS = ["/manifest.webmanifest", "/manifest-br.webmanifest"];
const PRECACHE = [
  ...APPS,
  ...MANIFESTOS,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== LEMBRETES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // só guarda o app; as outras páginas dependem do servidor (login, checkout)
          if (res.ok && APPS.includes(url.pathname)) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => caches.match(url.pathname.startsWith("/br") ? "/br/app" : "/app"))
    );
    return;
  }

  if (url.pathname.startsWith("/icons/") || MANIFESTOS.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});

// ---------- lembrete na hora ----------
// O servidor manda o código do item (i), a hora do aviso (e) e a língua (l). O título fica no
// aparelho, na lista que a agenda gravou. No Pro ele vem junto (t, c): o item pode ter sido marcado
// em outro aparelho, que este ainda não viu.
const GENERICO = {
  pt: { titulo: "É hora do que você marcou", corpo: "Abra a agenda para ver." },
  en: { titulo: "It's time for what you planned", corpo: "Open your planner to see it." },
};

async function guardado(id) {
  try {
    const r = await (await caches.open(LEMBRETES)).match("/lembretes.json");
    return (r && (await r.json())[id]) || null;
  } catch (e) {
    return null;
  }
}

function diaDe(ms) {
  const d = new Date(ms);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

async function avisar(evento) {
  let d = {};
  try { d = evento.data ? evento.data.json() : {}; } catch (e) {}
  const pt = d.l === "pt";
  const aqui = d.i ? await guardado(d.i) : null;
  const texto = d.t ? { titulo: d.t, corpo: d.c } : aqui || GENERICO[pt ? "pt" : "en"];
  await self.registration.showNotification(texto.titulo, {
    body: texto.corpo || "",
    tag: "lembrete:" + (d.i || "") + ":" + (d.e || ""),
    timestamp: d.e || Date.now(),
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    lang: pt ? "pt-BR" : "en",
    data: { app: pt ? "/br/app" : "/app", dia: (aqui && aqui.dia) || diaDe(d.e || Date.now()) },
  });
}

self.addEventListener("push", (event) => event.waitUntil(avisar(event)));

// Toque no aviso: volta para a agenda já aberta, no dia do item, ou abre uma nova.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { app = "/app", dia = "" } = event.notification.data || {};
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (janelas) => {
      const aberta = janelas.find((j) => APPS.includes(new URL(j.url).pathname));
      if (!aberta) return self.clients.openWindow(app + "?dia=" + dia);
      aberta.postMessage({ tipo: "lembrete", dia });
      return aberta.focus();
    })
  );
});
