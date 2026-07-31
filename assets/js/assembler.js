/*
 * 共用的 Prompt 組裝邏輯：把模塊 template 中的 {{TOKEN}} 取代為實際值。
 * 被 form-renderer.js（個別模塊頁）與 workbench.js（個案工作台）共用，
 * 確保兩處的組裝規則永遠一致。
 */
(function (global) {
  function expandSharedRules(text) {
    const rules = (global.PromptModules && global.PromptModules.sharedRules) || {};
    Object.keys(rules).forEach((key) => {
      text = text.split(`{{RULE:${key}}}`).join(rules[key]);
    });
    return text;
  }

  function assemble(mod, values) {
    let text = expandSharedRules(mod.template);

    Object.keys(values).forEach((key) => {
      text = text.split(`{{${key}}}`).join(values[key]);
    });

    return text;
  }

  function findLeftoverTokens(text) {
    const matches = text.match(/\{\{(?:RULE:)?[A-Z_]+\}\}/g) || [];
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
