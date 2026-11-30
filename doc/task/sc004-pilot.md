# SC-004A｜XK SHOP 階段展示試點準備

2026-11-30。公共頁面僅為自主產品規劃及驗收規格（noindex）；無客戶名稱、無真實營運資料、無階段 Demo 連結。既有 Demo 仍由原 registry 管理。

## 既有來源查核（不是 M1 完成證明）

| 角色 | 已登錄來源版本 | 可確認證據 | 邊界 |
| --- | --- | --- | --- |
| 顧客端 | xk-shop-little-me `b9a3a9f9e5d286b1d2b9c4387152424caca8aad2` | [Shop checks push 46172104374](https://github.com/xk2022/xk-shop-little-me/actions/runs/46172104374)，成功 | 現有 Pages 是三款合成商品與離線結帳；不是配對後端 M1 驗收 |
| 店主端 | xk-app-little-me-inventory `53385dc0bff1753b29a664a246e4f8a486daec73` | [Owner demo export 45729403015](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/45729403015) PR 成功、[verify push 45729396743](https://github.com/xk2022/xk-app-little-me-inventory/actions/runs/45729396743) 成功 | 現有 reviewed snapshot 獨立瀏覽器示範；未證實與顧客端共用四 SKU 資料 |

來源 README 說明有 PostgreSQL 跨庫 M1 測試；上述已登錄兩個 exact SHA 未取得同一次配對 M1 驗收證據。未新增跨庫或真實交易測試，不宣稱 M1 已完成。原 `/little-me-shop/`、`/little-me-owner-demo/`、`/little-me-inventory/` 不改。

## 交付

- `/products/xk-shop/`：自主產品頁，M1–M3 各階段規劃。
- `/products/xk-shop/m1/`、`m2/`、`m3/`：雙角色驗收規格，各自無可操作版本。
- `/products/xk-shop/latest/`：待發布。
- [版本安全契約](sc007-version-contract.md) 先固定單層不可變 slug、配對證據及 latest 核准順序；未完成 SC-007 實作前，fail-closed pilot guard 不允許提升階段。
- 新增驗證測試與既有 Chromium 手機/桌面驗收；不變更 registry 或 workflow。

## 剩餘（SC-004 尚未完成）

1. 確認來源配對 SHA 與 M1 實際雙端驗收、四 SKU/缺貨/圖片/尺寸、桌機手機資料；若需來源功能調整，交由各來源 Repo 任務處理。
2. 實作 SC-007 不可變發布版本契約、配對審核與 latest 指標，取得核准供公開的雙 role artifact。
3. 按既有 Hub release gate、完整 CI、live 驗證及 latest promotion，才將 M1 標記完成；M2/M3 維持規劃。
回復本 PR 不改既有 registry 或 Demo 路由。
