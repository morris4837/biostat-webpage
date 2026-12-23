# ATELIER BIOSTATISTICA — 臨床生物統計與圖表客製化典藏系統

以 **Loro Piana 奢華低調（Quiet Luxury）** 羊絨米白與胡桃夜色雙主題設計之 5 步驟導引式臨床生物統計網頁系統。支援 **100% 純前端 GitHub Pages 部署** 與 **本地 Python Seaborn 雙引擎模式**。

## 一、5 步驟引導式工作流程
1. **01 資料上傳**：支援 `.xlsx`、`.xls`、`.csv`、`.tsv` 拖曳上傳、多檔上傳與多工作表切換，或直接由 Excel / SPSS 複製貼上；即時顯示已上傳檔名清單、清除全部，以及原始筆數 vs 有效總筆數。
2. **02 缺失值清理與前處理**：
   - 缺失值處理策略（整筆刪除、自動鎖定核心欄位或自訂指定欄位刪除、中位數／平均數／眾數插補、Listwise 保留），切換策略皆以原始上傳資料重算，並可檢視「被剔除之缺失列」。
   - 次族群條件篩選、離群值排除，以及連續變數一鍵切分分組（中位數、自訂切點、三分位、四分位，採與 R / Dr. J 研究所一致之 `Low (≤ cutoff)` vs `High (> cutoff)` 區間規則）。
   - 支援匯出清理後之 `.xlsx` / `.csv` 資料表與變數總覽報告。
3. **03 統計分析**：
   - **類別 A（組間比較・相關・列聯表）**：3 步驟問答引導精靈，涵蓋單一樣本、兩組獨立／配對、多組 ANOVA / Kruskal-Wallis（含 Tukey / Dunn 事後比較）、重複測量 ANOVA / Friedman、Pearson / Spearman / Kendall 相關、卡方／Fisher／McNemar 檢定。
   - **類別 B（存活分析與多變項迴歸）**：Kaplan-Meier 存活曲線＋Log-Rank 檢定＋風險人數表、Cox 比例風險迴歸（單變項 Crude HR vs 多變項 Adjusted HR 並排表與森林圖）、相關矩陣熱圖與多元線性迴歸、羅吉斯迴歸（Crude OR vs Adjusted OR 並排表與森林圖）。
   - **類別 C（臨床流行病學・ROC・樣本數）**：2×2 表風險指標（RR、OR、RD、NNT / NNH）、ROC 曲線與最佳 Youden's J 切點（Sens / Spec / PPV / NPV）、樣本數與檢定力計算器。
4. **04 圖表繪製**：
   - 10 種直覺化視覺圖表畫廊（盒鬚散點、平均數 ± 95% CI 條圖、散點迴歸、配對斜率、列聯比例條圖、KM 存活曲線、ROC 曲線、相關矩陣熱圖、HR / OR 森林圖，以及同步統計結果圖表）。
   - 圖表深度客製化工作室：一鍵套用投稿規格（SCI 單欄／雙欄、PPT 大字版、系統預設）、7 套期刊配色盤與色票調整、字型字級、外框與座標軸設定，一鍵下載 **向量 SVG** 與 **300-DPI PNG**。
5. **05 結果匯出**：
   - 報告典藏與自訂批次匯出（Checkbox 多選、全選／取消全選、單筆匯出、全部匯出），支援 **原生 Word (`.docx`)**、**列印 PDF**、**獨立多檔 `.zip` 封存包** 及 **清理後 Excel (`.xlsx`)**。

## 二、啟動與部署方式

### 方式 1：線上直接使用（GitHub Pages）
直接前往：`https://morris4837.github.io/biostat-webpage/`（所有資料僅於本機瀏覽器運算，不上傳至任何伺服器）。

### 方式 2：本地雙引擎啟動（含 Python Seaborn 原生渲染）
雙擊 `啟動生統網頁工具.bat`，或於終端機執行：
```bash
python server.py 8000
```
接著開啟瀏覽器前往 `http://localhost:8000`。
