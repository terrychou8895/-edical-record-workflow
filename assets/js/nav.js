(function () {
  const NAV_ITEMS = [
    { key: "home", label: "首頁", href: "/index.html" },
    { key: "workbench", label: "🚀 個案工作台", href: "/workbench.html" },
    { key: "raw-to-markdown", label: "Raw轉Markdown", href: "/modules/raw-to-markdown.html" },
    { key: "gap-check", label: "問診缺漏補齊", href: "/modules/gap-check.html" },
    { key: "logic-audit", label: "醫學邏輯校對", href: "/modules/logic-audit.html" },
    { key: "admission", label: "Admission Note", href: "/modules/admission.html" },
    { key: "progress-note", label: "Progress Note", href: "/modules/progress-note.html" },
    { key: "procedure-note", label: "Procedure Note", href: "/modules/procedure-note.html" },
    { key: "discharge-summary", label: "Discharge Summary", href: "/modules/discharge-summary.html" },
    { key: "weekly-sbar", label: "Weekly SBAR", href: "/modules/weekly-sbar.html" },
  ];

  function computeBasePrefix() {
    const path = window.location.pathname;
    return path.includes("/modules/") ? ".." : ".";
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  // ---- 自訂彈窗（取代 window.prompt/confirm/alert，樣式跟頁面一致） ----

  function showConfirmModal({ title, message, confirmLabel, cancelLabel, danger, alertOnly }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "modal-backdrop";
      backdrop.innerHTML = `
        <div class="modal-box" role="dialog" aria-modal="true">
          <p class="modal-title">${escapeHtml(title)}</p>
          ${message ? `<p class="modal-message">${escapeHtml(message)}</p>` : ""}
          <div class="modal-actions">
            ${alertOnly ? "" : `<button type="button" class="btn-secondary" data-action="cancel">${escapeHtml(cancelLabel || "取消")}</button>`}
            <button type="button" class="${danger ? "btn-danger" : "btn-primary"}" data-action="confirm">${escapeHtml(confirmLabel || (alertOnly ? "知道了" : "確認"))}</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      function finish(result) {
        document.removeEventListener("keydown", onKeydown);
        backdrop.remove();
        resolve(result);
      }

      function onKeydown(e) {
        if (e.key === "Escape") finish(false);
      }
      document.addEventListener("keydown", onKeydown);

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) finish(false);
      });

      backdrop.querySelector('[data-action="confirm"]').addEventListener("click", () => finish(true));
      const cancelBtn = backdrop.querySelector('[data-action="cancel"]');
      if (cancelBtn) cancelBtn.addEventListener("click", () => finish(false));

      backdrop.querySelector('[data-action="confirm"]').focus();
    });
  }

  function showPromptModal({ title, message, placeholder, confirmLabel, defaultValue }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "modal-backdrop";
      backdrop.innerHTML = `
        <div class="modal-box" role="dialog" aria-modal="true">
          <p class="modal-title">${escapeHtml(title)}</p>
          ${message ? `<p class="modal-message">${escapeHtml(message)}</p>` : ""}
          <input type="text" class="modal-input" placeholder="${escapeHtml(placeholder || "")}" value="${escapeHtml(defaultValue || "")}" />
          <div class="modal-actions">
            <button type="button" class="btn-secondary" data-action="cancel">取消</button>
            <button type="button" class="btn-primary" data-action="confirm">${escapeHtml(confirmLabel || "確認")}</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
      const input = backdrop.querySelector(".modal-input");

      function finish(result) {
        document.removeEventListener("keydown", onKeydown);
        backdrop.remove();
        resolve(result);
      }

      function onKeydown(e) {
        if (e.key === "Escape") finish(null);
        if (e.key === "Enter") finish(input.value);
      }
      document.addEventListener("keydown", onKeydown);

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) finish(null);
      });

      backdrop.querySelector('[data-action="confirm"]').addEventListener("click", () => finish(input.value));
      backdrop.querySelector('[data-action="cancel"]').addEventListener("click", () => finish(null));

      input.focus();
    });
  }

  // ---- 個案切換器 ----

  function renderCaseSwitcherHtml() {
    if (!window.CaseManager) return "";
    // 先確保「使用中個案」存在（沒有任何個案時會自動建立一個），
    // 再讀個案清單，避免全新使用者第一次載入時清單是空的。
    const activeId = window.CaseManager.getActiveCaseId();
    const cases = window.CaseManager.listCases();
    const optionsHtml = cases
      .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === activeId ? "selected" : ""}>${escapeHtml(c.label)}</option>`)
      .join("");
    return `
      <div class="case-switcher" id="case-switcher">
        <label class="case-switcher__label" for="case-switcher-select">目前個案</label>
        <select id="case-switcher-select">${optionsHtml}</select>
        <button type="button" id="case-switcher-add" title="新增個案">➕</button>
        <button type="button" id="case-switcher-delete" title="刪除目前個案">🗑</button>
      </div>
    `;
  }

  function wireCaseSwitcher(mount) {
    if (!window.CaseManager) return;
    const select = mount.querySelector("#case-switcher-select");
    const addBtn = mount.querySelector("#case-switcher-add");
    const deleteBtn = mount.querySelector("#case-switcher-delete");

    select.addEventListener("change", () => {
      window.CaseManager.switchCase(select.value);
      window.location.reload();
    });

    addBtn.addEventListener("click", async () => {
      const label = await showPromptModal({
        title: "新增個案",
        message: "輸入個案標籤（例如床號），留空則自動命名。",
        placeholder: "例如：床12",
        confirmLabel: "新增",
      });
      if (label === null) return; // 使用者取消
      window.CaseManager.createCase(label);
      window.location.reload();
    });

    deleteBtn.addEventListener("click", async () => {
      const cases = window.CaseManager.listCases();
      if (cases.length <= 1) {
        await showConfirmModal({
          title: "無法刪除",
          message: "目前只有一個個案，無法刪除；至少要保留一個個案。",
          alertOnly: true,
        });
        return;
      }
      const active = window.CaseManager.getActiveCase();
      const confirmed = await showConfirmModal({
        title: "刪除個案",
        message: `確定要刪除個案「${active.label}」嗎？此動作無法復原，其 Problem/Allergy/Medication List、工作台 Raw Data 與各模塊頁面草稿都會一併刪除。`,
        confirmLabel: "刪除",
        danger: true,
      });
      if (!confirmed) return;
      window.CaseManager.deleteCase(active.id);
      window.location.reload();
    });
  }

  function renderHeader() {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const activeKey = document.body.getAttribute("data-page") || "home";
    const prefix = computeBasePrefix();

    const linksHtml = NAV_ITEMS.map((item) => {
      const href = prefix + item.href;
      const activeClass = item.key === activeKey ? " is-active" : "";
      return `<a class="${activeClass.trim()}" href="${href}">${item.label}</a>`;
    }).join("");

    mount.innerHTML = `
      <div class="site-header__inner">
        <a class="site-header__brand" href="${prefix}/index.html">🩺 病歷工作流工具</a>
        <nav class="site-header__nav" aria-label="模塊導覽">${linksHtml}</nav>
        ${renderCaseSwitcherHtml()}
      </div>
    `;

    wireCaseSwitcher(mount);
  }

  document.addEventListener("DOMContentLoaded", renderHeader);
})();
