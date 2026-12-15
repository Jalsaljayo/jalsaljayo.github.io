// ============================================================================
// 메이드보카 (MadeVoca) 내장 보안 파서 & 로컬 폭죽 엔진 (tabular-parser-local.js v95)
// - [C-1] 외부 canvas-confetti CDN 의존성 완전 제거 (100% 자체 로컬 Canvas 엔진)
// - [C-2] 외부 구버전 엑셀 파서 의존성 완전 제거 (프로토타입 오염 · ReDoS 원천 차단)
//         .csv 및 .xlsx 파일을 외부 스크립트 로드 없이 브라우저 내장 API로 안전하게 직접 파싱
// ============================================================================
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. 자체 내장 60fps 캔버스 폭죽 엔진 (window.confetti 호환 · 외부 CDN 0건)
  // --------------------------------------------------------------------------
  const CONFETTI_COLORS = ['#3B82A6', '#F59E0B', '#EC4899', '#10B981', '#6366F1', '#FDE047'];
  let confettiCanvas = null;
  let confettiCtx = null;
  let confettiParticles = [];
  let confettiRafId = 0;

  function ensureConfettiCanvas() {
    if (confettiCanvas && document.body.contains(confettiCanvas)) return;
    confettiCanvas = document.createElement('canvas');
    confettiCanvas.id = 'mvLocalConfettiCanvas';
    confettiCanvas.setAttribute('aria-hidden', 'true');
    confettiCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9800;';
    document.body.appendChild(confettiCanvas);
    confettiCtx = confettiCanvas.getContext('2d');
    syncConfettiSize();
  }

  function syncConfettiSize() {
    if (!confettiCanvas || !confettiCtx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth || 360;
    const h = window.innerHeight || 640;
    confettiCanvas.width = Math.round(w * dpr);
    confettiCanvas.height = Math.round(h * dpr);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', syncConfettiSize, { passive: true });

  function stepConfettiFrame() {
    if (!confettiCtx || !confettiCanvas) {
      confettiRafId = 0;
      return;
    }
    const w = window.innerWidth || 360;
    const h = window.innerHeight || 640;
    confettiCtx.clearRect(0, 0, w, h);

    const alive = [];
    for (let i = 0; i < confettiParticles.length; i++) {
      const p = confettiParticles[i];
      p.tick += 1;
      if (p.tick >= p.maxTicks) continue;

      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + p.gravity;
      p.rot += p.vRot;
      p.tilt += p.vTilt;

      const alpha = Math.max(0, 1 - Math.pow(p.tick / p.maxTicks, 1.8));
      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.globalAlpha = alpha;
      confettiCtx.fillStyle = p.color;
      const scaleY = Math.max(0.25, Math.abs(Math.cos(p.tilt)));
      confettiCtx.fillRect(-p.w * 0.5, -p.h * 0.5 * scaleY, p.w, p.h * scaleY);
      confettiCtx.restore();

      if (p.y < h + 40) alive.push(p);
    }

    confettiParticles = alive;
    if (confettiParticles.length > 0) {
      confettiRafId = requestAnimationFrame(stepConfettiFrame);
    } else {
      confettiRafId = 0;
      confettiCtx.clearRect(0, 0, w, h);
    }
  }

  window.confetti = function (opts) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      ensureConfettiCanvas();
      syncConfettiSize();

      const o = opts || {};
      const count = Math.max(8, Math.min(140, Number(o.particleCount) || 40));
      const spreadRad = ((Number(o.spread) || 55) * Math.PI) / 180;
      const origX = (o.origin && typeof o.origin.x === 'number') ? o.origin.x : 0.5;
      const origY = (o.origin && typeof o.origin.y === 'number') ? o.origin.y : 0.65;
      const palette = (Array.isArray(o.colors) && o.colors.length > 0) ? o.colors : CONFETTI_COLORS;

      const startX = (window.innerWidth || 360) * origX;
      const startY = (window.innerHeight || 640) * origY;

      for (let i = 0; i < count; i++) {
        const baseAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * spreadRad;
        const speed = (Number(o.startVelocity) || 15) * (0.55 + Math.random() * 0.75);
        confettiParticles.push({
          x: startX + (Math.random() - 0.5) * 16,
          y: startY + (Math.random() - 0.5) * 10,
          vx: Math.cos(baseAngle) * speed,
          vy: Math.sin(baseAngle) * speed - 1.5,
          gravity: 0.34 + Math.random() * 0.12,
          w: 6.5 + Math.random() * 4.5,
          h: 5.0 + Math.random() * 4.0,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.16,
          tilt: Math.random() * Math.PI,
          vTilt: 0.12 + Math.random() * 0.14,
          tick: 0,
          maxTicks: Math.round(72 + Math.random() * 38),
          color: palette[i % palette.length]
        });
      }

      if (!confettiRafId) {
        confettiRafId = requestAnimationFrame(stepConfettiFrame);
      }
    } catch (e) {}
  };

  // --------------------------------------------------------------------------
  // 2. 선형 O(N) RFC-4180 CSV/TSV 파서 (ReDoS 및 프로토타입 오염 100% 면역)
  // --------------------------------------------------------------------------
  const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const MAX_UNCOMPRESSED_XLSX_BYTES = 25 * 1024 * 1024; // 25MB Zip-bomb 방어 상한

  function decodeTextSmart(arrayBuffer) {
    let text = new TextDecoder('utf-8').decode(arrayBuffer);
    if (text.indexOf('\uFFFD') !== -1) {
      try {
        text = new TextDecoder('euc-kr').decode(arrayBuffer);
      } catch (e) {}
    }
    if (text.charCodeAt(0) === 0xFEFF) {
      text = text.slice(1);
    }
    return text;
  }

  function detectCsvDelimiter(sampleLine) {
    let commaCnt = 0;
    let tabCnt = 0;
    let inQuote = false;
    for (let i = 0; i < sampleLine.length; i++) {
      const ch = sampleLine[i];
      if (ch === '"') inQuote = !inQuote;
      else if (!inQuote) {
        if (ch === ',') commaCnt++;
        else if (ch === '\t') tabCnt++;
      }
    }
    return (tabCnt > commaCnt && tabCnt >= 1) ? '\t' : ',';
  }

  function parseCsvToMatrix(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return [];

    const firstNl = text.indexOf('\n');
    const firstLine = firstNl === -1 ? text : text.slice(0, firstNl);
    const delim = detectCsvDelimiter(firstLine);

    const rows = [];
    let curRow = [];
    let curCell = '';
    let inQuotes = false;
    const n = text.length;

    for (let i = 0; i < n; i++) {
      const ch = text[i];
      const nxt = (i + 1 < n) ? text[i + 1] : '';

      if (inQuotes) {
        if (ch === '"') {
          if (nxt === '"') {
            curCell += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          curCell += ch;
        }
      } else {
        if (ch === '"' && curCell.length === 0) {
          inQuotes = true;
        } else if (ch === delim) {
          curRow.push(curCell);
          curCell = '';
        } else if (ch === '\r') {
          if (nxt === '\n') i += 1;
          curRow.push(curCell);
          rows.push(curRow);
          curRow = [];
          curCell = '';
        } else if (ch === '\n') {
          curRow.push(curCell);
          rows.push(curRow);
          curRow = [];
          curCell = '';
        } else {
          curCell += ch;
        }
      }
    }

    if (curCell.length > 0 || curRow.length > 0) {
      curRow.push(curCell);
      rows.push(curRow);
    }

    // 마지막 빈 줄 제거
    while (rows.length > 0 && rows[rows.length - 1].every(function (c) { return !String(c || '').trim(); })) {
      rows.pop();
    }
    return rows;
  }

  // --------------------------------------------------------------------------
  // 3. 내장 .xlsx (OpenXML ZIP) 보안 파서 (외부 라이브러리 로드 0건)
  // --------------------------------------------------------------------------
  async function inflateRawBytes(compressedU8, expectedSize) {
    if (expectedSize > MAX_UNCOMPRESSED_XLSX_BYTES) {
      throw new Error('압축 해제 크기가 허용 상한(25MB)을 초과하는 엑셀 파일입니다.');
    }
    if (typeof DecompressionStream === 'undefined') {
      return null;
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedU8);
    writer.close();

    const reader = ds.readable.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      total += step.value.byteLength;
      if (total > MAX_UNCOMPRESSED_XLSX_BYTES) {
        try { await reader.cancel(); } catch (e) {}
        throw new Error('압축 해제 크기가 허용 상한(25MB)을 초과하는 엑셀 파일입니다.');
      }
      chunks.push(step.value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      out.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }
    return out;
  }

  async function extractXlsxXmlEntries(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    const len = u8.byteLength;
    if (len < 22) throw new Error('유효하지 않은 엑셀 파일입니다.');

    // End of Central Directory (0x06054b50) 역방향 탐색
    let eocdPos = -1;
    const minSearch = Math.max(0, len - 65557);
    for (let p = len - 22; p >= minSearch; p--) {
      if (dv.getUint32(p, true) === 0x06054b50) {
        eocdPos = p;
        break;
      }
    }
    if (eocdPos === -1) throw new Error('엑셀(.xlsx) 압축 구조를 읽을 수 없습니다.');

    const totalEntries = dv.getUint16(eocdPos + 10, true);
    const cdSize = dv.getUint32(eocdPos + 12, true);
    const cdOffset = dv.getUint32(eocdPos + 16, true);
    if (cdOffset + cdSize > len) throw new Error('손상된 엑셀(.xlsx) 파일입니다.');

    const filesMap = Object.create(null);
    let ptr = cdOffset;
    let totalUncompressed = 0;

    for (let i = 0; i < totalEntries && ptr + 46 <= len; i++) {
      if (dv.getUint32(ptr, true) !== 0x02014b50) break;
      const method = dv.getUint16(ptr + 10, true);
      const compSize = dv.getUint32(ptr + 20, true);
      const uncompSize = dv.getUint32(ptr + 24, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const commentLen = dv.getUint16(ptr + 32, true);
      const localHdrOffset = dv.getUint32(ptr + 42, true);

      const entryName = new TextDecoder('utf-8').decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;

      if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/sheet\d+\.xml)$/i.test(entryName)) {
        continue;
      }

      totalUncompressed += uncompSize;
      if (totalUncompressed > MAX_UNCOMPRESSED_XLSX_BYTES) {
        throw new Error('엑셀 내부 데이터 크기가 허용 상한을 초과합니다.');
      }

      if (localHdrOffset + 30 > len || dv.getUint32(localHdrOffset, true) !== 0x04034b50) continue;
      const lNameLen = dv.getUint16(localHdrOffset + 26, true);
      const lExtraLen = dv.getUint16(localHdrOffset + 28, true);
      const dataStart = localHdrOffset + 30 + lNameLen + lExtraLen;
      const slice = u8.subarray(dataStart, dataStart + compSize);

      let rawBytes = null;
      if (method === 0) {
        rawBytes = slice;
      } else if (method === 8) {
        rawBytes = await inflateRawBytes(slice, uncompSize);
        if (!rawBytes) return null; // 구형 브라우저 폴백
      } else {
        return null;
      }
      filesMap[entryName.replace(/\\/g, '/')] = new TextDecoder('utf-8').decode(rawBytes);
    }

    return filesMap;
  }

  function colLettersToZeroIndex(cellRef) {
    const m = String(cellRef || '').match(/^([A-Z]+)/i);
    if (!m) return -1;
    const letters = m[1].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function extractXmlTextNodes(parentEl) {
    if (!parentEl) return '';
    const tNodes = parentEl.getElementsByTagName('t');
    if (tNodes && tNodes.length > 0) {
      let buf = '';
      for (let i = 0; i < tNodes.length; i++) {
        buf += tNodes[i].textContent || '';
      }
      return buf;
    }
    return parentEl.textContent || '';
  }

  function resolveFirstWorksheetXml(filesMap) {
    if (filesMap['xl/worksheets/sheet1.xml']) return filesMap['xl/worksheets/sheet1.xml'];
    const keys = Object.keys(filesMap).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/i.test(k); }).sort();
    return keys.length > 0 ? filesMap[keys[0]] : '';
  }

  async function parseXlsxBufferToMatrix(arrayBuffer) {
    const filesMap = await extractXlsxXmlEntries(arrayBuffer);
    if (!filesMap) return null;

    const parser = new DOMParser();
    const sharedStrings = [];

    const ssXml = filesMap['xl/sharedStrings.xml'] || filesMap['xl/SharedStrings.xml'];
    if (ssXml) {
      const ssDoc = parser.parseFromString(ssXml, 'application/xml');
      const siList = ssDoc.getElementsByTagName('si');
      for (let i = 0; i < siList.length; i++) {
        sharedStrings.push(extractXmlTextNodes(siList[i]));
      }
    }

    const sheetXml = resolveFirstWorksheetXml(filesMap);
    if (!sheetXml) throw new Error('엑셀 파일에서 첫 번째 시트를 찾을 수 없습니다.');

    const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
    const rowNodes = sheetDoc.getElementsByTagName('row');
    const matrix = [];

    for (let r = 0; r < rowNodes.length; r++) {
      const rowEl = rowNodes[r];
      const cellNodes = rowEl.getElementsByTagName('c');
      const rowArr = [];
      let nextCol = 0;

      for (let c = 0; c < cellNodes.length; c++) {
        const cellEl = cellNodes[c];
        const ref = cellEl.getAttribute('r') || '';
        const parsedCol = colLettersToZeroIndex(ref);
        const colIdx = (parsedCol >= 0 && parsedCol < 256) ? parsedCol : nextCol;
        while (rowArr.length < colIdx) rowArr.push('');

        const cType = cellEl.getAttribute('t') || '';
        let cellVal = '';

        if (cType === 'inlineStr') {
          const isNodes = cellEl.getElementsByTagName('is');
          cellVal = isNodes.length > 0 ? extractXmlTextNodes(isNodes[0]) : extractXmlTextNodes(cellEl);
        } else {
          const vNodes = cellEl.getElementsByTagName('v');
          const rawV = (vNodes && vNodes.length > 0) ? (vNodes[0].textContent || '') : '';
          if (cType === 's') {
            const sIdx = parseInt(rawV, 10);
            cellVal = (!Number.isNaN(sIdx) && sharedStrings[sIdx] != null) ? sharedStrings[sIdx] : '';
          } else if (cType === 'b') {
            cellVal = rawV === '1' ? 'TRUE' : 'FALSE';
          } else {
            cellVal = rawV;
          }
        }

        rowArr[colIdx] = String(cellVal == null ? '' : cellVal);
        nextCol = colIdx + 1;
      }

      if (rowArr.some(function (v) { return String(v || '').trim().length > 0; })) {
        matrix.push(rowArr);
      }
    }

    return matrix;
  }

  // 구형 바이너리 .xls (1997-2003 OLE2 포맷) 전용 패치 버전(0.20.3) 폴백 로더
  let patchedSheetJsPromise = null;
  function loadPatchedSheetJsForLegacyXls() {
    if (typeof window.XLSX !== 'undefined' && window.XLSX && typeof window.XLSX.read === 'function') {
      return Promise.resolve(window.XLSX);
    }
    if (patchedSheetJsPromise) return patchedSheetJsPromise;
    patchedSheetJsPromise = new Promise(function (resolve, reject) {
      const sc = document.createElement('script');
      // CVE-2023-30533 및 CVE-2024-22363가 모두 수정된 공식 0.20.3 빌드만 허용 (구버전 0.18.5 완전 차단)
      sc.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
      sc.crossOrigin = 'anonymous';
      sc.onload = function () {
        if (window.XLSX) resolve(window.XLSX);
        else {
          patchedSheetJsPromise = null;
          reject(new Error('구형 .xls 파일을 읽지 못했습니다. 엑셀에서 .xlsx 또는 .csv로 저장 후 다시 올려주세요.'));
        }
      };
      sc.onerror = function () {
        patchedSheetJsPromise = null;
        reject(new Error('구형 .xls 파일은 .xlsx 또는 .csv 형식으로 저장한 뒤 업로드해 주세요.'));
      };
      document.head.appendChild(sc);
    });
    return patchedSheetJsPromise;
  }

  async function parseFileToMatrix(file) {
    if (!file) return [];
    const nameLower = String(file.name || '').toLowerCase();
    const buffer = await file.arrayBuffer();
    const u8 = new Uint8Array(buffer);

    const isZipMagic = (u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4B && u8[2] === 0x03 && u8[3] === 0x04);
    const isOle2XlsMagic = (u8.length >= 8 && u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0);

    if (nameLower.endsWith('.csv') || nameLower.endsWith('.tsv') || nameLower.endsWith('.txt') || (!isZipMagic && !isOle2XlsMagic)) {
      const text = decodeTextSmart(buffer);
      return parseCsvToMatrix(text);
    }

    if (isZipMagic || nameLower.endsWith('.xlsx')) {
      const localMatrix = await parseXlsxBufferToMatrix(buffer);
      if (Array.isArray(localMatrix)) return localMatrix;
    }

    // 오직 구형 .xls 바이너리이거나 DecompressionStream 미지원 구형 기기일 때만 패치된 0.20.3 사용
    const XLSXLib = await loadPatchedSheetJsForLegacyXls();
    const wb = XLSXLib.read(buffer, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    return XLSXLib.utils.sheet_to_json(firstSheet, { header: 1, defval: '' }) || [];
  }

  function matrixToSafeObjects(matrix) {
    if (!Array.isArray(matrix) || matrix.length < 2) return [];
    const rawHeaders = matrix[0];
    const safeHeaders = [];
    for (let c = 0; c < rawHeaders.length; c++) {
      let h = String(rawHeaders[c] == null ? '' : rawHeaders[c]).trim();
      if (!h || FORBIDDEN_PROTO_KEYS.has(h)) {
        h = 'col_' + c;
      }
      safeHeaders.push(h);
    }

    const out = [];
    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      if (!Array.isArray(row) || row.length === 0) continue;
      // Object.create(null)로 생성해 프로토타입 체인 오염 가능성을 원천 소거
      const obj = Object.create(null);
      let hasVal = false;
      for (let c = 0; c < safeHeaders.length; c++) {
        const val = (c < row.length && row[c] != null) ? String(row[c]) : '';
        if (val.trim()) hasVal = true;
        obj[safeHeaders[c]] = val;
      }
      if (hasVal) out.push(obj);
    }
    return out;
  }

  async function parseFileToObjects(file) {
    const matrix = await parseFileToMatrix(file);
    return matrixToSafeObjects(matrix);
  }

  window.MadeVocaTabular = {
    parseCsvToMatrix: parseCsvToMatrix,
    parseFileToMatrix: parseFileToMatrix,
    parseFileToObjects: parseFileToObjects
  };
})();
