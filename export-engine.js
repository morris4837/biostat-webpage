/* ==========================================================================
   ATELIER BIOSTATISTICA — Pure Client-Side DOCX, PDF & ZIP Export Engine
   Zero external CDN dependencies: works offline, on file://, and GitHub Pages.
   Generates valid OOXML .docx (with embedded PNG charts & native Word tables),
   print-ready multi-section PDF dossiers, and multi-file .zip archives.
   ========================================================================== */

const ExportEngine = (() => {
  const te = new TextEncoder();

  /* -------------------- Pure-JS Standard ZIP Builder (STORE, CRC-32, UTF-8) -------------------- */
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function toBytes(content) {
    if (content instanceof Uint8Array) return content;
    if (content instanceof ArrayBuffer) return new Uint8Array(content);
    return te.encode(String(content ?? ''));
  }

  function dataUrlToUint8Array(dataUrl) {
    const idx = dataUrl.indexOf(',');
    if (idx === -1) return new Uint8Array(0);
    const bin = atob(dataUrl.slice(idx + 1));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function dosDateTime(date = new Date()) {
    const yr = Math.max(1980, date.getFullYear()) - 1980;
    const dosDate = (yr << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    return { dosDate, dosTime };
  }

  /**
   * Build a valid ZIP Uint8Array from [{ name: 'path/file.ext', data: string | Uint8Array }]
   */
  function buildZipBytes(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const { dosDate, dosTime } = dosDateTime();

    for (const entry of entries) {
      const nameBytes = te.encode(entry.name.replace(/^\/+/, ''));
      const dataBytes = toBytes(entry.data);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);          // version needed: 2.0
      lhv.setUint16(6, 0x0800, true);      // UTF-8 filename flag
      lhv.setUint16(8, 0, true);           // compression: 0 (STORE)
      lhv.setUint16(10, dosTime, true);
      lhv.setUint16(12, dosDate, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, dataBytes);

      // Central Directory Header (46 bytes + name)
      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);          // version made by
      chv.setUint16(6, 20, true);          // version needed
      chv.setUint16(8, 0x0800, true);      // UTF-8 filename flag
      chv.setUint16(10, 0, true);          // compression: STORE
      chv.setUint16(12, dosTime, true);
      chv.setUint16(14, dosDate, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, size, true);
      chv.setUint32(24, size, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + dataBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    centralParts.forEach(p => { centralSize += p.length; });

    // End of Central Directory Record (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralOffset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of localParts) { out.set(p, pos); pos += p.length; }
    for (const p of centralParts) { out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return out;
  }

  /* -------------------- XML & HTML Sanitization Helpers -------------------- */
  function xmlEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function htmlEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeFilename(name, fallback = 'report') {
    const cleaned = String(name || '')
      .replace(/[\\/:*?"<>|\r\n]+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48);
    return cleaned || fallback;
  }

  function cleanTablesHtmlForExport(rawHtml) {
    if (!rawHtml) return '';
    const div = document.createElement('div');
    div.innerHTML = rawHtml;
    div.querySelectorAll('select').forEach(sel => {
      const span = document.createElement('span');
      span.textContent = sel.options[sel.selectedIndex]?.text || sel.value || '';
      sel.replaceWith(span);
    });
    div.querySelectorAll('button, .term-help, .type-manual-tag, .quick-copy-card, .no-print').forEach(el => el.remove());
    return div.innerHTML;
  }

  function getPngDimensions(pngBytes) {
    // PNG IHDR chunk starts at byte 16 (4-byte width, 4-byte height big-endian)
    if (pngBytes.length >= 24 && pngBytes[0] === 0x89 && pngBytes[1] === 0x50) {
      const dv = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
      const w = dv.getUint32(16, false);
      const h = dv.getUint32(20, false);
      if (w > 0 && h > 0) return { w, h };
    }
    return { w: 780, h: 490 };
  }

  /* -------------------- Native OOXML (.docx) Paragraph & Table Builders -------------------- */
  function wParagraph(text, opts = {}) {
    const {
      bold = false,
      italic = false,
      size = 21,        // half-points: 21 = 10.5pt
      color = '231F1D',
      align = 'left',
      spaceBefore = 60,
      spaceAfter = 100,
      shading = null,
      leftBorder = null,
      bottomBorder = null,
      keepNext = false,
      pageBreakBefore = false
    } = opts;

    let pBdr = '';
    if (leftBorder || bottomBorder) {
      pBdr = '<w:pBdr>';
      if (leftBorder) pBdr += `<w:left w:val="single" w:sz="18" w:space="10" w:color="${leftBorder}"/>`;
      if (bottomBorder) pBdr += `<w:bottom w:val="single" w:sz="12" w:space="6" w:color="${bottomBorder}"/>`;
      pBdr += '</w:pBdr>';
    }
    const shd = shading ? `<w:shd w:val="clear" w:color="auto" w:fill="${shading}"/>` : '';
    const jc = align !== 'left' ? `<w:jc w:val="${align}"/>` : '';
    const kn = keepNext ? '<w:keepNext/>' : '';
    const pbb = pageBreakBefore ? '<w:pageBreakBefore/>' : '';
    const ind = leftBorder ? '<w:ind w:left="140" w:right="120"/>' : '';

    const rPr = `<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
    const lines = String(text ?? '').split(/\r?\n/);
    const runs = lines.map((ln, idx) =>
      `<w:r>${rPr}${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${xmlEsc(ln)}</w:t></w:r>`
    ).join('');

    return `<w:p><w:pPr>${pbb}${kn}${pBdr}${shd}${ind}<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="300" w:lineRule="auto"/>${jc}</w:pPr>${runs}</w:p>`;
  }

  function wDrawingImage(rId, docPrId, pngBytes, title = 'Chart') {
    const { w, h } = getPngDimensions(pngBytes);
    // Max width 6.1 inches = 5577840 EMU, max height 4.6 inches = 4206240 EMU
    const maxW = 5577840;
    const maxH = 4206240;
    let cx = maxW;
    let cy = Math.round(cx * (h / w));
    if (cy > maxH) {
      cy = maxH;
      cx = Math.round(cy * (w / h));
    }

    return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docPrId}" name="${xmlEsc(title)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${xmlEsc(title)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }

  function htmlTableToWordXml(tblEl) {
    const trs = [...tblEl.querySelectorAll('tr')];
    if (!trs.length) return '';

    const colCount = Math.max(...trs.map(tr => tr.children.length), 1);
    const totalW = 9072; // ~6.3 inches in dxa
    const colW = Math.floor(totalW / colCount);
    const gridXml = `<w:tblGrid>${Array.from({ length: colCount }, () => `<w:gridCol w:w="${colW}"/>`).join('')}</w:tblGrid>`;

    const rowsXml = trs.map((tr, rIdx) => {
      const isHead = tr.closest('thead') !== null || rIdx === 0;
      const isLast = !isHead && rIdx === trs.length - 1;
      const cells = [...tr.children];

      const cellsXml = cells.map(cell => {
        const text = (cell.textContent || '').replace(/\s+/g, ' ').trim();
        const isRight = cell.classList.contains('num-right');
        const isSig = Boolean(cell.querySelector('.sig-val'));
        const fill = isHead ? 'F3EDE3' : (rIdx % 2 === 0 ? 'FAF8F5' : 'FFFFFF');

        const topBdr = isHead ? '<w:top w:val="single" w:sz="12" w:space="0" w:color="231F1D"/>' : '<w:top w:val="none"/>';
        const botBdr = isHead
          ? '<w:bottom w:val="single" w:sz="8" w:space="0" w:color="231F1D"/>'
          : (isLast
              ? '<w:bottom w:val="single" w:sz="12" w:space="0" w:color="231F1D"/>'
              : '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="E2D9CC"/>');

        const tcPr = `<w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:tcBorders>${topBdr}<w:left w:val="none"/>${botBdr}<w:right w:val="none"/></w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:tcMar><w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>`;
        const rPr = `<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei"/>${(isHead || isSig) ? '<w:b/>' : ''}<w:color w:val="${isSig ? '8C5035' : '231F1D'}"/><w:sz w:val="${isHead ? 18 : 18}"/><w:szCs w:val="18"/></w:rPr>`;
        const jc = isRight ? '<w:jc w:val="right"/>' : '<w:jc w:val="left"/>';
        return `<w:tc>${tcPr}<w:p><w:pPr><w:spacing w:before="20" w:after="20"/>${jc}</w:pPr><w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p></w:tc>`;
      }).join('');

      return `<w:tr>${isHead ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cellsXml}</w:tr>`;
    }).join('');

    return `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="autofit"/><w:tblBorders><w:top w:val="single" w:sz="12" w:space="0" w:color="231F1D"/><w:bottom w:val="single" w:sz="12" w:space="0" w:color="231F1D"/><w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2D9CC"/></w:tblBorders></w:tblPr>${gridXml}${rowsXml}</w:tbl>${wParagraph('', { spaceBefore: 0, spaceAfter: 80 })}`;
  }

  function extractReportBodyBlocksToWordXml(rawTablesHtml) {
    const cleaned = cleanTablesHtmlForExport(rawTablesHtml);
    if (!cleaned) return '';
    const container = document.createElement('div');
    container.innerHTML = cleaned;
    const out = [];

    // Walk meaningful elements in document order: advisor-box, kpi-grid, h4, table, footnote-note
    const walk = node => {
      if (node.nodeType !== 1) return;
      const cls = node.classList;
      if (cls.contains('advisor-box')) {
        const title = node.querySelector('.advisor-title')?.textContent?.replace(/\s+/g, ' ').trim() || '統計診斷與方法理由';
        const txt = node.querySelector('.advisor-text')?.textContent?.replace(/\s+/g, ' ').trim() || node.textContent.replace(/\s+/g, ' ').trim();
        out.push(wParagraph(`${title}\n${txt}`, {
          size: 19, color: '2B231E', shading: 'F3EDE3', leftBorder: '8C5035', spaceBefore: 80, spaceAfter: 120
        }));
        return;
      }
      if (cls.contains('kpi-grid')) {
        const tiles = [...node.querySelectorAll('.kpi-tile')];
        if (tiles.length) {
          const fakeTbl = document.createElement('table');
          const thead = document.createElement('thead');
          const trH = document.createElement('tr');
          const tbody = document.createElement('tbody');
          const trV = document.createElement('tr');
          tiles.forEach(tile => {
            const lbl = tile.querySelector('.kpi-label')?.textContent?.trim() || '';
            const val = tile.querySelector('.kpi-value')?.textContent?.trim() || '';
            const sub = tile.querySelector('.kpi-sub')?.textContent?.trim() || '';
            const th = document.createElement('th');
            th.textContent = lbl;
            const td = document.createElement('td');
            td.textContent = sub ? `${val} (${sub})` : val;
            trH.appendChild(th);
            trV.appendChild(td);
          });
          thead.appendChild(trH);
          tbody.appendChild(trV);
          fakeTbl.appendChild(thead);
          fakeTbl.appendChild(tbody);
          out.push(htmlTableToWordXml(fakeTbl));
        }
        return;
      }
      if (node.tagName === 'H4') {
        const txt = node.textContent.replace(/\s+/g, ' ').trim();
        if (txt) out.push(wParagraph(txt, { bold: true, size: 22, color: '8C5035', spaceBefore: 140, spaceAfter: 60, keepNext: true }));
        return;
      }
      if (node.tagName === 'TABLE') {
        out.push(htmlTableToWordXml(node));
        return;
      }
      if (cls.contains('footnote-note')) {
        const txt = node.textContent.replace(/\s+/g, ' ').trim();
        if (txt) out.push(wParagraph(txt, { italic: true, size: 18, color: '685C53', spaceBefore: 40, spaceAfter: 100 }));
        return;
      }
      [...node.children].forEach(walk);
    };

    [...container.children].forEach(walk);
    return out.join('\n');
  }

  /* -------------------- Build Authentic .docx Blob -------------------- */
  async function buildDocxBlob(items, dossierTitle = 'ATELIER BIOSTATISTICA — 臨床生物統計分析典藏報告') {
    const mediaEntries = [];
    const relEntries = [];
    const bodyXmlParts = [];
    let relIdx = 2; // rId1 reserved for styles.xml
    let docPrId = 1;

    // Cover / Document Header
    bodyXmlParts.push(wParagraph('ATELIER BIOSTATISTICA', {
      bold: true, size: 36, color: '231F1D', align: 'center', spaceBefore: 40, spaceAfter: 40
    }));
    bodyXmlParts.push(wParagraph(dossierTitle, {
      bold: false, size: 22, color: '8C5035', align: 'center', spaceBefore: 0, spaceAfter: 80, bottomBorder: '8C5035'
    }));
    bodyXmlParts.push(wParagraph(
      `匯出時間：${new Date().toLocaleString('zh-TW', { hour12: false })}　｜　收錄報告數：共 ${items.length} 篇`,
      { size: 19, color: '685C53', align: 'center', spaceBefore: 60, spaceAfter: 160 }
    ));

    // Table of Contents Summary when exporting multiple reports
    if (items.length > 1) {
      bodyXmlParts.push(wParagraph('報告目錄總覽 (Contents Overview)', {
        bold: true, size: 23, color: '8C5035', spaceBefore: 80, spaceAfter: 60, keepNext: true
      }));
      const tocLines = items.map((it, idx) =>
        `${String(idx + 1).padStart(2, '0')}. ${it.moduleTitle}（${it.datasetName || '未命名資料集'} · ${it.timestamp || ''}）`
      ).join('\n');
      bodyXmlParts.push(wParagraph(tocLines, {
        size: 19, color: '2B231E', shading: 'FAF6F0', leftBorder: 'C49066', spaceBefore: 40, spaceAfter: 160
      }));
    }

    // Individual Report Sections (each clearly separated with page break for 2nd+ reports)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const sectionLabel = `REPORT ${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}　·　${it.timestamp || ''}`;

      bodyXmlParts.push(wParagraph(sectionLabel, {
        bold: true, size: 18, color: '8C5035',
        spaceBefore: i === 0 ? 120 : 40, spaceAfter: 40,
        keepNext: true,
        pageBreakBefore: i > 0
      }));

      bodyXmlParts.push(wParagraph(it.moduleTitle || `分析報告 #${i + 1}`, {
        bold: true, size: 30, color: '231F1D',
        spaceBefore: 0, spaceAfter: 60,
        bottomBorder: 'C49066', keepNext: true
      }));

      bodyXmlParts.push(wParagraph(
        `資料來源：${it.datasetName || '未命名資料集'}${it.subtitle ? `　｜　${it.subtitle}` : ''}`,
        { italic: true, size: 19, color: '685C53', spaceBefore: 40, spaceAfter: 120 }
      ));

      // Embedded PNG Chart (converted from SVG if needed)
      let pngDataUrl = it.pythonPngUrl || null;
      if (!pngDataUrl && it.chartSvg && typeof ChartStudio !== 'undefined') {
        try {
          pngDataUrl = await ChartStudio.svgToPngDataUrl(it.chartSvg, 2.5);
        } catch (_) {
          pngDataUrl = null;
        }
      }
      if (pngDataUrl) {
        const pngBytes = dataUrlToUint8Array(pngDataUrl);
        if (pngBytes.length > 0) {
          const rId = `rId${relIdx++}`;
          const mediaName = `media/chart_${i + 1}.png`;
          mediaEntries.push({ name: `word/${mediaName}`, data: pngBytes });
          relEntries.push(`<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${mediaName}"/>`);
          bodyXmlParts.push(wDrawingImage(rId, docPrId++, pngBytes, `Figure_${i + 1}`));
        }
      }

      // Structured Tables, Diagnostic Boxes, KPIs, Footnotes
      const tablesXml = extractReportBodyBlocksToWordXml(it.tablesHtml);
      if (tablesXml) bodyXmlParts.push(tablesXml);

      // Clinical Conclusion / Researcher Note
      if (it.interpretation) {
        bodyXmlParts.push(wParagraph(`統計結論與臨床解讀：\n${it.interpretation}`, {
          size: 20, color: '231F1D', shading: 'F3EDE3', leftBorder: '8C5035', spaceBefore: 100, spaceAfter: 100
        }));
      }
      if (it.interpretationEn) {
        bodyXmlParts.push(wParagraph(`English APA Results:\n${it.interpretationEn}`, {
          italic: true, size: 19, color: '3D3530', shading: 'F7F5F2', leftBorder: '3D5645', spaceBefore: 60, spaceAfter: 140
        }));
      }
    }

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyXmlParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei"/>
        <w:sz w:val="21"/>
        <w:szCs w:val="21"/>
        <w:color w:val="231F1D"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

    const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${relEntries.join('\n  ')}
</Relationships>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

    const zipEntries = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'word/document.xml', data: documentXml },
      { name: 'word/styles.xml', data: stylesXml },
      { name: 'word/_rels/document.xml.rels', data: docRelsXml },
      ...mediaEntries
    ];

    const bytes = buildZipBytes(zipEntries);
    return new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  /* -------------------- Print-Ready Multi-Report HTML / PDF Document -------------------- */
  async function buildPrintableHTML(items, opts = {}) {
    const {
      forWordLegacy = false,
      title = 'ATELIER BIOSTATISTICA — 生物統計分析典藏報告'
    } = opts;

    const tocHtml = items.length > 1
      ? `<div class="dossier-toc">
          <div class="toc-title">收錄報告目錄（共 ${items.length} 篇）</div>
          <ol class="toc-list">
            ${items.map((it, i) => `<li><strong>${htmlEsc(it.moduleTitle)}</strong> <span class="toc-meta">— ${htmlEsc(it.datasetName || '')}（${htmlEsc(it.timestamp || '')}）</span></li>`).join('')}
          </ol>
        </div>`
      : '';

    const sections = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let imgTag = '';
      if (it.pythonPngUrl) {
        imgTag = `<div class="chart-wrap"><img src="${it.pythonPngUrl}" style="max-width:640px; width:100%; height:auto;" /></div>`;
      } else if (it.chartSvg) {
        if (forWordLegacy) {
          const pngUrl = await ChartStudio.svgToPngDataUrl(it.chartSvg, 2.5);
          imgTag = `<div class="chart-wrap"><img src="${pngUrl}" width="600" style="max-width:600px; height:auto;" /></div>`;
        } else {
          imgTag = `<div class="chart-wrap">${it.chartSvg}</div>`;
        }
      }

      const cleanedTables = cleanTablesHtmlForExport(it.tablesHtml);
      sections.push(`
        <section class="report-section ${i > 0 ? 'report-page-break' : ''}">
          <div class="report-banner">
            <span class="report-badge">REPORT ${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}</span>
            <span class="report-time">${htmlEsc(it.timestamp || '')}</span>
          </div>
          <h2 class="report-heading">${htmlEsc(it.moduleTitle)}</h2>
          <div class="report-sub">資料來源：<strong>${htmlEsc(it.datasetName || '未命名資料集')}</strong>${it.subtitle ? ` &nbsp;|&nbsp; ${htmlEsc(it.subtitle)}` : ''}</div>
          ${imgTag}
          <div class="report-tables">${cleanedTables}</div>
          ${it.interpretation ? `<div class="conclusion-box"><strong>統計結論與臨床解讀：</strong>${htmlEsc(it.interpretation)}</div>` : ''}
          ${it.interpretationEn ? `<div class="conclusion-box en-box"><strong>English APA Results:</strong> ${htmlEsc(it.interpretationEn)}</div>` : ''}
        </section>
      `);
    }

    return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <title>${htmlEsc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Microsoft JhengHei', 'Noto Sans TC', Arial, sans-serif; color: #231F1D; background: #FAF7F2; max-width: 960px; margin: 0 auto; padding: 34px; line-height: 1.65; }
    .dossier-header { text-align: center; border-bottom: 2px solid #8C5035; padding-bottom: 16px; margin-bottom: 24px; }
    .dossier-header h1 { font-family: 'Georgia', 'Noto Serif TC', serif; letter-spacing: 3px; margin: 0 0 6px; font-size: 26px; color: #231F1D; }
    .dossier-header .sub { font-size: 13px; color: #8C5035; letter-spacing: 2px; text-transform: uppercase; }
    .dossier-header .meta { font-size: 12.5px; color: #6E635B; margin-top: 8px; }
    .dossier-toc { background: #F3EDE3; border: 1px solid #D5C9B8; border-left: 4px solid #8C5035; padding: 14px 20px; margin-bottom: 28px; }
    .toc-title { font-weight: 700; color: #8C5035; font-size: 13.5px; margin-bottom: 8px; letter-spacing: 0.08em; }
    .toc-list { margin: 0; padding-left: 20px; font-size: 13px; }
    .toc-list li { margin-bottom: 4px; }
    .toc-meta { color: #6E635B; font-size: 12px; }
    .report-section { margin-bottom: 38px; padding: 24px 26px; background: #FFFFFF; border: 1px solid #DFD5C6; border-top: 3px solid #8C5035; }
    .report-banner { display: flex; justify-content: space-between; align-items: center; font-size: 11px; letter-spacing: 1.8px; color: #8C5035; text-transform: uppercase; margin-bottom: 6px; font-weight: 700; }
    .report-time { color: #6E635B; font-weight: 500; }
    .report-heading { font-family: 'Georgia', 'Noto Serif TC', serif; font-size: 22px; color: #231F1D; margin: 4px 0 6px; }
    .report-sub { font-size: 13px; color: #6E635B; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #EAE1D3; }
    .chart-wrap { text-align: center; margin: 14px 0 18px; }
    .chart-wrap svg { max-width: 100%; height: auto; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12.5px; background: #FFFFFF; }
    th { background: #F3EDE3; color: #231F1D; padding: 8px 10px; border-top: 1.5px solid #231F1D; border-bottom: 1px solid #231F1D; text-align: left; }
    td { padding: 7px 10px; border-bottom: 1px solid #EAE1D3; }
    tbody tr:last-child td { border-bottom: 1.5px solid #231F1D; }
    .num-right { text-align: right; }
    .sig-val { color: #8C5035; font-weight: bold; }
    .lp-card-title { font-size: 15px; font-weight: bold; margin: 10px 0 6px; color: #8C5035; }
    .advisor-box { background: #F3EDE3; border-left: 3px solid #8C5035; padding: 10px 14px; margin: 10px 0; font-size: 13px; }
    .advisor-title { font-weight: 700; margin-bottom: 4px; color: #231F1D; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 12px 0; }
    .kpi-tile { border: 1px solid #DFD5C6; background: #FAF7F2; padding: 10px 12px; }
    .kpi-label { font-size: 11px; color: #6E635B; font-weight: 700; }
    .kpi-value { font-size: 18px; font-weight: 700; color: #231F1D; margin: 3px 0; }
    .kpi-sub { font-size: 11px; color: #6E635B; }
    .footnote-note { font-size: 12px; color: #6E635B; font-style: italic; margin-top: 8px; }
    .badge { font-weight: bold; color: #8C5035; }
    .conclusion-box { background: #F3EDE3; border-left: 3.5px solid #8C5035; padding: 12px 16px; margin-top: 14px; font-size: 13px; }
    .en-box { background: #F5F7F5; border-left-color: #3D5645; font-style: italic; }
    @media print {
      body { background: #FFFFFF; padding: 10px; max-width: 100%; }
      .report-section { border: none; border-top: 2px solid #8C5035; padding: 14px 4px; margin-bottom: 20px; }
      .report-page-break { page-break-before: always; break-before: page; }
      .chart-wrap, table, .conclusion-box { page-break-inside: avoid; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="dossier-header">
    <h1>ATELIER BIOSTATISTICA</h1>
    <div class="sub">Clinical Biostatistics &amp; Research Dossier</div>
    <div class="meta">匯出時間：${new Date().toLocaleString('zh-TW', { hour12: false })} &nbsp;·&nbsp; 共收錄 ${items.length} 篇分析報告</div>
  </div>
  ${tocHtml}
  ${sections.join('\n')}
</body>
</html>`;
  }

  /* -------------------- Build Multi-File ZIP Bundle (Each Report Standalone!) -------------------- */
  async function buildZipBundleBlob(items) {
    const entries = [];
    const manifestRows = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const num = String(i + 1).padStart(2, '0');
      const slug = sanitizeFilename(it.moduleTitle, `report_${num}`);
      const baseName = `${num}_${slug}`;

      // 1. Standalone editable Word (.docx)
      const docxBlob = await buildDocxBlob([it], `${it.moduleTitle || baseName}`);
      const docxBytes = new Uint8Array(await docxBlob.arrayBuffer());
      entries.push({ name: `Word_DOCX/${baseName}.docx`, data: docxBytes });

      // 2. Standalone viewable / printable HTML (for direct reading or PDF print)
      const singleHtml = await buildPrintableHTML([it], { title: it.moduleTitle || baseName });
      entries.push({ name: `HTML_Reports/${baseName}.html`, data: singleHtml });

      // 3. Standalone Vector SVG or PNG figure if present
      let chartLink = '—';
      if (it.chartSvg) {
        entries.push({ name: `Figures/${baseName}.svg`, data: it.chartSvg });
        chartLink = `Figures/${baseName}.svg`;
      } else if (it.pythonPngUrl) {
        entries.push({ name: `Figures/${baseName}.png`, data: dataUrlToUint8Array(it.pythonPngUrl) });
        chartLink = `Figures/${baseName}.png`;
      }

      manifestRows.push(`
        <tr>
          <td>${num}</td>
          <td><strong>${htmlEsc(it.moduleTitle)}</strong><br/><span style="font-size:12px;color:#6E635B;">${htmlEsc(it.datasetName || '')} · ${htmlEsc(it.timestamp || '')}</span></td>
          <td><a href="Word_DOCX/${encodeURIComponent(baseName)}.docx">Word (.docx)</a></td>
          <td><a href="HTML_Reports/${encodeURIComponent(baseName)}.html">網頁 / 列印 PDF (.html)</a></td>
          <td>${chartLink !== '—' ? `<a href="${chartLink}">圖檔</a>` : '—'}</td>
        </tr>`);
    }

    // 4. Master Index HTML at ZIP root
    const indexHtml = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <title>ATELIER BIOSTATISTICA — 批次匯出報告總目錄</title>
  <style>
    body { font-family: 'Microsoft JhengHei', 'Noto Sans TC', sans-serif; max-width: 920px; margin: 36px auto; padding: 0 24px; color: #231F1D; background: #FAF7F2; }
    h1 { font-family: Georgia, serif; border-bottom: 2px solid #8C5035; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; background: #FFF; margin-top: 16px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #DFD5C6; text-align: left; }
    th { background: #F3EDE3; border-top: 1.5px solid #231F1D; border-bottom: 1px solid #231F1D; }
    a { color: #8C5035; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <h1>ATELIER BIOSTATISTICA — 批次匯出報告總目錄</h1>
  <p style="color:#6E635B;">匯出時間：${new Date().toLocaleString('zh-TW', { hour12: false })} ｜ 共打包 <strong>${items.length}</strong> 篇獨立報告（每篇皆含 Word .docx、可列印 HTML 與高解析圖檔）。</p>
  <table>
    <thead><tr><th>編號</th><th>報告名稱與資料來源</th><th>Word 編輯檔</th><th>閱讀 / 列印 PDF</th><th>獨立圖檔</th></tr></thead>
    <tbody>${manifestRows.join('')}</tbody>
  </table>
</body>
</html>`;

    entries.unshift({ name: '00_報告總目錄_Index.html', data: indexHtml });
    const bytes = buildZipBytes(entries);
    return new Blob([bytes], { type: 'application/zip' });
  }

  return {
    buildDocxBlob,
    buildPrintableHTML,
    buildZipBundleBlob,
    sanitizeFilename
  };
})();
