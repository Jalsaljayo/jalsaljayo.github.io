// ============================================================================
// 메이드보카 (MadeVoca) v38 경험치(XP) · 주간리그 · 의상실 실시간 통합 정합성 엔진
// - 10번 수파베이스 통합 정합성 SQL 패치(1~4단계) 100% 대응
// ============================================================================
(function () {
  'use strict';

  const INVIS_RE = /[\u3164\u115F\u1160\u2000-\u200F\u2028-\u202F\u205F-\u206F\uFEFF\u00A0\u180E\u0000-\u001F\u007F]/g;

  const syncStore = {
    userId: '',
    lastSyncAt: 0,
    inFlight: null,
    claimsMap: new Map(), // norm_word -> { step12, silver, gold, firstGoldDate }
    snapshot: null
  };

  function cleanText(raw) {
    return String(raw == null ? '' : raw)
      .replace(INVIS_RE, '')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normWordKey(raw) {
    return cleanText(raw).replace(/\s+/g, '');
  }

  // 10_1단계 SQL protect_words_integrity() 트리거와 100% 동일한 국어·고전시가 어휘 검증
  function isValidKoreanOrClassicalVocab(word) {
    const cleaned = cleanText(word);
    if (!cleaned || cleaned.length > 40) return false;
    if (!/[가-힣]/.test(cleaned)) return false;
    if (/[a-zA-Z<>!@#$%^&*=+_{}|\\;"'?`ㄱ-ㅎㅏ-ㅣ]/.test(cleaned)) return false;
    return /^[가-힣\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF\u4E00-\u9FFF\uF900-\uFAFF0-9\s:·ㆍ∙•()/,~∼\[\]\-]+$/.test(cleaned);
  }
  window.isValidKoreanOrClassicalVocab = isValidKoreanOrClassicalVocab;

  // --------------------------------------------------------------------------
  // 1. 서버 단일 스냅샷(get_my_xp_sync_snapshot) + 영구 원장(word_xp_claims) 동기화
  // --------------------------------------------------------------------------
  async function fetchWordXpClaimsMap(uid) {
    if (typeof sb === 'undefined' || !uid) return;
    try {
      const { data, error } = await sb
        .from('word_xp_claims')
        .select('norm_word, claimed_step12, claimed_silver, claimed_gold, first_gold_date')
        .eq('user_id', String(uid).toLowerCase().trim());
      if (error || !Array.isArray(data)) return;

      const nextMap = new Map();
      data.forEach((row) => {
        if (!row || !row.norm_word) return;
        nextMap.set(String(row.norm_word), {
          step12: Boolean(row.claimed_step12),
          silver: Boolean(row.claimed_silver),
          gold: Boolean(row.claimed_gold),
          firstGoldDate: row.first_gold_date ? String(row.first_gold_date).slice(0, 10) : ''
        });
        if (row.claimed_step12 && typeof window.markWordXpSettled === 'function') {
          window.markWordXpSettled(row.norm_word);
        }
      });
      syncStore.claimsMap = nextMap;
    } catch (e) {}
  }

  function applySnapshotToClientState(snap) {
    if (!snap || typeof myUser === 'undefined' || !myUser) return;

    const bonusXp = Math.max(0, Number(snap.bonusXp) || 0);
    const wordXp = Math.max(0, Number(snap.wordXp) || 0);
    const totalXp = Math.max(0, Number(snap.totalXp != null ? snap.totalXp : (bonusXp + wordXp)));
    const spentXp = Math.max(0, Math.min(totalXp, Number(snap.spentXp) || 0));
    const availableXp = Math.max(0, Number(snap.availableXp != null ? snap.availableXp : (totalXp - spentXp)));
    const tickets = Math.max(0, Number(snap.tickets != null ? snap.tickets : 1));
    const guaranteeTickets = Math.max(0, Number(snap.guaranteeTickets != null ? snap.guaranteeTickets : (myUser.guaranteeTickets || 0)));
    const freezes = Math.max(0, Math.min(2, Number(snap.freezes != null ? snap.freezes : (myUser.streakFreezes != null ? myUser.streakFreezes : 1))));
    const streak = Math.max(1, Number(snap.streak != null ? snap.streak : (myUser.streak || 1)));
    const leagueTier = Math.max(0, Math.min(9, Number(snap.leagueTier != null ? snap.leagueTier : (myUser.leagueTier || 0))));
    const weeklyXp = Math.max(0, Number(snap.weeklyXp) || 0);
    const weeklyGold = Math.max(0, Number(snap.weeklyGold) || 0);

    myUser.bonusXp = bonusXp;
    myUser.streak = streak;
    myUser.streakFreezes = freezes;
    myUser.leagueTier = leagueTier;
    myUser.spentXp = spentXp;
    myUser.availableXp = availableXp;
    myUser.weeklyXp = weeklyXp;
    myUser.weeklyGold = weeklyGold;
    myUser.guaranteeTickets = guaranteeTickets;

    syncStore.snapshot = {
      bonusXp, wordXp, totalXp, spentXp, availableXp,
      tickets, guaranteeTickets, freezes, streak, leagueTier, weeklyXp, weeklyGold
    };

    if (snap.bestStreak != null) myUser.bestStreak = Math.max(1, Number(snap.bestStreak) || 1);
    if (snap.quizCorrectTotal != null) myUser.quizCorrectTotal = Math.max(0, Number(snap.quizCorrectTotal) || 0);
    if (snap.bestQuizStreak != null) myUser.bestQuizStreak = Math.max(0, Number(snap.bestQuizStreak) || 0);
    if (snap.repBadge) myUser.repBadge = snap.repBadge;

    if (typeof window.applyAvatarServerSnapshot === 'function') {
      window.applyAvatarServerSnapshot({
        totalXp,
        spentXp,
        availableXp,
        tickets,
        guaranteeTickets: snap.guaranteeTickets,
        dupStamp: snap.dupStamp
      });
    }

    if (window.MadeVocaAchievements && typeof window.MadeVocaAchievements.applyServerSnapshotHint === 'function') {
      window.MadeVocaAchievements.applyServerSnapshotHint(snap);
    }

    if (typeof window.__syncFastSnapWithGroups === 'function') {
      window.__syncFastSnapWithGroups();
    }
  }

  window.getLatestXpSyncSnapshot = function () {
    return syncStore.snapshot;
  };

  window.syncAllXpLeagueAvatarSnapshot = async function (forceNow) {
    if (typeof myUser === 'undefined' || !myUser || !myUser.userId || typeof sb === 'undefined') {
      return null;
    }
    const uid = String(myUser.userId).toLowerCase().trim();
    const nowMs = Date.now();

    if (!forceNow && syncStore.userId === uid && (nowMs - syncStore.lastSyncAt) < 4000 && syncStore.snapshot) {
      return syncStore.snapshot;
    }
    if (syncStore.inFlight) return syncStore.inFlight;

    syncStore.inFlight = (async () => {
      try {
        const [snapRes] = await Promise.all([
          sb.rpc('get_my_xp_sync_snapshot'),
          fetchWordXpClaimsMap(uid)
        ]);

        if (!snapRes.error && snapRes.data) {
          syncStore.userId = uid;
          syncStore.lastSyncAt = Date.now();
          applySnapshotToClientState(snapRes.data);

          if (typeof window.renderMyList === 'function') window.renderMyList();
          if (typeof window.renderStreakFreezeCard === 'function') window.renderStreakFreezeCard();
          if (typeof window.renderBadges === 'function') window.renderBadges();
          return syncStore.snapshot;
        }
      } catch (e) {
      } finally {
        syncStore.inFlight = null;
      }
      return syncStore.snapshot;
    })();

    return syncStore.inFlight;
  };

  window.notifyGlobalXpChanged = async function (sourceTag) {
    const isStudyAction = (
      sourceTag === 'word_insert' ||
      sourceTag === 'word_step' ||
      sourceTag === 'poem_add' ||
      sourceTag === 'poem_add_all' ||
      sourceTag === 'quiz_word_add' ||
      sourceTag === 'quiz_attempt' ||
      sourceTag === 'expr_up' ||
      sourceTag === 'daily_quest'
    );
    if (isStudyAction && typeof window.ensureTodayStudyAttendanceSynced === 'function') {
      await window.ensureTodayStudyAttendanceSynced(true);
    }
    if (typeof window.invalidateLeagueCache === 'function') {
      window.invalidateLeagueCache(sourceTag !== 'league');
    }
    await window.syncAllXpLeagueAvatarSnapshot(true);
    if (window.MadeVocaAchievements && typeof window.MadeVocaAchievements.syncFromServer === 'function') {
      window.MadeVocaAchievements.syncFromServer(true);
    }
  };

  // --------------------------------------------------------------------------
  // 2. 레벨 바 음수(-100 XP) 원천 차단 & 가용 XP 기준 방어권 카드 정합성 보정
  // --------------------------------------------------------------------------
  function patchLevelAndFreezeCalculations() {
    window.getMyTotalXp = function () {
      let xp = Math.max(0, Number(typeof myUser !== 'undefined' && myUser && myUser.bonusXp ? myUser.bonusXp : 0));
      if (typeof window.getUnpersistedAchievementXp === 'function') {
        xp += Math.max(0, Number(window.getUnpersistedAchievementXp()) || 0);
      }
      if (typeof window.getUnpersistedExprUpXp === 'function') {
        xp += Math.max(0, Number(window.getUnpersistedExprUpXp()) || 0);
      }
      if (typeof myWords !== 'undefined' && Array.isArray(myWords)) {
        for (let i = 0; i < myWords.length; i++) {
          const w = myWords[i];
          if (!w) continue;
          const wXp = (typeof w.earnedXp === 'number' && !Number.isNaN(w.earnedXp))
            ? Math.max(0, Math.min(40, w.earnedXp))
            : Math.max(0, Math.min(40, Number(getWordEarnedXp(w)) || 0));
          xp += wXp;
        }
      }
      return Math.max(0, xp);
    };

    const origShopAvail = window.getMyAvailableXpForShop;
    window.getMyAvailableXpForShop = function () {
      const total = window.getMyTotalXp();
      let spentRaw = (typeof myUser !== 'undefined' && myUser && myUser.spentXp != null)
        ? Number(myUser.spentXp)
        : (syncStore.snapshot ? Number(syncStore.snapshot.spentXp) : null);
      if (spentRaw == null || Number.isNaN(spentRaw)) {
        if (typeof origShopAvail === 'function') {
          return Math.max(0, Math.min(total, Number(origShopAvail()) || 0));
        }
        spentRaw = 0;
      }
      const spent = Math.max(0, Math.min(total, spentRaw));
      return Math.max(0, total - spent);
    };

    // 일일 퀘스트 카운트: 서버 claim_daily_quest_bonus와 동일하게 '오늘 생애 최초 GOLD 달성' 어휘만 집계
    window.getTodayDirectGoldCount = function () {
      const todayStr = getNowKST().date;
      if (typeof myWords === 'undefined' || !Array.isArray(myWords)) return 0;
      let cnt = 0;
      for (let i = 0; i < myWords.length; i++) {
        const w = myWords[i];
        if (!w || w.star !== 'GOLD') continue;
        const nk = normWordKey(w.word);
        const claim = syncStore.claimsMap.get(nk);
        if (claim) {
          if (claim.gold && claim.firstGoldDate === todayStr) cnt += 1;
        } else if (w.updatedAt && String(w.updatedAt).indexOf(todayStr) === 0 && (Number(w.earnedXp) || 0) >= 20) {
          cnt += 1;
        }
      }
      return cnt;
    };

    if (typeof window.getLevelInfo === 'function' && !window.getLevelInfo.__v38Clamped) {
      const origGetLv = window.getLevelInfo;
      window.getLevelInfo = function (rawXp) {
        const safeXp = Math.max(0, Number(rawXp) || 0);
        const info = origGetLv(safeXp) || { lv: 1, title: '', min: 0, max: 50, isMax: false };
        const lv = Math.max(1, Math.min(100, Number(info.lv) || 1));
        const isMax = Boolean(info.isMax || lv >= 100);
        const minVal = Math.max(0, Number(info.min) || 0);
        const maxVal = isMax ? minVal : Math.max(minVal + 50, Number(info.max) || (minVal + 50));
        return {
          lv,
          title: '',
          min: minVal,
          max: maxVal,
          isMax
        };
      };
      window.getLevelInfo.__v38Clamped = true;
    }

    if (typeof window.renderMyList === 'function' && !window.renderMyList.__v38Patched) {
      const origRenderMyList = window.renderMyList;
      window.renderMyList = function () {
        const r = origRenderMyList.apply(this, arguments);
        const totalXp = window.getMyTotalXp();
        const lvInfo = window.getLevelInfo(totalXp);
        const isMax = Boolean(lvInfo.isMax || lvInfo.lv >= 100);
        const spanRange = Math.max(1, lvInfo.max - lvInfo.min);
        const pct = isMax ? 100 : Math.max(0, Math.min(100, Math.round((Math.max(0, totalXp - lvInfo.min) / spanRange) * 100)));
        const remainXp = isMax ? 0 : Math.max(0, lvInfo.max - totalXp);

        const elLvl = document.getElementById('lvlBadge');
        if (elLvl && typeof window.getLineIcon === 'function') {
          elLvl.innerHTML = `${window.getLineIcon('spark', 13)} Lv.${lvInfo.lv}`;
        }
        const elTotal = document.getElementById('xpTotalText');
        if (elTotal) elTotal.innerText = `${totalXp} XP`;
        const elNext = document.getElementById('xpNextText');
        if (elNext) elNext.innerText = isMax ? 'MAX 최고 레벨 달성' : `다음 레벨까지 ${remainXp} XP`;
        const elBar = document.getElementById('xpBarFill');
        if (elBar) elBar.style.width = `${pct}%`;

        const todayGold = window.getTodayDirectGoldCount();
        const targetCnt = (typeof DAILY_QUEST_TARGET !== 'undefined') ? DAILY_QUEST_TARGET : 3;
        const qPct = Math.max(0, Math.min(100, Math.round((todayGold / targetCnt) * 100)));
        const qFill = document.getElementById('dailyQuestFill');
        if (qFill) qFill.style.width = `${qPct}%`;
        const qTxt = document.getElementById('dailyQuestText');
        if (qTxt) qTxt.innerText = `${Math.min(todayGold, targetCnt)} / ${targetCnt}`;

        const streakNow = Math.max(1, Number(typeof myUser !== 'undefined' && myUser && myUser.streak) || 1);
        const bonusAmt = typeof window.getDailyQuestBonusXp === 'function' ? window.getDailyQuestBonusXp(streakNow) : 20;
        const claimed = Boolean(typeof dailyQuizCache !== 'undefined' && dailyQuizCache && dailyQuizCache.questClaimed);
        const qBtn = document.getElementById('btnClaimDailyQuest');
        if (qBtn) {
          if (todayGold >= targetCnt && !claimed) {
            qBtn.style.display = 'block';
            qBtn.disabled = false;
            qBtn.innerText = `오늘의 목표 보너스 +${bonusAmt} XP 받기`;
          } else {
            qBtn.style.display = 'none';
          }
        }

        // 활동·기록 벤토 타일(목표 0/3)도 동일 기준으로 즉시 동기화
        const bTile = document.getElementById('mvBentoTileQuest');
        const bVal = document.getElementById('mvBentoQuestVal');
        const bSub = document.getElementById('mvBentoQuestSub');
        const bDot = document.getElementById('mvBentoQuestDot');
        const questReady = (todayGold >= targetCnt && !claimed);
        if (bVal) bVal.innerText = claimed ? '완료 ✓' : `${Math.min(todayGold, targetCnt)} / ${targetCnt}`;
        if (bTile) bTile.classList.toggle('highlight-gold', questReady);
        if (bDot) bDot.classList.toggle('show', questReady);
        if (bSub) {
          if (questReady) bSub.innerText = `+${bonusAmt} XP 받기!`;
          else if (claimed) bSub.innerText = `+${bonusAmt} XP 완료`;
          else bSub.innerText = '4단계 3개';
        }
        if (typeof window.syncManualStreakClaimUI === 'function') {
          window.syncManualStreakClaimUI();
        }
        return r;
      };
      window.renderMyList.__v38Patched = true;
    }

    if (typeof window.renderStreakFreezeCard === 'function' && !window.renderStreakFreezeCard.__v38Patched) {
      const origFreeze = window.renderStreakFreezeCard;
      window.renderStreakFreezeCard = function () {
        const r = origFreeze.apply(this, arguments);
        const btnBuy = document.getElementById('btnBuyFreezeXp');
        const maxFrz = (typeof MAX_STREAK_FREEZES !== 'undefined') ? MAX_STREAK_FREEZES : 2;
        const costXp = (typeof STREAK_FREEZE_XP_COST !== 'undefined') ? STREAK_FREEZE_XP_COST : 50;
        const freezes = Math.max(0, Math.min(maxFrz, Number(myUser && myUser.streakFreezes != null ? myUser.streakFreezes : 1)));
        const availXp = window.getMyAvailableXpForShop();
        if (btnBuy) {
          if (freezes >= maxFrz) {
            btnBuy.disabled = true;
            btnBuy.innerText = `최대 장착 완료 (${maxFrz}/${maxFrz})`;
          } else if (availXp < costXp) {
            btnBuy.disabled = true;
            btnBuy.innerText = `${costXp} XP 충전 (${availXp} XP 가용)`;
          } else {
            btnBuy.disabled = false;
            btnBuy.innerText = `${costXp} XP로 충전`;
          }
        }
        return r;
      };
      window.renderStreakFreezeCard.__v38Patched = true;
    }
  }

  // --------------------------------------------------------------------------
  // 3. 단어 등록 · 3/4단계 · 편집 · 고전시가 · 삭제 서버 실측 XP 동기화
  // --------------------------------------------------------------------------
  async function syncSingleWordRowFromDb(wordId, localItem) {
    if (!wordId || typeof sb === 'undefined') return null;
    try {
      const { data, error } = await sb
        .from('words')
        .select('id, word, star, earned_xp, is_csv, updated_at')
        .eq('id', wordId)
        .maybeSingle();
      if (!error && data) {
        const target = localItem || (Array.isArray(myWords) ? myWords.find((w) => w.id === wordId) : null);
        if (target) {
          target.earnedXp = Math.max(0, Number(data.earned_xp) || 0);
          if (data.star) target.star = data.star;
          if (data.updated_at) target.updatedAt = data.updated_at;
          target.isCsv = Boolean(data.is_csv) || String(data.id || '').startsWith('WCSV_');
        }
        return data;
      }
    } catch (e) {}
    return null;
  }

  function patchWordMutationsForExactXp() {
    window.doSaveMandatoryStep12 = async function () {
      const inpW = document.getElementById('inpW');
      const inpSrc = document.getElementById('inpSrc');
      const w = cleanText(inpW ? inpW.value : '');
      const src = cleanText(inpSrc ? inpSrc.value : '');

      if (!w) {
        showToast('단어를 입력해 주세요.');
        if (inpW) inpW.focus();
        return;
      }
      if (!isValidKoreanOrClassicalVocab(w)) {
        showToast('국어 어휘 전용 단어장입니다. 영문·특수태그 없이 완성형 한글 어휘로 입력해 주세요.');
        if (inpW) inpW.focus();
        return;
      }

      const normW = normWordKey(w);
      const dup = (myWords || []).find((item) => normWordKey(item.word) === normW);
      if (dup) {
        if (window.MadeVocaTutorial && typeof window.MadeVocaTutorial.isActive === 'function' && window.MadeVocaTutorial.isActive()) {
          if (typeof window.MadeVocaTutorial.fillStep12Sample === 'function') {
            window.MadeVocaTutorial.fillStep12Sample();
          }
          showToast(`'${dup.word}' 단어는 이미 보유 중이어서 미등록 예시 어휘로 자동 채웠어요! [의미 찾기]를 눌러주세요.`);
          return;
        }
        showToast(`'${dup.word}' 단어는 이미 등록되어 있어 해당 단어로 이동합니다.`);
        window.openBuilder(dup.id);
        return;
      }
      if (!src || src.length < 4) {
        showToast('단어가 쓰인 문장을 4자 이상 입력해 주세요.');
        if (inpSrc) inpSrc.focus();
        return;
      }

      const btn = document.getElementById('btnS12');
      if (btn) {
        btn.disabled = true;
        btn.innerText = '문맥에 따른 단어 의미 찾는 중...';
      }

      const claimRec = syncStore.claimsMap.get(normW);
      const alreadyClaimed12 = Boolean((claimRec && claimRec.step12) || (typeof window.wasWordXpPreviouslySettled === 'function' && window.wasWordXpPreviouslySettled(w)));
      const initialStep12Xp = alreadyClaimed12 ? 0 : XP_STEP12_DIRECT;

      const kst = getNowKST();
      const newId = 'W_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const assignedGroup = (typeof groupFilter !== 'undefined' && groupFilter !== 'ALL') ? groupFilter : '';
      const targetItem = {
        id: newId, userId: myUser.userId, userName: myUser.name, word: w,
        meaning: '문맥 의미를 불러오는 중...', sourceSentence: src, aiMeaning: '',
        synonyms: '', antonyms: '', mySentence: '', aiFeedback: '',
        star: 'BRONZE', isCsv: false, earnedXp: initialStep12Xp,
        reRegistered: alreadyClaimed12,
        groupName: assignedGroup, updatedAt: kst.full
      };

      try {
        if (assignedGroup) {
          wordGroupMap[newId] = assignedGroup;
          saveUserGroupsAndMap();
        }
        myWords.unshift(targetItem);
        curItem = targetItem;
        playRewardSound('BRONZE');
        syncBuilder();

        const res = await findContextualMeaningFromDbAndAi(w, src);
        targetItem.meaning = res.pureMeaning;
        targetItem.aiMeaning = res.displayMeaning;
        targetItem.aiSucceeded = res.aiSucceeded;

        if (btn) { btn.disabled = false; btn.innerText = '의미 찾기'; }
        if (curItem && curItem.id === targetItem.id) {
          syncBuilder();
          renderStep12Summary();
        }
        renderMyList();
        if (window.MadeVocaTutorial && typeof window.MadeVocaTutorial.notifyStepAdvance === 'function') {
          window.MadeVocaTutorial.notifyStepAdvance();
        }

        const { data: insRow, error: insErr } = await sb.from('words').insert({
          id: newId, user_id: myUser.userId, user_name: myUser.name, word: w,
          meaning: targetItem.meaning, source_sentence: src, ai_meaning: targetItem.aiMeaning,
          star: 'BRONZE', updated_at: kst.full
        }).select('earned_xp, star, updated_at').maybeSingle();

        if (!insErr && insRow) {
          const actualXp = Math.max(0, Number(insRow.earned_xp) || 0);
          targetItem.earnedXp = actualXp;
          if (insRow.updated_at) targetItem.updatedAt = insRow.updated_at;
          if (actualXp === 0) {
            targetItem.reRegistered = true;
            if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(w);
          }
          if (curItem && curItem.id === targetItem.id) syncBuilder();
          showToast(actualXp > 0
            ? `1·2단계 저장 및 문맥 의미 추출 완료 (+${actualXp} XP)`
            : '1·2단계 재등록 완료 (이전 학습 보상 수령 완료 · 0 XP)');
        } else {
          showToast(initialStep12Xp > 0
            ? '1·2단계 저장 및 문맥 의미 추출 완료 (+10 XP)'
            : '1·2단계 재등록 완료 (이전 등록 이력 · 0 XP)');
        }

        await window.notifyGlobalXpChanged('word_insert');
      } catch (err) {
        console.warn('[MadeVoca v38] 1·2단계 저장 예외:', err);
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = '의미 찾기'; }
      }
    };

    // 3단계 · 4단계: 서버 확정 earned_xp 재조회 동기화
    ['doStep3CheckSynAnt', 'doStep4MySentence'].forEach((fnName) => {
      const baseFn = window[fnName];
      if (typeof baseFn === 'function' && !baseFn.__v38ExactHooked) {
        window[fnName] = async function () {
          const targetRef = (typeof curItem !== 'undefined') ? curItem : null;
          const prevXp = targetRef ? Math.max(0, Number(targetRef.earnedXp) || 0) : 0;
          const res = await baseFn.apply(this, arguments);

          if (targetRef && targetRef.id) {
            const dbRow = await syncSingleWordRowFromDb(targetRef.id, targetRef);
            if (dbRow) {
              const actualXp = Math.max(0, Number(dbRow.earned_xp) || 0);
              const delta = Math.max(0, actualXp - prevXp);
              if (delta === 0 && ((fnName === 'doStep3CheckSynAnt' && dbRow.star === 'SILVER') || (fnName === 'doStep4MySentence' && dbRow.star === 'GOLD'))) {
                showToast('학습 단계가 반영되었습니다 (이전 달성 이력 어휘 · 추가 0 XP)');
              }
              if (typeof curItem !== 'undefined' && curItem && curItem.id === targetRef.id && typeof window.syncBuilder === 'function') {
                window.syncBuilder();
              }
            }
            await window.notifyGlobalXpChanged('word_step');

            if (fnName === 'doStep4MySentence' && targetRef.star === 'GOLD' && !dailyQuizCache.questClaimed) {
              if (window.getTodayDirectGoldCount() >= DAILY_QUEST_TARGET) {
                if (typeof window.renderMyList === 'function') window.renderMyList();
                setTimeout(() => {
                  if (typeof window.showToast === 'function') {
                    window.showToast('🔥 연속학습 보너스 달성! [활동·기록] 탭에서 버튼을 눌러 받아가세요!');
                  }
                }, 650);
              }
            }
          }
          return res;
        };
        window[fnName].__v38ExactHooked = true;
      }
    });

    // 고전시가 어휘 추가
    if (typeof window.addSinglePoemWordToVocab === 'function' && !window.addSinglePoemWordToVocab.__v38Patched) {
      const origAddPoem = window.addSinglePoemWordToVocab;
      window.addSinglePoemWordToVocab = async function (idx, silent) {
        const ok = await origAddPoem.apply(this, arguments);
        if (ok && Array.isArray(myWords) && myWords[0]) {
          await syncSingleWordRowFromDb(myWords[0].id, myWords[0]);
          if (!silent) await window.notifyGlobalXpChanged('poem_add');
        }
        return ok;
      };
      window.addSinglePoemWordToVocab.__v38Patched = true;
    }

    if (typeof window.addAllPoemWordsToVocab === 'function' && !window.addAllPoemWordsToVocab.__v38Patched) {
      const origAddAllPoem = window.addAllPoemWordsToVocab;
      window.addAllPoemWordsToVocab = async function () {
        const r = await origAddAllPoem.apply(this, arguments);
        await window.notifyGlobalXpChanged('poem_add_all');
        return r;
      };
      window.addAllPoemWordsToVocab.__v38Patched = true;
    }

    if (typeof window.addCurrentQuizWordToMyVocab === 'function' && !window.addCurrentQuizWordToMyVocab.__v38Patched) {
      const origAddQuizW = window.addCurrentQuizWordToMyVocab;
      window.addCurrentQuizWordToMyVocab = async function () {
        const ok = await origAddQuizW.apply(this, arguments);
        if (ok && Array.isArray(myWords) && myWords[0]) {
          await syncSingleWordRowFromDb(myWords[0].id, myWords[0]);
          await window.notifyGlobalXpChanged('quiz_word_add');
        }
        return ok;
      };
      window.addCurrentQuizWordToMyVocab.__v38Patched = true;
    }

    // 단어 편집 저장
    if (typeof window.saveWordEditModal === 'function' && !window.saveWordEditModal.__v38Patched) {
      const origEditSave = window.saveWordEditModal;
      window.saveWordEditModal = async function () {
        const targetId = (typeof dotMenuTargetWordId !== 'undefined') ? dotMenuTargetWordId : null;
        const r = await origEditSave.apply(this, arguments);
        if (targetId) {
          await syncSingleWordRowFromDb(targetId, null);
          await window.notifyGlobalXpChanged('word_edit');
        }
        return r;
      };
      window.saveWordEditModal.__v38Patched = true;
    }

    // 단어 삭제 (점 메뉴 & 상세 화면): 삭제 직후 서버 spentXp 부채 보정 및 주간리그 차감분 즉시 반영
    window.deleteWordFromDotMenu = function () {
      const target = (typeof myWords !== 'undefined' ? myWords : []).find((w) => w.id === dotMenuTargetWordId);
      if (!target) return;
      closeWordDotMenu();
      window.openMvActionSheet({
        title: '단어 삭제',
        desc: `'${target.word}' 단어를 단어장에서 삭제할까요?\n(이미 수령한 학습 경험치 이력은 서버 원장에 기록되어 재등록 시 중복 지급되지 않습니다.)`,
        confirmText: '삭제하기',
        danger: true,
        onConfirm: async function () {
          if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(target.word);
          myWords = myWords.filter((w) => w.id !== target.id);
          if (wordGroupMap[target.id]) {
            delete wordGroupMap[target.id];
            saveUserGroupsAndMap();
          }
          renderMyList();
          try {
            await sb.from('words').delete().eq('id', target.id);
          } catch (e) {}
          await window.notifyGlobalXpChanged('word_delete');
          showToast('단어가 삭제되었습니다.');
        }
      });
    };

    window.doDelete = function () {
      if (typeof curItem === 'undefined' || !curItem) return;
      const target = curItem;
      window.openMvActionSheet({
        title: '단어 삭제',
        desc: `'${target.word}' 단어를 삭제하고 목록으로 돌아갈까요?`,
        confirmText: '삭제하기',
        danger: true,
        onConfirm: async function () {
          if (typeof window.markWordXpSettled === 'function') window.markWordXpSettled(target.word);
          myWords = myWords.filter((w) => w.id !== target.id);
          if (wordGroupMap[target.id]) {
            delete wordGroupMap[target.id];
            saveUserGroupsAndMap();
          }
          goToList();
          try {
            await sb.from('words').delete().eq('id', target.id);
          } catch (e) {}
          await window.notifyGlobalXpChanged('word_delete');
          showToast('단어가 삭제되었습니다.');
        }
      });
    };
  }

  // --------------------------------------------------------------------------
  // 4. 방어권 구매 · 일일 퀘스트 · 퀴즈 정답 시 의상실/주간리그 실시간 동기화
  // --------------------------------------------------------------------------
  function patchQuestQuizAndFreezeRpcs() {
    window.buyStreakFreezeWithXp = function () {
      if (!myUser) return;
      const curFreezes = Number(myUser.streakFreezes != null ? myUser.streakFreezes : 1);
      if (curFreezes >= MAX_STREAK_FREEZES) {
        showToast(`방어권은 최대 ${MAX_STREAK_FREEZES}개까지 보유할 수 있습니다.`);
        return;
      }
      const availXp = window.getMyAvailableXpForShop();
      if (availXp < STREAK_FREEZE_XP_COST) {
        showToast(`방어권 장착에는 가용 경험치 ${STREAK_FREEZE_XP_COST} XP가 필요합니다. (현재 ${availXp} XP 가용)`);
        return;
      }
      window.openMvActionSheet({
        title: '방어권 장착',
        desc: `가용 경험치 중 ${STREAK_FREEZE_XP_COST} XP를 사용하여 결석 시 연속 학습을 지켜주는 방어권 1개를 장착할까요?\n(누적 레벨과 주간리그 점수는 깎이지 않습니다.)`,
        confirmText: `${STREAK_FREEZE_XP_COST} XP로 장착`,
        danger: false,
        onConfirm: async function () {
          const btn = document.getElementById('btnBuyFreezeXp');
          if (btn) btn.disabled = true;
          try {
            const { data: res, error } = await sb.rpc('buy_streak_freeze_xp');
            if (error) throw error;
            if (res) {
              if (res.freezes != null) myUser.streakFreezes = Number(res.freezes);
              if (res.bonusXp != null) myUser.bonusXp = Number(res.bonusXp);
              if (res.spentXp != null) myUser.spentXp = Number(res.spentXp);
              if (res.availableXp != null) myUser.availableXp = Number(res.availableXp);
              if (typeof window.applyAvatarServerSnapshot === 'function') {
                window.applyAvatarServerSnapshot(res);
              }
            }
            playRewardSound('TICKET');
            await window.syncAllXpLeagueAvatarSnapshot(true);
            showToast(`❄️ 방어권 장착 완료! (${myUser.streakFreezes}/${MAX_STREAK_FREEZES})`);
          } catch (err) {
            const msg = String((err && err.message) || '');
            if (msg.includes('NOT_ENOUGH_XP')) showToast('가용 XP가 부족합니다.');
            else if (msg.includes('MAX_FREEZES_REACHED')) showToast('이미 방어권이 가득 차 있습니다.');
            else showToast('방어권 장착 중 오류가 발생했습니다.');
          } finally {
            renderMyList();
            renderStreakFreezeCard();
          }
        }
      });
    };

    window.claimDailyQuestBonus = async function (silentAuto = false) {
      if (silentAuto) return; // 자동 지급 완전 금지 — 반드시 사용자가 버튼을 눌렀을 때만 수령!
      if (!myUser || dailyQuizCache.questClaimed) return;
      const todayGold = window.getTodayDirectGoldCount();
      if (todayGold < DAILY_QUEST_TARGET) {
        showToast(`오늘 새로 완성한 4단계(GOLD) 단어 ${DAILY_QUEST_TARGET}개를 달성하면 받을 수 있어요.`);
        return;
      }

      const btn = document.getElementById('btnClaimDailyQuest');
      const sBtn = document.getElementById('btnClaimStreakSheetBonus');
      const banBtn = document.getElementById('btnClaimStreakBanner');
      if (btn) { btn.disabled = true; btn.innerText = '보너스 지급 중...'; }
      if (sBtn) { sBtn.disabled = true; sBtn.innerText = '보너스 지급 중...'; }
      if (banBtn) { banBtn.disabled = true; banBtn.innerText = '지급 중...'; }

      try {
        const { data: res, error } = await sb.rpc('claim_daily_quest_bonus');
        if (error) {
          const msg = String(error.message || '');
          if (msg.includes('QUEST_NOT_COMPLETE')) {
            await window.syncAllXpLeagueAvatarSnapshot(true);
            showToast('오늘 새로 완성한 4단계(GOLD) 단어 3개가 필요합니다.');
            return;
          }
          showToast('보너스 수령 중 통신 오류가 발생했습니다.');
          return;
        }
        if (res) {
          dailyQuizCache.questClaimed = true;
          saveLocalQuestFallbackState({ questClaimed: true });
          if (res.bonusXp != null) myUser.bonusXp = Number(res.bonusXp);
          if (res.freezes != null) myUser.streakFreezes = Number(res.freezes);
          const streakCnt = Math.max(1, Number(myUser.streak) || 1);
          const rewardXp = Number(res.rewardXp) || getDailyQuestBonusXp(streakCnt);
          const gotFreeze = Boolean(res.milestoneFreezeGiven);

          // 열려 있는 연속/목표 바텀시트 닫고 축하 오버레이 + 진동 액션 실행
          ['mvStreakSheetModal', 'mvQuestSheetModal'].forEach((mid) => {
            const mEl = document.getElementById(mid);
            if (mEl) mEl.classList.remove('open');
          });

          if (!res.alreadyClaimed) {
            if (typeof window.openStreakBonusCeleb === 'function') {
              window.openStreakBonusCeleb(streakCnt, rewardXp, gotFreeze);
            } else {
              playRewardSound('GOLD');
              fireConfetti(true);
              try { if (navigator && navigator.vibrate) navigator.vibrate([40, 45, 75, 45, 135]); } catch (ev) {}
              showToast(
                gotFreeze
                  ? `🔥 ${streakCnt}일 연속학습 보너스 +${rewardXp} XP & 무료 방어권 +1개 획득!`
                  : `🔥 ${streakCnt}일 연속학습 보너스 +${rewardXp} XP 획득!`
              );
            }
          }
          await window.notifyGlobalXpChanged('daily_quest');
        }
      } catch (e) {
      } finally {
        renderMyList();
        renderStreakFreezeCard();
      }
    };

    if (typeof window.checkQuizAnswer === 'function' && !window.checkQuizAnswer.__v38Patched) {
      const origCheckQuiz = window.checkQuizAnswer;
      window.checkQuizAnswer = async function (btnEl, choiceIdx) {
        const prevBonus = Number(myUser && myUser.bonusXp) || 0;
        const r = await origCheckQuiz.apply(this, arguments);
        if (typeof window.ensureTodayStudyAttendanceSynced === 'function') {
          await window.ensureTodayStudyAttendanceSynced(true);
        }
        const nextBonus = Number(myUser && myUser.bonusXp) || 0;
        if (nextBonus !== prevBonus) {
          await window.notifyGlobalXpChanged('quiz_attempt');
        }
        return r;
      };
      window.checkQuizAnswer.__v38Patched = true;
    }
  }

  // --------------------------------------------------------------------------
  // 5. 로그인 · 탭 전환 · 포커스 복귀 라이프사이클 연결
  // --------------------------------------------------------------------------
  function hookLifecycleSync() {
    if (typeof window.setupUserView === 'function' && !window.setupUserView.__v38SyncHooked) {
      const origSetup = window.setupUserView;
      window.setupUserView = function () {
        const r = origSetup.apply(this, arguments);
        window.syncAllXpLeagueAvatarSnapshot(true);
        return r;
      };
      window.setupUserView.__v38SyncHooked = true;
    }

    if (typeof window.switchMainTab === 'function' && !window.switchMainTab.__v38SyncHooked) {
      const origSwitch = window.switchMainTab;
      window.switchMainTab = async function (tabName, tabIdx) {
        const r = await origSwitch.apply(this, arguments);
        if (tabName === 'words' || tabName === 'quiz' || tabName === 'profile') {
          window.syncAllXpLeagueAvatarSnapshot(false);
        } else if (tabName === 'rank' && typeof window.loadRankingIfDirty === 'function') {
          window.loadRankingIfDirty();
        }
        return r;
      };
      window.switchMainTab.__v38SyncHooked = true;
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && typeof myUser !== 'undefined' && myUser && myUser.userId) {
        if (typeof window.ensureTodayStudyAttendanceSynced === 'function') {
          window.ensureTodayStudyAttendanceSynced(false);
        }
        if (Date.now() - syncStore.lastSyncAt > 15000) {
          window.syncAllXpLeagueAvatarSnapshot(true);
          if (typeof currentMainTabName !== 'undefined' && currentMainTabName === 'rank' && typeof window.loadRanking === 'function') {
            window.loadRanking();
          }
        }
      }
    });
  }

  function initV38Engine() {
    patchLevelAndFreezeCalculations();
    patchWordMutationsForExactXp();
    patchQuestQuizAndFreezeRpcs();
    hookLifecycleSync();
    if (typeof myUser !== 'undefined' && myUser && myUser.userId) {
      window.syncAllXpLeagueAvatarSnapshot(true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initV38Engine);
  } else {
    initV38Engine();
  }
})();
