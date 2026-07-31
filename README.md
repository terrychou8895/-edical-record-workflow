# 病歷工作流工具

Admission → Daily Progress → Procedure → Discharge 病歷工作流，表單化 Prompt 產生器。純靜態網頁（HTML/CSS/JS），無建置流程、無後端伺服器。

## 資料隱私

- 所有表單內容只在您的瀏覽器記憶體中組裝成 Prompt 文字，**不會傳送到本站或任何第三方伺服器**。
- 「產生 Prompt」後請自行複製、貼到您已核准使用的 AI 工具中生成病歷草稿。
- 各個案（依床號區隔）的工作台 Raw Data、各模塊表單草稿使用瀏覽器 `localStorage` 保存，**僅存在單一裝置的單一瀏覽器內，不會跨裝置同步**，清除瀏覽器資料或換裝置即會消失；也可在各模塊頁按「清空本頁草稿」或用個案切換器刪除個案來主動清除。個案之間的草稿互相隔離，不會混用；Discharge Summary 頁面的「從本個案已存草稿帶入」功能只讀取同一個案內已存的草稿，不會跨個案帶入。
- 所有 AI 產出皆為草稿，正式病歷須經醫師審閱簽署。

## 本機預覽

在專案目錄下啟動任一種靜態伺服器（不能直接用 `file://` 開啟，否則部分瀏覽器會擋掉 JS 模組載入）：

```bash
python3 -m http.server 8000
```

或：

```bash
npx serve .
```

然後瀏覽器開啟 `http://localhost:8000`。

## 建議使用流程：個案工作台

`workbench.html`（首頁「🚀 個案工作台」入口）是建議的主要入口，讓同一個病人只需要貼一次 Raw Data：

1. 貼上 Raw Data，按「產生問診缺漏補齊 Prompt」，複製貼到您的 AI 工具，取得缺漏清單。貼上時若偵測到常見缺漏（V/S、過敏史、Code Status、藥物劑量單位、症狀發作時間等未提及），會顯示提醒，僅供參考、不影響產生 Prompt。
2. 回到工作台，直接在同一個 Raw Data 欄位補上缺漏的資訊（不用開新欄位）。
3. 選擇科別模式，按需要的病歷類型（Admission／Progress Note）一鍵產生 Prompt，皆共用同一份 Raw Data；Admission Note 產出的 Problem／Allergy／Medication List 需自行複製，貼到 Progress Note／Discharge Summary 頁面的對應欄位作為基準（不會自動帶入）。
4. Procedure Note、Discharge Summary、Weekly SBAR、On-call 交班這幾個模塊輸入結構不同，在各自頁面操作。Discharge Summary 頁面可按「從本個案已存草稿帶入」，彙整同個案 Admission／Progress Note 頁面已存的原始輸入草稿，帶入後可自行編輯刪改。

## 加到主畫面／離線使用（PWA）

本站是可安裝的 PWA：手機瀏覽器選單選「加入主畫面」，之後可像 App 一樣一鍵開啟（預設打開個案工作台）；也註冊了 Service Worker，會把靜態資源快取到裝置上，值班網路不穩時已載入過的頁面仍可開啟。

⚠️ **維運提醒**：每次修改 HTML/CSS/JS 內容並部署後，都要把 `sw.js` 檔案開頭的 `CACHE_NAME` 版本號 +1（例如 `medrecord-cache-v1` → `v2`），否則使用者裝置會持續吃到舊版快取，看不到最新內容。

## 專案結構

```
index.html                  首頁：推薦入口卡片 + 模塊導覽 + 架構圖 + 隱私聲明
workbench.html               個案工作台：單一 Raw Data 入口，快速產生多種病歷 Prompt
modules/*.html                7 個個別模塊頁（進階用，極簡骨架，內容由 JS 動態渲染）
manifest.json                 PWA 安裝設定（圖示、啟動頁、主題色）
sw.js                          Service Worker：cache-first 離線快取（記得改動內容後要+1版本號）
assets/icons/*.png             PWA 圖示（192/512/apple-touch-icon）
assets/css/style.css         共用樣式（響應式）
assets/js/nav.js             共用導覽列
assets/js/sw-register.js     註冊 Service Worker
assets/js/case-manager.js    多個案管理（依床號區隔的 Raw Data／各模塊草稿，含舊版資料清除）
assets/js/prompts.js         7 個模塊的 Prompt 樣板與表單欄位設定（單一事實來源，含跨模塊共用規則 SHARED_RULES）
assets/js/assembler.js       共用的 Prompt 組裝邏輯（{{RULE:xxx}} 展開共用規則 + {{TOKEN}} 取代欄位值 + 殘留token檢查 + 貼上清理）
assets/js/output-panel.js    共用的輸出面板（複製/AI捷徑按鈕/殘留token警示/資料新鮮度提示）
assets/js/gap-scanner.js     客戶端規則式缺漏偵測（純本地 regex，僅提醒不阻擋）
assets/js/form-renderer.js   個別模塊頁的通用表單渲染引擎
assets/js/workbench.js       個案工作台頁面邏輯
```

修改任何 Prompt 內容，只需要編輯 `assets/js/prompts.js`，不需要改動個別模塊頁面或工作台。

## 部署

本專案為純靜態檔案，可部署到任一靜態託管平台，例如：

- **Vercel**：於專案目錄執行 `npx vercel --prod`（第一次會引導登入/建立專案）。
- **Netlify**：於專案目錄執行 `npx netlify deploy --prod`，或直接把資料夾拖拉到 Netlify Drop。
- **GitHub Pages**：將專案推到 GitHub repo，於 repo 設定開啟 Pages，指向 root 目錄。

部署前請再次確認：本工具不含任何後端與資料庫，部署後任何人拿到網址都能開啟使用介面，但不會因此外洩任何病人資料（因為資料從未離開使用者自己的瀏覽器）。
