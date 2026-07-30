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
      </div>
    `;
  }

  document.addEventListener("DOMContentLoaded", renderHeader);
})();
