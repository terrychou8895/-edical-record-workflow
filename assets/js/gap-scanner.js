/*
 * 客戶端規則式缺漏偵測：在送給 AI 之前，用純本地 regex 掃描貼上的 Raw Data，
 * 提示可能遺漏的關鍵欄位。零網路請求、零數值解析——只做「有沒有出現這類字串」
 * 的粗略偵測，不嘗試理解或抽取實際數值（那件事留給 AI 的 Phase 0 缺漏檢查）。
 *
 * 設計原則：假陰性（漏報）比假陽性（多提醒一次）危險，規則寧可寬鬆；
 * 且此面板僅供提醒，永遠不阻擋使用者產生 Prompt。
 */
(function (global) {
  const RULES = [
    {
      id: "vitals",
      label: "生命徵象（V/S）",
      test: (text) => /\d{2,3}\s*\/\s*\d{2,3}|\bBP\b|\bHR\b|\bRR\b|\bSpO2\b|\bSaO2\b|體溫|血壓|心跳|呼吸(速率|次數)?/i.test(text),
    },
    {
      id: "allergy",
      label: "過敏史",
      test: (text) => /過敏|allergy|NKDA|\bNKA\b/i.test(text),
    },
    {
      id: "code_status",
      label: "Code Status／急救意願",
      test: (text) => /DNR|DNI|code status|急救意願|心肺復甦|安寧緩和|全緩和醫療/i.test(text),
    },
    {
      id: "med_dose",
      label: "藥物劑量單位",
      test: (text) => /\d\s*(mg|mcg|g|IU|ml|cc)\b|毫克|毫升|單位/i.test(text),
    },
    {
      id: "onset_time",
      label: "症狀發作時間",
      test: (text) => /\d+\s*(天|小時|hr|hour|day|週|week|月|month)前|since|onset|發作於/i.test(text),
    },
  ];

  // 回傳未偵測到的規則清單（label 陣列），全部偵測到則回傳空陣列。
  function scan(text) {
    const t = text || "";
    return RULES.filter((r) => !r.test(t));
  }

  global.GapScanner = { RULES, scan };
})(window);
