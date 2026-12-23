/* ==========================================================================
   ATELIER BIOSTATISTICA — Publication & Seaborn-Style Vector Chart Studio
   Full Live Customization: Fonts, Sizes, Palettes, Custom Colors, Axes, Ticks
   Exports Crisp Vector SVG & 300-DPI Publication PNG
   ========================================================================== */

const ChartStudio = (() => {
  const PALETTES = {
    loro_piana: {
      name: '系統預設 (羊絨暖石 / 胡桃夜色)',
      colors: ['#8C5035', '#496050', '#B48461', '#3D5265', '#7D3232', '#7C6E63'],
      textColor: '#211B18',
      bgColor: '#F3ECE1',
      plotBgColor: '#EAE0D0',
      nocturne: { textColor: '#EFE6D8', bgColor: '#26201C', plotBgColor: '#1E1916' }
    },
    spss_classic: {
      name: 'IBM SPSS 經典藍紅綠 (SPSS Classic)',
      colors: ['#1F5A9E', '#C0392B', '#2E7D32', '#D68910', '#6C3483', '#117864'],
      textColor: '#000000',
      bgColor: '#FFFFFF',
      plotBgColor: '#F0F0F0'
    },
    nature_npg: {
      name: 'Nature (NPG 期刊配色)',
      colors: ['#E64B35', '#4DBBD5', '#00A087', '#3C5488', '#F39B7F', '#8491B4'],
      textColor: '#1A1A1A',
      bgColor: '#FFFFFF',
      plotBgColor: '#FAFAFA'
    },
    nejm: {
      name: 'NEJM 新英格蘭醫學期刊',
      colors: ['#BC3C29', '#0072B5', '#E18727', '#20854E', '#7876B1', '#6F99AD'],
      textColor: '#1B2430',
      bgColor: '#FFFFFF',
      plotBgColor: '#F6F9FC'
    },
    lancet: {
      name: 'The Lancet 刺胳針',
      colors: ['#00468B', '#ED0000', '#42B540', '#0099B4', '#925E9F', '#FDAF91'],
      textColor: '#141C24',
      bgColor: '#FFFFFF',
      plotBgColor: '#F4F7FA'
    },
    jama: {
      name: 'JAMA 美國醫學會雜誌',
      colors: ['#374E55', '#DF8F44', '#00A1D5', '#B24745', '#79AF97', '#6A6599'],
      textColor: '#1E2428',
      bgColor: '#FFFFFF',
      plotBgColor: '#F6F5F0'
    },
    monochrome: {
      name: '極簡黑白印刷 (Monochrome Ink)',
      colors: ['#231F1D', '#6E635B', '#A3988E', '#444444', '#888888', '#BBBBBB'],
      textColor: '#000000',
      bgColor: '#FFFFFF',
      plotBgColor: '#FFFFFF'
    }
  };

  function defaultConfig() {
    return {
      title: '',
      subtitle: '',
      xLabel: '',
      yLabel: '',
      legendTitle: '',
      fontFamily: "'Plus Jakarta Sans', 'Noto Sans TC', Arial, sans-serif",
      titleFontFamily: "'Cormorant Garamond', 'Noto Serif TC', Georgia, serif",
      titleSize: 18,
      labelSize: 13,
      tickSize: 11,
      legendSize: 11,
      textColor: '#211B18',
      bgColor: '#F3ECE1',
      plotBgColor: '#EAE0D0',
      frameStyle: 'loro', // 'loro' | 'seaborn_despine' | 'spss_box'
      paletteKey: 'loro_piana',
      customColors: [],
      lineWidth: 2.2,
      pointSize: 4.2,
      showGrid: true,
      showStatsBox: true,
      xMin: '',
      xMax: '',
      xStep: '',
      yMin: '',
      yMax: '',
      yStep: '',
      width: 780,
      height: 490
    };
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getColors(cfg, count = 6) {
    const base = PALETTES[cfg.paletteKey]?.colors || PALETTES.loro_piana.colors;
    const out = [];
    for (let i = 0; i < Math.max(count, base.length); i++) {
      out.push(cfg.customColors[i] || base[i % base.length]);
    }
    return out;
  }

  function buildTicks(dataMin, dataMax, userMin, userMax, userStep, targetCount = 5) {
    let min = (userMin !== '' && userMin !== null && Number.isFinite(Number(userMin))) ? Number(userMin) : dataMin;
    let max = (userMax !== '' && userMax !== null && Number.isFinite(Number(userMax))) ? Number(userMax) : dataMax;
    if (max <= min) max = min + 1;
    let step = (userStep !== '' && userStep !== null && Number(userStep) > 0)
      ? Number(userStep)
      : StatsEngine.niceTickStep(min, max, targetCount);

    if (userMin === '' || userMin === null) min = Math.floor(min / step) * step;
    if (userMax === '' || userMax === null) max = Math.ceil(max / step) * step;
    if (max <= min) max = min + step;

    const ticks = [];
    for (let v = min; v <= max + step * 1e-6; v += step) {
      ticks.push(Number(v.toFixed(6)));
      if (ticks.length > 60) break;
    }
    return { min, max, step, ticks };
  }

  function fmtTick(v) {
    if (Math.abs(v) >= 1000) return v.toFixed(0);
    if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
    if (Math.abs(v * 10 - Math.round(v * 10)) < 1e-5) return v.toFixed(1);
    return v.toFixed(2);
  }

  function isDarkColor(hex) {
    const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
    if (!m) return false;
    const v = parseInt(m[1], 16);
    const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 120;
  }

  function themeInk(cfg) {
    const dark = isDarkColor(cfg.plotBgColor || cfg.bgColor);
    const pureBlack = cfg.frameStyle === 'spss_box' || cfg.textColor === '#000000' || cfg.textColor === '#111111';
    return {
      dark,
      axisStroke: dark ? '#C8BCB0' : (pureBlack ? '#000000' : '#4A423D'),
      gridStroke: dark ? '#3D342E' : '#DFD6CA',
      mutedText: dark ? '#B8ADA0' : (pureBlack ? '#333333' : '#6E635B'),
      borderStroke: dark ? '#5A4D44' : '#B8ADA0',
      strongStroke: dark ? '#EFE6D8' : '#231F1D'
    };
  }

  function renderFrameAndAxes(svgParts, cfg, box, xAxis, yAxis, xCatLabels = null) {
    const { left, top, w, h } = box;
    const plotFill = cfg.plotBgColor || (cfg.frameStyle === 'spss_box' ? '#F2F2F2' : '#FFFFFF');
    const ink = themeInk(cfg);
    const axisStroke = ink.axisStroke;

    svgParts.push(`<rect x="${left}" y="${top}" width="${w}" height="${h}" fill="${esc(plotFill)}"/>`);

    // Y Grid & Ticks
    if (yAxis) {
      for (const yt of yAxis.ticks) {
        const py = top + h - ((yt - yAxis.min) / (yAxis.max - yAxis.min)) * h;
        if (py < top - 1 || py > top + h + 1) continue;
        if (cfg.showGrid) {
          svgParts.push(`<line x1="${left}" y1="${py.toFixed(1)}" x2="${left + w}" y2="${py.toFixed(1)}" stroke="${ink.gridStroke}" stroke-width="0.8"/>`);
        }
        svgParts.push(`<line x1="${left - 5}" y1="${py.toFixed(1)}" x2="${left}" y2="${py.toFixed(1)}" stroke="${axisStroke}" stroke-width="1"/>`);
        svgParts.push(`<text x="${left - 9}" y="${(py + cfg.tickSize * 0.35).toFixed(1)}" text-anchor="end" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}">${esc(fmtTick(yt))}</text>`);
      }
    }

    // X Grid & Ticks (numeric or categorical)
    if (xCatLabels) {
      const k = xCatLabels.length;
      xCatLabels.forEach((lbl, i) => {
        const px = left + ((i + 0.5) / k) * w;
        svgParts.push(`<line x1="${px.toFixed(1)}" y1="${top + h}" x2="${px.toFixed(1)}" y2="${top + h + 5}" stroke="${axisStroke}" stroke-width="1"/>`);
        svgParts.push(`<text x="${px.toFixed(1)}" y="${top + h + 18 + cfg.tickSize * 0.3}" text-anchor="middle" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="500">${esc(lbl)}</text>`);
      });
    } else if (xAxis) {
      for (const xt of xAxis.ticks) {
        const px = left + ((xt - xAxis.min) / (xAxis.max - xAxis.min)) * w;
        if (px < left - 1 || px > left + w + 1) continue;
        if (cfg.showGrid && cfg.frameStyle === 'spss_box') {
          svgParts.push(`<line x1="${px.toFixed(1)}" y1="${top}" x2="${px.toFixed(1)}" y2="${top + h}" stroke="${ink.gridStroke}" stroke-width="0.6"/>`);
        }
        svgParts.push(`<line x1="${px.toFixed(1)}" y1="${top + h}" x2="${px.toFixed(1)}" y2="${top + h + 5}" stroke="${axisStroke}" stroke-width="1"/>`);
        svgParts.push(`<text x="${px.toFixed(1)}" y="${top + h + 18 + cfg.tickSize * 0.3}" text-anchor="middle" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}">${esc(fmtTick(xt))}</text>`);
      }
    }

    // Spines
    if (cfg.frameStyle === 'spss_box') {
      svgParts.push(`<rect x="${left}" y="${top}" width="${w}" height="${h}" fill="none" stroke="${axisStroke}" stroke-width="1.2"/>`);
    } else {
      svgParts.push(`<line x1="${left}" y1="${top}" x2="${left}" y2="${top + h}" stroke="${axisStroke}" stroke-width="1.2"/>`);
      svgParts.push(`<line x1="${left}" y1="${top + h}" x2="${left + w}" y2="${top + h}" stroke="${axisStroke}" stroke-width="1.2"/>`);
      if (cfg.frameStyle === 'loro') {
        svgParts.push(`<line x1="${left}" y1="${top}" x2="${left + w}" y2="${top}" stroke="${ink.gridStroke}" stroke-width="0.8"/>`);
        svgParts.push(`<line x1="${left + w}" y1="${top}" x2="${left + w}" y2="${top + h}" stroke="${ink.gridStroke}" stroke-width="0.8"/>`);
      }
    }

    // Titles & Axis Labels
    const titleStr = cfg.title || '';
    const subStr = cfg.subtitle || '';
    if (titleStr) {
      const tFont = cfg.frameStyle === 'spss_box' ? cfg.fontFamily : cfg.titleFontFamily;
      svgParts.push(`<text x="${left + w / 2}" y="${28}" text-anchor="middle" fill="${esc(cfg.textColor)}" font-family="${esc(tFont)}" font-size="${cfg.titleSize}" font-weight="600">${esc(titleStr)}</text>`);
    }
    if (subStr) {
      svgParts.push(`<text x="${left + w / 2}" y="${48}" text-anchor="middle" fill="${ink.mutedText}" font-family="${esc(cfg.fontFamily)}" font-size="${Math.max(10, cfg.labelSize - 1)}">${esc(subStr)}</text>`);
    }
    if (cfg.xLabel) {
      svgParts.push(`<text x="${left + w / 2}" y="${top + h + 44}" text-anchor="middle" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.labelSize}" font-weight="600">${esc(cfg.xLabel)}</text>`);
    }
    if (cfg.yLabel) {
      const cy = top + h / 2;
      svgParts.push(`<text x="${20}" y="${cy}" transform="rotate(-90 20 ${cy})" text-anchor="middle" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.labelSize}" font-weight="600">${esc(cfg.yLabel)}</text>`);
    }
  }

  function renderStatsBadge(svgParts, cfg, box, lines, align = 'top-right') {
    if (!cfg.showStatsBox || !lines || !lines.length) return;
    const ink = themeInk(cfg);
    const lineH = cfg.legendSize + 5;
    const maxChars = Math.max(...lines.map(l => l.length));
    const bw = Math.min(box.w - 20, Math.max(165, maxChars * (cfg.legendSize * 0.58) + 22));
    const bh = lines.length * lineH + 12;
    const bx = align.includes('left') ? box.left + 12 : box.left + box.w - bw - 12;
    const by = align.includes('bottom') ? box.top + box.h - bh - 12 : box.top + 12;

    svgParts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${esc(cfg.bgColor)}" fill-opacity="0.94" stroke="${ink.borderStroke}" stroke-width="0.9"/>`);
    lines.forEach((ln, idx) => {
      svgParts.push(`<text x="${bx + 10}" y="${by + 14 + idx * lineH}" fill="${esc(cfg.textColor)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.legendSize}" font-weight="${idx === 0 ? '600' : '400'}">${esc(ln)}</text>`);
    });
  }

  /* -------------------- Master Render Dispatcher -------------------- */
  function renderSVG(spec, userCfg = {}) {
    const cfg = { ...defaultConfig(), ...spec.defaults, ...userCfg };
    const W = Number(cfg.width) || 780;
    const baseH = Number(cfg.height) || 480;
    const H = spec.type === 'km_survival'
      ? Math.max(540, baseH)
      : (spec.type === 'forest_hr' && Array.isArray(spec.items) && spec.items.length > 8
          ? Math.max(baseH, 145 + spec.items.length * 36)
          : baseH);
    const colors = getColors(cfg, 12);

    const svgParts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
      `<rect x="0" y="0" width="${W}" height="${H}" fill="${esc(cfg.bgColor)}"/>`
    ];

    if (spec.type === 'boxplot') renderBoxplot(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'mean_bar') renderMeanBar(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'paired_slope') renderPairedSlope(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'scatter_reg') renderScatterReg(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'contingency_bar') renderContingencyBar(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'km_survival') renderKMSurvival(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'forest_hr') renderForestPlot(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'corr_heatmap') renderCorrHeatmap(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'roc_curve') renderRocCurve(svgParts, spec, cfg, colors, W, H);
    else if (spec.type === 'power_curve') renderPowerCurve(svgParts, spec, cfg, colors, W, H);

    svgParts.push('</svg>');
    return svgParts.join('\n');
  }

  /* 1. Boxplot + Jittered Strip */
  function renderBoxplot(svgParts, spec, cfg, colors, W, H) {
    const groups = spec.groups; // [{ label, values, mean, q1, median, q3, min, max }]
    const allV = groups.flatMap(g => g.values);
    if (spec.refLine !== undefined) allV.push(spec.refLine);
    const pad = (Math.max(...allV) - Math.min(...allV)) * 0.08 || 1;
    const yAxis = buildTicks(Math.min(...allV) - pad, Math.max(...allV) + pad, cfg.yMin, cfg.yMax, cfg.yStep, 6);
    const box = { left: 74, top: 66, w: W - 110, h: H - 130 };
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, null, yAxis, groups.map(g => `${g.label} (n=${g.values.length})`));

    if (spec.refLine !== undefined) {
      const ry = mapY(spec.refLine);
      svgParts.push(`<line x1="${box.left}" y1="${ry.toFixed(1)}" x2="${box.left + box.w}" y2="${ry.toFixed(1)}" stroke="#8C5035" stroke-dasharray="5,4" stroke-width="1.3"/>`);
    }

    const k = groups.length;
    const slotW = box.w / k;
    const bw = Math.min(68, slotW * 0.42);

    groups.forEach((g, gi) => {
      const cx = box.left + (gi + 0.5) * slotW;
      const col = colors[gi];
      const sorted = [...g.values].sort((a, b) => a - b);
      const q1 = StatsEngine.quantile(sorted, 0.25);
      const med = StatsEngine.quantile(sorted, 0.5);
      const q3 = StatsEngine.quantile(sorted, 0.75);
      const iqr = q3 - q1;
      const lowWhisker = sorted.find(v => v >= q1 - 1.5 * iqr) ?? sorted[0];
      const highWhisker = [...sorted].reverse().find(v => v <= q3 + 1.5 * iqr) ?? sorted[sorted.length - 1];

      const yQ1 = mapY(q1), yQ3 = mapY(q3), yMed = mapY(med), yLW = mapY(lowWhisker), yHW = mapY(highWhisker);

      // Whiskers
      svgParts.push(`<line x1="${cx}" y1="${yHW.toFixed(1)}" x2="${cx}" y2="${yQ3.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth * 0.75}"/>`);
      svgParts.push(`<line x1="${cx}" y1="${yQ1.toFixed(1)}" x2="${cx}" y2="${yLW.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth * 0.75}"/>`);
      svgParts.push(`<line x1="${cx - bw * 0.28}" y1="${yHW.toFixed(1)}" x2="${cx + bw * 0.28}" y2="${yHW.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth * 0.75}"/>`);
      svgParts.push(`<line x1="${cx - bw * 0.28}" y1="${yLW.toFixed(1)}" x2="${cx + bw * 0.28}" y2="${yLW.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth * 0.75}"/>`);

      // Box
      svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${Math.min(yQ3, yQ1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, Math.abs(yQ1 - yQ3)).toFixed(1)}" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="${cfg.lineWidth}"/>`);
      // Median line
      svgParts.push(`<line x1="${(cx - bw / 2).toFixed(1)}" y1="${yMed.toFixed(1)}" x2="${(cx + bw / 2).toFixed(1)}" y2="${yMed.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth * 1.25}"/>`);

      // Deterministic jittered points (Seaborn stripplot overlay)
      const stepPts = sorted.length > 90 ? Math.ceil(sorted.length / 90) : 1;
      for (let pi = 0; pi < sorted.length; pi += stepPts) {
        const v = sorted[pi];
        if (v < yAxis.min || v > yAxis.max) continue;
        const jit = ((((pi * 73 + gi * 31) % 100) / 100) - 0.5) * bw * 0.58;
        svgParts.push(`<circle cx="${(cx + jit).toFixed(1)}" cy="${mapY(v).toFixed(1)}" r="${cfg.pointSize * 0.72}" fill="${col}" fill-opacity="0.62" stroke="#FFFFFF" stroke-width="0.5"/>`);
      }

      // Mean diamond
      const ym = mapY(StatsEngine.mean(sorted));
      const ds = cfg.pointSize * 1.15;
      svgParts.push(`<polygon points="${cx},${ym - ds} ${cx + ds},${ym} ${cx},${ym + ds} ${cx - ds},${ym}" fill="#FFFFFF" stroke="${col}" stroke-width="1.5"/>`);
    });

    renderStatsBadge(svgParts, cfg, box, spec.statsLines);
  }

  /* 2. Mean ± 95% CI Bar Plot */
  function renderMeanBar(svgParts, spec, cfg, colors, W, H) {
    const groups = spec.groups;
    const ink = themeInk(cfg);
    const highs = groups.map(g => g.ciHigh ?? (g.mean + (g.sd || 0)));
    const lows = groups.map(g => Math.min(0, g.ciLow ?? g.mean ?? 0));
    const yMaxData = Math.max(0, ...highs);
    const yMinData = Math.min(0, ...lows);
    const ySpan = Math.max(1e-6, yMaxData - yMinData);
    const yAxis = buildTicks(
      yMinData < 0 ? yMinData - ySpan * 0.12 : 0,
      yMaxData > 0 ? yMaxData + ySpan * 0.14 : 0,
      cfg.yMin, cfg.yMax, cfg.yStep, 6
    );
    const box = { left: 74, top: 66, w: W - 110, h: H - 130 };
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, null, yAxis, groups.map(g => `${g.label} (n=${g.n || g.values?.length})`));

    const k = groups.length;
    const slotW = box.w / k;
    const bw = Math.min(72, slotW * 0.44);
    const yZero = mapY(Math.min(yAxis.max, Math.max(yAxis.min, 0)));

    groups.forEach((g, gi) => {
      const cx = box.left + (gi + 0.5) * slotW;
      const col = colors[gi];
      const ym = mapY(g.mean);
      svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${Math.min(ym, yZero).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(yZero - ym).toFixed(1)}" fill="${col}" fill-opacity="0.78" stroke="${col}" stroke-width="1.2"/>`);
      if (Number.isFinite(g.ciLow) && Number.isFinite(g.ciHigh)) {
        const yLo = mapY(g.ciLow), yHi = mapY(g.ciHigh);
        svgParts.push(`<line x1="${cx}" y1="${yHi.toFixed(1)}" x2="${cx}" y2="${yLo.toFixed(1)}" stroke="${ink.strongStroke}" stroke-width="${cfg.lineWidth * 0.8}"/>`);
        svgParts.push(`<line x1="${cx - 8}" y1="${yHi.toFixed(1)}" x2="${cx + 8}" y2="${yHi.toFixed(1)}" stroke="${ink.strongStroke}" stroke-width="${cfg.lineWidth * 0.8}"/>`);
        svgParts.push(`<line x1="${cx - 8}" y1="${yLo.toFixed(1)}" x2="${cx + 8}" y2="${yLo.toFixed(1)}" stroke="${ink.strongStroke}" stroke-width="${cfg.lineWidth * 0.8}"/>`);
      }
    });
    renderStatsBadge(svgParts, cfg, box, spec.statsLines);
  }

  /* 3. Paired / Repeated-Measures Trajectory Slopeplot */
  function renderPairedSlope(svgParts, spec, cfg, colors, W, H) {
    const groups = spec.groups; // [{ label, mean, ciLow, ciHigh }]
    const rows = spec.rows || [];
    const allV = rows.flat().concat(groups.flatMap(g => [g.ciLow, g.ciHigh]));
    const pad = (Math.max(...allV) - Math.min(...allV)) * 0.08 || 1;
    const yAxis = buildTicks(Math.min(...allV) - pad, Math.max(...allV) + pad, cfg.yMin, cfg.yMax, cfg.yStep, 6);
    const box = { left: 74, top: 66, w: W - 110, h: H - 130 };
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;
    const k = groups.length;
    const getX = j => box.left + ((j + 0.5) / k) * box.w;

    renderFrameAndAxes(svgParts, cfg, box, null, yAxis, groups.map(g => g.label));

    // Individual spaghetti trajectories (up to 75 sampled)
    const step = rows.length > 75 ? Math.ceil(rows.length / 75) : 1;
    for (let i = 0; i < rows.length; i += step) {
      const pts = rows[i].map((v, j) => `${getX(j).toFixed(1)},${mapY(v).toFixed(1)}`).join(' ');
      svgParts.push(`<polyline points="${pts}" fill="none" stroke="${colors[1]}" stroke-opacity="0.22" stroke-width="1.0"/>`);
    }

    // Group mean trajectory + 95% CI
    const meanPts = groups.map((g, j) => `${getX(j).toFixed(1)},${mapY(g.mean).toFixed(1)}`).join(' ');
    svgParts.push(`<polyline points="${meanPts}" fill="none" stroke="${colors[0]}" stroke-width="${cfg.lineWidth * 1.3}"/>`);

    groups.forEach((g, j) => {
      const px = getX(j), py = mapY(g.mean);
      if (Number.isFinite(g.ciLow) && Number.isFinite(g.ciHigh)) {
        svgParts.push(`<line x1="${px}" y1="${mapY(g.ciHigh).toFixed(1)}" x2="${px}" y2="${mapY(g.ciLow).toFixed(1)}" stroke="${colors[0]}" stroke-width="${cfg.lineWidth}"/>`);
      }
      svgParts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${cfg.pointSize * 1.3}" fill="${colors[0]}" stroke="#FFFFFF" stroke-width="1.5"/>`);
    });

    renderStatsBadge(svgParts, cfg, box, spec.statsLines);
  }

  /* 4. Scatter + Regression Line + 95% CI Band */
  function renderScatterReg(svgParts, spec, cfg, colors, W, H) {
    const pairs = spec.pairs;
    const xs = pairs.map(p => p[0]), ys = pairs.map(p => p[1]);
    const xPad = (Math.max(...xs) - Math.min(...xs)) * 0.05 || 1;
    const yPad = (Math.max(...ys) - Math.min(...ys)) * 0.08 || 1;
    const xAxis = buildTicks(Math.min(...xs) - xPad, Math.max(...xs) + xPad, cfg.xMin, cfg.xMax, cfg.xStep, 6);
    const yAxis = buildTicks(Math.min(...ys) - yPad, Math.max(...ys) + yPad, cfg.yMin, cfg.yMax, cfg.yStep, 6);
    const box = { left: 74, top: 66, w: W - 110, h: H - 130 };
    const mapX = v => box.left + ((v - xAxis.min) / (xAxis.max - xAxis.min)) * box.w;
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, xAxis, yAxis);

    // 95% Confidence Band around OLS line
    if (spec.reg) {
      const { slope, intercept } = spec.reg;
      const n = pairs.length;
      const mx = StatsEngine.mean(xs);
      let sxx = 0, sse = 0;
      for (let i = 0; i < n; i++) {
        sxx += (xs[i] - mx) ** 2;
        sse += (ys[i] - (intercept + slope * xs[i])) ** 2;
      }
      const sErr = Math.sqrt(sse / Math.max(1, n - 2));
      const bandSteps = 32;
      const upper = [], lower = [];
      const xStart = Math.max(xAxis.min, Math.min(...xs));
      const xEnd = Math.min(xAxis.max, Math.max(...xs));
      for (let s = 0; s <= bandSteps; s++) {
        const xv = xStart + (s / bandSteps) * (xEnd - xStart);
        const yh = intercept + slope * xv;
        const seFit = sErr * Math.sqrt(1 / n + ((xv - mx) ** 2) / Math.max(1e-9, sxx));
        const ci = 1.98 * seFit;
        upper.push(`${mapX(xv).toFixed(1)},${mapY(Math.min(yAxis.max, yh + ci)).toFixed(1)}`);
        lower.unshift(`${mapX(xv).toFixed(1)},${mapY(Math.max(yAxis.min, yh - ci)).toFixed(1)}`);
      }
      svgParts.push(`<polygon points="${upper.concat(lower).join(' ')}" fill="${colors[0]}" fill-opacity="0.15"/>`);
      svgParts.push(`<line x1="${mapX(xStart).toFixed(1)}" y1="${mapY(intercept + slope * xStart).toFixed(1)}" x2="${mapX(xEnd).toFixed(1)}" y2="${mapY(intercept + slope * xEnd).toFixed(1)}" stroke="${colors[1]}" stroke-width="${cfg.lineWidth * 1.1}"/>`);
    }

    // Points
    for (const [xv, yv] of pairs) {
      if (xv < xAxis.min || xv > xAxis.max || yv < yAxis.min || yv > yAxis.max) continue;
      svgParts.push(`<circle cx="${mapX(xv).toFixed(1)}" cy="${mapY(yv).toFixed(1)}" r="${cfg.pointSize}" fill="${colors[0]}" fill-opacity="0.74" stroke="#FFFFFF" stroke-width="0.7"/>`);
    }

    renderStatsBadge(svgParts, cfg, box, spec.statsLines);
  }

  /* 5. Grouped Contingency / 2x2 Proportion Bar Chart */
  function renderContingencyBar(svgParts, spec, cfg, colors, W, H) {
    const { rows, cols, matrix, rowSums } = spec;
    const yAxis = buildTicks(0, 100, cfg.yMin, cfg.yMax, cfg.yStep || 20, 5);
    const box = { left: 74, top: 66, w: W - 210, h: H - 130 };
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, null, yAxis, rows.map((r, i) => `${r} (n=${rowSums[i]})`));

    const R = rows.length, C = cols.length;
    const groupW = box.w / R;
    const barW = Math.min(44, (groupW * 0.68) / C);

    rows.forEach((_, i) => {
      const startX = box.left + (i + 0.5) * groupW - (C * barW) / 2;
      cols.forEach((_, j) => {
        const pct = rowSums[i] > 0 ? (100 * matrix[i][j]) / rowSums[i] : 0;
        const bx = startX + j * barW;
        const by = mapY(pct);
        const bh = mapY(0) - by;
        svgParts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${(barW - 3).toFixed(1)}" height="${Math.max(1, bh).toFixed(1)}" fill="${colors[j]}" fill-opacity="0.86"/>`);
        svgParts.push(`<text x="${(bx + (barW - 3) / 2).toFixed(1)}" y="${(by - 5).toFixed(1)}" text-anchor="middle" font-family="${esc(cfg.fontFamily)}" font-size="${Math.max(9, cfg.tickSize - 1)}" fill="${esc(cfg.textColor)}">${pct.toFixed(1)}%</text>`);
      });
    });

    // Right-side legend
    const lx = box.left + box.w + 18, ly = box.top + 10;
    if (cfg.legendTitle) {
      svgParts.push(`<text x="${lx}" y="${ly}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.legendSize}" font-weight="700" fill="${esc(cfg.textColor)}">${esc(cfg.legendTitle)}</text>`);
    }
    cols.forEach((cName, j) => {
      const yy = ly + 18 + j * 22;
      svgParts.push(`<rect x="${lx}" y="${yy - 10}" width="13" height="13" fill="${colors[j]}"/>`);
      svgParts.push(`<text x="${lx + 20}" y="${yy}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.legendSize}" fill="${esc(cfg.textColor)}">${esc(cName)}</text>`);
    });

    renderStatsBadge(svgParts, cfg, box, spec.statsLines);
  }

  /* 6. Kaplan-Meier Step Survival Curve + Number at Risk Table */
  function renderKMSurvival(svgParts, spec, cfg, colors, W, H) {
    const { curves, maxTime } = spec;
    const xAxis = buildTicks(0, maxTime, cfg.xMin, cfg.xMax, cfg.xStep, 6);
    const yAxis = buildTicks(0, 1.0, cfg.yMin === '' ? 0 : cfg.yMin, cfg.yMax === '' ? 1.0 : cfg.yMax, cfg.yStep || 0.2, 5);
    const riskRowsH = curves.length * 20 + 28;
    const box = { left: 105, top: 64, w: W - 300, h: H - 140 - riskRowsH };
    const mapX = t => box.left + ((t - xAxis.min) / (xAxis.max - xAxis.min)) * box.w;
    const mapY = s => box.top + box.h - ((s - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, xAxis, yAxis);

    curves.forEach((c, idx) => {
      const col = colors[idx];
      // Build step polyline
      const pts = c.points.filter(p => p.t <= xAxis.max);
      if (!pts.length) return;
      const dPath = [];
      let prevX = mapX(Math.max(xAxis.min, pts[0].t));
      let prevY = mapY(pts[0].s);
      dPath.push(`M ${prevX.toFixed(1)} ${prevY.toFixed(1)}`);

      for (let i = 1; i < pts.length; i++) {
        const cx = mapX(pts[i].t);
        const cy = mapY(pts[i].s);
        dPath.push(`L ${cx.toFixed(1)} ${prevY.toFixed(1)}`);
        dPath.push(`L ${cx.toFixed(1)} ${cy.toFixed(1)}`);
        prevX = cx; prevY = cy;
      }
      // Extend to last observed time in group
      const maxGrpT = Math.min(xAxis.max, Math.max(...c.raw.map(r => r.t)));
      if (mapX(maxGrpT) > prevX) {
        dPath.push(`L ${mapX(maxGrpT).toFixed(1)} ${prevY.toFixed(1)}`);
      }
      svgParts.push(`<path d="${dPath.join(' ')}" fill="none" stroke="${col}" stroke-width="${cfg.lineWidth}"/>`);

      // '+' censoring marks
      for (const ct of c.censorTicks) {
        if (ct.t < xAxis.min || ct.t > xAxis.max) continue;
        const px = mapX(ct.t), py = mapY(ct.s);
        const ms = cfg.pointSize * 0.95;
        svgParts.push(`<line x1="${(px - ms).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + ms).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${col}" stroke-width="1.3"/>`);
        svgParts.push(`<line x1="${px.toFixed(1)}" y1="${(py - ms).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + ms).toFixed(1)}" stroke="${col}" stroke-width="1.3"/>`);
      }
    });

    // Right-side SPSS-style Legend (Line + censored mark)
    const ink = themeInk(cfg);
    const lx = box.left + box.w + 16, ly = box.top + 4;
    const legH = curves.length * 38 + 26;
    svgParts.push(`<rect x="${lx}" y="${ly}" width="${W - lx - 12}" height="${legH}" fill="${esc(cfg.bgColor)}" stroke="${ink.borderStroke}" stroke-width="0.9"/>`);
    svgParts.push(`<text x="${lx + 10}" y="${ly + 17}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.legendSize}" font-weight="700" fill="${esc(cfg.textColor)}">${esc(cfg.legendTitle || 'Survival Groups')}</text>`);

    curves.forEach((c, idx) => {
      const col = colors[idx];
      const by = ly + 35 + idx * 38;
      const medTxt = c.median !== null ? `${c.median.toFixed(1)}` : 'NR';
      svgParts.push(`<line x1="${lx + 10}" y1="${by - 4}" x2="${lx + 28}" y2="${by - 4}" stroke="${col}" stroke-width="${cfg.lineWidth}"/>`);
      svgParts.push(`<text x="${lx + 34}" y="${by}" font-family="${esc(cfg.fontFamily)}" font-size="${Math.max(9, cfg.legendSize - 0.5)}" fill="${esc(cfg.textColor)}">${esc(c.group)} (Med=${medTxt})</text>`);
      // Censored symbol entry
      const cy2 = by + 15;
      svgParts.push(`<line x1="${lx + 15}" y1="${cy2 - 4}" x2="${lx + 23}" y2="${cy2 - 4}" stroke="${col}" stroke-width="1.3"/>`);
      svgParts.push(`<line x1="${lx + 19}" y1="${cy2 - 8}" x2="${lx + 19}" y2="${cy2}" stroke="${col}" stroke-width="1.3"/>`);
      svgParts.push(`<text x="${lx + 34}" y="${cy2}" font-family="${esc(cfg.fontFamily)}" font-size="${Math.max(8.5, cfg.legendSize - 1)}" fill="${ink.mutedText}">${esc(c.group)}-censored</text>`);
    });

    renderStatsBadge(svgParts, cfg, box, spec.statsLines, 'bottom-left');

    // Number at Risk Table below X-axis
    const riskTop = box.top + box.h + 64;
    svgParts.push(`<text x="${box.left - 12}" y="${riskTop}" text-anchor="end" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="700" fill="${esc(cfg.textColor)}">Number at Risk</text>`);
    curves.forEach((c, idx) => {
      const ry = riskTop + 20 + idx * 20;
      const shortLbl = c.group.length > 14 ? c.group.slice(0, 13) + '…' : c.group;
      svgParts.push(`<text x="${box.left - 12}" y="${ry}" text-anchor="end" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="600" fill="${colors[idx]}">${esc(shortLbl)}</text>`);
      for (const xt of xAxis.ticks) {
        const px = mapX(xt);
        const cnt = c.raw.filter(r => r.t >= xt).length;
        svgParts.push(`<text x="${px.toFixed(1)}" y="${ry}" text-anchor="middle" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" fill="${esc(cfg.textColor)}">${cnt}</text>`);
      }
    });
  }

  /* 7. Forest Plot (Cox Adjusted HR / Regression / Risk) */
  function renderForestPlot(svgParts, spec, cfg, colors, W, H) {
    const items = spec.items; // [{ label, est, ciLow, ciHigh, p }]
    const ink = themeInk(cfg);
    const nullVal = spec.nullVal ?? 1.0;
    const maxHi = Math.min(15, Math.max(...items.map(d => d.ciHigh), nullVal * 1.8));
    const minLo = Math.min(...items.map(d => d.ciLow), nullVal * 0.4);
    const xAxis = buildTicks(Math.max(0, minLo - 0.1), maxHi * 1.08, cfg.xMin, cfg.xMax, cfg.xStep, 5);
    const dispLabels = items.map(it => {
      const s = String(it.label || '');
      return s.length > 38 ? s.slice(0, 37) + '…' : s;
    });
    const maxLblLen = Math.max(14, ...dispLabels.map(s => s.length));
    const leftPad = Math.min(255, Math.max(185, Math.round(maxLblLen * (cfg.tickSize * 0.58) + 22)));
    const rightPad = 215;
    const box = { left: leftPad, top: 66, w: Math.max(220, W - leftPad - rightPad), h: Math.max(180, H - 135) };
    const mapX = v => box.left + ((Math.min(xAxis.max, Math.max(xAxis.min, v)) - xAxis.min) / (xAxis.max - xAxis.min)) * box.w;

    renderFrameAndAxes(svgParts, cfg, box, xAxis, null);

    // Null reference vertical dashed line
    const nx = mapX(nullVal);
    svgParts.push(`<line x1="${nx.toFixed(1)}" y1="${box.top}" x2="${nx.toFixed(1)}" y2="${box.top + box.h}" stroke="${ink.strongStroke}" stroke-dasharray="4,4" stroke-width="1.2"/>`);

    const k = items.length;
    items.forEach((it, idx) => {
      const py = box.top + ((idx + 0.5) / k) * box.h;
      const isSig = it.p !== undefined && it.p < 0.05;
      const col = isSig ? colors[0] : colors[1];
      const xLo = mapX(it.ciLow), xHi = mapX(it.ciHigh), xEst = mapX(it.est);

      svgParts.push(`<text x="${box.left - 12}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="600" fill="${esc(cfg.textColor)}">${esc(dispLabels[idx])}</text>`);
      svgParts.push(`<line x1="${xLo.toFixed(1)}" y1="${py.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${col}" stroke-width="${cfg.lineWidth}"/>`);
      svgParts.push(`<line x1="${xLo.toFixed(1)}" y1="${(py - 5).toFixed(1)}" x2="${xLo.toFixed(1)}" y2="${(py + 5).toFixed(1)}" stroke="${col}" stroke-width="1.4"/>`);
      svgParts.push(`<line x1="${xHi.toFixed(1)}" y1="${(py - 5).toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${(py + 5).toFixed(1)}" stroke="${col}" stroke-width="1.4"/>`);
      const sq = cfg.pointSize * 1.45;
      svgParts.push(`<rect x="${(xEst - sq).toFixed(1)}" y="${(py - sq).toFixed(1)}" width="${(sq * 2).toFixed(1)}" height="${(sq * 2).toFixed(1)}" fill="${col}"/>`);

      const pStr = it.p !== undefined ? `, p=${StatsEngine.fmtPPlain(it.p)}` : '';
      const txt = `${it.est.toFixed(2)} (${it.ciLow.toFixed(2)}–${it.ciHigh.toFixed(2)})${pStr}`;
      svgParts.push(`<text x="${box.left + box.w + 12}" y="${(py + 4).toFixed(1)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" fill="${isSig ? col : cfg.textColor}" font-weight="${isSig ? '600' : '400'}">${esc(txt)}</text>`);
    });
  }

  /* 8. Annotated Correlation Matrix Heatmap */
  function renderCorrHeatmap(svgParts, spec, cfg, colors, W, H) {
    const { labels, rMat, pMat } = spec;
    const ink = themeInk(cfg);
    const k = labels.length;
    const size = Math.min(W - 220, H - 140);
    const left = (W - size) / 2 + 20;
    const top = 66;
    const cell = size / k;

    if (cfg.title) {
      svgParts.push(`<text x="${W / 2}" y="30" text-anchor="middle" font-family="${esc(cfg.titleFontFamily)}" font-size="${cfg.titleSize}" font-weight="600" fill="${esc(cfg.textColor)}">${esc(cfg.title)}</text>`);
    }
    if (cfg.subtitle) {
      svgParts.push(`<text x="${W / 2}" y="49" text-anchor="middle" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.labelSize - 1}" fill="${ink.mutedText}">${esc(cfg.subtitle)}</text>`);
    }

    function corrColor(r) {
      // Diverging Loro Piana Sage (-1) <-> Warm Ivory (0) <-> Kummel Terracotta (+1)
      const v = Math.max(-1, Math.min(1, r));
      if (v >= 0) {
        const R = Math.round(250 - v * (250 - 140));
        const G = Math.round(247 - v * (247 - 80));
        const B = Math.round(242 - v * (242 - 53));
        return `rgb(${R},${G},${B})`;
      } else {
        const a = Math.abs(v);
        const R = Math.round(250 - a * (250 - 61));
        const G = Math.round(247 - a * (247 - 96));
        const B = Math.round(242 - a * (242 - 101));
        return `rgb(${R},${G},${B})`;
      }
    }

    for (let i = 0; i < k; i++) {
      const y = top + i * cell;
      svgParts.push(`<text x="${left - 10}" y="${(y + cell / 2 + 4).toFixed(1)}" text-anchor="end" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="600" fill="${esc(cfg.textColor)}">${esc(labels[i])}</text>`);
      for (let j = 0; j < k; j++) {
        const x = left + j * cell;
        const rv = rMat[i][j];
        const pv = pMat[i][j];
        const bg = corrColor(rv);
        // Light ivory cell backgrounds always need dark ink even in Nocturne dark mode!
        const txtCol = Math.abs(rv) > 0.52 ? '#FFFFFF' : '#211B18';
        const stars = (i === j) ? '' : (pv < 0.001 ? '***' : (pv < 0.01 ? '**' : (pv < 0.05 ? '*' : '')));
        svgParts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" fill="${bg}" stroke="${esc(cfg.bgColor)}" stroke-width="1.5"/>`);
        svgParts.push(`<text x="${(x + cell / 2).toFixed(1)}" y="${(y + cell / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="600" fill="${txtCol}">${rv.toFixed(2)}${stars}</text>`);
      }
    }
    labels.forEach((lbl, j) => {
      const x = left + (j + 0.5) * cell;
      const y = top + size + 16;
      svgParts.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(25 ${x.toFixed(1)} ${y.toFixed(1)})" text-anchor="start" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.tickSize}" font-weight="600" fill="${esc(cfg.textColor)}">${esc(lbl)}</text>`);
    });
  }

  /* 9. ROC Curve */
  function renderRocCurve(svgParts, spec, cfg, colors, W, H) {
    const xAxis = buildTicks(0, 1, cfg.xMin === '' ? 0 : cfg.xMin, cfg.xMax === '' ? 1 : cfg.xMax, cfg.xStep || 0.2, 5);
    const yAxis = buildTicks(0, 1, cfg.yMin === '' ? 0 : cfg.yMin, cfg.yMax === '' ? 1 : cfg.yMax, cfg.yStep || 0.2, 5);
    const size = Math.min(W - 180, H - 135);
    const box = { left: (W - size) / 2, top: 66, w: size, h: size };
    const mapX = v => box.left + ((v - xAxis.min) / (xAxis.max - xAxis.min)) * box.w;
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, xAxis, yAxis);

    // Shaded AUC polygon
    const polyPts = [`${mapX(0).toFixed(1)},${mapY(0).toFixed(1)}`]
      .concat(spec.rocPoints.map(p => `${mapX(p.fpr).toFixed(1)},${mapY(p.tpr).toFixed(1)}`))
      .concat([`${mapX(1).toFixed(1)},${mapY(0).toFixed(1)}`]);
    svgParts.push(`<polygon points="${polyPts.join(' ')}" fill="${colors[0]}" fill-opacity="0.14"/>`);

    // Reference diagonal
    svgParts.push(`<line x1="${mapX(0)}" y1="${mapY(0)}" x2="${mapX(1)}" y2="${mapY(1)}" stroke="#8E8279" stroke-dasharray="5,5" stroke-width="1.2"/>`);

    // ROC line
    const linePts = spec.rocPoints.map(p => `${mapX(p.fpr).toFixed(1)},${mapY(p.tpr).toFixed(1)}`).join(' ');
    svgParts.push(`<polyline points="${linePts}" fill="none" stroke="${colors[0]}" stroke-width="${cfg.lineWidth * 1.15}"/>`);

    // Optimal Youden Cutoff Marker
    if (spec.bestPt) {
      const bx = mapX(spec.bestPt.fpr), by = mapY(spec.bestPt.tpr);
      svgParts.push(`<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${cfg.pointSize * 1.4}" fill="${colors[1]}" stroke="#FFFFFF" stroke-width="1.5"/>`);
      svgParts.push(`<text x="${(bx + 10).toFixed(1)}" y="${(by + 14).toFixed(1)}" font-family="${esc(cfg.fontFamily)}" font-size="${cfg.legendSize}" font-weight="600" fill="${colors[1]}">Youden 切點 = ${spec.bestPt.cutoff.toFixed(2)} (Sens ${(spec.bestPt.sens * 100).toFixed(1)}%, Spec ${(spec.bestPt.spec * 100).toFixed(1)}%)</text>`);
    }

    renderStatsBadge(svgParts, cfg, box, spec.statsLines, 'bottom-right');
  }

  /* 10. Sample Size & Power Curve */
  function renderPowerCurve(svgParts, spec, cfg, colors, W, H) {
    const pts = spec.curvePts;
    const xAxis = buildTicks(pts[0].n, pts[pts.length - 1].n, cfg.xMin, cfg.xMax, cfg.xStep, 6);
    const yAxis = buildTicks(0, 1.0, cfg.yMin === '' ? 0 : cfg.yMin, cfg.yMax === '' ? 1.0 : cfg.yMax, cfg.yStep || 0.2, 5);
    const box = { left: 74, top: 66, w: W - 110, h: H - 130 };
    const mapX = v => box.left + ((v - xAxis.min) / (xAxis.max - xAxis.min)) * box.w;
    const mapY = v => box.top + box.h - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * box.h;

    renderFrameAndAxes(svgParts, cfg, box, xAxis, yAxis);

    // Target Power Horizontal Line & Required N Vertical Line
    const ty = mapY(spec.targetPower);
    const rx = mapX(spec.reqN);
    svgParts.push(`<line x1="${box.left}" y1="${ty.toFixed(1)}" x2="${box.left + box.w}" y2="${ty.toFixed(1)}" stroke="${colors[1]}" stroke-dasharray="5,4" stroke-width="1.3"/>`);
    svgParts.push(`<line x1="${rx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${rx.toFixed(1)}" y2="${box.top + box.h}" stroke="${colors[1]}" stroke-dasharray="5,4" stroke-width="1.3"/>`);

    const poly = pts.map(p => `${mapX(p.n).toFixed(1)},${mapY(p.power).toFixed(1)}`).join(' ');
    svgParts.push(`<polyline points="${poly}" fill="none" stroke="${colors[0]}" stroke-width="${cfg.lineWidth * 1.2}"/>`);
    svgParts.push(`<circle cx="${rx.toFixed(1)}" cy="${mapY(spec.achievedPower).toFixed(1)}" r="${cfg.pointSize * 1.4}" fill="${colors[1]}" stroke="#FFFFFF" stroke-width="1.5"/>`);

    renderStatsBadge(svgParts, cfg, box, spec.statsLines, 'bottom-right');
  }

  /* -------------------- Export Vector SVG & 300-DPI PNG -------------------- */
  function downloadSVG(svgString, filename = 'atelier_biostat_figure.svg') {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function svgToPngDataUrl(svgString, scale = 3.0) {
    return new Promise((resolve, reject) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgString, 'image/svg+xml');
      const svgEl = doc.documentElement;
      const w = Number(svgEl.getAttribute('width')) || 780;
      const h = Number(svgEl.getAttribute('height')) || 490;

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = err => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  async function downloadPNG(svgString, filename = 'atelier_biostat_figure_300dpi.png') {
    const dataUrl = await svgToPngDataUrl(svgString, 3.125); // ~300 DPI
    triggerDownload(dataUrl, filename);
  }

  function triggerDownload(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return {
    PALETTES,
    defaultConfig,
    getColors,
    renderSVG,
    downloadSVG,
    downloadPNG,
    svgToPngDataUrl
  };
})();
