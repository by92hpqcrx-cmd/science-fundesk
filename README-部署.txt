FunDesk 第一階段模組化
index.html 保留 HTML/CSS；原有內嵌 JavaScript 移至 fd-modules。
fd-source 為共用作用域的原始碼片段，不可單獨執行。修改後執行 python build-fundesk.py（需 Python、Node.js），同時提交原始碼與生成的 core.js。
不變更資料庫或登入設定。
