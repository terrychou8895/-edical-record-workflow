/*
 * 病歷工作流工具 Service Worker：cache-first 靜態資源快取，讓值班網路不穩時
 * 仍可開啟已載入過的頁面。純靜態內容，沒有任何 API 呼叫，適合積極快取。
 *
 * ⚠️ 維運提醒：每次部署有內容更新（HTML/CSS/JS 改了任何一個字），
 * 都要把下面的 CACHE_NAME 版本號 +1，否則使用者裝置會持續吃到舊的快取版本。
 */
const CACHE_NAME = "medrecord-cache-v5";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./workbench.html",
  "./manifest.json",
  "./assets/css/style.css",
  "./assets/js/assembler.js",
  "./assets/js/case-manager.js",
  "./assets/js/case-state.js",
  "./assets/js/form-renderer.js",
  "./assets/js/nav.js",
  "./assets/js/output-panel.js",
  "./assets/js/prompts.js",
  "./assets/js/sw-register.js",
  "./assets/js/workbench.js",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./modules/admission.html",
  "./modules/discharge-summary.html",
  "./modules/gap-check.html",
  "./modules/logic-audit.html",
  "./modules/procedure-note.html",
  "./modules/progress-note.html",
  "./modules/raw-to-markdown.html",
  "./modules/weekly-sbar.html",
];

self.addEventListener("install", (event) => {
  // 用 cache:"reload" 強制略過瀏覽器自己的 HTTP 快取，直接跟伺服器要最新內容，
  // 否則光是把 CACHE_NAME 版本號 +1 並不夠：cache.addAll() 預設的 fetch
  // 還是可能吃到瀏覽器 HTTP 快取裡的舊回應，導致新版快取一開始就被舊內容污染。
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: "reload" }).then((response) => {
              if (response.ok) return cache.put(url, response);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
