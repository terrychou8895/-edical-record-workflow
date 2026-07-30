/*
 * 共用的 Prompt 組裝邏輯：把模塊 template 中的 {{TOKEN}} 取代為實際值，
 * 並套用跨模塊共享狀態（Problem/Allergy/Medication List）。
 * 被 form-renderer.js（個別模塊頁）與 workbench.js（個案工作台）共用，
 * 確保兩處的組裝規則永遠一致。
 */
(function (global) {
  const PENDING_FALLBACK = "[Pending/確認中：尚未建立]";

  function assemble(mod, values, caseState) {
    let text = mod.template;

    Object.keys(values).forEach((key) => {
      text = text.split(`{{${key}}}`).join(values[key]);
    });

    if (mod.usesCaseState && caseState) {
      text = text
        .split("{{PROBLEM_LIST}}").join(caseState.problemList || PENDING_FALLBACK)
        .split("{{ALLERGY_LIST}}").join(caseState.allergyList || PENDING_FALLBACK)
        .split("{{MEDICATION_LIST}}").join(caseState.medicationList || PENDING_FALLBACK);
    }

    return text;
  }

  function findLeftoverTokens(text) {
    const matches = text.match(/\{\{[A-Z_]+\}\}/g) || [];
    return Array.from(new Set(matches));
  }

  function sanitizePastedText(text) {
    return text
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, ""))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
  }

  global.PromptAssembler = { assemble, findLeftoverTokens, sanitizePastedText };
})(window);
