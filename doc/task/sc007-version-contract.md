# SC-007A｜階段版本安全契約（SC-004 前置）

日期：2026-11-30。設計契約，非正式發布核准。現有單一 Pages 網域、來源 CI gate、sha256 artifact、權限隔離與 release guard 全數維持；本契約不修改 workflow。

## 固定版本與路由

採現有單層 slug 規則，避免未驗證的多層 bundle：每個角色獨立不可變入口 `/xk-shop-m1-r1-shop/`、`/xk-shop-m1-r1-admin/`（候選命名，尚不存在）；M2/M3 同規則。修正另配 r2，不覆蓋 r1。說明頁 `/products/xk-shop/m1/` 等只連核准的固定入口，`/products/xk-shop/latest/` 是明確的核准指標，未核准前顯示待發布；不得使用日期排序或私有 HEAD 自動提升。雙角色頁先使用共享合成資料契約，若獨立本機狀態不共享，必須明示，不宣稱同步。

## Release record（後續 SC-007 實作及驗證）

| 欄位 | 不可變規則 |
| --- | --- |
| productId, milestoneId, revision | 組合唯一，r1 起；新修正另版本 |
| role (shop/admin), demoSlug | 每階段每版本必須恰有兩角色且 slug 唯一；舊 slug 不重用 |
| sourceRef | 完整 source SHA、來源 repo 與來源 CI run/job 結果相符；來源驗收包含合成資料版本、配對版本及雙角色驗收 |
| artifact | 由現有 registry 的已審核固定 release URL + SHA-256 + sourceSha 引用，不複製 ZIP 或機密內容；實際 bytes/digest 由既有 Hub 驗證 |
| scope/limitations | 角色、禁止正式資料、合成資料集、可重置流程、未連接的功能 |
| acceptance | 來源驗收及手機/桌面截圖權利、核准公開摘要、Hub CI、發布結果與 live 驗證；證據分階段記錄 |
| latest pointer | 空值或已公開驗證且核准的 product/milestone/revision；更新需顯式批准；不能指向 candidate/failed/archived |

私有來源僅採審核後的 checksum-pinned 靜態產物；公開來源保留 exact CI gate。若採多層路徑須另驗證 builder、basename、直接深連、404、CSS/JS 資產與不少於兩階段兩角色，未完成不採用。每個階段 export 本地資產、CSP connect-src none、無真實付款、通知、後端請求；禁止真實客戶與憑證。公開 noindex，不等於存取限制。

## Promotion 順序

1. 來源 Repo 在隔離測試環境執行雙端配對流程；保留完整 SHA、CI、合成資料與截圖證據，不向正式 DB 寫入。
2. 人工核准可公開素材及摘要、資料權利與角色限制；分別建立單層固定路由與確認 hash-pinned runtime。
3. 登記候選 registry、驗證 exact SHA/digest、路徑隔離、CSP、直接開啟及雙角色流程；完整 Hub PR CI。
4. 合併 main，既有鮮度 gate 驗證，再 Pages deploy 與 live HTTP/資產/互動驗證。失敗禁止更新 latest；保留先前核准指標，若公開部署失敗則走既有 rollback PR，不能聲稱自動回復。
5. 僅於實際 live 測試成功後以獨立核准 PR 更新 latest 指標，保留歷史路徑，並再次驗證公開結果。更新 latest 不得改動舊版本 bytes。
6. 封存不等於刪除；侵權/私隱下架另行核准，必要時刪除公開資產並保留非敏感內部證據。

SC-004 初始計畫頁採 fail-closed guard：若嘗試將 XK SHOP 或任何階段升為已核准、加入假 Demo，建置失敗；待 SC-007 實作不可變版本/指標驗證與發布流程並有雙端驗收，才另行替換 guard。最終需使用兩階段兩角色合成 fixture 驗證重複版本、錯誤 hash、未核准素材、base path、歷史與失敗 rollback；此文件不宣稱已完成最終驗收。

