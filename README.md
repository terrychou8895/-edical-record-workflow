# 病歷工作流工具

Admission → Daily Progress → Procedure → Discharge 病歷工作流，表單化 Prompt 產生器。純靜態網頁（HTML/CSS/JS），無建置流程、無後端伺服器。

## 資料隱私

- 所有表單內容只在您的瀏覽器記憶體中組裝成 Prompt 文字，**不會傳送到本站或任何第三方伺服器**。
- 「產生 Prompt」後請自行複製、貼到您已核准使用的 AI 工具中生成病歷草稿。
- 草稿與「目前個案」共享狀態（Problem/Allergy/Medication List）使用瀏覽器 `localStorage` 保存，**僅存在單一裝置的單一瀏覽器內，不會跨裝置同步**，清除瀏覽器資料或換裝置即會消失；也可在各模塊頁按「清空本頁草稿」主動清除。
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

## 專案結構

```
index.html                 首頁：模塊導覽 + 架構圖 + 隱私聲明
modules/*.html              8 個模塊頁（極簡骨架，內容由 JS 動態渲染）
assets/css/style.css        共用樣式（響應式）
assets/js/nav.js            共用導覽列
assets/js/case-state.js     跨模塊共享狀態（Problem/Allergy/Medication List）
assets/js/prompts.js        8 個模塊的 Prompt 樣板與表單欄位設定（單一事實來源）
assets/js/form-renderer.js  通用表單渲染引擎
```

修改任何 Prompt 內容，只需要編輯 `assets/js/prompts.js`，不需要改動個別模塊頁面。

## 部署

本專案為純靜態檔案，可部署到任一靜態託管平台，例如：

- **Vercel**：於專案目錄執行 `npx vercel --prod`（第一次會引導登入/建立專案）。
- **Netlify**：於專案目錄執行 `npx netlify deploy --prod`，或直接把資料夾拖拉到 Netlify Drop。
- **GitHub Pages**：將專案推到 GitHub repo，於 repo 設定開啟 Pages，指向 root 目錄。

部署前請再次確認：本工具不含任何後端與資料庫，部署後任何人拿到網址都能開啟使用介面，但不會因此外洩任何病人資料（因為資料從未離開使用者自己的瀏覽器）。
