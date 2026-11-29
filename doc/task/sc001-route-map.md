# SC-001｜資訊架構、分類候選與相容路徑

日期：2026-11-29（Asia/Taipei）。基準：main `87536983ad03d643f24125ab4fd206a5670a3810`、[實際發布 registry](../../config/showcases.json)。本文件是 SC-001 設計交付；分類是**候選**，新路由尚未上線，不能當作客戶同意、正式營運或遷移核准。

## 1. 三個獨立維度

| 維度 | 選項 | 規則 |
| --- | --- | --- |
| 展示目的（collection） | products 自主產品、clients 客戶案例、templates 設計模板、labs 技術實驗 | 每個作品僅一個主要分類；關聯可跨分類，不能重複計數。客戶案例包含有明確對象的提案；必須標示提案，不宣稱正式委託。 |
| 網站種類（siteType） | LP、BRAND、CORP、APP、SHOP、AI | 保持既有名稱及判定；模板來源仍 LP，衣序舊來源仍 APP。AI 是可用種類，現況零件。 |
| 品牌（brand） | registry 現有品牌值 | 在全站已列出作品中至少兩件同品牌才提供品牌分組；單件仍能按分類/種類找到。 |

唯一身份採現有 slug 作為穩定 case ID（不使用 repo 名或品牌名；同 repo 可提供多個 Demo）。分類詳情不等同 Demo；產品級聚合與里程碑模型留 SC-002 至 SC-004，不能將已發布 Demo 的不同頁面冒稱歷史版本。現況 23 個唯一 slug，23 個列出、9 個禁止索引，20 個 static artifact、3 個固定公開來源建置；原始發布資訊由 registry 唯一管理。

## 2. 現況作品與候選路由

以下均為 registry 中的公開展示資料；「原 URL」指目前登錄路徑，不代表本卡重新驗收各 Demo 的線上狀態。「候選詳情」僅設計，未生成頁面。

| ID | 作品 | 主要分類候選 | 種類 | 品牌 | 原 URL（不變） | 候選詳情 | 現有公開策略 | 定位備註 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `carpentry` | 職人接案 LP Template | templates | LP | XK LP Template | `/carpentry/` | `/templates/carpentry/` | 列出／原允許索引 | 六產業通用接案模板 |
| `honest` | 宏能興業 | clients | LP | 宏能興業 | `/honest/` | `/clients/honest/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `march-tangbao` | 三月手工湯包 | clients | LP | 三月手工湯包 | `/march-tangbao/` | `/clients/march-tangbao/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `hongjia-birdnest` | 宏家燕窩 | clients | LP | 宏家燕窩 | `/hongjia-birdnest/` | `/clients/hongjia-birdnest/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `yupinyuan-bento` | 御品園港式燒臘 | clients | LP | 御品園港式燒臘 | `/yupinyuan-bento/` | `/clients/yupinyuan-bento/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `hongjia-brand` | 宏家燕窩 Brand | clients | BRAND | 宏家燕窩 | `/hongjia-brand/` | `/clients/hongjia-brand/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `yuan-guang-pcb` | 元廣科技｜概念提案 | clients | BRAND | 元廣科技 | `/yuan-guang-pcb/` | `/clients/yuan-guang-pcb/` | 列出／noindex | 非官方概念提案；維持原標示 |
| `consulting-chengce` | 澄策企業顧問工作室 | clients | LP | 澄策企業顧問 | `/consulting-chengce/` | `/clients/consulting-chengce/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `qiangang-windows` | 萬花筒塑鋼門窗 | labs | LP | 萬花筒塑鋼門窗 | `/qiangang-windows/` | `/labs/qiangang-windows/` | 列出／原允許索引 | 公開名稱為虛構品牌 |
| `truck-transport` | 萬花筒運輸 | labs | CORP | 萬花筒運輸 | `/truck-transport/` | `/labs/truck-transport/` | 列出／原允許索引 | 公開名稱為虛構品牌 |
| `longtong-logistics` | 隆通物流實業社 | clients | LP | 隆通物流 | `/longtong-logistics/` | `/clients/longtong-logistics/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `guanghai-software` | 廣海軟體有限公司 | clients | LP | 廣海軟體 | `/guanghai-software/` | `/clients/guanghai-software/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `taiyang-logistics` | 太陽國際物流 | clients | LP | 太陽國際物流 | `/taiyang-logistics/` | `/clients/taiyang-logistics/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `qingyun-packaging` | 青雲商店 | clients | LP | 青雲商店 | `/qingyun-packaging/` | `/clients/qingyun-packaging/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `esan-interior` | 一森室內設計 | clients | LP | 一森室內設計 | `/esan-interior/` | `/clients/esan-interior/` | 列出／原允許索引 | 需求導向展示；委託/上線狀態未確認 |
| `rotaract` | 扶青萬花筒 v2.0 | products | APP | 扶青萬花筒 | `/rotaract/` | `/products/rotaract/` | 列出／noindex | XK 合成互動 Demo |
| `little-me-inventory` | Little Me 商品與庫存 | clients | APP | Little Me | `/little-me-inventory/` | `/clients/little-me-inventory/` | 列出／noindex | Little Me 相關展示；不宣稱正式營運 |
| `little-me-owner-demo` | Little Me 店主後台 Demo | clients | APP | Little Me | `/little-me-owner-demo/` | `/clients/little-me-owner-demo/` | 列出／noindex | Little Me 相關展示；不宣稱正式營運 |
| `shengfengyang` | 昇豐陽食品｜品牌官網提案 | clients | BRAND | 昇豐陽食品 | `/shengfengyang/` | `/clients/shengfengyang/` | 列出／noindex | 非官方概念提案；維持原標示 |
| `logistics` | XK Logistics｜貨運物流管理平台 | products | APP | XK Logistics | `/logistics/` | `/products/logistics/` | 列出／noindex | XK 合成互動 Demo |
| `apparel-store` | 衣序 SELECT｜服飾商城 | labs | APP | 衣序 SELECT | `/apparel-store/` | `/labs/apparel-store/` | 列出／noindex | 服飾原型；不視為正式商城 |
| `rui-cafe` | 蕋咖啡 Rui Café｜品牌網站提案 | clients | BRAND | 蕋咖啡 Rui Café | `/rui-cafe/` | `/clients/rui-cafe/` | 列出／noindex | 非官方概念提案；維持原標示 |
| `little-me-shop` | Little Me｜小個子衣櫥 | clients | SHOP | Little Me | `/little-me-shop/` | `/clients/little-me-shop/` | 列出／noindex | Little Me 相關展示；不宣稱正式營運 |

