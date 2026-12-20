# V2 班級經營工作區／歷史遷移（2026.12.20-D，待驗證）
 
**V1 正式站與另外兩位教師不做任何修改。** V2 工作區只連既有獨立 V2 專案 `hqkbakpsdxwkelzgorcy`，只允許既定 V2 教師帳戶。絕對禁止把真實學生備份、密碼或金鑰放到 GitHub、聊天訊息或公開網址。

## 現有功能
- 班級建立、改名、停用／啟用；保留歷史。
- 學生新增、編輯，普通座位和實驗分組交換。
- 出勤例外紀錄、積分（沿用舊版積點／扣點計算）、習作／實驗／考試與待追蹤。
- V2 教學進度新增、學生歷史、逐班獨立讀取、完整工作副本私人 JSON 匯出。
- AI 適性速測原入口保留。

## 遷移順序（需要 Supabase 管理員）
1. 確認舊版專案與 V2 確實不同。**只在舊版 SQL Editor 執行唯讀**的 `supabase/v2/13_owner_export.sql`、`14_owner_backup.sql`（已有於 `fundesk-v2-migration` 分支）。確認所指定帳戶正是自己的原始教師帳號。記下來源 owner UUID、筆數、共用存檔，以及欄位大小；備份 JSON 只留在自己的裝置。
2. 到 V2 SQL Editor，檢查 `fd2_owner_archive_inventory` 與 `fd2_owner_import_archive` 是否已安裝和有資料。**若已匯入，不得重覆匯入或清除。** 若尚未匯入，使用遷移分支的 `deploy-owner-archive.sql` 和 `15_owner_import.sql` 指示，將私人備份交給管理員匯入函式 `fd2_import_owner_backup`，不要上傳至 GitHub；`16_owner_verify.sql` 比對來源 UUID、筆數、每列 SHA-256；必須全部吻合。
3. 只在 V2 專案安裝 `19_workspace.sql`。它不觸碰舊版表或存檔、不自動啟用工作副本。
4. 空工作區先執行 `19_workspace_smoke.sql`。必須正常結束並 rollback；不得用真實學生資料測試。若工作副本已存在，勿執行煙霧測試，另建獨立測試環境。
5. 確認來源 UUID、筆數及完整備份後，在 V2 執行 `select public.fd2_workspace_activate('<來源 owner UUID>'::uuid, <預期筆數>);`。會在單一交易中逐列複製並驗證原始 SHA-256、JSON、revision，拒絕覆蓋現有工作副本。保留原始唯讀 archive，工作副本修改僅影響 V2。
6. 用指定教師帳號登入 V2，先與 V1 核對班級數、每班名單、座位、出勤、點數、作業及歷史評量；先不要用真實學生進行測試。確定歷史數量一致後，僅用 V2 建立測試資料並確認舊版不變。
7. 之後 V2 登入讀取工作副本，不自動回寫 V1。若遇到 revision conflict 或網路未確認結果，先重新讀取核對，不自動重複寫入。切回舊版之前必須匯出 V2 新紀錄，避免兩邊紀錄分歧。

## 範圍限制
本階段完整保留 `fundesk_teacher_data` 的所有班級 JSON 欄位，但它**不等於整個 Supabase 備份**。原有聯絡簿、學生端登入、私有 Storage、獨立科學王／班寵／外部連結及其他額外資料表或 Edge Functions，必須另外盤點並針對 V2 搬遷，不能混用舊版憑證或 API。進階評量的原始 JSON 保留，尚未重建完整舊版評量互動。教學進度新增欄位不改寫原本進度格式。真實資料匯入與 SQL 煙霧測試需在獨立 V2 執行後才算完成。

前端單元測試：`node --test v2/workspace.test.mjs`。測試不包含真實 Supabase 登入或實際學生資料。