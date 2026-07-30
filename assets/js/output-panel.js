/*
 * 共用的「輸出面板」元件：唯讀 Prompt 顯示框 + 複製/AI捷徑按鈕 +
 * 殘留 token 警示 + 資料新鮮度提示。被 form-renderer.js（個別模塊頁）
 * 與 workbench.js（個案工作台）共用，避免兩處各自維護一份輸出區塊。
 */
(function (global) {
  const AI_LINKS = {
    chatgpt: "https://chatgpt.com/",
    claude: "https://claude.ai/new",
  };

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

  function attachPasteCleanup(container) {
    container.addEventListener("paste", (e) => {
      const el = e.target;
      if (el.tagName !== "TEXTAREA") return;
      setTimeout(() => {
        const cleaned = window.PromptAssembler.sanitizePastedText(el.value);
        if (cleaned !== el.value) {
          el.value = cleaned;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }, 0);
    });
  }

  function mount(container) {
    const wrap = document.createElement("div");
    wrap.className = "field output-box";
    wrap.id = "output-wrap";
    wrap.style.display = "none";
    wrap.innerHTML = `
      <label for="output">組裝完成的 Prompt<span class="field-hint" id="output-label"></span></label>
      <div class="notice notice--warning" id="output-alert-tokens" style="display:none; margin-bottom:0.75rem;"></div>
      <div class="notice notice--warning" id="output-alert-stale" style="display:none; margin-bottom:0.75rem;">⚠️ 資料已於產生後修改，建議重新產生 Prompt 再複製，避免貼給 AI 的是舊資料。</div>
      <textarea id="output" readonly></textarea>
      <div class="btn-row">
        <button type="button" class="btn-accent" id="btn-copy">複製到剪貼簿</button>
        <button type="button" class="btn-secondary" id="btn-copy-chatgpt">複製並開啟 ChatGPT</button>
        <button type="button" class="btn-secondary" id="btn-copy-claude">複製並開啟 Claude.ai</button>
      </div>
    `;
    container.appendChild(wrap);

    const outputEl = wrap.querySelector("#output");
    const labelEl = wrap.querySelector("#output-label");
    const tokensAlertEl = wrap.querySelector("#output-alert-tokens");
    const staleAlertEl = wrap.querySelector("#output-alert-stale");

    let currentSignature = null;

    async function copyToClipboard() {
      try {
        await navigator.clipboard.writeText(outputEl.value);
      } catch (err) {
        outputEl.select();
        document.execCommand("copy");
      }
    }

    wrap.querySelector("#btn-copy").addEventListener("click", async () => {
      await copyToClipboard();
      showToast("已複製到剪貼簿");
    });

    function bindAiShortcut(selector, url) {
      // window.open 必須在使用者點擊的同一個事件循環內同步呼叫，
      // 否則會被瀏覽器的彈出視窗阻擋機制擋下；因此先開分頁，複製剪貼簿的非同步動作放後面。
      wrap.querySelector(selector).addEventListener("click", () => {
        window.open(url, "_blank", "noopener");
        copyToClipboard().then(() => {
          showToast("已複製到剪貼簿，請在新分頁貼上");
        });
      });
    }
    bindAiShortcut("#btn-copy-chatgpt", AI_LINKS.chatgpt);
    bindAiShortcut("#btn-copy-claude", AI_LINKS.claude);

    return {
      show(mod, text, signature) {
        outputEl.value = text;
        labelEl.textContent = mod ? `（目前顯示：${mod.title}）` : "";
        currentSignature = signature;
        staleAlertEl.style.display = "none";

        const leftover = window.PromptAssembler.findLeftoverTokens(text);
        if (leftover.length) {
          tokensAlertEl.style.display = "block";
          tokensAlertEl.textContent =
            "⚠️ 這份 Prompt 可能組裝不完整，仍殘留未替換的欄位：" + leftover.join("、");
        } else {
          tokensAlertEl.style.display = "none";
        }

        wrap.style.display = "block";
        wrap.scrollIntoView({ behavior: "smooth", block: "start" });
      },
      markStale(signature) {
        if (currentSignature === null) return;
        staleAlertEl.style.display = signature !== currentSignature ? "block" : "none";
      },
    };
  }

  global.OutputPanel = { mount, showToast, attachPasteCleanup };
})(window);
