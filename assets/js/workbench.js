/*
 * 個案工作台：輸入一次 Raw Data，快速產生「問診缺漏補齊」與
 * Admission / Progress / Procedure Note 的 Prompt，不用重複貼資料。
 * 沿用 assembler.js 的組裝邏輯與 case-state.js 的共享狀態，
 * 與各別模塊頁面（form-renderer.js）行為保持一致。
 */
(function () {
  const DRAFT_KEY = "draft.workbench.v1";
  const DEPT_MODE_LABELS = ["內科", "外科", "多科"];
  const STEP2_MODULE_KEYS = ["admission", "progress-note", "procedure-note"];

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

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function readDraft() {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function writeDraft(values) {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  }

  function clearDraft() {
    window.localStorage.removeItem(DRAFT_KEY);
  }

  function mapDeptMode(mod, canonicalIndex) {
    if (!mod.deptModeOptions) return null;
    const idx = Math.min(canonicalIndex, mod.deptModeOptions.length - 1);
    return mod.deptModeOptions[idx];
  }

  function render() {
    const app = document.getElementById("workbench-app");
    if (!app) return;

    const draft = readDraft();
    const caseState = window.CaseState.read();
    const gapCheckMod = window.PromptModules.modules["gap-check"];

    const deptOptionsHtml = DEPT_MODE_LABELS.map(
      (label, i) => `<option value="${i}" ${Number(draft.deptModeIndex) === i ? "selected" : ""}>${label}</option>`
    ).join("");

    const step2ButtonsHtml = STEP2_MODULE_KEYS.map((key) => {
      const mod = window.PromptModules.modules[key];
      return `<button type="button" class="btn-primary" data-generate="${key}">產生「${escapeHtml(mod.title)}」Prompt</button>`;
    }).join("");

    app.innerHTML = `
      <h1 class="page-title">🚀 個案工作台</h1>
      <p class="page-subtitle">貼一次 Raw Data，快速產生「問診缺漏補齊」與 Admission / Progress / Procedure Note 的 Prompt，不用每個模塊重複輸入。</p>

      <div class="notice notice--warning">
        ⚠️ 本工具僅在您的瀏覽器內組裝 Prompt 文字，不會將任何內容傳送到本站伺服器或第三方。請自行將產生的 Prompt 貼到您已核准使用的 AI 工具中，所有輸出仍須醫師審閱後才可正式使用。
      </div>

      <div class="card">
        <p class="page-subtitle" style="margin:0;">
          <strong>建議流程：</strong>① 貼上 Raw Data → 產生「問診缺漏補齊」Prompt → 貼到您的 AI 工具拿到缺漏清單 → 回來把缺漏的資訊直接補進下面的 Raw Data 欄位 → ② 選擇科別模式後，按需要的病歷類型一鍵產生 Prompt。
        </p>
      </div>

      <div class="field">
        <label for="wb-raw-data">步驟一：本次個案 Raw Data / 問診與交班內容 *</label>
        <textarea id="wb-raw-data" placeholder="請在此貼上本次個案的 Raw Data（交班內容、問診紀錄、Lab、V/S 等）">${escapeHtml(draft.rawData || "")}</textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="btn-gap-check">產生「${escapeHtml(gapCheckMod.title)}」Prompt</button>
        <button type="button" class="btn-secondary" id="btn-clear-draft">清空工作台</button>
      </div>

      <div class="field">
        <label for="wb-dept-mode">科別模式</label>
        <span class="field-hint">會依各病歷模塊自動換成該模塊自己的用語（例如「多科」在 Progress/Procedure Note 沒有對應選項時，會自動改用「外科」）</span>
        <select id="wb-dept-mode">${deptOptionsHtml}</select>
      </div>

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
        <p class="page-subtitle" style="margin-top:-0.5rem;">此區塊會自動存到您這台裝置的瀏覽器，並與 Admission / Progress / Procedure / Discharge / 醫學邏輯校對 頁面共用讀取與更新。</p>
      </div>

      <p class="page-subtitle">步驟二：選擇要產生的病歷類型（都會套用上面同一份 Raw Data 與科別模式）</p>
      <div class="btn-row">
        ${step2ButtonsHtml}
      </div>

      <div class="field output-box" id="output-wrap" style="display:none;">
        <label for="output">組裝完成的 Prompt<span class="field-hint" id="output-label"></span></label>
        <textarea id="output" readonly></textarea>
        <div class="btn-row">
          <button type="button" class="btn-accent" id="btn-copy">複製到剪貼簿</button>
        </div>
      </div>

      <div class="card">
        <p class="page-subtitle" style="margin:0;">
          <strong>其他模塊：</strong>
          <a href="./modules/raw-to-markdown.html">Raw 轉 Markdown</a>（若想先把雜亂資料整理成結構化 Markdown 再貼進 Raw Data）、
          <a href="./modules/discharge-summary.html">Discharge Summary</a>、
          <a href="./modules/weekly-sbar.html">Weekly SBAR</a>、
          <a href="./modules/logic-audit.html">醫學邏輯校對 Agent</a>
          這幾個模塊輸入結構不同，請在各自頁面操作；Problem/Allergy/Medication List 會自動帶過去。
        </p>
      </div>
    `;

    const rawDataEl = app.querySelector("#wb-raw-data");
    const deptModeEl = app.querySelector("#wb-dept-mode");
    const outputWrap = app.querySelector("#output-wrap");
    const outputEl = app.querySelector("#output");
    const outputLabelEl = app.querySelector("#output-label");

    function collectCaseValues() {
      return {
        problemList: app.querySelector('[data-case="problemList"]').value,
        allergyList: app.querySelector('[data-case="allergyList"]').value,
        medicationList: app.querySelector('[data-case="medicationList"]').value,
      };
    }

    const persist = debounce(() => {
      writeDraft({
        rawData: rawDataEl.value,
        deptModeIndex: Number(deptModeEl.value),
      });
      window.CaseState.write(collectCaseValues());
    }, 400);

    app.addEventListener("input", persist);

    function generateFor(mod) {
      const rawData = rawDataEl.value.trim();
      if (!rawData) {
        showToast("請先貼上 Raw Data");
        return;
      }
      const fieldKey = mod.fields[0].key;
      const values = { [fieldKey]: rawDataEl.value };
      if (mod.deptModeOptions) {
        values.DEPT_MODE = mapDeptMode(mod, Number(deptModeEl.value));
      }
      const cs = mod.usesCaseState ? collectCaseValues() : null;
      if (cs) window.CaseState.write(cs);

      const text = window.PromptAssembler.assemble(mod, values, cs);
      outputEl.value = text;
      outputLabelEl.textContent = "（目前顯示：" + mod.title + "）";
      outputWrap.style.display = "block";
      outputWrap.scrollIntoView({ behavior: "smooth", block: "start" });

      writeDraft({ rawData: rawDataEl.value, deptModeIndex: Number(deptModeEl.value) });
    }

    app.querySelector("#btn-gap-check").addEventListener("click", () => {
      generateFor(window.PromptModules.modules["gap-check"]);
    });

    STEP2_MODULE_KEYS.forEach((key) => {
      app.querySelector(`[data-generate="${key}"]`).addEventListener("click", () => {
        generateFor(window.PromptModules.modules[key]);
      });
    });

    app.querySelector("#btn-clear-draft").addEventListener("click", () => {
      if (!window.confirm("確定要清空工作台的 Raw Data 與科別模式嗎？（不會影響下方的共享 Problem/Allergy/Medication List）")) return;
      clearDraft();
      render();
      showToast("已清空工作台");
    });

    app.querySelector("#btn-copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(outputEl.value);
        showToast("已複製到剪貼簿");
      } catch (err) {
        outputEl.select();
        document.execCommand("copy");
        showToast("已複製到剪貼簿");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", render);
})();
