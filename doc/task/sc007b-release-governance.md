# SC-007B｜不可變階段版本治理

2026-11-30。治理實作與合成測試；真實 release ledger 初始空白。未發布 M1 固定版本、未更新 latest。

## 實作

- config/stage-releases.json：明確 version ledger（schemaVersion 1、releases、latest）。每版 product/milestone/revision 唯一、固定雙角色、合成 dataset、配對 SHA/CI、角色來源 SHA/CI、人工審核、artifact URL/digest、限制及核准證據。
- 新版本只允許 candidate；角色固定單層 slug、未列於原首頁且 noindex、使用現有 reviewed static snapshot。顧客來源 xk-shop-little-me、後台來源 xk-app-little-me（新庫）；舊 inventory 歷史證據不自動成為新庫驗收。
- PR/推送與目前基準 SHA 比對，歷史 identity/來源/hash 不可修改、不可刪除、approval 不可改寫；封存保留路徑。回復只改 latest 指標至已核准舊版，不能重寫 bytes；不自動回復網站部署。
- 公開商城來源需 exact successful push CI；私有後台與 cross-repo acceptance 證據由審核者在受控 repo 查閱並記錄，不向 Hub 注入私有來源憑證。Review 欄位是人工審核聲明、不是素材/個資自動判斷或私有 CI API 驗證。實際 ZIP integrity 仍由現有下載/解壓流程校驗。
- 候選需先經 Hub 發布及線上瀏覽器 smoke，再由獨立 PR 更新 approval；API 驗證以前一次成功 main 版本部署與 verify-stage step、該 commit 中的相同候選紀錄，且不接受失敗 run。latest 僅顯式指向 approved，無自動排序 promotion。
- Shop 使用 Next export、admin 使用本地互動 export，要求同 slug canonical、資產隔離、noindex、offline CSP（connect-src none、form-action none、object-src none、base-uri none、default-src self）。本機及 live 角色 smoke 阻斷外部/跨路徑/網路 API，390/1440px 驗證載入及 reload。真實操作驗收、素材審核與 release ZIP 生產仍由 SC-004C 負責。
- 產品計畫頁與既有 catalog 保持獨立；只有 approved ledger 產生雙角色連結，latest 指向指定 approved release，candidate 不列出；現有 public candidate URL 必須在呈現前已通過人工公開審核，noindex 不是存取權限。已封存路徑保持由 registry 服務，不加入最新連結。

## 驗收

合成兩階段、兩角色 fixture 驗證版本、錯誤 digest、未核准素材、角色配對、base path、CSP、歷史不可變、失敗部署/缺少對應 live 證據、回復指標及 no candidate link。既有 Hub 測試含實際 archive hash/extraction。現有正式 ledger 無候選，live stage smoke 明確為無項目；此階段不宣稱已驗收真實角色頁面。

SC-004B 已完成舊庫配對驗收；新後台 xk-app-little-me 正在分離，需以新庫重新確認 exact M1 pair，才可登記、建置與驗收 M1 r1。不得把舊庫截圖 archive 當作可部署 artifact。SC-007 最終整合須待 SC-004/005/006 完成。

回復：未有 stage version 時可 revert 本 PR；有歷史版本後不得以 revert 刪除歷史，需透過合法 rollback pointer PR 或另走核准下架流程。
