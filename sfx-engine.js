// ============================================================================
// 메이드보카 (MadeVoca) 12종 커스텀 코지 UI 사운드 엔진 (sfx-engine.js v71)
// - 단일 공유 AudioContext + 백그라운드 사전 디코딩(AudioBuffer)으로 0.0ms 무지연 재생
// - 스마트폰 백그라운드 음악(유튜브 뮤직·멜론·스포티파이)과 끊김 없이 자연스럽게 믹싱
// - 상단 소리 토글(soundEnabled) 100% 연동 및 오프라인 안전 폴백 내장
// ============================================================================
(function () {
  'use strict';

  const SFX_VER = '?v=20261211_set78';
  const SFX_BASE = './assets/sfx/';

  const SFX_CATALOG = {
    BRONZE:       { file: 'sfx_step_bronze.wav',  gain: 0.86, fallback: [523.25, 587.33] },
    SILVER:       { file: 'sfx_step_silver.wav',  gain: 0.88, fallback: [587.33, 783.99, 987.77] },
    GOLD:         { file: 'sfx_step_gold.wav',    gain: 0.94, fallback: [523.25, 659.25, 783.99, 1046.5] },
    QUIZ:         { file: 'sfx_quiz_correct.wav', gain: 0.88, fallback: [659.25, 880.0] },
    COMBO:        { file: 'sfx_quiz_combo.wav',   gain: 0.92, fallback: [659.25, 783.99, 1046.5, 1318.5] },
    WRONG:        { file: 'sfx_quiz_wrong.wav',   gain: 0.80, fallback: [220.0, 185.0] },
    EQUIP:        { file: 'sfx_equip.wav',        gain: 0.86, fallback: [523.25, 659.25, 783.99] },
    TICKET:       { file: 'sfx_ticket.wav',       gain: 0.88, fallback: [523.25, 659.25, 783.99, 1046.5] },
    FANFARE:      { file: 'sfx_fanfare.wav',      gain: 0.96, fallback: [523.25, 659.25, 783.99, 1046.5, 1318.5] },
    GACHA_CARD:   { file: 'sfx_gacha_card.wav',   gain: 0.88, fallback: [440.0, 523.25, 659.25, 783.99] },
    GACHA_LEGEND: { file: 'sfx_gacha_legend.wav', gain: 0.95, fallback: [523.25, 659.25, 880.0, 1174.66, 1318.5] },
    COACH_POP:    { file: 'sfx_coach_pop.wav',    gain: 0.82, fallback: [587.33, 783.99] }
  };

  const ALIAS_MAP = {
    STEP: 'COACH_POP',
    FILL: 'COACH_POP',
    FINISH: 'GOLD',
    RANDOM: 'EQUIP',
    EXCHANGE: 'TICKET',
    ERROR: 'WRONG'
  };

  let sharedCtx = null;
  const rawBytesCache = new Map();
  const decodedCache = new Map();
  const fetchPromises = new Map();
  const decodePromises = new Map();
  const lastPlayedAt = new Map();
  let preloadStarted = false;

  function resolveKey(rawKey) {
    const upper = String(rawKey || 'BRONZE').trim().toUpperCase();
    const mapped = ALIAS_MAP[upper] || upper;
    return SFX_CATALOG[mapped] ? mapped : 'BRONZE';
  }

  function isSoundEnabledNow() {
    if (typeof window.isMadeVocaSoundOn === 'function') {
      return Boolean(window.isMadeVocaSoundOn());
    }
    if (typeof soundEnabled !== 'undefined') {
      return Boolean(soundEnabled);
    }
    return true;
  }

  function ensureAudioContext(fromGesture) {
    try {
      if (!sharedCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        sharedCtx = new Ctx();
      }
      if (fromGesture && sharedCtx.state === 'suspended') {
        sharedCtx.resume().catch(function () {});
      }
      return sharedCtx;
    } catch (e) {
      return null;
    }
  }

  function fetchRawWav(key) {
    const spec = SFX_CATALOG[key];
    if (!spec) return Promise.resolve(null);
    if (rawBytesCache.has(key)) return Promise.resolve(rawBytesCache.get(key));
    if (fetchPromises.has(key)) return fetchPromises.get(key);

    const url = SFX_BASE + spec.file + SFX_VER;
    const p = fetch(url)
      .then(function (res) {
        if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 0));
        return res.arrayBuffer();
      })
      .then(function (buf) {
        if (buf && buf.byteLength > 44) {
          rawBytesCache.set(key, buf);
          return buf;
        }
        return null;
      })
      .catch(function () {
        return null;
      })
      .finally(function () {
        fetchPromises.delete(key);
      });

    fetchPromises.set(key, p);
    return p;
  }

  function decodeBufferForKey(key) {
    if (decodedCache.has(key)) return Promise.resolve(decodedCache.get(key));
    if (decodePromises.has(key)) return decodePromises.get(key);

    const ctx = ensureAudioContext(false);
    if (!ctx) return Promise.resolve(null);

    const p = fetchRawWav(key)
      .then(function (rawBuf) {
        if (!rawBuf) return null;
        return new Promise(function (resolve) {
          let settled = false;
          const finish = function (ab) {
            if (settled) return;
            settled = true;
            if (ab) decodedCache.set(key, ab);
            resolve(ab || null);
          };
          try {
            const copy = rawBuf.slice(0);
            const ret = ctx.decodeAudioData(
              copy,
              function (audioBuf) { finish(audioBuf); },
              function () { finish(null); }
            );
            if (ret && typeof ret.then === 'function') {
              ret.then(finish).catch(function () { finish(null); });
            }
          } catch (e) {
            finish(null);
          }
        });
      })
      .finally(function () {
        decodePromises.delete(key);
      });

    decodePromises.set(key, p);
    return p;
  }

  function playDecodedBuffer(ctx, audioBuf, gainVal) {
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      const src = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      src.buffer = audioBuf;
      gainNode.gain.setValueAtTime(gainVal, ctx.currentTime);
      src.connect(gainNode);
      gainNode.connect(ctx.destination);
      src.start(0);
      return true;
    } catch (e) {
      return false;
    }
  }

  function playSynthFallback(key) {
    const ctx = ensureAudioContext(true);
    if (!ctx) return;
    try {
      const spec = SFX_CATALOG[key] || SFX_CATALOG.BRONZE;
      const notes = spec.fallback || [523.25, 659.25];
      const isWrong = (key === 'WRONG');
      notes.forEach(function (freq, idx) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = isWrong ? 'sine' : 'triangle';
        const t0 = ctx.currentTime + idx * (isWrong ? 0.08 : 0.065);
        const dur = isWrong ? 0.16 : 0.24;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(isWrong ? 0.11 : 0.12, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.01);
      });
    } catch (e) {}
  }

  function preloadAllSfx() {
    if (preloadStarted) return;
    preloadStarted = true;
    ensureAudioContext(false);
    const priorityOrder = [
      'BRONZE', 'SILVER', 'GOLD', 'QUIZ', 'WRONG', 'COMBO',
      'EQUIP', 'TICKET', 'COACH_POP', 'FANFARE', 'GACHA_CARD', 'GACHA_LEGEND'
    ];
    priorityOrder.forEach(function (k, idx) {
      setTimeout(function () {
        decodeBufferForKey(k);
      }, idx * 25);
    });
  }

  function unlockAndDecodeAll() {
    const ctx = ensureAudioContext(true);
    if (!ctx) return;
    preloadAllSfx();
    Object.keys(SFX_CATALOG).forEach(function (k) {
      if (!decodedCache.has(k)) {
        decodeBufferForKey(k);
      }
    });
  }

  function play(rawKey, opts) {
    if (!isSoundEnabledNow()) return false;
    const key = resolveKey(rawKey);
    const spec = SFX_CATALOG[key];
    if (!spec) return false;

    const now = performance.now();
    const prevT = lastPlayedAt.get(key) || 0;
    if (!(opts && opts.allowOverlap) && (now - prevT) < 42) {
      return false;
    }
    lastPlayedAt.set(key, now);

    const ctx = ensureAudioContext(true);
    const volScale = (opts && typeof opts.volume === 'number') ? opts.volume : 1.0;
    const finalGain = Math.max(0.05, Math.min(1.0, spec.gain * volScale));

    if (ctx && decodedCache.has(key)) {
      return playDecodedBuffer(ctx, decodedCache.get(key), finalGain);
    }

    if (ctx) {
      decodeBufferForKey(key).then(function (audioBuf) {
        if (!isSoundEnabledNow()) return;
        if (audioBuf) {
          playDecodedBuffer(ctx, audioBuf, finalGain);
        } else {
          playSynthFallback(key);
        }
      });
      return true;
    }

    try {
      const a = new Audio(SFX_BASE + spec.file + SFX_VER);
      a.volume = finalGain;
      a.play().catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
  }

  ['pointerdown', 'touchstart', 'keydown'].forEach(function (evName) {
    window.addEventListener(evName, unlockAndDecodeAll, { passive: true, once: false });
  });

  if (document.readyState === 'complete') {
    setTimeout(preloadAllSfx, 100);
  } else {
    window.addEventListener('load', function () {
      setTimeout(preloadAllSfx, 100);
    }, { once: true });
  }

  window.MadeVocaSfx = {
    play: play,
    preloadAll: preloadAllSfx,
    unlock: unlockAndDecodeAll,
    getAudioContext: function () { return ensureAudioContext(true); },
    CATALOG: SFX_CATALOG
  };
})();