交叉計數（依目前列出作品，不含重複品牌視圖）：

| Collection | LP | BRAND | CORP | APP | SHOP | AI | 合計 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| products | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| clients | 10 | 4 | 0 | 2 | 1 | 0 | 17 |
| templates | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| labs | 1 | 0 | 1 | 1 | 0 | 0 | 3 |
| 合計 | 12 | 4 | 1 | 5 | 1 | 0 | 23 |

品牌組：宏家燕窩（2：LP、BRAND）、Little Me（3：APP、APP、SHOP）。品牌跨不同類型時仍是一組，不將品牌名稱相似的衣序原型自動合併。其他 18 個作品皆屬單件品牌；原類型總覽維持可見。

## 3. Proposed route map

| 路徑 | 職責 | Canonical / 索引 |
| --- | --- | --- |
| `/` | 展示首頁，新增四分類入口，保留現有按類型／品牌查看 | 既有絕對 canonical，策略不變 |
| `/products/` | 自主產品入口 | 未發布；未來經內容與公開檢查後才允許索引 |
| `/clients/` | 客戶案例及明確標示的概念提案 | 同上；不在此揭露私下溝通內容 |
| `/templates/` | 設計模板入口 | 同上 |
| `/labs/` | 技術實驗入口 | 同上 |
| `/<collection>/<case-id>/` | 各案例的公開敘事、能力與 Demo 入口 | 自身絕對 canonical；初期 noindex,nofollow，直到個別公開及索引核准 |
| `/<existing-slug>/` 及其所有子路徑 | 現有互動 Demo、網站或畫面預覽 | 原 canonical、索引策略、資源根目錄與發布身份不變 |
| `/404.html` | 未知路徑友善返回 | 保留 noindex 與既有 Vite 404 行為 |

網址基底固定 `https://showcase.xplorekaleidoscope.com`。採尾斜線；不以分類頁重導取代 Demo、也不跨 canonical 指向不同內容。新詳情明確連至原 Demo；舊外部連結、書籤、原案例根路徑及深連結繼續有效。官網三套設計只連到總覽、分類或經核准的精選詳情（SC-006），不複製完整案例資料。SC-001 不生成新路由、不新增 sitemap reference。

~~~mermaid
flowchart TD
  H["Showcase 首頁"] --> P["四類分類列表"]
  H --> T["既有種類／品牌總覽"]
  P --> D["案例詳情"]
  D --> M["原 Demo URL"]
  T --> M
  D --> P
  M --> H
~~~

### 路徑保留與衝突

