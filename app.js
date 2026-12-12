/* ==========================================================================
   ATELIER BIOSTATISTICA — Main Application Controller (app.js)
   ========================================================================== */

const App = (() => {
  const VAULT_KEY = 'atelier_biostat_vault_v1';

  const state = {
    activeTab: 'data',
    datasetName: '',
    rawWorkbook: null,
    rawRows: [],
    rows: [],
    columns: [], // [{ name, type: 'numeric'|'binary'|'categorical', missing, uniqueCount, levels, desc }]
    missingStrategy: 'none',

    activeScenario: 'two_ind',
    userChosenBranch: 'auto', // 'auto' | 'parametric' | 'nonparametric'
    chartVariant: 'default',

    medASub: 'km',
    coxMultiSelected: null,
    coxCriteriaText: '單變項 Cox 迴歸 p < 0.10 或具臨床重要意義之先驗共變項納入多變項模型。',
    regMultiSelected: null,
    regCriteriaText: '單變項相關 p < 0.10 及臨床干擾因子（如年齡、性別）納入多元線性迴歸與偏相關模型。',

    medBSub: 'risk2x2',
    riskInputMode: 'dataset', // 'dataset' | 'manual'

    activeAnalysis: null, // { id, moduleTitle, subtitle, rationaleHtml, tablesHtml, interpretation, chartSpec, chartSvg }
    chartCustomCfg: {},
    backendOnline: false,
    vault: [],
    activeVaultReaderId: null
  };

  /* -------------------- Initialization -------------------- */
  function init() {
    const savedTheme = localStorage.getItem('atelier_theme') || 'cashmere';
    applyTheme(savedTheme, false);
    loadVaultFromStorage();
    setupDragAndDrop();
    checkPythonBackend();
    loadSample('clinical_master', true);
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
      const isNoc = theme === 'nocturne';
      state.chartCustomCfg.bgColor = isNoc ? '#26201C' : '#F3ECE1';
      state.chartCustomCfg.plotBgColor = isNoc ? '#1E1916' : '#EAE0D0';
      state.chartCustomCfg.textColor = isNoc ? '#EFE6D8' : '#211B18';
      document.getElementById('stBgColor').value = state.chartCustomCfg.bgColor;
      document.getElementById('stPlotBgColor').value = state.chartCustomCfg.plotBgColor;
      document.getElementById('stTextColor').value = state.chartCustomCfg.textColor;
      drawActiveChart();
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

  function fmtP(p) {
    if (p === null || p === undefined || Number.isNaN(p)) return '—';
    const star = p < 0.05 ? ' *' : '';
    const txt = p < 0.001 ? '< 0.001' : p.toFixed(4);
    return p < 0.05 ? `<span class="sig-val">${txt}${star}</span>` : txt;
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));

    const showChart = (tabId === 'map' || tabId === 'medA' || tabId === 'medB') && state.activeAnalysis?.chartSpec;
    document.getElementById('chartStudioMount').style.display = showChart ? 'block' : 'none';

    if (tabId === 'map') {
      renderMapControls();
      runMapAnalysis();
    } else if (tabId === 'medA') {
      renderMedAControls();
      runMedAAnalysis();
    } else if (tabId === 'medB') {
      renderMedBControls();
      runMedBAnalysis();
    } else if (tabId === 'vault') {
      renderVault();
    }
  }

  /* -------------------- File Ingestion (Excel & CSV) -------------------- */
  function setupDragAndDrop() {
    const dz = document.getElementById('dropZone');
    ['dragenter', 'dragover'].forEach(ev => {
      dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(ev => {
      dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('dragover'); });
    });
    dz.addEventListener('drop', e => {
      const file = e.dataTransfer?.files?.[0];
      if (file) ingestFile(file);
    });
  }

  function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (file) ingestFile(file);
  }

  async function ingestFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    try {
      if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
        const text = await file.text();
        const parsed = parseDelimitedText(text, ext === 'tsv' ? '\t' : ',');
        document.getElementById('sheetSelectorWrap').style.display = 'none';
        setRawDataset(file.name, parsed);
        toast(`已載入 ${file.name}（${parsed.length} 筆資料）`);
      } else if (ext === 'xlsx' || ext === 'xls') {
        if (typeof XLSX !== 'undefined') {
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          state.rawWorkbook = { name: file.name, wb };
          const sel = document.getElementById('sheetSelector');
          sel.innerHTML = wb.SheetNames.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
          document.getElementById('sheetSelectorWrap').style.display = wb.SheetNames.length > 1 ? 'block' : 'none';
          const firstRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
          setRawDataset(`${file.name} [${wb.SheetNames[0]}]`, firstRows);
          toast(`已載入 Excel：${file.name}（${firstRows.length} 筆資料）`);
        } else if (state.backendOnline) {
          // Offline fallback via Python openpyxl/xlrd
          const fd = new FormData();
          fd.append('file', file);
          const resp = await fetch('/api/parse_excel', { method: 'POST', body: fd });
          const j = await resp.json();
          if (!resp.ok) throw new Error(j.error || 'Excel 解析失敗');
          setRawDataset(file.name, j.rows);
          toast(`已透過本地引擎載入 Excel：${file.name}`);
        } else {
          throw new Error('SheetJS 尚未載入，請確認網路連線或使用 python server.py 啟動。');
        }
      } else {
        throw new Error('不支援的檔案格式，請上傳 .xlsx、.xls 或 .csv。');
      }
    } catch (err) {
      alert('檔案讀取錯誤：' + err.message);
    }
  }

  function switchExcelSheet(sheetName) {
    if (!state.rawWorkbook) return;
    const { name, wb } = state.rawWorkbook;
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    setRawDataset(`${name} [${sheetName}]`, rows);
    toast(`已切換工作表：${sheetName}`);
  }

  function parseDelimitedText(text, delim = ',') {
    // Auto-detect tab vs comma if header has tabs
    const firstLine = text.split(/\r?\n/)[0] || '';
    if (delim === ',' && firstLine.includes('\t') && !firstLine.includes(',')) delim = '\t';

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
    if (rows.length < 2) return [];
    const headers = rows[0].map((h, idx) => h.replace(/^\uFEFF/, '') || `Col_${idx + 1}`);
    return rows.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] ?? ''; });
      return obj;
    });
  }

  function loadSample(key, silent = false) {
    const item = SampleDatasets.catalog[key];
    if (!item) return;
    document.getElementById('sheetSelectorWrap').style.display = 'none';
    state.coxMultiSelected = null;
    state.regMultiSelected = null;
    setRawDataset(item.name, item.getRows());
    if (!silent) toast(`已載入範例：${item.name}`);
  }

  function setRawDataset(name, rawRows) {
    state.datasetName = name;
    state.rawRows = rawRows;
    state.coxMultiSelected = null;
    state.regMultiSelected = null;
    applyMissingStrategy(document.getElementById('missingStrategy').value, true);
  }

  function applyMissingStrategy(strategy, skipToast = false) {
    state.missingStrategy = strategy;
    const raw = state.rawRows;
    if (!raw.length) return;
    const colNames = Object.keys(raw[0]);

    // First determine raw numeric vs categorical nature
    const isNumCol = {};
    colNames.forEach(c => {
      const nonEmpty = raw.map(r => r[c]).filter(v => v !== '' && v !== null && v !== undefined && String(v).trim() !== 'NA' && String(v).trim() !== 'NaN');
      const numValid = nonEmpty.filter(v => Number.isFinite(Number(v)));
      isNumCol[c] = nonEmpty.length > 0 && (numValid.length / nonEmpty.length >= 0.85);
    });

    let processed = raw.map(r => {
      const copy = {};
      colNames.forEach(c => {
        const v = r[c];
        const s = String(v ?? '').trim();
        if (v === null || v === undefined || s === '' || s.toUpperCase() === 'NA' || s.toUpperCase() === 'NAN' || s.toUpperCase() === 'NULL') {
          copy[c] = '';
        } else {
          copy[c] = isNumCol[c] && Number.isFinite(Number(v)) ? Number(v) : s;
        }
      });
      return copy;
    });

    if (strategy === 'drop_all') {
      processed = processed.filter(r => colNames.every(c => r[c] !== ''));
    } else if (strategy === 'impute_median' || strategy === 'impute_mean') {
      const fillVal = {};
      colNames.forEach(c => {
        const vals = processed.map(r => r[c]).filter(v => v !== '');
        if (!vals.length) { fillVal[c] = ''; return; }
        if (isNumCol[c]) {
          const nums = vals.map(Number).sort((a, b) => a - b);
          fillVal[c] = Number((strategy === 'impute_median' ? StatsEngine.quantile(nums, 0.5) : StatsEngine.mean(nums)).toFixed(4));
        } else {
          const freq = {};
          vals.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
          fillVal[c] = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
        }
      });
      processed = processed.map(r => {
        const out = { ...r };
        colNames.forEach(c => { if (out[c] === '') out[c] = fillVal[c]; });
        return out;
      });
    }

    state.rows = processed;
    profileColumns();
    updateRibbon();
    renderDataTab();

    if (state.activeTab === 'map') { renderMapControls(); runMapAnalysis(); }
    else if (state.activeTab === 'medA') { renderMedAControls(); runMedAAnalysis(); }
    else if (state.activeTab === 'medB') { renderMedBControls(); runMedBAnalysis(); }

    if (!skipToast) toast('已更新缺失值處理策略並重新計算欄位統計');
  }

  function profileColumns() {
    if (!state.rows.length) { state.columns = []; return; }
    const colNames = Object.keys(state.rows[0]);
    const total = state.rows.length;

    state.columns = colNames.map(name => {
      const vals = state.rows.map(r => r[name]);
      const nonEmpty = vals.filter(v => v !== '' && v !== null && v !== undefined);
      const missing = total - nonEmpty.length;
      const uniq = [...new Set(nonEmpty.map(v => String(v)))];
      const numVals = nonEmpty.map(Number).filter(Number.isFinite);
      const isNumeric = nonEmpty.length > 0 && (numVals.length / nonEmpty.length >= 0.88);

      let type = 'categorical';
      if (uniq.length === 2) {
        type = (isNumeric && !uniq.every(u => u === '0' || u === '1')) ? 'numeric' : 'binary';
        // Even 0/1 numeric can be used as both binary & numeric
        if (isNumeric && uniq.every(u => u === '0' || u === '1')) type = 'binary';
      } else if (isNumeric && uniq.length > 2) {
        type = 'numeric';
      }

      const desc = isNumeric ? StatsEngine.describeNumeric(numVals) : null;
      const freq = {};
      if (type !== 'numeric' || uniq.length <= 8) {
        nonEmpty.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
      }

      return {
        name,
        type,
        isNumeric,
        nValid: nonEmpty.length,
        missing,
        missingPct: (100 * missing / total),
        uniqueCount: uniq.length,
        levels: uniq.slice(0, 12),
        freq,
        desc
      };
    });
  }

  function updateRibbon() {
    document.getElementById('ribbonDatasetName').textContent = state.datasetName || '未載入';
    document.getElementById('ribbonRowCount').textContent = state.rows.length;
    document.getElementById('ribbonColCount').textContent = state.columns.length;
    const modeMap = {
      none: '各檢定自動排除缺失 (Listwise)',
      drop_all: '整筆完整個案 (Complete-Case)',
      impute_median: '中位數 / 眾數插補',
      impute_mean: '平均數 / 眾數插補'
    };
    document.getElementById('ribbonMissingMode').textContent = modeMap[state.missingStrategy] || '';
  }

  /* -------------------- TAB 01 RENDERING -------------------- */
  function renderDataTab() {
    const numCount = state.columns.filter(c => c.type === 'numeric').length;
    const catCount = state.columns.filter(c => c.type !== 'numeric').length;
    const totalMissing = state.columns.reduce((acc, c) => acc + c.missing, 0);

    document.getElementById('dataSummaryKpis').innerHTML = `
      <div class="kpi-tile"><div class="kpi-label">有效總筆數</div><div class="kpi-value">${state.rows.length}</div><div class="kpi-sub">獨立觀測列</div></div>
      <div class="kpi-tile"><div class="kpi-label">連續數值欄位</div><div class="kpi-value">${numCount}</div><div class="kpi-sub">自動常態性檢定</div></div>
      <div class="kpi-tile"><div class="kpi-label">類別 / 二元欄位</div><div class="kpi-value">${catCount}</div><div class="kpi-sub">分組與事件指標</div></div>
      <div class="kpi-tile"><div class="kpi-label">總缺失格數</div><div class="kpi-value">${totalMissing}</div><div class="kpi-sub">可於上方切換插補</div></div>
    `;

    // Column Profiler Table
    const rowsHtml = state.columns.map(c => {
      const badgeCls = c.type === 'numeric' ? 'badge-param' : (c.type === 'binary' ? 'badge-nonparam' : 'badge-cat');
      const badgeTxt = c.type === 'numeric' ? '連續數值' : (c.type === 'binary' ? '二元變數' : '多分類別');
      let summary = '';
      let normCell = '—';
      if (c.desc && c.type === 'numeric') {
        summary = `Mean±SD: <strong>${c.desc.mean.toFixed(2)} ± ${c.desc.sd.toFixed(2)}</strong> &nbsp;|&nbsp; Median(IQR): ${c.desc.median.toFixed(2)} (${c.desc.q1.toFixed(2)}–${c.desc.q3.toFixed(2)}) &nbsp;|&nbsp; [${c.desc.min.toFixed(2)}, ${c.desc.max.toFixed(2)}]`;
        normCell = c.desc.isNormal
          ? `<span class="badge badge-param">常態 (p=${StatsEngine.fmtPPlain(c.desc.normP)})</span>`
          : `<span class="badge badge-nonparam">非常態 (p=${StatsEngine.fmtPPlain(c.desc.normP)})</span>`;
      } else {
        const topFreq = Object.entries(c.freq).sort((a, b) => b[1] - a[1]).slice(0, 4)
          .map(([k, v]) => `${esc(k)}: ${v} (${((100 * v) / Math.max(1, c.nValid)).toFixed(1)}%)`).join(' · ');
        summary = topFreq || `${c.uniqueCount} 個相異值`;
      }

      return `<tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td><span class="badge ${badgeCls}">${badgeTxt}</span></td>
        <td class="num-right">${c.nValid}</td>
        <td class="num-right">${c.missing > 0 ? `<span class="sig-val">${c.missing} (${c.missingPct.toFixed(1)}%)</span>` : '0 (0.0%)'}</td>
        <td>${summary}</td>
        <td>${normCell}</td>
      </tr>`;
    }).join('');

    document.getElementById('columnProfileTable').innerHTML = `
      <table class="lp-table">
        <thead>
          <tr>
            <th>欄位名稱</th><th>自動辨識型別</th><th class="num-right">有效 N</th><th class="num-right">缺失 N (%)</th>
            <th>描述統計摘要（Mean±SD / Median(IQR) / 類別分佈）</th><th>常態性診斷 (Shapiro W')</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    // Raw preview table (first 15 rows)
    const previewRows = state.rows.slice(0, 15);
    const cols = state.columns.map(c => c.name);
    document.getElementById('previewCaption').textContent = `顯示前 ${previewRows.length} 筆 / 共 ${state.rows.length} 筆`;
    document.getElementById('rawPreviewTable').innerHTML = `
      <table class="lp-table">
        <thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>
          ${previewRows.map(r => `<tr>${cols.map(c => `<td>${r[c] === '' ? '<span style="color:#B07B65;font-style:italic;">NA</span>' : esc(r[c])}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    `;
  }

  function exportCurrentCSV() {
    if (!state.rows.length) return;
    const cols = state.columns.map(c => c.name);
    const lines = [cols.join(',')];
    state.rows.forEach(r => {
      lines.push(cols.map(c => {
        const v = String(r[c] ?? '');
        return (v.includes(',') || v.includes('"')) ? `"${v.replace(/"/g, '""')}"` : v;
      }).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cleaned_biostat_dataset.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function saveProfileToVault() {
    const htmlTable = document.getElementById('columnProfileTable').innerHTML;
    pushToVault({
      moduleTitle: '資料集欄位辨識與基線描述統計總表 (Table 1 Profile)',
      subtitle: `${state.datasetName} (N = ${state.rows.length})`,
      rationaleHtml: `共分析 ${state.rows.length} 筆樣本、${state.columns.length} 個變數。連續變數呈現 Mean ± SD、Median (IQR) 及 Shapiro-Francia 常態性檢定結果；類別變數呈現各水準人數與百分比。`,
      tablesHtml: htmlTable,
      interpretation: '已完成全變數自動型別辨識與常態性篩檢，作為後續有母數或無母數檢定選擇之依據。',
      chartSvg: ''
    });
  }

  /* -------------------- TAB 02: HYPOTHESIS MAP -------------------- */
  function getColsByFilter(fn) {
    return state.columns.filter(fn).map(c => c.name);
  }

  function buildOptions(colList, preferredNames = []) {
    let chosen = colList[0] || '';
    for (const p of preferredNames) {
      const hit = colList.find(c => c.toLowerCase().includes(p.toLowerCase()));
      if (hit) { chosen = hit; break; }
    }
    return colList.map(c => `<option value="${esc(c)}" ${c === chosen ? 'selected' : ''}>${esc(c)}</option>`).join('');
  }

  function selectScenario(sc) {
    state.activeScenario = sc;
    state.userChosenBranch = 'auto';
    document.querySelectorAll('.scenario-btn').forEach(b => b.classList.toggle('active', b.dataset.sc === sc));
    renderMapControls();
    runMapAnalysis();
  }

  function renderMapControls() {
    const sc = state.activeScenario;
    const numCols = getColsByFilter(c => c.isNumeric && c.uniqueCount > 2);
    const twoGrpCols = getColsByFilter(c => c.uniqueCount === 2);
    const multiGrpCols = getColsByFilter(c => c.uniqueCount >= 3 && c.uniqueCount <= 10);
    const catCols = getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 10);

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
          <select id="mcGrp2" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(twoGrpCols.length ? twoGrpCols : catCols, ['ALK_Expression_Group', 'Binary_Cohort', 'Tumor_Stage', 'Sex'])}</select>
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
          <select id="mcGrpK" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(multiGrpCols.length ? multiGrpCols : catCols, ['Treatment_Arm', 'Severity_Group'])}</select>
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
          <select id="mcCat1" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(catCols, ['Smoking_Status', 'Severity_Group', 'Treatment_Arm'])}</select>
        </div>
        <div class="form-group"><label class="form-label">欄變數 (Column Category)</label>
          <select id="mcCat2" class="form-control" onchange="App.runMapAnalysis()">${buildOptions(catCols, ['Tumor_Stage', 'ICU_Admission', 'Disease_Progression'])}</select>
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
    if (!state.rows.length) return;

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
                <thead><tr><th>檢定類別</th><th>檢定方法</th><th class="num-right">樣本數 N</th><th class="num-right">Mean±SD / Median(IQR)</th><th class="num-right">檢定統計量</th><th class="num-right">p-value</th><th class="num-right">效果量</th></tr></thead>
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
        mountActiveChart({
          moduleTitle: `單一樣本檢定：${col} vs 基準值 ${mu0}`,
          subtitle: `${state.datasetName} (n = ${res.desc.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `${col} 平均值為 ${res.desc.mean.toFixed(2)} ± ${res.desc.sd.toFixed(2)}，中位數為 ${res.desc.median.toFixed(2)}。採用${dec.finalChoice === 'parametric' ? '單一樣本 t 檢定' : 'Wilcoxon 符號等級檢定'}與基準值 ${mu0} 比較，p = ${StatsEngine.fmtPPlain(chosenP)}（${chosenP < 0.05 ? '達統計顯著差異' : '未達統計顯著差異'}）。`,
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
                <thead><tr><th>組別</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">95% CI of Mean</th><th class="num-right">Median (IQR)</th><th class="num-right">常態性 p</th></tr></thead>
                <tbody>${descRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>檢定方法（Levene F=${res.levene.F.toFixed(3)}, p=${StatsEngine.fmtPPlain(res.levene.p)}）</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">平均差 / 等級效應 (95% CI)</th><th class="num-right">p-value</th></tr></thead>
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

        mountActiveChart({
          moduleTitle: `兩組獨立比較：${yCol} by ${gCol}`,
          subtitle: `${levels[0]} (n=${res.groups[0].n}) vs ${levels[1]} (n=${res.groups[1].n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `比較 ${levels[0]} 與 ${levels[1]} 之 ${yCol}：${statLine}。`,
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
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">差值 95% CI / 效果量</th><th class="num-right">p-value</th></tr></thead>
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

        mountActiveChart({
          moduleTitle: `配對前後測分析：${c1} vs ${c2}`,
          subtitle: `${state.datasetName} (N = ${res.n} pairs)`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `配對比較 ${c1} 與 ${c2}（共 ${res.n} 對）：${statLine}。`,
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
                <thead><tr><th>組別</th><th class="num-right">N</th><th class="num-right">Mean ± SD</th><th class="num-right">Median (IQR)</th><th class="num-right">常態性 p</th></tr></thead>
                <tbody>${descRows}</tbody>
              </table>
            </div>
            <div class="table-scroll" style="margin-top:14px;">
              <table class="lp-table">
                <thead><tr><th>檢定家族</th><th>整體檢定方法（Levene p=${StatsEngine.fmtPPlain(res.levene.p)}）</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">效果量</th><th class="num-right">p-value</th></tr></thead>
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
            <h4 style="font-family:var(--font-serif); margin:16px 0 6px;">事後兩兩比較（有母數：Tukey HSD / Bonferroni / Šidák）</h4>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>比較組別</th><th class="num-right">平均差</th><th class="num-right">Studentized q</th><th class="num-right">Tukey HSD p</th><th class="num-right">Bonferroni p</th><th class="num-right">Šidák p</th></tr></thead>
                <tbody>${phParamRows}</tbody>
              </table>
            </div>
            <h4 style="font-family:var(--font-serif); margin:16px 0 6px;">事後兩兩比較（無母數：Dunn 檢定＋Bonferroni 校正）</h4>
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

        mountActiveChart({
          moduleTitle: `多組比較與事後檢定：${yCol} by ${gCol}`,
          subtitle: `${res.groups.length} 組獨立比較 (總 N = ${res.anova.N})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `比較 ${gCol} 各組間之 ${yCol}：${statLine}。`,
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
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">自由度 df</th><th class="num-right">效果量</th><th class="num-right">p-value</th></tr></thead>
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

        mountActiveChart({
          moduleTitle: `重複測量縱貫分析：${cols.join(' → ')}`,
          subtitle: `${state.datasetName} (N = ${res.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `跨 ${cols.length} 個重複測量時間點追蹤分析：${statLine}。`,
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

        mountActiveChart({
          moduleTitle: `雙變數關聯分析：${xCol} vs ${yCol}`,
          subtitle: `${state.datasetName} (N = ${res.n})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `評估 ${xCol} 與 ${yCol} 之關聯性：${statLine}。`,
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
                <thead><tr><th>檢定家族</th><th>檢定方法</th><th class="num-right">統計量</th><th class="num-right">自由度 / 效應值</th><th class="num-right">雙尾 p-value</th></tr></thead>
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

        mountActiveChart({
          moduleTitle: `類別關聯檢定：${c1} × ${c2}`,
          subtitle: `${state.datasetName} (N = ${res.N})`,
          rationaleHtml: dec.html,
          tablesHtml: tbl,
          interpretation: `${c1} 與 ${c2} 列聯表檢定結果：${statLine}（Cramér's V = ${res.chiSquare.cramersV.toFixed(3)}）。`,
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
      document.getElementById('chartStudioMount').style.display = 'none';
    }
  }

  /* -------------------- TAB 03: MEDICAL BIOSTAT A -------------------- */
  function selectMedASub(sub) {
    state.medASub = sub;
    document.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
    renderMedAControls();
    runMedAAnalysis();
  }

  function renderMedAControls() {
    const sub = state.medASub;
    const numCols = getColsByFilter(c => c.isNumeric);
    const allCols = state.columns.map(c => c.name);
    const catCols = getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 8);

    if (sub === 'km') {
      document.getElementById('medAControls').innerHTML = `
        <div class="form-group"><label class="form-label">存活追蹤時間欄位 (Time ≥ 0)</label>
          <select id="kmTimeCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(numCols, ['OS_Months', 'OS_MONTHS', 'Time', 'Months'])}</select>
        </div>
        <div class="form-group"><label class="form-label">事件狀態欄位 (1=事件/死亡, 0=設限)</label>
          <select id="kmEventCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(allCols, ['OS_Event', 'OS_STATUS', 'Event', 'Status', 'Disease_Progression'])}</select>
        </div>
        <div class="form-group"><label class="form-label">分組比較欄位 (選填)</label>
          <select id="kmGroupCol" class="form-control" onchange="App.runMedAAnalysis()">
            ${buildOptions(catCols, ['ALK_Expression_Group', 'Treatment_Arm', 'Tumor_Stage'])}
            <option value="__ALL__">不分組（全體單一存活曲線）</option>
          </select>
        </div>
        <button class="btn-lp btn-lp-primary" style="width:100%;" onclick="App.runMedAAnalysis()">計算 Kaplan-Meier 與繪圖</button>
      `;
    } else if (sub === 'cox') {
      const candCols = state.columns.filter(c => c.uniqueCount >= 2 && c.uniqueCount <= 180 && !c.name.toLowerCase().includes('id') && !c.name.toLowerCase().includes('os_'));
      if (!state.coxMultiSelected) {
        state.coxMultiSelected = candCols.slice(0, 4).map(c => c.name);
      }
      const chkList = candCols.map(c => {
        const isCk = state.coxMultiSelected.includes(c.name);
        return `<label class="checkbox-item">
          <input type="checkbox" class="cox-cand-chk" value="${esc(c.name)}" checked onchange="App.runMedAAnalysis()" />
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

      document.getElementById('medAControls').innerHTML = `
        <div class="form-group"><label class="form-label">存活時間欄位</label>
          <select id="coxTimeCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(numCols, ['OS_Months', 'OS_MONTHS', 'Time'])}</select>
        </div>
        <div class="form-group"><label class="form-label">事件狀態欄位 (1=事件, 0=設限)</label>
          <select id="coxEventCol" class="form-control" onchange="App.runMedAAnalysis()">${buildOptions(allCols, ['OS_Event', 'OS_STATUS', 'Event'])}</select>
        </div>
        <div class="form-group"><label class="form-label">1. 單變項候選因子 (Crude HR)</label>
          <div class="checkbox-list">${chkList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">2. 勾選進入「多變項模型」之因子 (Adjusted HR)</label>
          <div class="btn-group" style="margin-bottom:6px;">
            <button class="btn-lp btn-sm" onclick="App.autoFilterCoxMulti(0.10)">自動勾選單變項 p &lt; 0.10</button>
            <button class="btn-lp btn-sm" onclick="App.autoFilterCoxMulti(0.05)">p &lt; 0.05</button>
          </div>
          <div class="checkbox-list" id="coxMultiBox">${multiChkList}</div>
        </div>
        <div class="form-group">
          <label class="form-label">多變項篩選標準說明（自動印於並排表下方）</label>
          <textarea id="coxCriteriaInput" class="form-control" rows="2" oninput="App.onCoxCriteriaInput(this.value)">${esc(state.coxCriteriaText)}</textarea>
        </div>
      `;
    } else if (sub === 'multicorr') {
      const pureNums = getColsByFilter(c => c.type === 'numeric' || (c.isNumeric && c.uniqueCount === 2));
      const yDefault = pureNums.find(c => c.includes('Week12') || c.includes('Biomarker') || c.includes('CRP')) || pureNums[0];
      const otherNums = pureNums.filter(c => c !== yDefault);
      if (!state.regMultiSelected) state.regMultiSelected = otherNums.slice(0, 4);

      document.getElementById('medAControls').innerHTML = `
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
    }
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
    if (!state.rows.length) return;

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
          ? `<div class="advisor-box"><div class="advisor-title">Log-Rank (Mantel-Cox) 組間存活曲線檢定</div><p class="advisor-text">χ² = <strong>${res.logRank.chi2.toFixed(3)}</strong>, df = ${res.logRank.df}, p = <strong>${StatsEngine.fmtPPlain(res.logRank.p)}</strong>（${res.logRank.p < 0.05 ? '各組存活曲線具統計顯著差異' : '各組存活曲線未達統計顯著差異'}）。</p></div>`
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

        mountActiveChart({
          moduleTitle: `Kaplan-Meier 存活分析：${tCol} by ${gCol === '__ALL__' ? '全世代' : gCol}`,
          subtitle: `${state.datasetName} (N = ${res.nTotal})`,
          rationaleHtml: lrBanner,
          tablesHtml: tbl,
          interpretation: `Kaplan-Meier 估計與 Log-Rank 檢定完成（有效樣本 N = ${res.nTotal}）。`,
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

        const tbl = `
          <div class="lp-card">
            <div class="lp-card-title"><span>Cox 比例風險迴歸：單變項 Crude HR vs 多變項 Adjusted HR 並排表</span></div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead>
                  <tr>
                    <th>預測因子 (Predictor / Contrast)</th>
                    <th class="num-right">單變項 Crude HR (95% CI)</th>
                    <th class="num-right">單變項 p-value</th>
                    <th class="num-right">多變項 Adjusted HR (95% CI)</th>
                    <th class="num-right">多變項 p-value</th>
                  </tr>
                </thead>
                <tbody>${bodyHtml}</tbody>
              </table>
            </div>
            <div id="coxFootnoteLive" class="footnote-note">
              多變項模型（完整個案 N = ${res.multiN}，事件數 = ${res.multiEvents}）變數篩選標準：${esc(state.coxCriteriaText)}
            </div>
          </div>`;
        area.innerHTML = tbl;

        const forestItems = res.tableRows
          .filter(r => r.multi || r.uni)
          .map(r => {
            const src = r.multi || r.uni;
            return { label: r.label, est: src.hr, ciLow: src.ciLow, ciHigh: src.ciHigh, p: src.p };
          });

        mountActiveChart({
          moduleTitle: `Cox 比例風險迴歸並排表與森林圖 (${tCol})`,
          subtitle: `多變項完整樣本 N = ${res.multiN} (事件數 = ${res.multiEvents})`,
          rationaleHtml: `<div class="advisor-box"><div class="advisor-title">多變項 Cox 模型篩選準則</div><p class="advisor-text">${esc(state.coxCriteriaText)}</p></div>`,
          tablesHtml: tbl,
          interpretation: `已完成單變項與多變項 Cox 比例風險迴歸並排分析（多變項 N = ${res.multiN}）。`,
          chartSpec: {
            type: 'forest_hr',
            nullVal: 1.0,
            items: forestItems,
            defaults: {
              title: multiNames.length ? 'Multivariable Cox Regression — Adjusted Hazard Ratios' : 'Univariate Cox Hazard Ratios',
              subtitle: `Complete Cases N = ${res.multiN}, Events = ${res.multiEvents}`,
              xLabel: 'Hazard Ratio (95% CI)',
              yLabel: ''
            }
          }
        });
      }

      else if (sub === 'multicorr') {
        const yCol = document.getElementById('regYCol').value;
        const method = document.getElementById('regCorrMethod').value;
        const xAll = getColsByFilter(c => (c.type === 'numeric' || (c.isNumeric && c.uniqueCount === 2)) && c.name !== yCol);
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
                    <th class="num-right">偏相關 Partial r (控制其他勾選因子)</th>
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

        mountActiveChart({
          moduleTitle: `相關矩陣熱圖與多變項迴歸並排表 (Y = ${yCol})`,
          subtitle: `${res.method === 'pearson' ? 'Pearson' : 'Spearman'} Correlation Matrix`,
          rationaleHtml: `<p>${mSummary}</p>`,
          tablesHtml: tbl,
          interpretation: `${mSummary} 篩選標準：${state.regCriteriaText}`,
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
    } catch (err) {
      area.innerHTML = `<div class="lp-card" style="color:var(--lp-burgundy);">分析錯誤：${esc(err.message)}</div>`;
      document.getElementById('chartStudioMount').style.display = 'none';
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
    const sub = state.medBSub;
    const numCols = getColsByFilter(c => c.isNumeric && c.uniqueCount > 2);
    const binCols = getColsByFilter(c => c.uniqueCount === 2);
    const catCols = getColsByFilter(c => c.uniqueCount >= 2 && c.uniqueCount <= 6);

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
          <div class="form-group"><label class="form-label">目標檢定力 (1-β)</label><input type="number" step="0.05" id="pwPower" class="form-control" value="0.80" oninput="App.runMedBAnalysis()" /></div>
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
              <div class="kpi-tile"><div class="kpi-label">相對風險 (RR)</div><div class="kpi-value">${res.rr.val.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.rr.ciLow.toFixed(2)}–${res.rr.ciHigh.toFixed(2)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">勝算比 (OR)</div><div class="kpi-value">${res.or.val.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.or.ciLow.toFixed(2)}–${res.or.ciHigh.toFixed(2)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">風險差 (RD / ARR)</div><div class="kpi-value">${(res.rd.val * 100).toFixed(2)}%</div><div class="kpi-sub">95% CI: ${(res.rd.ciLow * 100).toFixed(1)}% to ${(res.rd.ciHigh * 100).toFixed(1)}%</div></div>
              <div class="kpi-tile"><div class="kpi-label">${res.nnt.type}</div><div class="kpi-value">${Number.isFinite(res.nnt.val) ? res.nnt.val.toFixed(1) : '∞'}</div><div class="kpi-sub">95% CI: ${res.nnt.ciText}</div></div>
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
          interpretation: `暴露組發生率 ${(res.r1 * 100).toFixed(1)}% 對比非暴露組 ${(res.r0 * 100).toFixed(1)}%：RR = ${res.rr.val.toFixed(3)} (95% CI: ${res.rr.ciLow.toFixed(2)}–${res.rr.ciHigh.toFixed(2)}), OR = ${res.or.val.toFixed(3)} (95% CI: ${res.or.ciLow.toFixed(2)}–${res.or.ciHigh.toFixed(2)}), Fisher p = ${StatsEngine.fmtPPlain(res.pFisher)}。`,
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
              <div class="kpi-tile"><div class="kpi-label">AUC (曲線下面積)</div><div class="kpi-value">${res.auc.toFixed(3)}</div><div class="kpi-sub">95% CI: ${res.aucLow.toFixed(3)}–${res.aucHigh.toFixed(3)} (p=${StatsEngine.fmtPPlain(res.pAuc)})</div></div>
              <div class="kpi-tile"><div class="kpi-label">最佳 Youden 切點</div><div class="kpi-value">${m.cutoff.toFixed(2)}</div><div class="kpi-sub">Youden's J = ${m.youden.toFixed(3)}</div></div>
              <div class="kpi-tile"><div class="kpi-label">敏感度 / 特異度</div><div class="kpi-value">${(m.sens * 100).toFixed(1)}% / ${(m.spec * 100).toFixed(1)}%</div><div class="kpi-sub">Sensitivity / Specificity</div></div>
              <div class="kpi-tile"><div class="kpi-label">陽性 / 陰性預測值</div><div class="kpi-value">${(m.ppv * 100).toFixed(1)}% / ${(m.npv * 100).toFixed(1)}%</div><div class="kpi-sub">PPV / NPV (Acc ${(m.acc * 100).toFixed(1)}%)</div></div>
            </div>
            <div class="table-scroll">
              <table class="lp-table">
                <thead><tr><th>切點 (${res.higherIsPositive ? '≥' : '≤'} ${m.cutoff.toFixed(2)})</th><th class="num-right">TP (真陽)</th><th class="num-right">FP (偽陽)</th><th class="num-right">FN (偽陰)</th><th class="num-right">TN (真陰)</th><th class="num-right">LR+</th><th class="num-right">LR−</th></tr></thead>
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
              <div class="kpi-tile"><div class="kpi-label">實際達成檢定力</div><div class="kpi-value">${(res.achievedPower * 100).toFixed(1)}%</div><div class="kpi-sub">雙尾 α = ${alpha}</div></div>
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
      document.getElementById('chartStudioMount').style.display = 'none';
    }
  }

  /* -------------------- CHART CUSTOMIZER STUDIO -------------------- */
  function mountActiveChart(analysisObj) {
    state.activeAnalysis = analysisObj;
    const isNoc = state.theme === 'nocturne';
    const themeOver = isNoc
      ? { bgColor: '#26201C', plotBgColor: '#1E1916', textColor: '#EFE6D8' }
      : { bgColor: '#F3ECE1', plotBgColor: '#EAE0D0', textColor: '#211B18' };
    const def = { ...ChartStudio.defaultConfig(), ...themeOver, ...(analysisObj.chartSpec?.defaults || {}) };
    state.chartCustomCfg = { ...def, customColors: [] };

    // Sync UI inputs
    document.getElementById('stTitle').value = def.title || '';
    document.getElementById('stSubtitle').value = def.subtitle || '';
    document.getElementById('stXLabel').value = def.xLabel || '';
    document.getElementById('stYLabel').value = def.yLabel || '';
    document.getElementById('stPalette').value = def.paletteKey || 'loro_piana';
    document.getElementById('stFrameStyle').value = def.frameStyle || 'loro';
    document.getElementById('stTextColor').value = def.textColor;
    document.getElementById('stBgColor').value = def.bgColor;
    document.getElementById('stPlotBgColor').value = def.plotBgColor;
    document.getElementById('stXMin').value = '';
    document.getElementById('stXMax').value = '';
    document.getElementById('stXStep').value = '';
    document.getElementById('stYMin').value = '';
    document.getElementById('stYMax').value = '';
    document.getElementById('stYStep').value = '';

    renderColorSwatchInputs();
    document.getElementById('chartStudioMount').style.display = 'block';
    document.getElementById('pythonSeabornBadge').style.display = 'none';
    drawActiveChart();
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
    state.chartCustomCfg.paletteKey = palKey;
    state.chartCustomCfg.customColors = [];
    renderColorSwatchInputs();
    updateChartStyle();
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
    if (!state.activeAnalysis) return;
    mountActiveChart(state.activeAnalysis);
    toast('已重設圖表樣式');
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
    if (!state.activeAnalysis?.chartSvg) return;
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
    if (!state.activeAnalysis) return;
    pushToVault(state.activeAnalysis);
  }

  function pushToVault(item) {
    const entry = {
      id: 'REP-' + Date.now(),
      timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
      datasetName: state.datasetName,
      moduleTitle: item.moduleTitle,
      subtitle: item.subtitle || '',
      rationaleHtml: item.rationaleHtml || '',
      tablesHtml: item.tablesHtml || '',
      interpretation: item.interpretation || '',
      chartSvg: item.chartSvg || '',
      pythonPngUrl: item.pythonPngUrl || null
    };
    state.vault.unshift(entry);
    saveVaultToStorage();
    toast('✦ 已存入「報告典藏室」！可隨時前往檢視或匯出 Word / PDF');
  }

  function renderVault() {
    const emptyEl = document.getElementById('vaultEmptyState');
    const listEl = document.getElementById('vaultCardsContainer');
    if (!state.vault.length) {
      emptyEl.style.display = 'block';
      listEl.innerHTML = '';
      document.getElementById('vaultReaderCard').style.display = 'none';
      return;
    }
    emptyEl.style.display = 'none';
    listEl.innerHTML = state.vault.map((v, idx) => `
      <div class="vault-item">
        <div>
          <div class="vault-meta">#${state.vault.length - idx} · ${esc(v.timestamp)} · ${esc(v.datasetName)}</div>
          <h3 class="vault-item-title">${esc(v.moduleTitle)}</h3>
          <div style="font-size:0.8rem; color:var(--lp-taupe); margin-bottom:6px;">${esc(v.subtitle)}</div>
          ${v.chartSvg ? `<div class="vault-thumb">${v.pythonPngUrl ? `<img src="${v.pythonPngUrl}" />` : v.chartSvg}</div>` : ''}
          <label class="form-label" style="margin-top:8px;">研究結論與臨床備註（可直接編輯自動儲存）</label>
          <textarea class="form-control" rows="2" oninput="App.updateVaultNote('${v.id}', this.value)">${esc(v.interpretation)}</textarea>
        </div>
        <div class="btn-group" style="margin-top:12px;">
          <button class="btn-lp btn-sm btn-lp-primary" onclick="App.openVaultReader('${v.id}')">展開完整報告</button>
          <button class="btn-lp btn-sm" onclick="App.exportItemById('${v.id}', 'word')">匯出 Word</button>
          <button class="btn-lp btn-sm" onclick="App.deleteVaultItem('${v.id}')">移除</button>
        </div>
      </div>
    `).join('');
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
    saveVaultToStorage();
    renderVault();
    toast('已自典藏室移除該筆報告');
  }

  function clearVault() {
    if (!state.vault.length) return;
    if (!confirm('確定要清空報告典藏室中的所有報告嗎？')) return;
    state.vault = [];
    saveVaultToStorage();
    renderVault();
    toast('已清空報告典藏室');
  }

  async function buildExportDocumentHTML(items, forWord = false) {
    const sections = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let imgTag = '';
      if (it.pythonPngUrl) {
        imgTag = `<div style="text-align:center; margin:14px 0;"><img src="${it.pythonPngUrl}" style="max-width:620px; width:100%; height:auto;" /></div>`;
      } else if (it.chartSvg) {
        if (forWord) {
          const pngUrl = await ChartStudio.svgToPngDataUrl(it.chartSvg, 2.5);
          imgTag = `<div style="text-align:center; margin:14px 0;"><img src="${pngUrl}" width="600" style="max-width:600px; height:auto;" /></div>`;
        } else {
          imgTag = `<div style="text-align:center; margin:14px 0;">${it.chartSvg}</div>`;
        }
      }

      sections.push(`
        <div style="margin-bottom:36px; page-break-inside:avoid; border-bottom:1px solid #DCD1C1; padding-bottom:24px;">
          <div style="font-size:11px; letter-spacing:2px; color:#8C5035; text-transform:uppercase;">SECTION ${String(i + 1).padStart(2, '0')} · ${esc(it.timestamp)}</div>
          <h2 style="font-family:'Cormorant Garamond','Noto Serif TC',Georgia,serif; font-size:22px; color:#231F1D; margin:4px 0 6px;">${esc(it.moduleTitle)}</h2>
          <div style="font-size:13px; color:#6E635B; margin-bottom:12px;">資料集：${esc(it.datasetName)} — ${esc(it.subtitle)}</div>
          ${imgTag}
          <div>${it.tablesHtml}</div>
          <div style="background:#F3EDE3; border-left:3px solid #8C5035; padding:12px 16px; margin-top:12px;">
            <strong>統計結論與臨床解讀：</strong> ${esc(it.interpretation)}
          </div>
        </div>
      `);
    }

    return `<!DOCTYPE html>
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="zh-Hant">
      <head>
        <meta charset="UTF-8" />
        <title>ATELIER BIOSTATISTICA — 生物統計分析典藏報告</title>
        <style>
          body { font-family: 'Microsoft JhengHei', 'Noto Sans TC', Arial, sans-serif; color: #231F1D; background: #FAF7F2; max-width: 960px; margin: 0 auto; padding: 36px; line-height: 1.6; }
          h1 { font-family: 'Georgia', 'Noto Serif TC', serif; text-align: center; letter-spacing: 3px; color: #231F1D; border-bottom: 2px solid #8C5035; padding-bottom: 14px; }
          table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12.5px; background: #FFFFFF; }
          th { background: #F3EDE3; color: #231F1D; padding: 8px 10px; border-top: 1.5px solid #231F1D; border-bottom: 1px solid #231F1D; text-align: left; }
          td { padding: 7px 10px; border-bottom: 1px solid #EAE1D3; }
          .num-right { text-align: right; }
          .sig-val { color: #8C5035; font-weight: bold; }
          .lp-card-title { font-size: 16px; font-weight: bold; margin: 10px 0 6px; color: #8C5035; }
          .advisor-box { background: #F3EDE3; border-left: 3px solid #8C5035; padding: 10px 14px; margin: 10px 0; }
          .badge { font-weight: bold; color: #8C5035; }
          @media print { body { background: #FFFFFF; padding: 12px; } }
        </style>
      </head>
      <body>
        <h1>ATELIER BIOSTATISTICA<br/><span style="font-size:14px; font-weight:normal; color:#6E635B; letter-spacing:2px;">CLINICAL BIOSTATISTICS &amp; RESEARCH DOSSIER</span></h1>
        <p style="text-align:center; color:#6E635B; font-size:12.5px; margin-bottom:32px;">匯出時間：${new Date().toLocaleString('zh-TW', { hour12: false })} · 共收錄 ${items.length} 項統計分析</p>
        ${sections.join('\n')}
      </body>
      </html>`;
  }

  async function exportItems(items, mode, filenameBase) {
    if (!items.length) {
      toast('目前無可匯出的報告項目，請先將分析存入報告典藏室');
      return;
    }
    if (mode === 'word') {
      const html = await buildExportDocumentHTML(items, true);
      const blob = new Blob(['\uFEFF' + html], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.doc`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast('已匯出 Word 分析報告 (.doc)');
    } else if (mode === 'html') {
      const html = await buildExportDocumentHTML(items, false);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      toast('已下載可攜式 HTML 完整報告');
    } else if (mode === 'pdf') {
      const html = await buildExportDocumentHTML(items, false);
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 600);
      } else {
        window.print();
      }
    }
  }

  function exportMasterDossier(mode) {
    exportItems(state.vault, mode, 'Atelier_Biostatistica_Research_Dossier');
  }

  function exportSingleVaultItem(mode) {
    const it = state.vault.find(v => v.id === state.activeVaultReaderId);
    if (it) exportItems([it], mode, `Biostat_Report_${it.id}`);
  }

  function exportItemById(id, mode) {
    const it = state.vault.find(v => v.id === id);
    if (it) exportItems([it], mode, `Biostat_Report_${it.id}`);
  }

  window.addEventListener('DOMContentLoaded', init);

  return {
    toggleTheme,
    switchTab,
    handleFileSelect,
    switchExcelSheet,
    loadSample,
    applyMissingStrategy,
    exportCurrentCSV,
    saveProfileToVault,
    selectScenario,
    onBranchOverride,
    runMapAnalysis,
    selectMedASub,
    onCoxMultiToggle,
    onCoxCriteriaInput,
    autoFilterCoxMulti,
    onRegYChange,
    onRegMultiToggle,
    onRegCriteriaInput,
    runMedAAnalysis,
    selectMedBSub,
    toggleRiskMode,
    onPowerDesignChange,
    runMedBAnalysis,
    onPaletteChange,
    onCustomSwatch,
    updateChartStyle,
    resetChartStyle,
    renderWithPythonSeaborn,
    downloadActiveChart,
    saveActiveAnalysisToVault,
    updateVaultNote,
    openVaultReader,
    deleteVaultItem,
    clearVault,
    exportMasterDossier,
    exportSingleVaultItem,
    exportItemById
  };
})();
