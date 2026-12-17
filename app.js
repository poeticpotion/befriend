(function () {
  "use strict";

  // =====================================================================
  // 1. CONSTANTS & DECK REFERENCES (DATA LOADED FROM decks.js)
  // =====================================================================
  const STORAGE_KEY = "befriend_v24_state";
  const LEGACY_V23_STORAGE_KEY = "befriend_v23_state";
  const ALL_WILDCARD_IDS = ["d07", "d08", "d09", "d10", "d11", "d12"];
  const WILDCARD_PRESETS = {
    all: ["d07", "d08", "d09", "d10", "d11", "d12"],
    chill: ["d07", "d09", "d10"],
    fast: ["d07", "d08", "d11", "d12"]
  };
  const CADENCE_INTERVALS = { subtle: 3, balanced: 2, lively: 1 };

  const {
    LEVEL_INFO,
    DECKS: BASE_DECKS,
    WILDCARD_MODAL_SUBS,
    FINAL_CARDS,
    DIG_DEEPER_POOL: BASE_DIG_DEEPER_POOL,
    CARD_DIG_DEEPER: BASE_CARD_DIG_DEEPER = {},
    MIND_STAKES_MISSED
  } = window.BEFRIEND_DECKS;

  const EDITIONS_PACK = window.BEFRIEND_EDITIONS || {};
  const EDITION_DECKS = Array.isArray(EDITIONS_PACK.DECKS) ? EDITIONS_PACK.DECKS : [];
  const DECKS = [
    ...BASE_DECKS.map(d => Object.assign({ category: d.kind, addressing: "friend" }, d)),
    ...EDITION_DECKS.map(d => Object.assign({ kind: "edition", category: "edition", addressing: "table" }, d))
  ];
  const CARD_DIG_DEEPER = Object.assign({}, BASE_CARD_DIG_DEEPER, EDITIONS_PACK.CARD_DIG_DEEPER || {});
  const DIG_DEEPER_POOL = Object.assign({}, BASE_DIG_DEEPER_POOL, EDITIONS_PACK.DIG_DEEPER_POOL || {});

  // =====================================================================
  // 2. ROUND PACING MATH, STATE SCHEMA & V2.3 -> V2.4 MIGRATION
  // =====================================================================
  function getAutoRoundsPerLevel(mode, playerCount) {
    const n = Math.max(0, Number(playerCount) || 0);
    if (mode === "quick") return n >= 4 ? 1 : 2;
    if (n >= 7) return 2;
    if (n >= 5) return 3;
    return 4;
  }

  function getEffectiveRoundsPerLevel(mode = state.arcPace, playerCount = getActivePlayers().length) {
    if (typeof state.customRoundsPerLevel === "number" && state.customRoundsPerLevel >= 1 && state.customRoundsPerLevel <= 6) {
      return state.customRoundsPerLevel;
    }
    return getAutoRoundsPerLevel(mode, playerCount);
  }

  function getTurnLapSize(playerCount = getActivePlayers().length) {
    return Math.max(1, Number(playerCount) || 0);
  }

  function getWildcardInterval(cadence = state.wildcardCadence) {
    return CADENCE_INTERVALS[cadence] || 2;
  }

  function estimateArcCounts(roundsPerLevel, playerCount, includeWildcards, cadence) {
    const lap = getTurnLapSize(playerCount);
    const regularPerLevel = roundsPerLevel * lap;
    const wildcardCount = includeWildcards ? Math.floor(roundsPerLevel / getWildcardInterval(cadence)) : 0;
    return {
      lap,
      regularPerLevel,
      wildcardCount,
      totalLevelCards: (regularPerLevel + wildcardCount) * 3,
      totalWildcards: wildcardCount * 3
    };
  }

  function defaultState() {
    return {
      homeTab: "classic",
      arcPace: "full",
      customRoundsPerLevel: null,
      includeWildcards: true,
      wildcardCadence: "balanced",
      wildcardDecks: ALL_WILDCARD_IDS.slice(),
      todAdultEnabled: false,
      duoTableVoteManualAllow: false,
      players: [],
      sittingOut: [],
      focusPairs: [],
      focusBias: 0.45,
      focusPairMemory: {},
      starredIds: [],
      seen: {},
      customCards: {},
      generatedCards: {},
      geminiApiKey: "",
      usedDigIds: [],
      guidedSession: null
    };
  }

  let state = defaultState();

  function getActivePlayers() {
    const outSet = new Set(Array.isArray(state.sittingOut) ? state.sittingOut : []);
    return state.players.filter(p => !outSet.has(p));
  }

  function canonicalPairKey(a, b) {
    return [String(a), String(b)].sort().join("||");
  }

  function migrateLegacyGeminiKey(parsedCurrent) {
    if (parsedCurrent && typeof parsedCurrent.geminiApiKey === "string" && parsedCurrent.geminiApiKey.trim()) {
      return parsedCurrent.geminiApiKey.trim();
    }
    const directKeys = [
      "befriend_gemini_key", "gemini_api_key", "befriend_api_key", "befriendGeminiKey",
      "befriend_v23_state", "befriend_v22_state", "befriend_v21_state", "befriend_v2_state", "befriend_state"
    ];
    for (let i = 0; i < directKeys.length; i++) {
      try {
        const raw = localStorage.getItem(directKeys[i]);
        if (!raw) continue;
        if (raw.trim().startsWith("{")) {
          const obj = JSON.parse(raw);
          const candidate = obj && (obj.geminiApiKey || obj.apiKey || obj.geminiKey);
          if (typeof candidate === "string" && candidate.trim().length > 10) return candidate.trim();
        } else if (raw.trim().length > 10) {
          return raw.trim();
        }
      } catch (_) {}
    }
    return "";
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      let migratedFromV23 = false;
      if (!raw) {
        const legacyRaw = localStorage.getItem(LEGACY_V23_STORAGE_KEY);
        if (legacyRaw) {
          raw = legacyRaw;
          migratedFromV23 = true;
        }
      }

      const parsed = raw ? JSON.parse(raw) : {};
      if (parsed && typeof parsed === "object") {
        state = Object.assign(defaultState(), parsed);
        if (typeof parsed.mixWildcards === "boolean" && typeof parsed.includeWildcards !== "boolean") {
          state.includeWildcards = parsed.mixWildcards;
        }
        if (Array.isArray(parsed.starred) && (!Array.isArray(parsed.starredIds) || parsed.starredIds.length === 0)) {
          state.starredIds = parsed.starred.slice();
        }
      }

      state.geminiApiKey = migrateLegacyGeminiKey(parsed);
      if (!Array.isArray(state.players)) state.players = [];
      state.players = state.players.filter(p => typeof p === "string" && p.trim().length > 0);
      if (!Array.isArray(state.sittingOut)) state.sittingOut = [];
      state.sittingOut = Array.from(new Set(state.sittingOut.filter(p => typeof p === "string" && state.players.includes(p))));

      if (!Array.isArray(state.focusPairs)) state.focusPairs = [];
      if (![0.3, 0.45, 0.6].includes(state.focusBias)) state.focusBias = 0.45;
      if (!state.focusPairMemory || typeof state.focusPairMemory !== "object" || Array.isArray(state.focusPairMemory)) {
        state.focusPairMemory = {};
      }
      pruneFocusPairsAndMemory();

      if (!Array.isArray(state.starredIds)) state.starredIds = [];
      if (!["subtle", "balanced", "lively"].includes(state.wildcardCadence)) state.wildcardCadence = "balanced";
      const hadLegacyAfterDark = Array.isArray(state.wildcardDecks) && state.wildcardDecks.includes("d13");
      state.wildcardDecks = Array.isArray(state.wildcardDecks)
        ? state.wildcardDecks.filter(id => ALL_WILDCARD_IDS.includes(id))
        : ALL_WILDCARD_IDS.slice();
      state.todAdultEnabled = typeof parsed.todAdultEnabled === "boolean" ? parsed.todAdultEnabled : hadLegacyAfterDark;

      if (state.customRoundsPerLevel !== null && state.customRoundsPerLevel !== undefined) {
        const r = Number(state.customRoundsPerLevel);
        state.customRoundsPerLevel = (Number.isInteger(r) && r >= 1 && r <= 6) ? r : null;
      } else {
        state.customRoundsPerLevel = null;
      }

      if (!state.seen || typeof state.seen !== "object") state.seen = {};
      if (!state.customCards || typeof state.customCards !== "object") state.customCards = {};
      if (!state.generatedCards || typeof state.generatedCards !== "object") state.generatedCards = {};
      // Migrate any legacy d13 custom/AI cards into d08 as adult: true
      ["customCards", "generatedCards"].forEach(bucket => {
        if (Array.isArray(state[bucket].d13) && state[bucket].d13.length > 0) {
          if (!Array.isArray(state[bucket].d08)) state[bucket].d08 = [];
          state[bucket].d13.forEach(c => {
            if (c && typeof c === "object" && c.truth && c.dare) {
              state[bucket].d08.push(Object.assign({}, c, { adult: true }));
            }
          });
          delete state[bucket].d13;
        }
      });
      if (!Array.isArray(state.usedDigIds)) state.usedDigIds = [];
      if (state.homeTab !== "classic" && state.homeTab !== "party" && state.homeTab !== "editions") state.homeTab = "classic";
      if (state.arcPace !== "full" && state.arcPace !== "quick") state.arcPace = "full";
      state.duoTableVoteManualAllow = !!state.duoTableVoteManualAllow;

      if (state.guidedSession) {
        const gs = state.guidedSession;
        if (!gs.active || !Array.isArray(gs.queue) || gs.queue.length === 0 || typeof gs.cursor !== "number") {
          state.guidedSession = null;
        } else {
          if (typeof gs.turnCursor !== "number" || gs.turnCursor < 0) {
            gs.turnCursor = 0;
          }
          ensurePreFinalGate(gs);
        }
      }

      if (migratedFromV23) saveState();
    } catch (_) {
      state = defaultState();
    }
  }

  function ensurePreFinalGate(gs) {
    if (!gs || !Array.isArray(gs.queue)) return;
    const finalIdx = gs.queue.findIndex(item => item && item.kind === "final");
    if (finalIdx === -1) return;
    const prevItem = finalIdx > 0 ? gs.queue[finalIdx - 1] : null;
    if (prevItem && prevItem.kind === "gate") return;
    const roundsDone = (gs.levelRounds && gs.levelRounds[3])
      || gs.roundsPerLevel
      || getEffectiveRoundsPerLevel(gs.pace || state.arcPace, getActivePlayers().length);
    gs.queue.splice(finalIdx, 0, {
      kind: "gate",
      level: 3,
      roundsCompleted: roundsDone,
      nextLevel: null,
      isPreFinal: true
    });
    if (typeof gs.cursor === "number" && gs.cursor >= finalIdx) {
      gs.cursor++;
    }
  }

  function renumberArcCardIndices(queue) {
    if (!Array.isArray(queue)) return;
    let idx = 0;
    for (let i = 0; i < queue.length; i++) {
      if (queue[i] && queue[i].kind === "card") {
        idx++;
        queue[i].arcCardIndex = idx;
      }
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  // Runtime session & UI state
  let session = null;
  let stageMode = "card";
  let pendingDealAnim = null;
  let confirmAction = null;
  let draftWildcards = ALL_WILDCARD_IDS.slice();
  let draftTodAdult = false;
  let draftDuoManualAllow = false;
  let draftCadence = "balanced";
  let hostUnlocked = false;
  let hostTapTimes = [];
  let starredExpanded = false;
  let savedCardsTab = "custom";
  let savedCardsDeckFilter = "all";
  let plusFiveLoading = false;
  const expandedClassicLevels = new Set();
  let cachedDiscoveredModel = "";

  let sharedAudioCtx = null;
  let hotSeatInterval = null;
  let hotSeatRemaining = 30;
  let hotSeatRunning = false;
  let hotSeatCardKey = "";
  let wakeLockSentinel = null;
  let toastTimer = null;

  // =====================================================================
  // 3. DOM & DECK HELPERS
  // =====================================================================
  const $ = id => document.getElementById(id);
  const on = (idOrEl, ev, fn, opts) => {
    const el = typeof idOrEl === "string" ? $(idOrEl) : idOrEl;
    if (el) el.addEventListener(ev, fn, opts);
  };
  const setVis = (id, show) => {
    const el = $(id);
    if (!el) return;
    el.hidden = !show;
    el.classList.toggle("hidden", !show);
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  function toast(msg) {
    const el = $("toastEl");
    if (!el) return;
    el.textContent = msg;
    setVis("toastEl", true);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => setVis("toastEl", false), 2600);
  }

  function hideHostFocusNow() {
    hostUnlocked = false;
    hostTapTimes = [];
    const sec = $("hostFocusSection");
    if (sec) {
      sec.classList.remove("visible");
      sec.style.display = "none";
    }
  }

  function openModal(id) {
    setVis(id, true);
    if (id === "playersModal" && $("playerInput")) {
      setTimeout(() => $("playerInput").focus(), 45);
    }
  }

  function closeModal(id) {
    const el = $(id);
    if (el && document.activeElement && el.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    setVis(id, false);
    if (id === "settingsModal") hideHostFocusNow();
  }

  function isAnyModalOpen() {
    return ["playersModal", "wildcardsModal", "settingsModal", "confirmModal", "standingsModal"].some(id => {
      const el = $(id);
      return el && !el.hidden && !el.classList.contains("hidden");
    });
  }

  function openConfirm({ title, message, cancelLabel = "Cancel", confirmLabel = "Confirm", onConfirm }) {
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    $("confirmCancelBtn").textContent = cancelLabel;
    $("confirmOkBtn").textContent = confirmLabel;
    confirmAction = typeof onConfirm === "function" ? onConfirm : null;
    openModal("confirmModal");
  }

  function getDeck(deckId) { return DECKS.find(d => d.id === deckId) || DECKS[0]; }

  function getLevelDecks(level) {
    return DECKS.filter(d => d.kind === "classic" && d.level === level);
  }

  function getOrderedPartyDecks() {
    const party = DECKS.filter(d => d.kind === "party");
    const tod = party.filter(d => d.id === "d08");
    const rest = party.filter(d => d.id !== "d08");
    return [...tod, ...rest];
  }

  function getEditionDecks() {
    return DECKS.filter(d => d.kind === "edition");
  }

  function getEffectiveWildcards() {
    let list = state.wildcardDecks.filter(id => ALL_WILDCARD_IDS.includes(id));
    if (getActivePlayers().length === 2 && !state.duoTableVoteManualAllow) {
      list = list.filter(id => id !== "d11");
    }
    return list;
  }

  function normalizeCard(deckId, raw, fallbackId, source) {
    if (deckId === "d08") {
      if (raw && typeof raw === "object") {
        return { id: raw.id || fallbackId, deckId, truth: String(raw.truth || ""), dare: String(raw.dare || ""), adult: !!raw.adult, source };
      }
      return { id: fallbackId, deckId, truth: String(raw || ""), dare: "Let [Friend] invent a 15-second table dare for you right now.", adult: false, source };
    }
    if (raw && typeof raw === "object" && typeof raw.text === "string") {
      return { id: raw.id || fallbackId, deckId, text: raw.text, source };
    }
    return { id: fallbackId, deckId, text: String(raw || ""), source };
  }

  function getDeckCards(deckId, includeFiltered = false) {
    const deck = getDeck(deckId);
    const base = deck.cards.map((raw, i) => normalizeCard(deckId, raw, (raw && raw.id) || `${deckId}_base_${i}`, "BASE"));
    const custom = (state.customCards[deckId] || []).map((raw, i) => normalizeCard(deckId, raw, (raw && raw.id) || `${deckId}_cust_${i}`, "CUSTOM"));
    const generated = (state.generatedCards[deckId] || []).map((raw, i) => normalizeCard(deckId, raw, (raw && raw.id) || `${deckId}_ai_${i}`, "GEMINI AI"));
    const all = [...base, ...custom, ...generated];
    if (deckId === "d08" && !includeFiltered && !state.todAdultEnabled) {
      return all.filter(c => !c.adult);
    }
    return all;
  }

  function findCardById(cardId) {
    for (let i = 0; i < DECKS.length; i++) {
      const d = DECKS[i];
      const found = getDeckCards(d.id, true).find(c => c.id === cardId);
      if (found) return { deck: d, card: found };
    }
    return null;
  }

  function getSeenSet(deckId) {
    const arr = state.seen[deckId];
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function markSeen(deckId, cardId) {
    if (!Array.isArray(state.seen[deckId])) state.seen[deckId] = [];
    if (!state.seen[deckId].includes(cardId)) state.seen[deckId].push(cardId);
  }

  function resetSingleDeckSeen(deckId) {
    state.seen[deckId] = [];
    saveState();
  }

  function resetLevelSeen(level) {
    getLevelDecks(level).forEach(d => { state.seen[d.id] = []; });
    saveState();
  }

  // =====================================================================
  // 4. STRICT FIXED TABLE ORDER & SOFT RECIPROCITY FOCUS PAIRS
  // =====================================================================
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * Round & Wildcard Turn Order (v2.4.7):
   * - Every regular round begins with the first active player (active[0]) and steps clockwise in table order.
   * - Between-round & After Hours wildcards pick randomly across ALL active players without shifting round order.
   */
  function syncTurnCursorAfterSpeaker(speakerName) {
    if (!session || !speakerName || state.players.length === 0) return;
    const idx = state.players.indexOf(speakerName);
    if (idx !== -1) {
      session.turnCursor = (idx + 1) % state.players.length;
    }
  }

  function stepClockwiseFromSpeaker(lastSpeaker) {
    const active = getActivePlayers();
    if (active.length === 0) return "";
    if (active.length === 1) return active[0];

    const all = state.players;
    const N = all.length;
    const outSet = new Set(state.sittingOut || []);
    const fullIdx = all.indexOf(lastSpeaker);

    if (fullIdx !== -1) {
      for (let step = 1; step <= N; step++) {
        const idx = (fullIdx + step) % N;
        if (!outSet.has(all[idx])) {
          if (session) session.turnCursor = (idx + 1) % N;
          return all[idx];
        }
      }
    }
    syncTurnCursorAfterSpeaker(active[0]);
    return active[0];
  }

  function drawSpeakerForCard(entry) {
    const active = getActivePlayers();
    if (active.length === 0) return "";
    if (active.length === 1) return active[0];
    if (!session || !entry) return active[0];

    // 1. Wildcard turns (excluding 1-round Party Encore laps): random across all active players
    if (entry.isWildcard && !entry.isEncoreRound) {
      return active[Math.floor(Math.random() * active.length)];
    }

    // 2. Start of a regular round (or start of a 1-round Party Encore lap): always begin with Player 1
    if (entry.isRoundStart) {
      const first = active[0];
      syncTurnCursorAfterSpeaker(first);
      return first;
    }

    // 3. Find most recent dealt regular card (ignoring single wildcards so they never shift round order)
    let prevRegular = null;
    for (let i = session.cursor - 1; i >= 0; i--) {
      const q = session.queue[i];
      if (!q || q.kind !== "card" || !q.dealt || !q.speaker) continue;
      if (entry.isEncoreRound) {
        if (q.isEncoreRound) { prevRegular = q; break; }
        continue;
      }
      if (!q.isWildcard) {
        prevRegular = q;
        break;
      }
    }

    if (!prevRegular) {
      const first = active[0];
      syncTurnCursorAfterSpeaker(first);
      return first;
    }

    // Backward-compatible round boundary reset (for resumed sessions or entering After Hours)
    if (session.mode === "arc" && !entry.isEncoreRound) {
      const curHasRound = typeof entry.roundNum === "number";
      const prevHasRound = typeof prevRegular.roundNum === "number";
      if (curHasRound && (!prevHasRound || prevRegular.roundNum !== entry.roundNum || prevRegular.level !== entry.level)) {
        const first = active[0];
        syncTurnCursorAfterSpeaker(first);
        return first;
      }
      if (!curHasRound && prevHasRound) {
        const first = active[0];
        syncTurnCursorAfterSpeaker(first);
        return first;
      }
    }

    return stepClockwiseFromSpeaker(prevRegular.speaker);
  }

  function peekNextTableSpeaker() {
    const active = getActivePlayers();
    return active.length > 0 ? active[0] : "";
  }

  function pruneFocusPairsAndMemory() {
    const valid = new Set(state.players);
    state.focusPairs = (state.focusPairs || []).filter(
      pair => Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] && valid.has(pair[0]) && valid.has(pair[1])
    );
    const activeKeys = new Set(state.focusPairs.map(([a, b]) => canonicalPairKey(a, b)));
    Object.keys(state.focusPairMemory || {}).forEach(k => {
      if (!activeKeys.has(k)) delete state.focusPairMemory[k];
    });
  }

  function getPairMem(a, b) {
    const key = canonicalPairKey(a, b);
    if (!state.focusPairMemory[key]) state.focusPairMemory[key] = { owedSpeaker: null, lastABFirst: null };
    return state.focusPairMemory[key];
  }

  function resolveSingleTargetSoftReciprocity(speaker, others) {
    const baseProb = Math.min(0.60, state.focusBias || 0.45);
    const returnProb = Math.min(0.95, baseProb + 0.25);

    const owedPartners = [];
    const neutralPartners = [];
    const pausedPartners = [];
    const focusPartnerSet = new Set();

    state.focusPairs.forEach(([a, b]) => {
      let partner = null;
      if (a === speaker && others.includes(b)) partner = b;
      else if (b === speaker && others.includes(a)) partner = a;
      if (!partner || focusPartnerSet.has(partner)) return;
      focusPartnerSet.add(partner);

      const mem = getPairMem(speaker, partner);
      if (mem.owedSpeaker === speaker) owedPartners.push(partner);
      else if (mem.owedSpeaker === partner) pausedPartners.push(partner);
      else neutralPartners.push(partner);
    });

    if (owedPartners.length > 0 && Math.random() < returnProb) {
      const target = owedPartners[Math.floor(Math.random() * owedPartners.length)];
      getPairMem(speaker, target).owedSpeaker = null;
      saveState();
      return target;
    }

    if (neutralPartners.length > 0 && Math.random() < baseProb) {
      const target = neutralPartners[Math.floor(Math.random() * neutralPartners.length)];
      getPairMem(speaker, target).owedSpeaker = target;
      saveState();
      return target;
    }

    const pausedSet = new Set(pausedPartners);
    const unpausedPool = others.filter(p => !pausedSet.has(p));
    const pool = unpausedPool.length > 0 ? unpausedPool : others;
    const target = pool[Math.floor(Math.random() * pool.length)];

    if (target && focusPartnerSet.has(target)) {
      const mem = getPairMem(speaker, target);
      if (mem.owedSpeaker === speaker) mem.owedSpeaker = null;
      else if (mem.owedSpeaker == null) mem.owedSpeaker = target;
      saveState();
    }
    return target;
  }

  function resolvePairTargetsSoftReciprocity(speaker, others) {
    const baseProb = Math.min(0.60, state.focusBias || 0.45);
    const focusKeySet = new Set(state.focusPairs.map(([a, b]) => canonicalPairKey(a, b)));

    const eligibleFocusPairs = [];
    const otherPairs = [];
    for (let i = 0; i < others.length; i++) {
      for (let j = i + 1; j < others.length; j++) {
        const pair = [others[i], others[j]];
        if (focusKeySet.has(canonicalPairKey(pair[0], pair[1]))) eligibleFocusPairs.push(pair);
        else otherPairs.push(pair);
      }
    }

    let chosen = null;
    if (eligibleFocusPairs.length > 0 && Math.random() < baseProb) {
      chosen = eligibleFocusPairs[Math.floor(Math.random() * eligibleFocusPairs.length)];
    } else if (otherPairs.length > 0) {
      chosen = otherPairs[Math.floor(Math.random() * otherPairs.length)];
    } else if (eligibleFocusPairs.length > 0) {
      chosen = eligibleFocusPairs[Math.floor(Math.random() * eligibleFocusPairs.length)];
    } else {
      chosen = [others[0], others[1] || speaker];
    }

    let [friendA, friendB] = chosen;
    if (focusKeySet.has(canonicalPairKey(friendA, friendB))) {
      const mem = getPairMem(friendA, friendB);
      if (mem.lastABFirst === friendA) [friendA, friendB] = [friendB, friendA];
      else if (mem.lastABFirst !== friendB && Math.random() < 0.5) [friendA, friendB] = [friendB, friendA];
      mem.lastABFirst = friendA;
      saveState();
    } else if (Math.random() < 0.5) {
      [friendA, friendB] = [friendB, friendA];
    }
    return [friendA, friendB];
  }

  function hl(name) { return `<span class="player-hl">${esc(name)}</span>`; }

  function resolvePromptForCard(rawText, speaker) {
    const raw = String(rawText || "");
    const players = getActivePlayers();

    if (players.length === 0) {
      const adapted = raw.replace(/the person to your (?:right|left)/gi, "the person beside you");
      const html = esc(adapted)
        .replace(/\[Friend\]/gi, "a friend here")
        .replace(/\[Friend A\]/gi, "one friend")
        .replace(/\[Friend B\]/gi, "another friend");
      return { html, plain: html.replace(/<[^>]+>/g, ""), target: "Friend" };
    }

    if (players.length === 1) {
      const solo = players[0];
      const adapted = raw.replace(/the person to your (?:right|left)/gi, "a friend");
      const html = esc(adapted)
        .replace(/\[Friend\]/gi, "a friend")
        .replace(/\[Friend A\]/gi, hl(solo))
        .replace(/\[Friend B\]/gi, "a friend");
      return { html, plain: html.replace(/<[^>]+>/g, ""), target: solo };
    }

    if (players.length === 2) {
      const partner = players.find(p => p !== speaker) || players[1];
      const adapted = raw
        .replace(/the person to your (?:right|left)/gi, "[Friend]")
        .replace(/Between \[Friend A\] and \[Friend B\],\s*who/gi, "Between the two of you, who")
        .replace(/Between \[Friend A\] and \[Friend B\],\s*whose/gi, "Between the two of you, whose")
        .replace(/Between \[Friend A\] and \[Friend B\],/gi, "Between you and [Friend],")
        .replace(/\[Friend A\] and \[Friend B\]/gi, "you and [Friend]");

      const html = esc(adapted)
        .replace(/\[Friend\]/gi, hl(partner))
        .replace(/\[Friend A\]/gi, (_, offset, full) => {
          const before = full.slice(0, offset).trim();
          return (!before || /[.!?]$/.test(before)) ? "You" : "you";
        })
        .replace(/\[Friend B\]/gi, hl(partner));
      return { html, plain: html.replace(/<[^>]+>/g, ""), target: partner };
    }

    const others = players.filter(p => p !== speaker);
    const hasSingle = /\[Friend\]/i.test(raw);
    const hasPair = /\[Friend A\]/i.test(raw) || /\[Friend B\]/i.test(raw);

    const friend = hasSingle
      ? resolveSingleTargetSoftReciprocity(speaker, others)
      : others[Math.floor(Math.random() * others.length)];
    const [friendA, friendB] = hasPair
      ? resolvePairTargetsSoftReciprocity(speaker, others)
      : [others[0], others[1] || speaker];

    const html = esc(raw)
      .replace(/\[Friend\]/gi, hl(friend))
      .replace(/\[Friend A\]/gi, hl(friendA))
      .replace(/\[Friend B\]/gi, hl(friendB));
    return { html, plain: html.replace(/<[^>]+>/g, ""), target: friend };
  }

  // =====================================================================
  // 5. EFRAIMIDIS-SPIRAKIS WEIGHTED SHUFFLER (2.5x STARRED ON WRAPAROUND)
  // =====================================================================
  function interleaveCardLists(lists) {
    const nonEmpty = lists.filter(arr => Array.isArray(arr) && arr.length > 0);
    if (nonEmpty.length === 0) return [];
    if (nonEmpty.length === 1) return nonEmpty[0].slice();
    const tagged = [];
    nonEmpty.forEach(arr => {
      const len = arr.length;
      arr.forEach((card, idx) => {
        const pos = (idx + 0.15 + Math.random() * 0.7) / len;
        tagged.push({ card, pos });
      });
    });
    return tagged.sort((a, b) => a.pos - b.pos).map(x => x.card);
  }

  function efraimidisSpirakisOrder(cards) {
    const starredSet = new Set(state.starredIds);
    return cards
      .map(card => {
        const weight = starredSet.has(card.id) ? 2.5 : 1.0;
        const u = Math.min(1 - 1e-12, Math.max(1e-12, Math.random()));
        return { card, key: Math.log(u) / weight };
      })
      .sort((a, b) => b.key - a.key)
      .map(x => x.card);
  }

  function drawOrderedCardsFromPool(deckIds, count, excludeCardIds = new Set()) {
    const unseen = [];
    const seen = [];
    deckIds.forEach(did => {
      const seenSet = getSeenSet(did);
      getDeckCards(did).forEach(card => {
        if (excludeCardIds.has(card.id)) return;
        if (!seenSet.has(card.id)) unseen.push(card);
        else seen.push(card);
      });
    });
    return [...shuffleArray(unseen), ...efraimidisSpirakisOrder(seen)].slice(0, count);
  }

  // =====================================================================
  // 6. iOS SAFARI WEB AUDIO UNLOCK & 30-SECOND HOT SEAT BUZZER
  // =====================================================================
  function unlockAudioOnUserGesture() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
      if (sharedAudioCtx.state === "suspended") sharedAudioCtx.resume();
      const buffer = sharedAudioCtx.createBuffer(1, 1, 22050);
      const source = sharedAudioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(sharedAudioCtx.destination);
      if (source.start) source.start(0);
    } catch (_) {}
  }

  function playHotSeatBuzzer() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
      if (sharedAudioCtx.state === "suspended") sharedAudioCtx.resume();
      const ctx = sharedAudioCtx;
      const now = ctx.currentTime;
      [
        { freq: 587.33, start: 0.00, dur: 0.16 },
        { freq: 783.99, start: 0.18, dur: 0.16 },
        { freq: 1046.50, start: 0.36, dur: 0.30 }
      ].forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.28, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    } catch (_) {}
  }

  function stopHotSeatTimer() {
    if (hotSeatInterval) { clearInterval(hotSeatInterval); hotSeatInterval = null; }
    hotSeatRunning = false;
  }

  async function requestWakeLock() {
    try {
      if (!("wakeLock" in navigator) || wakeLockSentinel) return;
      wakeLockSentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinel.addEventListener("release", () => { wakeLockSentinel = null; });
    } catch (_) {}
  }

  function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        const ref = wakeLockSentinel;
        wakeLockSentinel = null;
        ref.release().catch(() => {});
      }
    } catch (_) {
      wakeLockSentinel = null;
    }
  }

  // =====================================================================
  // 7. GEMINI API INTEGRATION (+5 CARDS) & OFFLINE DIG DEEPER
  // =====================================================================
  async function discoverFallbackGeminiModel(apiKey) {
    if (cachedDiscoveredModel) return cachedDiscoveredModel;
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    if (!resp.ok) return "";
    const data = await resp.json();
    const eligible = (Array.isArray(data.models) ? data.models : []).filter(m =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes("generateContent") &&
      /gemini/i.test(m.name || "") &&
      !/embedding|imagen|veo|tts|audio/i.test(m.name || "")
    );
    const preferred = eligible.find(m => /flash/i.test(m.name)) || eligible.find(m => /pro/i.test(m.name)) || eligible[0];
    if (!preferred || !preferred.name) return "";
    cachedDiscoveredModel = preferred.name.replace(/^models\//, "");
    return cachedDiscoveredModel;
  }

  async function callGeminiJson(promptText, { timeoutMs = 15000 } = {}) {
    const apiKey = (state.geminiApiKey || "").trim();
    if (!apiKey) throw new Error("NO_API_KEY");
    const candidateModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
    let lastErr = null;

    const tryModel = async modelId => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.9, responseMimeType: "application/json" }
          })
        });
        if (!resp.ok) {
          const errBody = await resp.text().catch(() => "");
          const err = new Error(`HTTP_${resp.status}: ${errBody.slice(0, 140)}`);
          err.status = resp.status;
          throw err;
        }
        const data = await resp.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error("EMPTY_RESPONSE");
        return JSON.parse(rawText.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim());
      } finally {
        clearTimeout(timer);
      }
    };

    for (let i = 0; i < candidateModels.length; i++) {
      try { return await tryModel(candidateModels[i]); } catch (err) {
        lastErr = err;
        if (err.status && err.status !== 404 && err.status !== 400) throw err;
      }
    }

    const discovered = await discoverFallbackGeminiModel(apiKey);
    if (discovered) return await tryModel(discovered);
    throw lastErr || new Error("GEMINI_UNAVAILABLE");
  }

  function getTargetDeckIdForPlusFive() {
    if (!session) return "d01";
    const item = getCurrentQueueItem();
    if (session.mode === "standalone") {
      if (session.deckId) return session.deckId;
      if (item && item.deckId) return item.deckId;
      if (Array.isArray(session.deckIds) && session.deckIds.length > 0) {
        return session.deckIds[Math.floor(Math.random() * session.deckIds.length)];
      }
      return "d01";
    }
    return (item && item.deckId) || "d01";
  }

  const DEDUPE_STOP_WORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "between", "but", "by",
    "can", "could", "did", "do", "does", "for", "friend", "from", "had", "has", "have",
    "here", "how", "if", "in", "into", "is", "it", "its", "just", "me", "more", "most",
    "my", "of", "on", "one", "or", "our", "out", "really", "so", "someone", "something",
    "table", "that", "the", "their", "them", "they", "thing", "this", "to", "was", "we",
    "were", "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your"
  ]);

  function normalizePromptForDedupe(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\[friend(?:\s+[ab])?\]/gi, " ")
      .replace(/_{2,}/g, " ")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function makePromptSignature(str) {
    const norm = normalizePromptForDedupe(str);
    const tokens = new Set(norm.split(" ").filter(w => w.length >= 3 && !DEDUPE_STOP_WORDS.has(w)));
    return { norm, tokens };
  }

  function isNearDuplicateSignature(sigA, sigB) {
    if (!sigA.norm || !sigB.norm) return false;
    if (sigA.norm === sigB.norm) return true;
    const minLen = Math.min(sigA.norm.length, sigB.norm.length);
    if (minLen >= 24 && (sigA.norm.includes(sigB.norm) || sigB.norm.includes(sigA.norm))) return true;
    if (sigA.tokens.size === 0 || sigB.tokens.size === 0) return false;
    let overlap = 0;
    sigA.tokens.forEach(t => { if (sigB.tokens.has(t)) overlap++; });
    const union = sigA.tokens.size + sigB.tokens.size - overlap;
    const jaccard = union > 0 ? overlap / union : 0;
    const containment = overlap / Math.min(sigA.tokens.size, sigB.tokens.size);
    return jaccard >= 0.58 || (overlap >= 4 && containment >= 0.78);
  }

  function hasDuplicateMatch(sig, sigList) {
    for (let i = 0; i < sigList.length; i++) {
      if (isNearDuplicateSignature(sig, sigList[i])) return true;
    }
    return false;
  }

  async function generatePlusFiveCards() {
    if (plusFiveLoading) return;
    const apiKey = (state.geminiApiKey || "").trim();
    if (!apiKey) {
      openSettingsModal(true);
      toast("Paste your Gemini API key in Settings to generate +5 fresh cards");
      return;
    }

    const deckId = getTargetDeckIdForPlusFive();
    const deck = getDeck(deckId);
    const allExistingCards = getDeckCards(deckId, true);
    const promptSampleCards = getDeckCards(deckId, false);
    const existingSample = promptSampleCards.slice(-80).map(c =>
      deckId === "d08" ? `Truth: ${c.truth} | Dare: ${c.dare}` : c.text
    ).join("\n- ");

    let formatInstruction = "";
    const generatingAdultTod = deckId === "d08" && !!state.todAdultEnabled;
    if (generatingAdultTod) {
      formatInstruction = `Return a JSON array of EXACTLY 7 objects, each with {"truth": "...", "dare": "..."}. 18+ After Dark mode is enabled for a consenting adult table: Truths should be bold, unfiltered late-night romantic, dating, or bedroom confessions; Dares should be high-tension, flirty, consensual in-person dares (safe and respectful of boundaries). Use [Friend] naturally in several prompts.`;
    } else if (deckId === "d08") {
      formatInstruction = `Return a JSON array of EXACTLY 7 objects, each with {"truth": "...", "dare": "..."}. Truths should be candid, spicy, socially fun confessions; Dares must be immediate, table-friendly in-person dares (never unsafe). Use [Friend] naturally in several dares or truths.`;
    } else if (deckId === "d09") {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. Every string MUST begin with "[Friend] locks in ..." and challenge the table to guess a specific everyday preference, habit, or secret answer of [Friend].`;
    } else if (deckId === "d10") {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. Every string MUST be a punchy fill-in-the-blank sentence starter containing "______" (6 underscores). Optionally reference [Friend] on 1-2 cards.`;
    } else if (deckId === "d11") {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. Every string MUST begin with "Who at this table..." or "Who here..." for a fun group superlative vote.`;
    } else if (deckId === "d12") {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. Every string MUST be a high-energy 30-second rapid-fire list, pitch, or hype challenge.`;
    } else if (deck.kind === "edition") {
      const styleNote = deck.aiStyleNote || `Match the exact tone and audience of the "${deck.title}" edition (${deck.desc}). Do NOT use [Friend] placeholders.`;
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. ${styleNote}`;
    } else {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings matching the emotional depth of "${deck.title}" (${deck.desc}). Naturally include [Friend] on 3 cards and [Friend A] / [Friend B] on 1 card; keep the remaining 3 cards universal for the speaker.`;
    }

    const prompt = [
      `You are writing cards for "Befriend", a sharp, warm, emotionally intelligent tabletop card game for close friends.`,
      `Deck: "${deck.title}" — ${deck.desc}`,
      formatInstruction,
      `Keep each prompt concise (1-2 sentences max), conversational, zero clichés, and completely distinct in topic and phrasing from every existing prompt below:\n- ${existingSample}`
    ].join("\n\n");

    plusFiveLoading = true;
    updatePlusFiveButtonsUI();

    try {
      const parsed = await callGeminiJson(prompt, { timeoutMs: 18000 });
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.cards) ? parsed.cards : []);
      const validNew = [];
      let parsedCount = 0;

      // Instant in-memory duplicate & near-duplicate filter against all cards in this deck
      const existingSigs = deckId === "d08"
        ? {
            truths: allExistingCards.map(c => makePromptSignature(c.truth)),
            dares: allExistingCards.map(c => makePromptSignature(c.dare))
          }
        : allExistingCards.map(c => makePromptSignature(c.text));

      arr.forEach((raw, idx) => {
        if (validNew.length >= 5) return;
        const id = `${deckId}_ai_${Date.now()}_${idx}`;
        if (deckId === "d08" && raw && typeof raw === "object" && raw.truth && raw.dare) {
          const truth = String(raw.truth).trim();
          const dare = String(raw.dare).trim();
          if (truth.length <= 8 || dare.length <= 8) return;
          parsedCount++;
          const tSig = makePromptSignature(truth);
          const dSig = makePromptSignature(dare);
          if (hasDuplicateMatch(tSig, existingSigs.truths) || hasDuplicateMatch(dSig, existingSigs.dares)) return;
          existingSigs.truths.push(tSig);
          existingSigs.dares.push(dSig);
          const itemObj = { id, truth, dare };
          if (generatingAdultTod) itemObj.adult = true;
          validNew.push(itemObj);
        } else if (deckId !== "d08") {
          const txt = typeof raw === "string" ? raw.trim() : (raw && typeof raw.text === "string" ? raw.text.trim() : "");
          if (txt.length <= 8) return;
          parsedCount++;
          const sig = makePromptSignature(txt);
          if (hasDuplicateMatch(sig, existingSigs)) return;
          existingSigs.push(sig);
          validNew.push({ id, text: txt });
        }
      });

      if (validNew.length === 0) {
        throw new Error(parsedCount > 0 ? "ALL_DUPLICATES" : "INVALID_CARDS_FORMAT");
      }

      if (!Array.isArray(state.generatedCards[deckId])) state.generatedCards[deckId] = [];
      const pickedFive = validNew.slice(0, 5);
      state.generatedCards[deckId].push(...pickedFive);
      saveState();

      if (session) {
        const normalizedNew = pickedFive.map(item => normalizeCard(deckId, item, item.id, "GEMINI AI"));
        const matchesStandalone = session.mode === "standalone" && (
          session.deckId === deckId || (Array.isArray(session.deckIds) && session.deckIds.includes(deckId))
        );
        if (matchesStandalone) {
          const wasComplete = stageMode === "complete";
          normalizedNew.forEach(c => session.queue.push(createCardQueueEntry(c)));
          renumberArcCardIndices(session.queue);
          if (wasComplete) {
            pendingDealAnim = "next";
            session.cursor = session.queue.length - normalizedNew.length;
            activateCurrentQueueItem();
          } else {
            renderPlayChrome();
          }
        } else if (session.mode === "arc" && state.guidedSession) {
          const insertAt = Math.min(session.queue.length, session.cursor + 1);
          const curItem = getCurrentQueueItem();
          const lvl = (curItem && curItem.level) || state.guidedSession.currentLevel || 1;
          const isWcDeck = getDeck(deckId).kind === "party";
          const inheritedRound = (!isWcDeck && curItem && typeof curItem.roundNum === "number") ? curItem.roundNum : null;

          let prevCardNum = 0;
          for (let i = insertAt - 1; i >= 0; i--) {
            if (session.queue[i] && session.queue[i].kind === "card" && typeof session.queue[i].arcCardIndex === "number") {
              prevCardNum = session.queue[i].arcCardIndex;
              break;
            }
          }

          const entries = normalizedNew.map((c, idx) =>
            createCardQueueEntry(c, lvl, prevCardNum + idx + 1, isWcDeck, inheritedRound)
          );

          session.queue.splice(insertAt, 0, ...entries);
          renumberArcCardIndices(session.queue);
          syncGuidedSession();
          renderPlayChrome();
        }
      }

      renderHome();
      toast(`Added ${pickedFive.length} fresh cards to ${deck.title}!`);
    } catch (err) {
      const msg = String(err && err.message || "");
      toast(/401|403|API_KEY_INVALID/i.test(msg)
        ? "Invalid Gemini API key — check Settings"
        : (/ALL_DUPLICATES/.test(msg)
          ? "Generated cards were too similar to existing ones — tap +5 Cards again"
          : "Couldn't reach Gemini right now. Check connection or key."));
    } finally {
      plusFiveLoading = false;
      updatePlusFiveButtonsUI();
    }
  }

  function updatePlusFiveButtonsUI() {
    const topBtn = $("plusFiveTopBtn");
    const compBtn = $("compPlusFiveBtn");
    if (topBtn) {
      topBtn.disabled = plusFiveLoading;
      topBtn.innerHTML = plusFiveLoading ? `<span class="spinner"></span> Generating...` : `+5 Cards`;
    }
    if (compBtn) {
      compBtn.disabled = plusFiveLoading;
      compBtn.innerHTML = plusFiveLoading ? `<span class="spinner"></span> Generating 5 Cards...` : `Generate +5 More Cards`;
    }
  }

  function getCuratedDigDeeper(entry) {
    if (!entry || !entry.cardId || !CARD_DIG_DEEPER) return "";
    const rawEntry = CARD_DIG_DEEPER[entry.cardId];
    if (!rawEntry) return "";
    let raw = "";
    if (entry.deckId === "d08" && typeof rawEntry === "object") {
      raw = entry.todChoice === "dare" ? String(rawEntry.dare || "") : String(rawEntry.truth || "");
    } else if (typeof rawEntry === "string") {
      raw = rawEntry;
    }
    return raw ? resolvePromptForCard(raw, entry.speaker).plain : "";
  }

  function pickOfflineDigDeeper(entry) {
    const deck = getDeck(entry.deckId);
    let bucket = DIG_DEEPER_POOL.party;
    if (deck.kind === "classic") {
      bucket = deck.level === 1 ? DIG_DEEPER_POOL.level1 : (deck.level === 2 ? DIG_DEEPER_POOL.level2 : DIG_DEEPER_POOL.level3);
    } else if (deck.kind === "edition" && Array.isArray(DIG_DEEPER_POOL[deck.id]) && DIG_DEEPER_POOL[deck.id].length > 0) {
      bucket = DIG_DEEPER_POOL[deck.id];
    }
    let available = bucket.filter(p => !state.usedDigIds.includes(p));
    if (available.length === 0) {
      state.usedDigIds = state.usedDigIds.filter(p => !bucket.includes(p));
      available = bucket.slice();
    }
    // Avoid immediately repeating the currently displayed follow-up if alternatives exist
    const nonRepeat = available.filter(p => resolvePromptForCard(p, entry.speaker).plain !== entry.digPrompt);
    const pool = nonRepeat.length > 0 ? nonRepeat : available;
    const raw = pool[Math.floor(Math.random() * pool.length)];
    state.usedDigIds.push(raw);
    saveState();
    return resolvePromptForCard(raw, entry.speaker).plain;
  }

  function triggerDigDeeper() {
    if (stageMode !== "card") return;
    const entry = getCurrentQueueItem();
    if (!entry || entry.kind !== "card") return;

    // 1. First tap on any base card: serve its handcrafted card-specific Dive Deeper immediately
    const curated = getCuratedDigDeeper(entry);
    if (curated && !entry.curatedDigShown) {
      entry.digPrompt = curated;
      entry.digSource = "DIVE DEEPER \u2022 CARD FOLLOW-UP";
      entry.curatedDigShown = true;
      syncGuidedSession();
      renderCardStage(entry, { preserveTimer: true });
      return;
    }

    // 2. Subsequent taps (or Custom / AI cards): draw from curated offline follow-up pool
    entry.digPrompt = pickOfflineDigDeeper(entry);
    entry.digSource = "DIVE DEEPER \u2022 BONUS";
    syncGuidedSession();
    renderCardStage(entry, { preserveTimer: true });
  }

  // =====================================================================
  // 8. HOME SCREEN RENDERING
  // =====================================================================
  function updatePlayerLabels() {
    const total = state.players.length;
    const active = getActivePlayers();
    const outCount = total - active.length;
    const label = total === 0
      ? "Players"
      : (outCount > 0 ? `Players (${active.length}/${total})` : `Players (${active.length})`);
    $("playersBtnLabel").textContent = label;
    const playersBtn = $("playersBtn");
    if (playersBtn) playersBtn.setAttribute("aria-label", label);

    const bar = $("homeRosterBar");
    if (total === 0) {
      bar.innerHTML = `<span class="roster-text"><span class="muted">Who's playing tonight? Tap to add friends</span></span><span class="roster-action" style="font-size:1.22rem;line-height:1;">+</span>`;
    } else if (active.length === 0) {
      bar.innerHTML = `<span class="roster-text"><span class="muted">All ${total} ${total === 1 ? "friend" : "friends"} sitting out</span></span><span class="roster-action">+ / Edit</span>`;
    } else {
      const outNote = outCount > 0 ? ` <span class="muted">(${outCount} sitting out)</span>` : "";
      bar.innerHTML = `<span class="roster-text"><span class="muted">Playing:</span><span class="names">${esc(active.join(", "))}</span>${outNote}</span><span class="roster-action">+ / Edit</span>`;
    }
  }

  function updateWildcardSummary() {
    const el = $("wildcardSummaryText");
    const effective = getEffectiveWildcards();
    const duoAutoSkipped = getActivePlayers().length === 2 && !state.duoTableVoteManualAllow && state.wildcardDecks.includes("d11");
    const cadenceLabels = {
      subtle: "Every 3 rounds",
      balanced: "Every 2 rounds",
      lively: "Every round"
    };
    const cadenceLabel = cadenceLabels[state.wildcardCadence] || "Every 2 rounds";
    $("mixWildcardsChk").checked = state.includeWildcards && state.wildcardDecks.length > 0;

    const adultNote = (state.todAdultEnabled && effective.includes("d08")) ? " \u2022 18+ on" : "";
    if (!state.includeWildcards || effective.length === 0) el.textContent = "Wildcards off";
    else if (duoAutoSkipped && effective.length === 5) el.textContent = `${cadenceLabel} \u2022 5 of 6 decks (Table Vote skipped for 2p)${adultNote}`;
    else if (effective.length === ALL_WILDCARD_IDS.length) el.textContent = `${cadenceLabel} \u2022 All 6 decks${adultNote}`;
    else el.textContent = `${cadenceLabel} \u2022 ${effective.length} of 6 decks${adultNote}`;
  }

  function renderDeckCardHtml(deck) {
    const allCards = getDeckCards(deck.id);
    const seen = getSeenSet(deck.id);
    const total = allCards.length;
    const played = allCards.filter(c => seen.has(c.id)).length;
    const left = Math.max(0, total - played);
    const pct = total > 0 ? Math.round((played / total) * 100) : 0;

    let todOptHtml = "";
    if (deck.id === "d08") {
      const adultCount = getDeckCards("d08", true).filter(c => c.adult).length;
      const isOn = !!state.todAdultEnabled;
      todOptHtml = `
        <div class="deck-opt-row${isOn ? " on" : ""}" data-tod-opt-wrap="1">
          <div class="deck-opt-copy">
            <strong>After Dark <span class="badge-3plus">18+</span></strong>
            <span>${isOn ? `${adultCount} bolder adult cards mixed in` : `Off • toggle to add ${adultCount} bolder cards`}</span>
          </div>
          <button type="button" class="deck-opt-pill${isOn ? " on" : ""}" data-toggle-tod-adult="1" role="switch" aria-checked="${isOn}">
            ${isOn ? "18+ ON" : "18+ OFF"}
          </button>
        </div>
      `;
    }

    return `
      <div class="card-surface deck-card" role="button" tabindex="0" data-open-deck="${deck.id}">
        <div class="deck-card-top">
          <div class="deck-title-wrap">
            <h3 class="deck-title">${esc(deck.title)}</h3>
            ${deck.kind === "edition" && deck.editionTag ? `<span class="edition-tag">${esc(deck.editionTag)}</span>` : ""}
          </div>
          <span class="deck-left-count">${left} ${left === 1 ? "CARD" : "CARDS"} LEFT</span>
        </div>
        <p class="deck-desc">${esc(deck.desc)}</p>
        ${todOptHtml}
        <div class="deck-prog-row">
          <span class="deck-prog-label">${pct}% played</span>
          ${played > 0 ? `<button type="button" class="btn-inline-reset" data-inline-reset="${deck.id}">Reset</button>` : ""}
          <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
        </div>
      </div>
    `;
  }

  function renderLevelCardHtml(lvl) {
    const decks = getLevelDecks(lvl);
    const info = LEVEL_INFO[lvl];
    let total = 0;
    let played = 0;

    const subRowsHtml = decks.map(sub => {
      const subCards = getDeckCards(sub.id);
      const subSeen = getSeenSet(sub.id);
      const subTotal = subCards.length;
      const subPlayed = subCards.filter(c => subSeen.has(c.id)).length;
      const subLeft = Math.max(0, subTotal - subPlayed);
      const subPct = subTotal > 0 ? Math.round((subPlayed / subTotal) * 100) : 0;
      total += subTotal;
      played += subPlayed;

      return `
        <div class="subdeck-row" role="button" tabindex="0" data-open-deck="${sub.id}">
          <div class="subdeck-info">
            <span class="subdeck-name">${esc(sub.title)}</span>
            <span class="subdeck-meta">${subLeft} ${subLeft === 1 ? "CARD" : "CARDS"} LEFT &bull; ${subPct}% PLAYED</span>
          </div>
          <div class="subdeck-actions">
            ${subPlayed > 0 ? `<button type="button" class="btn-inline-reset" data-inline-reset="${sub.id}">Reset</button>` : ""}
            <span class="subdeck-play-cue">Play &rarr;</span>
          </div>
        </div>
      `;
    }).join("");

    const left = Math.max(0, total - played);
    const pct = total > 0 ? Math.round((played / total) * 100) : 0;
    const isExpanded = expandedClassicLevels.has(lvl);

    return `
      <div class="card-surface deck-card${isExpanded ? " has-open-drawer" : ""}" role="button" tabindex="0" data-open-level="${lvl}">
        <div class="level-card-eyebrow">LEVEL ${lvl}</div>
        <div class="deck-card-top">
          <h3 class="deck-title">${esc(info.name)}</h3>
          <span class="deck-left-count">${left} ${left === 1 ? "CARD" : "CARDS"} LEFT</span>
        </div>
        <p class="deck-desc">${esc(info.desc)}</p>
        <div class="deck-prog-row">
          <span class="deck-prog-label">${pct}% played</span>
          ${played > 0 ? `<button type="button" class="btn-inline-reset" data-reset-level="${lvl}">Reset</button>` : ""}
          <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
          <button type="button" class="btn-subdecks-toggle${isExpanded ? " open" : ""}" data-toggle-subdecks="${lvl}" aria-expanded="${isExpanded}">
            <span>${decks.length} sub-decks</span>
            <span class="subdeck-chev" aria-hidden="true">&#9662;</span>
          </button>
        </div>
        ${isExpanded ? `<div class="subdecks-drawer">${subRowsHtml}</div>` : ""}
      </div>
    `;
  }

  function getArcProgressSnapshot(gs) {
    if (!gs || !Array.isArray(gs.queue)) return { level: 1, cardNum: 1, totalCards: 1 };
    const totalCards = gs.queue.filter(q => q.kind === "card").length || 1;
    const curItem = gs.queue[Math.min(gs.cursor, gs.queue.length - 1)] || gs.queue[0];
    const level = curItem.level || gs.currentLevel || 1;
    let cardNum = 1;
    for (let i = 0; i <= Math.min(gs.cursor, gs.queue.length - 1); i++) {
      if (gs.queue[i].kind === "card") cardNum = gs.queue[i].arcCardIndex || cardNum;
    }
    return { level, cardNum, totalCards };
  }

  function renderHome() {
    updatePlayerLabels();
    updateWildcardSummary();

    const isClassic = state.homeTab === "classic";
    const isParty = state.homeTab === "party";
    const isEditions = state.homeTab === "editions";
    $("tabClassic").classList.toggle("active", isClassic);
    $("tabParty").classList.toggle("active", isParty);
    $("tabEditions").classList.toggle("active", isEditions);
    $("tabClassic").setAttribute("aria-selected", isClassic ? "true" : "false");
    $("tabParty").setAttribute("aria-selected", isParty ? "true" : "false");
    $("tabEditions").setAttribute("aria-selected", isEditions ? "true" : "false");
    setVis("homeClassicPane", isClassic);
    setVis("homePartyPane", isParty);
    setVis("homeEditionsPane", isEditions);

    const isQuick = state.arcPace === "quick";
    $("paceFullBtn").classList.toggle("active", !isQuick);
    $("paceQuickBtn").classList.toggle("active", isQuick);

    const activeCount = getActivePlayers().length;
    const roundsPerLevel = getEffectiveRoundsPerLevel(state.arcPace, activeCount);
    const autoRounds = getAutoRoundsPerLevel(state.arcPace, activeCount);
    const isManualRounds = state.customRoundsPerLevel !== null;
    const activeWildcards = state.includeWildcards ? getEffectiveWildcards() : [];
    const est = estimateArcCounts(roundsPerLevel, activeCount, activeWildcards.length > 0, state.wildcardCadence);

    $("roundsValDisplay").textContent = String(roundsPerLevel);
    $("roundsDecBtn").disabled = roundsPerLevel <= 1;
    $("roundsIncBtn").disabled = roundsPerLevel >= 6;
    $("roundsAutoNote").textContent = isManualRounds
      ? `Custom pace (${activeCount > 0 ? `${activeCount}p lap` : "solo lap"})`
      : (activeCount > 0
          ? `Auto: ${autoRounds} ${autoRounds === 1 ? "round" : "rounds"} (${activeCount}p lap)`
          : `Auto: ${autoRounds} ${autoRounds === 1 ? "round" : "rounds"}/level`);
    setVis("roundsAutoBtn", isManualRounds && roundsPerLevel !== autoRounds);

    $("roundsEstimateText").textContent = activeWildcards.length > 0
      ? `~${est.totalLevelCards} cards (${est.regularPerLevel}/lvl + ${est.totalWildcards} wildcards)`
      : `~${est.totalLevelCards} cards (${est.regularPerLevel}/lvl)`;

    $("heroTitle").textContent = isQuick ? "Play the Quick Arc" : "Play the Full Arc";
    $("heroDesc").innerHTML = isQuick
      ? `A brisk ${roundsPerLevel}-round-per-level arc through <strong>Glimpses</strong>, <strong>Bonds</strong>, and <strong>Depths</strong>, with gates to add rounds or draw <strong>The Final Card</strong>.`
      : `A guided ${roundsPerLevel}-round-per-level arc through <strong>Glimpses</strong>, <strong>Bonds</strong>, and <strong>Depths</strong>, closing with <strong>The Final Card</strong> &amp; <strong>After Hours</strong>.`;

    const hasPausedArc = !!(state.guidedSession && state.guidedSession.active);
    setVis("arcResumeBadge", hasPausedArc);
    setVis("restartArcBtn", hasPausedArc);

    if (hasPausedArc) {
      const snap = getArcProgressSnapshot(state.guidedSession);
      const modeLabel = state.guidedSession.afterHours ? "AFTER HOURS" : `LEVEL ${snap.level} \u2022 CARD ${snap.cardNum} OF ${snap.totalCards}`;
      $("arcResumeBadgeText").textContent = `IN PROGRESS \u2022 ${modeLabel}`;
      $("startArcBtn").innerHTML = "RESUME ARC &rarr;";
    } else {
      $("startArcBtn").innerHTML = "BEGIN LEVEL 1 &rarr;";
    }

    $("classicDecksMount").innerHTML = `
      <div class="section-divider">PLAY BY LEVEL</div>
      <div class="level-deck-list">${[1, 2, 3].map(renderLevelCardHtml).join("")}</div>
    `;
    $("partyDecksMount").innerHTML = getOrderedPartyDecks().map(renderDeckCardHtml).join("");
    $("editionsDecksMount").innerHTML = getEditionDecks().map(renderDeckCardHtml).join("");

    document.querySelectorAll("[data-tod-opt-wrap]").forEach(wrap => {
      wrap.addEventListener("click", e => {
        e.stopPropagation();
        state.todAdultEnabled = !state.todAdultEnabled;
        saveState();
        renderHome();
        toast(state.todAdultEnabled ? "After Dark (18+) enabled for Truth or Dare" : "After Dark (18+) turned off");
      });
    });

    document.querySelectorAll("[data-toggle-subdecks]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const lvl = Number(btn.getAttribute("data-toggle-subdecks"));
        if (expandedClassicLevels.has(lvl)) expandedClassicLevels.delete(lvl);
        else expandedClassicLevels.add(lvl);
        renderHome();
      });
    });

    document.querySelectorAll("[data-reset-level]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const lvl = Number(btn.getAttribute("data-reset-level"));
        resetLevelSeen(lvl);
        renderHome();
        toast(`Reset Level ${lvl}: ${LEVEL_INFO[lvl].name}`);
      });
    });

    document.querySelectorAll(".subdecks-drawer").forEach(drawer => {
      drawer.addEventListener("click", e => e.stopPropagation());
    });

    document.querySelectorAll("[data-inline-reset]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const did = btn.getAttribute("data-inline-reset");
        resetSingleDeckSeen(did);
        renderHome();
        toast(`Reset ${getDeck(did).title}`);
      });
    });

    document.querySelectorAll("[data-open-level]").forEach(cardEl => {
      cardEl.addEventListener("click", () => startStandaloneLevel(Number(cardEl.getAttribute("data-open-level"))));
      cardEl.addEventListener("keydown", e => {
        if (e.target !== cardEl) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          startStandaloneLevel(Number(cardEl.getAttribute("data-open-level")));
        }
      });
    });

    document.querySelectorAll("[data-open-deck]").forEach(cardEl => {
      cardEl.addEventListener("click", e => {
        e.stopPropagation();
        startStandaloneDeck(cardEl.getAttribute("data-open-deck"));
      });
      cardEl.addEventListener("keydown", e => {
        if (e.target !== cardEl) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          startStandaloneDeck(cardEl.getAttribute("data-open-deck"));
        }
      });
    });
  }

  // =====================================================================
  // 9. ROUND-BASED ARC BUILDER, TRANSITION GATES & AFTER HOURS
  // =====================================================================
  function createCardQueueEntry(card, level = null, arcCardIndex = null, isWildcard = false, roundNum = null, isRoundStart = false, isEncoreRound = false) {
    return {
      kind: "card", cardId: card.id, deckId: card.deckId, source: card.source || "BASE",
      level: level || getDeck(card.deckId).level || null, arcCardIndex, roundNum,
      isWildcard: !!isWildcard, isRoundStart: !!isRoundStart, isEncoreRound: !!isEncoreRound,
      isAdult: !!card.adult, dealt: false, speaker: "", todChoice: null,
      resolvedHtml: "", resolvedPlain: "", resolvedTruthHtml: "", resolvedTruthPlain: "",
      resolvedDareHtml: "", resolvedDarePlain: "", targetName: "",
      digPrompt: "", digSource: "", curatedDigShown: false, mindState: null, voteState: null
    };
  }

  function buildLevelSegmentQueue(level, roundsCount, includeWildcards, cadence, usedIds, startCardIndex, startRoundNum = 1) {
    const seg = [];
    const levelClassicDeckIds = getLevelDecks(level).map(d => d.id);
    const effectiveWildcards = includeWildcards ? getEffectiveWildcards() : [];
    const lapSize = getTurnLapSize(getActivePlayers().length);
    const interval = getWildcardInterval(cadence);
    let cardCounter = startCardIndex;

    for (let offset = 0; offset < roundsCount; offset++) {
      const r = startRoundNum + offset;
      for (let s = 0; s < lapSize; s++) {
        cardCounter++;
        let picked = drawOrderedCardsFromPool(levelClassicDeckIds, 1, usedIds)[0]
          || drawOrderedCardsFromPool(levelClassicDeckIds, 1, new Set())[0];
        if (picked) {
          usedIds.add(picked.id);
          seg.push(createCardQueueEntry(picked, level, cardCounter, false, r, s === 0, false));
        }
      }
      if (effectiveWildcards.length > 0 && (r % interval === 0)) {
        cardCounter++;
        let wcPicked = drawOrderedCardsFromPool(effectiveWildcards, 1, usedIds)[0]
          || drawOrderedCardsFromPool(effectiveWildcards, 1, new Set())[0];
        if (wcPicked) {
          usedIds.add(wcPicked.id);
          seg.push(createCardQueueEntry(wcPicked, level, cardCounter, true, r, false, false));
        }
      }
    }
    return { items: seg, nextCardIndex: cardCounter };
  }

  function buildClassicArcQueue(pace, roundsPerLevel) {
    const queue = [];
    const usedIds = new Set();
    let cardCounter = 0;

    [1, 2, 3].forEach(lvl => {
      queue.push({ kind: "milestone", level: lvl, tag: LEVEL_INFO[lvl].tag, name: LEVEL_INFO[lvl].name, desc: LEVEL_INFO[lvl].desc });
      const built = buildLevelSegmentQueue(lvl, roundsPerLevel, state.includeWildcards, state.wildcardCadence, usedIds, cardCounter);
      cardCounter = built.nextCardIndex;
      queue.push(...built.items);
      queue.push({ kind: "gate", level: lvl, roundsCompleted: roundsPerLevel, nextLevel: lvl < 3 ? lvl + 1 : null, isPreFinal: lvl === 3 });
    });

    queue.push({ kind: "final", level: 3, dealt: false, rawText: "", resolvedHtml: "" });
    return queue;
  }

  function appendOneMoreRoundToLevel(targetLevel) {
    if (!session || session.mode !== "arc" || !state.guidedSession) return;
    const usedIds = new Set(session.queue.filter(q => q.kind === "card").map(q => q.cardId));
    let prevCardNum = 0;
    for (let i = session.cursor; i >= 0; i--) {
      if (session.queue[i] && session.queue[i].kind === "card" && typeof session.queue[i].arcCardIndex === "number") {
        prevCardNum = session.queue[i].arcCardIndex;
        break;
      }
    }

    const currentRounds = (state.guidedSession.levelRounds && state.guidedSession.levelRounds[targetLevel])
      || getEffectiveRoundsPerLevel(state.guidedSession.pace, getActivePlayers().length);
    const nextRoundNum = currentRounds + 1;

    const curGate = getCurrentQueueItem();
    if (curGate && curGate.kind === "gate") curGate.roundsCompleted = nextRoundNum;

    const built = buildLevelSegmentQueue(targetLevel, 1, state.includeWildcards, state.wildcardCadence, usedIds, prevCardNum, nextRoundNum);

    session.queue.splice(session.cursor, 0, ...built.items);
    renumberArcCardIndices(session.queue);

    if (!state.guidedSession.levelRounds) state.guidedSession.levelRounds = { 1: currentRounds, 2: currentRounds, 3: currentRounds };
    state.guidedSession.levelRounds[targetLevel] = nextRoundNum;

    syncGuidedSession();
    toast(`Added Round ${nextRoundNum} to ${LEVEL_INFO[targetLevel].name}`);
    activateCurrentQueueItem();
  }

  function appendAfterHoursChunk(encountersCount = 4) {
    if (!session || !state.guidedSession) return;
    const level3DeckIds = ["d05", "d06"];
    const activeWildcards = state.includeWildcards ? getEffectiveWildcards() : [];
    const usedIds = new Set(session.queue.filter(q => q.kind === "card").map(q => q.cardId));
    const startIdx = session.queue.filter(q => q.kind === "card").length;
    const newEntries = [];

    for (let i = 0; i < encountersCount; i++) {
      const useWildcard = activeWildcards.length > 0 && (i % 2 === 1);
      const pool = useWildcard ? activeWildcards : level3DeckIds;
      const picked = drawOrderedCardsFromPool(pool, 1, usedIds)[0] || drawOrderedCardsFromPool(pool, 1, new Set())[0];
      if (picked) {
        usedIds.add(picked.id);
        newEntries.push(createCardQueueEntry(picked, 3, startIdx + newEntries.length + 1, useWildcard, null));
      }
    }

    if (newEntries.length > 0) {
      const insertAt = session.queue.length;
      session.queue.push(...newEntries);
      renumberArcCardIndices(session.queue);
      state.guidedSession.afterHours = true;
      session.cursor = insertAt;
      syncGuidedSession();
      activateCurrentQueueItem();
    }
  }

  function appendLightenItUpPartyRound() {
    if (!session || !state.guidedSession) return;
    const partyPool = getEffectiveWildcards().length > 0 ? getEffectiveWildcards() : ALL_WILDCARD_IDS;
    const lap = getTurnLapSize(getActivePlayers().length);
    const usedIds = new Set(session.queue.filter(q => q.kind === "card").map(q => q.cardId));
    const startIdx = session.queue.filter(q => q.kind === "card").length;
    const newEntries = [];

    for (let i = 0; i < lap; i++) {
      const picked = drawOrderedCardsFromPool(partyPool, 1, usedIds)[0] || drawOrderedCardsFromPool(partyPool, 1, new Set())[0];
      if (picked) {
        usedIds.add(picked.id);
        newEntries.push(createCardQueueEntry(picked, 3, startIdx + newEntries.length + 1, true, null, i === 0, true));
      }
    }

    if (newEntries.length > 0) {
      const insertAt = session.queue.length;
      session.queue.push(...newEntries);
      renumberArcCardIndices(session.queue);
      state.guidedSession.afterHours = true;
      session.cursor = insertAt;
      syncGuidedSession();
      toast(`Dealt 1 Party Encore round (${newEntries.length} ${newEntries.length === 1 ? "card" : "cards"})`);
      activateCurrentQueueItem();
    }
  }

  function startOrResumeArc() {
    if (!state.guidedSession || !state.guidedSession.active) {
      const rpl = getEffectiveRoundsPerLevel(state.arcPace, getActivePlayers().length);
      state.guidedSession = {
        active: true, pace: state.arcPace, roundsPerLevel: rpl,
        levelRounds: { 1: rpl, 2: rpl, 3: rpl }, afterHours: false,
        currentLevel: 1, turnCursor: 0,
        queue: buildClassicArcQueue(state.arcPace, rpl),
        cursor: 0, mindScores: {}
      };
      saveState();
    } else {
      ensurePreFinalGate(state.guidedSession);
      saveState();
    }
    session = {
      mode: "arc", deckId: null, levelId: null, deckIds: null,
      turnCursor: typeof state.guidedSession.turnCursor === "number" ? state.guidedSession.turnCursor : 0,
      queue: state.guidedSession.queue, cursor: state.guidedSession.cursor,
      mindScores: state.guidedSession.mindScores || {}
    };
    pendingDealAnim = "next";
    showView("play");
    activateCurrentQueueItem();
  }

  function startStandaloneDeck(deckId) {
    const deck = getDeck(deckId);
    const allCards = getDeckCards(deckId);
    const seen = getSeenSet(deckId);
    const unseen = allCards.filter(c => !seen.has(c.id));

    if (unseen.length === 0) {
      session = {
        mode: "standalone", deckId, levelId: null, deckIds: [deckId], turnCursor: 0,
        queue: efraimidisSpirakisOrder(allCards).map((c, idx) => createCardQueueEntry(c, deck.level || null, idx + 1, false, null)),
        cursor: allCards.length, mindScores: {}
      };
      pendingDealAnim = "next";
      showView("play");
      renderCompleteStage();
      return;
    }

    const introItem = {
      kind: "intro",
      introType: deck.kind === "party" ? "party" : (deck.kind === "edition" ? "edition" : "subdeck"),
      deckId,
      level: deck.level || null
    };
    const cardEntries = shuffleArray(unseen).map((c, idx) =>
      createCardQueueEntry(c, deck.level || null, idx + 1, false, null, false)
    );

    session = {
      mode: "standalone", deckId, levelId: null, deckIds: [deckId], turnCursor: 0,
      queue: [introItem, ...cardEntries],
      cursor: 0, mindScores: {}
    };
    pendingDealAnim = "next";
    showView("play");
    activateCurrentQueueItem();
  }

  function startStandaloneLevel(level) {
    const decks = getLevelDecks(level);
    const deckIds = decks.map(d => d.id);
    const unseenLists = [];
    const allWrappedLists = [];
    let unseenCount = 0;

    decks.forEach(d => {
      const all = getDeckCards(d.id);
      const seen = getSeenSet(d.id);
      const unseen = all.filter(c => !seen.has(c.id));
      unseenCount += unseen.length;
      if (unseen.length > 0) unseenLists.push(shuffleArray(unseen));
      allWrappedLists.push(efraimidisSpirakisOrder(all));
    });

    if (unseenCount === 0) {
      const wrapped = interleaveCardLists(allWrappedLists);
      session = {
        mode: "standalone", deckId: null, levelId: level, deckIds, turnCursor: 0,
        queue: wrapped.map((c, idx) => createCardQueueEntry(c, level, idx + 1, false, null)),
        cursor: wrapped.length, mindScores: {}
      };
      pendingDealAnim = "next";
      showView("play");
      renderCompleteStage();
      return;
    }

    const interleaved = interleaveCardLists(unseenLists);
    const introItem = { kind: "intro", introType: "level", level, deckIds };
    const cardEntries = interleaved.map((c, idx) =>
      createCardQueueEntry(c, level, idx + 1, false, null, false)
    );

    session = {
      mode: "standalone", deckId: null, levelId: level, deckIds, turnCursor: 0,
      queue: [introItem, ...cardEntries],
      cursor: 0, mindScores: {}
    };
    pendingDealAnim = "next";
    showView("play");
    activateCurrentQueueItem();
  }

  function syncGuidedSession() {
    if (session && session.mode === "arc" && state.guidedSession) {
      state.guidedSession.queue = session.queue;
      state.guidedSession.cursor = session.cursor;
      state.guidedSession.turnCursor = typeof session.turnCursor === "number" ? session.turnCursor : 0;
      state.guidedSession.mindScores = session.mindScores;
      const cur = getCurrentQueueItem();
      if (cur && cur.level) state.guidedSession.currentLevel = cur.level;
      saveState();
    }
  }

  function getCurrentQueueItem() {
    if (!session || session.cursor < 0 || session.cursor >= session.queue.length) return null;
    return session.queue[session.cursor];
  }

  function dealCardEntryIfNeeded(entry, forceNewSpeaker = false) {
    const found = findCardById(entry.cardId);
    const card = found ? found.card : { id: entry.cardId, deckId: entry.deckId, text: "", truth: "", dare: "" };

    if (!entry.dealt || forceNewSpeaker) {
      entry.speaker = drawSpeakerForCard(entry);

      entry.isAdult = !!card.adult;
      if (entry.deckId === "d08") {
        const tRes = resolvePromptForCard(card.truth, entry.speaker);
        const dRes = resolvePromptForCard(card.dare, entry.speaker);
        entry.resolvedTruthHtml = tRes.html;
        entry.resolvedTruthPlain = tRes.plain;
        entry.resolvedDareHtml = dRes.html;
        entry.resolvedDarePlain = dRes.plain;
      } else {
        const res = resolvePromptForCard(card.text, entry.speaker);
        entry.resolvedHtml = res.html;
        entry.resolvedPlain = res.plain;
        entry.targetName = res.target;
      }

      if (entry.deckId === "d09" && (!entry.mindState || forceNewSpeaker)) {
        entry.mindState = {
          beat: 1, secret: "", showSecret: false, result: null, scorer: "", stake: "",
          target: entry.targetName || entry.speaker || "Friend"
        };
      }

      if (entry.deckId === "d11" && (!entry.voteState || forceNewSpeaker)) {
        const counts = {};
        getActivePlayers().forEach(p => { counts[p] = 0; });
        entry.voteState = { counts, total: 0, revealed: false, votersDone: [] };
      }

      if (!entry.dealt) {
        markSeen(entry.deckId, entry.cardId);
        entry.dealt = true;
      }
      syncGuidedSession();
      saveState();
    }
  }


  // =====================================================================
  // 10. PLAY STAGE RENDERING, GATES, AFTER HOURS & PARTY MECHANICS
  // =====================================================================
  function showView(viewName) {
    stopHotSeatTimer();
    hotSeatCardKey = "";
    const isPlay = viewName === "play";
    setVis("homeView", viewName === "home");
    setVis("playView", isPlay);
    setVis("topBarLeft", isPlay);
    if ($("topBar")) $("topBar").classList.toggle("is-play", isPlay);
    if ($("playersBtn")) $("playersBtn").classList.toggle("icon-only", isPlay);
    if (isPlay) requestWakeLock();
    else releaseWakeLock();
    if (viewName === "home") renderHome();
  }

  function setStage(mode, { preserveTimer = false } = {}) {
    if (!preserveTimer || mode !== "card") stopHotSeatTimer();
    stageMode = mode;
    setVis("stageCard", mode === "card");
    setVis("stageTod", mode === "tod");
    setVis("stageMilestone", mode === "milestone");
    setVis("stageGate", mode === "gate");
    setVis("stageFinal", mode === "final");
    setVis("stageComplete", mode === "complete");

    const anim = pendingDealAnim;
    pendingDealAnim = null;
    const deckEl = $("physicalDeck");
    if (anim && deckEl) {
      deckEl.classList.remove("anim-next", "anim-back");
      void deckEl.offsetWidth;
      deckEl.classList.add(anim === "back" ? "anim-back" : "anim-next");
    }

    renderPlayChrome();
  }

  function activateCurrentQueueItem() {
    if (!session) return;
    if (session.cursor >= session.queue.length) {
      if (session.mode === "arc" && state.guidedSession && state.guidedSession.afterHours) {
        appendAfterHoursChunk(4);
        return;
      }
      if (session.mode === "arc") {
        session.cursor = session.queue.length - 1;
        activateCurrentQueueItem();
        return;
      }
      renderCompleteStage();
      return;
    }

    const item = getCurrentQueueItem();
    if (!item) return;

    if (item.kind === "intro") { renderIntroStage(item); return; }
    if (item.kind === "milestone") { renderMilestoneStage(item); return; }
    if (item.kind === "gate") { renderGateStage(item); return; }
    if (item.kind === "final") { renderFinalStage(item, false); return; }

    dealCardEntryIfNeeded(item, false);

    if (item.deckId === "d08" && !item.todChoice) {
      const todBadge = $("todDeckBadge");
      if (todBadge) todBadge.textContent = item.isAdult ? "TRUTH OR DARE \u2022 18+" : "TRUTH OR DARE";
      const todFootLeft = $("todFootLeft");
      if (todFootLeft) todFootLeft.textContent = item.isAdult ? "AFTER DARK \u2022 CONSENTING ADULTS" : "NO CHICKENING OUT";
      $("todFootRight").textContent = item.arcCardIndex ? `CARD ${item.arcCardIndex}` : `CARD ${session.cursor + 1}`;
      setStage("tod");
      return;
    }

    renderCardStage(item);
  }

  function getMindTotalScoreCount() {
    if (!session || !session.mindScores) return 0;
    return Object.values(session.mindScores).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }

  function renderPlayChrome() {
    if (!session) return;
    const item = getCurrentQueueItem();

    if (session.mode === "arc") {
      const isAH = !!(state.guidedSession && state.guidedSession.afterHours);
      const paceTag = isAH ? "AFTER HOURS" : (state.guidedSession && state.guidedSession.pace === "quick" ? "QUICK ARC" : "FULL ARC");
      const totalCards = session.queue.filter(q => q.kind === "card").length;
      const curLvl = (item && item.level) || 1;
      $("railLeft").textContent = `${paceTag} // LEVEL ${curLvl}: ${LEVEL_INFO[curLvl].name.toUpperCase()}`;

      if (stageMode === "milestone") $("railRight").textContent = "MILESTONE";
      else if (stageMode === "gate") $("railRight").textContent = "ROUND GATE";
      else if (stageMode === "final") $("railRight").textContent = "CLOSING RITUAL";
      else if (stageMode === "complete") $("railRight").textContent = "NIGHT SUMMARY";
      else if (item && item.arcCardIndex) {
        const roundTag = item.isWildcard ? "WILDCARD" : (item.roundNum ? `R${item.roundNum}` : "");
        $("railRight").textContent = roundTag ? `CARD ${item.arcCardIndex} OF ${totalCards} \u2022 ${roundTag}` : `CARD ${item.arcCardIndex} OF ${totalCards}`;
      } else {
        $("railRight").textContent = `${totalCards} CARDS`;
      }
      setVis("resetDeckTopBtn", false);
    } else {
      const totalStandaloneCards = session.queue.filter(q => q.kind === "card").length;
      $("railLeft").textContent = session.levelId
        ? `LEVEL ${session.levelId} // ${LEVEL_INFO[session.levelId].name.toUpperCase()}`
        : getDeck(session.deckId).title.toUpperCase();
      if (stageMode === "complete") {
        $("railRight").textContent = session.levelId ? "LEVEL COMPLETE" : "DECK COMPLETE";
      } else if (stageMode === "milestone") {
        $("railRight").textContent = session.levelId ? "LEVEL INTRO" : "DECK INTRO";
      } else {
        const curNum = (item && item.arcCardIndex) ? item.arcCardIndex : Math.max(1, session.cursor);
        $("railRight").textContent = `CARD ${curNum} OF ${totalStandaloneCards}`;
      }
      setVis("resetDeckTopBtn", true);
    }

    const showMindScore = (session.mode === "standalone" && session.deckId === "d09") || getMindTotalScoreCount() > 0;
    setVis("mindScorePill", showMindScore);
    if (showMindScore) {
      const entries = Object.entries(session.mindScores || {}).filter(([, pts]) => pts > 0).sort((a, b) => b[1] - a[1]);
      $("mindScorePill").textContent = entries.length > 0
        ? `\uD83E\uDDE0 ${entries[0][0]}: ${entries[0][1]} pt${entries[0][1] === 1 ? "" : "s"}`
        : `\uD83E\uDDE0 Score: 0`;
    }

    const showAHSummary = session.mode === "arc" && !!(state.guidedSession && state.guidedSession.afterHours) && stageMode !== "complete";
    setVis("afterHoursSummaryBtn", showAHSummary);

    const isActiveCardStage = stageMode === "card" || stageMode === "tod";
    setVis("digBtn", isActiveCardStage);
    setVis("plusFiveTopBtn", isActiveCardStage);
    const swipeHintEl = document.querySelector(".swipe-hint");
    if (swipeHintEl) {
      swipeHintEl.hidden = !isActiveCardStage;
      swipeHintEl.classList.toggle("hidden", !isActiveCardStage);
    }

    const curDeckForSpeaker = item && item.deckId ? getDeck(item.deckId) : null;
    const activePlayersCount = getActivePlayers().length;
    const speakerAllowed = curDeckForSpeaker && curDeckForSpeaker.addressing === "you"
      ? activePlayersCount === 2
      : activePlayersCount >= 2;
    const showSpeaker = speakerAllowed && isActiveCardStage && item && item.speaker;
    setVis("turnBanner", showSpeaker);
    if (showSpeaker) $("turnBannerText").textContent = `${item.speaker}'s Turn`;

    $("digBtn").disabled = stageMode !== "card";
    const hasPendingCurated = stageMode === "card" && item && !item.curatedDigShown && !!getCuratedDigDeeper(item);
    $("digBtnLabel").innerHTML = (stageMode === "card" && item && item.digPrompt)
      ? `&#9670; DIVE DEEPER AGAIN`
      : `&#9670; DIVE DEEPER`;
    $("digModeBadge").textContent = hasPendingCurated
      ? "TAILORED"
      : ((stageMode === "card" && item && item.digPrompt) ? "BONUS" : "FOLLOW-UP");

    $("backBtn").disabled = session.cursor <= 0 && stageMode !== "complete";
    $("nextBtn").disabled = stageMode === "tod";
    if (stageMode === "milestone") {
      $("nextBtn").innerHTML = (item && item.kind === "intro")
        ? `START DECK &rarr;`
        : `START LEVEL ${(item && item.level) || 1} &rarr;`;
    }
    else if (stageMode === "gate") $("nextBtn").innerHTML = item && item.isPreFinal ? `THE FINAL CARD &rarr;` : `NEXT LEVEL &rarr;`;
    else if (stageMode === "final") $("nextBtn").innerHTML = `NIGHT SUMMARY &rarr;`;
    else if (stageMode === "complete") $("nextBtn").innerHTML = session.mode === "arc" ? `END NIGHT &rarr;` : `BACK TO DECKS &rarr;`;
    else $("nextBtn").innerHTML = `NEXT CARD &rarr;`;
  }

  function renderMilestoneStage(item) {
    const activeCount = getActivePlayers().length;
    const rpl = (state.guidedSession && state.guidedSession.levelRounds && state.guidedSession.levelRounds[item.level]) || getEffectiveRoundsPerLevel(state.arcPace, activeCount);
    const liveInfo = LEVEL_INFO[item.level];
    $("msBadge").textContent = (liveInfo && liveInfo.tag) || item.tag;
    $("msCount").textContent = `${rpl} ${rpl === 1 ? "ROUND" : "ROUNDS"}`;
    setVis("msSub", true);
    $("msSub").textContent = `ENTERING LEVEL ${item.level} OF 3`;
    $("msTitle").textContent = (liveInfo && liveInfo.name) || item.name;
    $("msDesc").textContent = (liveInfo && liveInfo.desc) || item.desc;
    $("msFootLeft").textContent = activeCount > 0
      ? `${rpl} ${rpl === 1 ? "ROUND" : "ROUNDS"} \u2022 ${rpl * activeCount} TURN CARDS`
      : `${rpl} ${rpl === 1 ? "ROUND" : "ROUNDS"} PER LEVEL`;
    const footRight = $("msFootRight");
    if (footRight) {
      footRight.innerHTML = "TAP START BELOW &rarr;";
      footRight.classList.add("foot-cta");
    }
    setStage("milestone");
  }

  function getPartyIntroMeta(deck) {
    const activeCount = getActivePlayers().length;
    if (deck.id === "d08") {
      return {
        badge: state.todAdultEnabled ? "PARTY MODE \u2022 18+ ON" : "PARTY MODE",
        cue: state.todAdultEnabled ? "PICK YOUR PATH \u2022 AFTER DARK 18+" : "PICK YOUR PATH \u2022 LOCK IT IN",
        brief: "Choose Truth or Dare before seeing the prompt. Once you lock in your path, there\u2019s no backing out."
      };
    }
    if (deck.id === "d11") {
      return {
        badge: "PARTY MODE \u2022 3+ PLAYERS",
        cue: "SECRET BALLOT \u2022 GROUP VOTE",
        brief: activeCount >= 3
          ? "Pass the phone around so everyone locks in a secret vote, then reveal the table\u2019s verdict together."
          : "Read the prompt out loud and point on the count of 3 \u2014 or add 3+ friends for live secret-ballot voting."
      };
    }
    if (deck.id === "d09") {
      return {
        badge: "PARTY MODE",
        cue: "LOCK A SECRET \u2022 GUESS & SCORE",
        brief: "One friend locks in a secret answer while the table guesses out loud. Nail it for +1 point, or face the stakes."
      };
    }
    if (deck.id === "d12") {
      return {
        badge: "PARTY MODE",
        cue: "30S COUNTDOWN \u2022 RAPID FIRE",
        brief: "Read the prompt out loud, tap Start 30s, and beat the buzzer before time runs out."
      };
    }
    if (deck.id === "d10") {
      return {
        badge: "PARTY MODE",
        cue: "FINISH THE SENTENCE \u2022 ZERO FILTER",
        brief: "Read the starter out loud and fill in the blank instinctively \u2014 first honest answer wins."
      };
    }
    return {
      badge: "PARTY MODE",
      cue: (WILDCARD_MODAL_SUBS && WILDCARD_MODAL_SUBS[deck.id]) ? WILDCARD_MODAL_SUBS[deck.id].toUpperCase() : "PARTY DECK \u2022 TABLE SPARK",
      brief: deck.desc
    };
  }

  function renderIntroStage(item) {
    const totalCards = session ? session.queue.filter(q => q.kind === "card").length : 0;
    const countLabel = `${totalCards} ${totalCards === 1 ? "CARD" : "CARDS"} LEFT`;
    const activeCount = getActivePlayers().length;

    if (item.introType === "level") {
      const lvl = item.level || 1;
      const info = LEVEL_INFO[lvl];
      const subNames = getLevelDecks(lvl).map(d => d.title);
      $("msBadge").textContent = info.tag;
      $("msCount").textContent = countLabel;
      $("msSub").textContent = "";
      setVis("msSub", false);
      $("msTitle").textContent = info.name;
      $("msDesc").textContent = info.desc;
      $("msFootLeft").textContent = subNames.join(" + ").toUpperCase();
    } else {
      const deck = getDeck(item.deckId);
      if (deck.kind === "party") {
        const meta = getPartyIntroMeta(deck);
        $("msBadge").textContent = meta.badge;
        $("msCount").textContent = countLabel;
        setVis("msSub", true);
        $("msSub").textContent = meta.cue;
        $("msTitle").textContent = deck.title;
        $("msDesc").textContent = meta.brief;
        $("msFootLeft").textContent = activeCount >= 2 ? `${activeCount} PLAYERS AT TABLE` : "PARTY MODE";
      } else if (deck.kind === "edition") {
        $("msBadge").textContent = deck.introBadge || "EDITION";
        $("msCount").textContent = countLabel;
        $("msSub").textContent = "";
        setVis("msSub", false);
        $("msTitle").textContent = deck.title;
        $("msDesc").textContent = deck.introBrief || deck.desc;
        $("msFootLeft").textContent = (deck.addressing !== "you" && activeCount >= 2)
          ? `${activeCount} PLAYERS AT TABLE`
          : (deck.introFooter || "EDITION DECK");
      } else {
        const lvl = deck.level || 1;
        $("msBadge").textContent = `LEVEL ${lvl} \u2022 ${LEVEL_INFO[lvl].name.toUpperCase()}`;
        $("msCount").textContent = countLabel;
        $("msSub").textContent = "";
        setVis("msSub", false);
        $("msTitle").textContent = deck.title;
        $("msDesc").textContent = deck.desc;
        $("msFootLeft").textContent = activeCount >= 2 ? `${activeCount} PLAYERS AT TABLE` : "CLASSIC DECK";
      }
    }

    const footRight = $("msFootRight");
    if (footRight) {
      footRight.innerHTML = "START DECK &rarr;";
      footRight.classList.add("foot-cta");
    }
    setStage("milestone");
  }

  function renderGateStage(item) {
    const activeCount = getActivePlayers().length;
    const lvl = item.level || 1;
    const rpl = (state.guidedSession && state.guidedSession.levelRounds && state.guidedSession.levelRounds[lvl]) || item.roundsCompleted || getEffectiveRoundsPerLevel(state.arcPace, activeCount);

    $("gateBadge").textContent = `LEVEL ${lvl} \u2022 ${LEVEL_INFO[lvl].name.toUpperCase()}`;
    $("gateRoundsTag").textContent = `${rpl} ${rpl === 1 ? "ROUND" : "ROUNDS"} DONE`;
    $("gateSub").textContent = "ROUND COMPLETE";
    $("gateTitle").textContent = "One More Round?";
    $("gateDesc").textContent = item.isPreFinal
      ? "Stay for another round, or move on to The Final Card."
      : `Stay for another round, or move on to Level ${item.nextLevel}.`;

    $("gateAddRoundBtn").textContent = "+1 MORE ROUND";
    $("gateAdvanceBtn").innerHTML = item.isPreFinal
      ? `DRAW THE FINAL CARD &rarr;`
      : `ADVANCE TO LEVEL ${item.nextLevel} &rarr;`;
    setStage("gate");
  }

  function renderFinalStage(item, forceNew = false) {
    if (!item.dealt || forceNew || !item.resolvedHtml) {
      const pool = FINAL_CARDS.filter(t => t !== item.rawText);
      const raw = (pool.length > 0 ? pool : FINAL_CARDS)[Math.floor(Math.random() * (pool.length || FINAL_CARDS.length))];
      const speaker = getActivePlayers().length >= 2 ? peekNextTableSpeaker() : "";
      item.rawText = raw;
      item.resolvedHtml = resolvePromptForCard(raw, speaker).html;
      item.dealt = true;
      syncGuidedSession();
    }
    $("finalPromptText").innerHTML = item.resolvedHtml;
    setStage("final");
  }

  function renderCompleteStage() {
    if (session && session.mode === "arc") {
      const dealtCards = session.queue.filter(q => q.kind === "card" && q.dealt).length;
      const wildcardsPlayed = session.queue.filter(q => q.kind === "card" && q.dealt && q.isWildcard).length;
      const isAH = !!(state.guidedSession && state.guidedSession.afterHours);

      $("compDeckBadge").textContent = isAH ? "AFTER HOURS OVERTIME" : "NIGHT COMPLETE";
      $("compRightTag").textContent = `${dealtCards} CARDS DEALT`;
      $("compSubTag").textContent = isAH ? "UNLIMITED LATE-NIGHT ROTATION" : "CLASSIC ARC FINISHED";
      $("compTitle").textContent = isAH ? "Still Up & Talking" : "Night Complete";
      $("compDesc").textContent = "Keep the table rolling with endless After Hours prompts, do a lighthearted Party Encore round, or wrap up the night.";

      $("compStatsMount").innerHTML = `
        <div class="mind-standings-card" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center;">
          <div><div class="micro" style="opacity:0.78;">CARDS PLAYED</div><div style="font-family:var(--font-display);font-size:1.25rem;font-weight:800;color:var(--gold);margin-top:2px;">${dealtCards}</div></div>
          <div><div class="micro" style="opacity:0.78;">WILDCARD BEATS</div><div style="font-family:var(--font-display);font-size:1.25rem;font-weight:800;color:var(--gold);margin-top:2px;">${wildcardsPlayed}</div></div>
        </div>
      `;
      $("compStandingsMount").innerHTML = renderMindStandingsHtml();
      $("compActionsMount").innerHTML = `
        <button id="afterHoursEnterBtn" type="button" class="btn-gold btn-full">Enter After Hours &infin;</button>
        <button id="lightenUpPartyBtn" type="button" class="btn-next btn-full" style="padding:12px;">Lighten It Up (1 Round of Party Mode)</button>
        <button id="endNightBtn" type="button" class="pill-mini btn-full" style="justify-content:center;padding:11px;">End Night &amp; Return Home</button>
      `;
      on("afterHoursEnterBtn", "click", () => { pendingDealAnim = "next"; appendAfterHoursChunk(4); });
      on("lightenUpPartyBtn", "click", () => { pendingDealAnim = "next"; appendLightenItUpPartyRound(); });
      on("endNightBtn", "click", finishClassicArc);
    } else if (session && session.levelId) {
      const lvl = session.levelId;
      const lvlName = LEVEL_INFO[lvl].name;
      $("compDeckBadge").textContent = LEVEL_INFO[lvl].tag;
      $("compRightTag").textContent = "100% PLAYED";
      $("compSubTag").textContent = "ALL CARDS DEALT";
      $("compTitle").textContent = `${lvlName} Complete!`;
      $("compDesc").textContent = "Generate 5 fresh AI cards for this level, reshuffle both sub-decks, or head back home.";
      $("compStatsMount").innerHTML = "";
      $("compStandingsMount").innerHTML = renderMindStandingsHtml();
      $("compActionsMount").innerHTML = `
        <button id="compPlusFiveBtn" type="button" class="btn-next btn-full" style="padding:13px;">Generate +5 More Cards</button>
        <button id="compResetDeckBtn" type="button" class="pill-mini btn-full" style="justify-content:center;padding:11px;">Reset &amp; Reshuffle Level ${lvl}</button>
        <button id="compHomeBtn" type="button" class="pill-mini btn-full" style="justify-content:center;padding:11px;">Back to Decks</button>
      `;
      on("compPlusFiveBtn", "click", generatePlusFiveCards);
      on("compResetDeckBtn", "click", () => { resetLevelSeen(lvl); startStandaloneLevel(lvl); toast(`${lvlName} reshuffled`); });
      on("compHomeBtn", "click", () => showView("home"));
      updatePlusFiveButtonsUI();
    } else {
      const deck = getDeck(session.deckId);
      $("compDeckBadge").textContent = deck.title.toUpperCase();
      $("compRightTag").textContent = "100% PLAYED";
      $("compSubTag").textContent = "ALL CARDS DEALT";
      $("compTitle").textContent = `${deck.title} Complete!`;
      $("compDesc").textContent = "Generate 5 fresh AI cards for this deck, reshuffle your favorites, or head back home.";
      $("compStatsMount").innerHTML = "";
      $("compStandingsMount").innerHTML = renderMindStandingsHtml();
      $("compActionsMount").innerHTML = `
        <button id="compPlusFiveBtn" type="button" class="btn-next btn-full" style="padding:13px;">Generate +5 More Cards</button>
        <button id="compResetDeckBtn" type="button" class="pill-mini btn-full" style="justify-content:center;padding:11px;">Reset &amp; Reshuffle This Deck</button>
        <button id="compHomeBtn" type="button" class="pill-mini btn-full" style="justify-content:center;padding:11px;">Back to Decks</button>
      `;
      on("compPlusFiveBtn", "click", generatePlusFiveCards);
      on("compResetDeckBtn", "click", () => { resetSingleDeckSeen(deck.id); startStandaloneDeck(deck.id); toast(`${deck.title} reshuffled`); });
      on("compHomeBtn", "click", () => showView("home"));
      updatePlusFiveButtonsUI();
    }
    setStage("complete");
  }

  function renderMindStandingsHtml(isLight = false) {
    if (!session) return "";
    let missedCount = 0;
    let playedRounds = 0;
    session.queue.forEach(q => {
      if (q.mindState && q.mindState.result) {
        playedRounds++;
        if (q.mindState.result === "missed") missedCount++;
      }
    });

    const hasPoints = Object.values(session.mindScores || {}).some(v => (Number(v) || 0) > 0);
    if (playedRounds === 0 && !hasPoints) {
      return isLight
        ? `<div style="text-align:center;color:var(--ink-muted);font-size:0.86rem;padding:14px 4px;">No Mind Reader rounds scored yet. Lock in a secret and make your first guess!</div>`
        : "";
    }

    const scores = Object.assign({}, session.mindScores || {});
    state.players.forEach(p => { if (typeof scores[p] !== "number") scores[p] = 0; });
    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const maxPts = Math.max(1, sorted[0] ? sorted[0][1] : 1);
    const rows = sorted.map(([name, pts]) => {
      const pct = pts > 0 ? Math.round((pts / maxPts) * 100) : 0;
      return `<div class="mind-standings-row"><div class="mind-standings-top"><span>${esc(name)}</span><span>${pts} ${pts === 1 ? "pt" : "pts"}</span></div><div class="mind-standings-track"><div class="mind-standings-fill" style="width:${pct}%"></div></div></div>`;
    }).join("");
    const titleColor = isLight ? "var(--accent)" : "var(--gold)";
    return `<div class="mind-standings-card${isLight ? " light" : ""}"><div class="micro" style="color:${titleColor};">MIND READER STANDINGS</div>${rows || `<div style="font-size:0.82rem;margin-top:6px;">No points scored — every secret stumped the table!</div>`}<div class="micro" style="margin-top:10px;opacity:0.78;">ROUNDS SCORED: ${playedRounds} &bull; STUMPED: ${missedCount}</div></div>`;
  }

  function buildVoteOrder(activePlayers, speaker) {
    if (!Array.isArray(activePlayers) || activePlayers.length === 0) return [];
    const startIdx = activePlayers.indexOf(speaker);
    if (startIdx <= 0) return activePlayers.slice();
    return [...activePlayers.slice(startIdx), ...activePlayers.slice(0, startIdx)];
  }

  function renderCardStage(entry, { preserveTimer = false } = {}) {
    const deck = getDeck(entry.deckId);
    const badge = $("cardDeckBadge");
    badge.textContent = (entry.deckId === "d08" && entry.isAdult) ? `${deck.title.toUpperCase()} \u2022 18+` : deck.title.toUpperCase();
    badge.classList.toggle("wildcard-badge", !!entry.isWildcard || !!entry.isAdult);

    const isStarred = state.starredIds.includes(entry.cardId);
    $("cardStarBtn").innerHTML = isStarred ? "&#9733;" : "&#9734;";
    $("cardStarBtn").classList.toggle("starred", isStarred);

    const showSrc = entry.source && entry.source !== "BASE";
    setVis("cardSourceBadge", showSrc);
    if (showSrc) $("cardSourceBadge").textContent = entry.source;

    if (entry.deckId === "d08") {
      setVis("cardSubTag", true);
      $("cardSubTag").textContent = entry.todChoice === "dare" ? "LOCKED IN: DARE" : "LOCKED IN: TRUTH";
      $("cardPromptText").innerHTML = entry.todChoice === "dare" ? entry.resolvedDareHtml : entry.resolvedTruthHtml;
    } else {
      setVis("cardSubTag", false);
      $("cardPromptText").innerHTML = entry.resolvedHtml;
    }

    const diveLabel = String(entry.digSource || "DIVE DEEPER").replace(/DIG DEEPER/gi, "DIVE DEEPER");
    $("cardDigMount").innerHTML = entry.digPrompt
      ? `<div class="dig-reveal-box"><div class="dig-reveal-label">&#9670; ${esc(diveLabel)}</div><div class="dig-reveal-text">${esc(entry.digPrompt)}</div></div>`
      : "";

    $("cardFootLeft").textContent = isStarred ? "\u2605 STARRED (2.5x BOOST)" : (entry.isWildcard ? "BETWEEN-ROUND WILDCARD" : "");
    $("cardFootRight").textContent = entry.arcCardIndex ? `CARD ${entry.arcCardIndex}` : `CARD ${session.cursor + 1}`;

    if (!(preserveTimer && entry.deckId === "d12")) {
      renderCardWidget(entry, { preserveTimer });
    }
    setStage("card", { preserveTimer });
  }

  function renderCardWidget(entry, { preserveTimer = false } = {}) {
    const mount = $("cardWidgetMount");
    mount.innerHTML = "";

    if (entry.deckId === "d09" && entry.mindState) {
      const ms = entry.mindState;
      if (ms.beat === 1) {
        mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="micro" style="color:var(--ink-muted);">BEAT 1 &bull; ${esc(ms.target.toUpperCase())} LOCKS IN SECRET</div><div class="mind-input-wrap"><input id="mindSecretInput" type="${ms.showSecret ? "text" : "password"}" maxlength="48" class="field-input" placeholder="Type secret answer..." value="${esc(ms.secret)}" /><button id="mindEyeBtn" type="button" class="mind-eye-btn">${ms.showSecret ? "Hide" : "Show"}</button></div><button id="mindLockBtn" type="button" class="btn-primary btn-full" style="margin-top:10px;padding:11px 14px;font-size:0.75rem;">Lock In Secret</button></div>`;
        on("mindEyeBtn", "click", () => { ms.secret = $("mindSecretInput").value || ""; ms.showSecret = !ms.showSecret; renderCardWidget(entry); });
        on("mindLockBtn", "click", () => {
          const val = ($("mindSecretInput").value || "").trim();
          if (!val) { toast("Enter a secret answer first"); return; }
          ms.secret = val; ms.showSecret = false; ms.beat = 2; syncGuidedSession(); renderPlayChrome(); renderCardWidget(entry);
        });
        on("mindSecretInput", "keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("mindLockBtn").click(); } });
      } else if (ms.beat === 2) {
        mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="micro" style="color:var(--accent);">&#128274; SECRET LOCKED &bull; MAKE YOUR GUESS OUT LOUD</div><div style="font-size:0.82rem;color:var(--ink-muted);margin:6px 0 10px;">Once everyone locks in their spoken guess, reveal the answer!</div><button id="mindRevealBtn" type="button" class="btn-primary btn-full" style="padding:11px 14px;font-size:0.75rem;">Reveal Secret Answer &rarr;</button></div>`;
        on("mindRevealBtn", "click", () => { ms.beat = 3; syncGuidedSession(); renderCardWidget(entry); });
      } else if (ms.beat === 3) {
        const activePlayers = getActivePlayers();
        const guessers = activePlayers.filter(p => p !== ms.target);
        const fallbackGuesser = guessers[0] || entry.speaker || "Table";
        const awardPointTo = winnerName => {
          ms.result = "matched"; ms.scorer = winnerName;
          if (!session.mindScores) session.mindScores = {};
          session.mindScores[winnerName] = (session.mindScores[winnerName] || 0) + 1;
          ms.stake = `+1 point to ${winnerName}! ${ms.target} shares the 15-second story behind "${ms.secret}".`;
          syncGuidedSession(); renderPlayChrome(); renderCardWidget(entry);
        };
        const markMissed = () => {
          ms.result = "missed";
          ms.stake = MIND_STAKES_MISSED[Math.floor(Math.random() * MIND_STAKES_MISSED.length)].replace(/\{target\}/g, ms.target);
          syncGuidedSession(); renderPlayChrome(); renderCardWidget(entry);
        };

        if (!ms.result) {
          if (guessers.length >= 2) {
            const chips = guessers.map(p => `<button type="button" class="choice-chip" data-mind-scorer="${esc(p)}">${esc(p)} (+1)</button>`).join("");
            mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="mind-reveal-box"><div class="micro" style="color:var(--ink-muted);">${esc(ms.target.toUpperCase())}'S SECRET ANSWER</div><div class="mind-reveal-ans">${esc(ms.secret)}</div></div><div class="micro" style="color:var(--ink-muted);">WHO NAILED IT? TAP TO AWARD +1</div><div class="chip-grid">${chips}</div><button id="mindMissBtn" type="button" class="btn-outline btn-full" style="margin-top:10px;padding:9px 10px;font-size:0.73rem;">Nobody Got It &bull; Missed</button></div>`;
            mount.querySelectorAll("[data-mind-scorer]").forEach(btn => {
              btn.addEventListener("click", () => awardPointTo(btn.getAttribute("data-mind-scorer")));
            });
            on("mindMissBtn", "click", markMissed);
          } else {
            mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="mind-reveal-box"><div class="micro" style="color:var(--ink-muted);">${esc(ms.target.toUpperCase())}'S SECRET ANSWER</div><div class="mind-reveal-ans">${esc(ms.secret)}</div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><button id="mindMatchBtn" type="button" class="btn-primary" style="padding:10px 8px;font-size:0.73rem;">Nailed It (+1)</button><button id="mindMissBtn" type="button" class="btn-outline" style="padding:10px 8px;font-size:0.73rem;">Missed It</button></div></div>`;
            on("mindMatchBtn", "click", () => awardPointTo(fallbackGuesser));
            on("mindMissBtn", "click", markMissed);
          }
        } else {
          const badge = ms.result === "matched" ? `NAILED IT! +1 PT (${esc(ms.scorer.toUpperCase())})` : "MISSED IT \u2022 FACE THE STAKES";
          mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="mind-reveal-box"><div class="micro" style="color:var(--ink-muted);">${esc(ms.target.toUpperCase())}'S SECRET ANSWER</div><div class="mind-reveal-ans">${esc(ms.secret)}</div></div><div class="micro" style="color:var(--accent);">${badge}</div><div style="font-size:0.84rem;font-weight:700;color:var(--ink-primary);margin-top:6px;line-height:1.4;">${esc(ms.stake)}</div></div>`;
        }
      }
      return;
    }

    if (entry.deckId === "d11") {
      const activePlayers = getActivePlayers();
      if (activePlayers.length < 3) {
        mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div style="font-size:0.82rem;color:var(--ink-muted);font-weight:700;line-height:1.42;">Point on the count of 3 — or add 3+ friends for live secret-ballot vote bars!</div><button id="voteAddPlayersBtn" type="button" class="btn-outline" style="margin-top:9px;padding:7px 14px;font-size:0.74rem;">Add 3+ Friends</button></div>`;
        on("voteAddPlayersBtn", "click", () => { renderPlayersModal(); openModal("playersModal"); });
        return;
      }
      if (!entry.voteState) {
        const counts = {};
        activePlayers.forEach(p => { counts[p] = 0; });
        entry.voteState = { counts, total: 0, revealed: false, votersDone: [] };
      }
      const vs = entry.voteState;
      if (!Array.isArray(vs.votersDone)) vs.votersDone = [];
      activePlayers.forEach(p => { if (typeof vs.counts[p] !== "number") vs.counts[p] = 0; });

      if (!vs.revealed) {
        const voteOrder = buildVoteOrder(activePlayers, entry.speaker);
        const doneSet = new Set(vs.votersDone.filter(p => activePlayers.includes(p)));
        const remaining = voteOrder.filter(p => !doneSet.has(p));
        const allVoted = remaining.length === 0;
        const currentVoter = remaining[0] || "";
        const votedCount = voteOrder.length - remaining.length;

        const passBannerHtml = allVoted
          ? `<div class="vote-pass-banner done"><div class="vote-pass-left"><span class="vote-pass-label">ALL VOTES LOCKED IN</span><span class="vote-pass-name">Ready to reveal!</span></div><span class="vote-pass-step">${voteOrder.length}/${voteOrder.length} DONE</span></div>`
          : `<div class="vote-pass-banner"><div class="vote-pass-left"><span class="vote-pass-label">${votedCount === 0 ? "FIRST VOTER" : "PASS PHONE TO"}</span><span class="vote-pass-name">${esc(currentVoter)}</span></div><span class="vote-pass-step">VOTER ${votedCount + 1} OF ${voteOrder.length}</span></div>`;

        const chips = activePlayers.map(p => `<button type="button" class="choice-chip" data-cast-vote="${esc(p)}" ${allVoted ? "disabled" : ""}>${esc(p)}</button>`).join("");
        const subHint = allVoted
          ? `<div class="micro" style="color:var(--ink-muted);">EVERYONE HAS VOTED &bull; TAP REVEAL BELOW</div>`
          : `<div class="micro" style="color:var(--ink-muted);">${esc(currentVoter.toUpperCase())}, TAP YOUR SECRET PICK</div>`;
        const revealLabel = allVoted ? `Reveal Results (${vs.total} Votes) &rarr;` : `Reveal Early (${vs.total}/${voteOrder.length}) &rarr;`;

        mount.innerHTML = `<div class="interactive-zone" style="text-align:center;">${passBannerHtml}${subHint}<div class="chip-grid">${chips}</div><div style="display:flex;gap:8px;margin-top:12px;"><button id="voteResetBtn" type="button" class="btn-outline" style="padding:9px 12px;font-size:0.74rem;">Clear</button><button id="voteRevealBtn" type="button" class="btn-primary" style="flex:1;padding:9px 14px;font-size:0.74rem;" ${vs.total === 0 ? "disabled" : ""}>${revealLabel}</button></div></div>`;
        mount.querySelectorAll("[data-cast-vote]").forEach(btn => {
          btn.addEventListener("click", () => {
            if (allVoted) return;
            const picked = btn.getAttribute("data-cast-vote");
            vs.counts[picked] = (vs.counts[picked] || 0) + 1;
            vs.total++;
            if (currentVoter && !vs.votersDone.includes(currentVoter)) vs.votersDone.push(currentVoter);
            const nextVoter = remaining[1] || "";
            syncGuidedSession();
            renderPlayChrome();
            toast(nextVoter ? `Vote locked! Pass phone to ${nextVoter}` : "All votes in! Ready to reveal");
            renderCardWidget(entry);
          });
        });
        on("voteResetBtn", "click", () => {
          activePlayers.forEach(p => { vs.counts[p] = 0; });
          vs.total = 0;
          vs.votersDone = [];
          syncGuidedSession();
          renderPlayChrome();
          renderCardWidget(entry);
        });
        on("voteRevealBtn", "click", () => { vs.revealed = true; syncGuidedSession(); renderCardWidget(entry); });
      } else {
        const sorted = activePlayers.map(p => ({ name: p, count: vs.counts[p] || 0 })).sort((a, b) => b.count - a.count);
        const topCount = sorted.length > 0 ? sorted[0].count : 0;
        const winners = sorted.filter(x => x.count === topCount && topCount > 0).map(x => x.name);
        const winnerBanner = winners.length > 0 ? `<div class="micro" style="color:var(--accent);margin-bottom:8px;">TOP VOTE: ${esc(winners.join(" & ").toUpperCase())}</div>` : "";
        const bars = sorted.map(item => {
          const pct = vs.total > 0 ? Math.round((item.count / vs.total) * 100) : 0;
          return `<div class="vote-bar-row"><div class="vote-bar-head"><span>${esc(item.name)}</span><span>${item.count} (${pct}%)</span></div><div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div></div>`;
        }).join("");
        mount.innerHTML = `<div class="interactive-zone">${winnerBanner}${bars}<button id="voteAgainBtn" type="button" class="btn-outline btn-full" style="margin-top:10px;padding:8px;font-size:0.74rem;">New Vote</button></div>`;
        on("voteAgainBtn", "click", () => {
          activePlayers.forEach(p => { vs.counts[p] = 0; });
          vs.total = 0;
          vs.votersDone = [];
          vs.revealed = false;
          syncGuidedSession();
          renderPlayChrome();
          renderCardWidget(entry);
        });
      }
      return;
    }

    if (entry.deckId === "d12") {
      const cardKey = `${session ? session.cursor : 0}:${entry.cardId}`;
      if (!preserveTimer || hotSeatCardKey !== cardKey) {
        stopHotSeatTimer();
        hotSeatRemaining = 30;
        hotSeatCardKey = cardKey;
      }
      renderHotSeatWidget(mount);
    }
  }

  function renderHotSeatWidget(mount) {
    const secs = String(hotSeatRemaining).padStart(2, "0");
    const pct = Math.round((hotSeatRemaining / 30) * 100);
    const expired = hotSeatRemaining === 0;
    mount.innerHTML = `<div class="interactive-zone${expired ? " timer-expired" : ""}"><div class="timer-row"><span class="timer-readout">${expired ? "TIME'S UP!" : `00:${secs}`}</span><div style="display:flex;gap:8px;"><button id="hotSeatToggleBtn" type="button" class="btn-primary" style="padding:8px 14px;font-size:0.74rem;" ${expired ? "disabled" : ""}>${hotSeatRunning ? "Pause" : (hotSeatRemaining === 30 ? "Start 30s" : "Resume")}</button><button id="hotSeatResetBtn" type="button" class="btn-outline" style="padding:8px 12px;font-size:0.74rem;">Reset</button></div></div><div class="prog-track" style="margin-top:10px;"><div class="prog-fill" style="width:${pct}%"></div></div></div>`;

    on("hotSeatToggleBtn", "click", () => {
      unlockAudioOnUserGesture();
      if (hotSeatRemaining <= 0) return;
      if (hotSeatRunning) {
        stopHotSeatTimer();
        renderHotSeatWidget(mount);
      } else {
        hotSeatRunning = true;
        renderHotSeatWidget(mount);
        hotSeatInterval = setInterval(() => {
          hotSeatRemaining = Math.max(0, hotSeatRemaining - 1);
          if (hotSeatRemaining === 0) { stopHotSeatTimer(); playHotSeatBuzzer(); toast("Time's up! 00:00"); }
          renderHotSeatWidget(mount);
        }, 1000);
      }
    });
    on("hotSeatResetBtn", "click", () => { unlockAudioOnUserGesture(); stopHotSeatTimer(); hotSeatRemaining = 30; renderHotSeatWidget(mount); });
  }

  // =====================================================================
  // 11. MODALS: PLAYERS (FIXED SEAT ORDER & SIT OUT), WILDCARDS, SETTINGS
  // =====================================================================
  function movePlayerSeat(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= state.players.length || fromIdx === toIdx) return;
    const [moved] = state.players.splice(fromIdx, 1);
    state.players.splice(toIdx, 0, moved);
    saveState();
    renderPlayersModal();
    renderHome();
    if (session) {
      renderPlayChrome();
      const cur = getCurrentQueueItem();
      if (stageMode === "card" && cur && cur.deckId === "d11") renderCardWidget(cur);
    }
  }

  function removePlayerAt(removedIdx) {
    if (removedIdx < 0 || removedIdx >= state.players.length) return;
    const [removedName] = state.players.splice(removedIdx, 1);
    state.sittingOut = (state.sittingOut || []).filter(p => p !== removedName);

    const totalLen = state.players.length;
    const adjustCursor = obj => {
      if (!obj || typeof obj.turnCursor !== "number") return;
      if (totalLen === 0) {
        obj.turnCursor = 0;
      } else if (removedIdx < obj.turnCursor) {
        obj.turnCursor = Math.max(0, obj.turnCursor - 1);
      } else if (obj.turnCursor >= totalLen) {
        obj.turnCursor = obj.turnCursor % totalLen;
      }
    };
    adjustCursor(session);
    adjustCursor(state.guidedSession);

    pruneFocusPairsAndMemory();
    if (getActivePlayers().length !== 2) state.duoTableVoteManualAllow = false;
    saveState();
    renderPlayersModal();
    renderHome();
    if (session) {
      renderPlayChrome();
      const cur = getCurrentQueueItem();
      if (stageMode === "card" && cur && cur.deckId === "d11") renderCardWidget(cur);
    }
  }

  function toggleSitOut(playerName) {
    if (!state.players.includes(playerName)) return;
    if (!Array.isArray(state.sittingOut)) state.sittingOut = [];
    const isOut = state.sittingOut.includes(playerName);
    state.sittingOut = isOut
      ? state.sittingOut.filter(p => p !== playerName)
      : [...state.sittingOut, playerName];

    if (getActivePlayers().length !== 2) state.duoTableVoteManualAllow = false;

    saveState();
    renderPlayersModal();
    renderHome();
    if (session) {
      renderPlayChrome();
      const cur = getCurrentQueueItem();
      if (stageMode === "card" && cur && cur.deckId === "d11") {
        renderCardWidget(cur);
      }
    }
    toast(isOut ? `${playerName} rejoined` : `${playerName} sitting out`);
  }

  function renderPlayersModal() {
    const list = $("playersModalList");
    if (state.players.length === 0) {
      list.innerHTML = `<div style="text-align:center;color:var(--ink-muted);font-size:0.86rem;padding:24px 8px;">No friends added yet. Add names to personalize prompts, pace full table rounds, and unlock Table Vote.</div>`;
      return;
    }

    const noteHtml = state.players.length >= 2
      ? `<div class="seat-order-note">Each round begins with #1 (1 &rarr; 2 &rarr; 3&hellip;) &bull; Wildcards pick randomly</div>`
      : "";

    const outSet = new Set(state.sittingOut || []);
    const rowsHtml = state.players.map((p, idx) => {
      const isOut = outSet.has(p);
      return `
        <div class="seat-row${isOut ? " sitting-out" : ""}">
          <div class="seat-left">
            <span class="seat-num">${idx + 1}</span>
            <span class="seat-name">${esc(p)}${isOut ? `<span class="seat-sit-tag">SITTING OUT</span>` : ""}</span>
          </div>
          <div class="seat-actions">
            <button type="button" class="seat-sit-btn" data-toggle-sit="${esc(p)}">${isOut ? "Rejoin" : "Sit out"}</button>
            <button type="button" class="seat-ctrl-btn" data-move-up="${idx}" aria-label="Move ${esc(p)} up" ${idx === 0 ? "disabled" : ""}>&uarr;</button>
            <button type="button" class="seat-ctrl-btn" data-move-down="${idx}" aria-label="Move ${esc(p)} down" ${idx === state.players.length - 1 ? "disabled" : ""}>&darr;</button>
            <button type="button" class="seat-ctrl-btn remove" data-remove-player="${idx}" aria-label="Remove ${esc(p)}">&times;</button>
          </div>
        </div>
      `;
    }).join("");

    list.innerHTML = `${noteHtml}<div class="seat-list">${rowsHtml}</div>`;

    list.querySelectorAll("[data-toggle-sit]").forEach(btn => {
      btn.addEventListener("click", () => toggleSitOut(btn.getAttribute("data-toggle-sit")));
    });
    list.querySelectorAll("[data-move-up]").forEach(btn => {
      btn.addEventListener("click", () => { const i = Number(btn.getAttribute("data-move-up")); movePlayerSeat(i, i - 1); });
    });
    list.querySelectorAll("[data-move-down]").forEach(btn => {
      btn.addEventListener("click", () => { const i = Number(btn.getAttribute("data-move-down")); movePlayerSeat(i, i + 1); });
    });
    list.querySelectorAll("[data-remove-player]").forEach(btn => {
      btn.addEventListener("click", () => removePlayerAt(Number(btn.getAttribute("data-remove-player"))));
    });
  }

  function arraysMatch(a, b) {
    if (a.length !== b.length) return false;
    const set = new Set(a);
    return b.every(x => set.has(x));
  }

  function renderWildcardsModal() {
    const isDuo = getActivePlayers().length === 2;
    const effectiveDraft = (isDuo && !draftDuoManualAllow) ? draftWildcards.filter(id => id !== "d11") : draftWildcards.slice();

    $("presetAllBtn").classList.toggle("active", arraysMatch(effectiveDraft, WILDCARD_PRESETS.all));
    $("presetChillBtn").classList.toggle("active", arraysMatch(effectiveDraft, WILDCARD_PRESETS.chill));
    $("presetFastBtn").classList.toggle("active", arraysMatch(effectiveDraft, WILDCARD_PRESETS.fast));
    document.querySelectorAll("#wildcardsModal [data-cadence]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-cadence") === draftCadence);
    });

    const mount = $("wildcardsListMount");
    const adultCount = getDeckCards("d08", true).filter(c => c.adult).length;
    mount.innerHTML = getOrderedPartyDecks().map(d => {
      const autoSkipDuo = isDuo && d.id === "d11" && !draftDuoManualAllow;
      const isOn = !autoSkipDuo && draftWildcards.includes(d.id);
      const sub = autoSkipDuo ? "Auto-skipped for 2 players \u2022 toggle ON to include anyway" : (WILDCARD_MODAL_SUBS[d.id] || d.desc);
      const badge3p = d.id === "d11" ? `<span class="badge-3plus">3+</span>` : "";
      let rowHtml = `<button type="button" class="wc-row${isOn ? " on" : ""}" data-wc-id="${d.id}" role="switch" aria-checked="${isOn}"><span class="wc-info"><span class="wc-name">${esc(d.title)}${badge3p}</span><span class="wc-sub">${esc(sub)}</span></span><span class="wc-switch" aria-hidden="true"></span></button>`;
      if (d.id === "d08" && isOn) {
        rowHtml += `<button type="button" class="wc-row wc-subrow${draftTodAdult ? " on" : ""}" data-wc-tod-adult="1" role="switch" aria-checked="${draftTodAdult}"><span class="wc-info"><span class="wc-name">After Dark <span class="badge-3plus">18+</span></span><span class="wc-sub">Mix in ${adultCount} bolder adult Truth or Dare cards</span></span><span class="wc-switch" aria-hidden="true"></span></button>`;
      }
      return rowHtml;
    }).join("");

    mount.querySelectorAll("[data-wc-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-wc-id");
        if (isDuo && id === "d11") {
          if (draftDuoManualAllow && draftWildcards.includes("d11")) {
            draftDuoManualAllow = false;
            draftWildcards = draftWildcards.filter(x => x !== "d11");
          } else {
            draftDuoManualAllow = true;
            if (!draftWildcards.includes("d11")) draftWildcards.push("d11");
          }
        } else if (draftWildcards.includes(id)) {
          draftWildcards = draftWildcards.filter(x => x !== id);
        } else {
          draftWildcards.push(id);
        }
        renderWildcardsModal();
      });
    });

    mount.querySelectorAll("[data-wc-tod-adult]").forEach(btn => {
      btn.addEventListener("click", () => {
        draftTodAdult = !draftTodAdult;
        renderWildcardsModal();
      });
    });
  }

  function populateCustomDeckSelect() {
    const classicOpts = DECKS.filter(d => d.kind === "classic").map(d => `<option value="${d.id}">${esc(d.title)} (Level ${d.level})</option>`).join("");
    const partyOpts = getOrderedPartyDecks().map(d => `<option value="${d.id}">${esc(d.title)}</option>`).join("");
    const editionOpts = getEditionDecks().map(d => `<option value="${d.id}">${esc(d.title)}</option>`).join("");
    const edGroup = editionOpts ? `<optgroup label="Editions">${editionOpts}</optgroup>` : "";
    $("customDeckSelect").innerHTML = `<optgroup label="Classic">${classicOpts}</optgroup><optgroup label="Party Modes">${partyOpts}</optgroup>${edGroup}`;
  }

  function syncCustomCardFields() {
    const deckId = $("customDeckSelect").value;
    const deck = getDeck(deckId);
    const isTod = deckId === "d08";
    setVis("customPromptInput", !isTod);
    setVis("customTodWrap", isTod);
    if (!isTod && $("customPromptInput")) {
      $("customPromptInput").placeholder = (deck && deck.customPlaceholder)
        ? deck.customPlaceholder
        : "Write a prompt (use [Friend], [Friend A], [Friend B])...";
    }
  }

  function renderGeminiKeyStatus() {
    const hasKey = !!(state.geminiApiKey && state.geminiApiKey.trim());
    const badge = $("geminiKeyBadge");
    badge.textContent = hasKey ? "Key Saved" : "Not Set";
    badge.classList.toggle("saved", hasKey);
    badge.classList.toggle("unset", !hasKey);
    $("geminiKeyInput").value = state.geminiApiKey || "";
  }

  function renderStarredList() {
    const validStarred = state.starredIds.filter(cid => !!findCardById(cid));
    if (validStarred.length !== state.starredIds.length) { state.starredIds = validStarred; saveState(); }
    $("starredCountHeader").innerHTML = `STARRED CARDS (&#9733; ${state.starredIds.length})`;
    $("toggleStarredViewerBtn").textContent = starredExpanded ? "Hide" : "View";
    setVis("starredCardsListMount", starredExpanded);
    if (!starredExpanded) return;

    const mount = $("starredCardsListMount");
    if (state.starredIds.length === 0) {
      mount.innerHTML = `<div style="font-size:0.78rem;color:var(--ink-muted);">No starred cards yet. Tap &#9734; on any card in-game to boost it.</div>`;
      return;
    }
    mount.innerHTML = state.starredIds.map(cid => {
      const found = findCardById(cid);
      if (!found) return "";
      const preview = found.card.deckId === "d08" ? `Truth: ${found.card.truth} / Dare: ${found.card.dare}` : found.card.text;
      return `<div class="saved-item-row"><div style="min-width:0;flex:1;"><div class="micro" style="color:var(--accent);">${esc(found.deck.title)}</div><div style="font-size:0.8rem;color:var(--ink-primary);margin-top:2px;line-height:1.36;">${esc(preview)}</div></div><button type="button" class="btn-inline-reset" data-unstar="${esc(cid)}">Unstar</button></div>`;
    }).join("");

    mount.querySelectorAll("[data-unstar]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cid = btn.getAttribute("data-unstar");
        state.starredIds = state.starredIds.filter(id => id !== cid);
        saveState();
        renderStarredList();
        const cur = getCurrentQueueItem();
        if (cur && cur.cardId === cid && stageMode === "card") renderCardStage(cur, { preserveTimer: true });
      });
    });
  }

  function renderCustomCardsList() {
    const mount = $("customCardsListMount");
    const tabCustomBtn = $("savedTabCustomBtn");
    const tabAiBtn = $("savedTabAiBtn");
    const filterSel = $("savedDeckFilter");

    let totalCustom = 0;
    let totalAi = 0;
    DECKS.forEach(d => {
      totalCustom += (state.customCards[d.id] || []).length;
      totalAi += (state.generatedCards[d.id] || []).length;
    });

    const isAiTab = savedCardsTab === "ai";
    if (tabCustomBtn) {
      tabCustomBtn.textContent = `Custom (${totalCustom})`;
      tabCustomBtn.classList.toggle("active", !isAiTab);
      tabCustomBtn.setAttribute("aria-selected", !isAiTab ? "true" : "false");
    }
    if (tabAiBtn) {
      tabAiBtn.textContent = `Gemini AI (${totalAi})`;
      tabAiBtn.classList.toggle("active", isAiTab);
      tabAiBtn.setAttribute("aria-selected", isAiTab ? "true" : "false");
    }

    const activeStore = isAiTab ? state.generatedCards : state.customCards;
    const activeTotal = isAiTab ? totalAi : totalCustom;

    if (filterSel) {
      const classicOpts = DECKS.filter(d => d.kind === "classic").map(d => {
        const cnt = (activeStore[d.id] || []).length;
        return `<option value="${d.id}">${esc(d.title)} (${cnt})</option>`;
      }).join("");
      const partyOpts = getOrderedPartyDecks().map(d => {
        const cnt = (activeStore[d.id] || []).length;
        return `<option value="${d.id}">${esc(d.title)} (${cnt})</option>`;
      }).join("");
      const editionOpts = getEditionDecks().map(d => {
        const cnt = (activeStore[d.id] || []).length;
        return `<option value="${d.id}">${esc(d.title)} (${cnt})</option>`;
      }).join("");
      const edGroup = editionOpts ? `<optgroup label="Editions">${editionOpts}</optgroup>` : "";
      filterSel.innerHTML = `<option value="all">All Decks (${activeTotal})</option><optgroup label="Classic">${classicOpts}</optgroup><optgroup label="Party Modes">${partyOpts}</optgroup>${edGroup}`;
      const validDeckIds = new Set(["all", ...DECKS.map(d => d.id)]);
      if (!validDeckIds.has(savedCardsDeckFilter)) savedCardsDeckFilter = "all";
      filterSel.value = savedCardsDeckFilter;
    }

    const bucketKey = isAiTab ? "ai" : "custom";
    const sourceLabel = isAiTab ? "GEMINI AI" : "CUSTOM";
    const labelColor = isAiTab ? "var(--ink-muted)" : "var(--accent)";
    const decksToShow = savedCardsDeckFilter === "all"
      ? DECKS
      : DECKS.filter(d => d.id === savedCardsDeckFilter);

    const rows = [];
    decksToShow.forEach(d => {
      (activeStore[d.id] || []).forEach((item, idx) => {
        const preview = d.id === "d08" && item && typeof item === "object"
          ? `Truth: ${item.truth} | Dare: ${item.dare}`
          : (item && typeof item === "object" ? item.text : String(item));
        const adultTag = (item && item.adult) ? " &bull; 18+" : "";
        rows.push(`<div class="saved-item-row"><div style="min-width:0;flex:1;"><div class="micro" style="color:${labelColor};">${esc(d.title)} &bull; ${sourceLabel}${adultTag}</div><div style="font-size:0.8rem;color:var(--ink-primary);margin-top:2px;line-height:1.35;">${esc(preview)}</div></div><button type="button" class="btn-inline-reset" data-del-saved="${bucketKey}:${d.id}:${idx}">Delete</button></div>`);
      });
    });

    if (rows.length > 0) {
      mount.innerHTML = rows.join("");
    } else {
      const emptyDeckName = savedCardsDeckFilter === "all" ? "" : ` in ${getDeck(savedCardsDeckFilter).title}`;
      const emptyType = isAiTab ? "Gemini AI" : "custom";
      mount.innerHTML = `<div style="font-size:0.78rem;color:var(--ink-muted);padding:4px 2px;">No ${emptyType} cards${esc(emptyDeckName)} saved yet.</div>`;
    }

    mount.querySelectorAll("[data-del-saved]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [bucket, did, idxStr] = btn.getAttribute("data-del-saved").split(":");
        const store = bucket === "ai" ? state.generatedCards : state.customCards;
        if (Array.isArray(store[did])) {
          store[did].splice(Number(idxStr), 1);
          saveState();
          renderCustomCardsList();
          renderHome();
          toast("Card deleted");
        }
      });
    });
  }

  function renderHostFocusPanel() {
    const sec = $("hostFocusSection");
    if (!hostUnlocked) { sec.classList.remove("visible"); sec.style.display = "none"; return; }
    sec.classList.add("visible");
    sec.style.display = "flex";
    pruneFocusPairsAndMemory();
    const mount = $("hostFocusBody");

    if (state.players.length < 3) {
      mount.innerHTML = `<div style="font-size:0.82rem;color:var(--ink-muted);font-weight:700;padding:4px 0;">Add at least 3 players in Friends at the Table to configure Focus Pairs.</div>`;
      return;
    }

    const opts = `<option value="">Select friend</option>` + state.players.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
    const pairsHtml = state.focusPairs.length === 0
      ? `<div style="font-size:0.78rem;color:var(--ink-muted);">No focus pairs configured.</div>`
      : state.focusPairs.map(([a, b], idx) => `<div class="pair-pill"><span>${esc(a)} &harr; ${esc(b)}</span><button type="button" data-del-pair="${idx}" style="color:var(--ink-muted);font-size:1.15rem;padding:0 4px;" aria-label="Remove pair">&times;</button></div>`).join("");

    mount.innerHTML = `
      <div class="pair-select-row"><select id="focusPairA" class="field-input">${opts}</select><span style="font-weight:900;color:var(--accent);">&harr;</span><select id="focusPairB" class="field-input">${opts}</select></div>
      <button id="addFocusPairBtn" type="button" class="btn-primary btn-full" style="padding:10px 14px;font-size:0.74rem;">+ Add Focus Pair</button>
      <div style="display:flex;flex-direction:column;gap:6px;">${pairsHtml}</div>
      <div>
        <div class="micro" style="color:var(--ink-muted);margin-bottom:6px;">BIAS STRENGTH &amp; SOFT RETURN</div>
        <div class="seg-row">
          <button type="button" class="seg-btn${state.focusBias === 0.3 ? " active" : ""}" data-focus-bias="0.3"><span>Subtle</span><small>30% / 55% ret</small></button>
          <button type="button" class="seg-btn${state.focusBias === 0.45 ? " active" : ""}" data-focus-bias="0.45"><span>Balanced</span><small>45% / 70% ret</small></button>
          <button type="button" class="seg-btn${state.focusBias === 0.6 ? " active" : ""}" data-focus-bias="0.6"><span>Strong</span><small>60% / 85% ret</small></button>
        </div>
      </div>
      <div style="font-size:0.74rem;color:var(--ink-muted);line-height:1.42;">Soft reciprocity pauses unreciprocated repeats, nudges the partner's return turn (+25%), and alternates [Friend A]/[Friend B] slots. Auto-hides when Settings closes.</div>
    `;

    if (state.players.length >= 2) { $("focusPairA").value = state.players[0]; $("focusPairB").value = state.players[1]; }

    on("addFocusPairBtn", "click", () => {
      const a = $("focusPairA").value;
      const b = $("focusPairB").value;
      if (!a || !b || a === b) { toast("Choose two different friends"); return; }
      const key = canonicalPairKey(a, b);
      if (state.focusPairs.some(([x, y]) => canonicalPairKey(x, y) === key)) { toast("That pair is already active"); return; }
      state.focusPairs.push([a, b]);
      saveState();
      renderHostFocusPanel();
      toast(`Focus pair added: ${a} \u2194 ${b}`);
    });

    mount.querySelectorAll("[data-del-pair]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.focusPairs.splice(Number(btn.getAttribute("data-del-pair")), 1);
        pruneFocusPairsAndMemory();
        saveState();
        renderHostFocusPanel();
      });
    });

    mount.querySelectorAll("[data-focus-bias]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.focusBias = Number(btn.getAttribute("data-focus-bias"));
        saveState();
        renderHostFocusPanel();
      });
    });
  }

  function openSettingsModal(focusGemini = false) {
    hideHostFocusNow();
    $("geminiKeyInput").type = "password";
    $("geminiShowHideBtn").textContent = "Show";
    renderGeminiKeyStatus();
    syncCustomCardFields();
    renderStarredList();
    renderCustomCardsList();
    openModal("settingsModal");

    if (focusGemini) {
      setTimeout(() => {
        const box = $("geminiSettingsBox");
        if (box && box.scrollIntoView) box.scrollIntoView({ behavior: "smooth", block: "start" });
        if ($("geminiKeyInput")) $("geminiKeyInput").focus();
      }, 80);
    }
  }

  // =====================================================================
  // 12. BACKUP / RESTORE (.JSON)
  // =====================================================================
  function exportBackupJson() {
    const blob = new Blob([JSON.stringify({ app: "Befriend", version: "2.5.3", exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `befriend-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Backup exported (.json)");
  }

  function importBackupJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const incoming = (parsed && parsed.state && typeof parsed.state === "object") ? parsed.state : parsed;
        if (!incoming || typeof incoming !== "object") throw new Error("Invalid backup");
        localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
        loadState();
        saveState();
        renderGeminiKeyStatus();
        renderStarredList();
        renderCustomCardsList();
        renderHome();
        toast("Backup restored!");
      } catch (_) {
        toast("Invalid backup JSON file");
      }
    };
    reader.readAsText(file);
  }

  // =====================================================================
  // 13. EVENT LISTENERS & STRICT SWIPE GUARD
  // =====================================================================
  function finishClassicArc() {
    state.guidedSession = null;
    saveState();
    toast("Classic Arc wrapped up — see you next round!");
    showView("home");
  }

  function bindEvents() {
    on("tabClassic", "click", () => { state.homeTab = "classic"; saveState(); renderHome(); });
    on("tabParty", "click", () => { state.homeTab = "party"; saveState(); renderHome(); });
    on("tabEditions", "click", () => { state.homeTab = "editions"; saveState(); renderHome(); });

    const applyArcSettingsChange = updaterFn => {
      const run = () => { updaterFn(); state.guidedSession = null; saveState(); renderHome(); };
      if (state.guidedSession && state.guidedSession.active) {
        openConfirm({
          title: "Reset current Classic Arc?",
          message: "Changing arc pace or rounds per level will reset your in-progress Classic Arc so rounds stay consistent.",
          cancelLabel: "Keep Current Arc",
          confirmLabel: "Reset & Apply",
          onConfirm: run
        });
        return;
      }
      run();
    };

    on("paceFullBtn", "click", () => { if (state.arcPace !== "full") applyArcSettingsChange(() => { state.arcPace = "full"; }); });
    on("paceQuickBtn", "click", () => { if (state.arcPace !== "quick") applyArcSettingsChange(() => { state.arcPace = "quick"; }); });
    on("roundsDecBtn", "click", () => { const cur = getEffectiveRoundsPerLevel(); if (cur > 1) applyArcSettingsChange(() => { state.customRoundsPerLevel = cur - 1; }); });
    on("roundsIncBtn", "click", () => { const cur = getEffectiveRoundsPerLevel(); if (cur < 6) applyArcSettingsChange(() => { state.customRoundsPerLevel = cur + 1; }); });
    on("roundsAutoBtn", "click", () => applyArcSettingsChange(() => { state.customRoundsPerLevel = null; }));

    on("mixWildcardsChk", "change", e => {
      const checked = !!e.target.checked;
      if (checked && (state.wildcardDecks.length === 0 || (getActivePlayers().length === 2 && getEffectiveWildcards().length === 0))) {
        state.wildcardDecks = ALL_WILDCARD_IDS.slice();
      }
      state.includeWildcards = checked;
      saveState();
      renderHome();
    });

    on("customizeWildcardsBtn", "click", () => {
      draftWildcards = state.wildcardDecks.slice();
      draftTodAdult = !!state.todAdultEnabled;
      draftDuoManualAllow = !!state.duoTableVoteManualAllow;
      draftCadence = state.wildcardCadence || "balanced";
      renderWildcardsModal();
      openModal("wildcardsModal");
    });
    on("wildcardsCloseBtn", "click", () => closeModal("wildcardsModal"));
    document.querySelectorAll("#wildcardsModal [data-cadence]").forEach(btn => {
      btn.addEventListener("click", () => { draftCadence = btn.getAttribute("data-cadence") || "balanced"; renderWildcardsModal(); });
    });
    on("presetAllBtn", "click", () => { draftWildcards = WILDCARD_PRESETS.all.slice(); if (getActivePlayers().length === 2) draftDuoManualAllow = true; renderWildcardsModal(); });
    on("presetChillBtn", "click", () => { draftWildcards = WILDCARD_PRESETS.chill.slice(); draftDuoManualAllow = false; renderWildcardsModal(); });
    on("presetFastBtn", "click", () => { draftWildcards = WILDCARD_PRESETS.fast.slice(); if (getActivePlayers().length === 2) draftDuoManualAllow = true; renderWildcardsModal(); });
    on("saveWildcardsBtn", "click", () => {
      state.wildcardDecks = draftWildcards.filter(id => ALL_WILDCARD_IDS.includes(id));
      state.todAdultEnabled = !!draftTodAdult;
      state.duoTableVoteManualAllow = !!draftDuoManualAllow;
      state.wildcardCadence = draftCadence;
      state.includeWildcards = !(state.wildcardDecks.length === 0 || getEffectiveWildcards().length === 0);
      saveState();
      renderHome();
      closeModal("wildcardsModal");
      const adultSuffix = (state.todAdultEnabled && getEffectiveWildcards().includes("d08")) ? " • 18+ on" : "";
      toast(state.includeWildcards ? `Wildcards: ${state.wildcardCadence} (${getEffectiveWildcards().length} decks${adultSuffix})` : "Wildcards turned off");
    });

    on("startArcBtn", "click", startOrResumeArc);
    on("restartArcBtn", "click", () => {
      openConfirm({
        title: "Reset current Classic Arc?",
        message: "This will clear your paused Classic Arc progress and start fresh from Level 1.",
        cancelLabel: "Cancel",
        confirmLabel: "Restart Arc",
        onConfirm: () => { state.guidedSession = null; saveState(); startOrResumeArc(); }
      });
    });

    on("homeBtn", "click", () => { syncGuidedSession(); showView("home"); });
    on("mindScorePill", "click", () => {
      $("standingsModalBody").innerHTML = renderMindStandingsHtml(true);
      openModal("standingsModal");
    });
    on("standingsCloseBtn", "click", () => closeModal("standingsModal"));
    on("standingsDoneBtn", "click", () => closeModal("standingsModal"));
    on("afterHoursSummaryBtn", "click", () => { pendingDealAnim = "next"; renderCompleteStage(); });
    on("plusFiveTopBtn", "click", generatePlusFiveCards);
    on("resetDeckTopBtn", "click", () => {
      if (!session || session.mode !== "standalone") return;
      if (session.levelId) {
        const lvl = session.levelId;
        const lvlName = LEVEL_INFO[lvl].name;
        openConfirm({
          title: `Reset Level ${lvl}: ${lvlName}?`,
          message: `Clear seen history across ${lvlName} and deal a fresh mixed deck?`,
          confirmLabel: "Reset & Deal",
          onConfirm: () => { resetLevelSeen(lvl); startStandaloneLevel(lvl); toast(`${lvlName} reshuffled`); }
        });
        return;
      }
      const deck = getDeck(session.deckId);
      openConfirm({
        title: `Reset ${deck.title}?`,
        message: `Clear seen history for ${deck.title} and deal a fresh shuffled deck?`,
        confirmLabel: "Reset & Deal",
        onConfirm: () => { resetSingleDeckSeen(deck.id); startStandaloneDeck(deck.id); toast(`${deck.title} reshuffled`); }
      });
    });

    on("msFootRight", "click", () => {
      if (stageMode === "milestone" && $("nextBtn") && !$("nextBtn").disabled) {
        $("nextBtn").click();
      }
    });

    on("gateAddRoundBtn", "click", () => {
      const item = getCurrentQueueItem();
      if (item && item.kind === "gate") {
        pendingDealAnim = "next";
        appendOneMoreRoundToLevel(item.level || 1);
      }
    });
    on("gateAdvanceBtn", "click", () => {
      if (!session || session.cursor >= session.queue.length - 1) return;
      pendingDealAnim = "next";
      session.cursor++;
      syncGuidedSession();
      activateCurrentQueueItem();
    });

    on("todTruthBtn", "click", () => {
      const item = getCurrentQueueItem();
      if (!item || item.todChoice) return;
      item.todChoice = "truth";
      pendingDealAnim = "next";
      syncGuidedSession();
      renderCardStage(item);
    });
    on("todDareBtn", "click", () => {
      const item = getCurrentQueueItem();
      if (!item || item.todChoice) return;
      item.todChoice = "dare";
      pendingDealAnim = "next";
      syncGuidedSession();
      renderCardStage(item);
    });

    on("cardStarBtn", "click", () => {
      const item = getCurrentQueueItem();
      if (!item || item.kind !== "card") return;
      if (state.starredIds.includes(item.cardId)) {
        state.starredIds = state.starredIds.filter(id => id !== item.cardId);
        toast("Unstarred card");
      } else {
        state.starredIds.push(item.cardId);
        toast("Starred! 2.5x boost on deck wraparound");
      }
      saveState();
      renderCardStage(item, { preserveTimer: true });
    });

    on("digBtn", "click", triggerDigDeeper);
    on("finalAnotherBtn", "click", () => {
      const item = getCurrentQueueItem();
      if (item && item.kind === "final") {
        pendingDealAnim = "next";
        renderFinalStage(item, true);
      }
    });
    on("finalCompleteArcBtn", "click", () => {
      pendingDealAnim = "next";
      renderCompleteStage();
    });

    on("backBtn", "click", () => {
      if (!session) return;
      if (stageMode === "complete") {
        if (session.queue.length > 0) {
          pendingDealAnim = "back";
          session.cursor = Math.max(0, Math.min(session.cursor, session.queue.length - 1));
          syncGuidedSession();
          activateCurrentQueueItem();
        }
        return;
      }
      if (session.cursor > 0) {
        pendingDealAnim = "back";
        session.cursor--;
        syncGuidedSession();
        activateCurrentQueueItem();
      } else {
        toast("At the first card");
      }
    });

    on("nextBtn", "click", () => {
      if (!session || stageMode === "tod") return;
      if (stageMode === "final") { pendingDealAnim = "next"; renderCompleteStage(); return; }
      if (stageMode === "complete") { if (session.mode === "arc") finishClassicArc(); else showView("home"); return; }
      if (session.cursor < session.queue.length - 1) {
        pendingDealAnim = "next";
        session.cursor++;
        syncGuidedSession();
        activateCurrentQueueItem();
      } else if (session.mode === "arc" && state.guidedSession && state.guidedSession.afterHours) {
        pendingDealAnim = "next";
        appendAfterHoursChunk(4);
      } else if (session.mode === "standalone") {
        pendingDealAnim = "next";
        session.cursor = session.queue.length;
        renderCompleteStage();
      }
    });

    const openPlayers = () => { renderPlayersModal(); openModal("playersModal"); };
    on("playersBtn", "click", openPlayers);
    on("homeRosterBar", "click", openPlayers);
    on("playersCloseBtn", "click", () => closeModal("playersModal"));
    on("playersDoneBtn", "click", () => closeModal("playersModal"));
    on("addPlayerForm", "submit", e => {
      e.preventDefault();
      const name = ($("playerInput").value || "").trim();
      if (!name) return;
      if (state.players.some(p => p.toLowerCase() === name.toLowerCase())) { toast("That friend is already at the table"); return; }
      state.players.push(name);
      if (getActivePlayers().length !== 2) state.duoTableVoteManualAllow = false;
      saveState();
      renderPlayersModal();
      renderHome();
      if (session) {
        renderPlayChrome();
        const cur = getCurrentQueueItem();
        if (stageMode === "card" && cur && cur.deckId === "d11") renderCardWidget(cur);
      }
      $("playerInput").value = "";
      $("playerInput").focus();
    });
    on("clearPlayersBtn", "click", () => {
      state.players = [];
      state.sittingOut = [];
      if (session) session.turnCursor = 0;
      if (state.guidedSession) state.guidedSession.turnCursor = 0;
      pruneFocusPairsAndMemory();
      state.duoTableVoteManualAllow = false;
      saveState();
      renderPlayersModal();
      renderHome();
      if (session) renderPlayChrome();
    });

    on("settingsBtn", "click", () => openSettingsModal(false));
    on("settingsCloseBtn", "click", () => closeModal("settingsModal"));
    on("settingsDoneBtn", "click", () => closeModal("settingsModal"));

    on("geminiShowHideBtn", "click", () => {
      const inp = $("geminiKeyInput");
      const isPw = inp.type === "password";
      inp.type = isPw ? "text" : "password";
      $("geminiShowHideBtn").textContent = isPw ? "Hide" : "Show";
    });
    on("saveGeminiKeyBtn", "click", () => {
      const val = ($("geminiKeyInput").value || "").trim();
      state.geminiApiKey = val;
      cachedDiscoveredModel = "";
      saveState();
      renderGeminiKeyStatus();
      if (session) renderPlayChrome();
      toast(val ? "Gemini API key saved" : "Gemini API key cleared");
    });
    on("clearGeminiKeyBtn", "click", () => {
      state.geminiApiKey = "";
      $("geminiKeyInput").value = "";
      cachedDiscoveredModel = "";
      saveState();
      renderGeminiKeyStatus();
      if (session) renderPlayChrome();
      toast("Gemini API key cleared");
    });

    on("toggleStarredViewerBtn", "click", () => { starredExpanded = !starredExpanded; renderStarredList(); });
    on("customDeckSelect", "change", syncCustomCardFields);
    on("saveCustomCardBtn", "click", () => {
      const deckId = $("customDeckSelect").value;
      if (!Array.isArray(state.customCards[deckId])) state.customCards[deckId] = [];
      let savedAdultHidden = false;
      if (deckId === "d08") {
        const truth = ($("customTruthInput").value || "").trim();
        const dare = ($("customDareInput").value || "").trim();
        if (!truth || !dare) { toast("Enter both a Truth and a Dare prompt"); return; }
        const isAdult = !!($("customTodAdultChk") && $("customTodAdultChk").checked);
        const obj = { id: `${deckId}_cust_${Date.now()}`, truth, dare };
        if (isAdult) obj.adult = true;
        state.customCards[deckId].push(obj);
        $("customTruthInput").value = "";
        $("customDareInput").value = "";
        if ($("customTodAdultChk")) $("customTodAdultChk").checked = false;
        savedAdultHidden = isAdult && !state.todAdultEnabled;
      } else {
        const text = ($("customPromptInput").value || "").trim();
        if (!text) { toast("Write a prompt first"); return; }
        state.customCards[deckId].push({ id: `${deckId}_cust_${Date.now()}`, text });
        $("customPromptInput").value = "";
      }
      saveState();
      savedCardsTab = "custom";
      if (savedCardsDeckFilter !== "all" && savedCardsDeckFilter !== deckId) {
        savedCardsDeckFilter = deckId;
      }
      renderCustomCardsList();
      renderHome();
      toast(savedAdultHidden ? "Saved 18+ card (enable After Dark to play)" : `Saved to ${getDeck(deckId).title}`);
    });

    on("savedTabCustomBtn", "click", () => { savedCardsTab = "custom"; renderCustomCardsList(); });
    on("savedTabAiBtn", "click", () => { savedCardsTab = "ai"; renderCustomCardsList(); });
    on("savedDeckFilter", "change", () => {
      savedCardsDeckFilter = $("savedDeckFilter").value || "all";
      renderCustomCardsList();
    });

    on("exportBackupBtn", "click", exportBackupJson);
    on("importBackupBtn", "click", () => $("importBackupFile").click());
    on("importBackupFile", "change", e => { const file = e.target.files && e.target.files[0]; if (file) importBackupJsonFile(file); e.target.value = ""; });

    on("resetSeenBtn", "click", () => {
      openConfirm({
        title: "Reset All Seen History?",
        message: `Clears seen progress across all ${DECKS.length} decks, clears any paused Classic Arc, and resets Focus Pair reciprocity memory. Your players, Gemini key, starred cards, and custom cards stay safe.`,
        confirmLabel: "Reset All History",
        onConfirm: () => { state.seen = {}; state.guidedSession = null; state.focusPairMemory = {}; saveState(); renderHome(); toast("All seen history reset"); }
      });
    });

    on("hideHostFocusBtn", "click", () => { hideHostFocusNow(); toast("Host Focus Pairs hidden"); });

    const handleHostTripleTap = () => {
      const now = Date.now();
      hostTapTimes = hostTapTimes.filter(t => now - t <= 1500);
      hostTapTimes.push(now);
      if (hostTapTimes.length >= 3) {
        hostTapTimes = [];
        hostUnlocked = !hostUnlocked;
        renderHostFocusPanel();
        if (hostUnlocked) {
          const sec = $("hostFocusSection");
          if (sec && typeof sec.scrollIntoView === "function") sec.scrollIntoView({ behavior: "smooth", block: "nearest" });
          toast("Host Focus Pairs unlocked");
        } else {
          toast("Host Focus Pairs hidden");
        }
      }
    };
    on("settingsTitle", "click", handleHostTripleTap);
    on("settingsVersionFooter", "click", handleHostTripleTap);

    const cancelConfirm = () => { confirmAction = null; closeModal("confirmModal"); };
    on("confirmCloseBtn", "click", cancelConfirm);
    on("confirmCancelBtn", "click", cancelConfirm);
    on("confirmOkBtn", "click", () => { const fn = confirmAction; confirmAction = null; closeModal("confirmModal"); if (fn) fn(); });

    ["playersModal", "wildcardsModal", "settingsModal", "confirmModal", "standingsModal"].forEach(id => {
      on(id, "click", e => { if (e.target === $(id)) closeModal(id); });
    });

    document.addEventListener("visibilitychange", () => {
      const playEl = $("playView");
      if (document.visibilityState === "visible" && playEl && !playEl.hidden && !playEl.classList.contains("hidden")) {
        requestWakeLock();
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        ["confirmModal", "standingsModal", "settingsModal", "wildcardsModal", "playersModal"].forEach(id => {
          const el = $(id);
          if (el && !el.hidden && !el.classList.contains("hidden")) closeModal(id);
        });
        return;
      }

      const playEl = $("playView");
      const inPlay = playEl && !playEl.hidden && !playEl.classList.contains("hidden");
      const activeTag = document.activeElement && document.activeElement.tagName;
      if (!inPlay || isAnyModalOpen() || stageMode === "tod" || stageMode === "gate" || activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (!$("nextBtn").disabled) $("nextBtn").click();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!$("backBtn").disabled) $("backBtn").click();
      }
    });

    // Strict Swipe Guard on Physical Deck
    let touchX = 0;
    let touchY = 0;
    let swipeBlocked = false;
    const deckEl = $("physicalDeck");

    on(deckEl, "touchstart", e => {
      swipeBlocked = false;
      const activeTag = document.activeElement && document.activeElement.tagName;
      if (isAnyModalOpen() || stageMode === "tod" || stageMode === "gate" || activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        swipeBlocked = true;
        return;
      }
      if (e.target && e.target.closest("input, textarea, select, button, label, .interactive-zone, .tod-tile-grid")) {
        swipeBlocked = true;
        return;
      }
      if (e.touches && e.touches.length === 1) {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
      }
    }, { passive: true });

    on(deckEl, "touchend", e => {
      if (swipeBlocked || !e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) $("nextBtn").click();
        else $("backBtn").click();
      }
    }, { passive: true });
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadState();
    populateCustomDeckSelect();
    bindEvents();
    renderHome();
  });
})();
