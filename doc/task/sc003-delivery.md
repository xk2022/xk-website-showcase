# SC-003｜公版與公開內容審核

保留原首頁類型與品牌分組以及所有 Demo URL；新增四個分類列表，Catalog 為空時顯示籌備中。未將 fixture、草稿、原始資料複製到 dist。詳情由經驗證 public Catalog 產生；產品與客戶案例共用結構、案例另有需求摘要及交付／提案身份，分類與詳情不替代原 Demo。沒有核准資料時顯示未提供，不造假。分類 noindex，詳情遵循既有 Catalog indexPolicy；不新增 sitemap，後續索引流程由 SC-005/007 審核。

## 資料與治理

可選 presentation：clientConsent（anonymous/approved/not-applicable）、caseKind（proposal/delivered/product）、solution、features、architecture、decisions、nextSteps、limitations、roles。匿名客戶需使用匿名名稱及品牌、不得連可識別 Demo；有明確同意才可列名，已交付聲明須有 released 及核准。既有 SC-002 欄位相容；公開前仍需人工審查摘要本身不可含身分識別資料。可選 milestone.demoPresentation：versionLabel、roles、limitations；目前來源版本由正式 manifest/registry 取得，不冒稱歷史快照。尚未核准及封存不產生 Demo 連結。

來源 repo 負責需求、訪談、設計、架構、工作包、測試、驗收；若 repo 公開則保存於受控私有位置。以需求、決策、工作包及里程碑 ID、release reference 在受控文件中對照；公開摘要不直接連私有資料。發布前責任人檢查客戶名稱與素材權利、合成資料、公開摘要、角色和限制、實際日期/版本、提案與交付狀態、網址及索引，未核准維持 draft 或匿名、不得發布實際連結。SC-007 定版本治理後才能真正發布 SC-004 階段版本。

## 驗收與回復

CI：既有單元測試新增四類公版、空狀態、匿名/授權、封存、草稿、路由碰撞和 Demo 連結；Chromium 390/1440px 測試正式組合首頁及四分類、隔離暫存 fixture 的篩選、鍵盤返回、圖片、時間線、匿名案例、封存。Fixture 不進 dist；暫存清理。保留既有完整建置及公開驗證。回復 revert 本 PR，不改 registry、source SHA、網域或既有路徑。
