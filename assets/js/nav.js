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

    addBtn.addEventListener("click", () => {
      const label = window.prompt("新個案的標籤（例如床號，可留空自動命名）：", "");
      if (label === null) return; // 使用者取消
      window.CaseManager.createCase(label);
      window.location.reload();
    });

    deleteBtn.addEventListener("click", () => {
      const cases = window.CaseManager.listCases();
      if (cases.length <= 1) {
        window.alert("目前只有一個個案，無法刪除；至少要保留一個個案。");
        return;
      }
      const active = window.CaseManager.getActiveCase();
      if (!window.confirm(`確定要刪除個案「${active.label}」嗎？此動作無法復原，其 Problem/Allergy/Medication List 與工作台 Raw Data 都會一併刪除。`)) {
        return;
      }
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
