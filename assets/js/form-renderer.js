/*
 * 通用表單渲染引擎：依 prompts.js 的 schema 動態產生表單、組裝 Prompt、
 * 複製到剪貼簿、自動儲存草稿（localStorage）。所有病人資料只留在瀏覽器內。
 */
(function () {
  function showToast(message) {
    let toast = document.getElementById("toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toast";
      toast.className = "toast";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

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
        <p class="page-subtitle" style="margin-top:-0.5rem;">此區塊會自動存到您這台裝置的瀏覽器，並可被 Admission / Progress / Procedure / Discharge / 醫學邏輯校對 頁面共用讀取與更新。</p>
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
      <div class="notice notice--warning">
        ⚠️ 本工具僅在您的瀏覽器內組裝 Prompt 文字，不會將任何內容傳送到本站伺服器或第三方。請自行將產生的 Prompt 貼到您已核准使用的 AI 工具中，所有輸出仍須醫師審閱後才可正式使用。
      </div>
      ${deptModeHtml}
      ${caseStateHtml}
      ${fieldsHtml}
      <div class="btn-row">
        <button type="button" class="btn-primary" id="btn-generate">產生 Prompt</button>
        <button type="button" class="btn-secondary" id="btn-clear">清空本頁草稿</button>
      </div>
      <div class="field output-box" id="output-wrap" style="display:none;">
        <label for="output">組裝完成的 Prompt</label>
        <textarea id="output" readonly></textarea>
        <div class="btn-row">
          <button type="button" class="btn-accent" id="btn-copy">複製到剪貼簿</button>
        </div>
      </div>
    `;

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

    const persist = debounce(() => {
      writeDraft(moduleKey, collectValues());
      if (mod.usesCaseState) {
        window.CaseState.write(collectCaseValues());
      }
    }, 400);

    app.addEventListener("input", persist);

    app.querySelector("#btn-generate").addEventListener("click", () => {
      const values = collectValues();
      const missing = mod.fields.filter((f) => f.required && !values[f.key].trim());
      if (missing.length) {
        showToast("請先填寫：" + missing.map((f) => f.label).join("、"));
        return;
      }

      let text = mod.template;
      Object.keys(values).forEach((key) => {
        text = text.split(`{{${key}}}`).join(values[key]);
      });

      if (mod.usesCaseState) {
        const cs = collectCaseValues();
        window.CaseState.write(cs);
        text = text
          .split("{{PROBLEM_LIST}}").join(cs.problemList || "[Pending/確認中：尚未建立]")
          .split("{{ALLERGY_LIST}}").join(cs.allergyList || "[Pending/確認中：尚未建立]")
          .split("{{MEDICATION_LIST}}").join(cs.medicationList || "[Pending/確認中：尚未建立]");
      }

      writeDraft(moduleKey, values);
      const outputWrap = app.querySelector("#output-wrap");
      const output = app.querySelector("#output");
      output.value = text;
      outputWrap.style.display = "block";
      outputWrap.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    app.querySelector("#btn-clear").addEventListener("click", () => {
      if (!window.confirm("確定要清空本頁所有已填寫內容嗎？此動作無法復原。")) return;
      clearDraft(moduleKey);
      render(moduleKey);
      showToast("已清空本頁草稿");
    });

    app.querySelector("#btn-copy").addEventListener("click", async () => {
      const output = app.querySelector("#output");
      try {
        await navigator.clipboard.writeText(output.value);
        showToast("已複製到剪貼簿");
      } catch (err) {
        output.select();
        document.execCommand("copy");
        showToast("已複製到剪貼簿");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const moduleKey = document.body.getAttribute("data-page");
    if (moduleKey && window.PromptModules && window.PromptModules.modules[moduleKey]) {
      render(moduleKey);
    }
  });
})();
