/*
 * 多個案管理：讓「目前個案共享狀態」（Problem/Allergy/Medication List）、
 * 「個案工作台 Raw Data」與「各個別模塊頁面自己的輸入草稿」都依個案分開
 * 存放，避免顧多床病人時互相污染。僅存在使用者目前瀏覽器的 localStorage，
 * 不會傳送到任何伺服器。
 *
 * 資料結構：
 *   cases.v1        { [caseId]: { id, label, createdAt, updatedAt,
 *                                  problemList, allergyList, medicationList,
 *                                  workbenchRawData, workbenchDeptModeIndex,
 *                                  moduleDrafts: { [moduleKey]: values } } }
 *   activeCaseId.v1  "<目前使用中的 caseId>"
 */
(function (global) {
  const CASES_KEY = "cases.v1";
  const ACTIVE_ID_KEY = "activeCaseId.v1";
  const LEGACY_CASE_KEY = "caseState.v1";
  const LEGACY_WORKBENCH_KEY = "draft.workbench.v1";
  const LEGACY_MODULE_KEYS = [
    "gap-check",
    "logic-audit",
    "admission",
    "progress-note",
    "procedure-note",
    "discharge-summary",
    "weekly-sbar",
  ];
  // 已移除模塊的舊草稿 key：不遷移（模塊已不存在），但仍要主動清除，
  // 避免病人資料無限期殘留在使用者裝置的 localStorage 中。
  const REMOVED_MODULE_KEYS = ["raw-to-markdown"];

  function generateId() {
    return "case-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function readCasesRaw() {
    try {
      const raw = window.localStorage.getItem(CASES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function writeCasesRaw(cases) {
    window.localStorage.setItem(CASES_KEY, JSON.stringify(cases));
  }

  function blankCase(id, label) {
    const now = new Date().toISOString();
    return {
      id,
      label,
      createdAt: now,
      updatedAt: now,
      problemList: "",
      allergyList: "",
      medicationList: "",
      workbenchRawData: "",
      workbenchDeptModeIndex: 0,
      moduleDrafts: {},
    };
  }

  function migrateLegacyIfNeeded() {
    try {
      const cases = readCasesRaw();
      if (Object.keys(cases).length > 0) return; // 已經有個案資料，不需要遷移

      const legacyCaseRaw = window.localStorage.getItem(LEGACY_CASE_KEY);
      const legacyWorkbenchRaw = window.localStorage.getItem(LEGACY_WORKBENCH_KEY);
      const legacyModuleDrafts = {};
      LEGACY_MODULE_KEYS.forEach((key) => {
        const raw = window.localStorage.getItem("draft." + key + ".v1");
        if (!raw) return;
        try {
          legacyModuleDrafts[key] = JSON.parse(raw);
        } catch (err) {
          // 忽略壞掉的舊草稿，不影響其他資料的遷移
        }
      });
      const hasModuleDrafts = Object.keys(legacyModuleDrafts).length > 0;
      if (!legacyCaseRaw && !legacyWorkbenchRaw && !hasModuleDrafts) return; // 全新安裝，沒有舊資料可搬

      let legacyCase = {};
      try {
        legacyCase = legacyCaseRaw ? JSON.parse(legacyCaseRaw) : {};
      } catch (err) {
        legacyCase = {};
      }
      let legacyWorkbench = {};
      try {
        legacyWorkbench = legacyWorkbenchRaw ? JSON.parse(legacyWorkbenchRaw) : {};
      } catch (err) {
        legacyWorkbench = {};
      }

      const id = generateId();
      const migrated = blankCase(id, "既有個案");
      migrated.problemList = legacyCase.problemList || "";
      migrated.allergyList = legacyCase.allergyList || "";
      migrated.medicationList = legacyCase.medicationList || "";
      migrated.workbenchRawData = legacyWorkbench.rawData || "";
      migrated.workbenchDeptModeIndex =
        typeof legacyWorkbench.deptModeIndex === "number" ? legacyWorkbench.deptModeIndex : 0;
      migrated.moduleDrafts = legacyModuleDrafts;

      cases[id] = migrated;
      writeCasesRaw(cases);
      window.localStorage.setItem(ACTIVE_ID_KEY, id);

      window.localStorage.removeItem(LEGACY_CASE_KEY);
      window.localStorage.removeItem(LEGACY_WORKBENCH_KEY);
      LEGACY_MODULE_KEYS.forEach((key) => window.localStorage.removeItem("draft." + key + ".v1"));
    } catch (err) {
      // 遷移失敗不應影響網站使用，ensureActiveCase 之後會自動建立新個案。
    }
  }

  // 清除已移除模塊留下的資料：舊的全域草稿 key，以及已被遷移進個案記錄的草稿。
  // 每次載入都跑（migrateLegacyIfNeeded 只在首次遷移時執行，無法涵蓋已遷移的裝置）。
  function purgeRemovedModules() {
    try {
      REMOVED_MODULE_KEYS.forEach((key) => window.localStorage.removeItem("draft." + key + ".v1"));

      const cases = readCasesRaw();
      let changed = false;
      Object.keys(cases).forEach((caseId) => {
        const drafts = cases[caseId].moduleDrafts;
        if (!drafts) return;
        REMOVED_MODULE_KEYS.forEach((key) => {
          if (key in drafts) {
            delete drafts[key];
            changed = true;
          }
        });
      });
      if (changed) writeCasesRaw(cases);
    } catch (err) {
      // 清理失敗不應影響網站使用。
    }
  }

  function listCases() {
    const cases = readCasesRaw();
    return Object.values(cases).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  }

  function createCase(label) {
    const cases = readCasesRaw();
    const id = generateId();
    const finalLabel = (label && label.trim()) || "個案" + (Object.keys(cases).length + 1);
    const newCase = blankCase(id, finalLabel);
    cases[id] = newCase;
    writeCasesRaw(cases);
    window.localStorage.setItem(ACTIVE_ID_KEY, id);
    return newCase;
  }

  function ensureActiveCase() {
    const cases = readCasesRaw();
    let activeId = window.localStorage.getItem(ACTIVE_ID_KEY);
    if (activeId && cases[activeId]) return cases[activeId];

    const ids = Object.keys(cases);
    if (ids.length > 0) {
      activeId = ids.sort((a, b) => (cases[a].createdAt < cases[b].createdAt ? -1 : 1))[0];
      window.localStorage.setItem(ACTIVE_ID_KEY, activeId);
      return cases[activeId];
    }

    return createCase("個案1");
  }

  function getActiveCase() {
    return ensureActiveCase();
  }

  function getActiveCaseId() {
    return ensureActiveCase().id;
  }

  function switchCase(id) {
    const cases = readCasesRaw();
    if (!cases[id]) return null;
    window.localStorage.setItem(ACTIVE_ID_KEY, id);
    return cases[id];
  }

  function updateActiveCase(partial) {
    const active = ensureActiveCase();
    const cases = readCasesRaw();
    const next = Object.assign({}, active, partial, { updatedAt: new Date().toISOString() });
    cases[active.id] = next;
    writeCasesRaw(cases);
    return next;
  }

  function getModuleDraft(moduleKey) {
    const active = getActiveCase();
    return (active.moduleDrafts || {})[moduleKey] || {};
  }

  function setModuleDraft(moduleKey, values) {
    const active = getActiveCase();
    const moduleDrafts = Object.assign({}, active.moduleDrafts || {}, { [moduleKey]: values });
    return updateActiveCase({ moduleDrafts });
  }

  function renameCase(id, label) {
    const cases = readCasesRaw();
    if (!cases[id] || !label || !label.trim()) return null;
    cases[id] = Object.assign({}, cases[id], { label: label.trim(), updatedAt: new Date().toISOString() });
    writeCasesRaw(cases);
    return cases[id];
  }

  function deleteCase(id) {
    const cases = readCasesRaw();
    if (!cases[id]) return;
    delete cases[id];
    writeCasesRaw(cases);

    const activeId = window.localStorage.getItem(ACTIVE_ID_KEY);
    if (activeId === id) {
      window.localStorage.removeItem(ACTIVE_ID_KEY);
      ensureActiveCase(); // 自動切到剩餘個案，若已無個案則建立一個新的預設個案
    }
  }

  migrateLegacyIfNeeded();
  purgeRemovedModules();

  global.CaseManager = {
    listCases,
    getActiveCase,
    getActiveCaseId,
    createCase,
    switchCase,
    updateActiveCase,
    getModuleDraft,
    setModuleDraft,
    renameCase,
    deleteCase,
  };
})(window);
