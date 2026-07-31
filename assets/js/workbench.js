/*
 * 個案工作台：輸入一次 Raw Data，快速產生「問診缺漏補齊」與
 * Admission / Progress Note 的 Prompt，不用重複貼資料。
 * Raw Data／科別模式／Weekly SBAR 輸入都存在 case-manager.js 的
 * 「目前使用中個案」裡，切換個案時彼此自動隔離。
 * 輸出區塊由 output-panel.js 提供，與各別模塊頁面（form-renderer.js）行為保持一致。
 */
(function () {
  const DEPT_MODE_LABELS = ["內科", "外科", "多科"];
  const STEP2_MODULE_KEYS = ["admission", "progress-note"];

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
    const c = window.CaseManager.getActiveCase();
    return {
      rawData: c.workbenchRawData || "",
      deptModeIndex: c.workbenchDeptModeIndex || 0,
      sbarProgressNotes: c.workbenchSbarProgressNotes || "",
      sbarWeekEvents: c.workbenchSbarWeekEvents || "",
    };
  }

  function writeDraft(values) {
    window.CaseManager.updateActiveCase({
      workbenchRawData: values.rawData,
      workbenchDeptModeIndex: values.deptModeIndex,
      workbenchSbarProgressNotes: values.sbarProgressNotes,
      workbenchSbarWeekEvents: values.sbarWeekEvents,
    });
  }

  function clearDraft() {
    window.CaseManager.updateActiveCase({
      workbenchRawData: "",
      workbenchDeptModeIndex: 0,
      workbenchSbarProgressNotes: "",
      workbenchSbarWeekEvents: "",
    });
  }

  function renderGapScan(panel, text) {
    if (!text.trim() || !window.GapScanner) {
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

  function mapDeptMode(mod, canonicalIndex) {
    if (!mod.deptModeOptions) return null;
    const idx = Math.min(canonicalIndex, mod.deptModeOptions.length - 1);
    return mod.deptModeOptions[idx];
  }

  function render() {
    const app = document.getElementById("workbench-app");
    if (!app) return;

    const draft = readDraft();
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
      <p class="page-subtitle">貼一次 Raw Data，快速產生「問診缺漏補齊」與 Admission / Progress Note 的 Prompt，不用每個模塊重複輸入。</p>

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
        <div class="notice notice--warning" id="wb-gapscan" style="display:none;"></div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="btn-gap-check">產生「${escapeHtml(gapCheckMod.title)}」Prompt</button>
        <button type="button" class="btn-secondary" id="btn-clear-draft">清空工作台</button>
      </div>

      <div class="field">
        <label for="wb-dept-mode">科別模式</label>
        <span class="field-hint">會依各病歷模塊自動換成該模塊自己的用語（例如「多科」在 Progress Note 沒有對應選項時，會自動改用「外科」）</span>
        <select id="wb-dept-mode">${deptOptionsHtml}</select>
      </div>

      <p class="page-subtitle">步驟二：選擇要產生的病歷類型（都會套用上面同一份 Raw Data 與科別模式）</p>
      <div class="btn-row">
        ${step2ButtonsHtml}
      </div>

      <p class="stage-heading">📋 Weekly SBAR 交班摘要</p>
      <p class="page-subtitle">跨 7 天彙整。上方 Raw Data 會作為入院資料帶入；請另貼上最近 7 天的 Progress Notes。</p>
      <div class="field">
        <label for="wb-sbar-progress">最近 7 天的 Progress Notes / SOAP 紀錄 *</label>
        <textarea id="wb-sbar-progress" placeholder="請貼上最近 7 天的 Progress Notes（可多日連續貼上）">${escapeHtml(draft.sbarProgressNotes || "")}</textarea>
      </div>
      <div class="field">
        <label for="wb-sbar-events">本週補充事件<span class="field-hint">選填：病歷未記載但需交班的事件（家屬溝通、臨時處置、口頭醫囑等）</span></label>
        <textarea id="wb-sbar-events" placeholder="選填">${escapeHtml(draft.sbarWeekEvents || "")}</textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-primary" id="btn-weekly-sbar">產生「Weekly SBAR 交班摘要」Prompt</button>
      </div>

      <div class="card">
        <p class="page-subtitle" style="margin:0;">
          <strong>其他模塊：</strong>
          <a href="./modules/discharge-summary.html">Discharge Summary</a>
          輸入結構不同，請在該頁面操作。
        </p>
      </div>
    `;

    const outputPanel = window.OutputPanel.mount(app);
    window.OutputPanel.attachPasteCleanup(app);

    const rawDataEl = app.querySelector("#wb-raw-data");
    const deptModeEl = app.querySelector("#wb-dept-mode");
    const sbarProgressEl = app.querySelector("#wb-sbar-progress");
    const sbarEventsEl = app.querySelector("#wb-sbar-events");

    function currentDraft() {
      return {
        rawData: rawDataEl.value,
        deptModeIndex: Number(deptModeEl.value),
        sbarProgressNotes: sbarProgressEl.value,
        sbarWeekEvents: sbarEventsEl.value,
      };
    }

    function computeSignature() {
      return JSON.stringify({ draft: currentDraft() });
    }

    const persist = debounce(() => {
      writeDraft(currentDraft());
      outputPanel.markStale(computeSignature());
    }, 400);

    app.addEventListener("input", persist);

    const gapScanPanel = app.querySelector("#wb-gapscan");
    const runGapScan = debounce(() => renderGapScan(gapScanPanel, rawDataEl.value), 400);
    renderGapScan(gapScanPanel, rawDataEl.value);
    rawDataEl.addEventListener("input", runGapScan);

    function generateFor(mod) {
      const rawData = rawDataEl.value.trim();
      if (!rawData) {
        window.OutputPanel.showToast("請先貼上 Raw Data");
        return;
      }
      // 工作台只有一個 Raw Data 輸入，對應該模塊的主要欄位（fields[0]）；
      // 其餘選填欄位在工作台無對應輸入：select 欄位（如模式切換）預設用第一個選項，
      // 避免注入無意義文字到選項式 token；textarea 欄位明確填「（未提供）」避免留下未取代的 token。
      const values = {};
      mod.fields.forEach((f, i) => {
        if (i === 0) {
          values[f.key] = rawDataEl.value;
        } else if (f.type === "select") {
          values[f.key] = f.options[0];
        } else {
          values[f.key] = "（工作台未提供，請於該模塊頁面補充）";
        }
      });
      if (mod.deptModeOptions) {
        values.DEPT_MODE = mapDeptMode(mod, Number(deptModeEl.value));
      }
      const text = window.PromptAssembler.assemble(mod, values);
      outputPanel.show(mod, text, computeSignature());

      writeDraft(currentDraft());
    }

    // Weekly SBAR 的輸入結構與其他模塊不同（三個獨立欄位），故不走 generateFor()。
    function generateWeeklySbar() {
      const mod = window.PromptModules.modules["weekly-sbar"];
      if (!sbarProgressEl.value.trim()) {
        window.OutputPanel.showToast("請先貼上最近 7 天的 Progress Notes");
        return;
      }
      const values = {
        ADMISSION_CONTEXT: rawDataEl.value.trim() || "[Pending/確認中：未提供入院資料]",
        MULTI_DAY_NOTES: sbarProgressEl.value,
        WEEK_EVENTS: sbarEventsEl.value.trim() || "（無補充事件）",
      };
      const text = window.PromptAssembler.assemble(mod, values);
      outputPanel.show(mod, text, computeSignature());
      writeDraft(currentDraft());
    }

    app.querySelector("#btn-weekly-sbar").addEventListener("click", generateWeeklySbar);

    app.querySelector("#btn-gap-check").addEventListener("click", () => {
      generateFor(window.PromptModules.modules["gap-check"]);
    });

    STEP2_MODULE_KEYS.forEach((key) => {
      app.querySelector(`[data-generate="${key}"]`).addEventListener("click", () => {
        generateFor(window.PromptModules.modules[key]);
      });
    });

    app.querySelector("#btn-clear-draft").addEventListener("click", () => {
      if (!window.confirm("確定要清空工作台的 Raw Data、科別模式與 Weekly SBAR 輸入嗎？此動作無法復原。")) return;
      clearDraft();
      render();
      window.OutputPanel.showToast("已清空工作台");
    });
  }

  document.addEventListener("DOMContentLoaded", render);
})();
