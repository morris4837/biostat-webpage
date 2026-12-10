# ATELIER BIOSTATISTICA — 臨床生物統計與圖表客製化典藏系統

以 **Loro Piana 奢華低調（Quiet Luxury）** 羊絨米白與暖棕赤陶色調設計之全功能臨床生物統計網頁系統。支援 **純靜態 GitHub Pages 部署** 與 **本地 Python Seaborn 雙引擎模式**。

## 一、核心功能總覽
1. **01 資料工坊（Excel / CSV 直接上傳）**：支援 `.xlsx`、`.xls`、`.csv` 拖曳上傳、多工作表切換、自動辨識連續/二元/多分類別欄位、Shapiro 常態性篩檢與缺失值插補/排除。
2. **02 檢定選擇地圖（有母數 ↔ 無母數全 8 大情境）**：
   - 單一樣本 $t$ 檢定 ↔ Wilcoxon 符號等級檢定
   - 兩組獨立 Student / Welch $t$ ↔ Mann-Whitney $U$
   - 兩組配對 $t$ 檢定 ↔ 配對 Wilcoxon 符號等級檢定
   - 三組以上單因子 ANOVA / Welch ANOVA ↔ Kruskal-Wallis $H$
   - 事後兩兩比較：Tukey HSD、Bonferroni、Šidák ↔ Dunn 檢定（Bonferroni 校正）
   - 三組以上重複測量 ANOVA ↔ Friedman 檢定
   - 雙連續變數：Pearson $r$＋線性迴歸 ↔ Spearman $\rho$、Kendall $\tau$-b
   - 類別 × 類別：Pearson 卡方檢定（自動檢查期望值 $\ge 5$）↔ Fisher 精確檢定、McNemar 配對檢定
   - *依常態性、Levene 同質性與期望值自動建議檢定，並由研究者最終決定，自動撰寫選擇理由。*
3. **03 醫療生統 A（存活與多變項並排表）**：
   - Kaplan-Meier 存活曲線＋Log-Rank 檢定＋**風險人數表 (Number at Risk)**
   - Cox 比例風險迴歸：**「單變項 Crude HR vs 多變項 Adjusted HR 並排表」**（使用者自由勾選多變項因子並於下方註明篩選標準）＋ **HR 森林圖**
   - 相關矩陣熱圖、偏相關與多元線性迴歸並排表
4. **04 醫療生統 B（臨床論文三大進階模組 — 全數完成）**：
   - **2×2 表風險指標**：RR、OR、風險差 (RD)、NNT / NNH 與 95% CI
   - **診斷檢測評估**：ROC 曲線、AUC (Hanley-McNeil 95% CI)、最佳 Youden's $J$ 切點、敏感度、特異度、PPV、NPV
   - **樣本數與檢定力計算器**：獨立 $t$、配對 $t$、ANOVA、雙比例、存活 Schoenfeld HR 樣本數與檢定力曲線
5. **圖表深度客製化工作室**：即時調整標題、字型、字級、7 套期刊配色盤與個別色票、外框風格（Loro Piana / Seaborn Despine / SPSS 黑框）、座標軸範圍與刻度距，一鍵下載 **300-DPI PNG** 與 **向量 SVG**（本地啟動時亦支援 **Python Seaborn 原生渲染**）。
6. **05 報告典藏室**：一鍵儲存每次分析結果（自動持久化於瀏覽器與本地 `saved_reports/`），隨時檢視、編輯臨床結論，並匯出 **Word (`.doc`)**、**PDF** 與 **獨立 HTML 總報告**。

## 二、啟動與部署方式

### 方式 1：本地雙引擎啟動（含 Python Seaborn 原生渲染）
雙擊 `啟動生統網頁工具.bat`，或於終端機執行：
```bash
python server.py 8000
```
接著開啟瀏覽器前往 `http://localhost:8000`。

### 方式 2：純靜態啟動或推送至 GitHub Pages（路線 A）
```bash
python -m http.server 8000
```
或直接將本資料夾 `git push` 至 GitHub 儲存庫並於 `Settings -> Pages -> main` 開啟 GitHub Pages，所有統計檢定、Excel 上傳、圖表客製化與報告匯出皆可 100% 純前端運作！
