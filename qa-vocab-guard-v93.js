// ============================================================================
// 메이드보카 (MadeVoca) QA 2단계 데이터 무결성 · 사전 문체 통일 모듈 (qa-vocab-guard-v93.js)
// - I-M1: 고전시가 비본문(인명·단체명·서지·앱 UI 안내문·인증/행정 항목) 차단,
//         저장 전 [추가할 어휘 선택] 체크리스트, 실전 퀴즈 오염 출제 방어, 기존 오염 단어 일괄 정리 시트
// - I-S8: 표준국어대사전식 뜻풀이 종결 문체 정규화 및 품사 태그 표준화
// ============================================================================
(function () {
  'use strict';

  let poemCheckedIndices = new Set();
  let cleanupDismissedForSession = false;
  let cleanupCandidatesCache = [];
  let cleanupSelectedIds = new Set();

  // 1) 앱 자체 UI 안내문 / 플레이스홀더 / 버튼 문구 패턴 (자가 캡처 오염 원천 차단)
  const APP_UI_SENTENCE_RE = /(의미를\s*살려\s*나만의\s*문장|단어의\s*의미를\s*살려\s*완전한\s*문장|유의어\s*[·ㆍ.\s]*반의어\s*보기|내가\s*만든\s*단어나\s*뜻\s*검색|구절을\s*문질러\s*선택해|막히는\s*구절만\s*문질러|선택\s*구절\s*해독하기|오늘\s*무료\s*해독|문맥\s*의미를\s*불러오는\s*중|단어장에\s*담아\s*학습해\s*보세요|화면을\s*터치하면\s*다음으로|오늘은\s*뭐부터\s*시작할까)/i;

  const APP_UI_EXACT_TOKEN_RE = /^(내\s*단어장|고전시가|활동·기록|활동기록|주간리그|내\s*정보|의상실|오답노트|오답\s*복습|실전\s*퀴즈|뜻\s*가리기|최신\s*등록순|전체\s*그룹)$/;

  // 2) 인명 · 저자명 · 단체/출판사명 뜻풀이 패턴
  const PROPER_NAME_DEF_RE = /(?:저자|지은이|작성자|필자|편저자|역자|발행처|발행인|출판사|기획\s*단체|시민\s*단체|단체|기관|기업|회사|브랜드|학교|앱\s*화면|입력창|버튼)의\s*이름|(?:인물|사람)의\s*이름(?:에\s*[가-힣\s]*결합|\.)|성명\(姓名\)|인명\(人名\)/;

  // 3) 문자 인증 · 나이스/행정 문서 항목 · 서지 크레딧 패턴
  const SMS_AUTH_RE = /\[Web발신\]|인증\s*번호|본인\s*확인\s*코드|승인\s*번호/i;
  const ADMIN_DOC_TOKEN_RE = /^(인증번호|종합의견|행동특성|학자금|세부능력|특기사항|출결상황|수상경력|교과학습발달상황)$/;
  const BIBLIO_CREDIT_TOKEN_RE = /^(지음|기획|엮음|옮김|펴냄|발행|인쇄|감수|공저|편저)$/;
  const POLITE_PREDICATE_TOKEN_RE = /(됩니다|습니다|합니다|입니다|세요|시오)$/;

  function escHtml(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==========================================================================
  // [I-S8] 표준 품사 태그 정규화 & 표준국어대사전식 뜻풀이 문체 통일
  // ==========================================================================
  function normalizeStandardPosTag(rawPos, tokenStr) {
    const p = String(rawPos || '').trim();
    const tok = String(tokenStr || '').trim();
    if (tok.startsWith('-') || /어미/.test(p)) return '어미';
    if (/조사/.test(p)) return '조사';
    if (/감탄/.test(p)) return '감탄사';
    if (/부사/.test(p)) return '부사';
    if (/관형/.test(p)) return '관형사';
    if (/형용/.test(p)) return '형용사';
    if (/동사/.test(p)) return '동사';
    if (/대명사/.test(p)) return '대명사';
    if (/수사/.test(p)) return '수사';
    if (/구절|관용|숙어|표현/.test(p)) return '구절';
    if (/명사|시어|체언|어휘/.test(p)) return '명사';
    return tok.endsWith('다') ? '동사' : '명사';
  }

  function normalizeDictionaryDefinitionTone(rawDef, headwordStr) {
    let s = String(rawDef || '').trim();
    if (!s) return '';

    const cleanHead = String(headwordStr || '').trim();
    let prefix = '';
    let strippedRedundantHaBase = false;

    const pm = s.match(/^(\[(?:기본형|고전시가)[^\]]+\]\s*)/);
    if (pm) {
      prefix = pm[1];
      s = s.slice(pm[1].length).trim();

      const innerPos = prefix.match(/^\[고전시가\s*·\s*([^\]]+)\]\s*$/);
      if (innerPos) {
        prefix = `[고전시가 · ${normalizeStandardPosTag(innerPos[1], cleanHead)}] `;
      } else if (cleanHead && !cleanHead.endsWith('다')) {
        const baseMatch = prefix.match(/^\[기본형:\s*([^\]]+)\]\s*$/);
        if (baseMatch) {
          const bWord = baseMatch[1].trim();
          // 명사 원형('포용' 등)을 직접 등록했는데 '[기본형: 포용하다]'가 붙은 경우 불필요한 동사 기본형 칩 제거 후 명사형 종결로 정렬
          if (bWord === cleanHead + '하다' || bWord === cleanHead + '되다') {
            prefix = '';
            strippedRedundantHaBase = true;
          }
        }
      }
    }

    s = s.replace(/[.]+$/, '').trim();

    const toneRules = [
      [/을\s*의미합니다$/, ''],
      [/를\s*의미합니다$/, ''],
      [/을\s*뜻합니다$/, ''],
      [/를\s*뜻합니다$/, ''],
      [/이라는\s*뜻입니다$/, ''],
      [/라는\s*뜻입니다$/, ''],
      [/을\s*말합니다$/, '을 이르는 말'],
      [/를\s*말합니다$/, '를 이르는 말'],
      [/을\s*가리킵니다$/, '을 가리키는 말'],
      [/를\s*가리킵니다$/, '를 가리키는 말'],
      [/을\s*이릅니다$/, '을 이르는 말'],
      [/를\s*이릅니다$/, '를 이르는 말'],
      [/([가-힣\x29\]])입니다$/, '$1'],
      [/합니다$/, '함'],
      [/됩니다$/, '됨'],
      [/있습니다$/, '있음'],
      [/없습니다$/, '없음'],
      [/냅니다$/, '냄'],
      [/줍니다$/, '줌'],
      [/집니다$/, '짐'],
      [/깁니다$/, '김'],
      [/듭니다$/, '듦'],
      [/릅니다$/, '름'],
      [/습니다$/, '음']
    ];

    for (let i = 0; i < toneRules.length; i++) {
      s = s.replace(toneRules[i][0], toneRules[i][1]).trim();
    }

    if (strippedRedundantHaBase) {
      s = s
        .replace(/하다$/, '함')
        .replace(/되다$/, '됨')
        .replace(/시키다$/, '시킴')
        .replace(/이다$/, '임');
    }

    if (s && !/[.?!]$/.test(s)) s += '.';
    return prefix + s;
  }

  // ==========================================================================
  // [I-M1] 오염·비어휘 정밀 진단기 (definite: 확실한 오염 / suspected: 검토 권장)
  // ==========================================================================
  function diagnosePollutedVocabEntry(wObj) {
    if (!wObj) return null;
    const w = String(wObj.word || wObj.token || '').trim();
    const src = String(wObj.sourceSentence || '').trim();
    const mean = String(wObj.meaning || '').trim();
    const aiMean = String(wObj.aiMeaning || '').trim();
    const defCombined = `${mean} ${aiMean}`;
    const grp = String(
      wObj.groupName ||
      ((typeof wordGroupMap !== 'undefined' && wordGroupMap && wObj.id) ? wordGroupMap[wObj.id] : '') ||
      ''
    ).trim();
    const isPoemEntry = (grp === '고전시가' || /^\[고전시가/.test(aiMean));

    if (!w) return { definite: true, reason: '빈 항목' };

    if (APP_UI_SENTENCE_RE.test(src) || APP_UI_SENTENCE_RE.test(w) || APP_UI_EXACT_TOKEN_RE.test(w)) {
      return { definite: true, reason: '앱 UI 안내문' };
    }
    if (PROPER_NAME_DEF_RE.test(defCombined)) {
      return { definite: true, reason: '인명 · 단체명' };
    }
    if (w === '인증번호' || SMS_AUTH_RE.test(src)) {
      return { definite: true, reason: '문자 · 인증 문구' };
    }
    if (POLITE_PREDICATE_TOKEN_RE.test(w) && w.length >= 3) {
      return { definite: true, reason: '서술어 활용형 문구' };
    }
    if (/결합된\s*형태/.test(defCombined) && /(?:은|는|이|가|을|를|의|에|도|만)$/.test(w) && w.length >= 3 && !w.startsWith('-')) {
      return { definite: true, reason: '조사 결합 비표제어' };
    }
    if (ADMIN_DOC_TOKEN_RE.test(w)) {
      return { definite: false, reason: '문서 · 행정 항목' };
    }
    if (isPoemEntry && BIBLIO_CREDIT_TOKEN_RE.test(w)) {
      return { definite: false, reason: '서지 · 출판 표기' };
    }
    return null;
  }

  function cleanExtractedPoemToken(rawToken, posTag) {
    let t = String(rawToken || '').trim();
    if (!t) return '';
    if (posTag === '어미' || t.startsWith('-')) return t;
    t = t.replace(/^[`"'"“”‘’「」『』\[\]()]+|[`"'"“”‘’「」『』\[\](),.?!]+$/g, '').trim();
    return t;
  }

  function sanitizePoemAnalysisPayload(data) {
    if (!data || typeof data !== 'object') return data;
    const orig = String(data.originalText || '').trim();
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const cleanedItems = [];
    const seenTokens = new Set();

    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i];
      if (!it || !it.token || !it.meaning) continue;
      const stdPos = normalizeStandardPosTag(it.posType, it.token);
      const cleanTok = cleanExtractedPoemToken(it.token, stdPos);
      if (!cleanTok) continue;

      const normMean = normalizeDictionaryDefinitionTone(it.meaning, cleanTok);
      const diag = diagnosePollutedVocabEntry({
        word: cleanTok,
        meaning: normMean,
        sourceSentence: orig,
        groupName: '고전시가'
      });

      if (diag && diag.definite) continue;

      const dedupKey = cleanTok.replace(/\s+/g, '');
      if (seenTokens.has(dedupKey)) continue;
      seenTokens.add(dedupKey);

      cleanedItems.push({
        token: cleanTok,
        posType: stdPos,
        meaning: normMean,
        __suspectedMeta: Boolean(diag && !diag.definite),
        __suspectReason: diag ? diag.reason : ''
      });
    }

    data.items = cleanedItems;
    return data;
  }

  // ==========================================================================
  // UI 스타일 및 고전시가 본문 선택 안내 크롬 · 오염 정리 바텀시트 주입
  // ==========================================================================
  function ensureProfileCleanupRow() {
    const profPane = document.getElementById('tab-profile');
    const settingsGrp = profPane ? profPane.querySelector('.mv-settings-group') : null;
    if (!settingsGrp || document.getElementById('mvBtnOpenVocabCleanup')) return;

    const cleanRow = document.createElement('button');
    cleanRow.type = 'button';
    cleanRow.id = 'mvBtnOpenVocabCleanup';
    cleanRow.className = 'mv-setting-row';
    cleanRow.onclick = function () { window.openVocabCleanupModal(); };
    cleanRow.innerHTML = `
      <span>단어장 비어휘 · 오염 항목 정리</span>
      <span class="mv-setting-chevron" id="mvProfileCleanupCountHint">점검하기 ›</span>
    `;
    settingsGrp.insertBefore(cleanRow, settingsGrp.firstElementChild);
  }

  function injectGuardStylesAndDomOnce() {
    if (!document.getElementById('mvVocabGuardStyleV93')) {
      const st = document.createElement('style');
      st.id = 'mvVocabGuardStyleV93';
      st.textContent = `
        .mv-poem-body-guide-bar {
          background: #EEF5F9;
          color: #2C6786;
          border-radius: 12px;
          padding: 9px 12px;
          margin-bottom: 8px;
          font-size: 12px;
          font-weight: 700;
          line-height: 1.45;
          display: flex;
          align-items: center;
          gap: 7px;
          word-break: keep-all;
        }
        .mv-poem-pick-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin: 14px 0 8px;
          flex-wrap: wrap;
        }
        .mv-poem-pick-left {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .mv-poem-toggle-all-btn {
          background: var(--surface, #FFFFFF);
          border: 1px solid var(--border, #E6E4DD);
          color: var(--text-sub, #475569);
          border-radius: 8px;
          padding: 4px 9px;
          font-size: 11.5px;
          font-weight: 700;
          cursor: pointer;
        }
        .mv-poem-save-selected-btn {
          background: var(--primary, #3B82A6);
          color: #FFFFFF;
          border: none;
          border-radius: 10px;
          padding: 7px 13px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 4px 12px rgba(59, 130, 166, 0.20);
        }
        .mv-poem-save-selected-btn:disabled {
          background: var(--surface-muted, #F3F1EC);
          color: var(--text-muted, #94A3B8);
          box-shadow: none;
          cursor: not-allowed;
        }
        .poem-vocab-item.mv-selectable-row {
          cursor: pointer;
          transition: box-shadow 0.15s ease, opacity 0.15s ease;
        }
        .poem-vocab-item.mv-selectable-row.is-unchecked {
          opacity: 0.62;
        }
        .mv-poem-chk-box {
          width: 20px;
          height: 20px;
          border-radius: 6px;
          border: 1.8px solid #CBD5E1;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-right: 2px;
          color: #FFFFFF;
          font-size: 12px;
          font-weight: 900;
        }
        .mv-poem-chk-box.checked {
          background: var(--primary, #3B82A6);
          border-color: var(--primary, #3B82A6);
        }
        .mv-poem-chk-box.done {
          background: #E2E8F0;
          border-color: #CBD5E1;
          color: #64748B;
        }
        .mv-polluted-banner {
          margin: 4px 0 10px;
          padding: 11px 13px;
          border-radius: 14px;
          background: #FFF7ED;
          border: 1px solid #FED7AA;
          display: none;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .mv-polluted-banner.show {
          display: flex;
        }
        .mv-polluted-banner-txt {
          font-size: 12.5px;
          font-weight: 700;
          color: #9A3412;
          line-height: 1.42;
          word-break: keep-all;
        }
        .mv-polluted-banner-actions {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .mv-polluted-open-btn {
          background: #EA580C;
          color: #FFFFFF;
          border: none;
          border-radius: 9px;
          padding: 6.5px 11px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
        }
        .mv-cleanup-list {
          max-height: 52dvh;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin: 10px 0 14px;
        }
        .mv-cleanup-item {
          background: var(--surface, #FFFFFF);
          border: 1px solid var(--border, #E6E4DD);
          border-radius: 14px;
          padding: 12px 13px;
          display: flex;
          align-items: flex-start;
          gap: 10px;
          cursor: pointer;
        }
        .mv-cleanup-reason-tag {
          display: inline-block;
          font-size: 10.5px;
          font-weight: 800;
          padding: 2px 7px;
          border-radius: 6px;
          margin-left: 6px;
          background: #FEF2F2;
          color: #B91C1C;
        }
        .mv-cleanup-reason-tag.soft {
          background: #FEF3C7;
          color: #B45309;
        }
      `;
      document.head.appendChild(st);
    }

    const canvasWrap = document.getElementById('poemCanvasWrap');
    if (canvasWrap && !document.getElementById('mvPoemBodyGuideBanner')) {
      const guideBar = document.createElement('div');
      guideBar.id = 'mvPoemBodyGuideBanner';
      guideBar.className = 'mv-poem-body-guide-bar';
      guideBar.innerHTML = `
        <span>📌</span>
        <span>시·지문 <strong>본문 구절만</strong> 형광펜으로 칠해 주세요. (제목·저자·단체명·화면 문구는 제외됩니다)</span>
      `;
      canvasWrap.parentNode.insertBefore(guideBar, canvasWrap);
    }
    const guideOv = document.getElementById('poemGuideOverlay');
    if (guideOv) {
      guideOv.innerText = '시 본문 구절만 문질러 선택 · 꾹 누르면 화면 이동';
    }

    const listContainer = document.getElementById('wordListContainer');
    if (listContainer && !document.getElementById('mvPollutedWordsBanner')) {
      const banner = document.createElement('div');
      banner.id = 'mvPollutedWordsBanner';
      banner.className = 'mv-polluted-banner';
      banner.innerHTML = `
        <div class="mv-polluted-banner-txt" id="mvPollutedBannerText"></div>
        <div class="mv-polluted-banner-actions">
          <button type="button" class="mv-polluted-open-btn" onclick="openVocabCleanupModal()">선택 정리</button>
          <button type="button" aria-label="배너 닫기" style="background:none;border:none;color:#9A3412;font-weight:800;font-size:15px;cursor:pointer;padding:4px;" onclick="dismissPollutedBannerSession()">✕</button>
        </div>
      `;
      listContainer.parentNode.insertBefore(banner, listContainer);
    }

    ensureProfileCleanupRow();
  }

  // ==========================================================================
  // AI 프롬프트 강화 훅 (고전시가 비본문 차단 + 전 구간 표준국어대사전식 문체 통일)
  // ==========================================================================
  function hookCallGeminiForPromptAndStyle() {
    if (typeof window.callGeminiDirect !== 'function' || window.callGeminiDirect.__v93Guarded) return;
    const origCall = window.callGeminiDirect;

    window.callGeminiDirect = async function (prompt, schema, maxTokens, inlineImageBase64, onStage) {
      let nextPrompt = String(prompt || '');

      // 1) 고전시가 이미지/텍스트 해독 호출 시 비본문 추출 금지 & 사전식 문체 강제
      if (schema && schema.properties && schema.properties.modernTranslation && schema.properties.items) {
        nextPrompt +=
          `\n[필수 필터링 및 사전 문체 규칙]\n` +
          `- 저자·작가·인물 이름(예: 김태훈, 김장우는), 출판사·기획 단체명(예: 사교육걱정없는세상), 서지 표기(지음, 기획, 펴냄), 앱 UI 버튼·입력 안내문(예: 의미를 살려 나만의 문장 작성, 유의어·반의어 보기), 문자 인증·행정 서식 항목(인증번호, 행동특성, 종합의견)은 학습 어휘가 아니므로 items에 절대 포함하지 마세요.\n` +
          `- 만약 선택 영역에 학습할 시·지문 본문이 전혀 없고 앱 화면 안내문이나 서지·인증 문자만 있다면 originalText를 "인식된 글자 없음"으로 반환하세요.\n` +
          `- 체언·용언 어휘의 token은 조사나 어미를 뗀 사전 표제어(기본형)로 적고(고전 문법 어미만 '-노라'처럼 '-'를 붙여 표기), posType은 [명사, 동사, 형용사, 부사, 관형사, 감탄사, 어미, 조사, 구절] 중 하나로 통일하세요.\n` +
          `- meaning은 절대 '~입니다/~합니다' 경어체를 쓰지 말고 표준국어대사전식 간결한 사전체(명사는 명사구·'~함/~음.', 동사·형용사는 '~다.')로 작성하세요.`;
      }

      // 2) 일반 단어 1·2단계 문맥 의미 추출 시 품사 일치 사전체 강제
      if (schema && schema.properties && schema.properties.baseForm && schema.properties.contextMeaning) {
        nextPrompt +=
          `\n[사전 문체 및 표제어 통일 규칙]\n` +
          `- 목표 어휘(<student_word>) 자체가 어미가 붙지 않은 명사 원형(예: '포용', '보장', '옷', '뫼')이라면 문장에서 서술어나 파생 동사('포용하는', '옷을 걸치다')와 함께 쓰였더라도 baseForm을 '~하다' 동사로 바꾸지 말고 입력된 명사 그대로 유지하세요.\n` +
          `- contextMeaning에 '~입니다/~합니다/~뜻합니다' 같은 서술형 경어체를 절대 쓰지 마세요.\n` +
          `- baseForm이 명사이면 반드시 그 명사 자체의 뜻을 명사구 또는 명사형('~것.', '~물건.', '~말.', '~상태.', '~함.')으로 끝내고 절대 동사형('~다.')으로 풀이하지 마세요. baseForm이 동사·형용사('~다')일 때만 '~다.'로 끝내세요.`;
      }

      const data = await origCall.call(this, nextPrompt, schema, maxTokens, inlineImageBase64, onStage);

      if (data && typeof data === 'object') {
        if (typeof data.contextMeaning === 'string') {
          data.contextMeaning = normalizeDictionaryDefinitionTone(data.contextMeaning, data.baseForm || '');
        }
        if (Array.isArray(data.items) && typeof data.modernTranslation === 'string') {
          sanitizePoemAnalysisPayload(data);
        }
      }
      return data;
    };
    window.callGeminiDirect.__v93Guarded = true;
  }

  // ==========================================================================
  // [I-M1 ①] 고전시가 해독 결과 '추가할 어휘 선택' 체크리스트 UI
  // ==========================================================================
  function syncPoemSelectionHeaderState() {
    const data = (typeof lastAnalyzedPoemData !== 'undefined') ? lastAnalyzedPoemData : null;
    const items = (data && Array.isArray(data.items)) ? data.items : [];
    const saveBtn = document.getElementById('btnAddAllPoemWords');
    const toggleBtn = document.getElementById('btnToggleAllPoemWords');
    if (!saveBtn) return;

    let selectableTotal = 0;
    let selectedValid = 0;
    items.forEach((it, idx) => {
      const exists = (typeof myWords !== 'undefined' && Array.isArray(myWords)) &&
        myWords.some((w) => w.word === it.token);
      if (!exists) {
        selectableTotal++;
        if (poemCheckedIndices.has(idx)) selectedValid++;
      }
    });

    if (selectableTotal === 0) {
      saveBtn.disabled = true;
      saveBtn.innerText = '모두 담김 ✓';
      if (toggleBtn) toggleBtn.style.display = 'none';
    } else {
      if (toggleBtn) {
        toggleBtn.style.display = 'inline-flex';
        toggleBtn.innerText = (selectedValid === selectableTotal) ? '전체 해제' : '전체 선택';
      }
      saveBtn.disabled = (selectedValid === 0);
      saveBtn.innerText = selectedValid > 0 ? `선택 담기 (${selectedValid}개)` : '어휘를 선택해 주세요';
    }
  }

  window.togglePoemVocabSelection = function (idx, ev) {
    if (ev && ev.target && ev.target.closest('.btn-add-voca-mini')) return;
    const data = (typeof lastAnalyzedPoemData !== 'undefined') ? lastAnalyzedPoemData : null;
    if (!data || !Array.isArray(data.items) || !data.items[idx]) return;
    const it = data.items[idx];
    const exists = (typeof myWords !== 'undefined' && Array.isArray(myWords)) &&
      myWords.some((w) => w.word === it.token);
    if (exists) return;

    if (poemCheckedIndices.has(idx)) poemCheckedIndices.delete(idx);
    else poemCheckedIndices.add(idx);

    const row = document.getElementById(`mvPoemRow_${idx}`);
    const chk = document.getElementById(`mvPoemChk_${idx}`);
    const on = poemCheckedIndices.has(idx);
    if (row) row.classList.toggle('is-unchecked', !on);
    if (chk) {
      chk.classList.toggle('checked', on);
      chk.innerText = on ? '✓' : '';
    }
    syncPoemSelectionHeaderState();
  };

  window.toggleSelectAllPoemVocab = function () {
    const data = (typeof lastAnalyzedPoemData !== 'undefined') ? lastAnalyzedPoemData : null;
    const items = (data && Array.isArray(data.items)) ? data.items : [];
    const unowned = [];
    items.forEach((it, idx) => {
      const exists = (typeof myWords !== 'undefined' && Array.isArray(myWords)) &&
        myWords.some((w) => w.word === it.token);
      if (!exists) unowned.push(idx);
    });
    const allChecked = unowned.length > 0 && unowned.every((idx) => poemCheckedIndices.has(idx));
    poemCheckedIndices.clear();
    if (!allChecked) {
      unowned.forEach((idx) => poemCheckedIndices.add(idx));
    }
    unowned.forEach((idx) => {
      const on = poemCheckedIndices.has(idx);
      const row = document.getElementById(`mvPoemRow_${idx}`);
      const chk = document.getElementById(`mvPoemChk_${idx}`);
      if (row) row.classList.toggle('is-unchecked', !on);
      if (chk) {
        chk.classList.toggle('checked', on);
        chk.innerText = on ? '✓' : '';
      }
    });
    syncPoemSelectionHeaderState();
  };

  function hookPoemResultAndSave() {
    window.renderPoemAnalysisResult = function (rawData) {
      injectGuardStylesAndDomOnce();
      const data = sanitizePoemAnalysisPayload(rawData);
      const resArea = document.getElementById('poemResultArea');
      if (resArea) resArea.style.display = 'block';

      const ocrEl = document.getElementById('poemOcrText');
      if (ocrEl) ocrEl.innerText = `"${data.originalText || ''}"`;
      const modEl = document.getElementById('poemModernTrans');
      if (modEl) modEl.innerText = data.modernTranslation || '';
      const ctxEl = document.getElementById('poemContextNote');
      if (ctxEl) ctxEl.innerText = data.contextNote || '';

      const oldAddAllBtn = document.getElementById('btnAddAllPoemWords');
      if (oldAddAllBtn && oldAddAllBtn.parentElement && !oldAddAllBtn.parentElement.dataset.v93Toolbar) {
        const hdr = oldAddAllBtn.parentElement;
        hdr.dataset.v93Toolbar = '1';
        hdr.className = 'mv-poem-pick-toolbar';
        hdr.removeAttribute('style');
        hdr.innerHTML = `
          <div class="mv-poem-pick-left">
            <span style="font-size:14.5px; font-weight:800; color:var(--text-main);">추가할 어휘 선택</span>
            <button type="button" id="btnToggleAllPoemWords" class="mv-poem-toggle-all-btn" onclick="toggleSelectAllPoemVocab()">전체 선택</button>
          </div>
          <button type="button" id="btnAddAllPoemWords" class="mv-poem-save-selected-btn" onclick="addAllPoemWordsToVocab()">선택 담기</button>
        `;
      }

      const listEl = document.getElementById('poemVocabList');
      const items = Array.isArray(data.items) ? data.items : [];
      poemCheckedIndices.clear();

      if (!listEl) return;
      if (items.length === 0) {
        listEl.innerHTML = `<div style="text-align:center; padding:22px 14px; color:var(--text-sub); font-size:13px; line-height:1.55;">추출할 본문 학습 어휘가 없습니다.<br>저자명·안내문을 제외한 <strong>시 본문 구절</strong>을 문질러 선택해 보세요.</div>`;
        syncPoemSelectionHeaderState();
        return;
      }

      listEl.innerHTML = items.map((it, idx) => {
        const alreadyExists = (typeof myWords !== 'undefined' && Array.isArray(myWords)) &&
          myWords.some((w) => w.word === it.token);
        const defaultCheck = !alreadyExists && !it.__suspectedMeta;
        if (defaultCheck) poemCheckedIndices.add(idx);

        const suspectChip = it.__suspectedMeta
          ? `<span class="mv-cleanup-reason-tag soft">${escHtml(it.__suspectReason || '비본문 의심')}</span>`
          : '';

        return `
          <div id="mvPoemRow_${idx}" class="poem-vocab-item mv-selectable-row ${(!alreadyExists && !defaultCheck) ? 'is-unchecked' : ''}" onclick="togglePoemVocabSelection(${idx}, event)">
            <span id="mvPoemChk_${idx}" class="mv-poem-chk-box ${alreadyExists ? 'done' : (defaultCheck ? 'checked' : '')}">${alreadyExists || defaultCheck ? '✓' : ''}</span>
            <div style="flex:1; min-width:0;">
              <div style="font-size:15px; font-weight:800; color:var(--text-main); display:flex; align-items:center; flex-wrap:wrap; gap:4px;">
                <span>${escHtml(it.token)}</span>
                <span class="poem-pos-tag" style="margin-left:2px;">${escHtml(it.posType || '명사')}</span>
                ${suspectChip}
              </div>
              <div style="font-size:13px; color:var(--text-sub); margin-top:4px; line-height:1.45; word-break:keep-all;">
                ${escHtml(it.meaning)}
              </div>
            </div>
            <button type="button" id="btnPoemAdd_${idx}" class="btn-add-voca-mini ${alreadyExists ? 'added' : ''}" ${alreadyExists ? 'disabled' : ''} onclick="addSinglePoemWordToVocab(${idx})">
              ${alreadyExists ? '담김 ✓' : '+ 담기'}
            </button>
          </div>
        `;
      }).join('');

      syncPoemSelectionHeaderState();
      setTimeout(() => {
        if (resArea) resArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    };
    window.renderPoemAnalysisResult.__mvWrapped = true;

    if (typeof window.addSinglePoemWordToVocab === 'function' && !window.addSinglePoemWordToVocab.__v93Hooked) {
      const origSingle = window.addSinglePoemWordToVocab;
      window.addSinglePoemWordToVocab = async function (idx, silent) {
        if (lastAnalyzedPoemData && lastAnalyzedPoemData.items && lastAnalyzedPoemData.items[idx]) {
          const it = lastAnalyzedPoemData.items[idx];
          it.posType = normalizeStandardPosTag(it.posType, it.token);
          it.meaning = normalizeDictionaryDefinitionTone(it.meaning, it.token);
        }
        const ok = await origSingle.apply(this, arguments);
        if (ok) {
          poemCheckedIndices.delete(idx);
          const chk = document.getElementById(`mvPoemChk_${idx}`);
          const row = document.getElementById(`mvPoemRow_${idx}`);
          const btn = document.getElementById(`btnPoemAdd_${idx}`);
          if (chk) { chk.className = 'mv-poem-chk-box done'; chk.innerText = '✓'; }
          if (row) row.classList.remove('is-unchecked');
          if (btn) btn.innerText = '담김 ✓';
          syncPoemSelectionHeaderState();
        }
        return ok;
      };
      window.addSinglePoemWordToVocab.__v93Hooked = true;
    }

    const runAddSelectedPoemWords = async function () {
      if (!lastAnalyzedPoemData || !Array.isArray(lastAnalyzedPoemData.items)) return;
      const targets = Array.from(poemCheckedIndices).sort((a, b) => a - b);
      if (targets.length === 0) {
        if (typeof showToast === 'function') showToast('단어장에 추가할 어휘를 먼저 체크해 주세요.');
        return;
      }
      let addedCnt = 0;
      for (let i = 0; i < targets.length; i++) {
        const ok = await window.addSinglePoemWordToVocab(targets[i], true);
        if (ok) addedCnt++;
      }
      syncPoemSelectionHeaderState();
      if (addedCnt > 0) {
        if (typeof playRewardSound === 'function') playRewardSound('SILVER');
        if (typeof fireConfetti === 'function') fireConfetti(false);
        if (typeof renderMyList === 'function') renderMyList();
        if (typeof window.notifyGlobalXpChanged === 'function') {
          await window.notifyGlobalXpChanged('poem_add_selected');
        }
        if (typeof showToast === 'function') {
          showToast(`선택한 ${addedCnt}개의 어휘를 [고전시가] 그룹 단어장에 담았습니다!`);
        }
      } else if (typeof showToast === 'function') {
        showToast('선택한 어휘가 이미 단어장에 담겨 있습니다.');
      }
    };
    window.addSelectedPoemWordsToVocab = runAddSelectedPoemWords;
    window.addAllPoemWordsToVocab = runAddSelectedPoemWords;
    window.addAllPoemWordsToVocab.__v38Patched = true;
  }

  // ==========================================================================
  // [I-M1 & I-S8] 뜻풀이 표시 정규화 · 새 단어 UI문구 방어 · 퀴즈 오염 출제 완전 차단
  // ==========================================================================
  function hookDisplayQuizAndBuilderGuards() {
    if (typeof window.getCleanSingleDisplayMeaning === 'function' && !window.getCleanSingleDisplayMeaning.__v93Toned) {
      const origGetMean = window.getCleanSingleDisplayMeaning;
      window.getCleanSingleDisplayMeaning = function (wObj) {
        const rawOut = origGetMean.apply(this, arguments);
        return normalizeDictionaryDefinitionTone(rawOut, wObj && wObj.word ? wObj.word : '');
      };
      window.getCleanSingleDisplayMeaning.__v93Toned = true;
    }

    if (typeof window.doSaveMandatoryStep12 === 'function' && !window.doSaveMandatoryStep12.__v93Guarded) {
      const origSave12 = window.doSaveMandatoryStep12;
      window.doSaveMandatoryStep12 = async function () {
        const inpW = document.getElementById('inpW');
        const inpSrc = document.getElementById('inpSrc');
        const wVal = (inpW ? inpW.value : '').trim();
        const sVal = (inpSrc ? inpSrc.value : '').trim();
        if (APP_UI_SENTENCE_RE.test(sVal) || APP_UI_EXACT_TOKEN_RE.test(wVal)) {
          if (typeof showToast === 'function') {
            showToast('앱 안내 문구 대신 어휘가 실제로 쓰인 지문이나 예문을 입력해 주세요.');
          }
          if (inpSrc) inpSrc.focus();
          return;
        }
        return await origSave12.apply(this, arguments);
      };
      window.doSaveMandatoryStep12.__v93Guarded = true;
    }

    if (typeof window.normalizeQuizPoolItem === 'function' && !window.normalizeQuizPoolItem.__v93Guarded) {
      const origNormQuiz = window.normalizeQuizPoolItem;
      window.normalizeQuizPoolItem = function (rawObj) {
        const diag = diagnosePollutedVocabEntry(rawObj);
        if (diag && diag.definite) {
          return { id: '', word: '', meaning: '', sourceSentence: '', synonyms: '', antonyms: '', category: '', isCsatPool: false };
        }
        const item = origNormQuiz.apply(this, arguments);
        if (item && APP_UI_SENTENCE_RE.test(item.sourceSentence || '')) {
          item.sourceSentence = '';
        }
        return item;
      };
      window.normalizeQuizPoolItem.__v93Guarded = true;
    }

    if (typeof window.buildClozeMaskedSentence === 'function' && !window.buildClozeMaskedSentence.__v93Guarded) {
      const origCloze = window.buildClozeMaskedSentence;
      window.buildClozeMaskedSentence = function (wordStr, sentenceStr) {
        if (APP_UI_SENTENCE_RE.test(String(sentenceStr || '')) || SMS_AUTH_RE.test(String(sentenceStr || ''))) {
          return null;
        }
        return origCloze.apply(this, arguments);
      };
      window.buildClozeMaskedSentence.__v93Guarded = true;
    }
  }

  // ==========================================================================
  // [I-M1 ④] 이미 등록된 오염·비어휘 항목 스캔 & 선택 일괄 정리 바텀시트
  // ==========================================================================
  function scanPollutedWordsInMyVocab() {
    if (typeof myWords === 'undefined' || !Array.isArray(myWords)) return [];
    const hits = [];
    for (let i = 0; i < myWords.length; i++) {
      const w = myWords[i];
      const diag = diagnosePollutedVocabEntry(w);
      if (diag) {
        hits.push({ wordObj: w, definite: diag.definite, reason: diag.reason });
      }
    }
    return hits;
  }

  function refreshPollutedBannerUI() {
    injectGuardStylesAndDomOnce();
    const hits = scanPollutedWordsInMyVocab();
    cleanupCandidatesCache = hits;

    const hintEl = document.getElementById('mvProfileCleanupCountHint');
    if (hintEl) {
      hintEl.innerText = hits.length > 0 ? `${hits.length}개 감지됨 ›` : '깨끗함 ✓';
    }

    const banner = document.getElementById('mvPollutedWordsBanner');
    const txt = document.getElementById('mvPollutedBannerText');
    if (!banner || !txt) return;

    if (hits.length > 0 && !cleanupDismissedForSession) {
      txt.innerText = `시 본문 외 텍스트·화면 안내문 등 정리 권장 항목 ${hits.length}개가 감지되었어요.`;
      banner.classList.add('show');
    } else {
      banner.classList.remove('show');
    }
  }

  window.dismissPollutedBannerSession = function () {
    cleanupDismissedForSession = true;
    const banner = document.getElementById('mvPollutedWordsBanner');
    if (banner) banner.classList.remove('show');
  };

  function ensureCleanupModalDom() {
    let modal = document.getElementById('mvVocabCleanupModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'mvVocabCleanupModal';
    modal.className = 'modal-overlay';
    modal.style.zIndex = '740';
    modal.onclick = function (ev) {
      if (ev.target === modal) modal.classList.remove('open');
    };
    modal.innerHTML = `
      <div class="bottom-sheet">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <div style="font-size:17px; font-weight:800; color:var(--text-main);">비어휘 · 오염 항목 일괄 정리</div>
          <button type="button" onclick="document.getElementById('mvVocabCleanupModal').classList.remove('open')" style="background:none; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;">✕</button>
        </div>
        <div style="font-size:12.5px; color:var(--text-sub); line-height:1.5;">
          인명·단체명·앱 안내문·서지 정보 등 학습 어휘가 아닌 것으로 감지된 항목입니다. 삭제할 항목을 선택해 정리하면 퀴즈 출제에서도 즉시 제외됩니다.
        </div>
        <div id="mvCleanupToolbar" style="display:flex; justify-content:space-between; align-items:center; margin-top:10px;">
          <button type="button" id="btnCleanupToggleAll" class="mv-poem-toggle-all-btn" onclick="toggleAllCleanupItems()">전체 선택</button>
          <span id="mvCleanupSelectedMeta" style="font-size:12px; font-weight:700; color:var(--primary-dark);">0개 선택됨</span>
        </div>
        <div id="mvCleanupListHost" class="mv-cleanup-list"></div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="action-btn" style="background:var(--surface-muted, #F3F1EC); color:var(--text-main); width:36%;" onclick="document.getElementById('mvVocabCleanupModal').classList.remove('open')">닫기</button>
          <button type="button" id="btnExecVocabCleanup" class="action-btn" style="flex:1; background:#B91C1C; color:#FFFFFF;" onclick="executeSelectedVocabCleanup()">선택 항목 삭제하기</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    return modal;
  }

  function renderCleanupModalList() {
    const host = document.getElementById('mvCleanupListHost');
    const metaEl = document.getElementById('mvCleanupSelectedMeta');
    const execBtn = document.getElementById('btnExecVocabCleanup');
    const toggleBtn = document.getElementById('btnCleanupToggleAll');
    if (!host) return;

    if (cleanupCandidatesCache.length === 0) {
      host.innerHTML = `<div style="text-align:center; padding:30px 12px; color:var(--text-sub); font-size:13.5px; font-weight:600;">현재 단어장에 감지된 비어휘·오염 항목이 없습니다. 깨끗한 상태예요!</div>`;
      if (metaEl) metaEl.innerText = '0개';
      if (toggleBtn) toggleBtn.style.display = 'none';
      if (execBtn) { execBtn.disabled = true; execBtn.innerText = '정리할 항목 없음'; }
      return;
    }

    if (toggleBtn) {
      toggleBtn.style.display = 'inline-flex';
      toggleBtn.innerText = (cleanupSelectedIds.size === cleanupCandidatesCache.length) ? '전체 해제' : '전체 선택';
    }
    if (metaEl) metaEl.innerText = `${cleanupSelectedIds.size} / ${cleanupCandidatesCache.length}개 선택됨`;
    if (execBtn) {
      execBtn.disabled = (cleanupSelectedIds.size === 0);
      execBtn.innerText = cleanupSelectedIds.size > 0
        ? `선택한 ${cleanupSelectedIds.size}개 영구 삭제`
        : '삭제할 항목을 선택하세요';
    }

    host.innerHTML = cleanupCandidatesCache.map((entry) => {
      const w = entry.wordObj;
      const checked = cleanupSelectedIds.has(w.id);
      const grp = (typeof wordGroupMap !== 'undefined' && wordGroupMap[w.id]) ? wordGroupMap[w.id] : (w.groupName || '');
      const meanDisp = (typeof window.getCleanSingleDisplayMeaning === 'function')
        ? window.getCleanSingleDisplayMeaning(w)
        : (w.meaning || '');
      return `
        <div class="mv-cleanup-item" onclick="toggleSingleCleanupItem('${escHtml(w.id)}')">
          <span class="mv-poem-chk-box ${checked ? 'checked' : ''}" style="margin-top:2px;">${checked ? '✓' : ''}</span>
          <div style="flex:1; min-width:0;">
            <div style="font-size:14.5px; font-weight:800; color:var(--text-main); display:flex; align-items:center; flex-wrap:wrap; gap:4px;">
              <span>${escHtml(w.word)}</span>
              ${grp ? `<span class="word-group-tag">${escHtml(grp)}</span>` : ''}
              <span class="mv-cleanup-reason-tag ${entry.definite ? '' : 'soft'}">${escHtml(entry.reason)}</span>
            </div>
            <div style="font-size:12.5px; color:var(--text-sub); margin-top:3px; line-height:1.4;">${escHtml(meanDisp)}</div>
            ${w.sourceSentence ? `<div style="font-size:11.5px; color:#94A3B8; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">출처: "${escHtml(w.sourceSentence)}"</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  window.openVocabCleanupModal = function () {
    const modal = ensureCleanupModalDom();
    cleanupCandidatesCache = scanPollutedWordsInMyVocab();
    cleanupSelectedIds.clear();
    cleanupCandidatesCache.forEach((entry) => {
      if (entry.definite) cleanupSelectedIds.add(entry.wordObj.id);
    });
    if (cleanupSelectedIds.size === 0 && cleanupCandidatesCache.length > 0) {
      cleanupCandidatesCache.forEach((entry) => cleanupSelectedIds.add(entry.wordObj.id));
    }
    renderCleanupModalList();
    modal.classList.add('open');
  };

  window.toggleSingleCleanupItem = function (wordId) {
    if (cleanupSelectedIds.has(wordId)) cleanupSelectedIds.delete(wordId);
    else cleanupSelectedIds.add(wordId);
    renderCleanupModalList();
  };

  window.toggleAllCleanupItems = function () {
    if (cleanupSelectedIds.size === cleanupCandidatesCache.length) {
      cleanupSelectedIds.clear();
    } else {
      cleanupCandidatesCache.forEach((entry) => cleanupSelectedIds.add(entry.wordObj.id));
    }
    renderCleanupModalList();
  };

  window.executeSelectedVocabCleanup = async function () {
    if (!myUser || cleanupSelectedIds.size === 0) return;
    const ids = Array.from(cleanupSelectedIds);
    const btn = document.getElementById('btnExecVocabCleanup');
    if (btn) { btn.disabled = true; btn.innerText = '정리 중...'; }

    try {
      const idSet = new Set(ids);
      const removedWords = myWords.filter((w) => idSet.has(w.id));
      const removedWordNames = new Set(removedWords.map((w) => String(w.word || '').trim()).filter(Boolean));

      removedWords.forEach((w) => {
        if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(w.word);
      });

      myWords = myWords.filter((w) => !idSet.has(w.id));

      let grpChanged = false;
      ids.forEach((id) => {
        if (typeof wordGroupMap !== 'undefined' && wordGroupMap[id]) {
          delete wordGroupMap[id];
          grpChanged = true;
        }
      });
      if (grpChanged && typeof saveUserGroupsAndMap === 'function') {
        await saveUserGroupsAndMap();
      }

      if (typeof myWrongNotes !== 'undefined' && Array.isArray(myWrongNotes) && removedWordNames.size > 0) {
        const beforeLen = myWrongNotes.length;
        myWrongNotes = myWrongNotes.filter((n) => !removedWordNames.has(String(n.word || '').trim()));
        if (myWrongNotes.length !== beforeLen && typeof saveWrongNotesToLocal === 'function') {
          saveWrongNotesToLocal();
        }
        try {
          await sb.from('wrong_notes').delete().eq('user_id', myUser.userId).in('word', Array.from(removedWordNames));
        } catch (eWn) {}
      }

      await sb.from('words').delete().eq('user_id', myUser.userId).in('id', ids);

      if (typeof window.notifyGlobalXpChanged === 'function') {
        await window.notifyGlobalXpChanged('word_cleanup');
      }
      if (typeof renderMyList === 'function') renderMyList();
      if (typeof generateQuiz === 'function') generateQuiz();

      document.getElementById('mvVocabCleanupModal').classList.remove('open');
      if (typeof showToast === 'function') {
        showToast(`비어휘·오염 항목 ${ids.length}개를 깔끔하게 정리했습니다.`);
      }
    } catch (err) {
      console.warn('[MadeVoca Cleanup Error]', err);
      if (typeof showToast === 'function') {
        showToast('항목 정리 중 일시적인 오류가 발생했습니다. 다시 시도해 주세요.');
      }
    } finally {
      refreshPollutedBannerUI();
    }
  };

  function hookLifecycleAndRenderList() {
    if (typeof window.renderMyList === 'function' && !window.renderMyList.__v93BannerHooked) {
      const origRenderList = window.renderMyList;
      window.renderMyList = function () {
        const r = origRenderList.apply(this, arguments);
        refreshPollutedBannerUI();
        return r;
      };
      window.renderMyList.__v93BannerHooked = true;
    }

    if (typeof window.setupUserView === 'function' && !window.setupUserView.__v93ProfileHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        ensureProfileCleanupRow();
        refreshPollutedBannerUI();
        return r;
      };
      window.setupUserView.__v93ProfileHooked = true;
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab.__v93TabHooked) {
      const origSwitch = window.switchMainTab;
      window.switchMainTab = function () {
        const r = origSwitch.apply(this, arguments);
        ensureProfileCleanupRow();
        refreshPollutedBannerUI();
        return r;
      };
      window.switchMainTab.__v93TabHooked = true;
    }
  }

  function initVocabGuardV93() {
    injectGuardStylesAndDomOnce();
    hookCallGeminiForPromptAndStyle();
    hookPoemResultAndSave();
    hookDisplayQuizAndBuilderGuards();
    hookLifecycleAndRenderList();

    // 0ms prehydrate로 이미 단어 카드가 렌더링된 경우 사전식 문체 통일 & 오염 감지 배너를 즉시 반영
    if (typeof myWords !== 'undefined' && Array.isArray(myWords) && myWords.length > 0 && typeof window.renderMyList === 'function') {
      window.renderMyList();
    } else {
      refreshPollutedBannerUI();
    }
  }

  window.MadeVocaVocabGuard = {
    diagnosePollutedVocabEntry,
    normalizeDictionaryDefinitionTone,
    normalizeStandardPosTag,
    openCleanupModal: function () { window.openVocabCleanupModal(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVocabGuardV93);
  } else {
    initVocabGuardV93();
  }
})();
