/*
 * 跨模塊共享狀態（Problem List / Allergy List / Active Medication List）。
 * 僅存在使用者目前瀏覽器的 localStorage，不會傳送到任何伺服器。
 */
(function (global) {
  const STORAGE_KEY = "caseState.v1";

  function readState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      return Object.assign(emptyState(), parsed);
    } catch (err) {
      return emptyState();
    }
  }

  function emptyState() {
    return {
      problemList: "",
      allergyList: "",
      medicationList: "",
      updatedAt: null,
    };
  }

  function writeState(partial) {
    const current = readState();
    const next = Object.assign({}, current, partial, {
      updatedAt: new Date().toISOString(),
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function clearState() {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  global.CaseState = { read: readState, write: writeState, clear: clearState };
})(window);