- 新路徑的第一段保留 `products`、`clients`、`templates`、`labs`；既有根資源 `index.html`、`404.html`、`robots.txt`、`manifest.json`、`.nojekyll` 及後續 Hub 根資源不得用作作品 slug。比對大小寫正規化與尾斜線。
- 現有 23 slug 與四個分類前綴無交集；各候選詳情一對一且唯一。後續註冊須先檢查保留名、重複 ID、大小寫、路徑穿越與編碼別名，SC-002 實作驗證。已有 slug 永不因分類改變；分類搬移時另核准舊詳情路徑保留/重導，不改 Demo。
- 404：未知分類或詳情顯示實際 404 並提供首頁及分類返回；禁止無條件將未知 URL 轉到首頁。既有 Vite 英文/預設語言錯誤頁行為原封不動；新前綴不加入既有 Vite fallback 白名單。
- 未核准或不列出資料不出現在分類、品牌篩選、詳情、公開資料與 sitemap；既有已公開不索引案例保留其原本可見性與提案標籤。不因 noindex 放寬公開審查。noindex、robots、隱藏與私有 repo 均不等於驗證存取；需保密的資料不交付靜態 Hub。

## 4. 導覽與篩選驗收設計

| 操作 | 桌面 | 手機（390px） | 驗收期望 |
| --- | --- | --- | --- |
| 首頁 → 分類 | 四分類並列清楚入口 | 兩欄或單欄卡片，標題可換行 | 四類可達、各分類名稱一致、無橫向捲動 |
| 分類 → 種類 | 可用 LP／BRAND／CORP／APP／SHOP／AI 篩選 | 可換行的可聚焦控制項 | 分類與種類交集、不重複、不改總計；無結果顯示空狀態 |
| 品牌篩選 | 全站多件品牌可選 | 同規則，控制項可觸控 | 全站門檻 ≥2，選定分類只呈現交集；不因篩選暫時只剩一件而改變品牌資格 |
| 重設／返回 | 明確清除與 breadcrumb | 返回分類、首頁均有可觸控連結 | 保留可分享的分類與篩選狀態（允許的 query 值；無效值回預設）；鍵盤 Tab/Enter 可操作 |
| 詳情 → Demo | 分離「了解案例」與「操作展示」 | 同樣兩個明確入口 | 原 Demo URL、noindex、標籤及返回 Hub 不變 |
| 未知路徑 | 404 有返回入口 | 同上 | 不顯示不存在的 Demo 或公開私人狀態 |

建議 SC-003 實際使用 Chromium、1440×810 桌面及 390×844 手機，測試上述旅程、焦點可見、觸控目標至少 44×44 CSS px、無溢出、無失效連結；以合成 fixture 驗證隱藏、交集、空結果及非法 query。SC-005 完成實際全量遷移驗證。此卡僅建立具體驗收規格，尚未執行新 UI 瀏覽器驗收。

## 5. 變更影響與回復

| 對象 | SC-001 本次 | 後續責任 |
| --- | --- | --- |
| registry、固定 SHA／ZIP digest、source gate | 不變 | SC-002 驗證引用，SC-007 管理發布及回復 |
| 首頁類型、品牌分類、縮圖、既有 URL | 不變 | SC-003 加法導覽，SC-005 回歸遷移 |
| 新分類及詳情頁 | 僅路由保留規劃 | SC-002 資料契約；SC-003 生成公版；SC-005 填入已核准內容 |
| INDEX／robots／canonical／404 | 不修改現況 | SC-003 實作新頁策略；SC-005 檢查真實發布 |
| 客戶溝通、規格、工作包、驗收原始資料 | 不搬移、不公開 | 各來源 repo 私有治理；只取核准摘要 |
| 官方網站 | 不改 | SC-006 接入已驗證 URL |
| XK SHOP M1–M3 | 不自動產生版本與假連結 | SC-004 分別記錄實際里程碑及驗收，SC-007 先定安全契約 |

回復：本卡僅文件；若不採用可 revert 本 PR，無需修改網域、既有發布 registry 或 rollback snapshot。未核准不得實際遷移 URL。

## 6. 靜態驗收

- 基準 registry 的 23 筆皆有唯一 ID、原 URL、主要分類候選、種類及候選詳情；23 個候選路徑唯一，分類前綴與現有 23 個 slug 無交集。
- 分類數量 2＋17＋1＋3＝23；種類總數 12＋4＋1＋5＋1＋0＝23；品牌門檻判斷如上。
- 現有 release registry、程式、Pages 設定不在本卡變更範圍；完整 CI 依現有流程獨立驗證。新 UI、實際路徑發布及客戶正式驗收未執行。
