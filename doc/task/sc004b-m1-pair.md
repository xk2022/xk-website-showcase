# SC-004B｜M1 雙角色配對驗收與版本發布準備

2026-11-30（Asia/Taipei）。狀態：來源配對驗收通過；公開階段版本尚未建立或核准。

## 固定配對候選

| 角色 | Exact source SHA | 來源 CI |
| --- | --- | --- |
| 店主端與測試後端 | `a777f79af2cb230dd8edecc344549834a4fe7fc4` | [verify push 46169695797](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46169695797)、[owner demo export 46169695765](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46169695765) 成功 |
| 顧客端 | `da53eb23c1b63e31512119915fd1cd9dbb1ac6ca` | [Shop checks 46340743819](https://github.com/xk2022/xk-shop-little-me/actions/runs/46340743819) 成功；[PR #3](https://github.com/xk2022/xk-shop-little-me/pull/3) 已合併 `94d8e925b4ece72e21fe6185f424916da2f2c257`，兩 commit tree 相同 |

獨立配對驗收：[Inventory PR #35](https://github.com/xk2022/xk-app-little-me-inventory/pull/35)（僅限驗收、未合併）、[run 46340766670](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46340766670)，成功。checkout 精確比對 SHA；PostgreSQL 17 disposable service、測試 profile 與合成資料；未連正式環境。驗收 artifact [paired-shop-m1](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46340766670/artifacts/15342605164) ID 15342605164，311740 bytes，checksum metadata sha256:f7f11606ff4d9eda1ffd15388636274e1f8c21523a658dc58d034f86e1798e98。這是 CI 驗收截圖 archive，非公開可部署 ZIP、未核准公開，不能作為 release digest。

## 驗收與修正

- 首次 [run 46339795307](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46339795307)、第二次 [run 46340141720](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46340141720) 失敗：顧客商品詳情動態資料在靜態參數路由觸發 DYNAMIC_SERVER_USAGE。
- 修正非 Demo 首頁及詳情等候實際 request、static params 僅用於離線模式；保留原靜態商城行為。第三次 [run 46340462140](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/46340462140) 通過。
- 最終 run 46340766670：手機店主建立商品、合成照片及尺寸表，兩色各兩尺寸共 4 SKU，各入庫 3；發布試穿、顧客手機讀取試穿與尺寸表、四 SKU 有貨、盤點一 SKU 為零後不可選；購物袋及模擬結帳，店主確認同張測試訂單；無頁面錯誤。補充桌面店主商品卡、顧客尺寸表與售罄狀態確認、手機/桌面無橫向溢出；CI 保留雙角色四張截圖（mobile-product、mobile-admin-inventory、desktop-product、desktop-admin-product）。
- 這是測試後端整合旅程，非公開靜態 Demo；不宣稱 M2/M3、正式交易或真實同步已上線。

## M1 r1 發布準備

| 角色 | 候選固定 slug（尚未登錄） | 條件 |
| --- | --- | --- |
| shop | xk-shop-m1-r1-shop | 固定上述來源 SHA，離線合成資料、獨立 base path、可讀尺寸表、4 SKU/售罄、不可真實結帳 |
| admin | xk-shop-m1-r1-admin | 固定上述來源 SHA，合成資料集、可重置、獨立 base path、照片/尺寸/庫存操作；不得向正式後端送資料 |

待 SC-007B 驗證不可變 release identity、角色配對與顯式 latest/rollback；兩端仍需產出角色各自審核的靜態 artifact（實際 ZIP digest、素材授權、CSP、資產與 deep link）、完整 Hub CI、Pages 及公開雙端驗收。現有 Little Me 既有入口完全不變，產品頁 M1 仍 in-development（來源驗收通過、公開待發布），沒有新 Demo、latest 維持待發布。不得把這個測試 archive 或既有不同 SHA 當作 M1 r1 公開版本。

回復：revert Hub 本 PR 即回復本次文字更新；若商城修正需回退，另循來源 repo PR 與 CI。驗收專用 PR 不合併正式 workflow。
