/*
 * 通用表單渲染引擎：依 prompts.js 的 schema 動態產生表單、組裝 Prompt、
 * 複製到剪貼簿、自動儲存草稿（localStorage）。所有病人資料只留在瀏覽器內。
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

  function draftKey(moduleKey) {
    return "draft." + moduleKey + ".v1";
  }

  function readDraft(moduleKey) {
    try {
      const raw = window.localStorage.getItem(draftKey(moduleKey));
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function writeDraft(moduleKey, values) {
    window.localStorage.setItem(draftKey(moduleKey), JSON.stringify(values));
  }

  function clearDraft(moduleKey) {
    window.localStorage.removeItem(draftKey(moduleKey));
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
    const placeholder = field.placeholder ? escapeHtml(field.placeholder) : "";
    const requiredMark = field.required ? " *" : "";
    return `
      <div class="field">
        <label for="f-${field.key}">${escapeHtml(field.label)}${requiredMark}${hint}</label>
        <textarea id="f-${field.key}" data-field="${field.key}" placeholder="${placeholder}">${escapeHtml(value || "")}</textarea>
      </div>
    `;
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

  function buildCaseStateHtml(caseState) {
    return `
      <div class="case-state-box" id="case-state-box">
        <p class="case-state-box__title">🔗 目前個案共享狀態（Problem / Allergy / Medication List）</p>
        <div class="field">
          <label for="cs-problem">Problem List</label>
          <textarea id="cs-problem" data-case="problemList">${escapeHtml(caseState.problemList)}</textarea>
        </div>
        <div class="field">
          <label for="cs-allergy">Allergy List</label>
          <textarea id="cs-allergy" data-case="allergyList">${escapeHtml(caseState.allergyList)}</textarea>
        </div>
        <div class="field">
          <label for="cs-med">Active Medication List</label>
          <textarea id="cs-med" data-case="medicationList">${escapeHtml(caseState.medicationList)}</textarea>
        </div>
        <p class="page-subtitle" style="margin-top:-0.5rem; font-size:0.76rem;" title="會自動存到本機瀏覽器，並可被 Admission / Progress / Procedure / Discharge / 邏輯校對頁面共用讀取與更新">💾 本機自動儲存，跨模塊共用</p>
      </div>
    `;
  }

  function render(moduleKey) {
    const mod = window.PromptModules.modules[moduleKey];
    const app = document.getElementById("module-app");
    if (!mod || !app) return;

    const draft = readDraft(moduleKey);
    const caseState = mod.usesCaseState ? window.CaseState.read() : null;

    const fieldsHtml = mod.fields.map((f) => buildFieldHtml(f, draft[f.key])).join("");
    const deptModeHtml = mod.deptModeOptions
      ? buildDeptModeHtml(mod.deptModeOptions, draft.DEPT_MODE || mod.deptModeOptions[0])
      : "";
    const caseStateHtml = mod.usesCaseState ? buildCaseStateHtml(caseState) : "";

    app.innerHTML = `
      <h1 class="page-title">${escapeHtml(mod.title)}</h1>
      <p class="page-subtitle">${escapeHtml(mod.subtitle)}</p>
      <details class="notice notice--warning">
        <summary>🔒 隱私聲明：資料只留在瀏覽器</summary>
        產生的 Prompt 請自行貼到已核准的 AI 工具，輸出仍須醫師審閱後才可正式使用。
      </details>
      ${deptModeHtml}
      ${caseStateHtml}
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

    function collectCaseValues() {
      if (!mod.usesCaseState) return null;
      return {
        problemList: app.querySelector('[data-case="problemList"]').value,
        allergyList: app.querySelector('[data-case="allergyList"]').value,
        medicationList: app.querySelector('[data-case="medicationList"]').value,
      };
    }

    function computeSignature() {
      return JSON.stringify({ v: collectValues(), cs: collectCaseValues() });
    }

    const persist = debounce(() => {
      writeDraft(moduleKey, collectValues());
      if (mod.usesCaseState) {
        window.CaseState.write(collectCaseValues());
      }
      outputPanel.markStale(computeSignature());
    }, 400);

    app.addEventListener("input", persist);

    app.querySelector("#btn-generate").addEventListener("click", () => {
      const values = collectValues();
      const missing = mod.fields.filter((f) => f.required && !values[f.key].trim());
      if (missing.length) {
        window.OutputPanel.showToast("請先填寫：" + missing.map((f) => f.label).join("、"));
        return;
      }

      let cs = null;
      if (mod.usesCaseState) {
        cs = collectCaseValues();
        window.CaseState.write(cs);
      }
      const text = window.PromptAssembler.assemble(mod, values, cs);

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
