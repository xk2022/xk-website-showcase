# SC-002｜展示資料契約 v1

## 責任邊界

`config/showcases.json` 繼續是唯一實際發布 registry，保留 source SHA、ZIP digest、release gate、證據及原路徑；`config/catalog.json` 僅為公開內容設計，初始為空，SC-005 才遷移真實案例。SC-002 不把任何候選自動發布；SC-003 才接入頁面。合成資料僅在 tests/fixtures，不可發布。

## 資料字典

| 欄位 | 含義 |
| --- | --- |
| schemaVersion | 契約版本，目前 1 |
| id、slug | 穩定唯一識別、分類詳情路徑段；既有案例沿用 registry slug；新產品可獨立識別並參照已核准 Demo |
| title、brand | 公開作品名稱、品牌 |
| collection、siteType | 四個目的分類與既有六種網站種類，各自獨立 |
| summary、audience、problem、value | 已審核公開摘要、對象、問題、展示價值，不宣稱未證實成效 |
| status | planned、in-development、approved-demo、released、archived |
| visibility | draft 或 public，獨立於進度；draft 仍不可放私人資料 |
| indexPolicy | noindex 或 index；不得放寬對應 registry 或提案限制 |
| screenshot | null 或 path、alt、source（registry slug）、rights（已核准公開縮圖）；只允許該 Demo 既有縮圖路徑 |
| publishedDemoRef | null 或 registry slug；未核准不得連結 |
| relatedIds | 同 catalog 唯一 ID；不可自連、公開項目不可連 draft |
| milestones | 產品階段列表；同產品里程碑 ID 不重複 |

| 里程碑欄位 | 含義 |
| --- | --- |
| id、label、goal、scope | 階段識別、標籤、目標、範圍 |
| acceptanceSummary、releaseDate | 已核准的驗收摘要、實際日期；未核准 null |
| status、visibility | 獨立狀態；公開父項才可公開階段 |
| demoRefs、screenshots | 既有已列出的 registry slug 及其有權公開的縮圖 |
| limitations、publicSummary | 限制及公開階段摘要 |
| sourceReleaseRefs | 對應 demoRefs 的 registry slug；實際來源版本由 registry/evidence 解出，不複製 SHA/digest |

公開 planned / in-development / archived 可保留審核過的摘要，不能有 Demo、截圖、發布日期或驗收紀錄。approved-demo / released 仍需 public 才輸出連結；公開里程碑需核准父項、實際日期、驗收摘要、有效 Demo 與來源參照。歷史版本若需長期固定，先由 SC-007 建立獨立不可變發布紀錄或核准 registry 項；不能把目前可變 registry pin 冒稱舊版證據。

## 驗證與相容

- JSON Schema：config/catalog.schema.json；Node 24 無新依賴的有限 schema interpreter 與跨表檢查：scripts/catalog.mjs。拒絕未知欄位、保留字、重複識別、非法路徑、無效引用、權利/索引升級、未核准連結；文字語義、客戶同意與素材權利仍需人工審核，不能靠 schema 推斷。
- `publicDemoLinks` 僅從已驗證、public 且核准項目推導原始 Demo URL；不產生不存在的階段路徑。SC-003 對文案需 HTML escape，對 draft 必須排除於 HTML、公開資料、sitemap；noindex 不等於權限控制。
- `node --test tests/catalog.test.mjs`；現有 Hub CI 的 tests/*.test.mjs 自動納入四類合成 fixture、正負案例和真實空 catalog 驗證。
- 不改原 registry、建置輸出、首頁或發布設定。回復可 revert 本 PR；既有展示仍由原 registry 建置。
