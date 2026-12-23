/* ==========================================================================
   ATELIER BIOSTATISTICA — Main Application Controller (app.js)
   ========================================================================== */

const App = (() => {
  const VAULT_KEY = 'atelier_biostat_vault_v1';

  const STAT_GLOSSARY = {
    shapiro: {
      title: "Shapiro-Wilk / Shapiro-Francia 常態性檢定",
      body: "檢驗連續數值是否近似常態分佈。p ≥ 0.05 代表近似常態，適合有母數檢定（t 檢定 / ANOVA）；p < 0.05 代表資料偏態，建議改用無母數檢定（Mann-Whitney / Kruskal-Wallis）。"
    },
    levene: {
      title: "Levene 變異數同質性檢定",
      body: "檢驗各組資料的離散程度（變異數）是否相等。p ≥ 0.05 可用經典 Student t / 單因子 ANOVA；若 p < 0.05 代表變異數不齊，建議改用 Welch t / Welch ANOVA。"
    },
    cohen_d: {
      title: "效果量 (Cohen's d / r / η²)",
      body: "衡量差異的「實際幅度」，不受樣本數大小膨脹影響。一般參考：Cohen's d 約 0.2 小、0.5 中、0.8 以上為大效果量；ANOVA η² ≥ 0.14 為大效果量。"
    },
    posthoc: {
      title: "事後兩兩比較 (Tukey / Bonferroni / Dunn)",
      body: "當三組以上整體檢定達顯著（p < 0.05）時，用來找出「究竟是哪兩組之間有差異」，並自動校正多重比較誤差，避免偽陽性。"
    },
    cramers_v: {
      title: "Cramér's V 類別關聯強度",
      body: "衡量兩個類別變數列聯表的關聯強度（範圍 0–1）。0.1 左右為弱關聯、0.3 為中等、0.5 以上為強關聯。"
    },
    logrank: {
      title: "Log-Rank (Mantel-Cox) 存活曲線檢定",
      body: "比較兩組或多組 Kaplan-Meier 存活曲線整體是否具統計顯著差異，並自動將追蹤期間失訪或未發病之設限 (Censored) 個案納入計算。"
    },
    hr: {
      title: "風險比 (Hazard Ratio, HR)",
      body: "Cox 比例風險迴歸核心指標。HR = 1 表無差異；HR > 1 表該因子會提高事件（死亡／復發）風險；HR < 1 表具保護作用。若 95% CI 不包含 1 即達顯著。"
    },
    partial_r: {
      title: "偏相關係數 (Partial r)",
      body: "在統計上「扣除（控制）其他勾選共變項的干擾」之後，自變數 X 與依變數 Y 之間純粹的線性關聯強度。"
    },
    rr: {
      title: "相對風險 (Relative Risk, RR)",
      body: "暴露組發病率 ÷ 非暴露組發病率（適用於世代研究或隨機對照試驗）。RR > 1 代表風險上升；RR < 1 代表具保護效果。"
    },
    or: {
      title: "勝算比 (Odds Ratio, OR)",
      body: "暴露組發病勝算 ÷ 非暴露組發病勝算（適用於病例對照研究與羅吉斯迴歸）；當事件發生率較低（< 10%）時，OR 數值近似 RR。"
    },
    rd: {
      title: "風險差 (Risk Difference, RD / ARR)",
      body: "暴露組與非暴露組事件發生率的絕對差值，直接反映每 100 位受試者增加或減少多少例事件。"
    },
    nnt: {
      title: "需治療／致害人數 (NNT / NNH)",
      body: "NNT = 1 / |ARR|，代表「平均需治療多少位病人，才能多預防 1 例不良事件」（數字越小療效越強）；若暴露使風險上升則稱為 NNH（需致害人數）。"
    },
    auc: {
      title: "ROC 曲線下面積 (AUC)",
      body: "衡量診斷指標區分陽性與陰性個案的整體準確度：0.5 等同隨機猜測、0.7–0.8 可接受、0.8–0.9 優良、0.9 以上極佳。"
    },
    youden: {
      title: "Youden's J 最佳診斷切點",
      body: "計算公式 J = 敏感度 + 特異度 − 1（範圍 0–1）。最大化 Youden's J 的數值即為同時兼顧敏感度與特異度的最佳門檻切點。"
    },
    ppv_npv: {
      title: "陽性／陰性預測值 (PPV / NPV)",
      body: "PPV 為檢驗呈陽性者實際患病的機率；NPV 為檢驗呈陰性者實際未患病的機率。兩者皆會隨族群疾病盛行率而改變。"
    },
    lr: {
      title: "似然比 (Likelihood Ratio, LR+ / LR−)",
      body: "不受盛行率影響的診斷力指標。LR+ 越大（如 > 5 或 > 10）越有力支持確診；LR− 越小（如 < 0.2 或 < 0.1）越有力排除疾病。"
    },
    power: {
      title: "統計檢定力 (Statistical Power, 1 − β)",
      body: "當組間真實存在差異時，研究能成功檢出顯著結果（避免偽陰性）的機率；臨床研究與 IRB 計畫書通常要求目標檢定力 ≥ 80%（0.80）。"
    },
    outlier: {
      title: "離群值偵測 (Tukey 1.5 × IQR 規則)",
      body: "依據四分位距 IQR = Q3 − Q1 計算上下界 [Q1 − 1.5×IQR, Q3 + 1.5×IQR]。超出範圍的極端數值可能是輸入錯誤或極端個案，可一鍵排除並重新檢定以做敏感度分析。"
    },
    c_stat: {
      title: "模型判別力 (C-statistic / AUC) 與 Nagelkerke R²",
      body: "C-statistic 等同於預測機率之 ROC 曲線下面積 (AUC)，衡量羅吉斯迴歸區分陽性與陰性個案的能力；Nagelkerke R²（0–1）則衡量多變項模型的整體解釋力。"
    }
  };

  function termTip(key) {
    if (!STAT_GLOSSARY[key]) return '';
    return `<button type="button" class="term-help no-print" data-term="${key}" aria-label="查看統計術語說明">?</button>`;
  }

  function setupTermTooltips() {
    const tip = document.getElementById('lpTermTooltip');
    if (!tip) return;
    let activeEl = null;

    function positionAndShow(target) {
      const info = STAT_GLOSSARY[target.dataset.term];
      if (!info) return;
      activeEl = target;
      tip.innerHTML = `<div class="term-tooltip-title">${esc(info.title)}</div><div class="term-tooltip-body">${esc(info.body)}</div>`;
      tip.classList.add('show');
      tip.setAttribute('aria-hidden', 'false');

      const rect = target.getBoundingClientRect();
      const tw = tip.offsetWidth || 290;
      const th = tip.offsetHeight || 88;
      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(12, Math.min(window.innerWidth - tw - 12, left));
      let top = rect.top - th - 10;
      if (top < 12) top = rect.bottom + 10;
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
    }

    function hideTip() {
      activeEl = null;
      tip.classList.remove('show');
      tip.setAttribute('aria-hidden', 'true');
    }

    document.addEventListener('mouseover', e => {
      const btn = e.target.closest('.term-help');
      if (btn) positionAndShow(btn);
    });
    document.addEventListener('mouseout', e => {
      const btn = e.target.closest('.term-help');
      if (btn && btn === activeEl) hideTip();
    });
    document.addEventListener('focusin', e => {
      const btn = e.target.closest('.term-help');
      if (btn) positionAndShow(btn);
    });
    document.addEventListener('focusout', e => {
      const btn = e.target.closest('.term-help');
      if (btn && btn === activeEl) hideTip();
    });
    document.addEventListener('click', e => {
      const btn = e.target.closest('.term-help');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (activeEl === btn && tip.classList.contains('show')) hideTip();
        else positionAndShow(btn);
      } else if (activeEl) {
        hideTip();
      }
    });
    window.addEventListener('scroll', () => { if (activeEl) hideTip(); }, { passive: true });
  }

  function goToStep(tabId) {
    switchTab(tabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const state = {
    activeTab: 'data',
    datasetName: '',
    rawWorkbook: null,
    uploadedFiles: [],    // [{ id, name, size, ext, workbook, sheetNames, activeSheet, rows, rowCount, colCount, missingCells }]
    activeUploadId: null,
    rawRows: [],
    rows: [],
    columns: [], // [{ name, type: 'numeric'|'binary'|'categorical', autoType, isOverridden, isNumeric, missing, uniqueCount, levels, desc }]
    missingStrategy: 'drop_all',
    missingScopeMode: 'all', // 'all' | 'selected'
    missingScopeUserTouched: false,
    missingTargetCols: new Set(),
    missingReport: null,
    previewMode: 'first', // 'first' | 'affected' | 'removed'
    colTypeOverrides: {}, // { [colName]: 'numeric' | 'binary' | 'categorical' }
    valueLabels: {},      // { [colName]: { [rawVal]: labelText } }
    editingLabelCol: null,
    rowFilters: [],       // [{ id, col, op, value }]
    derivedGroups: [],    // [{ newCol, sourceCol, mode, cutoff, summary }]
    outlierExcludedCols: new Set(),
    preOutlierInfo: {},   // { [col]: { count, lowerFence, upperFence, samples } }
    ingestMode: 'file',

    statsCategory: 'map', // 'map' | 'medA' | 'medB'
    activeScenario: 'two_ind',
    userChosenBranch: 'auto', // 'auto' | 'parametric' | 'nonparametric'
    chartVariant: 'default',
    wizardOpen: false,
    wizardState: { goal: null, groups: null, pairing: null },
    copyLang: 'zh',

    medASub: 'km',
    coxMultiSelected: null,
    coxCriteriaText: '單變項 Cox 迴歸 p < 0.10 或具臨床重要意義之先驗共變項納入多變項模型。',
    regMultiSelected: null,
    regCriteriaText: '單變項相關 p < 0.10 及臨床干擾因子（如年齡、性別）納入多元線性迴歸與偏相關模型。',
    logMultiSelected: null,
    logOutcomeCol: null,
    logPosVal: null,
    logCriteriaText: '單變項羅吉斯迴歸 p < 0.10 或具臨床意義之共變項納入多變項調整模型。',

    medBSub: 'risk2x2',
    riskInputMode: 'dataset', // 'dataset' | 'manual'

    chartGalleryType: 'from_stats',
    lastStatsAnalysis: null,
    activeAnalysis: null, // { id, moduleTitle, subtitle, rationaleHtml, tablesHtml, interpretation, chartSpec, chartSvg }
    chartCustomCfg: {},
    activeChartPreset: 'loro_piana',
    backendOnline: false,
    vault: [],
    selectedVaultIds: new Set(),
    activeVaultReaderId: null
  };

  /* -------------------- Initialization -------------------- */
  function init() {
    const savedTheme = localStorage.getItem('atelier_theme') || 'cashmere';
    applyTheme(savedTheme, false);
    loadVaultFromStorage();
    setupDragAndDrop();
    setupGlobalPasteHandler();
    setupTermTooltips();
    checkPythonBackend();

    const { label, ...presetProps } = getChartPresetConfig('loro_piana');
    state.chartCustomCfg = { ...ChartStudio.defaultConfig(), ...presetProps, customColors: [] };
    syncStudioInputsFromCfg();
    renderEmptyChartStage();
    updateRibbon();
    renderDataTab();
  }

  function applyTheme(theme, redraw = true) {
    state.theme = theme;
    if (theme === 'nocturne') {
      document.documentElement.setAttribute('data-theme', 'nocturne');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      btn.textContent = theme === 'nocturne' ? '✦ 駝絨暖石' : '✦ 胡桃夜色';
    }
    localStorage.setItem('atelier_theme', theme);
    if (redraw && state.activeAnalysis) {
      if (state.activeChartPreset === 'loro_piana') {
        const isNoc = theme === 'nocturne';
        state.chartCustomCfg.bgColor = isNoc ? '#26201C' : '#F3ECE1';
        state.chartCustomCfg.plotBgColor = isNoc ? '#1E1916' : '#EAE0D0';
        state.chartCustomCfg.textColor = isNoc ? '#EFE6D8' : '#211B18';
        syncStudioInputsFromCfg();
        drawActiveChart();
      }
    }
  }

  function toggleTheme() {
    applyTheme(state.theme === 'nocturne' ? 'cashmere' : 'nocturne', true);
  }

  async function checkPythonBackend() {
    try {
      const resp = await fetch('/api/health', { method: 'GET' });
      if (resp.ok) {
        state.backendOnline = true;
        const el = document.getElementById('backendStatus');
        el.textContent = 'Python Seaborn + Vector Dual Engine';
        el.classList.add('online');
        document.getElementById('btnPythonSeaborn').style.display = 'inline-flex';
        // Sync server-stored reports if any
        const rResp = await fetch('/api/reports');
        if (rResp.ok) {
          const sData = await rResp.json();
          if (Array.isArray(sData.reports) && sData.reports.length > state.vault.length) {
            state.vault = sData.reports;
            saveVaultToStorage(false);
            renderVault();
          }
        }
      }
    } catch (_) {
      state.backendOnline = false;
    }
  }

  function toast(msg) {
    const t = document.getElementById('lpToast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escJsAttr(str) {
    return String(str ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '')
      .replace(/\n/g, '\\n')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderEmptyChartStage(customMsg = null) {
    const box = document.getElementById('chartCanvasBox');
    if (!box) return;
    const msg = customMsg || '請先於「01 資料上傳」上傳 Excel / CSV 檔案，即可於此點選 10 種圖表類型即時出圖。';
    box.innerHTML = `<div class="empty-data-placeholder" style="min-height:320px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px;">
      <div style="font-family:var(--font-serif); font-size:1.2rem; color:var(--lp-espresso);">尚無可顯示的統計圖表</div>
      <div>${esc(msg)}</div>
      ${!state.rawRows.length ? `<button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.goToStep('data')">← 前往第 1 步上傳資料</button>` : ''}
    </div>`;
  }

  function emptyDatasetPromptHtml(moduleLabel = '此分析模組') {
    if (state.rawRows.length > 0 && state.rows.length === 0) {
      return `
        <div class="lp-card" style="text-align:center; padding:36px 24px;">
          <div style="font-family:var(--font-serif); font-size:1.3rem; color:var(--lp-burgundy); margin-bottom:8px;">目前清理後有效筆數為 0 筆</div>
          <p style="color:var(--lp-taupe); font-size:0.88rem; max-width:500px; margin:0 auto 16px;">
            目前已上傳「${esc(state.datasetName)}」（原始 ${state.rawRows.length} 筆），但因整筆刪除條件涵蓋高缺失欄位而剩餘 0 筆。請返回第 2 步改選「指定關鍵欄位」或「插補策略」。
          </p>
          <button type="button" class="btn-lp btn-lp-primary" onclick="App.goToStep('clean')">← 返回第 2 步：02 缺失值清理</button>
        </div>`;
    }
    return `
      <div class="lp-card" style="text-align:center; padding:36px 24px;">
        <div style="font-family:var(--font-serif); font-size:1.3rem; color:var(--lp-espresso); margin-bottom:8px;">尚未上傳研究資料集</div>
        <p style="color:var(--lp-taupe); font-size:0.88rem; max-width:500px; margin:0 auto 16px;">
          請先至「第一步：01 資料上傳」上傳 Excel (.xlsx / .xls) 或 CSV 檔案（或直接貼上表格），系統即會自動清理缺失值並啟用${esc(moduleLabel)}。
        </p>
        <button type="button" class="btn-lp btn-lp-primary" onclick="App.goToStep('data')">← 前往第 1 步：01 資料上傳</button>
      </div>`;
  }

  function fmtP(p) {
    if (p === null || p === undefined || Number.isNaN(p)) return '—';
    const star = p < 0.05 ? ' *' : '';
    const txt = p < 0.001 ? '< 0.001' : p.toFixed(4);
    return p < 0.05 ? `<span class="sig-val">${txt}${star}</span>` : txt;
  }

  function switchTab(tabId) {
    if (tabId === 'map' || tabId === 'medA' || tabId === 'medB') {
      state.statsCategory = tabId;
      tabId = 'stats';
    }
    state.activeTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));

    if (tabId === 'data' || tabId === 'clean') {
      renderDataTab();
    } else if (tabId === 'stats') {
      selectStatsCategory(state.statsCategory);
    } else if (tabId === 'charts') {
      renderChartsTab();
    } else if (tabId === 'vault') {
      renderVault();
    }
  }

  function selectStatsCategory(cat) {
    state.statsCategory = cat;
    document.querySelectorAll('#statsCategoryBar .stats-cat-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.stcat === cat);
    });
    const pMap = document.getElementById('statsPaneMap');
    const pMedA = document.getElementById('statsPaneMedA');
    const pMedB = document.getElementById('statsPaneMedB');
    if (pMap) pMap.style.display = cat === 'map' ? 'block' : 'none';
    if (pMedA) pMedA.style.display = cat === 'medA' ? 'block' : 'none';
    if (pMedB) pMedB.style.display = cat === 'medB' ? 'block' : 'none';

    if (cat === 'map') {
      renderMapControls();
      runMapAnalysis();
      if (state.wizardOpen) renderTestWizard();
    } else if (cat === 'medA') {
      renderMedAControls();
      runMedAAnalysis();
    } else if (cat === 'medB') {
      renderMedBControls();
      runMedBAnalysis();
    }
  }

  /* -------------------- Missing Token & Raw Data Normalization Helpers -------------------- */
  const MISSING_TOKENS = new Set([
    '', 'NA', 'N/A', '#N/A', 'NAN', 'NULL', 'NONE', 'MISSING',
    '.', '-', '—', '–', '#VALUE!', '#DIV/0!', '#REF!', '#NAME?', '#NUM!'
  ]);

  function isMissingToken(v) {
    if (v === null || v === undefined) return true;
    if (typeof v === 'number') return Number.isNaN(v);
    const s = String(v).trim();
    if (s === '') return true;
    return MISSING_TOKENS.has(s.toUpperCase());
  }

  function parseNumericValue(v) {
    if (isMissingToken(v)) return NaN;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const cleaned = String(v).trim().replace(/,/g, '');
    if (cleaned === '') return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function formatFileSize(bytes) {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function normalizeRawRows(rawRows) {
    if (!Array.isArray(rawRows) || !rawRows.length) return [];
    // Gather union of all keys across rows in order of appearance
    const keySet = new Set();
    rawRows.forEach(r => {
      if (r && typeof r === 'object') Object.keys(r).forEach(k => keySet.add(k));
    });
    let colNames = [...keySet];

    // Drop phantom all-empty __EMPTY columns created by Excel formatting
    colNames = colNames.filter(col => {
      if (!/^__EMPTY/i.test(col)) return true;
      return rawRows.some(r => !isMissingToken(r?.[col]));
    });
    if (!colNames.length) return [];

    // Strip completely empty trailing/spacer rows (every cell missing) and clone cleanly
    const cleaned = [];
    for (const r of rawRows) {
      if (!r || typeof r !== 'object') continue;
      const hasAnyValue = colNames.some(c => !isMissingToken(r[c]));
      if (!hasAnyValue) continue;
      const obj = {};
      colNames.forEach(c => {
        const v = r[c];
        obj[c] = isMissingToken(v) ? '' : (typeof v === 'string' ? v.trim() : v);
      });
      cleaned.push(obj);
    }
    return cleaned;
  }

  function countMissingInRows(rows) {
    if (!rows.length) return 0;
    const cols = Object.keys(rows[0]);
    let count = 0;
    for (const r of rows) {
      for (const c of cols) {
        if (isMissingToken(r[c])) count++;
      }
    }
    return count;
  }

  /* -------------------- File Ingestion (Multi-File Excel & CSV) -------------------- */
  function setupDragAndDrop() {
    const dz = document.getElementById('dropZone');
    ['dragenter', 'dragover'].forEach(ev => {
      dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(ev => {
      dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('dragover'); });
    });
    dz.addEventListener('drop', e => {
      const files = e.dataTransfer?.files;
      if (files && files.length) ingestFiles(files);
    });
  }

  function handleFileSelect(event) {
    const files = Array.from(event.target.files || []);
    // Reset input value after snapshotting FileList so re-uploading the same filename always triggers onchange
    event.target.value = '';
    if (files.length) {
      return ingestFiles(files);
    }
    return Promise.resolve();
  }

  async function parseSingleFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
      const buf = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('\uFFFD')) {
        try { text = new TextDecoder('big5').decode(buf); } catch (_) { /* keep utf-8 */ }
      }
      const rawParsed = parseDelimitedText(text, ext === 'tsv' ? '\t' : ',');
      const rows = normalizeRawRows(rawParsed);
      if (!rows.length) throw new Error(`「${file.name}」無有效資料列。`);
      return {
        id: 'FILE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name: file.name,
        size: file.size,
        ext,
        workbook: null,
        sheetNames: [],
        activeSheet: '',
        rows,
        rowCount: rows.length,
        colCount: Object.keys(rows[0]).length,
        missingCells: countMissingInRows(rows)
      };
    }

    if (ext === 'xlsx' || ext === 'xls') {
      if (typeof XLSX !== 'undefined') {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        const rawParsed = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
        const rows = normalizeRawRows(rawParsed);
        if (!rows.length) throw new Error(`「${file.name}」工作表「${firstSheet}」無有效資料列。`);
        return {
          id: 'FILE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: file.name,
          size: file.size,
          ext,
          workbook: wb,
          sheetNames: [...wb.SheetNames],
          activeSheet: firstSheet,
          rows,
          rowCount: rows.length,
          colCount: Object.keys(rows[0]).length,
          missingCells: countMissingInRows(rows)
        };
      }
      if (state.backendOnline) {
        const fd = new FormData();
        fd.append('file', file);
        const resp = await fetch('/api/parse_excel', { method: 'POST', body: fd });
        const j = await resp.json();
        if (!resp.ok) throw new Error(j.error || 'Excel 解析失敗');
        const rows = normalizeRawRows(j.rows || []);
        if (!rows.length) throw new Error(`「${file.name}」無有效資料列。`);
        return {
          id: 'FILE-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: file.name,
          size: file.size,
          ext,
          workbook: null,
          sheetNames: [],
          activeSheet: '',
          rows,
          rowCount: rows.length,
          colCount: Object.keys(rows[0]).length,
          missingCells: countMissingInRows(rows)
        };
      }
      throw new Error('SheetJS 尚未載入，請確認網路連線或使用 python server.py 啟動。');
    }

    throw new Error(`不支援的檔案格式「${file.name}」，請上傳 .xlsx、.xls 或 .csv。`);
  }

  async function ingestFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const loaded = [];
    const errors = [];
    for (const file of files) {
      try {
        const entry = await parseSingleFile(file);
        // Replace existing entry if same filename was uploaded again, otherwise append
        const dupIdx = state.uploadedFiles.findIndex(f => f.name === entry.name);
        if (dupIdx >= 0) {
          state.uploadedFiles[dupIdx] = entry;
        } else {
          state.uploadedFiles.push(entry);
        }
        loaded.push(entry);
      } catch (err) {
        errors.push(err.message);
      }
    }

    if (loaded.length) {
      const latest = loaded[loaded.length - 1];
      activateUploadedFile(latest.id, true);
      if (loaded.length === 1) {
        toast(`✓ 已上傳並載入 ${latest.name}（${latest.rowCount} 筆 × ${latest.colCount} 欄）`);
      } else {
        toast(`✓ 已一次上傳 ${loaded.length} 個檔案，目前顯示：${latest.name}`);
      }
    } else {
      renderUploadedFilesList();
    }

    if (errors.length) {
      alert('部分檔案讀取失敗：\n' + errors.join('\n'));
    }
  }

  function renderUploadedFilesList() {
    const panel = document.getElementById('uploadedFilesPanel');
    const listEl = document.getElementById('uploadedFilesList');
    const countEl = document.getElementById('uploadedFilesCount');
    const clearBtn = document.getElementById('btnClearAllUploads');
    if (!panel || !listEl) return;

    const count = state.uploadedFiles.length;
    if (countEl) countEl.textContent = count;
    if (clearBtn) clearBtn.disabled = count === 0;

    if (count === 0) {
      panel.style.display = 'none';
      listEl.innerHTML = '';
      return;
    }

    panel.style.display = 'block';
    listEl.innerHTML = state.uploadedFiles.map(f => {
      const isActive = f.id === state.activeUploadId;
      const sheetTag = f.sheetNames.length > 1 ? ` · 工作表：${f.activeSheet} (共 ${f.sheetNames.length} 頁)` : (f.activeSheet ? ` · ${f.activeSheet}` : '');
      const missTag = f.missingCells > 0 ? ` · 原始含 ${f.missingCells} 格缺失` : ' · 無缺失';
      const rowMeta = (isActive && state.rawRows.length)
        ? `原始 ${f.rowCount} 筆 → 有效 ${state.rows.length} 筆 × ${f.colCount} 欄`
        : `原始 ${f.rowCount} 筆 × ${f.colCount} 欄`;
      return `
        <div class="uploaded-file-item ${isActive ? 'active' : ''}" onclick="App.activateUploadedFile('${escJsAttr(f.id)}')">
          <div class="uploaded-file-info">
            <div class="uploaded-file-name" title="${esc(f.name)}">📄 ${esc(f.name)}</div>
            <div class="uploaded-file-meta">${formatFileSize(f.size)} · ${rowMeta}${esc(sheetTag)}${missTag}</div>
          </div>
          <div class="uploaded-file-actions">
            ${isActive ? '<span class="uploaded-active-badge">使用中</span>' : '<span style="font-size:0.71rem; color:var(--lp-taupe);">點擊切換</span>'}
            <button type="button" class="btn-file-remove" title="移除此檔案" onclick="event.stopPropagation(); App.removeUploadedFile('${escJsAttr(f.id)}')">×</button>
          </div>
        </div>`;
    }).join('');
  }

  function activateUploadedFile(fileId, silent = false) {
    const entry = state.uploadedFiles.find(f => f.id === fileId);
    if (!entry) return;
    state.activeUploadId = entry.id;

    // Sync Excel worksheet selector if multi-sheet workbook
    const wrap = document.getElementById('sheetSelectorWrap');
    const sel = document.getElementById('sheetSelector');
    if (entry.workbook && entry.sheetNames.length > 1) {
      state.rawWorkbook = { name: entry.name, wb: entry.workbook, fileId: entry.id };
      sel.innerHTML = entry.sheetNames.map(n => `<option value="${esc(n)}" ${n === entry.activeSheet ? 'selected' : ''}>${esc(n)}</option>`).join('');
      wrap.style.display = 'block';
    } else {
      state.rawWorkbook = entry.workbook ? { name: entry.name, wb: entry.workbook, fileId: entry.id } : null;
      wrap.style.display = 'none';
    }

    const displayName = entry.activeSheet ? `${entry.name} [${entry.activeSheet}]` : entry.name;
    setRawDataset(displayName, entry.rows);
    renderUploadedFilesList();
    if (!silent) toast(`已切換至檔案：${displayName}`);
  }

  function removeUploadedFile(fileId) {
    const idx = state.uploadedFiles.findIndex(f => f.id === fileId);
    if (idx === -1) return;
    const removed = state.uploadedFiles[idx];
    state.uploadedFiles.splice(idx, 1);

    if (!state.uploadedFiles.length) {
      clearAllUploadedFiles(true);
      toast(`已移除「${removed.name}」，上傳區已恢復初始狀態`);
      return;
    }

    if (state.activeUploadId === fileId) {
      const next = state.uploadedFiles[Math.min(idx, state.uploadedFiles.length - 1)];
      activateUploadedFile(next.id, true);
      toast(`已移除「${removed.name}」，已自動切換至「${next.name}」`);
    } else {
      renderUploadedFilesList();
      toast(`已從清單移除「${removed.name}」`);
    }
  }

  function clearAllUploadedFiles(silent = false) {
    state.uploadedFiles = [];
    state.activeUploadId = null;
    state.rawWorkbook = null;
    state.datasetName = '';
    state.rawRows = [];
    state.rows = [];
    state.columns = [];
    state.missingStrategy = 'drop_all';
    state.missingScopeMode = 'all';
    state.missingScopeUserTouched = false;
    state.missingTargetCols = new Set();
    state.missingReport = null;
    state.previewMode = 'first';
    state.colTypeOverrides = {};
    state.valueLabels = {};
    state.editingLabelCol = null;
    state.rowFilters = [];
    state.derivedGroups = [];
    state.outlierExcludedCols = new Set();
    state.preOutlierInfo = {};
    state.coxMultiSelected = null;
    state.regMultiSelected = null;
    state.logMultiSelected = null;
    state.logOutcomeCol = null;
    state.logPosVal = null;
    state.lastStatsAnalysis = null;
    state.activeAnalysis = null;

    const fileInp = document.getElementById('fileInput');
    if (fileInp) fileInp.value = '';
    const sheetWrap = document.getElementById('sheetSelectorWrap');
    if (sheetWrap) sheetWrap.style.display = 'none';
    const missSel = document.getElementById('missingStrategy');
    if (missSel) missSel.value = 'drop_all';
    const missBanner = document.getElementById('missingResultBanner');
    if (missBanner) { missBanner.style.display = 'none'; missBanner.innerHTML = ''; }
    const scopeBox = document.getElementById('missingColScopeBox');
    if (scopeBox) { scopeBox.style.display = 'none'; scopeBox.innerHTML = ''; }
    const editor = document.getElementById('valueLabelEditorBox');
    if (editor) editor.style.display = 'none';
    ['mapResultArea', 'medAResultArea', 'medBResultArea'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '';
    });

    renderEmptyChartStage();
    renderUploadedFilesList();
    updateRibbon();
    renderDataTab();
    if (state.wizardOpen) renderTestWizard();
    if (state.activeTab === 'stats') selectStatsCategory(state.statsCategory);
    if (state.activeTab === 'charts') renderChartsTab();
    if (!silent) toast('已清除所有上傳檔案與暫存預覽資料');
  }

  function switchExcelSheet(sheetName) {
    if (!state.rawWorkbook) return;
    const { name, wb, fileId } = state.rawWorkbook;
    const rawParsed = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    const rows = normalizeRawRows(rawParsed);
    if (!rows.length) {
      toast(`工作表「${sheetName}」無有效資料列`);
      return;
    }
    const entry = state.uploadedFiles.find(f => f.id === fileId);
    if (entry) {
      entry.activeSheet = sheetName;
      entry.rows = rows;
      entry.rowCount = rows.length;
      entry.colCount = Object.keys(rows[0]).length;
      entry.missingCells = countMissingInRows(rows);
    }
    setRawDataset(`${name} [${sheetName}]`, rows);
    renderUploadedFilesList();
    toast(`已切換工作表：${sheetName}（${rows.length} 筆資料）`);
  }

  function parseDelimitedText(text, delim = ',', hasHeader = true) {
    // Auto-detect tab / semicolon / comma if header has tabs or semicolons
    const firstLine = (text.split(/\r?\n/).find(l => l.trim() !== '') || '');
    if (delim === ',') {
      if (firstLine.includes('\t')) delim = '\t';
      else if (firstLine.includes(';') && !firstLine.includes(',')) delim = ';';
    }

    const rows = [];
    let cur = '', row = [], inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === delim) { row.push(cur.trim()); cur = ''; }
        else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          row.push(cur.trim()); cur = '';
          if (row.some(c => c !== '')) rows.push(row);
          row = [];
        } else cur += ch;
      }
    }
    if (cur !== '' || row.length > 0) {
      row.push(cur.trim());
      if (row.some(c => c !== '')) rows.push(row);
    }
    if (!rows.length) return [];

    let headers, dataRows;
    if (hasHeader) {
      if (rows.length < 2) return [];
      const seen = {};
      headers = rows[0].map((h, idx) => {
        const base = h.replace(/^\uFEFF/, '').trim() || `Var_${idx + 1}`;
        seen[base] = (seen[base] || 0) + 1;
        return seen[base] > 1 ? `${base}_${seen[base]}` : base;
      });
      dataRows = rows.slice(1);
    } else {
      const maxCols = Math.max(...rows.map(r => r.length));
      headers = Array.from({ length: maxCols }, (_, i) => `Var_${i + 1}`);
      dataRows = rows;
    }

    return dataRows.map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] ?? ''; });
      return obj;
    });
  }

  /* -------------------- Excel / SPSS Direct Paste Import -------------------- */
  function switchIngestMode(mode) {
    state.ingestMode = mode;
    document.getElementById('ingestTabFile').classList.toggle('active', mode === 'file');
    document.getElementById('ingestTabPaste').classList.toggle('active', mode === 'paste');
    document.getElementById('ingestFilePane').style.display = mode === 'file' ? 'block' : 'none';
    document.getElementById('ingestPastePane').style.display = mode === 'paste' ? 'block' : 'none';
    if (mode === 'paste') {
      const ta = document.getElementById('pasteDataInput');
      if (ta) setTimeout(() => ta.focus(), 40);
    }
  }

  function setupGlobalPasteHandler() {
    document.addEventListener('paste', e => {
      if (state.activeTab !== 'data') return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const txt = e.clipboardData?.getData('text/plain') || '';
      if (txt.includes('\t') && txt.includes('\n')) {
        e.preventDefault();
        switchIngestMode('paste');
        document.getElementById('pasteDataInput').value = txt;
        ingestPastedData();
      }
    });
  }

  function clearPasteInput() {
    document.getElementById('pasteDataInput').value = '';
  }

  function ingestPastedData() {
    const rawText = (document.getElementById('pasteDataInput').value || '').trim();
    if (!rawText) {
      toast('請先從 Excel / SPSS 複製資料並貼上至輸入框');
      return;
    }
    const hasHeader = document.getElementById('pasteHasHeader').checked;
    const parsed = normalizeRawRows(parseDelimitedText(rawText, ',', hasHeader));
    if (!parsed.length) {
      toast('無法解析貼上內容，請確認至少包含 2 列（含標題列）且以 Tab 或逗號分隔');
      return;
    }
    state.activeUploadId = null;
    renderUploadedFilesList();
    document.getElementById('sheetSelectorWrap').style.display = 'none';
    setRawDataset(`貼上表格資料 (原始 ${parsed.length} 筆)`, parsed);
    toast(`✓ 已解析並載入貼上資料（有效總筆數 ${state.rows.length} 筆 × ${state.columns.length} 欄）`);
  }

  function setRawDataset(name, rawRows) {
    const cleanRaw = normalizeRawRows(rawRows);
    state.datasetName = name;
    state.rawRows = cleanRaw;
    state.colTypeOverrides = {};
    state.valueLabels = {};
    state.editingLabelCol = null;
    state.rowFilters = [];
    state.derivedGroups = [];
    state.outlierExcludedCols = new Set();
    state.preOutlierInfo = {};
    state.coxMultiSelected = null;
    state.regMultiSelected = null;
    state.logMultiSelected = null;
    state.logOutcomeCol = null;
    state.logPosVal = null;
    state.lastStatsAnalysis = null;
    state.activeAnalysis = null;
    state.missingScopeMode = 'all';
    state.missingScopeUserTouched = false;
    state.missingTargetCols = new Set();
    state.previewMode = 'first';
    const editor = document.getElementById('valueLabelEditorBox');
    if (editor) editor.style.display = 'none';
    const selEl = document.getElementById('missingStrategy');
    if (selEl) selEl.value = 'drop_all';
    applyMissingStrategy('drop_all', true);
  }

  function applyMissingStrategy(strategy, skipToast = false) {
    state.missingStrategy = strategy;
    const selEl = document.getElementById('missingStrategy');
    if (selEl && selEl.value !== strategy) selEl.value = strategy;

    const raw = state.rawRows;
    if (!raw.length) {
      state.rows = [];
      state.columns = [];
      state.missingReport = null;
      updateRibbon();
      renderDataTab();
      if (!skipToast) toast('請先於「01 資料上傳」選擇 Excel / CSV 檔案或貼上資料後，再選擇缺失值處理策略');
      return;
    }

    // Always rebuild strictly from immutable state.rawRows so switching strategies never compounds!
    const colNames = Object.keys(raw[0]);

    // Determine numeric nature cleanly (respecting manual categorical overrides for imputation!)
    const isNumCol = {};
    colNames.forEach(c => {
      const nonEmpty = raw.map(r => r[c]).filter(v => !isMissingToken(v));
      const numValid = nonEmpty.filter(v => Number.isFinite(parseNumericValue(v)));
      const rawIsNum = nonEmpty.length > 0 && (numValid.length / nonEmpty.length >= 0.85);
      const userOverride = state.colTypeOverrides[c];
      isNumCol[c] = (userOverride === 'binary' || userOverride === 'categorical') ? false : rawIsNum;
    });

    // Standardize raw rows into a fresh working copy and track original missing positions
    let rawMissingCells = 0;
    const colMissingCounts = {};
    colNames.forEach(c => { colMissingCounts[c] = 0; });
    const originallyMissingRows = new Set();

    let processed = raw.map((r, rIdx) => {
      const copy = { __rowId: rIdx };
      colNames.forEach(c => {
        const v = r[c];
        if (isMissingToken(v)) {
          copy[c] = '';
          rawMissingCells++;
          colMissingCounts[c]++;
          originallyMissingRows.add(rIdx);
        } else {
          const parsedNum = parseNumericValue(v);
          copy[c] = (isNumCol[c] && Number.isFinite(parsedNum)) ? parsedNum : String(v).trim();
        }
      });
      return copy;
    });

    let droppedRows = 0;
    let imputedCount = 0;
    const imputedDetails = [];
    const imputedCells = new Set(); // "rowId::col"

    // Identify 100%-empty columns (e.g. Patient Weight with 0 valid entries) so they never wipe out all rows
    const allEmptyCols = colNames.filter(c => colMissingCounts[c] === raw.length);
    const nonEmptyCols = colNames.filter(c => colMissingCounts[c] < raw.length);
    const colsWithPartialMissing = nonEmptyCols.filter(c => colMissingCounts[c] > 0);

    // Keep missingTargetCols valid for current dataset
    state.missingTargetCols.forEach(c => { if (!colNames.includes(c)) state.missingTargetCols.delete(c); });

    // For wide clinical / multi-omics tables (>10 cols), auto-detect core analysis columns when entering drop_all
    // so optional sparse clinical annotations (like Disease Free / Ethnicity / Subtype) don't wipe out the cohort!
    const corePattern = /(copy.?number|\bcna\b|\brna\b|\bmrna\b|expression|os_months|os_event|os_status|overall.?survival|progress.*free|\bpfs\b)/i;
    const detectedCoreAll = nonEmptyCols.filter(c => corePattern.test(c) && (colMissingCounts[c] / raw.length) < 0.5);
    const detectedCoreWithMissing = detectedCoreAll.filter(c => colMissingCounts[c] > 0);

    if (strategy === 'drop_all' && !state.missingScopeUserTouched) {
      if (nonEmptyCols.length > 10) {
        if (detectedCoreAll.length > 0) {
          state.missingScopeMode = 'selected';
          state.missingTargetCols = new Set(detectedCoreWithMissing);
        } else {
          // Fallback for wide non-omics tables: primary leading columns (first 6) with <20% missing
          const leadMiss = nonEmptyCols.slice(0, 6).filter(c => colMissingCounts[c] > 0 && (colMissingCounts[c] / raw.length) < 0.2);
          if (leadMiss.length > 0) {
            state.missingScopeMode = 'selected';
            state.missingTargetCols = new Set(leadMiss);
          }
        }
      } else {
        // For compact tables (<=10 cols): check all non-empty cols UNLESS >=50% sparse notes columns would drop >=50% of rows
        const sparseHighCols = nonEmptyCols.filter(c => (colMissingCounts[c] / raw.length) >= 0.5);
        const nonSparseMiss = nonEmptyCols.filter(c => colMissingCounts[c] > 0 && (colMissingCounts[c] / raw.length) < 0.5);
        const keptAllCount = nonEmptyCols.length > 0
          ? processed.filter(r => nonEmptyCols.every(c => r[c] !== '')).length
          : processed.length;
        if (sparseHighCols.length > 0 && keptAllCount <= raw.length * 0.5 && nonSparseMiss.length > 0) {
          state.missingScopeMode = 'selected';
          state.missingTargetCols = new Set(nonSparseMiss);
        } else {
          state.missingScopeMode = 'all';
        }
      }
    } else if ((strategy === 'impute_median' || strategy === 'impute_mean') && !state.missingScopeUserTouched) {
      state.missingScopeMode = 'all';
    }

    const targetCols = state.missingScopeMode === 'selected'
      ? [...state.missingTargetCols].filter(c => nonEmptyCols.includes(c))
      : nonEmptyCols;

    const removedRows = [];
    if (strategy === 'drop_all') {
      if (targetCols.length > 0) {
        const beforeN = processed.length;
        const kept = [];
        processed.forEach(r => {
          const missCols = targetCols.filter(c => r[c] === '');
          if (missCols.length === 0) {
            kept.push(r);
          } else {
            removedRows.push({ ...r, __missingCols: missCols });
          }
        });
        processed = kept;
        droppedRows = beforeN - processed.length;
      }
    } else if (strategy === 'impute_median' || strategy === 'impute_mean') {
      const fillVal = {};
      const fillMethod = {};
      targetCols.forEach(c => {
        const vals = processed.map(r => r[c]).filter(v => v !== '');
        if (!vals.length) { fillVal[c] = ''; return; }
        if (isNumCol[c]) {
          const nums = vals.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
          if (!nums.length) { fillVal[c] = ''; return; }
          fillVal[c] = Number((strategy === 'impute_median' ? StatsEngine.quantile(nums, 0.5) : StatsEngine.mean(nums)).toFixed(4));
          fillMethod[c] = strategy === 'impute_median' ? '中位數' : '平均數';
        } else {
          const freq = {};
          vals.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
          fillVal[c] = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
          fillMethod[c] = '眾數';
        }
      });

      const perColImputed = {};
      processed = processed.map(r => {
        const out = { ...r };
        targetCols.forEach(c => {
          if (out[c] === '' && fillVal[c] !== '') {
            out[c] = fillVal[c];
            imputedCount++;
            perColImputed[c] = (perColImputed[c] || 0) + 1;
            imputedCells.add(`${r.__rowId}::${c}`);
          }
        });
        return out;
      });

      Object.entries(perColImputed).forEach(([col, count]) => {
        imputedDetails.push({ col, method: fillMethod[col], fillValue: fillVal[col], count });
      });
    }

    let remainingMissingCells = 0;
    processed.forEach(r => {
      colNames.forEach(c => { if (r[c] === '') remainingMissingCells++; });
    });

    const sparseCols = Object.entries(colMissingCounts)
      .filter(([col, cnt]) => cnt > 0 && cnt < raw.length)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([col, cnt]) => ({ col, cnt, pct: (100 * cnt / raw.length) }));

    state.missingReport = {
      strategy,
      scopeMode: state.missingScopeMode,
      targetCols,
      detectedCoreAll,
      detectedCoreWithMissing,
      allEmptyCols,
      colsWithPartialMissing: colsWithPartialMissing.map(c => ({
        col: c,
        cnt: colMissingCounts[c],
        pct: (100 * colMissingCounts[c] / raw.length)
      })),
      rawRowCount: raw.length,
      afterRowCount: processed.length,
      droppedRows,
      rawMissingCells,
      remainingMissingCells,
      imputedCount,
      imputedDetails,
      imputedCells,
      originallyMissingRows,
      removedRows,
      sparseCols
    };

    // Apply user-defined value labels (e.g. 1 -> 男性, 2 -> 女性) cleanly on top of processed rows
    const labeledCols = Object.keys(state.valueLabels);
    if (labeledCols.length) {
      processed = processed.map(r => {
        const out = { ...r };
        labeledCols.forEach(col => {
          const map = state.valueLabels[col];
          if (!map || out[col] === '') return;
          const rawKey = String(out[col]);
          if (map[rawKey] !== undefined && map[rawKey] !== '') {
            out[col] = map[rawKey];
          }
        });
        return out;
      });
    }

    // Apply derived cut-off grouping columns (continuous -> Low/High, Tertiles, Quartiles, Custom cut)
    if (state.derivedGroups.length) {
      state.derivedGroups.forEach(dg => {
        const nums = StatsEngine.cleanNums(processed.map(r => r[dg.sourceCol])).sort((a, b) => a - b);
        if (nums.length < 2) return;
        let q50 = StatsEngine.quantile(nums, 0.5);
        let q33 = StatsEngine.quantile(nums, 1 / 3);
        let q67 = StatsEngine.quantile(nums, 2 / 3);
        let q25 = StatsEngine.quantile(nums, 0.25);
        let q75 = StatsEngine.quantile(nums, 0.75);
        const cutVal = dg.mode === 'custom' && Number.isFinite(Number(dg.cutoff)) ? Number(dg.cutoff) : q50;

        processed = processed.map(r => {
          const out = { ...r };
          const rawV = r[dg.sourceCol];
          if (rawV === '' || rawV === null || rawV === undefined || !Number.isFinite(Number(rawV))) {
            out[dg.newCol] = '';
            return out;
          }
          const v = Number(rawV);
          if (dg.mode === 'median') {
            out[dg.newCol] = v > q50 ? `High (>${q50.toFixed(2)})` : `Low (≤${q50.toFixed(2)})`;
          } else if (dg.mode === 'custom') {
            out[dg.newCol] = v > cutVal ? `> ${cutVal}` : `≤ ${cutVal}`;
          } else if (dg.mode === 'tertile') {
            out[dg.newCol] = v <= q33 ? 'T1 (Low)' : (v <= q67 ? 'T2 (Mid)' : 'T3 (High)');
          } else if (dg.mode === 'quartile') {
            out[dg.newCol] = v <= q25 ? 'Q1' : (v <= q50 ? 'Q2' : (v <= q75 ? 'Q3' : 'Q4'));
          }
          return out;
        });
      });
    }

    // Apply subgroup row filters
    if (state.rowFilters.length) {
      processed = processed.filter(r => state.rowFilters.every(f => {
        const v = r[f.col];
        if (v === '' || v === null || v === undefined) return false;
        const sVal = String(v).trim();
        const tVal = String(f.value).trim();
        if (f.op === 'eq') return sVal === tVal;
        if (f.op === 'neq') return sVal !== tVal;
        const nv = Number(v), nt = Number(f.value);
        if (!Number.isFinite(nv) || !Number.isFinite(nt)) return false;
        if (f.op === 'gt') return nv > nt;
        if (f.op === 'gte') return nv >= nt;
        if (f.op === 'lt') return nv < nt;
        if (f.op === 'lte') return nv <= nt;
        return true;
      }));
    }

    // Compute 1.5x IQR outlier fences BEFORE applying outlier exclusions (so excluded columns remember their fences)
    state.preOutlierInfo = {};
    if (processed.length) {
      Object.keys(processed[0]).filter(c => c !== '__rowId').forEach(col => {
        const nums = StatsEngine.cleanNums(processed.map(r => r[col]));
        const uniq = new Set(nums);
        if (nums.length >= 6 && uniq.size > 2) {
          const d = StatsEngine.describeNumeric(nums);
          if (d && d.iqr > 0) {
            const lowerFence = d.q1 - 1.5 * d.iqr;
            const upperFence = d.q3 + 1.5 * d.iqr;
            const outs = nums.filter(x => x < lowerFence || x > upperFence);
            state.preOutlierInfo[col] = {
              count: outs.length,
              lowerFence,
              upperFence,
              samples: outs.slice(0, 4).map(x => Number(x.toFixed(2)))
            };
          }
        }
      });
    }

    // Exclude outlier rows for any user-toggled columns
    if (state.outlierExcludedCols.size > 0) {
      const activeExcl = [...state.outlierExcludedCols].filter(c => state.preOutlierInfo[c]);
      if (activeExcl.length) {
        processed = processed.filter(r => activeExcl.every(col => {
          const v = r[col];
          if (v === '' || v === null || v === undefined) return true;
          const nv = Number(v);
          if (!Number.isFinite(nv)) return true;
          const info = state.preOutlierInfo[col];
          return nv >= info.lowerFence && nv <= info.upperFence;
        }));
      }
    }

    state.rows = processed;
    state.lastStatsAnalysis = null;
    profileColumns();
    updateRibbon();
    renderDataTab();
    if (state.wizardOpen) renderTestWizard();

    if (state.activeTab === 'stats') {
      selectStatsCategory(state.statsCategory);
    } else if (state.activeTab === 'charts') {
      renderChartsTab();
    } else if (state.activeTab === 'vault') {
      renderVault();
    }

    if (!skipToast) {
      const rep = state.missingReport;
      if (rep && rep.strategy === 'drop_all') {
        toast(rep.afterRowCount === 0
          ? `⚠ 整筆刪除後剩餘 0 筆（建議改用「保留原始缺失」或「插補」）`
          : `✓ 整筆刪除完成：刪除 ${rep.droppedRows} 筆含缺失列，保留 ${rep.afterRowCount} / ${rep.rawRowCount} 筆`);
      } else if (rep && (rep.strategy === 'impute_median' || rep.strategy === 'impute_mean')) {
        toast(rep.imputedCount > 0
          ? `✓ 缺失值插補完成：已插補 ${rep.imputedCount} 格（涵蓋 ${rep.imputedDetails.length} 個欄位）`
          : '✓ 資料集目前無缺失格數，無需插補');
      } else {
        toast('✓ 已恢復原始資料（各檢定自動排除缺失個案）');
      }
    }
  }

  function profileColumns() {
    if (!state.rawRows.length) { state.columns = []; return; }
    const colNames = state.rows.length
      ? Object.keys(state.rows[0]).filter(k => k !== '__rowId')
      : Object.keys(state.rawRows[0]).filter(k => k !== '__rowId');
    const total = state.rows.length;

    state.columns = colNames.map(name => {
      const vals = state.rows.map(r => r[name]);
      const nonEmpty = vals.filter(v => v !== '' && v !== null && v !== undefined);
      const missing = total - nonEmpty.length;
      const uniq = [...new Set(nonEmpty.map(v => String(v)))];
      const numVals = nonEmpty.map(parseNumericValue).filter(Number.isFinite);
      const isNumeric = nonEmpty.length > 0 && (numVals.length / nonEmpty.length >= 0.88);

      let autoType = 'categorical';
      if (uniq.length === 2) {
        autoType = (isNumeric && !uniq.every(u => u === '0' || u === '1')) ? 'numeric' : 'binary';
        if (isNumeric && uniq.every(u => u === '0' || u === '1')) autoType = 'binary';
      } else if (isNumeric && uniq.length > 2) {
        autoType = 'numeric';
      }

      const override = state.colTypeOverrides[name];
      let type = autoType;
      let isOverridden = false;
      if (override) {
        if (override === 'numeric' && !isNumeric) {
          type = autoType;
        } else {
          type = override;
          isOverridden = (override !== autoType);
        }
      }

      const desc = isNumeric ? StatsEngine.describeNumeric(numVals) : null;
      const freq = {};
      if (type !== 'numeric' || uniq.length <= 12) {
        nonEmpty.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
      }
      const outlierInfo = (type === 'numeric' && state.preOutlierInfo[name]) ? state.preOutlierInfo[name] : null;

      return {
        name,
        type,
        autoType,
        isOverridden,
        isNumeric,
        nValid: nonEmpty.length,
        missing,
        missingPct: total > 0 ? (100 * missing / total) : 0,
        uniqueCount: uniq.length,
        levels: uniq.slice(0, 15),
        freq,
        desc,
        outlierInfo
      };
    });
  }

  /* -------------------- Manual Column Type Override & Value Labels -------------------- */
  function setColumnTypeOverride(colName, newType) {
    const col = state.columns.find(c => c.name === colName);
    if (!col) return;
    if (newType === 'numeric' && !col.isNumeric) {
      toast(`「${colName}」含非數值文字，無法轉為連續數值欄位`);
      renderDataTab();
      return;
    }
    if (newType === col.autoType) {
      delete state.colTypeOverrides[colName];
    } else {
      state.colTypeOverrides[colName] = newType;
    }
    profileColumns();
    renderDataTab();
    if (state.wizardOpen) renderTestWizard();
    const labelMap = { numeric: '連續數值', binary: '二元變數', categorical: '多分類別' };
    toast(`已將「${colName}」切換為「${labelMap[newType]}」，所有檢定選單已同步更新`);
  }

  function openValueLabelEditor(colName) {
    state.editingLabelCol = colName;
    const box = document.getElementById('valueLabelEditorBox');
    if (!box) return;
    // Collect unique raw values from rawRows so user always sees the original codes
    const rawVals = [...new Set(
      state.rawRows
        .map(r => r[colName])
        .filter(v => v !== '' && v !== null && v !== undefined && String(v).trim() !== '' && !['NA', 'NAN', 'NULL'].includes(String(v).trim().toUpperCase()))
        .map(v => String(v).trim())
    )].sort((a, b) => {
      const na = Number(a), nb = Number(b);
      return (Number.isFinite(na) && Number.isFinite(nb)) ? na - nb : a.localeCompare(b);
    }).slice(0, 20);

    const existing = state.valueLabels[colName] || {};
    const itemsHtml = rawVals.map((rv, idx) => `
      <div class="label-map-item">
        <span class="label-raw-code" title="原始值：${esc(rv)}">${esc(rv)}</span>
        <span style="color:var(--lp-taupe);">→</span>
        <input type="text" class="form-control val-label-inp" data-raw="${esc(rv)}" value="${esc(existing[rv] || '')}" placeholder="輸入顯示標籤（留空沿用原值）" style="padding:5px 9px; font-size:0.8rem;" />
      </div>
    `).join('');

    box.innerHTML = `
      <div class="label-editor-header">
        <div>
          <strong style="font-family:var(--font-serif); font-size:1.05rem; color:var(--lp-ink);">代碼標籤對應：${esc(colName)}</strong>
          <span style="font-size:0.76rem; color:var(--lp-taupe); margin-left:8px;">將原始代碼（如 1 / 2）轉成易讀組名，圖表與表格會同步顯示</span>
        </div>
        <div class="btn-group">
          <button class="btn-lp btn-sm btn-lp-primary" onclick="App.applyValueLabels()">套用標籤</button>
          <button class="btn-lp btn-sm" onclick="App.clearValueLabels('${escJsAttr(colName)}')">還原原始代碼</button>
          <button class="btn-lp btn-sm" onclick="App.closeValueLabelEditor()">關閉</button>
        </div>
      </div>
      <div class="label-editor-grid">${itemsHtml}</div>
    `;
    box.style.display = 'block';
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function closeValueLabelEditor() {
    state.editingLabelCol = null;
    const box = document.getElementById('valueLabelEditorBox');
    if (box) box.style.display = 'none';
  }

  function applyValueLabels() {
    const colName = state.editingLabelCol;
    if (!colName) return;
    const map = {};
    let count = 0;
    document.querySelectorAll('#valueLabelEditorBox .val-label-inp').forEach(inp => {
      const rawKey = inp.dataset.raw;
      const val = inp.value.trim();
      if (val && val !== rawKey) {
        map[rawKey] = val;
        count++;
      }
    });
    if (count > 0) {
      state.valueLabels[colName] = map;
      // Automatically ensure this column is treated as binary/categorical if it was numeric
      const uniqueAfter = new Set(Object.values(map)).size;
      if (state.colTypeOverrides[colName] === 'numeric') delete state.colTypeOverrides[colName];
      const curCol = state.columns.find(c => c.name === colName);
      if (curCol && curCol.type === 'numeric') {
        state.colTypeOverrides[colName] = curCol.uniqueCount === 2 ? 'binary' : 'categorical';
      }
      toast(`✓ 已套用「${colName}」${count} 組代碼標籤`);
    } else {
      delete state.valueLabels[colName];
      toast(`已清空「${colName}」的自訂標籤`);
    }
    closeValueLabelEditor();
    applyMissingStrategy(state.missingStrategy, true);
  }

  function clearValueLabels(colName) {
    delete state.valueLabels[colName];
    closeValueLabelEditor();
    applyMissingStrategy(state.missingStrategy, true);
    toast(`已還原「${colName}」為原始代碼`);
  }

  function resetColumnOverrides() {
    state.colTypeOverrides = {};
    state.valueLabels = {};
    closeValueLabelEditor();
    applyMissingStrategy(state.missingStrategy, true);
    toast('已重設所有手動欄位型別與代碼標籤');
  }

  /* -------------------- Data Prep: Subgroup Filters, Cut-off Grouping & Outliers -------------------- */
  function renderDataPrepControls() {
    const fltColSel = document.getElementById('fltCol');
    const cutColSel = document.getElementById('cutCol');
    if (!fltColSel || !cutColSel) return;

    const prevFlt = fltColSel.value;
    const prevCut = cutColSel.value;
    const allCols = state.columns.map(c => c.name);
    const numCols = state.columns.filter(c => c.type === 'numeric').map(c => c.name);

    fltColSel.innerHTML = allCols.map(c => `<option value="${esc(c)}" ${c === prevFlt ? 'selected' : ''}>${esc(c)}</option>`).join('');
    cutColSel.innerHTML = numCols.length
      ? numCols.map(c => `<option value="${esc(c)}" ${c === prevCut ? 'selected' : ''}>${esc(c)}</option>`).join('')
      : '<option value="">（無連續數值欄位）</option>';

    onFilterColChange();
    onCutoffColChange();

    // Render active filter chips
    const fltWrap = document.getElementById('activeFilterChips');
    const opLabels = { eq: '=', neq: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤' };
    fltWrap.innerHTML = state.rowFilters.length
      ? state.rowFilters.map(f => `
          <span class="filter-chip">
            <span><strong>${esc(f.col)}</strong> ${opLabels[f.op] || f.op} ${esc(f.value)}</span>
            <button type="button" title="移除此篩選條件" onclick="App.removeRowFilter('${f.id}')">×</button>
          </span>`).join('')
      : '<span style="font-size:0.74rem; color:var(--lp-muted);">目前無篩選條件（使用全體樣本）</span>';

    // Render derived cut-off grouping chips
    const drvWrap = document.getElementById('derivedGroupChips');
    drvWrap.innerHTML = state.derivedGroups.length
      ? state.derivedGroups.map(dg => `
          <span class="filter-chip derived-chip">
            <span>✦ <strong>${esc(dg.newCol)}</strong>（由 ${esc(dg.sourceCol)} 切分）</span>
            <button type="button" title="移除此衍生分組欄" onclick="App.removeDerivedGroup('${escJsAttr(dg.newCol)}')">×</button>
          </span>`).join('')
      : '';

    // Status pill & reset button
    const activeCount = state.rowFilters.length + state.derivedGroups.length + state.outlierExcludedCols.size;
    const badge = document.getElementById('prepActiveBadge');
    const resetBtn = document.getElementById('btnResetPrep');
    if (badge) {
      if (activeCount > 0) {
        const parts = [];
        if (state.rowFilters.length) parts.push(`${state.rowFilters.length} 項篩選`);
        if (state.derivedGroups.length) parts.push(`${state.derivedGroups.length} 個衍生分組`);
        if (state.outlierExcludedCols.size) parts.push(`${state.outlierExcludedCols.size} 欄排除極端值`);
        badge.textContent = `啟用中：${parts.join(' · ')}（保留 ${state.rows.length} / ${state.rawRows.length} 筆）`;
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }
    if (resetBtn) resetBtn.style.display = activeCount > 0 ? 'inline-flex' : 'none';
  }

  function onFilterColChange() {
    const colName = document.getElementById('fltCol')?.value;
    const wrap = document.getElementById('fltValWrap');
    const opSel = document.getElementById('fltOp');
    if (!colName || !wrap) return;
    const col = state.columns.find(c => c.name === colName);
    if (col && col.type !== 'numeric' && col.levels.length) {
      if (opSel && !['eq', 'neq'].includes(opSel.value)) opSel.value = 'eq';
      wrap.innerHTML = `<select id="fltVal" class="form-control">${col.levels.map(lv => `<option value="${esc(lv)}">${esc(lv)}</option>`).join('')}</select>`;
    } else {
      const med = col?.desc ? col.desc.median.toFixed(1) : '';
      wrap.innerHTML = `<input type="number" step="any" id="fltVal" class="form-control" value="${esc(med)}" placeholder="輸入數值" />`;
    }
  }

  function addRowFilter() {
    const col = document.getElementById('fltCol')?.value;
    const op = document.getElementById('fltOp')?.value || 'eq';
    const val = (document.getElementById('fltVal')?.value ?? '').trim();
    if (!col || val === '') {
      toast('請選擇篩選欄位並輸入篩選條件值');
      return;
    }
    const prevRows = state.rows.length;
    const newFilter = { id: 'FLT-' + Date.now(), col, op, value: val };
    state.rowFilters.push(newFilter);
    applyMissingStrategy(state.missingStrategy, true);
    if (state.rows.length === 0) {
      // Auto-revert empty filter so user is never stuck with 0 rows!
      state.rowFilters = state.rowFilters.filter(f => f.id !== newFilter.id);
      applyMissingStrategy(state.missingStrategy, true);
      toast('⚠ 此條件篩選後無符合資料（0 筆），已自動取消該條件');
      return;
    }
    toast(`✓ 已套用篩選：保留 ${state.rows.length} 筆（原 ${prevRows} 筆）`);
  }

  function removeRowFilter(id) {
    state.rowFilters = state.rowFilters.filter(f => f.id !== id);
    applyMissingStrategy(state.missingStrategy, true);
    toast(`已移除篩選條件（目前 ${state.rows.length} 筆）`);
  }

  function onCutoffColChange() {
    const colName = document.getElementById('cutCol')?.value;
    const mode = document.getElementById('cutMode')?.value || 'median';
    const nameInp = document.getElementById('cutNewColName');
    const customInp = document.getElementById('cutCustomVal');
    const hint = document.getElementById('cutHintText');
    const col = state.columns.find(c => c.name === colName);
    if (!col || !col.desc) {
      if (hint) hint.textContent = '';
      return;
    }
    const suffixMap = { median: 'HiLo', custom: 'CutGrp', tertile: 'Tertile', quartile: 'Quartile' };
    if (nameInp) nameInp.value = `${colName}_${suffixMap[mode] || 'Grp'}`;
    if (customInp) {
      customInp.style.display = mode === 'custom' ? 'block' : 'none';
      if (mode === 'custom' && customInp.value === '') customInp.value = Number(col.desc.median.toFixed(1));
    }
    if (hint) {
      hint.textContent = `「${colName}」中位數 = ${col.desc.median.toFixed(2)}，Q1–Q3 = ${col.desc.q1.toFixed(2)}–${col.desc.q3.toFixed(2)}，範圍 [${col.desc.min.toFixed(2)}, ${col.desc.max.toFixed(2)}]`;
    }
  }

  function onCutoffModeChange() {
    const customInp = document.getElementById('cutCustomVal');
    const mode = document.getElementById('cutMode')?.value || 'median';
    if (customInp) {
      customInp.style.display = mode === 'custom' ? 'block' : 'none';
      const colName = document.getElementById('cutCol')?.value;
      const col = state.columns.find(c => c.name === colName);
      if (mode === 'custom' && col?.desc) customInp.value = Number(col.desc.median.toFixed(1));
    }
    onCutoffColChange();
  }

  function createCutoffGroup() {
    const sourceCol = document.getElementById('cutCol')?.value;
    const mode = document.getElementById('cutMode')?.value || 'median';
    const customVal = document.getElementById('cutCustomVal')?.value;
    let newCol = (document.getElementById('cutNewColName')?.value || '').trim();
    if (!sourceCol) {
      toast('請先選擇要切分的連續數值欄位');
      return;
    }
    if (mode === 'custom' && (customVal === '' || !Number.isFinite(Number(customVal)))) {
      toast('請輸入有效的自訂切點數值');
      return;
    }
    if (!newCol) newCol = `${sourceCol}_Group`;
    // Replace if same name exists in derivedGroups
    state.derivedGroups = state.derivedGroups.filter(d => d.newCol !== newCol);
    state.derivedGroups.push({
      newCol,
      sourceCol,
      mode,
      cutoff: mode === 'custom' ? Number(customVal) : null
    });
    applyMissingStrategy(state.missingStrategy, true);
    toast(`✦ 已產生新分組欄位「${newCol}」，可直接於第 3 步統計分析與第 4 步圖表繪製選用！`);
  }

  function removeDerivedGroup(newCol) {
    state.derivedGroups = state.derivedGroups.filter(d => d.newCol !== newCol);
    delete state.colTypeOverrides[newCol];
    applyMissingStrategy(state.missingStrategy, true);
    toast(`已移除衍生分組欄位「${newCol}」`);
  }

  function toggleOutlierExclusion(colName) {
    if (state.outlierExcludedCols.has(colName)) {
      state.outlierExcludedCols.delete(colName);
      applyMissingStrategy(state.missingStrategy, true);
      toast(`已還原「${colName}」的極端值個案（目前 ${state.rows.length} 筆）`);
    } else {
      state.outlierExcludedCols.add(colName);
      applyMissingStrategy(state.missingStrategy, true);
      if (state.rows.length < 3) {
        state.outlierExcludedCols.delete(colName);
        applyMissingStrategy(state.missingStrategy, true);
        toast('⚠ 排除後剩餘樣本過少，已自動取消排除');
        return;
      }
      toast(`✓ 已依 1.5×IQR 規則排除「${colName}」極端值（保留 ${state.rows.length} / ${state.rawRows.length} 筆）`);
    }
  }

  function resetDataPrep() {
    state.rowFilters = [];
    state.derivedGroups = [];
    state.outlierExcludedCols.clear();
    applyMissingStrategy(state.missingStrategy, true);
    toast('已重設全部篩選條件、衍生分組與極端值排除設定');
  }

  function setMissingScopeMode(mode) {
    state.missingScopeUserTouched = true;
    state.missingScopeMode = mode;
    applyMissingStrategy(state.missingStrategy, false);
  }

  function toggleMissingTargetCol(colName, checked) {
    state.missingScopeUserTouched = true;
    if (checked) state.missingTargetCols.add(colName);
    else state.missingTargetCols.delete(colName);
    state.missingScopeMode = 'selected';
    applyMissingStrategy(state.missingStrategy, true);
  }

  function selectAllMissingTargetCols(selectAll) {
    state.missingScopeUserTouched = true;
    const rep = state.missingReport;
    state.missingTargetCols.clear();
    if (selectAll && rep?.colsWithPartialMissing) {
      rep.colsWithPartialMissing.forEach(item => state.missingTargetCols.add(item.col));
    }
    state.missingScopeMode = 'selected';
    applyMissingStrategy(state.missingStrategy, true);
  }

  function renderMissingColScopeBox() {
    const box = document.getElementById('missingColScopeBox');
    if (!box) return;
    const rep = state.missingReport;
    if (!rep || !state.rawRows.length || rep.strategy === 'none' || !rep.colsWithPartialMissing.length) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }

    box.style.display = 'block';
    const isSel = state.missingScopeMode === 'selected';
    const actionTxt = rep.strategy === 'drop_all' ? '刪除缺失列' : '插補缺失值';

    let checklistHtml = '';
    if (isSel) {
      const items = rep.colsWithPartialMissing.map(item => {
        const ck = state.missingTargetCols.has(item.col);
        const safeColJs = escJsAttr(item.col);
        return `<label class="missing-col-chk-item" title="${esc(item.col)}（缺失 ${item.cnt} 筆 / ${item.pct.toFixed(1)}%）">
          <input type="checkbox" ${ck ? 'checked' : ''} onchange="App.toggleMissingTargetCol('${safeColJs}', this.checked)" />
          <span class="missing-col-chk-name">${esc(item.col)}</span>
          <span class="missing-col-chk-cnt">缺 ${item.cnt}</span>
        </label>`;
      }).join('');
      checklistHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:0.72rem; color:var(--lp-taupe);">
          <span>請勾選要作為「${actionTxt}」條件的關鍵欄位（已勾選 <strong>${state.missingTargetCols.size}</strong> 欄）：</span>
          <div class="btn-group" style="gap:5px;">
            <button type="button" class="btn-lp btn-sm" style="padding:2px 8px; font-size:0.7rem;" onclick="App.selectAllMissingTargetCols(true)">全選</button>
            <button type="button" class="btn-lp btn-sm" style="padding:2px 8px; font-size:0.7rem;" onclick="App.selectAllMissingTargetCols(false)">清空</button>
          </div>
        </div>
        <div class="missing-col-checklist">${items}</div>`;
    } else {
      const emptyNote = rep.allEmptyCols.length
        ? `（已自動略過 ${rep.allEmptyCols.length} 個 100% 全空欄位：${rep.allEmptyCols.slice(0, 3).map(esc).join('、')}）`
        : '';
      checklistHtml = `<div style="font-size:0.74rem; color:var(--lp-taupe);">目前對全部 <strong>${rep.colsWithPartialMissing.length}</strong> 個含缺失欄位執行${actionTxt}${emptyNote}。若只需針對特定關鍵欄位（例如 copy number、RNA）清理，請切換右側「指定關鍵欄位」。</div>`;
    }

    box.innerHTML = `
      <div class="missing-scope-header">
        <span class="missing-scope-title">套用欄位範圍（${actionTxt}）</span>
        <div class="ingest-mode-tabs">
          <button type="button" class="ingest-tab-btn ${!isSel ? 'active' : ''}" onclick="App.setMissingScopeMode('all')">全部有效欄位</button>
          <button type="button" class="ingest-tab-btn ${isSel ? 'active' : ''}" onclick="App.setMissingScopeMode('selected')">指定關鍵欄位</button>
        </div>
      </div>
      ${checklistHtml}
    `;
  }

  function updateRibbon() {
    document.getElementById('ribbonDatasetName').textContent = state.datasetName || '尚未上傳檔案';
    const curN = state.rows.length;
    const rawN = state.rawRows.length;
    const rawEl = document.getElementById('ribbonRawCount');
    if (rawEl) rawEl.textContent = String(rawN);
    document.getElementById('ribbonRowCount').textContent = String(curN);
    document.getElementById('ribbonColCount').textContent = String(state.columns.length);

    const rep = state.missingReport;
    let modeTxt = '等待上傳資料';
    if (rawN > 0) {
      if (state.missingStrategy === 'drop_all') {
        modeTxt = rep?.droppedRows > 0
          ? `已剔除 ${rep.droppedRows} 筆缺失列`
          : (curN !== rawN ? `已篩選保留 ${curN} 筆` : '完整個案無缺失');
      } else if (state.missingStrategy === 'impute_median') {
        modeTxt = rep?.imputedCount > 0 ? `中位數插補 (${rep.imputedCount} 格)` : '中位數插補 (無缺失)';
      } else if (state.missingStrategy === 'impute_mean') {
        modeTxt = rep?.imputedCount > 0 ? `平均數插補 (${rep.imputedCount} 格)` : '平均數插補 (無缺失)';
      } else {
        modeTxt = '保留原始缺失 (Listwise)';
      }
    }
    document.getElementById('ribbonMissingMode').textContent = modeTxt;
  }

  function setPreviewMode(mode) {
    state.previewMode = mode;
    renderDataTab();
  }

  function renderMissingResultBanner() {
    const el = document.getElementById('missingResultBanner');
    if (!el) return;
    const rep = state.missingReport;
    if (!rep || !state.rawRows.length) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }

    el.style.display = 'block';
    el.classList.remove('is-warn');

    if (rep.strategy === 'drop_all' && rep.scopeMode === 'selected' && rep.targetCols.length === 0) {
      if (rep.detectedCoreAll?.length > 0 && rep.detectedCoreWithMissing?.length === 0 && !state.missingScopeUserTouched) {
        el.innerHTML = `
          <div class="missing-result-title">✓ 核心分析欄位已完整無缺失（有效總筆數：${rep.rawRowCount} 筆）</div>
          <div>核心欄位（${rep.detectedCoreAll.slice(0, 5).map(esc).join('、')}）均無缺失值，無需刪除個案。若需針對其他附屬臨床欄位刪除缺失，請於上方勾選對應欄位。</div>`;
        return;
      }
      el.innerHTML = `
        <div class="missing-result-title">請在上方勾選至少 1 個關鍵欄位，系統將立即刪除所選欄位含缺失值的資料列</div>
        <div>目前保留全部 <strong>${rep.rawRowCount}</strong> 筆（尚未勾選刪除條件欄位）。</div>`;
      return;
    }

    if (rep.strategy === 'drop_all' && rep.afterRowCount === 0) {
      el.classList.add('is-warn');
      const sparseTxt = rep.sparseCols.map(s => `${esc(s.col)}（缺 ${s.cnt} 筆 / ${s.pct.toFixed(0)}%）`).join('、');
      el.innerHTML = `
        <div class="missing-result-title">⚠ 整筆刪除後剩餘 0 筆完整個案（共刪除 ${rep.droppedRows} / ${rep.rawRowCount} 筆）</div>
        <div>原因：在「全部有效欄位」模式下，部分高缺失欄位（如 ${sparseTxt}）導致每一列至少有一個欄位缺失。建議改用「指定關鍵欄位」只針對分析必需欄位刪除缺失列！</div>
        <div class="btn-group" style="margin-top:8px;">
          <button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.setMissingScopeMode('selected')">✦ 改用「指定關鍵欄位」挑選刪除條件</button>
          <button type="button" class="btn-lp btn-sm" onclick="App.applyMissingStrategy('none')">改回「保留原始缺失」</button>
          <button type="button" class="btn-lp btn-sm" onclick="App.applyMissingStrategy('impute_median')">改用「中位數插補」</button>
        </div>`;
      return;
    }

    if (rep.strategy === 'drop_all') {
      const scopeDesc = rep.scopeMode === 'selected'
        ? `依指定 ${rep.targetCols.length} 個關鍵欄位（${rep.targetCols.slice(0, 5).map(esc).join('、')}${rep.targetCols.length > 5 ? '…' : ''}）`
        : `依全部非全空欄位${rep.allEmptyCols.length ? `（已略過 ${rep.allEmptyCols.length} 個全空欄）` : ''}`;
      const lowRetentionHint = (rep.scopeMode === 'all' && rep.afterRowCount < rep.rawRowCount * 0.5 && rep.colsWithPartialMissing.length > 3)
        ? `<div style="margin-top:6px;"><button type="button" class="btn-lp btn-sm" onclick="App.setMissingScopeMode('selected')">✦ 欄位較多？點此改為「指定關鍵欄位」精準刪除</button></div>`
        : '';
      el.innerHTML = `
        <div class="missing-result-title">✓ 已執行「整筆刪除含缺失列」— ${scopeDesc}</div>
        <div>原始 <strong>${rep.rawRowCount}</strong> 筆 → 刪除 <strong>${rep.droppedRows}</strong> 筆含缺失個案 → 有效總筆數：<strong>${rep.afterRowCount}</strong> 筆。</div>${lowRetentionHint}`;
      return;
    }

    if (rep.strategy === 'impute_median' || rep.strategy === 'impute_mean') {
      const mLabel = rep.strategy === 'impute_median' ? '中位數 / 眾數插補' : '平均數 / 眾數插補';
      if (rep.scopeMode === 'selected' && rep.targetCols.length === 0) {
        el.innerHTML = `<div class="missing-result-title">請在上方勾選要執行「${mLabel}」的欄位</div>`;
        return;
      }
      if (rep.imputedCount === 0) {
        el.innerHTML = `<div class="missing-result-title">✓ 已套用「${mLabel}」</div><div>所選欄位無缺失值（0 格），全數 ${rep.rawRowCount} 筆維持原值。</div>`;
        return;
      }
      const chips = rep.imputedDetails.slice(0, 8).map(d =>
        `<span class="missing-detail-chip"><strong>${esc(d.col)}</strong>：${d.method} ${esc(d.fillValue)}（補 ${d.count} 筆）</span>`
      ).join('');
      const more = rep.imputedDetails.length > 8 ? `<span class="missing-detail-chip">…另有 ${rep.imputedDetails.length - 8} 欄</span>` : '';
      el.innerHTML = `
        <div class="missing-result-title">✓ 已完成「${mLabel}」：共插補 ${rep.imputedCount} 格（剩餘缺失：${rep.remainingMissingCells} 格）</div>
        <div class="missing-detail-chips">${chips}${more}</div>`;
      return;
    }

    // strategy === 'none'
    const emptyNote = rep.allEmptyCols.length ? `（另含 ${rep.allEmptyCols.length} 個 100% 全空欄：${rep.allEmptyCols.slice(0, 2).map(esc).join('、')}）` : '';
    el.innerHTML = rep.rawMissingCells > 0
      ? `<div class="missing-result-title">目前模式：保留原始缺失（共 ${rep.rawRowCount} 筆，${rep.colsWithPartialMissing.length} 個欄位含部分缺失${emptyNote}）</div><div>切換上方策略為「整筆刪除含缺失值之列」後，可選擇「全部有效欄位」或「指定關鍵欄位」精準清理缺失個案。</div>`
      : `<div class="missing-result-title">✓ 原始資料完整無缺失（共 ${rep.rawRowCount} 筆，0 格缺失）</div>`;
  }

  /* -------------------- STEP 01 & STEP 02 RENDERING -------------------- */
  function renderUploadStep() {
    const kpiEl = document.getElementById('uploadSummaryKpis');
    const hintEl = document.getElementById('step1CleanHintBanner');
    const capEl = document.getElementById('uploadPreviewCaption');
    const tblEl = document.getElementById('uploadQuickPreviewTable');
    const nextTitleEl = document.getElementById('step1NextTitle');
    const nextSubEl = document.getElementById('step1NextSub');
    const expSumEl = document.getElementById('exportDatasetSummaryText');

    const rawN = state.rawRows.length;
    const validN = state.rows.length;
    const rep = state.missingReport;

    if (!rawN) {
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="kpi-tile"><div class="kpi-label">原始讀取筆數</div><div class="kpi-value">0</div><div class="kpi-sub">等待上傳檔案</div></div>
          <div class="kpi-tile"><div class="kpi-label">清理後有效總筆數</div><div class="kpi-value" style="color:var(--lp-kummel);">0</div><div class="kpi-sub">自動剔除缺失後顯示</div></div>
          <div class="kpi-tile"><div class="kpi-label">變數欄位總數</div><div class="kpi-value">0</div><div class="kpi-sub">連續 / 類別自動辨識</div></div>
          <div class="kpi-tile"><div class="kpi-label">原始缺失格數</div><div class="kpi-value">0</div><div class="kpi-sub">支援 NA / 空白 / #N/A</div></div>
        `;
      }
      if (hintEl) {
        hintEl.style.display = 'block';
        hintEl.innerHTML = `
          <div style="font-weight:700; color:var(--lp-espresso); margin-bottom:6px;">✦ 五步驟直覺分析流程指引</div>
          <div style="display:grid; gap:4px; font-size:0.81rem;">
            <div><strong>01 資料上傳</strong>：從左側上傳您的 Excel (.xlsx / .xls) 或 CSV 檔案（可一次多選或 Ctrl+V 貼上）。</div>
            <div><strong>02 缺失值清理</strong>：系統自動清理缺失並算出「有效總筆數」，可檢視被剔除列或切換插補。</div>
            <div><strong>03 統計分析</strong>：執行 t 檢定、ANOVA、卡方、Kaplan-Meier、Cox、羅吉斯與 ROC 分析。</div>
            <div><strong>04 圖表繪製</strong>：直接點選 10 種視覺化圖表卡片、挑選 X / Y 欄位即刻出圖與套用期刊規格。</div>
            <div><strong>05 結果匯出</strong>：下載清理後 Excel / CSV，或自訂勾選多篇報告匯出為 Word (.docx) / PDF / ZIP。</div>
          </div>`;
      }
      if (capEl) capEl.textContent = '尚未上傳檔案';
      if (tblEl) tblEl.innerHTML = '<div class="empty-data-placeholder">請於上方點擊選擇 Excel (.xlsx / .xls) 或 CSV 檔案上傳，或切換至「Excel / SPSS 貼上」直接貼入資料。</div>';
      if (nextTitleEl) nextTitleEl.textContent = '上傳研究資料檔案後，請前往「第二步：02 缺失值清理」';
      if (nextSubEl) nextSubEl.textContent = '系統會在上傳瞬間自動清理核心缺失值並顯示正確的「有效總筆數」。';
      if (expSumEl) expSumEl.innerHTML = '目前尚未上傳研究資料集。請先於「<a href="javascript:void(0)" onclick="App.goToStep(\'data\')" style="color:var(--lp-kummel); font-weight:600;">01 資料上傳</a>」載入檔案後，即可在此匯出清理後的 Excel / CSV 資料集。';
      return;
    }

    const numCount = state.columns.filter(c => c.type === 'numeric').length;
    const catCount = state.columns.filter(c => c.type !== 'numeric').length;
    const dropped = rep?.droppedRows || 0;
    const imputed = rep?.imputedCount || 0;
    const validSub = dropped > 0
      ? `已自動剔除 ${dropped} 筆缺失列`
      : (imputed > 0 ? `已插補 ${imputed} 格缺失` : (validN !== rawN ? `已篩選保留 ${validN} 筆` : '無缺失刪減（完整保留）'));

    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="kpi-tile"><div class="kpi-label">原始讀取筆數</div><div class="kpi-value">${rawN}</div><div class="kpi-sub">原始檔案資料列數</div></div>
        <div class="kpi-tile"><div class="kpi-label">清理後有效總筆數</div><div class="kpi-value" style="color:var(--lp-kummel);">${validN}</div><div class="kpi-sub">${esc(validSub)}</div></div>
        <div class="kpi-tile"><div class="kpi-label">變數欄位總數</div><div class="kpi-value">${state.columns.length}</div><div class="kpi-sub">連續 ${numCount} / 類別 ${catCount}</div></div>
        <div class="kpi-tile"><div class="kpi-label">原始缺失格數</div><div class="kpi-value">${rep?.rawMissingCells ?? 0}</div><div class="kpi-sub">${rep?.colsWithPartialMissing?.length || 0} 欄含部分缺失${rep?.allEmptyCols?.length ? ` · ${rep.allEmptyCols.length} 欄全空` : ''}</div></div>
      `;
    }

    if (hintEl) {
      hintEl.style.display = 'block';
      if (dropped > 0) {
        const tCols = (rep?.targetCols || []).slice(0, 4).map(esc).join('、') + ((rep?.targetCols?.length || 0) > 4 ? '…' : '');
        hintEl.innerHTML = `
          <div style="font-weight:700; color:var(--lp-espresso); margin-bottom:4px;">✓ 已自動清理缺失值並計算有效總筆數：<strong>${validN}</strong> 筆（原始 ${rawN} 筆，剔除 ${dropped} 筆）</div>
          <div>系統已針對關鍵欄位（${tCols || '非全空欄位'}）剔除 ${dropped} 筆含缺失個案。下一步請前往「<strong>02 缺失值清理</strong>」查看被剔除明細、指定其他清理欄位或改用中位數／平均數插補。</div>`;
      } else if ((rep?.rawMissingCells || 0) > 0) {
        hintEl.innerHTML = `
          <div style="font-weight:700; color:var(--lp-espresso); margin-bottom:4px;">✓ 資料已載入：有效總筆數 <strong>${validN}</strong> 筆（核心分析欄位均完整無缺失）</div>
          <div>附屬欄位另有 ${rep.remainingMissingCells} 格缺失值；您可前往「<strong>02 缺失值清理</strong>」指定欄位刪除或插補，或直接進入統計分析與繪圖。</div>`;
      } else {
        hintEl.innerHTML = `
          <div style="font-weight:700; color:var(--lp-sage); margin-bottom:4px;">✓ 資料集完整無缺失：有效總筆數 <strong>${validN}</strong> 筆 × ${state.columns.length} 欄</div>
          <div>下一步可前往「<strong>02 缺失值清理</strong>」檢視常態性與離群值，或直接跳往「03 統計分析」／「04 圖表繪製」。</div>`;
      }
    }

    if (nextTitleEl) {
      nextTitleEl.textContent = `已載入「${state.datasetName}」（原始 ${rawN} 筆 → 有效總筆數 ${validN} 筆）`;
    }
    if (nextSubEl) {
      nextSubEl.textContent = dropped > 0
        ? `已自動剔除 ${dropped} 筆含缺失列；點擊右側按鈕進入第 2 步可核對被剔除個案或切換插補策略。`
        : '點擊右側按鈕進入第 2 步確認欄位型別、常態性與離群值診斷。';
    }

    if (expSumEl) {
      expSumEl.innerHTML = `目前資料集：<strong>${esc(state.datasetName)}</strong> &nbsp;｜&nbsp; 原始讀取：<strong>${rawN}</strong> 筆 → 清理後有效總筆數：<strong style="color:var(--lp-kummel);">${validN}</strong> 筆 × <strong>${state.columns.length}</strong> 欄（點擊右上按鈕即可直接匯出清理後檔案）。`;
    }

    const allCols = state.columns.map(c => c.name);
    const showCols = allCols.slice(0, 12);
    const extraColCount = Math.max(0, allCols.length - showCols.length);
    const quickRows = state.rows.slice(0, 10);
    if (capEl) {
      capEl.textContent = quickRows.length
        ? `顯示清理後前 ${quickRows.length} 筆 / 有效總筆數 ${validN} 筆${extraColCount > 0 ? `（預覽前 12 欄，共 ${allCols.length} 欄）` : ''}`
        : '目前清理後保留 0 筆（請前往第 2 步調整缺失值清理範圍）';
    }
    if (tblEl) {
      if (!quickRows.length) {
        tblEl.innerHTML = '<div class="empty-data-placeholder">目前整筆刪除後剩餘 0 筆資料列，請前往「02 缺失值清理」改選「指定關鍵欄位」或插補策略。</div>';
      } else {
        tblEl.innerHTML = `
          <table class="lp-table">
            <thead>
              <tr>
                <th class="num-right">#</th>
                ${showCols.map(c => `<th>${esc(c)}</th>`).join('')}
                ${extraColCount > 0 ? `<th style="color:var(--lp-taupe);">＋其餘 ${extraColCount} 欄</th>` : ''}
              </tr>
            </thead>
            <tbody>
              ${quickRows.map(r => `<tr>
                <td class="num-right" style="color:var(--lp-muted); font-size:0.75rem;">${(r.__rowId ?? 0) + 1}</td>
                ${showCols.map(c => r[c] === '' ? '<td><span style="color:var(--lp-burgundy); font-style:italic;">NA</span></td>' : `<td>${esc(r[c])}</td>`).join('')}
                ${extraColCount > 0 ? '<td style="color:var(--lp-muted); font-size:0.75rem;">…（第 2 步完整顯示）</td>' : ''}
              </tr>`).join('')}
            </tbody>
          </table>`;
      }
    }
  }

  function renderDataTab() {
    renderUploadedFilesList();
    renderUploadStep();
    renderMissingColScopeBox();
    renderMissingResultBanner();

    const tabFirst = document.getElementById('previewTabFirst');
    const tabAff = document.getElementById('previewTabAffected');
    const tabRem = document.getElementById('previewTabRemoved');
    const removedList = state.missingReport?.removedRows || [];
    if (tabRem) tabRem.textContent = `查看被剔除之缺失列 (${removedList.length})`;
    if (tabFirst) tabFirst.classList.toggle('active', state.previewMode === 'first');
    if (tabAff) tabAff.classList.toggle('active', state.previewMode === 'affected');
    if (tabRem) tabRem.classList.toggle('active', state.previewMode === 'removed');

    if (!state.rawRows.length) {
      document.getElementById('dataSummaryKpis').innerHTML = `
        <div class="kpi-tile"><div class="kpi-label">原始上傳筆數</div><div class="kpi-value">0</div><div class="kpi-sub">尚未載入資料</div></div>
        <div class="kpi-tile"><div class="kpi-label">清理後有效總筆數</div><div class="kpi-value" style="color:var(--lp-kummel);">0</div><div class="kpi-sub">等待上傳檔案</div></div>
        <div class="kpi-tile"><div class="kpi-label">連續 / 類別欄位</div><div class="kpi-value">0 / 0</div><div class="kpi-sub">自動辨識＋可微調</div></div>
        <div class="kpi-tile"><div class="kpi-label">剩餘缺失格 / 離群值</div><div class="kpi-value">0 / 0</div><div class="kpi-sub">—</div></div>
      `;
      renderDataPrepControls();
      const resetBtn = document.getElementById('btnResetColMeta');
      if (resetBtn) resetBtn.style.display = 'none';
      document.getElementById('columnProfileTable').innerHTML = '<div class="empty-data-placeholder">目前尚未上傳資料檔案。請先於「01 資料上傳」選擇 Excel (.xlsx / .xls) 或 CSV 檔案，或直接貼上表格資料。</div>';
      document.getElementById('previewCaption').textContent = '尚未載入資料';
      document.getElementById('rawPreviewTable').innerHTML = '<div class="empty-data-placeholder">尚無資料可預覽。</div>';
      return;
    }

    const numCount = state.columns.filter(c => c.type === 'numeric').length;
    const catCount = state.columns.filter(c => c.type !== 'numeric').length;
    const totalMissing = state.columns.reduce((acc, c) => acc + c.missing, 0);
    const totalOutliers = state.columns.reduce((acc, c) => acc + (c.outlierInfo ? c.outlierInfo.count : 0), 0);
    const rawN = state.rawRows.length;
    const validN = state.rows.length;

    let validSub = '完整保留無缺失刪減';
    if (state.missingStrategy === 'drop_all' && state.missingReport?.droppedRows > 0) {
      validSub = `已剔除 ${state.missingReport.droppedRows} 筆缺失列${validN !== state.missingReport.afterRowCount ? `（另篩選 ${state.missingReport.afterRowCount - validN} 筆）` : ''}`;
    } else if (state.missingReport?.imputedCount > 0) {
      validSub = `已插補 ${state.missingReport.imputedCount} 格缺失值`;
    } else if (validN !== rawN) {
      validSub = `已由條件篩選 / 排除極端值調整（原 ${rawN} 筆）`;
    } else if (state.missingReport?.colsWithPartialMissing?.length > 0) {
      validSub = `${state.missingReport.colsWithPartialMissing.length} 個附屬欄位含部分缺失`;
    }

    document.getElementById('dataSummaryKpis').innerHTML = `
      <div class="kpi-tile"><div class="kpi-label">原始上傳筆數</div><div class="kpi-value">${rawN}</div><div class="kpi-sub">原始檔案讀取總列數</div></div>
      <div class="kpi-tile"><div class="kpi-label">清理後有效總筆數</div><div class="kpi-value" style="color:var(--lp-kummel);">${validN}</div><div class="kpi-sub">${esc(validSub)}</div></div>
      <div class="kpi-tile"><div class="kpi-label">連續 / 類別欄位</div><div class="kpi-value">${numCount} / ${catCount}</div><div class="kpi-sub">共 ${state.columns.length} 欄 · 可手動切換</div></div>
      <div class="kpi-tile"><div class="kpi-label">剩餘缺失格 / 離群值</div><div class="kpi-value" style="${totalOutliers > 0 ? 'color:var(--lp-burgundy);' : ''}">${totalMissing} / ${totalOutliers}</div><div class="kpi-sub">${state.outlierExcludedCols.size > 0 ? `已排除 ${state.outlierExcludedCols.size} 欄極端值` : '可於下表一鍵排除極端值'}</div></div>
    `;

    renderDataPrepControls();

    // Toggle reset button visibility
    const hasMetaEdits = Object.keys(state.colTypeOverrides).length > 0 || Object.keys(state.valueLabels).length > 0;
    const resetBtn = document.getElementById('btnResetColMeta');
    if (resetBtn) resetBtn.style.display = hasMetaEdits ? 'inline-flex' : 'none';

    // Column Profiler Table
    const rowsHtml = state.columns.map(c => {
      let summary = '';
      let normCell = '—';
      let outlierCell = '<span class="outlier-ok">—</span>';
      const safeColJs = escJsAttr(c.name);

      if (c.desc && c.type === 'numeric') {
        summary = `Mean±SD: <strong>${c.desc.mean.toFixed(2)} ± ${c.desc.sd.toFixed(2)}</strong> &nbsp;|&nbsp; Median(IQR): ${c.desc.median.toFixed(2)} (${c.desc.q1.toFixed(2)}–${c.desc.q3.toFixed(2)}) &nbsp;|&nbsp; [${c.desc.min.toFixed(2)}, ${c.desc.max.toFixed(2)}]`;
        normCell = c.desc.isNormal
          ? `<span class="badge badge-param">常態 (p=${StatsEngine.fmtPPlain(c.desc.normP)})</span>`
          : `<span class="badge badge-nonparam">非常態 (p=${StatsEngine.fmtPPlain(c.desc.normP)})</span>`;

        const oi = c.outlierInfo;
        const isExcl = state.outlierExcludedCols.has(c.name);
        if (oi && oi.count > 0) {
          const tipTxt = `合理範圍 [${oi.lowerFence.toFixed(2)}, ${oi.upperFence.toFixed(2)}]；極端值範例：${oi.samples.join(', ')}`;
          outlierCell = `
            <div class="outlier-cell">
              <span class="outlier-badge ${isExcl ? 'is-excluded' : ''}" title="${esc(tipTxt)}">${isExcl ? `✓ 已排除 ${oi.count} 筆` : `⚠ ${oi.count} 筆`}</span>
              <button type="button" class="btn-outlier-toggle ${isExcl ? 'active' : ''}" onclick="App.toggleOutlierExclusion('${safeColJs}')">${isExcl ? '還原' : '排除'}</button>
            </div>`;
        } else {
          outlierCell = '<span class="outlier-ok">0 筆（正常）</span>';
        }
      } else {
        const topFreq = Object.entries(c.freq).sort((a, b) => b[1] - a[1]).slice(0, 4)
          .map(([k, v]) => `${esc(k)}: ${v} (${((100 * v) / Math.max(1, c.nValid)).toFixed(1)}%)`).join(' · ');
        summary = topFreq || `${c.uniqueCount} 個相異值`;
      }

      const hasLabels = Boolean(state.valueLabels[c.name] && Object.keys(state.valueLabels[c.name]).length);
      const canLabel = (c.type !== 'numeric' && c.uniqueCount <= 20) || c.uniqueCount <= 12;
      const typeSelectHtml = `
        <div class="col-type-cell">
          <select class="type-select-inline type-${c.type}" aria-label="切換 ${esc(c.name)} 欄位型別" onchange="App.setColumnTypeOverride('${safeColJs}', this.value)">
            <option value="numeric" ${c.type === 'numeric' ? 'selected' : ''} ${!c.isNumeric ? 'disabled title="此欄含非數值文字"' : ''}>連續數值</option>
            <option value="binary" ${c.type === 'binary' ? 'selected' : ''}>二元變數</option>
            <option value="categorical" ${c.type === 'categorical' ? 'selected' : ''}>多分類別</option>
          </select>
          ${c.isOverridden ? '<span class="type-manual-tag" title="已手動覆寫欄位型別">手動</span>' : ''}
          ${canLabel ? `<button type="button" class="btn-label-chip ${hasLabels ? 'has-labels' : ''}" onclick="App.openValueLabelEditor('${safeColJs}')" title="將代碼（如 1/2/3）對應成中文或英文組名">${hasLabels ? '✓ 已設標籤' : '代碼標籤'}</button>` : ''}
        </div>
      `;

      return `<tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td>${typeSelectHtml}</td>
        <td class="num-right">${c.nValid}</td>
        <td class="num-right">${c.missing > 0 ? `<span class="sig-val">${c.missing} (${c.missingPct.toFixed(1)}%)</span>` : '0 (0.0%)'}</td>
        <td>${summary}</td>
        <td>${normCell}</td>
        <td>${outlierCell}</td>
      </tr>`;
    }).join('');

    document.getElementById('columnProfileTable').innerHTML = `
      <table class="lp-table">
        <thead>
          <tr>
            <th>欄位名稱</th><th>欄位型別（可手動切換）</th><th class="num-right">有效 N</th><th class="num-right">缺失 N (%)</th>
            <th>描述統計摘要（Mean±SD / Median(IQR) / 類別分佈）</th><th>常態性診斷 (Shapiro W') ${termTip('shapiro')}</th>
            <th>離群值偵測 (1.5×IQR) ${termTip('outlier')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    const cols = state.columns.map(c => c.name);
    const rep = state.missingReport;
    const imputedSet = rep?.imputedCells || new Set();
    const origMissSet = rep?.originallyMissingRows || new Set();

    if (state.previewMode === 'removed') {
      const remRows = (rep?.removedRows || []).slice(0, 50);
      document.getElementById('previewCaption').textContent = remRows.length
        ? `共剔除 ${rep.removedRows.length} 筆含缺失個案${rep.removedRows.length > 50 ? '（顯示前 50 筆）' : ''}`
        : '目前策略下無被剔除之資料列';
      if (!remRows.length) {
        document.getElementById('rawPreviewTable').innerHTML = '<div class="empty-data-placeholder">目前沒有被剔除的缺失資料列（若選用插補或保留缺失模式則不會刪列）。</div>';
        return;
      }
      const rawCols = Object.keys(state.rawRows[0] || {});
      document.getElementById('rawPreviewTable').innerHTML = `
        <table class="lp-table">
          <thead>
            <tr>
              <th class="num-right">原始列號</th>
              <th>剔除原因（缺失之關鍵欄位）</th>
              ${rawCols.map(c => `<th>${esc(c)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${remRows.map(r => `<tr>
              <td class="num-right" style="color:var(--lp-muted); font-size:0.75rem;">#${(r.__rowId ?? 0) + 1}</td>
              <td><span class="badge badge-nonparam" style="background:rgba(125,50,50,0.12); color:var(--lp-burgundy); border-color:rgba(125,50,50,0.3);">缺：${(r.__missingCols || []).map(esc).join('、')}</span></td>
              ${rawCols.map(c => r[c] === '' ? '<td><span style="color:var(--lp-burgundy); font-style:italic; font-weight:700;">NA</span></td>' : `<td>${esc(r[c])}</td>`).join('')}
            </tr>`).join('')}
          </tbody>
        </table>`;
      return;
    }

    let previewRows = [];
    if (state.previewMode === 'affected') {
      previewRows = state.rows.filter(r => origMissSet.has(r.__rowId)).slice(0, 30);
      document.getElementById('previewCaption').textContent = previewRows.length
        ? `顯示 ${previewRows.length} 筆含缺失／已插補個案（綠色標記為插補值）`
        : '目前保留資料中無原始缺失列（或已由整筆刪除移除，可點「查看被剔除之缺失列」檢視）';
    } else {
      previewRows = state.rows.slice(0, 15);
      document.getElementById('previewCaption').textContent = `顯示清理後前 ${previewRows.length} 筆 / 有效總筆數 ${state.rows.length} 筆`;
    }

    if (!previewRows.length) {
      document.getElementById('rawPreviewTable').innerHTML = `<div class="empty-data-placeholder">${state.rows.length === 0 ? '目前篩選或整筆刪除後無保留資料列，請調整缺失值處理策略或篩選條件。' : '目前保留資料中無含缺失或已插補的資料列可顯示。'}</div>`;
      return;
    }

    document.getElementById('rawPreviewTable').innerHTML = `
      <table class="lp-table">
        <thead><tr><th class="num-right">#</th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>
          ${previewRows.map(r => `<tr>
            <td class="num-right" style="color:var(--lp-muted); font-size:0.75rem;">${(r.__rowId ?? 0) + 1}</td>
            ${cols.map(c => {
              const isImp = imputedSet.has(`${r.__rowId}::${c}`);
              if (r[c] === '') return `<td><span style="color:var(--lp-burgundy); font-style:italic; font-weight:600;">NA</span></td>`;
              if (isImp) return `<td class="cell-imputed" title="此格原為缺失值，已自動插補">${esc(r[c])}<span class="cell-imputed-tag">已補</span></td>`;
              return `<td>${esc(r[c])}</td>`;
            }).join('')}
          </tr>`).join('')}
        </tbody>
      </table>
    `;
  }

  function getCleanedExportSlug() {
    const rawName = (state.datasetName || 'biostat_dataset').replace(/\[.*?\]/g, '').replace(/\.[^.]+$/, '').trim();
    const slug = rawName.replace(/[^\w\u4e00-\u9fa5-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    return `${slug || 'biostat_dataset'}_cleaned_N${state.rows.length}`;
  }

  function exportCurrentExcel() {
    if (!state.rows.length || !state.columns.length) {
      toast('請先於「01 資料上傳」載入研究資料後，再下載清理後 Excel 檔案');
      return;
    }
    const cols = state.columns.map(c => c.name);
    const exportRows = state.rows.map(r => {
      const obj = {};
      cols.forEach(c => { obj[c] = r[c] ?? ''; });
      return obj;
    });
    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.json_to_sheet(exportRows, { header: cols });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Cleaned_Data');
      const filename = `${getCleanedExportSlug()}.xlsx`;
      XLSX.writeFile(wb, filename);
      toast(`✓ 已下載清理後 Excel：${filename}（有效總筆數 ${state.rows.length} 筆）`);
    } else {
      exportCurrentCSV();
    }
  }

  function exportCurrentCSV() {
    if (!state.rows.length || !state.columns.length) {
      toast('請先於「01 資料上傳」載入研究資料後，再下載清理後 CSV 檔案');
      return;
    }
    const cols = state.columns.map(c => c.name);
    const lines = [cols.join(',')];
    state.rows.forEach(r => {
      lines.push(cols.map(c => {
        const v = String(r[c] ?? '');
        return (v.includes(',') || v.includes('"') || v.includes('\n')) ? `"${v.replace(/"/g, '""')}"` : v;
      }).join(','));
    });
    const filename = `${getCleanedExportSlug()}.csv`;
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`✓ 已下載清理後 CSV：${filename}（有效總筆數 ${state.rows.length} 筆）`);
  }

  function saveProfileToVault() {
    if (!state.rows.length || !state.columns.length) {
      toast('請先於「01 資料上傳」載入研究資料後，再將描述統計表存入匯出匣');
      return;
    }
    const container = document.getElementById('columnProfileTable');
    const clone = container.cloneNode(true);
    clone.querySelectorAll('select').forEach(sel => {
      const span = document.createElement('span');
      span.className = 'badge badge-cat';
      span.textContent = sel.options[sel.selectedIndex]?.text || sel.value || '';
      sel.replaceWith(span);
    });
    clone.querySelectorAll('button, .type-manual-tag, .term-help').forEach(el => el.remove());
    pushToVault({
      moduleTitle: '資料集欄位辨識與基線描述統計總表 (Table 1 Profile)',
      subtitle: `${state.datasetName} (有效總筆數 N = ${state.rows.length})`,
      rationaleHtml: `共分析清理後有效樣本 ${state.rows.length} 筆（原始讀取 ${state.rawRows.length} 筆）、${state.columns.length} 個變數。連續變數呈現 Mean ± SD、Median (IQR) 及 Shapiro-Francia 常態性檢定結果；類別變數呈現各水準人數與百分比。`,
      tablesHtml: clone.innerHTML,
      interpretation: '已完成缺失值清理、全變數型別辨識與常態性篩檢，作為後續有母數或無母數檢定選擇之依據。',
      chartSvg: ''
    });
  }

  /* -------------------- TAB 02: HYPOTHESIS MAP -------------------- */
  function getColsByFilter(fn) {
    return state.columns.filter(fn).map(c => c.name);
  }

  function buildOptions(colList, preferredNames = []) {
    if (!colList.length) return '';
    const metaMap = new Map(state.columns.map(c => [c.name, c]));
    const sortedByComplete = [...colList].sort((a, b) => (metaMap.get(a)?.missing ?? 0) - (metaMap.get(b)?.missing ?? 0));
    let chosen = sortedByComplete[0] || colList[0] || '';
    for (const p of preferredNames) {
      const hits = colList.filter(c => c.toLowerCase().includes(p.toLowerCase()));
      const completeHit = hits.find(c => (metaMap.get(c)?.missingPct ?? 0) < 25);
      if (completeHit) { chosen = completeHit; break; }
      if (hits.length) { chosen = hits[0]; break; }
    }
    return colList.map(c => `<option value="${esc(c)}" ${c === chosen ? 'selected' : ''}>${esc(c)}</option>`).join('');
  }

  /* -------------------- 3-STEP TEST FINDER WIZARD -------------------- */
  function toggleTestWizard(forceState = null) {
    state.wizardOpen = forceState !== null ? forceState : !state.wizardOpen;
    const body = document.getElementById('testWizardBody');
    const btn = document.getElementById('wizardToggleBtn');
    if (body) body.style.display = state.wizardOpen ? 'block' : 'none';
    if (btn) btn.textContent = state.wizardOpen ? '收合精靈 ▴' : '開啟引導精靈 ▾';
    if (state.wizardOpen) renderTestWizard();
  }

  function wizardReset() {
    state.wizardState = { goal: null, groups: null, pairing: null };
    renderTestWizard();
  }

  function wizardPick(key, val) {
    state.wizardState[key] = val;
    if (key === 'goal') {
      state.wizardState.groups = null;
      state.wizardState.pairing = null;
    } else if (key === 'groups') {
      state.wizardState.pairing = null;
    }
    renderTestWizard();
  }

  function wizardApply(targetTab, targetKey, extra = null) {
    if (targetTab === 'map') {
      selectStatsCategory('map');
      selectScenario(targetKey);
      if (extra === 'mcnemar') {
        const chk = document.getElementById('mcCatPaired');
        if (chk) { chk.checked = true; runMapAnalysis(); }
      }
      toggleTestWizard(false);
      document.getElementById('mapControls')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('✦ 已依引導精靈自動切換至建議檢定並完成運算');
    } else if (targetTab === 'medA') {
      state.medASub = targetKey;
      toggleTestWizard(false);
      selectStatsCategory('medA');
      document.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('active', b.dataset.sub === targetKey));
      toast('✦ 已切換至「類別 B：存活分析與多變項迴歸」對應模組');
    } else if (targetTab === 'medB') {
      state.medBSub = targetKey;
      toggleTestWizard(false);
      selectStatsCategory('medB');
      document.querySelectorAll('[data-subB]').forEach(b => b.classList.toggle('active', b.dataset.subb === targetKey));
      toast('✦ 已切換至「類別 C：臨床流行病學與 ROC」對應模組');
    }
  }

  function buildWizardDatasetExamples() {
    const isIdCol = c => /^(patient|subject|case|sample)?_?id$|編號|受試者/i.test(c.name);
    const cols = state.columns.filter(c => !isIdCol(c));
    const numCols = cols.filter(c => c.type === 'numeric');
    const twoGrpCols = cols.filter(c => (c.type === 'binary' && c.uniqueCount === 2) || (c.type !== 'numeric' && c.uniqueCount === 2));
    const multiGrpCols = cols.filter(c => c.type === 'categorical' && c.uniqueCount >= 3 && c.uniqueCount <= 20);
    const catCols = cols.filter(c => c.type !== 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 20);

    const fmtGrp = col => {
      if (!col) return null;
      const lv = (col.levels || []).slice(0, 3);
      return lv.length ? `「${col.name}」（${lv.join(' / ')}${col.uniqueCount > 3 ? '…' : ''}）` : `「${col.name}」`;
    };

    // Detect likely paired / repeated-measures numeric columns
    const timeRegex = /(pre|post|base|baseline|week|wk|month|mo|day|t0|t1|t2|t3|前|後|基線|第\d)/i;
    const timeNumCols = numCols.filter(c => timeRegex.test(c.name));
    const pair2 = timeNumCols.length >= 2 ? timeNumCols.slice(0, 2) : numCols.slice(0, 2);
    const pair3 = timeNumCols.length >= 3 ? timeNumCols.slice(0, 3) : numCols.slice(0, 3);

    const yCol = numCols.find(c => !/age|年齡|os_month|time|month/i.test(c.name)) || numCols[0];
    const xCol = numCols.find(c => c !== yCol) || numCols[0];
    const twoGrp = twoGrpCols[0] || null;
    const multiGrp = multiGrpCols[0] || null;
    const cat1 = catCols[0] || null;
    const cat2 = catCols[1] || null;

    // Detect survival / diagnostic / exposure columns
    const survTime = numCols.find(c => /(os_|surv|time|month|day|follow|存活|時間)/i.test(c.name));
    const survEvent = cols.find(c => c.uniqueCount === 2 && /(event|status|death|dead|os_event|死亡|事件)/i.test(c.name)) || twoGrpCols[0];
    const diagOutcome = cols.find(c => c.uniqueCount === 2 && /(progress|disease|icu|admit|positive|outcome|diag|發病|陽性|結果)/i.test(c.name)) || survEvent;
    const diagScore = numCols.find(c => /(marker|score|crp|il6|alk|bmi|sbp|bp|指數|分數|濃度)/i.test(c.name)) || yCol;
    const refMean = yCol?.desc ? Math.round(yCol.desc.mean) : null;

    const dsShort = state.datasetName ? state.datasetName.split('(')[0].trim() : '目前資料集';

    // Compose dynamic per-option descriptions
    const compareParts = [];
    if (twoGrp && yCol) compareParts.push(`比較 ${fmtGrp(twoGrp)} 的「${yCol.name}」`);
    if (multiGrp && yCol) compareParts.push(`比較 ${fmtGrp(multiGrp)} 三組以上之「${yCol.name}」`);
    if (pair2.length >= 2) compareParts.push(`前後測「${pair2[0].name} → ${pair2[1].name}」`);
    const step1Compare = compareParts.length
      ? `以目前資料為例：${compareParts.slice(0, 2).join('，或')}`
      : '例如：比較不同組別間的連續數值差異，或治療前後數值變化';

    const step1Corr = (xCol && yCol && xCol !== yCol)
      ? `以目前資料為例：檢驗「${xCol.name}」與「${yCol.name}」之間是否具顯著線性或單調相關`
      : '目前連續數值欄位不足 2 個，可於第 1 步（01 資料上傳）載入含多個連續欄位的資料';

    const step1Cat = (cat1 && cat2)
      ? `以目前資料為例：分析「${cat1.name} × ${cat2.name}」的類別分佈比例是否相關`
      : (cat1
        ? `目前僅偵測到 1 個類別欄位「${cat1.name}」；若資料含數字代碼，可回第 2 步（02 缺失值清理）手動切換型別`
        : '目前尚未偵測到類別欄位；若資料含數字代碼（如 1/2/3），可回第 2 步（02 缺失值清理）切換為類別');

    const step1OneSample = yCol
      ? `以目前資料為例：檢驗「${yCol.name}」${refMean !== null ? `（目前平均約 ${refMean}）` : ''}是否顯著偏離特定臨床標準值 μ₀`
      : '例如：檢驗樣本平均數值是否高於或低於已知臨床參考值 μ₀';

    const medHints = [];
    if (survTime && survEvent) medHints.push(`存活（${survTime.name} / ${survEvent.name}）`);
    if (diagScore && diagOutcome) medHints.push(`ROC（${diagScore.name} → ${diagOutcome.name}）`);
    const step1Medical = medHints.length
      ? `以目前資料為例：可直接分析 ${medHints.join('、')}、2×2 風險比或估算收案樣本數`
      : '臨床研究專用模組：存活曲線 (KM)、多變項 Cox HR、2×2 RR/OR、ROC 與收案樣本數';

    // Step 2 (compare_num)
    const twoParts = [];
    if (twoGrp && yCol) twoParts.push(`兩組獨立：${fmtGrp(twoGrp)} 比「${yCol.name}」`);
    if (pair2.length >= 2) twoParts.push(`兩次配對：「${pair2[0].name}」vs「${pair2[1].name}」`);
    const step2Two = twoParts.length
      ? `依目前資料：${twoParts.join('；')}`
      : '例如：治療組 vs 對照組，或同一批受試者的前測 vs 後測';

    const multiParts = [];
    if (multiGrp && yCol) multiParts.push(`三組以上：${fmtGrp(multiGrp)} 比「${yCol.name}」`);
    if (pair3.length >= 3) multiParts.push(`多時間點：「${pair3.map(c => c.name).join(' → ')}」`);
    const step2Multi = multiParts.length
      ? `依目前資料：${multiParts.join('；')}`
      : '目前資料未偵測到 3 組以上類別欄（若有數字分組代碼可先於第 2 步切換為多分類別）';

    // Step 3 (compare_num: ind vs paired)
    const step3TwoInd = (twoGrp && yCol)
      ? `依目前資料：比較 ${fmtGrp(twoGrp)} 兩組不同受試者的「${yCol.name}」`
      : '每個組別由不同受試者組成，彼此獨立（兩組比較）';
    const step3MultiInd = (multiGrp && yCol)
      ? `依目前資料：比較 ${fmtGrp(multiGrp)} 各組不同受試者的「${yCol.name}」`
      : '三個以上獨立組別比較，並自動執行兩兩事後檢定';
    const step3TwoPaired = pair2.length >= 2
      ? `依目前資料：比較同一批受試者在「${pair2[0].name}」與「${pair2[1].name}」的前後測變化`
      : '同一位受試者量測兩次（如治療前 vs 治療後）或 1:1 配對資料';
    const step3MultiPaired = pair3.length >= 3
      ? `依目前資料：追蹤同一批受試者跨「${pair3.map(c => c.name).join(' → ')}」的縱貫變化`
      : '同一位受試者跨 3 個以上時間點重複量測之縱貫變化';

    // Step 2 (cat_cross)
    const step2CatInd = (cat1 && cat2)
      ? `依目前資料：檢驗「${cat1.name}」與「${cat2.name}」之比例關聯（自動檢查細格期望值決定卡方或 Fisher）`
      : '比較不同組別的事件發生比例（卡方檢定 / Fisher 精確檢定）';
    const step2CatPaired = (twoGrpCols.length >= 2)
      ? `依目前資料：若「${twoGrpCols[0].name}」與「${twoGrpCols[1].name}」為同一批人前後測狀態，可啟用 McNemar 檢定`
      : '檢驗同一批受試者治療前後的二元陽性／陰性狀態是否改變（McNemar 檢定）';

    // Step 2 (medical)
    const medKm = (survTime && survEvent)
      ? `依目前資料：以「${survTime.name}」＋「${survEvent.name}」${twoGrp ? `依「${twoGrp.name}」` : (multiGrp ? `依「${multiGrp.name}」` : '')}繪製存活曲線與風險人數表`
      : '比較組間存活時間與 Log-Rank 檢定＋風險人數表';
    const medCox = (survTime && survEvent)
      ? `依目前資料：以「${survTime.name} / ${survEvent.name}」同時校正多個臨床因子並輸出 Crude vs Adjusted HR 森林圖`
      : '單變項 vs 多變項調整後風險比 (Adjusted HR) 並排表＋森林圖';
    const medRisk = (twoGrpCols.length >= 2)
      ? `依目前資料：以「${twoGrpCols[0].name}」×「${twoGrpCols[1].name}」計算 RR / OR / 風險差與 NNT（亦可手動輸入四格）`
      : '相對風險 (RR)、勝算比 (OR)、風險差與需治療人數 (NNT)，支援資料欄位或手動四格輸入';
    const medRoc = (diagScore && diagOutcome)
      ? `依目前資料：評估「${diagScore.name}」預測「${diagOutcome.name}」之 AUC、敏感度、特異度與最佳 Youden 切點`
      : '評估連續生物標記對疾病陽性之診斷力 (AUC) 與最佳 Youden 切點';
    const medPower = `不需受限於目前資料（目前 N = ${state.rows.length}），可直接估算 t 檢定、ANOVA、比例或存活 HR 所需收案人數`;

    return {
      dsShort,
      step1Compare, step1Corr, step1Cat, step1OneSample, step1Medical,
      step2Two, step2Multi,
      step3TwoInd, step3MultiInd, step3TwoPaired, step3MultiPaired,
      step2CatInd, step2CatPaired,
      medKm, medCox, medRisk, medRoc, medPower
    };
  }

  function renderTestWizard() {
    const body = document.getElementById('testWizardBody');
    if (!body) return;
    const ws = state.wizardState;
    const ex = buildWizardDatasetExamples();

    // Determine current step and recommendation if complete
    let rec = null;
    if (ws.goal === 'one_sample') {
      rec = {
        tab: 'map', key: 'one_sample',
        title: '單一樣本 t 檢定 ↔ Wilcoxon 符號等級檢定',
        reason: `${ex.step1OneSample}。系統會自動檢查常態性並建議有母數或無母數。`
      };
    } else if (ws.goal === 'corr_pair') {
      rec = {
        tab: 'map', key: 'corr_pair',
        title: 'Pearson 相關 / 線性迴歸 ↔ Spearman ρ / Kendall τ',
        reason: `${ex.step1Corr}；系統會依雙變數常態性自動建議 Pearson 或 Spearman。`
      };
    } else if (ws.goal === 'cat_cross' && ws.pairing === 'ind') {
      rec = {
        tab: 'map', key: 'cat_cross',
        title: 'Pearson 卡方檢定 (χ²) ↔ Fisher 精確檢定',
        reason: `${ex.step2CatInd}。`
      };
    } else if (ws.goal === 'cat_cross' && ws.pairing === 'paired') {
      rec = {
        tab: 'map', key: 'cat_cross', extra: 'mcnemar',
        title: 'McNemar 配對卡方檢定',
        reason: `${ex.step2CatPaired}。`
      };
    } else if (ws.goal === 'compare_num' && ws.groups === 'two' && ws.pairing === 'ind') {
      rec = {
        tab: 'map', key: 'two_ind',
        title: 'Student / Welch 獨立 t 檢定 ↔ Mann-Whitney U 檢定',
        reason: `${ex.step3TwoInd}；系統會同時檢查常態性與 Levene 變異數同質性。`
      };
    } else if (ws.goal === 'compare_num' && ws.groups === 'two' && ws.pairing === 'paired') {
      rec = {
        tab: 'map', key: 'two_paired',
        title: '配對樣本 t 檢定 ↔ Wilcoxon 符號等級檢定',
        reason: `${ex.step3TwoPaired}；系統會檢查差值常態性並自動建議方法。`
      };
    } else if (ws.goal === 'compare_num' && ws.groups === 'multi' && ws.pairing === 'ind') {
      rec = {
        tab: 'map', key: 'multi_ind',
        title: '單因子 ANOVA / Welch ANOVA ↔ Kruskal-Wallis H（含事後檢定）',
        reason: `${ex.step3MultiInd}，並自動執行 Tukey HSD / Bonferroni / Dunn 兩兩事後比較。`
      };
    } else if (ws.goal === 'compare_num' && ws.groups === 'multi' && ws.pairing === 'paired') {
      rec = {
        tab: 'map', key: 'rm_multi',
        title: '重複測量 ANOVA ↔ Friedman 檢定',
        reason: `${ex.step3MultiPaired}。`
      };
    } else if (ws.goal === 'medical' && ws.groups) {
      const medMap = {
        km: { tab: 'medA', key: 'km', title: 'Kaplan-Meier 存活曲線 ＋ Log-Rank 檢定', reason: ex.medKm },
        cox: { tab: 'medA', key: 'cox', title: 'Cox 比例風險迴歸（Crude vs Adjusted HR 並排表）', reason: ex.medCox },
        logistic: { tab: 'medA', key: 'logistic', title: '多變項羅吉斯迴歸（Crude vs Adjusted OR 並排表＋森林圖）', reason: '適合二元結果（如發病／陽性／入住 ICU）之多因子風險校正，輸出單變項 vs 多變項勝算比 (OR)、C-statistic 與森林圖。' },
        risk2x2: { tab: 'medB', key: 'risk2x2', title: '2×2 表流行病學風險指標 (RR / OR / 風險差 / NNT)', reason: ex.medRisk },
        roc: { tab: 'medB', key: 'roc', title: '診斷檢測評估 (ROC 曲線 / AUC / 最佳 Youden 切點)', reason: ex.medRoc },
        power: { tab: 'medB', key: 'power', title: '樣本數與統計檢定力估算器 (Sample Size & Power)', reason: ex.medPower }
      };
      rec = medMap[ws.groups] || null;
    }

    const step1Cls = !ws.goal ? 'active' : 'done';
    const step2Cls = rec ? 'done' : (ws.goal && !ws.groups && ws.goal !== 'cat_cross' ? 'active' : (ws.goal === 'cat_cross' && !ws.pairing ? 'active' : (ws.groups ? 'done' : '')));
    const step3Cls = rec ? 'done' : (ws.goal === 'compare_num' && ws.groups && !ws.pairing ? 'active' : '');

    let contentHtml = '';
    if (rec) {
      const extraArg = rec.extra ? `, '${rec.extra}'` : '';
      contentHtml = `
        <div class="wizard-result-box">
          <div style="font-size:0.74rem; letter-spacing:0.12em; text-transform:uppercase; color:var(--lp-sage); font-weight:700;">✓ 推薦檢定方法</div>
          <div class="wizard-result-name">${esc(rec.title)}</div>
          <p style="margin:0 0 14px; font-size:0.84rem; color:var(--lp-ink-secondary);">${esc(rec.reason)}</p>
          <div class="btn-group">
            <button type="button" class="btn-lp btn-lp-primary" onclick="App.wizardApply('${rec.tab}', '${rec.key}'${extraArg})">✦ 立即套用此檢定</button>
            <button type="button" class="btn-lp" onclick="App.wizardReset()">重新回答</button>
          </div>
        </div>`;
    } else if (!ws.goal) {
      contentHtml = `
        <h4 class="wizard-question">第 1 步：你的研究問題主要是哪一種？</h4>
        <div class="wizard-options">
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('goal', 'compare_num')">
            <div class="wizard-opt-title">① 比較不同組別／時間點的「數值」差異</div>
            <div class="wizard-opt-desc">${esc(ex.step1Compare)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('goal', 'corr_pair')">
            <div class="wizard-opt-title">② 看兩個「連續數值」之間的相關或迴歸</div>
            <div class="wizard-opt-desc">${esc(ex.step1Corr)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('goal', 'cat_cross')">
            <div class="wizard-opt-title">③ 看兩個「類別變數」的比例關聯（列聯表）</div>
            <div class="wizard-opt-desc">${esc(ex.step1Cat)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('goal', 'one_sample')">
            <div class="wizard-opt-title">④ 單一組數值 vs 已知「標準值 / 基準值」</div>
            <div class="wizard-opt-desc">${esc(ex.step1OneSample)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('goal', 'medical')">
            <div class="wizard-opt-title">⑤ 存活分析 (KM/Cox)、診斷 ROC、RR/OR 或樣本數</div>
            <div class="wizard-opt-desc">${esc(ex.step1Medical)}</div>
          </button>
        </div>`;
    } else if (ws.goal === 'compare_num' && !ws.groups) {
      contentHtml = `
        <h4 class="wizard-question">第 2 步：有幾個組別（或幾個測量時間點）要比較？</h4>
        <div class="wizard-options">
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'two')">
            <div class="wizard-opt-title">2 組（或 2 個時間點）</div>
            <div class="wizard-opt-desc">${esc(ex.step2Two)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'multi')">
            <div class="wizard-opt-title">3 組以上（或 3 個以上時間點）</div>
            <div class="wizard-opt-desc">${esc(ex.step2Multi)}</div>
          </button>
        </div>
        <div style="margin-top:10px;"><button type="button" class="btn-lp btn-sm" onclick="App.wizardReset()">← 返回第 1 步</button></div>`;
    } else if (ws.goal === 'compare_num' && ws.groups && !ws.pairing) {
      const indDesc = ws.groups === 'two' ? ex.step3TwoInd : ex.step3MultiInd;
      const pairDesc = ws.groups === 'two' ? ex.step3TwoPaired : ex.step3MultiPaired;
      contentHtml = `
        <h4 class="wizard-question">第 3 步：資料是「不同人分組」還是「同一批人重複測量」？</h4>
        <div class="wizard-options">
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('pairing', 'ind')">
            <div class="wizard-opt-title">不同受試者（獨立樣本）</div>
            <div class="wizard-opt-desc">${esc(indDesc)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('pairing', 'paired')">
            <div class="wizard-opt-title">同一批人重複測量（配對／前後測）</div>
            <div class="wizard-opt-desc">${esc(pairDesc)}</div>
          </button>
        </div>
        <div style="margin-top:10px;"><button type="button" class="btn-lp btn-sm" onclick="App.wizardPick('groups', null)">← 返回第 2 步</button></div>`;
    } else if (ws.goal === 'cat_cross' && !ws.pairing) {
      contentHtml = `
        <h4 class="wizard-question">第 2 步：這兩個類別變數是「同一批人前後測」嗎？</h4>
        <div class="wizard-options">
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('pairing', 'ind')">
            <div class="wizard-opt-title">否，一般獨立類別關聯</div>
            <div class="wizard-opt-desc">${esc(ex.step2CatInd)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('pairing', 'paired')">
            <div class="wizard-opt-title">是，同一批人前後測的二元狀態</div>
            <div class="wizard-opt-desc">${esc(ex.step2CatPaired)}</div>
          </button>
        </div>
        <div style="margin-top:10px;"><button type="button" class="btn-lp btn-sm" onclick="App.wizardReset()">← 返回第 1 步</button></div>`;
    } else if (ws.goal === 'medical' && !ws.groups) {
      contentHtml = `
        <h4 class="wizard-question">第 2 步：請問要進入哪一個臨床研究進階模組？</h4>
        <div class="wizard-options">
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'km')">
            <div class="wizard-opt-title">Kaplan-Meier 存活曲線</div>
            <div class="wizard-opt-desc">${esc(ex.medKm)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'cox')">
            <div class="wizard-opt-title">Cox 比例風險迴歸 (HR)</div>
            <div class="wizard-opt-desc">${esc(ex.medCox)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'logistic')">
            <div class="wizard-opt-title">多變項羅吉斯迴歸 (Adjusted OR)</div>
            <div class="wizard-opt-desc">分析二元結局（發病／陽性）之多因子勝算比並排表＋OR 森林圖</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'risk2x2')">
            <div class="wizard-opt-title">2×2 表風險指標 (RR / OR / NNT)</div>
            <div class="wizard-opt-desc">${esc(ex.medRisk)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'roc')">
            <div class="wizard-opt-title">ROC 曲線與診斷切點 (AUC)</div>
            <div class="wizard-opt-desc">${esc(ex.medRoc)}</div>
          </button>
          <button type="button" class="wizard-opt-btn" onclick="App.wizardPick('groups', 'power')">
            <div class="wizard-opt-title">樣本數與檢定力估算器</div>
            <div class="wizard-opt-desc">${esc(ex.medPower)}</div>
          </button>
        </div>
        <div style="margin-top:10px;"><button type="button" class="btn-lp btn-sm" onclick="App.wizardReset()">← 返回第 1 步</button></div>`;
    }

    body.innerHTML = `
      <div class="wizard-steps-bar">
        <span class="wizard-step-pill ${step1Cls}">Step 1 · 研究目的</span>
        <span style="color:var(--lp-muted);">→</span>
        <span class="wizard-step-pill ${step2Cls}">Step 2 · 組數 / 模組</span>
        <span style="color:var(--lp-muted);">→</span>
        <span class="wizard-step-pill ${step3Cls}">Step 3 · 獨立或配對</span>
        <span class="wizard-dataset-badge">✦ 已依「${esc(ex.dsShort)}」欄位動態產生舉例</span>
      </div>
      ${contentHtml}
    `;
  }

  function selectScenario(sc) {
    state.activeScenario = sc;
    state.userChosenBranch = 'auto';
    document.querySelectorAll('.scenario-btn').forEach(b => b.classList.toggle('active', b.dataset.sc === sc));
    renderMapControls();
    runMapAnalysis();
  }

  function renderMapControls() {
    const ctrlEl = document.getElementById('mapControls');
    if (!ctrlEl) return;
    if (!state.rows.length) {
      ctrlEl.innerHTML = '<div class="empty-data-placeholder" style="padding:18px 12px;">請先於第 1 步上傳資料檔案，系統將自動載入可用變數選單。</div>';
      return;
    }
    const sc = state.activeScenario;
    const strictNum = getColsByFilter(c => c.type === 'numeric');
    const numCols = strictNum.length ? strictNum : getColsByFilter(c => c.isNumeric && c.uniqueCount > 2);
    const twoGrpCols = getColsByFilter(c => (c.type === 'binary' && c.uniqueCount === 2) || (c.type !== 'numeric' && c.uniqueCount === 2));
    const multiGrpCols = getColsByFilter(c => c.type === 'categorical' && c.uniqueCount >= 3 && c.uniqueCount <= 20);
    const catCols = getColsByFilter(c => c.type !== 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 20);
    const fallbackCat = catCols.length ? catCols : getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 12);

    let html = '';
    if (sc === 'one_sample') {
      html = `
        <div class="form-group"><label class="form-label">檢驗連續變數</label>
          <select id="mcNum1" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(numCols, ['Baseline_BP', 'BMI', 'IL6_Pre', 'Age'])}</select>
        </div>
        <div class="form-group"><label class="form-label">已知基準值 / 母體假設值 (μ₀)</label>
          <input type="number" step="any" id="mcMu0" class="form-control" value="130" oninput="App.runMapAnalysis()" />
        </div>`;
    } else if (sc === 'two_ind') {
      html = `
        <div class="form-group"><label class="form-label">二元分組變數 (2 Groups)</label>
          <select id="mcGrp2" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(twoGrpCols.length ? twoGrpCols : fallbackCat, ['ALK_Expression_Group', 'Binary_Cohort', 'Tumor_Stage', 'Sex'])}</select>
        </div>
        <div class="form-group"><label class="form-label">比較連續依變數</label>
          <select id="mcNum1" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(numCols, ['Serum_Biomarker', 'IL6_Pre', 'Week12_BP', 'OS_Months'])}</select>
        </div>
        <div class="form-group"><label class="form-label">圖表呈現型態</label>
          <select id="mcChartType" class="form-control" onchange="App.runMapAnalysis()">
            <option value="boxplot">Seaborn 盒鬚圖＋散點分佈 (Boxplot + Strip)</option>
            <option value="mean_bar">平均值 ± 95% CI 長條誤差圖 (Mean ± CI)</option>
          </select>
        </div>`;
    } else if (sc === 'two_paired') {
      const opt1 = buildOptions(numCols, ['Baseline_BP', 'IL6_Pre']);
      const opt2 = buildOptions(numCols, ['Week12_BP', 'IL6_Post', 'Week4_BP']);
      html = `
        <div class="form-group"><label class="form-label">前測 / 配對欄位 1</label>
          <select id="mcPair1" class="form-control" onchange="App.runMapAnalysis()">${opt1}</select>
        </div>
        <div class="form-group"><label class="form-label">後測 / 配對欄位 2</label>
          <select id="mcPair2" class="form-control" onchange="App.runMapAnalysis()">${opt2}</select>
        </div>`;
    } else if (sc === 'multi_ind') {
      html = `
        <div class="form-group"><label class="form-label">多組分組變數 (3+ Groups)</label>
          <select id="mcGrpK" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(multiGrpCols.length ? multiGrpCols : fallbackCat, ['Treatment_Arm', 'Severity_Group'])}</select>
        </div>
        <div class="form-group"><label class="form-label">比較連續依變數</label>
          <select id="mcNum1" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(numCols, ['Week12_BP', 'IL6_Pre', 'Serum_Biomarker'])}</select>
        </div>
        <div class="form-group"><label class="form-label">圖表呈現型態</label>
          <select id="mcChartType" class="form-control" onchange="App.runMapAnalysis()">
            <option value="boxplot">Seaborn 盒鬚圖＋散點分佈 (Boxplot + Strip)</option>
            <option value="mean_bar">平均值 ± 95% CI 長條誤差圖 (Mean ± CI)</option>
          </select>
        </div>`;
    } else if (sc === 'rm_multi') {
      const defaults = ['Baseline_BP', 'Week4_BP', 'Week12_BP'];
      const checks = numCols.map((c, idx) => {
        const ck = defaults.includes(c) || (!numCols.some(n => defaults.includes(n)) && idx < 3);
        return `<label class="checkbox-item"><input type="checkbox" class="rm-col-chk" value="${esc(c)}" ${ck ? 'checked' : ''} onchange="App.runMapAnalysis()" /> ${esc(c)}</label>`;
      }).join('');
      html = `
        <div class="form-group"><label class="form-label">勾選 3 個以上重複測量欄位（時間點）</label>
          <div class="checkbox-list">${checks}</div>
        </div>`;
    } else if (sc === 'corr_pair') {
      html = `
        <div class="form-group"><label class="form-label">自變數 X (連續變數)</label>
          <select id="mcX" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(numCols, ['Age', 'IL6_Pre', 'Baseline_BP'])}</select>
        </div>
        <div class="form-group"><label class="form-label">依變數 Y (連續變數)</label>
          <select id="mcY" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(numCols, ['Serum_Biomarker', 'CRP', 'Week12_BP'])}</select>
        </div>`;
    } else if (sc === 'cat_cross') {
      html = `
        <div class="form-group"><label class="form-label">列變數 (Row Category)</label>
          <select id="mcCat1" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(fallbackCat, ['Smoking_Status', 'Severity_Group', 'Treatment_Arm'])}</select>
        </div>
        <div class="form-group"><label class="form-label">欄變數 (Column Category)</label>
          <select id="mcCat2" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(fallbackCat, ['Tumor_Stage', 'ICU_Admission', 'Disease_Progression'])}</select>
        </div>
        <label class="checkbox-item" style="margin-bottom:10px;">
          <input type="checkbox" id="mcCatPaired" onchange="App.runMapAnalysis()" /> 此為配對前後測二元類別（啟用 McNemar 檢定）
        </label>`;
    }

    html += `
      <div class="form-group" style="margin-top:12px; border-top:1px solid var(--lp-oat); padding-top:12px;">
        <label class="form-label">研究者最終決定採用之檢定家族</label>
        <select id="mcBranchChoice" class="form-control" onchange="App.onBranchOverride(this.value)">
          <option value="auto" ${state.userChosenBranch === 'auto' ? 'selected' : ''}>依系統自動診斷建議（推薦）</option>
          <option value="parametric" ${state.userChosenBranch === 'parametric' ? 'selected' : ''}>強制選用：有母數檢定 (Parametric)</option>
          <option value="nonparametric" ${state.userChosenBranch === 'nonparametric' ? 'selected' : ''}>強制選用：無母數檢定 (Non-Parametric)</option>
        </select>
      </div>
    `;
    document.getElementById('mapControls').innerHTML = html;
  }

  function onBranchOverride(val) {
    state.userChosenBranch = val;
    runMapAnalysis();
  }

  function buildDecisionBanner(recommended, rationale) {
    const finalChoice = state.userChosenBranch === 'auto' ? recommended : state.userChosenBranch;
    const recLabel = recommended === 'parametric' ? '有母數檢定 (Parametric)' : '無母數檢定 (Non-Parametric)';
    const finalLabel = finalChoice === 'parametric' ? '有母數檢定 (Parametric)' : '無母數檢定 (Non-Parametric)';
    const badgeCls = finalChoice === 'parametric' ? 'badge-param' : 'badge-nonparam';
    const overrideNote = (state.userChosenBranch !== 'auto' && state.userChosenBranch !== recommended)
      ? `<br/><strong>研究者決策註記：</strong>系統依資料分佈原建議「${recLabel}」，研究者基於研究設計或臨床先驗知識最終選定採用「<strong>${finalLabel}</strong>」（下方並列兩欄完整數據供核對）。`
      : `<br/><strong>最終選定方法：</strong>依循系統統計診斷，採用「<strong>${finalLabel}</strong>」。`;

    return {
      finalChoice,
      html: `
        <div class="advisor-box">
          <div class="advisor-title">
            <span>智慧統計檢定診斷與選擇理由</span>
            <span class="badge ${badgeCls}">採用：${finalLabel}</span>
          </div>
          <p class="advisor-text">${rationale}${overrideNote}</p>
        </div>`
    };
  }

  function runMapAnalysis() {
    const sc = state.activeScenario;
    const area = document.getElementById('mapResultArea');
    if (!area) return;
    if (!state.rows.length) {
      area.innerHTML = emptyDatasetPromptHtml('組間比較、相關與列聯表檢定');
      return;
    }

    try {
      if (sc === 'one_sample') {
        const col = document.getElementById('mcNum1').value;
        const mu0 = Number(document.getElementById('mcMu0').value || 0);
        const vals = StatsEngine.cleanNums(state.rows.map(r => r[col]));
        const res = StatsEngine.oneSampleTests(vals, mu0);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>單一樣本檢定結果（基準值 μ₀ = ${mu0}）</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>檢定類別</th><th>檢定方法</th><th class="num-right">樣本數 N</th><th class="num-right">Mean±SD / Median(IQR)</th><th class="num-right">檢定統計量</th><th class="num-right">p-value</th><th class="num-right">效果量 ${termTip('cohen_d')}</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>${res.parametric.name}</td>
                    <td class="num-right">${res.desc.n}</td>
                    <td class="num-right">${res.desc.mean.toFixed(2)} ± ${res.desc.sd.toFixed(2)}</td>
                    <td class="num-right">t = ${res.parametric.stat.toFixed(3)} (df=${res.parametric.df})</td>
                    <td class="num-right">${fmtP(res.parametric.p)}</td>
                    <td class="num-right">d = ${res.parametric.effect.toFixed(3)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>${res.nonparametric.name}</td>
                    <td class="num-right">${res.desc.n}</td>
                    <td class="num-right">${res.desc.median.toFixed(2)} (${res.desc.q1.toFixed(2)}–${res.desc.q3.toFixed(2)})</td>
                    <td class="num-right">W = ${res.nonparametric.stat.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.nonparametric.p)}</td>
                    <td class="num-right">r = ${res.nonparametric.effect.toFixed(3)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const chosenP = dec.finalChoice === 'parametric' ? res.parametric.p : res.nonparametric.p;
        const pTxtEn = StatsEngine.fmtPPlain(chosenP);
        const pClauseEn = pTxtEn.startsWith('<') ? `p ${pTxtEn}` : `p = ${pTxtEn}`;
        const enText = dec.finalChoice === 'parametric'
          ? `A one-sample t-test (n = ${res.desc.n}) showed that the mean ${col} (${res.desc.mean.toFixed(2)} ± ${res.desc.sd.toFixed(2)}) ${chosenP < 0.05 ? 'differed significantly from' : 'did not differ significantly from'} the reference value of ${mu0} (t(${res.parametric.df}) = ${res.parametric.stat.toFixed(3)}, ${pClauseEn}, Cohen's d = ${res.parametric.effect.toFixed(2)}).`
          : `A one-sample Wilcoxon signed-rank test (n = ${res.desc.n}) showed that the median ${col} (${res.desc.median.toFixed(2)}, IQR ${res.desc.q1.toFixed(2)}–${res.desc.q3.toFixed(2)}) ${chosenP < 0.05 ? 'differed significantly from' : 'did not differ significantly from'} the reference value of ${mu0} (W = ${res.nonparametric.stat.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}, ${pClauseEn}, r = ${res.nonparametric.effect.toFixed(3)}).`;

        mountActiveChart({
          moduleTitle: `單一樣本檢定：${col} vs 基準值 ${mu0}`,
          subtitle: `${state.datasetName} (n = ${res.desc.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `${col}（n = ${res.desc.n}）平均值為 ${res.desc.mean.toFixed(2)} ± ${res.desc.sd.toFixed(2)}，中位數為 ${res.desc.median.toFixed(2)}（IQR: ${res.desc.q1.toFixed(2)}–${res.desc.q3.toFixed(2)}）。採用${dec.finalChoice === 'parametric' ? `單一樣本 t 檢定（t(${res.parametric.df}) = ${res.parametric.stat.toFixed(3)}）` : `Wilcoxon 符號等級檢定（W = ${res.nonparametric.stat.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}）`}與基準值 ${mu0} 比較，p = ${StatsEngine.fmtPPlain(chosenP)}（${chosenP < 0.05 ? '達統計顯著差異' : '未達統計顯著差異'}）。`,
          interpretationEn: enText,
          chartSpec: {
            type: 'boxplot',
            groups: [{ label: col, values: vals }],
            refLine: mu0,
            statsLines: [
              dec.finalChoice === 'parametric'
                ? `One-Sample t = ${res.parametric.stat.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.parametric.p)}`
                : `Wilcoxon W = ${res.nonparametric.stat.toFixed(1)}, p = ${StatsEngine.fmtPPlain(res.nonparametric.p)}`,
              `Reference μ₀ = ${mu0} | Mean = ${res.desc.mean.toFixed(2)}, Med = ${res.desc.median.toFixed(2)}`
            ],
            defaults: { title: `${col} Distribution vs. Reference (${mu0})`, xLabel: 'Sample Cohort', yLabel: col }
          }
        });
      }

      else if (sc === 'two_ind') {
        const gCol = document.getElementById('mcGrp2').value;
        const yCol = document.getElementById('mcNum1').value;
        const cType = document.getElementById('mcChartType').value;
        const levels = [...new Set(state.rows.map(r => r[gCol]).filter(v => v !== '').map(String))].sort().slice(0, 2);
        if (levels.length < 2) throw new Error('所選分組欄位不足 2 個組別。');
        const g1 = state.rows.filter(r => String(r[gCol]) === levels[0]).map(r => r[yCol]);
        const g2 = state.rows.filter(r => String(r[gCol]) === levels[1]).map(r => r[yCol]);
        const res = StatsEngine.twoIndependentTests(g1, g2, levels[0], levels[1]);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const descRows = res.groups.map(g => `
          <tr>
            <td><strong>${esc(g.label)}</strong></td><td class="num-right">${g.n}</td>
            <td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td>
            <td class="num-right">${g.ciLow.toFixed(2)} – ${g.ciHigh.toFixed(2)}</td>
            <td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td>
            <td class="num-right">${StatsEngine.fmtPPlain(g.normP)}</td>
          </tr>`).join('');

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>兩組獨立樣本比較：${esc(yCol)} by ${esc(gCol)}</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>組別</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">95% CI of Mean</th><th class="num-right">Median (IQR)</th><th class="num-right">常態性 p ${termTip('shapiro')}</th></tr></thead>
                <tbody>${descRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>檢定方法（Levene F=${res.levene.F.toFixed(3)}, p=${StatsEngine.fmtPPlain(res.levene.p)}）${termTip('levene')}</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">平均差 / 等級效應 (95% CI) ${termTip('cohen_d')}</th><th class="num-right">p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' && res.equalVar ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>${res.student.name}</td>
                    <td class="num-right">t = ${res.student.t.toFixed(3)}</td><td class="num-right">${res.student.df}</td>
                    <td class="num-right">${res.student.diff.toFixed(2)} (${res.student.ciLow.toFixed(2)}–${res.student.ciHigh.toFixed(2)}) | d=${res.student.cohenD.toFixed(2)}</td>
                    <td class="num-right">${fmtP(res.student.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'parametric' && !res.equalVar ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>${res.welch.name}</td>
                    <td class="num-right">t = ${res.welch.t.toFixed(3)}</td><td class="num-right">${res.welch.df.toFixed(2)}</td>
                    <td class="num-right">${res.welch.diff.toFixed(2)} (${res.welch.ciLow.toFixed(2)}–${res.welch.ciHigh.toFixed(2)}) | d=${res.welch.cohenD.toFixed(2)}</td>
                    <td class="num-right">${fmtP(res.welch.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>${res.mannWhitney.name}</td>
                    <td class="num-right">U = ${res.mannWhitney.U.toFixed(1)}, z = ${res.mannWhitney.z.toFixed(3)}</td><td class="num-right">—</td>
                    <td class="num-right">Rank-Biserial r = ${res.mannWhitney.rankBiserial.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.mannWhitney.p)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const activeT = res.equalVar ? res.student : res.welch;
        const statLine = dec.finalChoice === 'parametric'
          ? `${res.equalVar ? 'Student' : 'Welch'} t = ${activeT.t.toFixed(3)}, p = ${StatsEngine.fmtPPlain(activeT.p)} (Cohen's d = ${activeT.cohenD.toFixed(2)})`
          : `Mann-Whitney U = ${res.mannWhitney.U.toFixed(1)}, z = ${res.mannWhitney.z.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.mannWhitney.p)}`;

        const gA = res.groups[0], gB = res.groups[1];
        const chosenP2 = dec.finalChoice === 'parametric' ? activeT.p : res.mannWhitney.p;
        const p2Txt = StatsEngine.fmtPPlain(chosenP2);
        const p2Clause = p2Txt.startsWith('<') ? `p ${p2Txt}` : `p = ${p2Txt}`;
        const zhText2 = dec.finalChoice === 'parametric'
          ? `比較 ${gCol} 兩組之 ${yCol}：${gA.label}（n = ${gA.n}）平均值為 ${gA.mean.toFixed(2)} ± ${gA.sd.toFixed(2)}，${gB.label}（n = ${gB.n}）為 ${gB.mean.toFixed(2)} ± ${gB.sd.toFixed(2)}；採 ${res.equalVar ? 'Student' : 'Welch'} 獨立樣本 t 檢定顯示兩組${chosenP2 < 0.05 ? '具統計顯著差異' : '無統計顯著差異'}（t = ${activeT.t.toFixed(3)}, ${p2Clause}, 平均差 = ${activeT.diff.toFixed(2)}, 95% CI: ${activeT.ciLow.toFixed(2)}–${activeT.ciHigh.toFixed(2)}, Cohen's d = ${activeT.cohenD.toFixed(2)}）。`
          : `比較 ${gCol} 兩組之 ${yCol}：${gA.label}（n = ${gA.n}）中位數為 ${gA.median.toFixed(2)}（IQR: ${gA.q1.toFixed(2)}–${gA.q3.toFixed(2)}），${gB.label}（n = ${gB.n}）為 ${gB.median.toFixed(2)}（IQR: ${gB.q1.toFixed(2)}–${gB.q3.toFixed(2)}）；採 Mann-Whitney U 檢定顯示兩組${chosenP2 < 0.05 ? '具統計顯著差異' : '無統計顯著差異'}（U = ${res.mannWhitney.U.toFixed(1)}, z = ${res.mannWhitney.z.toFixed(3)}, ${p2Clause}, rank-biserial r = ${res.mannWhitney.rankBiserial.toFixed(3)}）。`;
        const enText2 = dec.finalChoice === 'parametric'
          ? `An independent-samples ${res.equalVar ? "Student's" : "Welch's"} t-test revealed ${chosenP2 < 0.05 ? 'a statistically significant difference' : 'no statistically significant difference'} in ${yCol} between ${gA.label} (n = ${gA.n}, ${gA.mean.toFixed(2)} ± ${gA.sd.toFixed(2)}) and ${gB.label} (n = ${gB.n}, ${gB.mean.toFixed(2)} ± ${gB.sd.toFixed(2)}; t(${res.equalVar ? activeT.df : activeT.df.toFixed(1)}) = ${activeT.t.toFixed(3)}, ${p2Clause}, mean difference = ${activeT.diff.toFixed(2)}, 95% CI ${activeT.ciLow.toFixed(2)} to ${activeT.ciHigh.toFixed(2)}, Cohen's d = ${activeT.cohenD.toFixed(2)}).`
          : `A Mann-Whitney U test showed ${chosenP2 < 0.05 ? 'a statistically significant difference' : 'no statistically significant difference'} in ${yCol} between ${gA.label} (n = ${gA.n}, median ${gA.median.toFixed(2)}, IQR ${gA.q1.toFixed(2)}–${gA.q3.toFixed(2)}) and ${gB.label} (n = ${gB.n}, median ${gB.median.toFixed(2)}, IQR ${gB.q1.toFixed(2)}–${gB.q3.toFixed(2)}; U = ${res.mannWhitney.U.toFixed(1)}, z = ${res.mannWhitney.z.toFixed(3)}, ${p2Clause}, rank-biserial r = ${res.mannWhitney.rankBiserial.toFixed(3)}).`;

        mountActiveChart({
          moduleTitle: `兩組獨立比較：${yCol} by ${gCol}`,
          subtitle: `${levels[0]} (n=${res.groups[0].n}) vs ${levels[1]} (n=${res.groups[1].n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: zhText2,
          interpretationEn: enText2,
          chartSpec: {
            type: cType,
            groups: res.groups,
            statsLines: [statLine, `Levene p = ${StatsEngine.fmtPPlain(res.levene.p)}`],
            defaults: { title: `${yCol} by ${gCol}`, xLabel: gCol, yLabel: yCol }
          }
        });
      }

      else if (sc === 'two_paired') {
        const c1 = document.getElementById('mcPair1').value;
        const c2 = document.getElementById('mcPair2').value;
        const pairs = state.rows
          .filter(r => r[c1] !== '' && r[c1] !== null && r[c2] !== '' && r[c2] !== null)
          .map(r => [Number(r[c1]), Number(r[c2])])
          .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
        const res = StatsEngine.pairedTwoTests(pairs, c1, c2);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>兩組配對檢定：${esc(c1)} → ${esc(c2)} (N = ${res.n} 對)</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>測量時間點</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead>
                <tbody>
                  <tr><td><strong>${esc(c1)}</strong></td><td class="num-right">${res.n}</td><td class="num-right">${res.g1.mean.toFixed(2)} ± ${res.g1.sd.toFixed(2)}</td><td class="num-right">${res.g1.median.toFixed(2)} (${res.g1.q1.toFixed(2)}–${res.g1.q3.toFixed(2)})</td></tr>
                  <tr><td><strong>${esc(c2)}</strong></td><td class="num-right">${res.n}</td><td class="num-right">${res.g2.mean.toFixed(2)} ± ${res.g2.sd.toFixed(2)}</td><td class="num-right">${res.g2.median.toFixed(2)} (${res.g2.q1.toFixed(2)}–${res.g2.q3.toFixed(2)})</td></tr>
                  <tr><td><strong>差值 (${esc(c2)} − ${esc(c1)})</strong></td><td class="num-right">${res.n}</td><td class="num-right">${res.diffDesc.mean.toFixed(2)} ± ${res.diffDesc.sd.toFixed(2)}</td><td class="num-right">${res.diffDesc.median.toFixed(2)} (${res.diffDesc.q1.toFixed(2)}–${res.diffDesc.q3.toFixed(2)})</td></tr>
                </tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">差值 95% CI / 效果量 ${termTip('cohen_d')}</th><th class="num-right">p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>${res.parametric.name}</td>
                    <td class="num-right">t = ${res.parametric.t.toFixed(3)} (df=${res.parametric.df})</td>
                    <td class="num-right">${res.parametric.ciLow.toFixed(2)} – ${res.parametric.ciHigh.toFixed(2)} | dz=${res.parametric.dz.toFixed(2)}</td>
                    <td class="num-right">${fmtP(res.parametric.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>${res.nonparametric.name}</td>
                    <td class="num-right">W = ${res.nonparametric.W.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}</td>
                    <td class="num-right">Rank-Biserial r = ${res.nonparametric.r.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.nonparametric.p)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const statLine = dec.finalChoice === 'parametric'
          ? `Paired t = ${res.parametric.t.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.parametric.p)} (Δ = ${res.parametric.meanDiff.toFixed(2)})`
          : `Wilcoxon W = ${res.nonparametric.W.toFixed(1)}, p = ${StatsEngine.fmtPPlain(res.nonparametric.p)}`;

        const pPair = dec.finalChoice === 'parametric' ? res.parametric.p : res.nonparametric.p;
        const pPairTxt = StatsEngine.fmtPPlain(pPair);
        const pPairClause = pPairTxt.startsWith('<') ? `p ${pPairTxt}` : `p = ${pPairTxt}`;
        const zhPair = dec.finalChoice === 'parametric'
          ? `配對比較 ${c1}（${res.g1.mean.toFixed(2)} ± ${res.g1.sd.toFixed(2)}）與 ${c2}（${res.g2.mean.toFixed(2)} ± ${res.g2.sd.toFixed(2)}，共 ${res.n} 對）：配對樣本 t 檢定顯示前後測${pPair < 0.05 ? '具統計顯著變化' : '無統計顯著變化'}（平均差值 = ${res.parametric.meanDiff.toFixed(2)}, 95% CI: ${res.parametric.ciLow.toFixed(2)}–${res.parametric.ciHigh.toFixed(2)}, t(${res.parametric.df}) = ${res.parametric.t.toFixed(3)}, ${pPairClause}, Cohen's dz = ${res.parametric.dz.toFixed(2)}）。`
          : `配對比較 ${c1}（中位數 ${res.g1.median.toFixed(2)}, IQR: ${res.g1.q1.toFixed(2)}–${res.g1.q3.toFixed(2)}）與 ${c2}（中位數 ${res.g2.median.toFixed(2)}, IQR: ${res.g2.q1.toFixed(2)}–${res.g2.q3.toFixed(2)}，共 ${res.n} 對）：Wilcoxon 符號等級檢定顯示前後測${pPair < 0.05 ? '具統計顯著變化' : '無統計顯著變化'}（W = ${res.nonparametric.W.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}, ${pPairClause}, r = ${res.nonparametric.r.toFixed(3)}）。`;
        const enPair = dec.finalChoice === 'parametric'
          ? `A paired-samples t-test (n = ${res.n} pairs) showed ${pPair < 0.05 ? 'a statistically significant change' : 'no statistically significant change'} from ${c1} (${res.g1.mean.toFixed(2)} ± ${res.g1.sd.toFixed(2)}) to ${c2} (${res.g2.mean.toFixed(2)} ± ${res.g2.sd.toFixed(2)}; mean difference = ${res.parametric.meanDiff.toFixed(2)}, 95% CI ${res.parametric.ciLow.toFixed(2)} to ${res.parametric.ciHigh.toFixed(2)}, t(${res.parametric.df}) = ${res.parametric.t.toFixed(3)}, ${pPairClause}, Cohen's dz = ${res.parametric.dz.toFixed(2)}).`
          : `A Wilcoxon signed-rank test (n = ${res.n} pairs) indicated ${pPair < 0.05 ? 'a statistically significant change' : 'no statistically significant change'} from ${c1} (median ${res.g1.median.toFixed(2)}, IQR ${res.g1.q1.toFixed(2)}–${res.g1.q3.toFixed(2)}) to ${c2} (median ${res.g2.median.toFixed(2)}, IQR ${res.g2.q1.toFixed(2)}–${res.g2.q3.toFixed(2)}; W = ${res.nonparametric.W.toFixed(1)}, z = ${res.nonparametric.z.toFixed(3)}, ${pPairClause}, r = ${res.nonparametric.r.toFixed(3)}).`;

        mountActiveChart({
          moduleTitle: `配對前後測分析：${c1} vs ${c2}`,
          subtitle: `${state.datasetName} (N = ${res.n} pairs)`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: zhPair,
          interpretationEn: enPair,
          chartSpec: {
            type: 'paired_slope',
            groups: [res.g1, res.g2],
            rows: res.pairs,
            statsLines: [statLine],
            defaults: { title: `Paired Trajectory: ${c1} to ${c2}`, xLabel: 'Assessment Timepoint', yLabel: 'Measurement Value' }
          }
        });
      }

      else if (sc === 'multi_ind') {
        const gCol = document.getElementById('mcGrpK').value;
        const yCol = document.getElementById('mcNum1').value;
        const cType = document.getElementById('mcChartType').value;
        const levels = [...new Set(state.rows.map(r => r[gCol]).filter(v => v !== '').map(String))].sort();
        const namedGroups = levels.map(lv => ({
          label: lv,
          values: state.rows.filter(r => String(r[gCol]) === lv).map(r => r[yCol])
        }));
        const res = StatsEngine.multiIndependentTests(namedGroups);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const descRows = res.groups.map(g => `
          <tr>
            <td><strong>${esc(g.label)}</strong></td><td class="num-right">${g.n}</td>
            <td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td>
            <td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td>
            <td class="num-right">${StatsEngine.fmtPPlain(g.normP)}</td>
          </tr>`).join('');

        const phParamRows = res.posthocParam.map(ph => `
          <tr>
            <td>${esc(ph.pair)}</td>
            <td class="num-right">${ph.diff.toFixed(3)}</td>
            <td class="num-right">q = ${ph.q.toFixed(3)}</td>
            <td class="num-right">${fmtP(ph.pTukey)}</td>
            <td class="num-right">${fmtP(ph.pBonf)}</td>
            <td class="num-right">${fmtP(ph.pSidak)}</td>
          </tr>`).join('');

        const phDunnRows = res.posthocDunn.map(ph => `
          <tr>
            <td>${esc(ph.pair)}</td>
            <td class="num-right">${ph.rankDiff.toFixed(2)}</td>
            <td class="num-right">z = ${ph.z.toFixed(3)}</td>
            <td class="num-right">${StatsEngine.fmtPPlain(ph.pRaw)}</td>
            <td class="num-right">${fmtP(ph.pAdj)}</td>
          </tr>`).join('');

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>多組獨立比較與事後檢定：${esc(yCol)} across ${esc(gCol)}</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>組別</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th><th class="num-right">常態性 p ${termTip('shapiro')}</th></tr></thead>
                <tbody>${descRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>整體檢定方法（Levene p=${StatsEngine.fmtPPlain(res.levene.p)}）${termTip('levene')}</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">效果量 ${termTip('cohen_d')}</th><th class="num-right">p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' && res.equalVar ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>單因子變異數分析 (One-Way ANOVA)</td>
                    <td class="num-right">F = ${res.anova.F.toFixed(3)}</td><td class="num-right">(${res.anova.df1}, ${res.anova.df2})</td>
                    <td class="num-right">η² = ${res.anova.eta2.toFixed(3)}</td><td class="num-right">${fmtP(res.anova.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'parametric' && !res.equalVar ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>Welch 異質變異數 ANOVA</td>
                    <td class="num-right">F = ${res.welch.F.toFixed(3)}</td><td class="num-right">(${res.welch.df1}, ${res.welch.df2.toFixed(1)})</td>
                    <td class="num-right">—</td><td class="num-right">${fmtP(res.welch.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>Kruskal-Wallis H 檢定</td>
                    <td class="num-right">H = ${res.kruskal.H.toFixed(3)}</td><td class="num-right">${res.kruskal.df}</td>
                    <td class="num-right">—</td><td class="num-right">${fmtP(res.kruskal.p)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <h4 style="font-family:var(--font-serif); margin:16px 0 6px;">事後兩兩比較（有母數：Tukey HSD / Bonferroni / Šidák）${termTip('posthoc')}</h4>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>比較組別</th><th class="num-right">平均差</th><th class="num-right">Studentized q</th><th class="num-right">Tukey HSD p</th><th class="num-right">Bonferroni p</th><th class="num-right">Šidák p</th></tr></thead>
                <tbody>${phParamRows}</tbody>
              </table>
            </div>
            <h4 style="font-family:var(--font-serif); margin:16px 0 6px;">事後兩兩比較（無母數：Dunn 檢定＋Bonferroni 校正）${termTip('posthoc')}</h4>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>比較組別</th><th class="num-right">平均等級差</th><th class="num-right">Dunn z</th><th class="num-right">未校正 p</th><th class="num-right">Bonferroni 校正 p</th></tr></thead>
                <tbody>${phDunnRows}</tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const statLine = dec.finalChoice === 'parametric'
          ? `ANOVA F(${res.anova.df1}, ${res.anova.df2}) = ${res.anova.F.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.anova.p)} (η² = ${res.anova.eta2.toFixed(3)})`
          : `Kruskal-Wallis H = ${res.kruskal.H.toFixed(3)}, df = ${res.kruskal.df}, p = ${StatsEngine.fmtPPlain(res.kruskal.p)}`;

        const pMulti = dec.finalChoice === 'parametric' ? (res.equalVar ? res.anova.p : res.welch.p) : res.kruskal.p;
        const pMTxt = StatsEngine.fmtPPlain(pMulti);
        const pMClause = pMTxt.startsWith('<') ? `p ${pMTxt}` : `p = ${pMTxt}`;
        const sigPairs = dec.finalChoice === 'parametric'
          ? res.posthocParam.filter(ph => ph.pTukey < 0.05).map(ph => `${ph.pair} (Tukey p = ${StatsEngine.fmtPPlain(ph.pTukey)})`)
          : res.posthocDunn.filter(ph => ph.pAdj < 0.05).map(ph => `${ph.pair} (Dunn adj. p = ${StatsEngine.fmtPPlain(ph.pAdj)})`);
        const zhMulti = `跨 ${res.groups.length} 組 ${gCol}（總 N = ${res.anova.N}）比較 ${yCol}：${dec.finalChoice === 'parametric' ? (res.equalVar ? `單因子 ANOVA 顯示組間${pMulti < 0.05 ? '具統計顯著差異' : '無統計顯著差異'}（F(${res.anova.df1}, ${res.anova.df2}) = ${res.anova.F.toFixed(3)}, ${pMClause}, η² = ${res.anova.eta2.toFixed(3)}）` : `Welch ANOVA 顯示組間${pMulti < 0.05 ? '具統計顯著差異' : '無統計顯著差異'}（F(${res.welch.df1}, ${res.welch.df2.toFixed(1)}) = ${res.welch.F.toFixed(3)}, ${pMClause}）`) : `Kruskal-Wallis H 檢定顯示組間${pMulti < 0.05 ? '具統計顯著差異' : '無統計顯著差異'}（H(${res.kruskal.df}) = ${res.kruskal.H.toFixed(3)}, ${pMClause}）`}。${sigPairs.length ? `事後兩兩比較達顯著之組別為：${sigPairs.join('；')}。` : '事後兩兩比較均未達顯著水準。'}`;
        const enMulti = dec.finalChoice === 'parametric'
          ? `${res.equalVar ? 'A one-way ANOVA' : "A Welch's one-way ANOVA"} across ${res.groups.length} ${gCol} groups (N = ${res.anova.N}) revealed ${pMulti < 0.05 ? 'a statistically significant difference' : 'no statistically significant difference'} in ${yCol} (${res.equalVar ? `F(${res.anova.df1}, ${res.anova.df2}) = ${res.anova.F.toFixed(3)}, ${pMClause}, η² = ${res.anova.eta2.toFixed(3)}` : `F(${res.welch.df1}, ${res.welch.df2.toFixed(1)}) = ${res.welch.F.toFixed(3)}, ${pMClause}`}).${sigPairs.length ? ` Post-hoc comparisons identified significant differences for: ${sigPairs.join('; ')}.` : ''}`
          : `A Kruskal-Wallis H test across ${res.groups.length} ${gCol} groups (N = ${res.anova.N}) demonstrated ${pMulti < 0.05 ? 'a statistically significant difference' : 'no statistically significant difference'} in ${yCol} (H(${res.kruskal.df}) = ${res.kruskal.H.toFixed(3)}, ${pMClause}).${sigPairs.length ? ` Dunn's post-hoc test with Bonferroni correction showed significant pairwise differences for: ${sigPairs.join('; ')}.` : ''}`;

        mountActiveChart({
          moduleTitle: `多組比較與事後檢定：${yCol} by ${gCol}`,
          subtitle: `${res.groups.length} 組獨立比較 (總 N = ${res.anova.N})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: zhMulti,
          interpretationEn: enMulti,
          chartSpec: {
            type: cType,
            groups: res.groups,
            statsLines: [statLine],
            defaults: { title: `${yCol} Across ${gCol} Groups`, xLabel: gCol, yLabel: yCol }
          }
        });
      }

      else if (sc === 'rm_multi') {
        const cols = [...document.querySelectorAll('.rm-col-chk:checked')].map(el => el.value);
        if (cols.length < 3) throw new Error('請至少勾選 3 個重複測量時間點欄位。');
        const matrix = state.rows
          .map(r => cols.map(c => (r[c] === '' || r[c] === null ? NaN : Number(r[c]))))
          .filter(arr => arr.every(Number.isFinite));
        const res = StatsEngine.repeatedMeasuresTests(matrix, cols);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const descRows = res.groups.map((g, idx) => `
          <tr>
            <td><strong>${esc(g.label)}</strong></td><td class="num-right">${g.n}</td>
            <td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td>
            <td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td>
            <td class="num-right">${res.friedman.meanRanks[idx].toFixed(2)}</td>
          </tr>`).join('');

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>三組以上重複測量分析（完整受試者 N = ${res.n}）</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>時間點 / 條件</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th><th class="num-right">Friedman 平均等級</th></tr></thead>
                <tbody>${descRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">效果量 ${termTip('cohen_d')}</th><th class="num-right">p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td><td>重複測量單因子 ANOVA</td>
                    <td class="num-right">F = ${res.rmAnova.F.toFixed(3)}</td><td class="num-right">(${res.rmAnova.df1}, ${res.rmAnova.df2})</td>
                    <td class="num-right">Partial η² = ${res.rmAnova.partialEta2.toFixed(3)}</td><td class="num-right">${fmtP(res.rmAnova.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>Friedman 等級變異數分析</td>
                    <td class="num-right">χ²_F = ${res.friedman.Q.toFixed(3)}</td><td class="num-right">${res.friedman.df}</td>
                    <td class="num-right">—</td><td class="num-right">${fmtP(res.friedman.p)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const statLine = dec.finalChoice === 'parametric'
          ? `RM-ANOVA F(${res.rmAnova.df1}, ${res.rmAnova.df2}) = ${res.rmAnova.F.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.rmAnova.p)}`
          : `Friedman χ² = ${res.friedman.Q.toFixed(3)}, df = ${res.friedman.df}, p = ${StatsEngine.fmtPPlain(res.friedman.p)}`;

        const pRm = dec.finalChoice === 'parametric' ? res.rmAnova.p : res.friedman.p;
        const pRmTxt = StatsEngine.fmtPPlain(pRm);
        const pRmClause = pRmTxt.startsWith('<') ? `p ${pRmTxt}` : `p = ${pRmTxt}`;
        const enRm = dec.finalChoice === 'parametric'
          ? `A repeated-measures ANOVA across ${cols.length} timepoints (${cols.join(', ')}; N = ${res.n}) revealed ${pRm < 0.05 ? 'a statistically significant time effect' : 'no statistically significant time effect'} (F(${res.rmAnova.df1}, ${res.rmAnova.df2}) = ${res.rmAnova.F.toFixed(3)}, ${pRmClause}, partial η² = ${res.rmAnova.partialEta2.toFixed(3)}).`
          : `A Friedman test across ${cols.length} repeated measurements (${cols.join(', ')}; N = ${res.n}) demonstrated ${pRm < 0.05 ? 'a statistically significant difference across timepoints' : 'no statistically significant difference across timepoints'} (χ²(${res.friedman.df}) = ${res.friedman.Q.toFixed(3)}, ${pRmClause}).`;

        mountActiveChart({
          moduleTitle: `重複測量縱貫分析：${cols.join(' → ')}`,
          subtitle: `${state.datasetName} (N = ${res.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `跨 ${cols.length} 個重複測量時間點（${cols.join(' → ')}，完整受試者 N = ${res.n}）追蹤分析顯示${pRm < 0.05 ? '隨時間具統計顯著變化' : '隨時間未達統計顯著變化'}（${statLine}）。`,
          interpretationEn: enRm,
          chartSpec: {
            type: 'paired_slope',
            groups: res.groups,
            rows: res.rows,
            statsLines: [statLine],
            defaults: { title: `Longitudinal Repeated-Measures Trajectory`, xLabel: 'Timepoint', yLabel: 'Outcome Value' }
          }
        });
      }

      else if (sc === 'corr_pair') {
        const xCol = document.getElementById('mcX').value;
        const yCol = document.getElementById('mcY').value;
        const res = StatsEngine.correlationPairTest(state.rows.map(r => r[xCol]), state.rows.map(r => r[yCol]), xCol, yCol);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>雙連續變數相關與線性迴歸：${esc(xCol)} × ${esc(yCol)} (N = ${res.n})</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>方法</th><th class="num-right">相關係數</th><th class="num-right">95% 信賴區間</th><th class="num-right">檢定統計量</th><th class="num-right">p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">有母數</span></td>
                    <td>Pearson 積差相關 r（迴歸 Y = ${res.pearson.intercept.toFixed(2)} + ${res.pearson.slope.toFixed(3)}·X, R²=${res.pearson.r2.toFixed(3)}）</td>
                    <td class="num-right">r = ${res.pearson.r.toFixed(3)}</td>
                    <td class="num-right">${res.pearson.ciLow.toFixed(3)} – ${res.pearson.ciHigh.toFixed(3)}</td>
                    <td class="num-right">t = ${res.pearson.t.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.pearson.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>Spearman 等級相關 ρ</td>
                    <td class="num-right">ρ = ${res.spearman.rho.toFixed(3)}</td>
                    <td class="num-right">${res.spearman.ciLow.toFixed(3)} – ${res.spearman.ciHigh.toFixed(3)}</td>
                    <td class="num-right">t = ${res.spearman.t.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.spearman.p)}</td>
                  </tr>
                  <tr style="${dec.finalChoice === 'nonparametric' ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">無母數</span></td><td>Kendall τ-b 等級相關</td>
                    <td class="num-right">τ = ${res.kendall.tau.toFixed(3)}</td>
                    <td class="num-right">—</td>
                    <td class="num-right">z = ${res.kendall.z.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.kendall.p)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const statLine = dec.finalChoice === 'parametric'
          ? `Pearson r = ${res.pearson.r.toFixed(3)} (95% CI: ${res.pearson.ciLow.toFixed(2)} to ${res.pearson.ciHigh.toFixed(2)}), p = ${StatsEngine.fmtPPlain(res.pearson.p)}`
          : `Spearman ρ = ${res.spearman.rho.toFixed(3)} (95% CI: ${res.spearman.ciLow.toFixed(2)} to ${res.spearman.ciHigh.toFixed(2)}), p = ${StatsEngine.fmtPPlain(res.spearman.p)}`;

        const pCorr = dec.finalChoice === 'parametric' ? res.pearson.p : res.spearman.p;
        const coefVal = dec.finalChoice === 'parametric' ? res.pearson.r : res.spearman.rho;
        const dirEn = coefVal >= 0 ? 'positive' : 'negative';
        const pCTxt = StatsEngine.fmtPPlain(pCorr);
        const pCClause = pCTxt.startsWith('<') ? `p ${pCTxt}` : `p = ${pCTxt}`;
        const enCorr = dec.finalChoice === 'parametric'
          ? `Pearson correlation analysis (N = ${res.n}) showed ${pCorr < 0.05 ? `a statistically significant ${dirEn} correlation` : 'no statistically significant correlation'} between ${xCol} and ${yCol} (r = ${res.pearson.r.toFixed(3)}, 95% CI ${res.pearson.ciLow.toFixed(3)} to ${res.pearson.ciHigh.toFixed(3)}, ${pCClause}, R² = ${res.pearson.r2.toFixed(3)}).`
          : `Spearman rank correlation analysis (N = ${res.n}) showed ${pCorr < 0.05 ? `a statistically significant ${dirEn} monotonic correlation` : 'no statistically significant monotonic correlation'} between ${xCol} and ${yCol} (ρ = ${res.spearman.rho.toFixed(3)}, 95% CI ${res.spearman.ciLow.toFixed(3)} to ${res.spearman.ciHigh.toFixed(3)}, ${pCClause}).`;

        mountActiveChart({
          moduleTitle: `雙變數關聯分析：${xCol} vs ${yCol}`,
          subtitle: `${state.datasetName} (N = ${res.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `評估 ${xCol} 與 ${yCol} 之關聯性（N = ${res.n}）：${statLine}，${pCorr < 0.05 ? `呈現統計顯著${coefVal >= 0 ? '正' : '負'}相關` : '未達統計顯著相關'}。`,
          interpretationEn: enCorr,
          chartSpec: {
            type: 'scatter_reg',
            pairs: res.pairs,
            reg: res.pearson,
            statsLines: [statLine, `OLS: Y = ${res.pearson.intercept.toFixed(2)} + ${res.pearson.slope.toFixed(3)}X (R²=${res.pearson.r2.toFixed(3)})`],
            defaults: { title: `Scatter & Regression: ${yCol} vs. ${xCol}`, xLabel: xCol, yLabel: yCol }
          }
        });
      }

      else if (sc === 'cat_cross') {
        const c1 = document.getElementById('mcCat1').value;
        const c2 = document.getElementById('mcCat2').value;
        const isPaired = document.getElementById('mcCatPaired').checked;
        const res = StatsEngine.contingencyTests(state.rows.map(r => r[c1]), state.rows.map(r => r[c2]), isPaired);
        const dec = buildDecisionBanner(res.recommended, res.rationale);

        const crossRows = res.rows.map((rName, i) => `
          <tr>
            <td><strong>${esc(rName)}</strong></td>
            ${res.cols.map((_, j) => `<td class="num-right">${res.matrix[i][j]} (${((100 * res.matrix[i][j]) / Math.max(1, res.rowSums[i])).toFixed(1)}%)<br/><span style="font-size:0.73rem;color:var(--lp-muted);">期望值 ${res.expected[i][j].toFixed(1)}</span></td>`).join('')}
            <td class="num-right"><strong>${res.rowSums[i]}</strong></td>
          </tr>`).join('');

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>列聯表與獨立性檢定：${esc(c1)} × ${esc(c2)} (N = ${res.N})</span></div>
            ${dec.html}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>${esc(c1)} \\ ${esc(c2)}</th>${res.cols.map(cn => `<th class="num-right">${esc(cn)}</th>`).join('')}<th class="num-right">列合計</th></tr></thead>
                <tbody>${crossRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">自由度 / 效應值 ${termTip('cramers_v')}</th><th class="num-right">雙尾 p-value</th></tr></thead>
                <tbody>
                  <tr style="${dec.finalChoice === 'parametric' ? 'background:var(--lp-kummel-soft);' : ''}">
                    <td><span class="badge badge-param">大樣本卡方</span></td><td>Pearson 卡方檢定 (最小期望值 = ${res.minExpected.toFixed(2)})</td>
                    <td class="num-right">χ² = ${res.chiSquare.chi2.toFixed(3)}</td>
                    <td class="num-right">df = ${res.chiSquare.df} | Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}</td>
                    <td class="num-right">${fmtP(res.chiSquare.p)}</td>
                  </tr>
                  ${res.fisherP !== null ? `
                  <tr style="${dec.finalChoice === 'nonparametric' && !isPaired ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">精確檢定</span></td><td>Fisher's Exact Test (2×2 超幾何精確檢定)</td>
                    <td class="num-right">Exact</td><td class="num-right">—</td>
                    <td class="num-right">${fmtP(res.fisherP)}</td>
                  </tr>` : ''}
                  ${res.mcnemar ? `
                  <tr style="${isPaired ? 'background:var(--lp-sage-soft);' : ''}">
                    <td><span class="badge badge-nonparam">配對類別</span></td><td>McNemar 配對卡方檢定（連續性校正）</td>
                    <td class="num-right">χ² = ${res.mcnemar.chi2.toFixed(3)}</td><td class="num-right">df = 1 (b=${res.mcnemar.b}, c=${res.mcnemar.c})</td>
                    <td class="num-right">${fmtP(res.mcnemar.p)}</td>
                  </tr>` : ''}
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        const statLine = (dec.finalChoice === 'nonparametric' && res.fisherP !== null && !isPaired)
          ? `Fisher's Exact p = ${StatsEngine.fmtPPlain(res.fisherP)}`
          : (isPaired && res.mcnemar
              ? `McNemar χ² = ${res.mcnemar.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.mcnemar.p)}`
              : `Pearson χ²(${res.chiSquare.df}) = ${res.chiSquare.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.chiSquare.p)}`);

        const pCat = (dec.finalChoice === 'nonparametric' && res.fisherP !== null && !isPaired)
          ? res.fisherP
          : (isPaired && res.mcnemar ? res.mcnemar.p : res.chiSquare.p);
        const enCat = (dec.finalChoice === 'nonparametric' && res.fisherP !== null && !isPaired)
          ? `Fisher's exact test (N = ${res.N}) revealed ${pCat < 0.05 ? 'a statistically significant association' : 'no statistically significant association'} between ${c1} and ${c2} (p = ${StatsEngine.fmtPPlain(res.fisherP)}, Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}).`
          : (isPaired && res.mcnemar
              ? `McNemar's test (N = ${res.N}) revealed ${pCat < 0.05 ? 'a statistically significant change' : 'no statistically significant change'} between paired ${c1} and ${c2} (χ²(1) = ${res.mcnemar.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.mcnemar.p)}).`
              : `Pearson's chi-square test (N = ${res.N}) showed ${pCat < 0.05 ? 'a statistically significant association' : 'no statistically significant association'} between ${c1} and ${c2} (χ²(${res.chiSquare.df}) = ${res.chiSquare.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.chiSquare.p)}, Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}).`);

        mountActiveChart({
          moduleTitle: `類別關聯檢定：${c1} × ${c2}`,
          subtitle: `${state.datasetName} (N = ${res.N})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `${c1} 與 ${c2} 列聯表檢定結果（N = ${res.N}）：${statLine}（Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}），兩變數間${pCat < 0.05 ? '具統計顯著關聯' : '未達統計顯著關聯'}。`,
          interpretationEn: enCat,
          chartSpec: {
            type: 'contingency_bar',
            rows: res.rows, cols: res.cols, matrix: res.matrix, rowSums: res.rowSums,
            statsLines: [statLine, `Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}`],
            defaults: { title: `Proportion of ${c2} by ${c1}`, xLabel: c1, yLabel: 'Row Percentage (%)', legendTitle: c2 }
          }
        });
      }
    } catch (err) {
      area.innerHTML = `<div class="lp-card" style="color:var(--lp-burgundy);">無法執行檢定：${esc(err.message)}</div>`;
    }
  }

  function isLikelyIdOrMetaCol(colObj) {
    if (/^(patient|subject|case|sample|study|other.*patient)?[_\s-]?(id|uuid|barcode|code)$/i.test(colObj.name.trim())) return true;
    if (/(file.?name|pathology.?report|form.?completion.?date)/i.test(colObj.name)) return true;
    if (colObj.type !== 'numeric' && colObj.uniqueCount > 10) return true;
    return false;
  }

  /* -------------------- STEP 03 CATEGORY B: SURVIVAL & REGRESSION -------------------- */
  function selectMedASub(sub) {
    state.medASub = sub;
    document.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
    renderMedAControls();
    runMedAAnalysis();
  }

  function renderMedAControls() {
    const ctrlEl = document.getElementById('medAControls');
    if (!ctrlEl) return;
    if (!state.rows.length) {
      ctrlEl.innerHTML = '<div class="empty-data-placeholder" style="padding:18px 12px;">請先於第 1 步上傳資料檔案以啟用存活與多變項迴歸變數選單。</div>';
      return;
    }
    const sub = state.medASub;
    const strictNum = getColsByFilter(c => c.type === 'numeric');
    const numCols = strictNum.length ? strictNum : getColsByFilter(c => c.isNumeric);
    const allCols = state.columns.map(c => c.name);
    const nonNumCat = getColsByFilter(c => c.type !== 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 12);
    const catCols = nonNumCat.length ? nonNumCat : getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 8);

    const derivedNames = state.derivedGroups.map(d => d.newCol);
    if (sub === 'km') {
      ctrlEl.innerHTML = `
        <div class="form-group"><label class="form-label">存活追蹤時間欄位 (Time ≥ 0)</label>
          <select id="kmTimeCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(numCols, ['Overall Survival (Months)', 'OS_Months', 'OS_MONTHS', 'Progress Free Survival (Months)', 'Survival', 'Time', 'Months'])}</select>
        </div>
        <div class="form-group"><label class="form-label">事件狀態欄位 (1=事件/死亡, 0=設限)</label>
          <select id="kmEventCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(allCols, ['Overall Survival Status', 'OS status', 'OS_Event', 'OS_STATUS', 'Progression Free Status', 'PFS status', 'Status', 'Event'])}</select>
        </div>
        <div class="form-group"><label class="form-label">分組比較欄位 (選填)</label>
          <select id="kmGroupCol" class="form-control" onchange="App.runMedAAnalysis()">
            ${buildOptions(catCols, [...derivedNames, 'ALK_Expression_Group', 'Treatment_Arm', 'Sex', 'Neoplasm Histologic Grade', 'Tumor_Stage'])}
            <option value="__ALL__" ${!catCols.length ? 'selected' : ''}>不分組（全體單一存活曲線）</option>
          </select>
        </div>
        <button class="btn-lp btn-lp-primary" style="width:100%;" onclick="App.runMedAAnalysis()">計算 Kaplan-Meier 與繪圖</button>
      `;
    } else if (sub === 'cox') {
      const derivedSet = new Set(derivedNames);
      const candCols = state.columns.filter(c =>
        c.uniqueCount >= 2 &&
        (c.type === 'numeric' || c.uniqueCount <= 10) &&
        !isLikelyIdOrMetaCol(c) &&
        !/(^os[_\s](months|event|status)$|overall.?survival)/i.test(c.name.trim())
      ).sort((a, b) => (derivedSet.has(b.name) ? 1 : 0) - (derivedSet.has(a.name) ? 1 : 0));
      const defaultUniSet = new Set([
        ...derivedNames.filter(n => candCols.some(c => c.name === n)),
        ...[...candCols].sort((a, b) => a.missing - b.missing).slice(0, Math.min(8, candCols.length)).map(c => c.name)
      ]);
      if (!state.coxMultiSelected) {
        state.coxMultiSelected = [...defaultUniSet].slice(0, 4);
      } else {
        state.coxMultiSelected = state.coxMultiSelected.filter(cn => candCols.some(c => c.name === cn));
      }
      state.coxMultiSelected.forEach(cn => defaultUniSet.add(cn));

      const chkList = candCols.map(c => {
        const isUniCk = candCols.length <= 10 ? true : defaultUniSet.has(c.name);
        return `<label class="checkbox-item">
          <input type="checkbox" class="cox-cand-chk" value="${esc(c.name)}" ${isUniCk ? 'checked' : ''} onchange="App.runMedAAnalysis()" />
          <span style="flex:1;">${esc(c.name)} <small style="color:var(--lp-muted);">(${c.type === 'numeric' ? '連續' : '類別'})</small></span>
        </label>`;
      }).join('');

      const multiChkList = candCols.map(c => {
        const isCk = state.coxMultiSelected.includes(c.name);
        return `<label class="checkbox-item">
          <input type="checkbox" class="cox-multi-chk" value="${esc(c.name)}" ${isCk ? 'checked' : ''} onchange="App.onCoxMultiToggle()" />
          <span>納入多變項：<strong>${esc(c.name)}</strong></span>
        </label>`;
      }).join('');

      ctrlEl.innerHTML = `
        <div class="form-group"><label class="form-label">存活時間欄位</label>
          <select id="coxTimeCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(numCols, ['Overall Survival (Months)', 'OS_Months', 'OS_MONTHS', 'Progress Free Survival (Months)', 'Survival', 'Time', 'Months'])}</select>
        </div>
        <div class="form-group"><label class="form-label">事件狀態欄位 (1=事件, 0=設限)</label>
          <select id="coxEventCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(allCols, ['Overall Survival Status', 'OS status', 'OS_Event', 'OS_STATUS', 'Progression Free Status', 'Status', 'Event'])}</select>
        </div>
        <div class="form-group">
          <label class="form-label">1. 單變項候選因子 (Crude HR)</label>
          <div class="btn-group" style="margin-bottom:6px;">
            <button type="button" class="btn-lp btn-sm" onclick="App.selectAllCoxCand(true)">全選</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.selectAllCoxCand(false)">清空（自行勾選單一因子）</button>
          </div>
          <div class="checkbox-list">${chkList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">2. 勾選進入「多變項模型」之因子 (Adjusted HR)</label>
          <div class="btn-group" style="margin-bottom:6px;">
            <button type="button" class="btn-lp btn-sm" onclick="App.autoFilterCoxMulti(0.10)">自動勾選 p &lt; 0.10</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.autoFilterCoxMulti(0.05)">p &lt; 0.05</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.clearCoxMulti()">清空（僅看單變項）</button>
          </div>
          <div class="checkbox-list" id="coxMultiBox">${multiChkList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">多變項篩選標準說明（自動印於並排表下方）</label>
          <textarea id="coxCriteriaInput" class="form-control" rows="2" oninput="App.onCoxCriteriaInput(this.value)">${esc(state.coxCriteriaText)}</textarea>
        </div>
      `;
    } else if (sub === 'multicorr') {
      const pureNums = getColsByFilter(c => (c.type === 'numeric' || (c.isNumeric && c.uniqueCount === 2)) && !isLikelyIdOrMetaCol(c));
      const yDefault = pureNums.find(c => /rna|week12|biomarker|crp/i.test(c)) || pureNums[0] || '';
      const otherNums = pureNums.filter(c => c !== yDefault);
      if (!state.regMultiSelected) state.regMultiSelected = otherNums.slice(0, 4);

      ctrlEl.innerHTML = `
        <div class="form-group"><label class="form-label">主要結果連續變數 (Outcome Y)</label>
          <select id="regYCol" class="form-control" onchange="App.onRegYChange()">${pureNums.map(c => `<option value="${esc(c)}" ${c === yDefault ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        </div>
        <div class="form-group"><label class="form-label">相關係數方法</label>
          <select id="regCorrMethod" class="form-control" onchange="App.runMedAAnalysis()">
            <option value="auto">依常態性自動選擇 (Pearson / Spearman)</option>
            <option value="pearson">強制 Pearson r (常態)</option>
            <option value="spearman">強制 Spearman ρ (非常態)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">勾選進入「偏相關與多元線性迴歸」之共變項</label>
          <div class="checkbox-list" id="regMultiList">
            ${pureNums.map(c => `<label class="checkbox-item"><input type="checkbox" class="reg-multi-chk" value="${esc(c)}" ${state.regMultiSelected.includes(c) ? 'checked' : ''} onchange="App.onRegMultiToggle()" /> ${esc(c)}</label>`).join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">多變項篩選標準註記</label>
          <textarea id="regCriteriaInput" class="form-control" rows="2" oninput="App.onRegCriteriaInput(this.value)">${esc(state.regCriteriaText)}</textarea>
        </div>
      `;
    } else if (sub === 'logistic') {
      const binCols = getColsByFilter(c => c.uniqueCount === 2);
      const outcomeCols = binCols.length ? binCols : catCols;
      const defaultOut = (state.logOutcomeCol && outcomeCols.includes(state.logOutcomeCol))
        ? state.logOutcomeCol
        : (outcomeCols.find(c => /progress|icu|admit|event|status|stage|positive|disease/i.test(c)) || outcomeCols[0] || '');
      state.logOutcomeCol = defaultOut;

      const outMeta = state.columns.find(c => c.name === defaultOut);
      const levels = outMeta ? [...outMeta.levels].sort() : ['0', '1'];
      const preferredPos = levels.find(l => /^(1|1:|yes|true|positive|deceased|dead|with tumor|stage iii|high)/i.test(String(l))) || levels[levels.length - 1] || '1';
      if (!state.logPosVal || !levels.includes(state.logPosVal)) state.logPosVal = preferredPos;

      const derivedSetLog = new Set((state.derivedGroups || []).map(g => g.newCol));
      const candCols = state.columns.filter(c =>
        c.name !== defaultOut &&
        c.uniqueCount >= 2 &&
        (c.type === 'numeric' || c.uniqueCount <= 10) &&
        !isLikelyIdOrMetaCol(c)
      ).sort((a, b) => (derivedSetLog.has(b.name) ? 1 : 0) - (derivedSetLog.has(a.name) ? 1 : 0));
      const defaultUniSet = new Set(
        [...candCols].sort((a, b) => a.missing - b.missing).slice(0, Math.min(8, candCols.length)).map(c => c.name)
      );
      if (!state.logMultiSelected) {
        state.logMultiSelected = [...defaultUniSet].slice(0, 4);
      } else {
        state.logMultiSelected = state.logMultiSelected.filter(c => c !== defaultOut && candCols.some(cc => cc.name === c));
      }
      state.logMultiSelected.forEach(cn => defaultUniSet.add(cn));

      const candList = candCols.map(c => {
        const isUniCk = candCols.length <= 10 ? true : defaultUniSet.has(c.name);
        return `
        <label class="checkbox-item">
          <input type="checkbox" class="log-cand-chk" value="${esc(c.name)}" ${isUniCk ? 'checked' : ''} onchange="App.runMedAAnalysis()" />
          <span style="flex:1;">${esc(c.name)} <small style="color:var(--lp-muted);">(${c.type === 'numeric' ? '連續' : '類別'})</small></span>
        </label>`;
      }).join('');

      const multiList = candCols.map(c => `
        <label class="checkbox-item">
          <input type="checkbox" class="log-multi-chk" value="${esc(c.name)}" ${state.logMultiSelected.includes(c.name) ? 'checked' : ''} onchange="App.onLogMultiToggle()" />
          <span>納入多變項：<strong>${esc(c.name)}</strong></span>
        </label>`).join('');

      document.getElementById('medAControls').innerHTML = `
        <div class="form-group"><label class="form-label">二元結果欄位 (Binary Outcome Y)</label>
          <select id="logOutCol" class="form-control" onchange="App.onLogOutcomeChange(this.value)">
            ${outcomeCols.map(c => `<option value="${esc(c)}" ${c === defaultOut ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">陽性事件水準 (Event = 1)</label>
          <select id="logPosVal" class="form-control" onchange="App.onLogPosValChange(this.value)">
            ${levels.map(lv => `<option value="${esc(lv)}" ${lv === state.logPosVal ? 'selected' : ''}>${esc(lv)}（設為陽性事件 1）</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">1. 單變項候選因子 (Crude OR)</label>
          <div class="btn-group" style="margin-bottom:6px;">
            <button type="button" class="btn-lp btn-sm" onclick="App.selectAllLogCand(true)">全選</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.selectAllLogCand(false)">清空（自行勾選單一因子）</button>
          </div>
          <div class="checkbox-list">${candList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">2. 勾選進入「多變項模型」之因子 (Adjusted OR)</label>
          <div class="btn-group" style="margin-bottom:6px;">
            <button type="button" class="btn-lp btn-sm" onclick="App.autoFilterLogMulti(0.10)">自動勾選單變項 p &lt; 0.10</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.autoFilterLogMulti(0.05)">p &lt; 0.05</button>
            <button type="button" class="btn-lp btn-sm" onclick="App.clearLogMulti()">清空（僅看單變項）</button>
          </div>
          <div class="checkbox-list" id="logMultiBox">${multiList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">多變項篩選標準說明（自動印於並排表下方）</label>
          <textarea id="logCriteriaInput" class="form-control" rows="2" oninput="App.onLogCriteriaInput(this.value)">${esc(state.logCriteriaText)}</textarea>
        </div>
      `;
    }
  }

  function selectAllLogCand(selectAll) {
    document.querySelectorAll('.log-cand-chk').forEach(el => { el.checked = Boolean(selectAll); });
    if (selectAll) {
      runMedAAnalysis();
    } else {
      const area = document.getElementById('medAResultArea');
      if (area) area.innerHTML = '<div class="lp-card" style="color:var(--lp-taupe);">已清空單變項候選因子，請於左側勾選欲分析之因子即可立即計算單變項羅吉斯 OR 與森林圖。</div>';
    }
  }

  function clearLogMulti() {
    state.logMultiSelected = [];
    document.querySelectorAll('.log-multi-chk').forEach(el => { el.checked = false; });
    runMedAAnalysis();
    toast('已切換為「純單變項 Univariate Logistic」模式');
  }

  function onLogOutcomeChange(col) {
    state.logOutcomeCol = col;
    state.logPosVal = null;
    state.logMultiSelected = null;
    renderMedAControls();
    runMedAAnalysis();
  }

  function onLogPosValChange(val) {
    state.logPosVal = val;
    runMedAAnalysis();
  }

  function onLogMultiToggle() {
    state.logMultiSelected = [...document.querySelectorAll('.log-multi-chk:checked')].map(el => el.value);
    runMedAAnalysis();
  }

  function onLogCriteriaInput(val) {
    state.logCriteriaText = val;
    const fn = document.getElementById('logFootnoteLive');
    if (fn) fn.textContent = '多變項模型變數篩選標準：' + val;
  }

  function autoFilterLogMulti(pThresh) {
    if (!state._lastLogRows) return;
    const passCols = new Set();
    state._lastLogRows.forEach(r => {
      if (r.uni && r.uni.p < pThresh) passCols.add(r.sourceCol);
    });
    if (passCols.size === 0) {
      toast(`無單變項符合 p < ${pThresh}，保留原勾選項目`);
      return;
    }
    state.logMultiSelected = [...passCols];
    state.logCriteriaText = `採用單變項羅吉斯迴歸 p < ${pThresh} 作為篩選門檻納入多變項模型。`;
    document.querySelectorAll('.log-multi-chk').forEach(el => {
      el.checked = passCols.has(el.value);
    });
    const ci = document.getElementById('logCriteriaInput');
    if (ci) ci.value = state.logCriteriaText;
    runMedAAnalysis();
  }

  function selectAllCoxCand(selectAll) {
    document.querySelectorAll('.cox-cand-chk').forEach(el => { el.checked = Boolean(selectAll); });
    if (selectAll) {
      runMedAAnalysis();
    } else {
      const area = document.getElementById('medAResultArea');
      if (area) area.innerHTML = '<div class="lp-card" style="color:var(--lp-taupe);">已清空單變項候選因子，請於左側勾選欲分析之因子（例如 MSLN_HiLo）即可立即計算單變項 Cox HR 與森林圖。</div>';
    }
  }

  function clearCoxMulti() {
    state.coxMultiSelected = [];
    document.querySelectorAll('.cox-multi-chk').forEach(el => { el.checked = false; });
    runMedAAnalysis();
    toast('已切換為「純單變項 Univariate Cox」模式');
  }

  function onCoxMultiToggle() {
    state.coxMultiSelected = [...document.querySelectorAll('.cox-multi-chk:checked')].map(el => el.value);
    runMedAAnalysis();
  }

  function onCoxCriteriaInput(val) {
    state.coxCriteriaText = val;
    const fn = document.getElementById('coxFootnoteLive');
    if (fn) fn.textContent = '多變項模型變數篩選標準：' + val;
  }

  function autoFilterCoxMulti(pThresh) {
    if (!state._lastCoxRows) return;
    const passCols = new Set();
    state._lastCoxRows.forEach(r => {
      if (r.uni && r.uni.p < pThresh) passCols.add(r.sourceCol);
    });
    if (passCols.size === 0) {
      toast(`無單變項符合 p < ${pThresh}，保留原勾選項目`);
      return;
    }
    state.coxMultiSelected = [...passCols];
    state.coxCriteriaText = `採用單變項 Cox 迴歸 p < ${pThresh} 作為篩選門檻納入多變項模型。`;
    document.querySelectorAll('.cox-multi-chk').forEach(el => {
      el.checked = passCols.has(el.value);
    });
    const ci = document.getElementById('coxCriteriaInput');
    if (ci) ci.value = state.coxCriteriaText;
    runMedAAnalysis();
  }

  function onRegYChange() {
    runMedAAnalysis();
  }

  function onRegMultiToggle() {
    state.regMultiSelected = [...document.querySelectorAll('.reg-multi-chk:checked')].map(el => el.value);
    runMedAAnalysis();
  }

  function onRegCriteriaInput(val) {
    state.regCriteriaText = val;
    const fn = document.getElementById('regFootnoteLive');
    if (fn) fn.textContent = '多變項模型變數篩選標準：' + val;
  }

  function runMedAAnalysis() {
    const sub = state.medASub;
    const area = document.getElementById('medAResultArea');
    if (!area) return;
    if (!state.rows.length) {
      area.innerHTML = emptyDatasetPromptHtml('存活分析與多變項迴歸模型');
      return;
    }

    try {
      if (sub === 'km') {
        const tCol = document.getElementById('kmTimeCol').value;
        const eCol = document.getElementById('kmEventCol').value;
        const gCol = document.getElementById('kmGroupCol').value;
        const groupsRaw = gCol === '__ALL__' ? null : state.rows.map(r => r[gCol]);
        const res = StatsEngine.kaplanMeierAnalysis(state.rows.map(r => r[tCol]), state.rows.map(r => r[eCol]), groupsRaw);

        const curveRows = res.curves.map(c => {
          const medStr = c.median !== null ? c.median.toFixed(2) : '未達 (NR)';
          const ciStr = `${c.medianCiLow !== null ? c.medianCiLow.toFixed(2) : '—'} – ${c.medianCiHigh !== null ? c.medianCiHigh.toFixed(2) : 'NR'}`;
          return `<tr>
            <td><strong>${esc(c.group)}</strong></td>
            <td class="num-right">${c.n}</td>
            <td class="num-right">${c.events}</td>
            <td class="num-right">${c.censored} (${c.censoredPct.toFixed(1)}%)</td>
            <td class="num-right"><strong>${medStr}</strong></td>
            <td class="num-right">${ciStr}</td>
          </tr>`;
        }).join('');

        const riskHtml = `
          <h4 style="font-family:var(--font-serif); margin:16px 0 6px;">風險人數表 (Number at Risk)</h4>
          <div class="table-scroll">
            <table class="lp-table">
              <thead><tr><th>組別 \\ 時間</th>${res.riskGrid.map(gt => `<th class="num-right">${gt}</th>`).join('')}</tr></thead>
              <tbody>
                ${res.riskTable.map(rt => `<tr><td><strong>${esc(rt.group)}</strong></td>${rt.counts.map(cnt => `<td class="num-right">${cnt}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
          </div>`;

        const lrBanner = res.logRank
          ? `<div class="advisor-box"><div class="advisor-title"><span>Log-Rank (Mantel-Cox) 組間存活曲線檢定 ${termTip('logrank')}</span></div><p class="advisor-text">χ² = <strong>${res.logRank.chi2.toFixed(3)}</strong>, df = ${res.logRank.df}, p = <strong>${StatsEngine.fmtPPlain(res.logRank.p)}</strong>（${res.logRank.p < 0.05 ? '各組存活曲線具統計顯著差異' : '各組存活曲線未達統計顯著差異'}）。</p></div>`
          : '';

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>Kaplan-Meier 存活分析摘要（有效 N = ${res.nTotal}）</span></div>
            ${lrBanner}
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>分組</th><th class="num-right">總人數 N</th><th class="num-right">事件數</th><th class="num-right">設限數 (%)</th><th class="num-right">中位存活時間</th><th class="num-right">中位存活 95% CI</th></tr></thead>
                <tbody>${curveRows}</tbody>
              </table>
            </div>
            ${riskHtml}
          </div>`;
        area.innerHTML = tbl;

        const statsLines = res.logRank
          ? [`Log-Rank (Mantel-Cox): χ² = ${res.logRank.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.logRank.p)}`]
          : [`Total N = ${res.nTotal}`];

        const kmMedZh = res.curves.map(c => `${c.group}（n=${c.n}，中位存活 ${c.median !== null ? c.median.toFixed(2) : '未達 NR'}）`).join('、');
        const kmMedEn = res.curves.map(c => `${c.group} (n = ${c.n}, median ${c.median !== null ? c.median.toFixed(2) : 'not reached'})`).join('; ');
        const kmZh = `Kaplan-Meier 存活分析（總有效樣本 N = ${res.nTotal}）：${kmMedZh}。${res.logRank ? `Log-Rank 檢定結果為 χ²(${res.logRank.df}) = ${res.logRank.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.logRank.p)}（${res.logRank.p < 0.05 ? '各組存活曲線具統計顯著差異' : '各組存活曲線未達統計顯著差異'}）。` : ''}`;
        const kmEn = `Kaplan-Meier survival analysis (N = ${res.nTotal}) yielded the following estimates: ${kmMedEn}.${res.logRank ? ` The log-rank test showed ${res.logRank.p < 0.05 ? 'a statistically significant difference' : 'no statistically significant difference'} in survival across groups (χ²(${res.logRank.df}) = ${res.logRank.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.logRank.p)}).` : ''}`;

        mountActiveChart({
          moduleTitle: `Kaplan-Meier 存活分析：${tCol} by ${gCol === '__ALL__' ? '全世代' : gCol}`,
          subtitle: `${state.datasetName} (N = ${res.nTotal})`,
          rationaleHtml: lrBanner,
          tablesHtml: tbl,
          interpretation: kmZh,
          interpretationEn: kmEn,
          chartSpec: {
            type: 'km_survival',
            curves: res.curves,
            maxTime: res.maxTime,
            statsLines,
            defaults: {
              title: `Kaplan-Meier Survival Curve${gCol !== '__ALL__' ? ` by ${gCol}` : ''}`,
              xLabel: `Survival Time (${tCol})`,
              yLabel: 'Cumulative Survival Probability',
              legendTitle: gCol !== '__ALL__' ? gCol : 'Cohort',
              frameStyle: 'spss_box',
              paletteKey: 'spss_classic'
            }
          }
        });
      }

      else if (sub === 'cox') {
        const tCol = document.getElementById('coxTimeCol').value;
        const eCol = document.getElementById('coxEventCol').value;
        const candNames = [...document.querySelectorAll('.cox-cand-chk:checked')].map(el => el.value);
        const multiNames = [...document.querySelectorAll('.cox-multi-chk:checked')].map(el => el.value);
        const colDefs = candNames.map(cn => {
          const meta = state.columns.find(c => c.name === cn);
          return { col: cn, type: meta?.type === 'numeric' ? 'numeric' : 'categorical' };
        });

        const res = StatsEngine.coxUniMultiPipeline(state.rows, tCol, eCol, colDefs, multiNames);
        state._lastCoxRows = res.tableRows;

        const bodyHtml = res.tableRows.map(r => {
          const uTxt = r.uni ? `${r.uni.hr.toFixed(3)} (${r.uni.ciLow.toFixed(3)}–${r.uni.ciHigh.toFixed(3)})` : '—';
          const uP = r.uni ? fmtP(r.uni.p) : '—';
          const mTxt = r.multi ? `<strong>${r.multi.hr.toFixed(3)}</strong> (${r.multi.ciLow.toFixed(3)}–${r.multi.ciHigh.toFixed(3)})` : '<span style="color:var(--lp-muted);">未納入</span>';
          const mP = r.multi ? fmtP(r.multi.p) : '—';
          return `<tr>
            <td><strong>${esc(r.label)}</strong></td>
            <td class="num-right">${uTxt}</td>
            <td class="num-right">${uP}</td>
            <td class="num-right">${mTxt}</td>
            <td class="num-right">${mP}</td>
          </tr>`;
        }).join('');

        const uniFirst = res.tableRows.find(r => r.uni)?.uni;
        const isMultiMode = multiNames.length > 0 && res.multiN > 0;
        const dispN = isMultiMode ? res.multiN : (uniFirst?.n ?? 0);
        const dispEvents = isMultiMode ? res.multiEvents : (uniFirst?.events ?? 0);

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>${isMultiMode ? 'Cox 比例風險迴歸：單變項 Crude HR vs 多變項 Adjusted HR 並排表' : '單變項 Cox 比例風險迴歸 (Univariate Cox Regression)'}</span></div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead>
                  <tr>
                    <th>預測因子 (Predictor / Contrast)</th>
                    <th class="num-right">單變項 Crude HR (95% CI) ${termTip('hr')}</th>
                    <th class="num-right">單變項 p-value</th>
                    <th class="num-right">多變項 Adjusted HR (95% CI) ${termTip('hr')}</th>
                    <th class="num-right">多變項 p-value</th>
                  </tr>
                </thead>
                <tbody>${bodyHtml}</tbody>
              </table>
            </div>
            <div id="coxFootnoteLive" class="footnote-note">
              ${isMultiMode
                ? `多變項模型（完整個案 N = ${dispN}，事件數 = ${dispEvents}）變數篩選標準：${esc(state.coxCriteriaText)}`
                : `單變項 Cox 迴歸分析（有效個案 N = ${dispN}，事件數 = ${dispEvents}）。參考組 (Reference) 為括號中 vs 後方之組別。`}
            </div>
          </div>`;
        area.innerHTML = tbl;

        const forestItems = res.tableRows
          .filter(r => r.multi || r.uni)
          .map(r => {
            const src = isMultiMode ? (r.multi || r.uni) : r.uni;
            return { label: r.label, est: src.hr, ciLow: src.ciLow, ciHigh: src.ciHigh, p: src.p };
          });

        const sigCox = isMultiMode
          ? res.tableRows.filter(r => r.multi && r.multi.p < 0.05)
          : res.tableRows.filter(r => r.uni);
        const coxZh = isMultiMode
          ? `多變項 Cox 比例風險迴歸（完整個案 N = ${dispN}，事件數 = ${dispEvents}）分析顯示：${sigCox.length ? sigCox.map(r => `${r.label} 為獨立顯著因子（Adjusted HR = ${r.multi.hr.toFixed(3)}, 95% CI: ${r.multi.ciLow.toFixed(3)}–${r.multi.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(r.multi.p)}）`).join('；') : '所納入之共變項均未達獨立統計顯著水準'}。`
          : `單變項 Cox 比例風險迴歸（N = ${dispN}，事件數 = ${dispEvents}）結果：${sigCox.map(r => `${r.label} 之 HR = ${r.uni.hr.toFixed(3)}（95% CI: ${r.uni.ciLow.toFixed(3)}–${r.uni.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(r.uni.p)}）`).join('；')}。`;
        const coxEn = isMultiMode
          ? `In multivariable Cox proportional hazards regression (N = ${dispN}, ${dispEvents} events), ${sigCox.length ? sigCox.map(r => `${r.label} was independently associated with survival (adjusted HR = ${r.multi.hr.toFixed(3)}, 95% CI ${r.multi.ciLow.toFixed(3)}–${r.multi.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(r.multi.p)})`).join('; ') : 'none of the included covariates reached independent statistical significance'}.`
          : `In univariate Cox proportional hazards regression (N = ${dispN}, ${dispEvents} events), ${sigCox.map(r => `${r.label} yielded HR = ${r.uni.hr.toFixed(3)} (95% CI ${r.uni.ciLow.toFixed(3)}–${r.uni.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(r.uni.p)})`).join('; ')}.`;

        mountActiveChart({
          moduleTitle: `${isMultiMode ? 'Cox 比例風險迴歸並排表與森林圖' : '單變項 Cox 迴歸與森林圖'} (${tCol})`,
          subtitle: `有效樣本 N = ${dispN} (事件數 = ${dispEvents})`,
          rationaleHtml: isMultiMode ? `<div class="advisor-box"><div class="advisor-title">多變項 Cox 模型篩選準則</div><p class="advisor-text">${esc(state.coxCriteriaText)}</p></div>` : '',
          tablesHtml: tbl,
          interpretation: coxZh,
          interpretationEn: coxEn,
          chartSpec: {
            type: 'forest_hr',
            nullVal: 1.0,
            items: forestItems,
            defaults: {
              title: isMultiMode ? 'Multivariable Cox Regression — Adjusted Hazard Ratios' : 'Univariate Cox Regression — Hazard Ratios',
              subtitle: `N = ${dispN}, Events = ${dispEvents}`,
              xLabel: 'Hazard Ratio (95% CI)',
              yLabel: ''
            }
          }
        });
      }

      else if (sub === 'multicorr') {
        const yCol = document.getElementById('regYCol')?.value;
        const method = document.getElementById('regCorrMethod').value;
        const xAll = getColsByFilter(c => (c.type === 'numeric' || (c.isNumeric && c.uniqueCount === 2)) && c.name !== yCol);
        if (!yCol || xAll.length === 0) {
          throw new Error('資料集至少需要 2 個連續數值欄位，方可進行相關矩陣熱圖與多元線性迴歸分析。');
        }
        const multiSel = [...document.querySelectorAll('.reg-multi-chk:checked')].map(el => el.value).filter(c => c !== yCol);

        const res = StatsEngine.correlationMatrixAndMultiReg(state.rows, yCol, xAll, multiSel, method);

        const rowsHtml = res.regRows.map(r => {
          const cStr = r.corr ? `${r.corr.r.toFixed(3)} (${r.corr.ciLow.toFixed(2)}–${r.corr.ciHigh.toFixed(2)}), p=${StatsEngine.fmtPPlain(r.corr.p)}` : '—';
          const pStr = r.partial ? `${r.partial.r.toFixed(3)} (p=${StatsEngine.fmtPPlain(r.partial.p)})` : '—';
          const uStr = r.uni ? `${r.uni.beta.toFixed(3)} (${r.uni.ciLow.toFixed(2)}–${r.uni.ciHigh.toFixed(2)})` : '—';
          const mStr = r.multi ? `<strong>${r.multi.beta.toFixed(3)}</strong> (${r.multi.ciLow.toFixed(2)}–${r.multi.ciHigh.toFixed(2)})` : '<span style="color:var(--lp-muted);">未納入</span>';
          const mP = r.multi ? fmtP(r.multi.p) : '—';
          return `<tr>
            <td><strong>${esc(r.col)}</strong></td>
            <td class="num-right">${cStr}</td>
            <td class="num-right">${pStr}</td>
            <td class="num-right">${uStr}</td>
            <td class="num-right">${mStr}</td>
            <td class="num-right">${mP}</td>
          </tr>`;
        }).join('');

        const mSummary = res.multiInfo
          ? `多元線性迴歸整體配適度：N = ${res.multiInfo.n}, R² = ${res.multiInfo.r2.toFixed(3)}, Adjusted R² = ${res.multiInfo.adjR2.toFixed(3)}, F = ${res.multiInfo.F.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.multiInfo.p)}。`
          : '';

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>相關、偏相關與單變項 vs 多變項線性迴歸並排表（依變數 Y = ${esc(yCol)}）</span></div>
            <div class="advisor-box">
              <div class="advisor-title">相關方法自動判定：${res.method === 'pearson' ? 'Pearson r (常態)' : 'Spearman ρ (偏態無母數)'}</div>
              <p class="advisor-text">${mSummary}</p>
            </div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead>
                  <tr>
                    <th>自變數 X</th>
                    <th class="num-right">單變項相關 ${res.method === 'pearson' ? 'r' : 'ρ'} (95% CI)</th>
                    <th class="num-right">偏相關 Partial r (控制其他勾選因子) ${termTip('partial_r')}</th>
                    <th class="num-right">單變項 Crude β (95% CI)</th>
                    <th class="num-right">多變項 Adjusted β (95% CI)</th>
                    <th class="num-right">多變項 p</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div id="regFootnoteLive" class="footnote-note">多變項模型變數篩選標準：${esc(state.regCriteriaText)}</div>
          </div>`;
        area.innerHTML = tbl;

        const sigReg = res.regRows.filter(r => r.multi && r.multi.p < 0.05);
        const regEn = res.multiInfo
          ? `Multivariable linear regression for ${yCol} (N = ${res.multiInfo.n}) explained ${(res.multiInfo.r2 * 100).toFixed(1)}% of variance (R² = ${res.multiInfo.r2.toFixed(3)}, adjusted R² = ${res.multiInfo.adjR2.toFixed(3)}, F = ${res.multiInfo.F.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.multiInfo.p)}).${sigReg.length ? ` Significant independent predictors included: ${sigReg.map(r => `${r.col} (adjusted β = ${r.multi.beta.toFixed(3)}, 95% CI ${r.multi.ciLow.toFixed(2)}–${r.multi.ciHigh.toFixed(2)}, p = ${StatsEngine.fmtPPlain(r.multi.p)})`).join('; ')}.` : ''}`
          : `${res.method === 'pearson' ? 'Pearson' : 'Spearman'} correlation matrix for ${yCol} was computed.`;

        mountActiveChart({
          moduleTitle: `相關矩陣熱圖與多變項迴歸並排表 (Y = ${yCol})`,
          subtitle: `${res.method === 'pearson' ? 'Pearson' : 'Spearman'} Correlation Matrix`,
          rationaleHtml: `<p>${mSummary}</p>`,
          tablesHtml: tbl,
          interpretation: `${mSummary} 篩選標準：${state.regCriteriaText}`,
          interpretationEn: regEn,
          chartSpec: {
            type: 'corr_heatmap',
            labels: res.labels.slice(0, 8),
            rMat: res.rMat.slice(0, 8).map(r => r.slice(0, 8)),
            pMat: res.pMat.slice(0, 8).map(r => r.slice(0, 8)),
            defaults: {
              title: `${res.method === 'pearson' ? 'Pearson' : 'Spearman'} Correlation Matrix Heatmap`,
              subtitle: '* p < 0.05, ** p < 0.01, *** p < 0.001'
            }
          }
        });
      }

      else if (sub === 'logistic') {
        const yCol = document.getElementById('logOutCol')?.value;
        const posVal = document.getElementById('logPosVal')?.value;
        if (!yCol) throw new Error('目前資料集無二元結果欄位可供羅吉斯迴歸分析（可於第 2 步透過切分分組產生二元欄位）。');
        const candNames = [...document.querySelectorAll('.log-cand-chk:checked')].map(el => el.value);
        const multiNames = [...document.querySelectorAll('.log-multi-chk:checked')].map(el => el.value);
        const colDefs = candNames.map(cn => {
          const meta = state.columns.find(c => c.name === cn);
          return { col: cn, type: meta?.type === 'numeric' ? 'numeric' : 'categorical' };
        });

        const res = StatsEngine.logisticUniMultiPipeline(state.rows, yCol, posVal, colDefs, multiNames);
        state._lastLogRows = res.tableRows;
        const mi = res.modelInfo;
        const uniFirstLog = res.tableRows.find(r => r.uni)?.uni;
        const dispLogN = multiNames.length ? res.multiN : (uniFirstLog?.n ?? res.multiN);
        const dispLogEv = multiNames.length ? res.multiEvents : (uniFirstLog?.events ?? res.multiEvents);
        const logModeLabel = multiNames.length ? '多變項羅吉斯迴歸' : '單變項羅吉斯迴歸 (Univariate Logistic)';

        const bodyHtml = res.tableRows.map(r => {
          const uTxt = r.uni ? `${r.uni.or.toFixed(3)} (${r.uni.ciLow.toFixed(3)}–${r.uni.ciHigh.toFixed(3)})` : '—';
          const uP = r.uni ? fmtP(r.uni.p) : '—';
          const mTxt = r.multi ? `<strong>${r.multi.or.toFixed(3)}</strong> (${r.multi.ciLow.toFixed(3)}–${r.multi.ciHigh.toFixed(3)})` : '<span style="color:var(--lp-muted);">未納入</span>';
          const mP = r.multi ? fmtP(r.multi.p) : '—';
          return `<tr>
            <td><strong>${esc(r.label)}</strong></td>
            <td class="num-right">${uTxt}</td>
            <td class="num-right">${uP}</td>
            <td class="num-right">${mTxt}</td>
            <td class="num-right">${mP}</td>
          </tr>`;
        }).join('');

        const kpiHtml = mi ? `
          <div class="kpi-grid">
            <div class="kpi-tile"><div class="kpi-label">多變項完整樣本 N</div><div class="kpi-value">${mi.n}</div><div class="kpi-sub">陽性事件 ${mi.events} 筆 (${((100 * mi.events) / Math.max(1, mi.n)).toFixed(1)}%)</div></div>
            <div class="kpi-tile"><div class="kpi-label">模型判別力 C-stat (AUC) ${termTip('c_stat')}</div><div class="kpi-value">${mi.cStat.toFixed(3)}</div><div class="kpi-sub">預測機率區辨力</div></div>
            <div class="kpi-tile"><div class="kpi-label">Nagelkerke Pseudo-R²</div><div class="kpi-value">${mi.nagelkerkeR2.toFixed(3)}</div><div class="kpi-sub">McFadden R² = ${mi.mcfaddenR2.toFixed(3)}</div></div>
            <div class="kpi-tile"><div class="kpi-label">整體模型概似比檢定</div><div class="kpi-value">χ² = ${mi.lrChi2.toFixed(2)}</div><div class="kpi-sub">p = ${StatsEngine.fmtPPlain(mi.lrP)} | AIC = ${mi.aic.toFixed(1)}</div></div>
          </div>` : '';

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>羅吉斯迴歸：單變項 Crude OR vs 多變項 Adjusted OR 並排表（${esc(yCol)} = ${esc(posVal)}）</span></div>
            ${kpiHtml}
            <div class="table-scroll">
              <table class="lp-table">
                <thead>
                  <tr>
                    <th>預測因子 (Predictor / Contrast)</th>
                    <th class="num-right">單變項 Crude OR (95% CI) ${termTip('or')}</th>
                    <th class="num-right">單變項 p-value</th>
                    <th class="num-right">多變項 Adjusted OR (95% CI) ${termTip('or')}</th>
                    <th class="num-right">多變項 p-value</th>
                  </tr>
                </thead>
                <tbody>${bodyHtml}</tbody>
              </table>
            </div>
            <div id="logFootnoteLive" class="footnote-note">
              ${logModeLabel}（完整個案 N = ${dispLogN}，事件數 = ${dispLogEv}）變數篩選標準：${esc(state.logCriteriaText)}
            </div>
          </div>`;
        area.innerHTML = tbl;

        const forestItems = res.tableRows
          .filter(r => r.multi || r.uni)
          .map(r => {
            const src = r.multi || r.uni;
            return { label: r.label, est: src.or, ciLow: src.ciLow, ciHigh: src.ciHigh, p: src.p };
          });

        const sigLog = res.tableRows.filter(r => (multiNames.length ? r.multi : r.uni) && (multiNames.length ? r.multi.p : r.uni.p) < 0.05);
        const logZh = `以 ${yCol} = ${posVal} 為陽性結局進行${logModeLabel}（N = ${dispLogN}，事件數 = ${dispLogEv}${mi ? `，C-statistic = ${mi.cStat.toFixed(3)}，Nagelkerke R² = ${mi.nagelkerkeR2.toFixed(3)}，模型整體 p = ${StatsEngine.fmtPPlain(mi.lrP)}` : ''}）：${sigLog.length ? sigLog.map(r => { const s = multiNames.length ? r.multi : r.uni; return `${r.label} 達統計顯著（${multiNames.length ? 'Adjusted' : 'Crude'} OR = ${s.or.toFixed(3)}, 95% CI: ${s.ciLow.toFixed(3)}–${s.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(s.p)}）`; }).join('；') : '所納入之預測因子均未達統計顯著水準'}。`;
        const logEn = `In ${multiNames.length ? 'multivariable' : 'univariate'} logistic regression predicting ${yCol} = ${posVal} (N = ${dispLogN}, ${dispLogEv} events${mi ? `; C-statistic = ${mi.cStat.toFixed(3)}, Nagelkerke R² = ${mi.nagelkerkeR2.toFixed(3)}, likelihood-ratio χ²(${mi.df}) = ${mi.lrChi2.toFixed(2)}, p = ${StatsEngine.fmtPPlain(mi.lrP)}` : ''}), ${sigLog.length ? sigLog.map(r => { const s = multiNames.length ? r.multi : r.uni; return `${r.label} was significantly associated with the outcome (${multiNames.length ? 'adjusted' : 'crude'} OR = ${s.or.toFixed(3)}, 95% CI ${s.ciLow.toFixed(3)}–${s.ciHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(s.p)})`; }).join('; ') : 'none of the included covariates reached statistical significance'}.`;

        mountActiveChart({
          moduleTitle: `羅吉斯迴歸並排表與 OR 森林圖 (${yCol} = ${posVal})`,
          subtitle: `${logModeLabel}完整樣本 N = ${dispLogN} (陽性事件 = ${dispLogEv}${mi ? `, AUC = ${mi.cStat.toFixed(3)}` : ''})`,
          rationaleHtml: `<div class="advisor-box"><div class="advisor-title">羅吉斯迴歸變數篩選準則</div><p class="advisor-text">${esc(state.logCriteriaText)}</p></div>`,
          tablesHtml: tbl,
          interpretation: logZh,
          interpretationEn: logEn,
          chartSpec: {
            type: 'forest_hr',
            nullVal: 1.0,
            items: forestItems,
            defaults: {
              title: multiNames.length ? `Multivariable Logistic Regression — Adjusted Odds Ratios (${yCol})` : `Univariate Logistic Odds Ratios (${yCol})`,
              subtitle: mi ? `N = ${mi.n}, Events = ${mi.events}, C-stat = ${mi.cStat.toFixed(3)}, Nagelkerke R² = ${mi.nagelkerkeR2.toFixed(3)}` : `N = ${dispLogN}, Events = ${dispLogEv} (Univariate OR)`,
              xLabel: 'Odds Ratio (95% CI)',
              yLabel: ''
            }
          }
        });
      }
    } catch (err) {
      area.innerHTML = `<div class="lp-card" style="color:var(--lp-burgundy);">分析錯誤：${esc(err.message)}</div>`;
    }
  }

  /* -------------------- TAB 04: MEDICAL BIOSTAT B -------------------- */
  function selectMedBSub(sub) {
    state.medBSub = sub;
    document.querySelectorAll('[data-subB]').forEach(b => b.classList.toggle('active', b.dataset.subb === sub));
    renderMedBControls();
    runMedBAnalysis();
  }

  function renderMedBControls() {
    const ctrlEl = document.getElementById('medBControls');
    if (!ctrlEl) return;
    const sub = state.medBSub;
    if (sub === 'roc' && !state.rows.length) {
      ctrlEl.innerHTML = '<div class="empty-data-placeholder" style="padding:18px 12px;">請先於第 1 步上傳研究資料以選擇檢驗指標與診斷結果欄位。</div>';
      return;
    }
    const strictNum = getColsByFilter(c => c.type === 'numeric');
    const numCols = strictNum.length ? strictNum : getColsByFilter(c => c.isNumeric && c.uniqueCount > 2);
    const binCols = getColsByFilter(c => (c.type === 'binary' && c.uniqueCount === 2) || (c.type !== 'numeric' && c.uniqueCount === 2));
    const nonNumCat = getColsByFilter(c => c.type !== 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 12);
    const catCols = nonNumCat.length ? nonNumCat : getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 6);

    if (sub === 'risk2x2') {
      document.getElementById('medBControls').innerHTML = `
        <div class="form-group"><label class="form-label">資料輸入方式</label>
          <select id="r2Mode" class="form-control" onchange="App.toggleRiskMode(this.value)">
            <option value="dataset" ${state.riskInputMode === 'dataset' ? 'selected' : ''}>從已上傳資料欄位自動建立 2×2 表</option>
            <option value="manual" ${state.riskInputMode === 'manual' ? 'selected' : ''}>手動輸入 2×2 四格人數 (a, b, c, d)</option>
          </select>
        </div>
        <div id="r2DatasetBox" style="display:${state.riskInputMode === 'dataset' ? 'block' : 'none'};">
          <div class="form-group"><label class="form-label">暴露 / 治療二元欄位 (Exposure)</label>
            <select id="r2ExpCol" class="form-control" onchange="App.runMedBAnalysis()">${buildOptions(binCols.length ? binCols : catCols, ['Smoking_Status', 'ALK_Expression_Group', 'Binary_Cohort'])}</select>
          </div>
          <div class="form-group"><label class="form-label">事件結果二元欄位 (Outcome)</label>
            <select id="r2OutCol" class="form-control" onchange="App.runMedBAnalysis()">${buildOptions(binCols.length ? binCols : catCols, ['Disease_Progression', 'OS_Event', 'ICU_Admission', 'Tumor_Stage'])}</select>
          </div>
        </div>
        <div id="r2ManualBox" style="display:${state.riskInputMode === 'manual' ? 'block' : 'none'};">
          <div class="form-row-2">
            <div class="form-group"><label class="form-label">暴露＋發病 (a)</label><input type="number" id="r2A" class="form-control" value="42" oninput="App.runMedBAnalysis()" /></div>
            <div class="form-group"><label class="form-label">暴露＋未發病 (b)</label><input type="number" id="r2B" class="form-control" value="58" oninput="App.runMedBAnalysis()" /></div>
          </div>
          <div class="form-row-2">
            <div class="form-group"><label class="form-label">未暴露＋發病 (c)</label><input type="number" id="r2C" class="form-control" value="18" oninput="App.runMedBAnalysis()" /></div>
            <div class="form-group"><label class="form-label">未暴露＋未發病 (d)</label><input type="number" id="r2D" class="form-control" value="82" oninput="App.runMedBAnalysis()" /></div>
          </div>
        </div>
        <button class="btn-lp btn-lp-primary" style="width:100%;" onclick="App.runMedBAnalysis()">計算 RR / OR / 風險差 / NNT</button>
      `;
    } else if (sub === 'roc') {
      document.getElementById('medBControls').innerHTML = `
        <div class="form-group"><label class="form-label">連續檢驗指標 / 生物標記 (Predictor)</label>
          <select id="rocScoreCol" class="form-control" onchange="App.runMedBAnalysis()">${buildOptions(numCols, ['Serum_Biomarker', 'IL6_Pre', 'ALK_mRNA_RSEM'])}</select>
        </div>
        <div class="form-group"><label class="form-label">黃金標準診斷結果 (1=陽性, 0=陰性)</label>
          <select id="rocOutCol" class="form-control" onchange="App.runMedBAnalysis()">${buildOptions(binCols.length ? binCols : state.columns.map(c => c.name), ['Disease_Progression', 'OS_Event', 'ICU_Admission'])}</select>
        </div>
        <div class="form-group"><label class="form-label">自訂切點覆寫（留空則自動採用最佳 Youden 切點）</label>
          <input type="number" step="any" id="rocCustomCut" class="form-control" placeholder="自動最佳 Youden's J 切點" oninput="App.runMedBAnalysis()" />
        </div>
        <button class="btn-lp btn-lp-primary" style="width:100%;" onclick="App.runMedBAnalysis()">計算 ROC / AUC 與診斷指標</button>
      `;
    } else if (sub === 'power') {
      document.getElementById('medBControls').innerHTML = `
        <div class="form-group"><label class="form-label">研究設計與檢定模型</label>
          <select id="pwDesign" class="form-control" onchange="App.onPowerDesignChange()">
            <option value="two_means">兩組獨立平均數比較 (Two-Sample t-Test, Cohen's d)</option>
            <option value="paired_means">配對前後測平均數 (Paired t-Test, Cohen's dz)</option>
            <option value="anova">單因子多組 ANOVA (Cohen's f)</option>
            <option value="two_proportions">兩組獨立比例比較 (p₁ vs p₂)</option>
            <option value="survival_hr">存活分析 Log-Rank / Cox (Hazard Ratio)</option>
          </select>
        </div>
        <div id="pwEffectWrap" class="form-group">
          <label class="form-label" id="pwEffectLbl">預期效果量 (Effect Size Cohen's d)</label>
          <input type="number" step="0.05" id="pwEffect" class="form-control" value="0.50" oninput="App.runMedBAnalysis()" />
        </div>
        <div id="pwPropWrap" class="form-row-2" style="display:none;">
          <div class="form-group"><label class="form-label">組 1 比例 p₁</label><input type="number" step="0.02" id="pwP1" class="form-control" value="0.30" oninput="App.runMedBAnalysis()" /></div>
          <div class="form-group"><label class="form-label">組 2 比例 p₂</label><input type="number" step="0.02" id="pwP2" class="form-control" value="0.50" oninput="App.runMedBAnalysis()" /></div>
        </div>
        <div id="pwKWrap" class="form-group" style="display:none;">
          <label class="form-label">ANOVA 組數 (k)</label>
          <input type="number" id="pwK" class="form-control" value="3" min="3" max="10" oninput="App.runMedBAnalysis()" />
        </div>
        <div id="pwEventWrap" class="form-group" style="display:none;">
          <label class="form-label">追蹤期間預估事件發生率 (0.1 – 1.0)</label>
          <input type="number" step="0.05" id="pwEventRate" class="form-control" value="0.50" oninput="App.runMedBAnalysis()" />
        </div>
        <div class="form-row-3">
          <div class="form-group"><label class="form-label">型一誤差 α</label><input type="number" step="0.01" id="pwAlpha" class="form-control" value="0.05" oninput="App.runMedBAnalysis()" /></div>
          <div class="form-group"><label class="form-label">目標檢定力 (1-β) ${termTip('power')}</label><input type="number" step="0.05" id="pwPower" class="form-control" value="0.80" oninput="App.runMedBAnalysis()" /></div>
          <div class="form-group"><label class="form-label">組間比 N₂/N₁</label><input type="number" step="0.5" id="pwRatio" class="form-control" value="1.0" oninput="App.runMedBAnalysis()" /></div>
        </div>
      `;
    }
  }

  function toggleRiskMode(mode) {
    state.riskInputMode = mode;
    renderMedBControls();
    runMedBAnalysis();
  }

  function onPowerDesignChange() {
    const d = document.getElementById('pwDesign').value;
    document.getElementById('pwPropWrap').style.display = d === 'two_proportions' ? 'grid' : 'none';
    document.getElementById('pwEffectWrap').style.display = d === 'two_proportions' ? 'none' : 'block';
    document.getElementById('pwKWrap').style.display = d === 'anova' ? 'block' : 'none';
    document.getElementById('pwEventWrap').style.display = d === 'survival_hr' ? 'block' : 'none';
    const lbl = document.getElementById('pwEffectLbl');
    const inp = document.getElementById('pwEffect');
    if (d === 'survival_hr') { lbl.textContent = '預期風險比 (Hazard Ratio, 如 0.60 或 1.65)'; inp.value = '0.60'; }
    else if (d === 'anova') { lbl.textContent = "預期效果量 (Cohen's f, 中等=0.25)"; inp.value = '0.25'; }
    else { lbl.textContent = "預期效果量 (Cohen's d, 中等=0.50)"; inp.value = '0.50'; }
    runMedBAnalysis();
  }

  function runMedBAnalysis() {
    const sub = state.medBSub;
    const area = document.getElementById('medBResultArea');
    if (!area) return;
    if (sub === 'roc' && !state.rows.length) {
      area.innerHTML = emptyDatasetPromptHtml('ROC 曲線與最佳 Youden 切點評估');
      return;
    }
    if (sub === 'risk2x2' && state.riskInputMode === 'dataset' && !state.rows.length) {
      area.innerHTML = emptyDatasetPromptHtml('資料欄位 2×2 風險分析（或於左側切換為「手動輸入 2×2 四格人數」即可直接計算）');
      return;
    }

    try {
      if (sub === 'risk2x2') {
        let a, b, c, d, expLabels = ['Exposed', 'Unexposed'], outLabels = ['Event (+)', 'No Event (-)'];
        if (state.riskInputMode === 'manual') {
          a = Number(document.getElementById('r2A').value);
          b = Number(document.getElementById('r2B').value);
          c = Number(document.getElementById('r2C').value);
          d = Number(document.getElementById('r2D').value);
        } else {
          const eCol = document.getElementById('r2ExpCol').value;
          const oCol = document.getElementById('r2OutCol').value;
          const ct = StatsEngine.contingencyTests(state.rows.map(r => r[eCol]), state.rows.map(r => r[oCol]));
          if (ct.rows.length < 2 || ct.cols.length < 2) throw new Error('請選擇具有 2 個水準的暴露與結果欄位。');
          // Order so row[0] is exposed (second sorted or '1'/'Yes'/'Smoker') and col[0] is event ('1'/'Yes')
          const eOrder = [...ct.rows].reverse();
          const oOrder = [...ct.cols].reverse();
          expLabels = [`${eCol}=${eOrder[0]}`, `${eCol}=${eOrder[1]}`];
          outLabels = [`${oCol}=${oOrder[0]}`, `${oCol}=${oOrder[1]}`];
          const ri0 = ct.rows.indexOf(eOrder[0]), ri1 = ct.rows.indexOf(eOrder[1]);
          const ci0 = ct.cols.indexOf(oOrder[0]), ci1 = ct.cols.indexOf(oOrder[1]);
          a = ct.matrix[ri0][ci0]; b = ct.matrix[ri0][ci1];
          c = ct.matrix[ri1][ci0]; d = ct.matrix[ri1][ci1];
        }

        const res = StatsEngine.riskTable2x2(a, b, c, d);
        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>2×2 流行病學與臨床試驗風險指標 (N = ${res.N})</span></div>
            <div class="kpi-grid">
              <div class="kpi-tile"><div class="kpi-label">相對風險 (RR) ${termTip('rr')}</div><div class="kpi-value">${res.rr.val.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.rr.ciLow.toFixed(2)}–${res.rr.ciHigh.toFixed(2)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">勝算比 (OR) ${termTip('or')}</div><div class="kpi-value">${res.or.val.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.or.ciLow.toFixed(2)}–${res.or.ciHigh.toFixed(2)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">風險差 (RD / ARR) ${termTip('rd')}</div><div class="kpi-value">${(res.rd.val * 100).toFixed(2)}%</div><div class="kpi-sub">95% CI: ${(res.rd.ciLow * 100).toFixed(1)}% to ${(res.rd.ciHigh * 100).toFixed(1)}%</div></div>
              <div class="kpi-tile"><div class="kpi-label">${res.nnt.type} ${termTip('nnt')}</div><div class="kpi-value">${Number.isFinite(res.nnt.val) ? res.nnt.val.toFixed(1) : '∞'}</div><div class="kpi-sub">95% CI: ${res.nnt.ciText}</div></div>
            </div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>組別</th><th class="num-right">${esc(outLabels[0])}</th><th class="num-right">${esc(outLabels[1])}</th><th class="num-right">合計</th><th class="num-right">事件發生率 (Risk)</th></tr></thead>
                <tbody>
                  <tr><td><strong>${esc(expLabels[0])}</strong></td><td class="num-right">${a}</td><td class="num-right">${b}</td><td class="num-right">${a + b}</td><td class="num-right">${(res.r1 * 100).toFixed(2)}%</td></tr>
                  <tr><td><strong>${esc(expLabels[1])}</strong></td><td class="num-right">${c}</td><td class="num-right">${d}</td><td class="num-right">${c + d}</td><td class="num-right">${(res.r0 * 100).toFixed(2)}%</td></tr>
                </tbody>
              </table>
            </div>
            <div class="footnote-note">Pearson χ² = ${res.chi2.toFixed(3)} (p = ${StatsEngine.fmtPPlain(res.pChi2)}) &nbsp;|&nbsp; Fisher's Exact p = ${StatsEngine.fmtPPlain(res.pFisher)}</div>
          </div>`;
        area.innerHTML = tbl;

        mountActiveChart({
          moduleTitle: `2×2 風險指標分析 (RR=${res.rr.val.toFixed(2)}, OR=${res.or.val.toFixed(2)})`,
          subtitle: `${expLabels[0]} vs ${expLabels[1]} (N = ${res.N})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `暴露組（${expLabels[0]}）事件發生率 ${(res.r1 * 100).toFixed(1)}% 對比非暴露組（${expLabels[1]}）${(res.r0 * 100).toFixed(1)}%：RR = ${res.rr.val.toFixed(3)}（95% CI: ${res.rr.ciLow.toFixed(2)}–${res.rr.ciHigh.toFixed(2)}），OR = ${res.or.val.toFixed(3)}（95% CI: ${res.or.ciLow.toFixed(2)}–${res.or.ciHigh.toFixed(2)}），風險差 RD = ${(res.rd.val * 100).toFixed(2)}%，${res.nnt.type} = ${Number.isFinite(res.nnt.val) ? res.nnt.val.toFixed(1) : '∞'}，Fisher 精確檢定 p = ${StatsEngine.fmtPPlain(res.pFisher)}。`,
          interpretationEn: `Event incidence was ${(res.r1 * 100).toFixed(1)}% in ${expLabels[0]} versus ${(res.r0 * 100).toFixed(1)}% in ${expLabels[1]} (N = ${res.N}), corresponding to a relative risk (RR) of ${res.rr.val.toFixed(3)} (95% CI ${res.rr.ciLow.toFixed(2)}–${res.rr.ciHigh.toFixed(2)}), odds ratio (OR) of ${res.or.val.toFixed(3)} (95% CI ${res.or.ciLow.toFixed(2)}–${res.or.ciHigh.toFixed(2)}), risk difference of ${(res.rd.val * 100).toFixed(2)}%, and ${res.nnt.type} of ${Number.isFinite(res.nnt.val) ? res.nnt.val.toFixed(1) : '∞'} (Fisher's exact p = ${StatsEngine.fmtPPlain(res.pFisher)}).`,
          chartSpec: {
            type: 'forest_hr',
            nullVal: 1.0,
            items: [
              { label: 'Relative Risk (RR)', est: res.rr.val, ciLow: res.rr.ciLow, ciHigh: res.rr.ciHigh, p: res.pFisher },
              { label: 'Odds Ratio (OR)', est: res.or.val, ciLow: res.or.ciLow, ciHigh: res.or.ciHigh, p: res.pFisher }
            ],
            defaults: { title: '2×2 Epidemiological Effect Ratios (95% CI)', xLabel: 'Ratio Scale (Null = 1.0)' }
          }
        });
      }

      else if (sub === 'roc') {
        const sCol = document.getElementById('rocScoreCol').value;
        const oCol = document.getElementById('rocOutCol').value;
        const cVal = document.getElementById('rocCustomCut').value;
        const customCut = cVal === '' ? null : Number(cVal);
        const res = StatsEngine.diagnosticRocAnalysis(state.rows.map(r => r[sCol]), state.rows.map(r => r[oCol]), customCut);
        const m = res.activeMetrics;

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>診斷檢測評估與 ROC 曲線分析：${esc(sCol)} → ${esc(oCol)}</span></div>
            <div class="kpi-grid">
              <div class="kpi-tile"><div class="kpi-label">AUC (曲線下面積) ${termTip('auc')}</div><div class="kpi-value">${res.auc.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)} (p=${StatsEngine.fmtPPlain(res.pAuc)})</div></div>
              <div class="kpi-tile"><div class="kpi-label">最佳 Youden 切點 ${termTip('youden')}</div><div class="kpi-value">${m.cutoff.toFixed(2)}</div><div class="kpi-sub">Youden's J = ${m.youden.toFixed(3)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">敏感度 / 特異度</div><div class="kpi-value">${(m.sens * 100).toFixed(1)}% / ${(m.spec * 100).toFixed(1)}%</div><div class="kpi-sub">Sensitivity / Specificity</div></div>
              <div class="kpi-tile"><div class="kpi-label">陽性 / 陰性預測值 ${termTip('ppv_npv')}</div><div class="kpi-value">${(m.ppv * 100).toFixed(1)}% / ${(m.npv * 100).toFixed(1)}%</div><div class="kpi-sub">PPV / NPV (Acc ${(m.acc * 100).toFixed(1)}%)</div></div>
            </div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>切點 (${res.higherIsPositive ? '≥' : '≤'} ${m.cutoff.toFixed(2)})</th><th class="num-right">TP (真陽)</th><th class="num-right">FP (偽陽)</th><th class="num-right">FN (偽陰)</th><th class="num-right">TN (真陰)</th><th class="num-right">LR+ ${termTip('lr')}</th><th class="num-right">LR−</th></tr></thead>
                <tbody>
                  <tr><td><strong>診斷表現明細</strong></td><td class="num-right">${m.tp}</td><td class="num-right">${m.fp}</td><td class="num-right">${m.fn}</td><td class="num-right">${m.tn}</td><td class="num-right">${Number.isFinite(m.lrPlus) ? m.lrPlus.toFixed(2) : '∞'}</td><td class="num-right">${m.lrMinus.toFixed(3)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>`;
        area.innerHTML = tbl;

        mountActiveChart({
          moduleTitle: `ROC 診斷檢測評估：${sCol} 預測 ${oCol}`,
          subtitle: `N = ${res.nTotal} (陽性 ${res.nPos}, 陰性 ${res.nNeg})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `${sCol} 診斷 ${oCol} 之 AUC = ${res.auc.toFixed(3)} (95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.pAuc)})；於切點 ${m.cutoff.toFixed(2)} 時敏感度為 ${(m.sens * 100).toFixed(1)}%、特異度為 ${(m.spec * 100).toFixed(1)}%、PPV 為 ${(m.ppv * 100).toFixed(1)}%、NPV 為 ${(m.npv * 100).toFixed(1)}%。`,
          interpretationEn: `ROC curve analysis of ${sCol} for predicting ${oCol} (N = ${res.nTotal}; ${res.nPos} positive, ${res.nNeg} negative) yielded an AUC of ${res.auc.toFixed(3)} (95% CI ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.pAuc)}). At the optimal threshold of ${m.cutoff.toFixed(2)} (Youden's J = ${m.youden.toFixed(3)}), sensitivity was ${(m.sens * 100).toFixed(1)}%, specificity ${(m.spec * 100).toFixed(1)}%, PPV ${(m.ppv * 100).toFixed(1)}%, and NPV ${(m.npv * 100).toFixed(1)}%.`,
          chartSpec: {
            type: 'roc_curve',
            rocPoints: res.rocPoints,
            bestPt: { ...m, fpr: 1 - m.spec, tpr: m.sens },
            statsLines: [
              `AUC = ${res.auc.toFixed(3)} (95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)})`,
              `p = ${StatsEngine.fmtPPlain(res.pAuc)} | Youden J = ${m.youden.toFixed(3)}`
            ],
            defaults: { title: `ROC Curve: ${sCol} for ${oCol}`, xLabel: '1 − Specificity (False Positive Rate)', yLabel: 'Sensitivity (True Positive Rate)' }
          }
        });
      }

      else if (sub === 'power') {
        const design = document.getElementById('pwDesign').value;
        const effect = Number(document.getElementById('pwEffect').value || 0.5);
        const alpha = Number(document.getElementById('pwAlpha').value || 0.05);
        const power = Number(document.getElementById('pwPower').value || 0.80);
        const ratio = Number(document.getElementById('pwRatio').value || 1.0);
        const kGroups = Number(document.getElementById('pwK')?.value || 3);
        const p1 = Number(document.getElementById('pwP1')?.value || 0.3);
        const p2 = Number(document.getElementById('pwP2')?.value || 0.5);
        const eventRate = Number(document.getElementById('pwEventRate')?.value || 0.5);

        const res = StatsEngine.sampleSizePowerCalc({ design, effect, alpha, power, ratio, kGroups, p1, p2, eventRate });

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>樣本數與統計檢定力估算結果 (Sample Size &amp; Power)</span></div>
            <div class="kpi-grid">
              <div class="kpi-tile"><div class="kpi-label">第一組所需樣本數 (n₁)</div><div class="kpi-value">${res.nPerGroup}</div><div class="kpi-sub">名受試者</div></div>
              ${res.nGroup2 > 0 ? `<div class="kpi-tile"><div class="kpi-label">第二組所需樣本數 (n₂)</div><div class="kpi-value">${res.nGroup2}</div><div class="kpi-sub">分配比 ${ratio}:1</div></div>` : ''}
              <div class="kpi-tile"><div class="kpi-label">試驗總樣本數 (Total N)</div><div class="kpi-value">${res.totalN}</div><div class="kpi-sub">考慮 10% 退出建議收案 ${Math.ceil(res.totalN / 0.9)} 人</div></div>
              <div class="kpi-tile"><div class="kpi-label">實際達成檢定力 ${termTip('power')}</div><div class="kpi-value">${(res.achievedPower * 100).toFixed(1)}%</div><div class="kpi-sub">雙尾 α = ${alpha}</div></div>
            </div>
            ${res.extraInfo ? `<div class="advisor-box"><div class="advisor-title">Schoenfeld 存活事件數估算</div><p class="advisor-text">${esc(res.extraInfo)}</p></div>` : ''}
          </div>`;
        area.innerHTML = tbl;

        mountActiveChart({
          moduleTitle: `樣本數與檢定力曲線估算 (Total N = ${res.totalN})`,
          subtitle: `α = ${alpha}, Target Power = ${(power * 100).toFixed(0)}%`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `於雙尾顯著水準 α = ${alpha}、目標檢定力 ${(power * 100).toFixed(0)}% 下，每組需收案 n₁ = ${res.nPerGroup} 人（總樣本數 N = ${res.totalN} 人；若預留 10% 失訪率則建議收案 ${Math.ceil(res.totalN / 0.9)} 人）。`,
          interpretationEn: `At a two-sided significance level of α = ${alpha} and target power of ${(power * 100).toFixed(0)}%, the required sample size was n₁ = ${res.nPerGroup} per group (total N = ${res.totalN}, achieving ${(res.achievedPower * 100).toFixed(1)}% power; accounting for an anticipated 10% dropout rate, enrolling ${Math.ceil(res.totalN / 0.9)} participants is recommended).`,
          chartSpec: {
            type: 'power_curve',
            curvePts: res.curvePts,
            targetPower: power,
            reqN: res.nPerGroup,
            achievedPower: res.achievedPower,
            statsLines: [
              `Required n₁ = ${res.nPerGroup} / group (Total N = ${res.totalN})`,
              `Achieved Power = ${(res.achievedPower * 100).toFixed(1)}% at α = ${alpha}`
            ],
            defaults: { title: 'Statistical Power Curve vs. Per-Group Sample Size', xLabel: 'Sample Size per Group (n₁)', yLabel: 'Statistical Power (1 − β)' }
          }
        });
      }
    } catch (err) {
      area.innerHTML = `<div class="lp-card" style="color:var(--lp-burgundy);">計算錯誤：${esc(err.message)}</div>`;
    }
  }

  /* -------------------- CHART CUSTOMIZER STUDIO -------------------- */
  function getChartPresetConfig(presetKey) {
    const isNoc = state.theme === 'nocturne';
    const presets = {
      sci_single: {
        label: 'SCI 單欄 (85 mm)',
        bgColor: '#FFFFFF',
        plotBgColor: '#FFFFFF',
        textColor: '#000000',
        frameStyle: 'seaborn_despine',
        paletteKey: 'nature_npg',
        fontFamily: "Arial, 'Microsoft JhengHei', sans-serif",
        titleFontFamily: "Arial, 'Microsoft JhengHei', sans-serif",
        titleSize: 14,
        labelSize: 11,
        tickSize: 10,
        legendSize: 10,
        lineWidth: 1.8,
        pointSize: 3.4,
        showGrid: false,
        width: 560,
        height: 430
      },
      sci_double: {
        label: 'SCI 雙欄 (175 mm)',
        bgColor: '#FFFFFF',
        plotBgColor: '#FFFFFF',
        textColor: '#000000',
        frameStyle: 'seaborn_despine',
        paletteKey: 'nejm',
        fontFamily: "Arial, 'Microsoft JhengHei', sans-serif",
        titleFontFamily: "Arial, 'Microsoft JhengHei', sans-serif",
        titleSize: 17,
        labelSize: 13,
        tickSize: 11,
        legendSize: 11,
        lineWidth: 2.2,
        pointSize: 4.2,
        showGrid: false,
        width: 920,
        height: 490
      },
      ppt_slide: {
        label: 'PPT 簡報大字版',
        bgColor: '#FFFFFF',
        plotBgColor: '#FAF9F7',
        textColor: '#111111',
        frameStyle: 'seaborn_despine',
        paletteKey: 'spss_classic',
        fontFamily: "'Plus Jakarta Sans', 'Noto Sans TC', Arial, sans-serif",
        titleFontFamily: "'Plus Jakarta Sans', 'Noto Sans TC', Arial, sans-serif",
        titleSize: 23,
        labelSize: 16,
        tickSize: 13,
        legendSize: 13,
        lineWidth: 3.2,
        pointSize: 5.6,
        showGrid: true,
        width: 880,
        height: 500
      },
      loro_piana: {
        label: '系統預設版',
        bgColor: isNoc ? '#26201C' : '#F3ECE1',
        plotBgColor: isNoc ? '#1E1916' : '#EAE0D0',
        textColor: isNoc ? '#EFE6D8' : '#211B18',
        frameStyle: 'loro',
        paletteKey: 'loro_piana',
        fontFamily: "'Plus Jakarta Sans', 'Noto Sans TC', Arial, sans-serif",
        titleFontFamily: "'Cormorant Garamond', 'Noto Serif TC', Georgia, serif",
        titleSize: 18,
        labelSize: 13,
        tickSize: 11,
        legendSize: 11,
        lineWidth: 2.2,
        pointSize: 4.2,
        showGrid: true,
        width: 780,
        height: 490
      }
    };
    return presets[presetKey] || presets.loro_piana;
  }

  function syncStudioInputsFromCfg() {
    const c = state.chartCustomCfg;
    document.getElementById('stTitle').value = c.title || '';
    document.getElementById('stSubtitle').value = c.subtitle || '';
    document.getElementById('stXLabel').value = c.xLabel || '';
    document.getElementById('stYLabel').value = c.yLabel || '';
    document.getElementById('stFontFamily').value = c.fontFamily || "'Plus Jakarta Sans', 'Noto Sans TC', Arial, sans-serif";
    document.getElementById('stTitleSize').value = c.titleSize ?? 18;
    document.getElementById('stLabelSize').value = c.labelSize ?? 13;
    document.getElementById('stTickSize').value = c.tickSize ?? 11;
    document.getElementById('stLegendSize').value = c.legendSize ?? 11;
    document.getElementById('stPalette').value = c.paletteKey || 'loro_piana';
    document.getElementById('stFrameStyle').value = c.frameStyle || 'loro';
    document.getElementById('stTextColor').value = c.textColor || '#211B18';
    document.getElementById('stBgColor').value = c.bgColor || '#F3ECE1';
    document.getElementById('stPlotBgColor').value = c.plotBgColor || '#EAE0D0';
    document.getElementById('stLineWidth').value = c.lineWidth ?? 2.2;
    document.getElementById('stPointSize').value = c.pointSize ?? 4.2;
    document.getElementById('stShowGrid').checked = c.showGrid !== false;
    document.getElementById('stShowStats').checked = c.showStatsBox !== false;
    document.getElementById('stXMin').value = c.xMin ?? '';
    document.getElementById('stXMax').value = c.xMax ?? '';
    document.getElementById('stXStep').value = c.xStep ?? '';
    document.getElementById('stYMin').value = c.yMin ?? '';
    document.getElementById('stYMax').value = c.yMax ?? '';
    document.getElementById('stYStep').value = c.yStep ?? '';

    document.getElementById('lblTitleSz').textContent = c.titleSize ?? 18;
    document.getElementById('lblAxisSz').textContent = c.labelSize ?? 13;
    document.getElementById('lblTickSz').textContent = c.tickSize ?? 11;
    document.getElementById('lblLegSz').textContent = c.legendSize ?? 11;
    document.getElementById('lblLineW').textContent = Number(c.lineWidth ?? 2.2).toFixed(1);
    document.getElementById('lblPtSz').textContent = Number(c.pointSize ?? 4.2).toFixed(1);

    document.querySelectorAll('#chartPresetGrid .preset-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === state.activeChartPreset);
    });
    renderColorSwatchInputs();
  }

  function applyChartPreset(presetKey, silent = false) {
    state.activeChartPreset = presetKey;
    const preset = getChartPresetConfig(presetKey);
    const { label, ...styleProps } = preset;
    state.chartCustomCfg = {
      ...state.chartCustomCfg,
      ...styleProps,
      customColors: []
    };
    syncStudioInputsFromCfg();
    document.getElementById('pythonSeabornBadge').style.display = 'none';
    drawActiveChart();
    if (!silent) toast(`✦ 已套用「${label}」圖表規格（${styleProps.width}×${styleProps.height}）`);
  }

  function mountActiveChart(analysisObj, opts = {}) {
    state.activeAnalysis = analysisObj;
    if (!opts.fromGallery) {
      state.lastStatsAnalysis = analysisObj;
    }
    const presetKey = state.activeChartPreset || 'loro_piana';
    const { label, ...presetProps } = getChartPresetConfig(presetKey);
    const specDef = analysisObj.chartSpec?.defaults || {};
    // Preserve analysis-specific title/axis labels, while honoring active publication preset (SCI/PPT) if selected
    const baseCfg = presetKey === 'loro_piana'
      ? { ...ChartStudio.defaultConfig(), ...presetProps, ...specDef }
      : { ...ChartStudio.defaultConfig(), ...specDef, ...presetProps };
    state.chartCustomCfg = { ...baseCfg, customColors: [] };

    syncStudioInputsFromCfg();
    const mountEl = document.getElementById('chartStudioMount');
    if (mountEl) mountEl.style.display = 'block';
    document.getElementById('pythonSeabornBadge').style.display = 'none';
    drawActiveChart();

    if (!opts.fromGallery && state.activeTab === 'stats') {
      injectQuickCopyCard(analysisObj);
      injectInlineChartCtaCard(analysisObj);
    }
  }

  function openChartStudioFromStats() {
    state.chartGalleryType = 'from_stats';
    goToStep('charts');
  }

  function injectInlineChartCtaCard(analysisObj) {
    const areaId = getActiveResultAreaId();
    if (!areaId || !analysisObj?.chartSvg) return;
    const area = document.getElementById(areaId);
    if (!area) return;

    const old = area.querySelector('.inline-chart-cta-card');
    if (old) old.remove();

    const card = document.createElement('div');
    card.className = 'inline-chart-cta-card no-print';
    card.innerHTML = `
      <div class="inline-chart-mini" onclick="App.openChartStudioFromStats()" style="cursor:pointer;" title="點擊前往第 4 步放大編輯圖表">
        ${analysisObj.chartSvg}
      </div>
      <div class="inline-chart-info">
        <div style="font-size:0.7rem; letter-spacing:0.14em; text-transform:uppercase; color:var(--lp-kummel); font-weight:700;">STEP 03 → STEP 04 · 同步圖表預覽</div>
        <div style="font-family:var(--font-serif); font-size:1.12rem; font-weight:600; color:var(--lp-ink); margin:3px 0 5px;">${esc(analysisObj.moduleTitle)}</div>
        <div style="font-size:0.8rem; color:var(--lp-taupe); margin-bottom:10px;">
          已依上方統計結果自動繪製配對圖表；可前往「第 4 步：04 圖表繪製」一鍵套用 SCI 期刊／PPT 規格、調整字體配色，或自由切換其他 10 種圖表類型。
        </div>
        <div class="btn-group">
          <button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.openChartStudioFromStats()">📊 前往第 4 步放大與切換其他圖表 →</button>
          <button type="button" class="btn-lp btn-sm" onclick="App.downloadActiveChart('png')">📥 下載 300-DPI PNG</button>
          <button type="button" class="btn-lp btn-sm" onclick="App.saveActiveAnalysisToVault()">✦ 存入第 5 步結果匯出</button>
        </div>
      </div>
    `;
    area.appendChild(card);
  }

  /* -------------------- STEP 04: INTUITIVE VISUAL CHART GALLERY -------------------- */
  function getGalleryColPools() {
    const strictNum = state.columns.filter(c => c.type === 'numeric' && !isLikelyIdOrMetaCol(c)).map(c => c.name);
    const fallbackNum = state.columns.filter(c => c.isNumeric).map(c => c.name);
    const numCols = strictNum.length ? strictNum : fallbackNum;

    const catPrimary = state.columns.filter(c => c.type !== 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 12).map(c => c.name);
    const lowCardNum = state.columns.filter(c => c.type === 'numeric' && c.uniqueCount >= 2 && c.uniqueCount <= 8).map(c => c.name);
    const grpCols = [...new Set([...catPrimary, ...lowCardNum])];

    const binPrimary = state.columns.filter(c => c.uniqueCount === 2).map(c => c.name);
    const binCols = binPrimary.length ? binPrimary : grpCols;
    const allCols = state.columns.map(c => c.name);
    return { numCols, grpCols, binCols, allCols };
  }

  function selectChartGalleryType(cgType) {
    state.chartGalleryType = cgType;
    document.querySelectorAll('#chartGalleryGrid .chart-type-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cg === cgType);
    });
    renderQuickChartVarBar();
    runQuickGalleryChart();
  }

  function renderChartsTab() {
    const hintEl = document.getElementById('activeChartSourceHint');
    if (!state.rows.length) {
      document.querySelectorAll('#chartGalleryGrid .chart-type-card').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cg === state.chartGalleryType);
      });
      if (hintEl) hintEl.textContent = '尚未載入有效資料集';
      const bar = document.getElementById('quickChartVarBar');
      if (bar) {
        bar.innerHTML = state.rawRows.length > 0
          ? `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:0.84rem; color:var(--lp-burgundy);">
              <span>目前清理後有效筆數為 0 筆，請先返回第 2 步調整缺失值清理範圍。</span>
              <button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.goToStep('clean')">← 返回第 2 步：02 缺失值清理</button>
             </div>`
          : `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:0.84rem; color:var(--lp-taupe);">
              <span>請先上傳 Excel (.xlsx / .xls) 或 CSV 資料檔案，即可點選上方任一圖表類型並挑選 X / Y 欄位即時繪圖。</span>
              <button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.goToStep('data')">← 前往第 1 步：01 資料上傳</button>
             </div>`;
      }
      if (!state.activeAnalysis?.chartSpec) {
        renderEmptyChartStage();
      }
      return;
    }

    // If entering Step 04 directly from Step 01/02 without running Step 03 yet, auto-pick an immediate visual chart
    if (state.chartGalleryType === 'from_stats' && !state.lastStatsAnalysis?.chartSpec) {
      const { numCols, grpCols } = getGalleryColPools();
      if (grpCols.length && numCols.length) state.chartGalleryType = 'boxplot';
      else if (numCols.length >= 2) state.chartGalleryType = 'scatter_reg';
      else if (grpCols.length >= 2) state.chartGalleryType = 'contingency_bar';
      else state.chartGalleryType = 'boxplot';
    }

    document.querySelectorAll('#chartGalleryGrid .chart-type-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cg === state.chartGalleryType);
    });
    renderQuickChartVarBar();
    runQuickGalleryChart();
  }

  function renderQuickChartVarBar() {
    const bar = document.getElementById('quickChartVarBar');
    const hintEl = document.getElementById('activeChartSourceHint');
    if (!bar) return;

    if (!state.rows.length) return;

    const cg = state.chartGalleryType;
    const { numCols, grpCols, binCols, allCols } = getGalleryColPools();

    if (cg === 'from_stats') {
      if (state.lastStatsAnalysis?.chartSpec) {
        if (hintEl) hintEl.textContent = `目前顯示：第 3 步最新分析圖（有效 N = ${state.rows.length}）`;
        bar.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div style="font-size:0.84rem; color:var(--lp-ink-secondary);">
              <strong>目前同步圖表：</strong>${esc(state.lastStatsAnalysis.moduleTitle)} <span style="color:var(--lp-taupe);">（${esc(state.lastStatsAnalysis.subtitle || '')}）</span>
            </div>
            <div class="btn-group">
              <button type="button" class="btn-lp btn-sm" onclick="App.goToStep('stats')">← 返回第 3 步修改檢定條件</button>
              <button type="button" class="btn-lp btn-sm btn-lp-primary" onclick="App.selectChartGalleryType('boxplot')">✦ 改為自由選欄位畫盒鬚圖</button>
            </div>
          </div>`;
      } else {
        bar.innerHTML = `<div style="font-size:0.83rem; color:var(--lp-taupe);">尚未於第 3 步執行統計檢定，請直接點選上方任一圖表卡片開始繪圖，或 <a href="javascript:void(0)" onclick="App.goToStep('stats')" style="color:var(--lp-kummel); font-weight:600;">前往第 3 步執行分析</a>。</div>`;
      }
      return;
    }

    const chartLabels = {
      boxplot: '盒鬚圖＋個體散點',
      mean_bar: '平均數 ± 95% CI 長條圖',
      scatter_reg: '散佈圖＋線性迴歸線',
      paired_slope: '前後測／重複測量軌跡圖',
      contingency_bar: '類別比例分組長條圖',
      km_survival: 'Kaplan-Meier 存活曲線',
      roc_curve: 'ROC 診斷曲線 (AUC)',
      corr_heatmap: '相關係數矩陣熱圖',
      forest_or: '勝算比 OR 森林圖'
    };
    if (hintEl) hintEl.textContent = `目前繪製：${chartLabels[cg] || cg}（有效總筆數 N = ${state.rows.length}）`;

    if (cg === 'boxplot' || cg === 'mean_bar') {
      const grpOpts = grpCols.map((c, idx) => `<option value="${esc(c)}" ${idx === 0 ? 'selected' : ''}>${esc(c)}</option>`).join('') +
        (cg === 'boxplot' ? `<option value="__SINGLE__" ${!grpCols.length ? 'selected' : ''}>不分組（全體單一樣本分佈）</option>` : '');
      bar.innerHTML = `
        <div class="quick-var-grid">
          <div class="form-group" style="margin:0;">
            <label class="form-label">X 軸分組變數 (Grouping X)</label>
            <select id="qgGrp" class="form-control" onchange="App.runQuickGalleryChart()">${grpOpts || '<option value="">（無分組欄位）</option>'}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">Y 軸連續數值變數 (Numeric Y)</label>
            <select id="qgNum" class="form-control" onchange="App.runQuickGalleryChart()">${buildOptions(numCols, ['RNA', 'copy number', 'OS_MONTHS', 'Age'])}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">圖上統計檢定標註</label>
            <select id="qgTestMode" class="form-control" onchange="App.runQuickGalleryChart()">
              <option value="auto">自動依常態性標註 p 值</option>
              <option value="parametric">有母數 (t 檢定 / ANOVA)</option>
              <option value="nonparametric">無母數 (Mann-Whitney / Kruskal)</option>
            </select>
          </div>
        </div>`;
    } else if (cg === 'scatter_reg') {
      const xDefault = numCols[0] || '';
      const yDefault = numCols[1] || numCols[0] || '';
      bar.innerHTML = `
        <div class="quick-var-grid">
          <div class="form-group" style="margin:0;">
            <label class="form-label">X 軸連續變數 (Predictor X)</label>
            <select id="qgX" class="form-control" onchange="App.runQuickGalleryChart()">${numCols.map(c => `<option value="${esc(c)}" ${c === xDefault ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">Y 軸連續變數 (Outcome Y)</label>
            <select id="qgY" class="form-control" onchange="App.runQuickGalleryChart()">${numCols.map(c => `<option value="${esc(c)}" ${c === yDefault ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">相關係數標註方法</label>
            <select id="qgCorrMode" class="form-control" onchange="App.runQuickGalleryChart()">
              <option value="auto">依常態性自動選擇 (Pearson / Spearman)</option>
              <option value="parametric">Pearson 積差相關 r</option>
              <option value="nonparametric">Spearman 等級相關 ρ</option>
            </select>
          </div>
        </div>`;
    } else if (cg === 'paired_slope') {
      const timeRegex = /(pre|post|base|baseline|week|wk|month|mo|day|t0|t1|t2|t3|前|後|基線)/i;
      const timeMatches = numCols.filter(c => timeRegex.test(c));
      const prePick = new Set((timeMatches.length >= 2 ? timeMatches : numCols).slice(0, 3));
      bar.innerHTML = `
        <div style="font-size:0.78rem; font-weight:600; color:var(--lp-ink-secondary); margin-bottom:6px;">勾選 2 個以上重複測量／前後測連續數值欄位（依勾選順序連線）：</div>
        <div class="missing-col-checklist">
          ${numCols.map(c => `<label class="missing-col-chk-item">
            <input type="checkbox" class="qg-pair-chk" value="${esc(c)}" ${prePick.has(c) ? 'checked' : ''} onchange="App.runQuickGalleryChart()" />
            <span class="missing-col-chk-name">${esc(c)}</span>
          </label>`).join('')}
        </div>`;
    } else if (cg === 'contingency_bar') {
      const c1Def = grpCols[0] || '';
      const c2Def = grpCols[1] || grpCols[0] || '';
      bar.innerHTML = `
        <div class="quick-var-grid">
          <div class="form-group" style="margin:0;">
            <label class="form-label">X 軸分組類別 (Row Category)</label>
            <select id="qgCat1" class="form-control" onchange="App.runQuickGalleryChart()">${grpCols.map(c => `<option value="${esc(c)}" ${c === c1Def ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">圖例分組類別 (Outcome / Legend Category)</label>
            <select id="qgCat2" class="form-control" onchange="App.runQuickGalleryChart()">${grpCols.map(c => `<option value="${esc(c)}" ${c === c2Def ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </div>
        </div>`;
    } else if (cg === 'km_survival') {
      bar.innerHTML = `
        <div class="quick-var-grid">
          <div class="form-group" style="margin:0;">
            <label class="form-label">追蹤時間欄位 (Time ≥ 0)</label>
            <select id="qgKmTime" class="form-control" onchange="App.runQuickGalleryChart()">${buildOptions(numCols, ['Overall Survival (Months)', 'OS_MONTHS', 'OS_Months', 'Progress Free Survival (Months)', 'Survival', 'Time', 'Months'])}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">事件狀態欄位 (1=事件/DECEASED, 0=設限)</label>
            <select id="qgKmEvent" class="form-control" onchange="App.runQuickGalleryChart()">${buildOptions(allCols, ['Overall Survival Status', 'OS status', 'OS_STATUS', 'OS_Event', 'Progression Free Status', 'Status', 'Event'])}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">分組比較欄位 (選填)</label>
            <select id="qgKmGrp" class="form-control" onchange="App.runQuickGalleryChart()">
              ${buildOptions(grpCols, [...state.derivedGroups.map(d => d.newCol), 'Sex', 'Neoplasm Histologic Grade', 'Stage', 'Grade', 'Group', 'Subtype'])}
              <option value="__ALL__" ${!grpCols.length ? 'selected' : ''}>不分組（全體單一存活曲線）</option>
            </select>
          </div>
        </div>`;
    } else if (cg === 'roc_curve') {
      bar.innerHTML = `
        <div class="quick-var-grid">
          <div class="form-group" style="margin:0;">
            <label class="form-label">連續預測指標 / 生物標記 (Predictor)</label>
            <select id="qgRocScore" class="form-control" onchange="App.runQuickGalleryChart()">${buildOptions(numCols, ['RNA', 'copy number', 'Biomarker', 'Score', 'CRP'])}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">二元診斷結果欄位 (Binary Outcome)</label>
            <select id="qgRocOut" class="form-control" onchange="App.runQuickGalleryChart()">${buildOptions(binCols.length ? binCols : allCols, ['Overall Survival Status', 'OS status', 'OS_STATUS', 'OS_Event', 'Event', 'Status', 'Disease'])}</select>
          </div>
        </div>`;
    } else if (cg === 'corr_heatmap') {
      const preHeat = new Set(numCols.slice(0, Math.min(6, numCols.length)));
      bar.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
          <span style="font-size:0.78rem; font-weight:600; color:var(--lp-ink-secondary);">勾選要納入相關矩陣熱圖之連續變數（建議 2–8 欄）：</span>
          <select id="qgHeatMethod" class="form-control" style="max-width:210px; padding:4px 8px; font-size:0.78rem;" onchange="App.runQuickGalleryChart()">
            <option value="pearson">Pearson 積差相關 (r)</option>
            <option value="spearman">Spearman 等級相關 (ρ)</option>
          </select>
        </div>
        <div class="missing-col-checklist">
          ${numCols.map(c => `<label class="missing-col-chk-item">
            <input type="checkbox" class="qg-heat-chk" value="${esc(c)}" ${preHeat.has(c) ? 'checked' : ''} onchange="App.runQuickGalleryChart()" />
            <span class="missing-col-chk-name">${esc(c)}</span>
          </label>`).join('')}
        </div>`;
    } else if (cg === 'forest_or') {
      const outOpts = binCols.length ? binCols : grpCols;
      const defOut = outOpts.find(c => /status|event|progress|disease|stage/i.test(c)) || outOpts[0] || '';
      const outMeta = state.columns.find(c => c.name === defOut);
      const lvls = outMeta ? [...outMeta.levels].sort() : ['0', '1'];
      const prefPos = lvls.find(l => /^(1|1:|yes|true|positive|deceased|dead|with tumor|high)/i.test(String(l))) || lvls[lvls.length - 1] || '';
      const cands = state.columns.filter(c =>
        c.name !== defOut &&
        c.uniqueCount >= 2 &&
        (c.type === 'numeric' || c.uniqueCount <= 10) &&
        !isLikelyIdOrMetaCol(c)
      );
      const preFor = new Set([...cands].sort((a, b) => a.missing - b.missing).slice(0, Math.min(4, cands.length)).map(c => c.name));
      bar.innerHTML = `
        <div class="quick-var-grid" style="margin-bottom:8px;">
          <div class="form-group" style="margin:0;">
            <label class="form-label">二元結果欄位 (Binary Outcome Y)</label>
            <select id="qgForOut" class="form-control" onchange="App.onQuickForestOutcomeChange()">${outOpts.map(c => `<option value="${esc(c)}" ${c === defOut ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </div>
          <div class="form-group" style="margin:0;">
            <label class="form-label">陽性事件水準 (Event = 1)</label>
            <select id="qgForPos" class="form-control" onchange="App.runQuickGalleryChart()">${lvls.map(lv => `<option value="${esc(lv)}" ${lv === prefPos ? 'selected' : ''}>${esc(lv)}</option>`).join('')}</select>
          </div>
        </div>
        <div style="font-size:0.78rem; font-weight:600; color:var(--lp-ink-secondary); margin-bottom:6px;">勾選納入多變項勝算比 (Adjusted OR) 森林圖之預測因子：</div>
        <div class="missing-col-checklist" id="qgForPredBox">
          ${cands.map(c => `<label class="missing-col-chk-item">
            <input type="checkbox" class="qg-for-chk" value="${esc(c.name)}" ${preFor.has(c.name) ? 'checked' : ''} onchange="App.runQuickGalleryChart()" />
            <span class="missing-col-chk-name">${esc(c.name)}</span>
          </label>`).join('')}
        </div>`;
    }
  }

  function onQuickForestOutcomeChange() {
    const defOut = document.getElementById('qgForOut')?.value || '';
    const posSel = document.getElementById('qgForPos');
    const predBox = document.getElementById('qgForPredBox');
    const outMeta = state.columns.find(c => c.name === defOut);
    const lvls = outMeta ? [...outMeta.levels].sort() : ['0', '1'];
    const prefPos = lvls.find(l => /^(1|1:|yes|true|positive|deceased|dead|with tumor|high)/i.test(String(l))) || lvls[lvls.length - 1] || '';
    if (posSel) {
      posSel.innerHTML = lvls.map(lv => `<option value="${esc(lv)}" ${lv === prefPos ? 'selected' : ''}>${esc(lv)}</option>`).join('');
    }
    if (predBox) {
      const cands = state.columns.filter(c =>
        c.name !== defOut &&
        c.uniqueCount >= 2 &&
        (c.type === 'numeric' || c.uniqueCount <= 10) &&
        !isLikelyIdOrMetaCol(c)
      );
      const preFor = new Set([...cands].sort((a, b) => a.missing - b.missing).slice(0, Math.min(4, cands.length)).map(c => c.name));
      predBox.innerHTML = cands.map(c => `<label class="missing-col-chk-item">
        <input type="checkbox" class="qg-for-chk" value="${esc(c.name)}" ${preFor.has(c.name) ? 'checked' : ''} onchange="App.runQuickGalleryChart()" />
        <span class="missing-col-chk-name">${esc(c.name)}</span>
      </label>`).join('');
    }
    runQuickGalleryChart();
  }

  function runQuickGalleryChart() {
    if (!state.rows.length) return;
    const cg = state.chartGalleryType;

    try {
      if (cg === 'from_stats') {
        if (state.lastStatsAnalysis?.chartSpec) {
          mountActiveChart(state.lastStatsAnalysis, { fromGallery: true });
        } else {
          renderEmptyChartStage('尚未於第 3 步執行統計分析，請點選上方任一圖表類型開始繪製。');
        }
        return;
      }

      if (cg === 'boxplot' || cg === 'mean_bar') {
        const gCol = document.getElementById('qgGrp')?.value;
        const yCol = document.getElementById('qgNum')?.value;
        const tMode = document.getElementById('qgTestMode')?.value || 'auto';
        if (!yCol) throw new Error('目前資料集無連續數值欄位可供繪製此圖表。');

        if (!gCol || gCol === '__SINGLE__') {
          const vals = StatsEngine.cleanNums(state.rows.map(r => r[yCol]));
          if (vals.length < 3) throw new Error(`「${yCol}」有效數值不足 3 筆。`);
          const d = StatsEngine.describeNumeric(vals);
          const tbl = `<table class="lp-table"><thead><tr><th>變數</th><th class="num-right">有效 N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead><tbody><tr><td><strong>${esc(yCol)}</strong></td><td class="num-right">${d.n}</td><td class="num-right">${d.mean.toFixed(2)} ± ${d.sd.toFixed(2)}</td><td class="num-right">${d.median.toFixed(2)} (${d.q1.toFixed(2)}–${d.q3.toFixed(2)})</td></tr></tbody></table>`;
          mountActiveChart({
            moduleTitle: `單一樣本分佈盒鬚圖：${yCol}`,
            subtitle: `${state.datasetName} (n = ${d.n})`,
            rationaleHtml: '',
            tablesHtml: tbl,
            interpretation: `${yCol}（有效樣本 n = ${d.n}）平均值為 ${d.mean.toFixed(2)} ± ${d.sd.toFixed(2)}，中位數為 ${d.median.toFixed(2)}（IQR: ${d.q1.toFixed(2)}–${d.q3.toFixed(2)}）。`,
            chartSpec: {
              type: 'boxplot',
              groups: [{ label: yCol, values: vals, n: d.n, mean: d.mean, sd: d.sd, ciLow: d.ciLow, ciHigh: d.ciHigh }],
              statsLines: [`n = ${d.n} | Mean ± SD = ${d.mean.toFixed(2)} ± ${d.sd.toFixed(2)}`, `Median (IQR) = ${d.median.toFixed(2)} (${d.q1.toFixed(2)}–${d.q3.toFixed(2)})`],
              defaults: { title: `Distribution of ${yCol}`, xLabel: 'Cohort', yLabel: yCol }
            }
          }, { fromGallery: true });
          return;
        }

        const rawLevels = [...new Set(state.rows.map(r => r[gCol]).filter(v => v !== '' && v !== null && v !== undefined).map(String))].sort().slice(0, 12);
        const validGroups = rawLevels
          .map(lv => ({ label: lv, values: StatsEngine.cleanNums(state.rows.filter(r => String(r[gCol]) === lv).map(r => r[yCol])) }))
          .filter(g => g.values.length >= 2);

        if (validGroups.length < 2) {
          throw new Error(`分組欄位「${gCol}」至少需有 2 個組別各含 2 筆以上有效「${yCol}」數值。`);
        }

        if (validGroups.length === 2) {
          const res = StatsEngine.twoIndependentTests(validGroups[0].values, validGroups[1].values, validGroups[0].label, validGroups[1].label);
          const fam = tMode === 'auto' ? res.recommended : tMode;
          const activeT = res.equalVar ? res.student : res.welch;
          const statLine = fam === 'parametric'
            ? `${res.equalVar ? 'Student' : 'Welch'} t = ${activeT.t.toFixed(3)}, p = ${StatsEngine.fmtPPlain(activeT.p)} (d = ${activeT.cohenD.toFixed(2)})`
            : `Mann-Whitney U = ${res.mannWhitney.U.toFixed(1)}, p = ${StatsEngine.fmtPPlain(res.mannWhitney.p)}`;
          const tbl = `<table class="lp-table"><thead><tr><th>組別 (${esc(gCol)})</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead><tbody>${res.groups.map(g => `<tr><td><strong>${esc(g.label)}</strong></td><td class="num-right">${g.n}</td><td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td><td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td></tr>`).join('')}</tbody></table>`;
          mountActiveChart({
            moduleTitle: `${cg === 'boxplot' ? '盒鬚圖' : '平均數長條圖'}：${yCol} by ${gCol}`,
            subtitle: `${res.groups[0].label} (n=${res.groups[0].n}) vs ${res.groups[1].label} (n=${res.groups[1].n})`,
            rationaleHtml: '',
            tablesHtml: tbl,
            interpretation: `比較 ${gCol} 兩組之 ${yCol}：${statLine}。`,
            chartSpec: {
              type: cg,
              groups: res.groups,
              statsLines: [statLine],
              defaults: { title: `${yCol} by ${gCol}`, xLabel: gCol, yLabel: yCol }
            }
          }, { fromGallery: true });
        } else {
          const res = StatsEngine.multiIndependentTests(validGroups);
          const fam = tMode === 'auto' ? res.recommended : tMode;
          const statLine = fam === 'parametric'
            ? `${res.equalVar ? 'ANOVA' : 'Welch ANOVA'} F = ${(res.equalVar ? res.anova.F : res.welch.F).toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.equalVar ? res.anova.p : res.welch.p)}`
            : `Kruskal-Wallis H = ${res.kruskal.H.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.kruskal.p)}`;
          const tbl = `<table class="lp-table"><thead><tr><th>組別 (${esc(gCol)})</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead><tbody>${res.groups.map(g => `<tr><td><strong>${esc(g.label)}</strong></td><td class="num-right">${g.n}</td><td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td><td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td></tr>`).join('')}</tbody></table>`;
          mountActiveChart({
            moduleTitle: `${cg === 'boxplot' ? '多組盒鬚圖' : '多組平均數長條圖'}：${yCol} across ${gCol}`,
            subtitle: `共 ${res.groups.length} 組 (總 N = ${res.anova.N})`,
            rationaleHtml: '',
            tablesHtml: tbl,
            interpretation: `跨 ${res.groups.length} 組 ${gCol} 比較 ${yCol}：${statLine}。`,
            chartSpec: {
              type: cg,
              groups: res.groups,
              statsLines: [statLine],
              defaults: { title: `${yCol} Across ${gCol} Groups`, xLabel: gCol, yLabel: yCol }
            }
          }, { fromGallery: true });
        }
        return;
      }

      if (cg === 'scatter_reg') {
        const xCol = document.getElementById('qgX')?.value;
        const yCol = document.getElementById('qgY')?.value;
        const cMode = document.getElementById('qgCorrMode')?.value || 'auto';
        if (!xCol || !yCol) throw new Error('資料集需包含連續數值欄位以繪製散佈迴歸圖。');
        const res = StatsEngine.correlationPairTest(state.rows.map(r => r[xCol]), state.rows.map(r => r[yCol]), xCol, yCol);
        const fam = cMode === 'auto' ? res.recommended : cMode;
        const statLine = fam === 'parametric'
          ? `Pearson r = ${res.pearson.r.toFixed(3)} (95% CI: ${res.pearson.ciLow.toFixed(2)}–${res.pearson.ciHigh.toFixed(2)}), p = ${StatsEngine.fmtPPlain(res.pearson.p)}`
          : `Spearman ρ = ${res.spearman.rho.toFixed(3)} (95% CI: ${res.spearman.ciLow.toFixed(2)}–${res.spearman.ciHigh.toFixed(2)}), p = ${StatsEngine.fmtPPlain(res.spearman.p)}`;
        const tbl = `<table class="lp-table"><thead><tr><th>配對變數</th><th class="num-right">N</th><th class="num-right">Pearson r (p)</th><th class="num-right">Spearman ρ (p)</th><th>迴歸方程式</th></tr></thead><tbody><tr><td><strong>${esc(xCol)} × ${esc(yCol)}</strong></td><td class="num-right">${res.n}</td><td class="num-right">${res.pearson.r.toFixed(3)} (${StatsEngine.fmtPPlain(res.pearson.p)})</td><td class="num-right">${res.spearman.rho.toFixed(3)} (${StatsEngine.fmtPPlain(res.spearman.p)})</td><td>Y = ${res.pearson.intercept.toFixed(2)} + ${res.pearson.slope.toFixed(3)}·X (R²=${res.pearson.r2.toFixed(3)})</td></tr></tbody></table>`;
        mountActiveChart({
          moduleTitle: `散佈圖與線性迴歸：${yCol} vs ${xCol}`,
          subtitle: `${state.datasetName} (N = ${res.n})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `${xCol} 與 ${yCol} 相關與線性迴歸分析（N = ${res.n}）：${statLine}。`,
          chartSpec: {
            type: 'scatter_reg',
            pairs: res.pairs,
            reg: res.pearson,
            statsLines: [statLine, `OLS: Y = ${res.pearson.intercept.toFixed(2)} + ${res.pearson.slope.toFixed(3)}X (R²=${res.pearson.r2.toFixed(3)})`],
            defaults: { title: `Scatter & Regression: ${yCol} vs. ${xCol}`, xLabel: xCol, yLabel: yCol }
          }
        }, { fromGallery: true });
        return;
      }

      if (cg === 'paired_slope') {
        const cols = [...document.querySelectorAll('.qg-pair-chk:checked')].map(el => el.value);
        if (cols.length < 2) {
          renderEmptyChartStage('請於上方至少勾選 2 個前後測或重複測量連續數值欄位。');
          return;
        }
        if (cols.length === 2) {
          const [c1, c2] = cols;
          const pairs = state.rows
            .map(r => [parseNumericValue(r[c1]), parseNumericValue(r[c2])])
            .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
          const res = StatsEngine.pairedTwoTests(pairs, c1, c2);
          const statLine = res.recommended === 'parametric'
            ? `Paired t = ${res.parametric.t.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.parametric.p)} (Δ = ${res.parametric.meanDiff.toFixed(2)})`
            : `Wilcoxon W = ${res.nonparametric.W.toFixed(1)}, p = ${StatsEngine.fmtPPlain(res.nonparametric.p)}`;
          const tbl = `<table class="lp-table"><thead><tr><th>時間點</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead><tbody><tr><td>${esc(c1)}</td><td class="num-right">${res.n}</td><td class="num-right">${res.g1.mean.toFixed(2)} ± ${res.g1.sd.toFixed(2)}</td><td class="num-right">${res.g1.median.toFixed(2)} (${res.g1.q1.toFixed(2)}–${res.g1.q3.toFixed(2)})</td></tr><tr><td>${esc(c2)}</td><td class="num-right">${res.n}</td><td class="num-right">${res.g2.mean.toFixed(2)} ± ${res.g2.sd.toFixed(2)}</td><td class="num-right">${res.g2.median.toFixed(2)} (${res.g2.q1.toFixed(2)}–${res.g2.q3.toFixed(2)})</td></tr></tbody></table>`;
          mountActiveChart({
            moduleTitle: `前後測配對軌跡圖：${c1} → ${c2}`,
            subtitle: `${state.datasetName} (N = ${res.n} pairs)`,
            rationaleHtml: '',
            tablesHtml: tbl,
            interpretation: `配對軌跡比較 ${c1} 與 ${c2}（N = ${res.n} 對）：${statLine}。`,
            chartSpec: {
              type: 'paired_slope',
              groups: [res.g1, res.g2],
              rows: res.pairs,
              statsLines: [statLine],
              defaults: { title: `Paired Trajectory: ${c1} to ${c2}`, xLabel: 'Timepoint', yLabel: 'Value' }
            }
          }, { fromGallery: true });
        } else {
          const matrix = state.rows
            .map(r => cols.map(c => parseNumericValue(r[c])))
            .filter(arr => arr.every(Number.isFinite));
          const res = StatsEngine.repeatedMeasuresTests(matrix, cols);
          const statLine = res.recommended === 'parametric'
            ? `RM-ANOVA F(${res.rmAnova.df1}, ${res.rmAnova.df2}) = ${res.rmAnova.F.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.rmAnova.p)}`
            : `Friedman χ² = ${res.friedman.Q.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.friedman.p)}`;
          const tbl = `<table class="lp-table"><thead><tr><th>時間點</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th></tr></thead><tbody>${res.groups.map(g => `<tr><td>${esc(g.label)}</td><td class="num-right">${g.n}</td><td class="num-right">${g.mean.toFixed(2)} ± ${g.sd.toFixed(2)}</td><td class="num-right">${g.median.toFixed(2)} (${g.q1.toFixed(2)}–${g.q3.toFixed(2)})</td></tr>`).join('')}</tbody></table>`;
          mountActiveChart({
            moduleTitle: `重複測量縱貫軌跡圖：${cols.join(' → ')}`,
            subtitle: `${state.datasetName} (N = ${res.n})`,
            rationaleHtml: '',
            tablesHtml: tbl,
            interpretation: `跨 ${cols.length} 個時間點重複測量分析（N = ${res.n}）：${statLine}。`,
            chartSpec: {
              type: 'paired_slope',
              groups: res.groups,
              rows: res.rows,
              statsLines: [statLine],
              defaults: { title: `Longitudinal Trajectory (${cols.length} Timepoints)`, xLabel: 'Timepoint', yLabel: 'Value' }
            }
          }, { fromGallery: true });
        }
        return;
      }

      if (cg === 'contingency_bar') {
        const c1 = document.getElementById('qgCat1')?.value;
        const c2 = document.getElementById('qgCat2')?.value;
        if (!c1 || !c2) throw new Error('請選擇兩個類別或分組欄位（若有數字編碼可於第 2 步切換為類別型別）。');
        const res = StatsEngine.contingencyTests(state.rows.map(r => r[c1]), state.rows.map(r => r[c2]), false);
        const statLine = (res.recommended === 'nonparametric' && res.fisherP !== null)
          ? `Fisher's Exact p = ${StatsEngine.fmtPPlain(res.fisherP)}`
          : `Pearson χ²(${res.chiSquare.df}) = ${res.chiSquare.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.chiSquare.p)}`;
        const crossRows = res.rows.map((rName, i) => `<tr><td><strong>${esc(rName)}</strong></td>${res.cols.map((_, j) => `<td class="num-right">${res.matrix[i][j]} (${((100 * res.matrix[i][j]) / Math.max(1, res.rowSums[i])).toFixed(1)}%)</td>`).join('')}<td class="num-right"><strong>${res.rowSums[i]}</strong></td></tr>`).join('');
        const tbl = `<table class="lp-table"><thead><tr><th>${esc(c1)} \\ ${esc(c2)}</th>${res.cols.map(cn => `<th class="num-right">${esc(cn)}</th>`).join('')}<th class="num-right">合計</th></tr></thead><tbody>${crossRows}</tbody></table>`;
        mountActiveChart({
          moduleTitle: `類別比例分組長條圖：${c1} × ${c2}`,
          subtitle: `${state.datasetName} (N = ${res.N})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `${c1} × ${c2} 類別比例分析（N = ${res.N}）：${statLine}，Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}。`,
          chartSpec: {
            type: 'contingency_bar',
            rows: res.rows, cols: res.cols, matrix: res.matrix, rowSums: res.rowSums,
            statsLines: [statLine, `Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}`],
            defaults: { title: `Proportion of ${c2} by ${c1}`, xLabel: c1, yLabel: 'Row Percentage (%)', legendTitle: c2 }
          }
        }, { fromGallery: true });
        return;
      }

      if (cg === 'km_survival') {
        const tCol = document.getElementById('qgKmTime')?.value;
        const eCol = document.getElementById('qgKmEvent')?.value;
        const gCol = document.getElementById('qgKmGrp')?.value || '__ALL__';
        if (!tCol || !eCol) throw new Error('請選擇存活時間與事件狀態欄位。');
        const groupsRaw = gCol === '__ALL__' ? null : state.rows.map(r => r[gCol]);
        const res = StatsEngine.kaplanMeierAnalysis(state.rows.map(r => r[tCol]), state.rows.map(r => r[eCol]), groupsRaw);
        const statsLines = res.logRank
          ? [`Log-Rank: χ² = ${res.logRank.chi2.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.logRank.p)}`]
          : [`Total N = ${res.nTotal}`];
        const tbl = `<table class="lp-table"><thead><tr><th>組別</th><th class="num-right">N</th><th class="num-right">事件數</th><th class="num-right">中位存活時間</th></tr></thead><tbody>${res.curves.map(c => `<tr><td><strong>${esc(c.group)}</strong></td><td class="num-right">${c.n}</td><td class="num-right">${c.events}</td><td class="num-right">${c.median !== null ? c.median.toFixed(2) : 'NR'}</td></tr>`).join('')}</tbody></table>`;
        mountActiveChart({
          moduleTitle: `Kaplan-Meier 存活曲線：${tCol} by ${gCol === '__ALL__' ? '全世代' : gCol}`,
          subtitle: `${state.datasetName} (N = ${res.nTotal})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `Kaplan-Meier 存活分析（N = ${res.nTotal}）：${statsLines[0]}。`,
          chartSpec: {
            type: 'km_survival',
            curves: res.curves,
            maxTime: res.maxTime,
            statsLines,
            defaults: {
              title: `Kaplan-Meier Survival Curve${gCol !== '__ALL__' ? ` by ${gCol}` : ''}`,
              xLabel: `Survival Time (${tCol})`,
              yLabel: 'Cumulative Survival Probability',
              legendTitle: gCol !== '__ALL__' ? gCol : 'Cohort'
            }
          }
        }, { fromGallery: true });
        return;
      }

      if (cg === 'roc_curve') {
        const sCol = document.getElementById('qgRocScore')?.value;
        const oCol = document.getElementById('qgRocOut')?.value;
        if (!sCol || !oCol) throw new Error('請選擇連續檢驗指標與二元診斷結果欄位。');
        const res = StatsEngine.diagnosticRocAnalysis(state.rows.map(r => r[sCol]), state.rows.map(r => r[oCol]), null);
        const m = res.activeMetrics;
        const tbl = `<table class="lp-table"><thead><tr><th>檢驗指標</th><th class="num-right">N (陽/陰)</th><th class="num-right">AUC (95% CI)</th><th class="num-right">最佳切點</th><th class="num-right">敏感度 / 特異度</th></tr></thead><tbody><tr><td><strong>${esc(sCol)} → ${esc(oCol)}</strong></td><td class="num-right">${res.nTotal} (${res.nPos}/${res.nNeg})</td><td class="num-right">${res.auc.toFixed(3)} (${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)})</td><td class="num-right">${m.cutoff.toFixed(2)}</td><td class="num-right">${(m.sens * 100).toFixed(1)}% / ${(m.spec * 100).toFixed(1)}%</td></tr></tbody></table>`;
        mountActiveChart({
          moduleTitle: `ROC 診斷曲線：${sCol} 預測 ${oCol}`,
          subtitle: `AUC = ${res.auc.toFixed(3)} (N = ${res.nTotal})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `${sCol} 預測 ${oCol} 之 ROC AUC = ${res.auc.toFixed(3)}（95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)}, p = ${StatsEngine.fmtPPlain(res.pAuc)}），最佳 Youden 切點為 ${m.cutoff.toFixed(2)}。`,
          chartSpec: {
            type: 'roc_curve',
            rocPoints: res.rocPoints,
            bestPt: { ...m, fpr: 1 - m.spec, tpr: m.sens },
            statsLines: [
              `AUC = ${res.auc.toFixed(3)} (95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)})`,
              `p = ${StatsEngine.fmtPPlain(res.pAuc)} | Youden J = ${m.youden.toFixed(3)}`
            ],
            defaults: { title: `ROC Curve: ${sCol} for ${oCol}`, xLabel: '1 − Specificity (FPR)', yLabel: 'Sensitivity (TPR)' }
          }
        }, { fromGallery: true });
        return;
      }

      if (cg === 'corr_heatmap') {
        const method = document.getElementById('qgHeatMethod')?.value || 'pearson';
        const cols = [...document.querySelectorAll('.qg-heat-chk:checked')].map(el => el.value).slice(0, 10);
        if (cols.length < 2) {
          renderEmptyChartStage('請於上方至少勾選 2 個連續數值欄位以繪製相關係數矩陣熱圖。');
          return;
        }
        const k = cols.length;
        const rMat = Array.from({ length: k }, () => new Array(k).fill(1));
        const pMat = Array.from({ length: k }, () => new Array(k).fill(0));
        for (let i = 0; i < k; i++) {
          for (let j = i + 1; j < k; j++) {
            try {
              const pairRes = StatsEngine.correlationPairTest(state.rows.map(r => r[cols[i]]), state.rows.map(r => r[cols[j]]), cols[i], cols[j]);
              const rv = method === 'spearman' ? pairRes.spearman.rho : pairRes.pearson.r;
              const pv = method === 'spearman' ? pairRes.spearman.p : pairRes.pearson.p;
              rMat[i][j] = rMat[j][i] = rv;
              pMat[i][j] = pMat[j][i] = pv;
            } catch (_) {
              rMat[i][j] = rMat[j][i] = 0;
              pMat[i][j] = pMat[j][i] = 1;
            }
          }
        }
        const tblRows = cols.map((ri, i) => `<tr><td><strong>${esc(ri)}</strong></td>${cols.map((_, j) => `<td class="num-right">${rMat[i][j].toFixed(2)}${i !== j && pMat[i][j] < 0.05 ? '*' : ''}</td>`).join('')}</tr>`).join('');
        const tbl = `<table class="lp-table"><thead><tr><th>變數</th>${cols.map(c => `<th class="num-right">${esc(c)}</th>`).join('')}</tr></thead><tbody>${tblRows}</tbody></table>`;
        mountActiveChart({
          moduleTitle: `${method === 'spearman' ? 'Spearman' : 'Pearson'} 相關係數矩陣熱圖 (${k} 變數)`,
          subtitle: `${state.datasetName} (有效 N = ${state.rows.length})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `完成 ${cols.join('、')} 共 ${k} 個連續變數之 ${method === 'spearman' ? 'Spearman ρ' : 'Pearson r'} 相關係數矩陣熱圖（* p < 0.05, ** p < 0.01, *** p < 0.001）。`,
          chartSpec: {
            type: 'corr_heatmap',
            labels: cols,
            rMat,
            pMat,
            defaults: {
              title: `${method === 'spearman' ? 'Spearman ρ' : 'Pearson r'} Correlation Matrix Heatmap`,
              subtitle: '* p < 0.05, ** p < 0.01, *** p < 0.001'
            }
          }
        }, { fromGallery: true });
        return;
      }

      if (cg === 'forest_or') {
        const yCol = document.getElementById('qgForOut')?.value;
        const posVal = document.getElementById('qgForPos')?.value;
        const selCols = [...document.querySelectorAll('.qg-for-chk:checked')].map(el => el.value);
        if (!yCol || !posVal) throw new Error('請選擇二元結果欄位與陽性事件值。');
        if (!selCols.length) {
          renderEmptyChartStage('請於上方至少勾選 1 個預測因子以繪製勝算比 (OR) 森林圖。');
          return;
        }
        const colDefs = selCols.map(cn => {
          const meta = state.columns.find(c => c.name === cn);
          return { col: cn, type: meta?.type === 'numeric' ? 'numeric' : 'categorical' };
        });
        const res = StatsEngine.logisticUniMultiPipeline(state.rows, yCol, posVal, colDefs, selCols);
        const forestItems = res.tableRows
          .filter(r => r.multi || r.uni)
          .map(r => {
            const src = r.multi || r.uni;
            return { label: r.label, est: src.or, ciLow: src.ciLow, ciHigh: src.ciHigh, p: src.p };
          });
        if (!forestItems.length) throw new Error('所選欄位完整樣本不足以估計勝算比，請減少或更換預測因子。');
        const tbl = `<table class="lp-table"><thead><tr><th>預測因子</th><th class="num-right">Adjusted OR (95% CI)</th><th class="num-right">p-value</th></tr></thead><tbody>${forestItems.map(it => `<tr><td><strong>${esc(it.label)}</strong></td><td class="num-right">${it.est.toFixed(3)} (${it.ciLow.toFixed(3)}–${it.ciHigh.toFixed(3)})</td><td class="num-right">${fmtP(it.p)}</td></tr>`).join('')}</tbody></table>`;
        mountActiveChart({
          moduleTitle: `多變項羅吉斯勝算比森林圖 (${yCol} = ${posVal})`,
          subtitle: `完整個案 N = ${res.multiN} (事件數 = ${res.multiEvents})`,
          rationaleHtml: '',
          tablesHtml: tbl,
          interpretation: `多變項羅吉斯迴歸森林圖（結局：${yCol} = ${posVal}，N = ${res.multiN}）。`,
          chartSpec: {
            type: 'forest_hr',
            nullVal: 1.0,
            items: forestItems,
            defaults: {
              title: `Adjusted Odds Ratios Forest Plot (${yCol} = ${posVal})`,
              subtitle: `Complete Cases N = ${res.multiN}, Events = ${res.multiEvents}`,
              xLabel: 'Odds Ratio (95% CI)',
              yLabel: ''
            }
          }
        }, { fromGallery: true });
      }
    } catch (err) {
      renderEmptyChartStage(`無法繪製此圖表：${err.message}`);
    }
  }

  /* -------------------- ONE-CLICK COPY: WORD THREE-LINE TABLES & ZH/EN RESULTS -------------------- */
  function getActiveResultAreaId() {
    if (state.activeTab === 'stats') {
      if (state.statsCategory === 'medA') return 'medAResultArea';
      if (state.statsCategory === 'medB') return 'medBResultArea';
      return 'mapResultArea';
    }
    if (state.activeTab === 'map') return 'mapResultArea';
    if (state.activeTab === 'medA') return 'medAResultArea';
    if (state.activeTab === 'medB') return 'medBResultArea';
    return null;
  }

  function injectQuickCopyCard(analysisObj) {
    const areaId = getActiveResultAreaId();
    if (!areaId) return;
    const area = document.getElementById(areaId);
    if (!area) return;

    const old = area.querySelector('.quick-copy-card');
    if (old) old.remove();

    const zhTxt = analysisObj.interpretation || '';
    const enTxt = analysisObj.interpretationEn || zhTxt;
    const previewTxt = state.copyLang === 'en' ? enTxt : zhTxt;

    const card = document.createElement('div');
    card.className = 'quick-copy-card no-print';
    card.innerHTML = `
      <div class="quick-copy-header">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="quick-copy-title">✦ 論文 Results 速寫與一鍵複製</span>
          <div class="ingest-mode-tabs">
            <button type="button" class="ingest-tab-btn ${state.copyLang === 'zh' ? 'active' : ''}" onclick="App.switchCopyLang('zh')">中文結果</button>
            <button type="button" class="ingest-tab-btn ${state.copyLang === 'en' ? 'active' : ''}" onclick="App.switchCopyLang('en')">English APA</button>
          </div>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-lp btn-sm" onclick="App.copyActiveTables()">📋 複製表格 (貼 Word 不跑版)</button>
          <button type="button" class="btn-lp btn-sm" onclick="App.copyResultText('zh')">📝 複製中文結果</button>
          <button type="button" class="btn-lp btn-sm btn-lp-dark" onclick="App.copyResultText('en')">📝 Copy English Results</button>
        </div>
      </div>
      <div id="quickCopyPreviewText" class="quick-copy-preview">${esc(previewTxt)}</div>
    `;
    area.appendChild(card);
  }

  function switchCopyLang(lang) {
    state.copyLang = lang;
    if (state.activeAnalysis) injectQuickCopyCard(state.activeAnalysis);
  }

  function buildWordCleanTableBundle(containerEl) {
    const tables = [...containerEl.querySelectorAll('table')];
    if (!tables.length) return null;

    const htmlBlocks = [];
    const plainBlocks = [];

    tables.forEach(tbl => {
      const clone = tbl.cloneNode(true);
      // Convert any interactive select/button controls inside cells into clean plain text (e.g. Tab 01 profiler)
      clone.querySelectorAll('select').forEach(sel => {
        const txt = sel.options[sel.selectedIndex]?.text || sel.value || '';
        const span = document.createElement('span');
        span.textContent = txt;
        sel.replaceWith(span);
      });
      clone.querySelectorAll('button, .type-manual-tag, .term-help').forEach(el => el.remove());

      const rows = [...clone.querySelectorAll('tr')];
      const plainLines = [];
      let htmlRows = '';

      rows.forEach((tr, rIdx) => {
        const isHead = tr.closest('thead') !== null || rIdx === 0;
        const isLast = !isHead && rIdx === rows.length - 1;
        const cells = [...tr.children];
        const plainCells = [];
        const cellHtml = cells.map(cell => {
          const text = (cell.textContent || '').replace(/\s+/g, ' ').trim();
          plainCells.push(text);
          const align = cell.classList.contains('num-right') ? 'right' : 'left';
          if (isHead) {
            return `<th style="border-top:1.5pt solid #000000; border-bottom:0.75pt solid #000000; padding:6px 10px; text-align:${align}; font-weight:700; background-color:#F7F5F2; color:#000000;">${esc(text)}</th>`;
          }
          const bottomBorder = isLast ? '1.5pt solid #000000' : '0.5pt solid #E0DDD8';
          return `<td style="border-bottom:${bottomBorder}; padding:5px 10px; text-align:${align}; color:#111111;">${esc(text)}</td>`;
        }).join('');
        plainLines.push(plainCells.join('\t'));
        htmlRows += `<tr>${cellHtml}</tr>`;
      });

      htmlBlocks.push(`<table style="border-collapse:collapse; width:100%; font-family:'Times New Roman','Microsoft JhengHei',serif; font-size:10.5pt; margin-bottom:12pt;">${htmlRows}</table>`);
      plainBlocks.push(plainLines.join('\n'));
    });

    return {
      html: `<html><head><meta charset="utf-8"></head><body>${htmlBlocks.join('<p></p>')}</body></html>`,
      plain: plainBlocks.join('\n\n')
    };
  }

  async function writeRichClipboard(html, plain) {
    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        });
        await navigator.clipboard.write([item]);
        return true;
      }
    } catch (_) {
      // Fallback below
    }
    // DOM selection fallback (works on file:// and older browsers)
    const holder = document.createElement('div');
    holder.style.position = 'fixed';
    holder.style.left = '-9999px';
    holder.innerHTML = html;
    document.body.appendChild(holder);
    const range = document.createRange();
    range.selectNodeContents(holder);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    sel.removeAllRanges();
    holder.remove();
    return ok;
  }

  async function writePlainClipboard(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }

  async function copyTableFromContainer(containerId, label = '統計表格') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const bundle = buildWordCleanTableBundle(el);
    if (!bundle) {
      toast('目前區塊尚無可複製之統計表格');
      return;
    }
    const ok = await writeRichClipboard(bundle.html, bundle.plain);
    toast(ok ? `✓ 已複製「${label}」學術三線表，可直接貼上至 Word / Google Docs` : '複製失敗，請確認瀏覽器剪貼簿權限');
  }

  async function copyActiveTables() {
    const areaId = getActiveResultAreaId();
    if (!areaId) return;
    await copyTableFromContainer(areaId, state.activeAnalysis?.moduleTitle || '分析統計表');
  }

  async function copyResultText(lang) {
    if (!state.activeAnalysis) return;
    const txt = lang === 'en'
      ? (state.activeAnalysis.interpretationEn || state.activeAnalysis.interpretation || '')
      : (state.activeAnalysis.interpretation || '');
    if (!txt) {
      toast('尚無可複製的結果文字');
      return;
    }
    const ok = await writePlainClipboard(txt);
    toast(ok ? (lang === 'en' ? '✓ Copied English APA Results paragraph!' : '✓ 已複製中文論文 Results 段落！') : '複製失敗，請手動選取下方文字複製');
  }

  function renderColorSwatchInputs() {
    const palKey = document.getElementById('stPalette').value;
    const cols = ChartStudio.PALETTES[palKey]?.colors || ChartStudio.PALETTES.loro_piana.colors;
    const wrap = document.getElementById('customColorSwatches');
    wrap.innerHTML = cols.slice(0, 6).map((c, idx) => {
      const val = state.chartCustomCfg.customColors?.[idx] || c;
      return `<input type="color" class="color-swatch-input" value="${val}" title="自訂第 ${idx + 1} 組顏色" oninput="App.onCustomSwatch(${idx}, this.value)" />`;
    }).join('');
  }

  function onPaletteChange(palKey) {
    const pal = ChartStudio.PALETTES[palKey] || ChartStudio.PALETTES.loro_piana;
    const themeCols = (palKey === 'loro_piana' && state.theme === 'nocturne' && pal.nocturne) ? pal.nocturne : pal;
    state.chartCustomCfg.paletteKey = palKey;
    state.chartCustomCfg.customColors = [];
    if (themeCols.textColor) {
      state.chartCustomCfg.textColor = themeCols.textColor;
      document.getElementById('stTextColor').value = themeCols.textColor;
    }
    if (themeCols.bgColor) {
      state.chartCustomCfg.bgColor = themeCols.bgColor;
      document.getElementById('stBgColor').value = themeCols.bgColor;
    }
    if (themeCols.plotBgColor) {
      state.chartCustomCfg.plotBgColor = themeCols.plotBgColor;
      document.getElementById('stPlotBgColor').value = themeCols.plotBgColor;
    }
    renderColorSwatchInputs();
    updateChartStyle();
    toast(`✦ 已套用「${pal.name}」完整配色（含各組色票、文字色、畫布底與圖區底）`);
  }

  function onCustomSwatch(idx, hex) {
    if (!state.chartCustomCfg.customColors) state.chartCustomCfg.customColors = [];
    state.chartCustomCfg.customColors[idx] = hex;
    updateChartStyle();
  }

  function updateChartStyle() {
    if (!state.activeAnalysis?.chartSpec) return;
    const c = state.chartCustomCfg;
    c.title = document.getElementById('stTitle').value;
    c.subtitle = document.getElementById('stSubtitle').value;
    c.xLabel = document.getElementById('stXLabel').value;
    c.yLabel = document.getElementById('stYLabel').value;
    c.fontFamily = document.getElementById('stFontFamily').value;
    c.titleFontFamily = c.fontFamily;
    c.titleSize = Number(document.getElementById('stTitleSize').value);
    c.labelSize = Number(document.getElementById('stLabelSize').value);
    c.tickSize = Number(document.getElementById('stTickSize').value);
    c.legendSize = Number(document.getElementById('stLegendSize').value);
    c.paletteKey = document.getElementById('stPalette').value;
    c.textColor = document.getElementById('stTextColor').value;
    c.bgColor = document.getElementById('stBgColor').value;
    c.plotBgColor = document.getElementById('stPlotBgColor').value;
    c.frameStyle = document.getElementById('stFrameStyle').value;
    c.xMin = document.getElementById('stXMin').value;
    c.xMax = document.getElementById('stXMax').value;
    c.xStep = document.getElementById('stXStep').value;
    c.yMin = document.getElementById('stYMin').value;
    c.yMax = document.getElementById('stYMax').value;
    c.yStep = document.getElementById('stYStep').value;
    c.lineWidth = Number(document.getElementById('stLineWidth').value);
    c.pointSize = Number(document.getElementById('stPointSize').value);
    c.showGrid = document.getElementById('stShowGrid').checked;
    c.showStatsBox = document.getElementById('stShowStats').checked;

    document.getElementById('lblTitleSz').textContent = c.titleSize;
    document.getElementById('lblAxisSz').textContent = c.labelSize;
    document.getElementById('lblTickSz').textContent = c.tickSize;
    document.getElementById('lblLegSz').textContent = c.legendSize;
    document.getElementById('lblLineW').textContent = c.lineWidth.toFixed(1);
    document.getElementById('lblPtSz').textContent = c.pointSize.toFixed(1);

    document.getElementById('pythonSeabornBadge').style.display = 'none';
    drawActiveChart();
  }

  function resetChartStyle() {
    state.activeChartPreset = 'loro_piana';
    if (!state.activeAnalysis) {
      const { label, ...presetProps } = getChartPresetConfig('loro_piana');
      state.chartCustomCfg = { ...ChartStudio.defaultConfig(), ...presetProps, customColors: [] };
      syncStudioInputsFromCfg();
      toast('已重設圖表外觀選項為系統預設值');
      return;
    }
    const isGalleryCustom = state.activeTab === 'charts' && state.chartGalleryType !== 'from_stats';
    mountActiveChart(state.activeAnalysis, { fromGallery: isGalleryCustom });
    toast('已重設圖表樣式為系統預設值');
  }

  function drawActiveChart() {
    if (!state.activeAnalysis?.chartSpec) return;
    const svg = ChartStudio.renderSVG(state.activeAnalysis.chartSpec, state.chartCustomCfg);
    state.activeAnalysis.chartSvg = svg;
    state.activeAnalysis.pythonPngUrl = null;
    document.getElementById('chartCanvasBox').innerHTML = svg;
  }

  async function renderWithPythonSeaborn() {
    if (!state.backendOnline || !state.activeAnalysis?.chartSpec) return;
    try {
      toast('正在呼叫本地 Python Seaborn 引擎渲染 300-DPI 圖表…');
      const resp = await fetch('/api/render_seaborn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spec: state.activeAnalysis.chartSpec,
          config: {
            ...state.chartCustomCfg,
            resolvedColors: ChartStudio.getColors(state.chartCustomCfg, 8)
          }
        })
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.error || 'Seaborn 渲染失敗');
      state.activeAnalysis.chartSvg = j.svg;
      state.activeAnalysis.pythonPngUrl = j.png_data_url;
      document.getElementById('chartCanvasBox').innerHTML = `<img src="${j.png_data_url}" alt="Python Seaborn Plot" />`;
      document.getElementById('pythonSeabornBadge').style.display = 'block';
      toast('已完成 Python Seaborn 原生引擎渲染！');
    } catch (err) {
      toast('Seaborn 渲染提示：' + err.message);
    }
  }

  function downloadActiveChart(fmt) {
    if (!state.activeAnalysis?.chartSvg) {
      toast('請先上傳資料並產生圖表後再下載圖檔');
      return;
    }
    const slug = (state.activeAnalysis.moduleTitle || 'figure').replace(/[^\w\u4e00-\u9fa5]+/g, '_').slice(0, 40);
    if (fmt === 'svg') {
      ChartStudio.downloadSVG(state.activeAnalysis.chartSvg, `${slug}.svg`);
      toast('已下載向量 SVG 圖檔');
    } else {
      if (state.activeAnalysis.pythonPngUrl) {
        const a = document.createElement('a');
        a.href = state.activeAnalysis.pythonPngUrl;
        a.download = `${slug}_300dpi.png`;
        a.click();
      } else {
        ChartStudio.downloadPNG(state.activeAnalysis.chartSvg, `${slug}_300dpi.png`);
      }
      toast('已下載 300-DPI 可投稿 PNG 圖檔');
    }
  }

  /* -------------------- TAB 05: REPORT VAULT & WORD/PDF/HTML EXPORT -------------------- */
  function loadVaultFromStorage() {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (raw) state.vault = JSON.parse(raw);
    } catch (_) { state.vault = []; }
    updateVaultBadge();
  }

  function saveVaultToStorage(syncBackend = true) {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(state.vault));
    } catch (_) {}
    updateVaultBadge();
    if (syncBackend && state.backendOnline) {
      fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports: state.vault })
      }).catch(() => {});
    }
  }

  function updateVaultBadge() {
    document.getElementById('vaultCountBadge').textContent = state.vault.length;
  }

  function saveActiveAnalysisToVault() {
    if (!state.activeAnalysis) {
      toast('請先執行統計分析或繪製圖表後再存入匯出匣');
      return;
    }
    pushToVault(state.activeAnalysis);
  }

  let _vaultSeq = 0;
  function pushToVault(item) {
    _vaultSeq += 1;
    const entry = {
      id: `REP-${Date.now()}-${_vaultSeq}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
      datasetName: state.datasetName || '手動計算模組',
      moduleTitle: item.moduleTitle,
      subtitle: item.subtitle || '',
      rationaleHtml: item.rationaleHtml || '',
      tablesHtml: item.tablesHtml || '',
      interpretation: item.interpretation || '',
      interpretationEn: item.interpretationEn || '',
      chartSvg: item.chartSvg || '',
      pythonPngUrl: item.pythonPngUrl || null
    };
    state.vault.unshift(entry);
    saveVaultToStorage();
    toast('✦ 已存入「第 5 步：結果匯出匣」！可隨時前往下載 Word (.docx) / PDF / ZIP');
  }

  function updateVaultBatchBar() {
    const bar = document.getElementById('vaultBatchBar');
    if (!bar) return;
    if (!state.vault.length) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    // Keep only IDs that still exist in vault
    const validIds = new Set(state.vault.map(v => v.id));
    state.selectedVaultIds.forEach(id => { if (!validIds.has(id)) state.selectedVaultIds.delete(id); });

    const selCountEl = document.getElementById('vaultSelectedCount');
    const totCountEl = document.getElementById('vaultTotalCount');
    if (selCountEl) selCountEl.textContent = state.selectedVaultIds.size;
    if (totCountEl) totCountEl.textContent = state.vault.length;
  }

  function toggleVaultSelection(id, isChecked) {
    if (isChecked) state.selectedVaultIds.add(id);
    else state.selectedVaultIds.delete(id);
    const card = document.querySelector(`.vault-item[data-vault-id="${id}"]`);
    if (card) card.classList.toggle('selected', isChecked);
    updateVaultBatchBar();
  }

  function selectAllVault() {
    state.vault.forEach(v => state.selectedVaultIds.add(v.id));
    renderVault();
    toast(`已全選全部 ${state.vault.length} 筆典藏報告`);
  }

  function deselectAllVault() {
    state.selectedVaultIds.clear();
    renderVault();
    toast('已取消全選');
  }

  function renderVault() {
    renderUploadStep();
    const emptyEl = document.getElementById('vaultEmptyState');
    const listEl = document.getElementById('vaultCardsContainer');
    if (!state.vault.length) {
      state.selectedVaultIds.clear();
      emptyEl.style.display = 'block';
      listEl.innerHTML = '';
      document.getElementById('vaultReaderCard').style.display = 'none';
      updateVaultBatchBar();
      return;
    }
    emptyEl.style.display = 'none';
    updateVaultBatchBar();
    listEl.innerHTML = state.vault.map((v, idx) => {
      const isChecked = state.selectedVaultIds.has(v.id);
      return `
      <div class="vault-item ${isChecked ? 'selected' : ''}" data-vault-id="${esc(v.id)}">
        <div>
          <div class="vault-item-top">
            <label class="vault-select-check">
              <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="App.toggleVaultSelection('${esc(v.id)}', this.checked)" />
              <span>選取匯出</span>
            </label>
            <div class="vault-meta">#${state.vault.length - idx} · ${esc(v.timestamp)}</div>
          </div>
          <div class="vault-meta" style="margin-bottom:4px;">資料集：${esc(v.datasetName)}</div>
          <h3 class="vault-item-title">${esc(v.moduleTitle)}</h3>
          <div style="font-size:0.8rem; color:var(--lp-taupe); margin-bottom:6px;">${esc(v.subtitle)}</div>
          ${v.chartSvg ? `<div class="vault-thumb">${v.pythonPngUrl ? `<img src="${v.pythonPngUrl}" />` : v.chartSvg}</div>` : ''}
          <label class="form-label" style="margin-top:8px;">研究結論與臨床備註（可直接編輯自動儲存）</label>
          <textarea class="form-control" rows="2" oninput="App.updateVaultNote('${v.id}', this.value)">${esc(v.interpretation)}</textarea>
        </div>
        <div class="btn-group" style="margin-top:12px;">
          <button class="btn-lp btn-sm btn-lp-primary" onclick="App.openVaultReader('${v.id}')">展開完整報告</button>
          <button class="btn-lp btn-sm" onclick="App.exportItemById('${v.id}', 'docx')">單筆 Word</button>
          <button class="btn-lp btn-sm" onclick="App.exportItemById('${v.id}', 'pdf')">單筆 PDF</button>
          <button class="btn-lp btn-sm" onclick="App.deleteVaultItem('${v.id}')">移除</button>
        </div>
      </div>`;
    }).join('');
  }

  function updateVaultNote(id, val) {
    const it = state.vault.find(v => v.id === id);
    if (it) {
      it.interpretation = val;
      saveVaultToStorage();
    }
  }

  function openVaultReader(id) {
    const it = state.vault.find(v => v.id === id);
    if (!it) return;
    state.activeVaultReaderId = id;
    document.getElementById('readerTitle').textContent = `${it.moduleTitle} (${it.timestamp})`;
    document.getElementById('readerBody').innerHTML = `
      <p style="color:var(--lp-taupe); font-size:0.86rem;">資料來源：<strong>${esc(it.datasetName)}</strong> · ${esc(it.subtitle)}</p>
      ${it.chartSvg ? `<div class="chart-stage" style="margin-bottom:16px;">${it.pythonPngUrl ? `<img src="${it.pythonPngUrl}" />` : it.chartSvg}</div>` : ''}
      <div>${it.tablesHtml}</div>
      <div class="advisor-box" style="margin-top:14px;">
        <div class="advisor-title">統計學結論與研究者備註</div>
        <p class="advisor-text">${esc(it.interpretation)}</p>
      </div>
    `;
    const card = document.getElementById('vaultReaderCard');
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth' });
  }

  function deleteVaultItem(id) {
    state.vault = state.vault.filter(v => v.id !== id);
    state.selectedVaultIds.delete(id);
    saveVaultToStorage();
    renderVault();
    toast('已自典藏室移除該筆報告');
  }

  function clearVault() {
    if (!state.vault.length) return;
    if (!confirm('確定要清空匯出匣中的所有報告嗎？')) return;
    state.vault = [];
    state.selectedVaultIds.clear();
    saveVaultToStorage();
    renderVault();
    toast('已清空第 5 步結果匯出匣');
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function buildExportDocumentHTML(items, forWord = false) {
    return ExportEngine.buildPrintableHTML(items, { forWordLegacy: forWord });
  }

  async function exportItems(items, mode, filenameBase) {
    if (!items.length) {
      toast('目前無可匯出的報告項目，請先將統計分析或圖表存入第 5 步匯出匣');
      return;
    }
    try {
      if (mode === 'docx' || mode === 'word') {
        toast(`正在整合產生 Word (.docx) 報告（共 ${items.length} 篇）…`);
        const blob = await ExportEngine.buildDocxBlob(items);
        triggerBlobDownload(blob, `${filenameBase}.docx`);
        toast(`✓ 已匯出 Word 報告（${items.length} 篇整合為 ${filenameBase}.docx）`);
      } else if (mode === 'zip') {
        toast(`正在打包 ${items.length} 篇獨立報告為 ZIP 壓縮包…`);
        const blob = await ExportEngine.buildZipBundleBlob(items);
        triggerBlobDownload(blob, `${filenameBase}.zip`);
        toast(`✓ 已打包下載 ZIP（內含 ${items.length} 篇獨立 Word .docx、HTML 與圖檔）`);
      } else if (mode === 'html') {
        const html = await buildExportDocumentHTML(items, false);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        triggerBlobDownload(blob, `${filenameBase}.html`);
        toast(`✓ 已下載可攜式 HTML 完整報告（共 ${items.length} 篇）`);
      } else if (mode === 'pdf') {
        const html = await buildExportDocumentHTML(items, false);
        const win = window.open('', '_blank');
        if (win) {
          win.document.open();
          win.document.write(html);
          win.document.close();
          toast(`✓ 已開啟 ${items.length} 篇整合 PDF 預覽，請於列印視窗選擇「另存為 PDF」`);
          setTimeout(() => { win.focus(); win.print(); }, 600);
        } else {
          toast('瀏覽器封鎖了彈出視窗，請允許彈出視窗後再試一次 PDF 匯出');
        }
      }
    } catch (err) {
      toast('匯出發生錯誤：' + err.message);
    }
  }

  function exportSelectedVault() {
    const selected = state.vault.filter(v => state.selectedVaultIds.has(v.id));
    if (!selected.length) {
      toast('請先選擇欲匯出的報告');
      return;
    }
    const fmt = document.getElementById('vaultBatchFormat')?.value || 'docx';
    const stamp = new Date().toISOString().slice(0, 10);
    const filenameBase = `Atelier_Biostatistica_自訂匯出_${selected.length}篇_${stamp}`;
    exportItems(selected, fmt, filenameBase);
  }

  function exportMasterDossier(mode) {
    exportItems(state.vault, mode, 'Atelier_Biostatistica_Research_Dossier');
  }

  function exportSingleVaultItem(mode) {
    const it = state.vault.find(v => v.id === state.activeVaultReaderId);
    if (it) {
      const slug = ExportEngine.sanitizeFilename(it.moduleTitle, it.id);
      exportItems([it], mode, `Biostat_${slug}`);
    }
  }

  function exportItemById(id, mode) {
    const it = state.vault.find(v => v.id === id);
    if (it) {
      const slug = ExportEngine.sanitizeFilename(it.moduleTitle, it.id);
      exportItems([it], mode, `Biostat_${slug}`);
    }
  }

  window.addEventListener('DOMContentLoaded', init);

  return {
    toggleTheme,
    switchTab,
    goToStep,
    selectStatsCategory,
    handleFileSelect,
    activateUploadedFile,
    removeUploadedFile,
    clearAllUploadedFiles,
    switchExcelSheet,
    setPreviewMode,
    switchIngestMode,
    clearPasteInput,
    ingestPastedData,
    setColumnTypeOverride,
    openValueLabelEditor,
    closeValueLabelEditor,
    applyValueLabels,
    clearValueLabels,
    resetColumnOverrides,
    onFilterColChange,
    addRowFilter,
    removeRowFilter,
    onCutoffColChange,
    onCutoffModeChange,
    createCutoffGroup,
    removeDerivedGroup,
    toggleOutlierExclusion,
    resetDataPrep,
    applyMissingStrategy,
    setMissingScopeMode,
    toggleMissingTargetCol,
    selectAllMissingTargetCols,
    exportCurrentExcel,
    exportCurrentCSV,
    saveProfileToVault,
    toggleTestWizard,
    wizardPick,
    wizardReset,
    wizardApply,
    selectScenario,
    onBranchOverride,
    runMapAnalysis,
    selectMedASub,
    selectAllCoxCand,
    clearCoxMulti,
    onCoxMultiToggle,
    onCoxCriteriaInput,
    autoFilterCoxMulti,
    onRegYChange,
    onRegMultiToggle,
    onRegCriteriaInput,
    selectAllLogCand,
    clearLogMulti,
    onLogOutcomeChange,
    onLogPosValChange,
    onLogMultiToggle,
    onLogCriteriaInput,
    autoFilterLogMulti,
    runMedAAnalysis,
    selectMedBSub,
    toggleRiskMode,
    onPowerDesignChange,
    runMedBAnalysis,
    openChartStudioFromStats,
    selectChartGalleryType,
    onQuickForestOutcomeChange,
    runQuickGalleryChart,
    switchCopyLang,
    copyTableFromContainer,
    copyActiveTables,
    copyResultText,
    applyChartPreset,
    onPaletteChange,
    onCustomSwatch,
    updateChartStyle,
    resetChartStyle,
    renderWithPythonSeaborn,
    downloadActiveChart,
    saveActiveAnalysisToVault,
    toggleVaultSelection,
    selectAllVault,
    deselectAllVault,
    exportSelectedVault,
    updateVaultNote,
    openVaultReader,
    deleteVaultItem,
    clearVault,
    exportMasterDossier,
    exportSingleVaultItem,
    exportItemById
  };
})();
