/*
 * 註冊 Service Worker（見 /sw.js）。用相對路徑計算，確保無論網站部署在
 * 網域根目錄還是子路徑（如 GitHub Pages 的 /repo-name/）都能正確註冊。
 */
(function () {
  if (!("serviceWorker" in navigator)) return;
  const prefix = window.location.pathname.includes("/modules/") ? ".." : ".";
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(prefix + "/sw.js").catch(() => {
      // 靜默失敗：離線快取是加分功能，註冊失敗不應影響網站正常使用。
    });
  });
})();
