/*
 * 跨模塊共享狀態（Problem List / Allergy List / Active Medication List）。
 * 對外介面維持不變，內部委派給 case-manager.js 的「目前使用中個案」，
 * 讓既有 8 個模塊頁面與 form-renderer.js 不用修改就能自動支援多個案切換。
 */
(function (global) {
  function pick(caseRecord) {
    return {
      problemList: caseRecord.problemList || "",
      allergyList: caseRecord.allergyList || "",
      medicationList: caseRecord.medicationList || "",
      updatedAt: caseRecord.updatedAt || null,
    };
  }

  function readState() {
    return pick(window.CaseManager.getActiveCase());
  }

  function writeState(partial) {
    return pick(window.CaseManager.updateActiveCase(partial));
  }

  function clearState() {
    return pick(
      window.CaseManager.updateActiveCase({ problemList: "", allergyList: "", medicationList: "" })
    );
  }

  global.CaseState = { read: readState, write: writeState, clear: clearState };
})(window);
