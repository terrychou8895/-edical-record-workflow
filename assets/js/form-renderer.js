/*
 * 通用表單渲染引擎：依 prompts.js 的 schema 動態產生表單、組裝 Prompt、
 * 複製到剪貼簿、自動儲存草稿。草稿存在 case-manager.js 的「目前使用中
 * 個案」裡，切換個案時各模塊頁面的輸入內容會跟著隔離，不會互相殘留。
 * 輸出區塊（複製/AI捷徑/殘留token警示/新鮮度提示）由 output-panel.js 提供。
 */
(function () {
  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function readDraft(moduleKey) {
    return window.CaseManager.getModuleDraft(moduleKey);
  }

  function writeDraft(moduleKey, values) {
    window.CaseManager.setModuleDraft(moduleKey, values);
  }

  function clearDraft(moduleKey) {
    window.CaseManager.setModuleDraft(moduleKey, {});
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

  function buildFieldHtml(field, value) {
    const hint = field.hint ? `<span class="field-hint">${escapeHtml(field.hint)}</span>` : "";
    const requiredMark = field.required ? " *" : "";
    const label = `<label for="f-${field.key}">${escapeHtml(field.label)}${requiredMark}${hint}</label>`;

    if (field.type === "select") {
      const selected = value || field.options[0];
      const optionsHtml = field.options
        .map((opt) => `<option value="${escapeHtml(opt)}" ${opt === selected ? "selected" : ""}>${escapeHtml(opt)}</option>`)
        .join("");
      return `
        <div class="field">
          ${label}
          <select id="f-${field.key}" data-field="${field.key}">${optionsHtml}</select>
        </div>
      `;
    }

    const placeholder = field.placeholder ? escapeHtml(field.placeholder) : "";
    const aggregateBtn = field.aggregateFrom
      ? `<button type="button" class="btn-secondary" data-aggregate="${field.key}">從本個案已存草稿帶入</button>`
      : "";
    const gapScanHtml = field.gapScan
      ? `<div class="notice notice--warning" id="gapscan-${field.key}" style="display:none;"></div>`
      : "";
    return `
      <div class="field">
        ${label}
        <textarea id="f-${field.key}" data-field="${field.key}" placeholder="${placeholder}">${escapeHtml(value || "")}</textarea>
        ${aggregateBtn}
        ${gapScanHtml}
      </div>
    `;
  }

  function renderGapScan(panel, text) {
    if (!text.trim()) {
      panel.style.display = "none";
      return;
    }
    const missing = window.GapScanner.scan(text);
    if (!missing.length) {
      panel.style.display = "none";
      return;
    }
    panel.style.display = "block";
    panel.textContent =
      "🔍 尚未偵測到以下項目，請確認資料是否遺漏（僅供提醒，不影響產生 Prompt）：" +
      missing.map((r) => r.label).join("、");
  }

  // 彙整同個案其他模塊頁面已存的「原始輸入」草稿（非 AI 產出），供使用者檢視/編輯後帶入。
  function computeAggregateText(sources) {
    const activeCase = window.CaseManager.getActiveCase();
    const parts = [];
    sources.forEach((s) => {
      const text = s.source
        ? activeCase[s.source] || ""
        : ((activeCase.moduleDrafts || {})[s.moduleKey] || {})[s.fieldKey] || "";
      if (text.trim()) {
        parts.push(`===== ${s.label} =====\n${text.trim()}`);
      }
    });
    return parts.join("\n\n");
  }

  function buildDeptModeHtml(options, value) {
    const opts = options
      .map((opt) => `<option value="${escapeHtml(opt)}" ${opt === value ? "selected" : ""}>${escapeHtml(opt)}</option>`)
      .join("");
    return `
      <div class="field">
        <label for="f-DEPT_MODE">科別模式</label>
        <select id="f-DEPT_MODE" data-field="DEPT_MODE">${opts}</select>
      </div>
    `;
  }

  function render(moduleKey) {
    const mod = window.PromptModules.modules[moduleKey];
    const app = document.getElementById("module-app");
    if (!mod || !app) return;

    const draft = readDraft(moduleKey);

    const fieldsHtml = mod.fields.map((f) => buildFieldHtml(f, draft[f.key])).join("");
    const deptModeHtml = mod.deptModeOptions
      ? buildDeptModeHtml(mod.deptModeOptions, draft.DEPT_MODE || mod.deptModeOptions[0])
      : "";

    app.innerHTML = `
      <h1 class="page-title">${escapeHtml(mod.title)}</h1>
      <p class="page-subtitle">${escapeHtml(mod.subtitle)}</p>
      <details class="notice notice--warning">
        <summary>🔒 隱私聲明：資料只留在瀏覽器</summary>
        產生的 Prompt 請自行貼到已核准的 AI 工具，輸出仍須醫師審閱後才可正式使用。
      </details>
      ${deptModeHtml}
      ${fieldsHtml}
      <div class="btn-row">
        <button type="button" class="btn-primary" id="btn-generate">產生 Prompt</button>
        <button type="button" class="btn-secondary" id="btn-clear">清空本頁草稿</button>
      </div>
    `;

    const outputPanel = window.OutputPanel.mount(app);
    window.OutputPanel.attachPasteCleanup(app);

    function collectValues() {
      const values = {};
      mod.fields.forEach((f) => {
        values[f.key] = app.querySelector(`[data-field="${f.key}"]`).value;
      });
      if (mod.deptModeOptions) {
        values.DEPT_MODE = app.querySelector('[data-field="DEPT_MODE"]').value;
      }
      return values;
    }

    function computeSignature() {
      return JSON.stringify({ v: collectValues() });
    }

    const persist = debounce(() => {
      writeDraft(moduleKey, collectValues());
      outputPanel.markStale(computeSignature());
    }, 400);

    app.addEventListener("input", persist);

    mod.fields.forEach((f) => {
      if (!f.gapScan || !window.GapScanner) return;
      const textarea = app.querySelector(`[data-field="${f.key}"]`);
      const panel = app.querySelector(`#gapscan-${f.key}`);
      const runScan = debounce(() => renderGapScan(panel, textarea.value), 400);
      renderGapScan(panel, textarea.value);
      textarea.addEventListener("input", runScan);
    });

    mod.fields.forEach((f) => {
      if (!f.aggregateFrom) return;
      const btn = app.querySelector(`[data-aggregate="${f.key}"]`);
      btn.addEventListener("click", () => {
        const text = computeAggregateText(f.aggregateFrom);
        if (!text) {
          window.OutputPanel.showToast("本個案尚無可帶入的已存草稿");
          return;
        }
        const textarea = app.querySelector(`[data-field="${f.key}"]`);
        if (textarea.value.trim() && !window.confirm("這會覆蓋目前已填寫的內容，確定要帶入嗎？")) return;
        textarea.value = text;
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });

    app.querySelector("#btn-generate").addEventListener("click", () => {
      const values = collectValues();
      const missing = mod.fields.filter((f) => f.required && !values[f.key].trim());
      if (missing.length) {
        window.OutputPanel.showToast("請先填寫：" + missing.map((f) => f.label).join("、"));
        return;
      }

      const text = window.PromptAssembler.assemble(mod, values);

      writeDraft(moduleKey, values);
      outputPanel.show(mod, text, computeSignature());
    });

    app.querySelector("#btn-clear").addEventListener("click", () => {
      if (!window.confirm("確定要清空本頁所有已填寫內容嗎？此動作無法復原。")) return;
      clearDraft(moduleKey);
      render(moduleKey);
      window.OutputPanel.showToast("已清空本頁草稿");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const moduleKey = document.body.getAttribute("data-page");
    if (moduleKey && window.PromptModules && window.PromptModules.modules[moduleKey]) {
      render(moduleKey);
    }
  });
})();
