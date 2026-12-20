(function () {
  "use strict";

  // =====================================================================
  // 1. CONSTANTS & DECK REFERENCES (DATA LOADED FROM decks.js)
  // =====================================================================
  const APP_VERSION = "2.6.19";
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

  const SWAP_TOLLS = [
    {
      id: "bonus_followup",
      title: "Bonus Follow-Up",
      text: "Anyone at the table gets to ask you one extra question after you answer."
    },
    {
      id: "quick_gamble",
      title: "Quick Gamble",
      text: "Let the table invent a quick 15-second dare on the spot."
    },
    {
      id: "real_receipt",
      title: "Real Receipt",
      text: "No vague answers on this card — give a specific story, name, or example."
    },
    {
      id: "honest_score",
      title: "Honest Score",
      text: "After you answer, the table rates it out of 10 — under 7 means one follow-up question."
    }
  ];

  function defaultState() {
    return {
      homeTab: "classic",
      theme: "auto",
      arcPace: "full",
      customRoundsPerLevel: null,
      swapsPerLevel: 1,
      includeWildcards: true,
      wildcardCadence: "balanced",
      wildcardDecks: ALL_WILDCARD_IDS.slice(),
      todAdultEnabled: false,
      duoTableVoteManualAllow: false,
      players: [],
      sittingOut: [],
      focusPairs: [],
      focusBias: 0.45,
      focusPairBiases: {},
      focusPairMemory: {},
      focusPairStats: {},
      riggedCards: [],
      rigSpacing: 2,
      starredIds: [],
      seen: {},
      cardSpeakers: {},
      skippedCards: {},
      lastSwapTollId: null,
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
      if (!state.focusPairBiases || typeof state.focusPairBiases !== "object" || Array.isArray(state.focusPairBiases)) {
        state.focusPairBiases = {};
      } else {
        Object.keys(state.focusPairBiases).forEach(k => {
          const v = Number(state.focusPairBiases[k]);
          if (![0.3, 0.45, 0.6].includes(v)) state.focusPairBiases[k] = state.focusBias;
          else state.focusPairBiases[k] = v;
        });
      }
      if (!state.focusPairMemory || typeof state.focusPairMemory !== "object" || Array.isArray(state.focusPairMemory)) {
        state.focusPairMemory = {};
      }
      if (!state.focusPairStats || typeof state.focusPairStats !== "object" || Array.isArray(state.focusPairStats)) {
        state.focusPairStats = {};
      } else {
        Object.keys(state.focusPairStats).forEach(k => {
          const st = state.focusPairStats[k];
          if (!st || typeof st !== "object") {
            delete state.focusPairStats[k];
          } else {
            state.focusPairStats[k] = {
              boosts: Math.max(0, Number(st.boosts) || 0),
              matches: Math.max(0, Number(st.matches) || 0)
            };
          }
        });
      }
      if (!Array.isArray(state.riggedCards)) state.riggedCards = [];
      if (![1, 2, 3].includes(Number(state.rigSpacing))) state.rigSpacing = 2;
      else state.rigSpacing = Number(state.rigSpacing);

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
      if (!state.cardSpeakers || typeof state.cardSpeakers !== "object" || Array.isArray(state.cardSpeakers)) {
        state.cardSpeakers = {};
      } else {
        Object.keys(state.cardSpeakers).forEach(cid => {
          const arr = state.cardSpeakers[cid];
          if (!Array.isArray(arr)) {
            delete state.cardSpeakers[cid];
          } else {
            state.cardSpeakers[cid] = Array.from(new Set(arr.map(n => String(n || "").trim().toLowerCase()).filter(Boolean)));
          }
        });
      }
      if (!state.skippedCards || typeof state.skippedCards !== "object" || Array.isArray(state.skippedCards)) {
        state.skippedCards = {};
      } else {
        Object.keys(state.skippedCards).forEach(cid => {
          const arr = state.skippedCards[cid];
          if (!Array.isArray(arr)) {
            delete state.skippedCards[cid];
          } else {
            state.skippedCards[cid] = Array.from(new Set(arr.map(n => String(n || "").trim().toLowerCase()).filter(Boolean)));
          }
        });
      }
      if (typeof state.lastSwapTollId !== "string" || !SWAP_TOLLS.some(t => t.id === state.lastSwapTollId)) {
        state.lastSwapTollId = null;
      }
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
      // Migrate legacy bundled d08 seen & starred IDs (e.g. d08_1 -> d08_1_t, d08_1_d)
      const allD08Ids = new Set(getDeckCards("d08", true).map(c => c.id));
      if (Array.isArray(state.seen.d08) && state.seen.d08.length > 0) {
        const migratedSeen = [];
        state.seen.d08.forEach(cid => {
          if (allD08Ids.has(cid)) {
            if (!migratedSeen.includes(cid)) migratedSeen.push(cid);
          } else {
            if (allD08Ids.has(`${cid}_t`) && !migratedSeen.includes(`${cid}_t`)) migratedSeen.push(`${cid}_t`);
            if (allD08Ids.has(`${cid}_d`) && !migratedSeen.includes(`${cid}_d`)) migratedSeen.push(`${cid}_d`);
          }
        });
        state.seen.d08 = migratedSeen;
      }
      if (state.starredIds.length > 0) {
        const migratedStars = [];
        state.starredIds.forEach(cid => {
          if (!String(cid).startsWith("d08_") || allD08Ids.has(cid)) {
            if (!migratedStars.includes(cid)) migratedStars.push(cid);
          } else {
            if (allD08Ids.has(`${cid}_t`) && !migratedStars.includes(`${cid}_t`)) migratedStars.push(`${cid}_t`);
            if (allD08Ids.has(`${cid}_d`) && !migratedStars.includes(`${cid}_d`)) migratedStars.push(`${cid}_d`);
          }
        });
        state.starredIds = migratedStars;
      }
      pruneFocusPairsAndMemory();

      if (!Array.isArray(state.usedDigIds)) state.usedDigIds = [];
      if (state.homeTab !== "classic" && state.homeTab !== "party" && state.homeTab !== "editions") state.homeTab = "classic";
      if (state.theme !== "auto" && state.theme !== "light" && state.theme !== "dark") state.theme = "auto";
      if (state.arcPace !== "full" && state.arcPace !== "quick") state.arcPace = "full";
      const parsedSwapLimit = Number(state.swapsPerLevel);
      state.swapsPerLevel = [0, 1, 2, 3, 5].includes(parsedSwapLimit) ? parsedSwapLimit : 1;
      state.duoTableVoteManualAllow = !!state.duoTableVoteManualAllow;

      if (state.guidedSession) {
        const gs = state.guidedSession;
        if (!gs.active || !Array.isArray(gs.queue) || gs.queue.length === 0 || typeof gs.cursor !== "number") {
          state.guidedSession = null;
        } else {
          if (typeof gs.turnCursor !== "number" || gs.turnCursor < 0) {
            gs.turnCursor = 0;
          }
          if (!Array.isArray(gs.rigDealtIds)) gs.rigDealtIds = [];
          if (typeof gs.lastRigCardTurn !== "number") gs.lastRigCardTurn = -999;
          if (typeof gs.dealtCardCount !== "number") {
            gs.dealtCardCount = gs.queue.filter(q => q && q.kind === "card" && q.dealt).length;
          }
          if (typeof gs.rigJitter !== "number") gs.rigJitter = 0;
          if (typeof gs.maxCursor !== "number" || gs.maxCursor < 0) {
            gs.maxCursor = Math.max(0, gs.cursor);
          }
          if (!gs.swapUsage || typeof gs.swapUsage !== "object" || Array.isArray(gs.swapUsage)) {
            gs.swapUsage = {};
          }
          gs.queue.forEach(q => {
            if (!q || typeof q !== "object") return;
            if (typeof q.digPrompt === "string" && q.digPrompt) q.digPrompt = decodeHtmlEntities(q.digPrompt);
            if (typeof q.resolvedPlain === "string" && q.resolvedPlain) q.resolvedPlain = decodeHtmlEntities(q.resolvedPlain);
          });
          ensurePreFinalGate(gs);
        }
      }
      // Clean stray markdown/entities from previously saved Gemini AI cards
      Object.keys(state.generatedCards || {}).forEach(did => {
        if (!Array.isArray(state.generatedCards[did])) return;
        state.generatedCards[did].forEach(c => {
          if (!c || typeof c !== "object") return;
          if (typeof c.text === "string") c.text = cleanAiCardText(c.text);
          if (typeof c.truth === "string") c.truth = cleanAiCardText(c.truth);
          if (typeof c.dare === "string") c.dare = cleanAiCardText(c.dare);
        });
      });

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
  let hostRigDeckId = "d08";
  let hostRigPairKey = "";
  let hostRigTodFilter = "all";
  let hostRigSearch = "";
  let hostRigRecipient = "either";
  let hostRigCardId = "";
  let hostTapTimes = [];
  let starredExpanded = false;
  let savedCardsTab = "custom";
  let savedCardsDeckFilter = "all";
  let plusFiveLoading = false;
  let editingPlayerIdx = null;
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

  function decodeHtmlEntities(str) {
    let out = String(str ?? "");
    for (let pass = 0; pass < 2; pass++) {
      const next = out
        .replace(/&#(\d+);/g, (m, n) => {
          const code = parseInt(n, 10);
          return (code >= 32 && code <= 1114111) ? String.fromCodePoint(code) : m;
        })
        .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => {
          const code = parseInt(h, 16);
          return (code >= 32 && code <= 1114111) ? String.fromCodePoint(code) : m;
        })
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&");
      if (next === out) break;
      out = next;
    }
    return out;
  }

  function cleanAiCardText(str) {
    let out = decodeHtmlEntities(String(str ?? "")).trim();
    out = out.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, "").trim();
    if (out.length >= 2 && ((out.startsWith('"') && out.endsWith('"')) || (out.startsWith("“") && out.endsWith("”")))) {
      const inner = out.slice(1, -1).trim();
      if (inner && !inner.includes('"')) out = inner;
    }
    out = out
      .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
      .replace(/(^|[^_])__([^_\n]+?)__(?=[^_]|$)/g, "$1$2")
      .replace(/(^|[^*])\*([^*\n]+?)\*(?=[^*]|$)/g, "$1$2")
      .replace(/\s{2,}/g, " ")
      .trim();
    return out;
  }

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

  function isSystemDarkPreferred() {
    return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  function applyTheme() {
    const mode = (state && (state.theme === "light" || state.theme === "dark" || state.theme === "auto")) ? state.theme : "auto";
    const resolvedDark = mode === "dark" || (mode === "auto" && isSystemDarkPreferred());
    const resolved = resolvedDark ? "dark" : "light";
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    const meta = $("themeColorMeta");
    if (meta) meta.setAttribute("content", resolvedDark ? "#19070b" : "#5c1118");
    renderThemeControls(mode, resolved);
  }

  function renderThemeControls(mode = state.theme || "auto", resolved = document.documentElement.dataset.theme || "light") {
    document.querySelectorAll("[data-theme-choice]").forEach(btn => {
      const choice = btn.getAttribute("data-theme-choice");
      btn.classList.toggle("active", choice === mode);
      btn.setAttribute("aria-pressed", choice === mode ? "true" : "false");
    });
    const badge = $("themeModeBadge");
    if (badge) {
      badge.textContent = mode === "auto" ? `Auto (${resolved === "dark" ? "Dark" : "Light"})` : (mode === "dark" ? "Dark" : "Light");
      badge.className = "key-badge " + (resolved === "dark" ? "saved" : "unset");
    }
  }

  function renderSwapLimitControls() {
    const lim = [0, 1, 2, 3, 5].includes(Number(state.swapsPerLevel)) ? Number(state.swapsPerLevel) : 1;
    document.querySelectorAll("[data-swap-limit]").forEach(btn => {
      const val = Number(btn.getAttribute("data-swap-limit"));
      const active = val === lim;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const badge = $("swapLimitBadge");
    if (badge) {
      badge.textContent = lim === 0 ? "Unlimited" : `${lim} / Level`;
      badge.className = "key-badge " + (lim === 0 ? "unset" : "saved");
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
    if (id === "playersModal") editingPlayerIdx = null;
  }

  function isAnyModalOpen() {
    return ["playersModal", "wildcardsModal", "settingsModal", "newNightModal", "confirmModal", "standingsModal"].some(id => {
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

  function normalizeDeckCards(deckId, raw, fallbackId, source) {
    if (deckId === "d08") {
      if (raw && typeof raw === "object") {
        if ((raw.todType === "truth" || raw.todType === "dare") && typeof raw.text === "string") {
          const cid = raw.id || fallbackId;
          return [{
            id: cid, deckId, todType: raw.todType, text: raw.text,
            adult: !!raw.adult, source, digKey: raw.digKey || cid
          }];
        }
        const baseId = raw.id || fallbackId;
        const out = [];
        const truthTxt = String(raw.truth || "").trim();
        const dareTxt = String(raw.dare || "").trim();
        if (truthTxt) {
          out.push({ id: `${baseId}_t`, deckId, todType: "truth", text: truthTxt, adult: !!raw.adult, source, digKey: baseId });
        }
        if (dareTxt) {
          out.push({ id: `${baseId}_d`, deckId, todType: "dare", text: dareTxt, adult: !!raw.adult, source, digKey: baseId });
        }
        return out;
      }
      const txt = String(raw || "").trim();
      return txt ? [{ id: `${fallbackId}_t`, deckId, todType: "truth", text: txt, adult: false, source, digKey: fallbackId }] : [];
    }
    if (raw && typeof raw === "object" && typeof raw.text === "string") {
      return [{ id: raw.id || fallbackId, deckId, text: raw.text, source }];
    }
    return [{ id: fallbackId, deckId, text: String(raw || ""), source }];
  }

  function getDeckCards(deckId, includeFiltered = false) {
    const deck = getDeck(deckId);
    const all = [];
    deck.cards.forEach((raw, i) => {
      all.push(...normalizeDeckCards(deckId, raw, (raw && raw.id) || `${deckId}_base_${i}`, "BASE"));
    });
    (state.customCards[deckId] || []).forEach((raw, i) => {
      all.push(...normalizeDeckCards(deckId, raw, (raw && raw.id) || `${deckId}_cust_${i}`, "CUSTOM"));
    });
    (state.generatedCards[deckId] || []).forEach((raw, i) => {
      all.push(...normalizeDeckCards(deckId, raw, (raw && raw.id) || `${deckId}_ai_${i}`, "GEMINI AI"));
    });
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

  function clearSkippedForDeckIds(deckIds) {
    if (!state.skippedCards || typeof state.skippedCards !== "object") return;
    const cardIdSet = new Set();
    deckIds.forEach(did => {
      getDeckCards(did, true).forEach(c => { if (c && c.id) cardIdSet.add(c.id); });
    });
    Object.keys(state.skippedCards).forEach(cid => {
      if (cardIdSet.has(cid)) delete state.skippedCards[cid];
    });
  }

  function resetSingleDeckSeen(deckId) {
    state.seen[deckId] = [];
    clearSkippedForDeckIds([deckId]);
    saveState();
  }

  function resetLevelSeen(level) {
    const ids = getLevelDecks(level).map(d => d.id);
    ids.forEach(did => { state.seen[did] = []; });
    clearSkippedForDeckIds(ids);
    saveState();
  }

  function normalizeSpeakerKey(name) {
    return String(name || "").trim().toLowerCase();
  }

  function hasSpeakerAnsweredCard(cardId, speaker) {
    if (!cardId || !speaker || !state.cardSpeakers) return false;
    const key = normalizeSpeakerKey(speaker);
    if (!key) return false;
    const arr = state.cardSpeakers[cardId];
    return Array.isArray(arr) && arr.includes(key);
  }

  function recordCardSpeaker(cardId, speaker) {
    if (!cardId || !speaker) return;
    const key = normalizeSpeakerKey(speaker);
    if (!key) return;
    if (!state.cardSpeakers || typeof state.cardSpeakers !== "object") state.cardSpeakers = {};
    if (!Array.isArray(state.cardSpeakers[cardId])) state.cardSpeakers[cardId] = [];
    if (!state.cardSpeakers[cardId].includes(key)) {
      state.cardSpeakers[cardId].push(key);
    }
    // Once every currently active player has answered this card, trim active players
    // down to just the most recent speaker (preserving any other groups' names) so
    // future replays can cycle cleanly without giving the same person back-to-back repeats.
    const activeKeys = getActivePlayers().map(normalizeSpeakerKey).filter(Boolean);
    if (activeKeys.length >= 2 && activeKeys.every(ak => state.cardSpeakers[cardId].includes(ak))) {
      const activeSet = new Set(activeKeys);
      state.cardSpeakers[cardId] = state.cardSpeakers[cardId].filter(k => !activeSet.has(k) || k === key);
    }
  }

  function hasSpeakerSkippedCard(cardId, speaker) {
    if (!cardId || !speaker || !state.skippedCards) return false;
    const key = normalizeSpeakerKey(speaker);
    if (!key) return false;
    const arr = state.skippedCards[cardId];
    return Array.isArray(arr) && arr.includes(key);
  }

  function recordCardSkipped(cardId, speaker) {
    if (!cardId || !speaker) return;
    const key = normalizeSpeakerKey(speaker);
    if (!key) return;
    if (!state.skippedCards || typeof state.skippedCards !== "object") state.skippedCards = {};
    if (!Array.isArray(state.skippedCards[cardId])) state.skippedCards[cardId] = [];
    if (!state.skippedCards[cardId].includes(key)) {
      state.skippedCards[cardId].push(key);
    }
  }

  function releaseCardSpeakerAndSeen(deckId, cardId, speaker) {
    if (!cardId || !speaker) return;
    const key = normalizeSpeakerKey(speaker);
    if (!key || !state.cardSpeakers || !Array.isArray(state.cardSpeakers[cardId])) return;
    const hadSpeaker = state.cardSpeakers[cardId].includes(key);
    if (!hadSpeaker) return;
    state.cardSpeakers[cardId] = state.cardSpeakers[cardId].filter(k => k !== key);
    if (state.cardSpeakers[cardId].length === 0) {
      delete state.cardSpeakers[cardId];
      if (deckId && Array.isArray(state.seen[deckId])) {
        state.seen[deckId] = state.seen[deckId].filter(id => id !== cardId);
      }
    }
  }

  function swapForFreshSpeakerCardIfNeeded(entry) {
    if (!session || !Array.isArray(session.queue) || !entry || !entry.cardId || !entry.speaker || entry.deckId === "d08") {
      return;
    }
    if (!hasSpeakerAnsweredCard(entry.cardId, entry.speaker) && !hasSpeakerSkippedCard(entry.cardId, entry.speaker)) return;

    const reservedRigs = getReservedRigCardIds(session);
    for (let i = session.cursor + 1; i < session.queue.length; i++) {
      const q = session.queue[i];
      if (!q || q.kind !== "card" || q.dealt || !q.cardId || q.deckId === "d08") continue;
      if (reservedRigs.has(q.cardId)) continue;
      if (session.mode === "arc") {
        if (!!q.isWildcard !== !!entry.isWildcard) continue;
        if (!entry.isWildcard && q.level !== entry.level) continue;
      }
      if (hasSpeakerAnsweredCard(q.cardId, entry.speaker) || hasSpeakerSkippedCard(q.cardId, entry.speaker)) continue;

      // Swap card payloads so current speaker gets a fresh-to-them card
      // and the original card stays queued for the next player.
      const tmp = {
        cardId: entry.cardId,
        deckId: entry.deckId,
        source: entry.source,
        digKey: entry.digKey,
        isAdult: entry.isAdult
      };
      entry.cardId = q.cardId;
      entry.deckId = q.deckId;
      entry.source = q.source;
      entry.digKey = q.digKey;
      entry.isAdult = q.isAdult;

      q.cardId = tmp.cardId;
      q.deckId = tmp.deckId;
      q.source = tmp.source;
      q.digKey = tmp.digKey;
      q.isAdult = tmp.isAdult;
      return;
    }
  }

  function getTotalSeenCardCount() {
    let total = 0;
    DECKS.forEach(d => {
      const seenSet = getSeenSet(d.id);
      const validIds = new Set(getDeckCards(d.id, true).map(c => c.id));
      seenSet.forEach(cid => { if (validIds.has(cid)) total++; });
    });
    return total;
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

  function stepClockwiseFromSpeaker(lastSpeaker, fallbackCursor = null) {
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
    } else if (typeof fallbackCursor === "number" && N > 0) {
      const start = ((fallbackCursor % N) + N) % N;
      for (let step = 0; step < N; step++) {
        const idx = (start + step) % N;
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

    // 1. Wildcard turns (excluding 1-round Party Encore laps): fair shuffle-bag rotation
    // Everyone gets an equal share before repeats, and the same player never gets two wildcards in a row.
    if (entry.isWildcard && !entry.isEncoreRound) {
      const counts = {};
      active.forEach(p => { counts[p] = 0; });
      let lastWildcardSpeaker = null;
      for (let i = 0; i < session.cursor; i++) {
        const q = session.queue[i];
        if (!q || q.kind !== "card" || !q.dealt || !q.speaker) continue;
        if (q.isWildcard && !q.isEncoreRound) {
          if (Object.prototype.hasOwnProperty.call(counts, q.speaker)) {
            counts[q.speaker]++;
          }
          lastWildcardSpeaker = q.speaker;
        }
      }
      const minCount = Math.min(...active.map(p => counts[p]));
      let pool = active.filter(p => counts[p] === minCount);
      if (lastWildcardSpeaker && pool.length > 1) {
        pool = pool.filter(p => p !== lastWildcardSpeaker);
      }
      return pool[Math.floor(Math.random() * pool.length)];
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

    return stepClockwiseFromSpeaker(prevRegular.speaker, session.turnCursor);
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
    if (!state.focusPairBiases || typeof state.focusPairBiases !== "object") state.focusPairBiases = {};
    if (!state.focusPairStats || typeof state.focusPairStats !== "object") state.focusPairStats = {};
    activeKeys.forEach(k => {
      const b = Number(state.focusPairBiases[k]);
      if (![0.3, 0.45, 0.6].includes(b)) state.focusPairBiases[k] = state.focusBias || 0.45;
    });
    Object.keys(state.focusPairBiases).forEach(k => {
      if (!activeKeys.has(k)) delete state.focusPairBiases[k];
    });
    Object.keys(state.focusPairMemory || {}).forEach(k => {
      if (!activeKeys.has(k)) delete state.focusPairMemory[k];
    });
    Object.keys(state.focusPairStats).forEach(k => {
      if (!activeKeys.has(k)) delete state.focusPairStats[k];
    });
    if (!Array.isArray(state.riggedCards)) state.riggedCards = [];
    state.riggedCards = state.riggedCards.filter(rig => {
      if (!rig || !rig.cardId || !Array.isArray(rig.pair) || rig.pair.length !== 2) return false;
      const pk = canonicalPairKey(rig.pair[0], rig.pair[1]);
      if (!activeKeys.has(pk)) return false;
      const found = findCardById(rig.cardId);
      if (!found) return false;
      rig.pairKey = pk;
      rig.deckId = found.deck.id;
      rig.todType = found.card.todType || null;
      if (rig.recipient !== "either" && rig.recipient !== "pair_both" && !rig.pair.includes(rig.recipient)) {
        rig.recipient = "either";
      }
      return true;
    });
  }

  function ensureSessionRigState(targetSession = session) {
    if (!targetSession) return;
    if (!Array.isArray(targetSession.rigDealtIds)) targetSession.rigDealtIds = [];
    if (typeof targetSession.lastRigCardTurn !== "number") targetSession.lastRigCardTurn = -999;
    if (typeof targetSession.dealtCardCount !== "number") {
      targetSession.dealtCardCount = Array.isArray(targetSession.queue)
        ? targetSession.queue.filter(q => q && q.kind === "card" && q.dealt).length
        : 0;
    }
    if (typeof targetSession.rigJitter !== "number") targetSession.rigJitter = 0;
  }

  function getReservedRigCardIds(targetSession = session) {
    const activeSet = new Set(getActivePlayers());
    const activePairKeys = new Set((state.focusPairs || []).map(([a, b]) => canonicalPairKey(a, b)));
    const dealtSet = new Set(targetSession && Array.isArray(targetSession.rigDealtIds) ? targetSession.rigDealtIds : []);
    const reserved = new Set();
    (state.riggedCards || []).forEach(rig => {
      if (!rig || !rig.cardId || dealtSet.has(rig.id)) return;
      if (!Array.isArray(rig.pair) || rig.pair.length !== 2) return;
      if (!activePairKeys.has(canonicalPairKey(rig.pair[0], rig.pair[1]))) return;
      if (!activeSet.has(rig.pair[0]) || !activeSet.has(rig.pair[1])) return;
      reserved.add(rig.cardId);
    });
    return reserved;
  }

  function countRemainingUndealtInScope(entry) {
    if (!session || !Array.isArray(session.queue)) return 99;
    let count = 0;
    for (let i = Math.max(0, session.cursor); i < session.queue.length; i++) {
      const q = session.queue[i];
      if (!q || q.kind !== "card" || q.dealt) continue;
      if (session.mode === "arc") {
        if (entry.isWildcard) {
          if (q.isWildcard) count++;
        } else if (!q.isWildcard && q.level === entry.level) {
          count++;
        }
      } else {
        count++;
      }
    }
    return count;
  }

  function isRigSpacingReady(entry, isTod = false) {
    if (!session) return false;
    ensureSessionRigState(session);
    const activeCount = getActivePlayers().length;
    const lap = Math.max(2, activeCount);
    const mode = [1, 2, 3].includes(Number(state.rigSpacing)) ? Number(state.rigSpacing) : 2;

    let warmup = mode === 1 ? 1 : (mode === 3 ? Math.max(2, lap) : Math.min(3, Math.max(1, Math.floor(lap / 2))));
    if (isTod && session.mode === "standalone") {
      warmup = Math.min(warmup, 1);
    }

    let minGap = mode === 1
      ? Math.max(3, lap)
      : (mode === 3 ? Math.max(8, Math.round(lap * 2.5)) : Math.max(5, Math.round(lap * 1.75)));

    const remaining = countRemainingUndealtInScope(entry);
    const isNearEnd = remaining <= lap;
    if (isNearEnd) {
      warmup = 0;
      minGap = remaining <= 2 ? 1 : Math.min(minGap, 2);
    }

    const dealtSoFar = session.dealtCardCount || 0;
    if (session.rigDealtIds.length === 0) {
      return dealtSoFar >= warmup;
    }
    const turnsSince = dealtSoFar - session.lastRigCardTurn;
    const jitter = isNearEnd ? 0 : (session.rigJitter || 0);
    return turnsSince >= (minGap + jitter);
  }

  function doesRigMatchRecipient(rig, speaker, activePlayers) {
    if (!speaker || !rig || !Array.isArray(rig.pair)) return false;
    if (rig.recipient === "pair_both") {
      return activePlayers.length >= 3 ? !rig.pair.includes(speaker) : rig.pair.includes(speaker);
    }
    if (rig.recipient === "either") {
      return rig.pair.includes(speaker);
    }
    return speaker === rig.recipient;
  }

  function doesRigMatchScope(rig, entry, todType) {
    if (!rig || !entry) return false;
    const rigDeck = getDeck(rig.deckId);
    if (!rigDeck) return false;

    if (todType) {
      return rig.deckId === "d08" && rig.todType === todType;
    }
    if (entry.deckId === "d08") return false;

    if (session && session.mode === "standalone") {
      if (session.deckId) return rig.deckId === session.deckId;
      if (session.levelId) return rigDeck.kind === "classic" && rigDeck.level === session.levelId;
      return false;
    }
    if (session && session.mode === "arc") {
      if (entry.isWildcard) {
        return rigDeck.kind === "party" && rig.deckId !== "d08" && getEffectiveWildcards().includes(rig.deckId);
      }
      return rigDeck.kind === "classic" && rigDeck.level === entry.level;
    }
    return false;
  }

  function findEligibleRiggedCard(entry, todType = null) {
    if (!session || !entry || !entry.speaker || !Array.isArray(state.riggedCards) || state.riggedCards.length === 0) return null;
    ensureSessionRigState(session);
    const active = getActivePlayers();
    if (active.length < 2) return null;
    if (!isRigSpacingReady(entry, !!todType)) return null;

    const activeSet = new Set(active);
    const activePairKeys = new Set((state.focusPairs || []).map(([a, b]) => canonicalPairKey(a, b)));
    const dealtSet = new Set(session.rigDealtIds || []);

    for (let i = 0; i < state.riggedCards.length; i++) {
      const rig = state.riggedCards[i];
      if (!rig || dealtSet.has(rig.id)) continue;
      if (!Array.isArray(rig.pair) || rig.pair.length !== 2) continue;
      const pk = canonicalPairKey(rig.pair[0], rig.pair[1]);
      if (!activePairKeys.has(pk)) continue;
      if (!activeSet.has(rig.pair[0]) || !activeSet.has(rig.pair[1])) continue;
      if (!doesRigMatchScope(rig, entry, todType)) continue;
      if (!doesRigMatchRecipient(rig, entry.speaker, active)) continue;
      if (hasSpeakerSkippedCard(rig.cardId, entry.speaker)) continue;
      const found = findCardById(rig.cardId);
      if (!found) continue;
      return { rig, card: found.card };
    }
    return null;
  }

  function shouldMorphWildcardToTodForRig(entry) {
    if (!session || session.mode !== "arc" || !entry || !entry.isWildcard || entry.deckId === "d08" || !entry.speaker) return false;
    if (!getEffectiveWildcards().includes("d08")) return false;
    if (!Array.isArray(state.riggedCards) || state.riggedCards.length === 0) return false;
    if (!isRigSpacingReady(entry, true)) return false;

    const active = getActivePlayers();
    const activeSet = new Set(active);
    const activePairKeys = new Set((state.focusPairs || []).map(([a, b]) => canonicalPairKey(a, b)));
    const dealtSet = new Set(session.rigDealtIds || []);

    return state.riggedCards.some(rig => {
      if (!rig || rig.deckId !== "d08" || dealtSet.has(rig.id)) return false;
      if (!Array.isArray(rig.pair) || rig.pair.length !== 2) return false;
      if (!activePairKeys.has(canonicalPairKey(rig.pair[0], rig.pair[1]))) return false;
      if (!activeSet.has(rig.pair[0]) || !activeSet.has(rig.pair[1])) return false;
      if (hasSpeakerSkippedCard(rig.cardId, entry.speaker)) return false;
      return doesRigMatchRecipient(rig, entry.speaker, active) && !!findCardById(rig.cardId);
    });
  }

  function buildRigOverride(rig, speaker) {
    if (!rig || !Array.isArray(rig.pair) || rig.pair.length !== 2) return {};
    const partner = rig.pair[0] === speaker ? rig.pair[1] : (rig.pair[1] === speaker ? rig.pair[0] : null);
    return {
      forcedSingleTarget: partner || null,
      forcedPairTargets: rig.pair.slice()
    };
  }

  function recordRigFired(rigId) {
    if (!session || !rigId) return;
    ensureSessionRigState(session);
    if (!session.rigDealtIds.includes(rigId)) session.rigDealtIds.push(rigId);
    session.lastRigCardTurn = session.dealtCardCount || 0;
    session.rigJitter = Math.random() < 0.5 ? 0 : 1;
  }

  function cloneFocusPairMemory(memObj) {
    const out = {};
    if (!memObj || typeof memObj !== "object") return out;
    Object.keys(memObj).forEach(k => {
      const m = memObj[k];
      if (!m || typeof m !== "object") return;
      out[k] = {
        owedSpeaker: m.owedSpeaker || null,
        cooldownTargets: Array.isArray(m.cooldownTargets) ? m.cooldownTargets.slice() : [],
        lastABFirst: m.lastABFirst || null
      };
    });
    return out;
  }

  function cloneFocusPairStats(statsObj) {
    const out = {};
    if (!statsObj || typeof statsObj !== "object") return out;
    Object.keys(statsObj).forEach(k => {
      const s = statsObj[k];
      if (!s || typeof s !== "object") return;
      out[k] = {
        boosts: Math.max(0, Number(s.boosts) || 0),
        matches: Math.max(0, Number(s.matches) || 0)
      };
    });
    return out;
  }

  function clearEntryPreDealSnapshots(entry) {
    if (!entry || typeof entry !== "object") return;
    delete entry.preDealFocusMem;
    delete entry.preDealFocusStats;
    delete entry.preDealCooldownKeys;
    delete entry.preDealCardMem;
    delete entry.preDealRigState;
  }

  function getPairBias(a, b) {
    const key = canonicalPairKey(a, b);
    const val = state.focusPairBiases && Number(state.focusPairBiases[key]);
    if ([0.3, 0.45, 0.6].includes(val)) return val;
    return [0.3, 0.45, 0.6].includes(state.focusBias) ? state.focusBias : 0.45;
  }

  function getPairStatsByKey(key) {
    if (!state.focusPairStats || typeof state.focusPairStats !== "object") state.focusPairStats = {};
    if (!state.focusPairStats[key]) {
      state.focusPairStats[key] = { boosts: 0, matches: 0 };
    }
    return state.focusPairStats[key];
  }

  function recordFocusPairBoost(pairKey) {
    if (!pairKey) return;
    const st = getPairStatsByKey(pairKey);
    st.boosts = (Number(st.boosts) || 0) + 1;
  }

  function getPairLiveStatus(a, b) {
    const active = getActivePlayers();
    const activeSet = new Set(active);
    if (active.length < 3) {
      return { tone: "off", label: "OFF • NEED 3+ ACTIVE" };
    }
    if (!activeSet.has(a) || !activeSet.has(b)) {
      return { tone: "off", label: "OFF • SITTING OUT" };
    }
    const key = canonicalPairKey(a, b);
    const mem = state.focusPairMemory && state.focusPairMemory[key];
    const cds = (mem && Array.isArray(mem.cooldownTargets)) ? mem.cooldownTargets.filter(n => activeSet.has(n)) : [];
    const owed = (mem && mem.owedSpeaker && activeSet.has(mem.owedSpeaker)) ? mem.owedSpeaker : null;

    if (cds.length > 0 && owed) {
      return { tone: "paused", label: `BUFFER • ${owed} NEXT` };
    }
    if (cds.length > 0) {
      return { tone: "paused", label: `COOLDOWN (${cds.join(", ")})` };
    }
    if (owed) {
      return { tone: "ready", label: `READY • ${owed} OWES` };
    }
    return { tone: "active", label: "ACTIVE" };
  }

  function getPairMem(a, b) {
    const key = canonicalPairKey(a, b);
    if (!state.focusPairMemory[key]) {
      state.focusPairMemory[key] = { owedSpeaker: null, cooldownTargets: [], lastABFirst: null };
    } else if (!Array.isArray(state.focusPairMemory[key].cooldownTargets)) {
      state.focusPairMemory[key].cooldownTargets = [];
    }
    return state.focusPairMemory[key];
  }

  function isSpeakerInPairCooldown(mem, speaker) {
    return !!(mem && Array.isArray(mem.cooldownTargets) && mem.cooldownTargets.includes(speaker));
  }

  function snapshotActiveCooldownKeysForSpeaker(speaker) {
    if (!speaker || !state.focusPairMemory || typeof state.focusPairMemory !== "object") return [];
    const keys = [];
    Object.keys(state.focusPairMemory).forEach(key => {
      if (isSpeakerInPairCooldown(state.focusPairMemory[key], speaker)) keys.push(key);
    });
    return keys;
  }

  function clearFocusCooldownsForSpeaker(speaker, activeKeysBeforeTurn) {
    if (!speaker || !Array.isArray(activeKeysBeforeTurn) || activeKeysBeforeTurn.length === 0) return false;
    let changed = false;
    activeKeysBeforeTurn.forEach(key => {
      const mem = state.focusPairMemory && state.focusPairMemory[key];
      if (!mem || !Array.isArray(mem.cooldownTargets)) return;
      const beforeLen = mem.cooldownTargets.length;
      mem.cooldownTargets = mem.cooldownTargets.filter(name => name !== speaker);
      if (mem.cooldownTargets.length !== beforeLen) changed = true;
    });
    return changed;
  }

  function cardHasSingleFriendSlot(card) {
    return !!(card && typeof card.text === "string" && /\[Friend\]/i.test(card.text));
  }

  function getFocusFriendCardProb(hasOwedReturn = false, biasOverride = null) {
    const bias = (typeof biasOverride === "number" && [0.3, 0.45, 0.6].includes(biasOverride))
      ? biasOverride
      : (Number(state.focusBias) || 0.45);
    let base = bias <= 0.31 ? 0.40 : (bias >= 0.59 ? 0.80 : 0.60);
    if (hasOwedReturn) base = Math.min(0.90, base + 0.15);
    return base;
  }

  function getEligibleFocusBoostForSpeaker(speaker) {
    const active = getActivePlayers();
    if (active.length < 3 || !speaker || !Array.isArray(state.focusPairs) || state.focusPairs.length === 0) {
      return { eligible: false, hasOwedReturn: false, cardProb: 0, boostPairKey: null };
    }
    const activeSet = new Set(active);
    if (!activeSet.has(speaker)) return { eligible: false, hasOwedReturn: false, cardProb: 0, boostPairKey: null };

    let eligible = false;
    let hasOwedReturn = false;
    let bestProb = 0;
    let bestPairKeys = [];

    state.focusPairs.forEach(([a, b]) => {
      let partner = null;
      if (a === speaker && activeSet.has(b)) partner = b;
      else if (b === speaker && activeSet.has(a)) partner = a;
      if (!partner) return;

      const pk = canonicalPairKey(speaker, partner);
      const mem = state.focusPairMemory && state.focusPairMemory[pk];
      // Skip boost while speaker is on post-match cooldown OR paused waiting for partner to reciprocate
      if (mem && (isSpeakerInPairCooldown(mem, speaker) || mem.owedSpeaker === partner)) return;

      const isOwed = !!(mem && mem.owedSpeaker === speaker);
      const prob = getFocusFriendCardProb(isOwed, getPairBias(speaker, partner));
      eligible = true;
      if (isOwed) hasOwedReturn = true;
      if (prob > bestProb + 1e-6) {
        bestProb = prob;
        bestPairKeys = [pk];
      } else if (Math.abs(prob - bestProb) <= 1e-6) {
        bestPairKeys.push(pk);
      }
    });

    const boostPairKey = bestPairKeys.length > 0
      ? bestPairKeys[Math.floor(Math.random() * bestPairKeys.length)]
      : null;
    return { eligible, hasOwedReturn, cardProb: bestProb, boostPairKey };
  }

  function getScopeDeckIdsForEntry(entry, options = {}) {
    const includeTod = !!(options && options.includeTod);
    if (!session || !entry) return [];
    if (session.mode === "standalone") {
      if (session.deckId) return [session.deckId];
      if (session.levelId) return getLevelDecks(session.levelId).map(d => d.id);
      return Array.isArray(session.deckIds) ? session.deckIds.slice() : [];
    }
    if (session.mode === "arc") {
      if (entry.isWildcard) {
        const wcs = getEffectiveWildcards();
        return includeTod ? wcs : wcs.filter(id => id !== "d08");
      }
      if (entry.level) {
        return getLevelDecks(entry.level).map(d => d.id);
      }
    }
    return [];
  }

  function maybePromoteFriendCardForFocusPair(entry) {
    if (!session || !Array.isArray(session.queue) || !entry || !entry.cardId || !entry.speaker || entry.deckId === "d08") {
      return;
    }
    const { eligible, cardProb, boostPairKey } = getEligibleFocusBoostForSpeaker(entry.speaker);
    if (!eligible) return;

    const curFound = findCardById(entry.cardId);
    if (curFound && cardHasSingleFriendSlot(curFound.card)) return;

    if (Math.random() >= cardProb) return;

    const reservedRigs = getReservedRigCardIds(session);

    // 1. Prefer swapping with an upcoming undealt [Friend] card in the same scope
    for (let i = session.cursor + 1; i < session.queue.length; i++) {
      const q = session.queue[i];
      if (!q || q.kind !== "card" || q.dealt || !q.cardId || q.deckId === "d08") continue;
      if (reservedRigs.has(q.cardId)) continue;
      if (session.mode === "arc") {
        if (!!q.isWildcard !== !!entry.isWildcard) continue;
        if (!entry.isWildcard && q.level !== entry.level) continue;
      }
      if (hasSpeakerAnsweredCard(q.cardId, entry.speaker) || hasSpeakerSkippedCard(q.cardId, entry.speaker)) continue;
      const candFound = findCardById(q.cardId);
      if (!candFound || !cardHasSingleFriendSlot(candFound.card)) continue;

      const tmp = {
        cardId: entry.cardId,
        deckId: entry.deckId,
        source: entry.source,
        digKey: entry.digKey,
        isAdult: entry.isAdult
      };
      entry.cardId = q.cardId;
      entry.deckId = q.deckId;
      entry.source = q.source;
      entry.digKey = q.digKey;
      entry.isAdult = q.isAdult;

      q.cardId = tmp.cardId;
      q.deckId = tmp.deckId;
      q.source = tmp.source;
      q.digKey = tmp.digKey;
      q.isAdult = tmp.isAdult;
      recordFocusPairBoost(boostPairKey);
      return;
    }

    // 2. Otherwise pull a fresh [Friend] card from the eligible deck pool
    const scopeDeckIds = getScopeDeckIdsForEntry(entry);
    if (scopeDeckIds.length === 0) return;

    const usedInQueue = new Set(
      session.queue
        .filter(q => q && q.kind === "card" && q.cardId)
        .map(q => q.cardId)
    );

    const unseenPool = [];
    const seenPool = [];
    scopeDeckIds.forEach(did => {
      if (did === "d08") return;
      const seenSet = getSeenSet(did);
      getDeckCards(did).forEach(card => {
        if (!card || !card.id) return;
        if (usedInQueue.has(card.id) || reservedRigs.has(card.id)) return;
        if (!cardHasSingleFriendSlot(card)) return;
        if (hasSpeakerAnsweredCard(card.id, entry.speaker) || hasSpeakerSkippedCard(card.id, entry.speaker)) return;
        if (!seenSet.has(card.id)) unseenPool.push(card);
        else seenPool.push(card);
      });
    });

    let picked = null;
    if (unseenPool.length > 0) {
      picked = unseenPool[Math.floor(Math.random() * unseenPool.length)];
    } else if (seenPool.length > 0) {
      picked = efraimidisSpirakisOrder(seenPool)[0];
    }

    if (picked) {
      entry.cardId = picked.id;
      entry.deckId = picked.deckId;
      entry.source = picked.source || "BASE";
      entry.digKey = picked.digKey || null;
      entry.isAdult = !!picked.adult;
      recordFocusPairBoost(boostPairKey);
    }
  }

  function recordFocusPairSingleMatch(speaker, target) {
    const mem = getPairMem(speaker, target);
    if (mem.owedSpeaker === speaker) {
      // Reciprocation landed: clear owed return and give both players a 1-turn buffer
      mem.owedSpeaker = null;
      mem.cooldownTargets = [speaker, target];
    } else if (mem.owedSpeaker == null) {
      // Opening match: bank owed return for target and buffer target's next turn
      mem.owedSpeaker = target;
      mem.cooldownTargets = [target];
    } else {
      // Fallback match while already paused: buffer target's next turn
      mem.cooldownTargets = [target];
    }
    const pk = canonicalPairKey(speaker, target);
    const st = getPairStatsByKey(pk);
    st.matches = (Number(st.matches) || 0) + 1;
    saveState();
  }

  function pickWeightedPartner(items, probKey) {
    if (!items || items.length === 0) return null;
    if (items.length === 1) return items[0].partner;
    const totalW = items.reduce((sum, x) => sum + (x[probKey] || 0.1), 0);
    let r = Math.random() * totalW;
    for (let i = 0; i < items.length; i++) {
      r -= (items[i][probKey] || 0.1);
      if (r <= 0) return items[i].partner;
    }
    return items[items.length - 1].partner;
  }

  function resolveSingleTargetSoftReciprocity(speaker, others) {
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

      const pairBias = getPairBias(speaker, partner);
      const baseProb = Math.min(0.60, pairBias);
      const returnProb = Math.min(0.95, baseProb + 0.25);

      const mem = getPairMem(speaker, partner);
      // Pause matching if speaker is on post-match cooldown (blocks immediate ping-pong)
      // OR if partner still owes a return (keeps first speaker paused until reciprocated)
      if (isSpeakerInPairCooldown(mem, speaker) || mem.owedSpeaker === partner) {
        pausedPartners.push(partner);
      } else if (mem.owedSpeaker === speaker) {
        owedPartners.push({ partner, returnProb, baseProb });
      } else {
        neutralPartners.push({ partner, returnProb, baseProb });
      }
    });

    if (owedPartners.length > 0) {
      const maxRetProb = Math.max(...owedPartners.map(x => x.returnProb));
      if (Math.random() < maxRetProb) {
        const target = pickWeightedPartner(owedPartners, "returnProb");
        recordFocusPairSingleMatch(speaker, target);
        return target;
      }
    }

    if (neutralPartners.length > 0) {
      const maxBaseProb = Math.max(...neutralPartners.map(x => x.baseProb));
      if (Math.random() < maxBaseProb) {
        const target = pickWeightedPartner(neutralPartners, "baseProb");
        recordFocusPairSingleMatch(speaker, target);
        return target;
      }
    }

    const pausedSet = new Set(pausedPartners);
    const unpausedPool = others.filter(p => !pausedSet.has(p));
    const pool = unpausedPool.length > 0 ? unpausedPool : others;
    const target = pool[Math.floor(Math.random() * pool.length)];

    if (target && focusPartnerSet.has(target)) {
      recordFocusPairSingleMatch(speaker, target);
    }
    return target;
  }

  function resolvePairTargetsUniform(speaker, others) {
    const sh = shuffleArray(others);
    return [sh[0], sh[1] || speaker];
  }

  function hl(name) { return `<span class="player-hl">${esc(name)}</span>`; }

  function resolvePromptForCard(rawText, speaker, options = {}) {
    const raw = String(rawText || "");
    const players = getActivePlayers();
    const dryRun = !!(options && options.dryRun);
    const forcedSingle = options && options.forcedSingleTarget ? options.forcedSingleTarget : null;
    const forcedPair = options && Array.isArray(options.forcedPairTargets) && options.forcedPairTargets.length === 2
      ? options.forcedPairTargets
      : null;

    if (players.length === 0) {
      const adapted = raw.replace(/the person to your (?:right|left)/gi, "the person beside you");
      const html = esc(adapted)
        .replace(/\[Friend\]/gi, "a friend here")
        .replace(/\[Friend A\]/gi, "one friend")
        .replace(/\[Friend B\]/gi, "another friend");
      const plain = adapted
        .replace(/\[Friend\]/gi, "a friend here")
        .replace(/\[Friend A\]/gi, "one friend")
        .replace(/\[Friend B\]/gi, "another friend");
      return { html, plain, target: "Friend" };
    }

    if (players.length === 1) {
      const solo = players[0];
      const adapted = raw.replace(/the person to your (?:right|left)/gi, "a friend");
      const html = esc(adapted)
        .replace(/\[Friend\]/gi, "a friend")
        .replace(/\[Friend A\]/gi, hl(solo))
        .replace(/\[Friend B\]/gi, "a friend");
      const plain = adapted
        .replace(/\[Friend\]/gi, "a friend")
        .replace(/\[Friend A\]/gi, solo)
        .replace(/\[Friend B\]/gi, "a friend");
      return { html, plain, target: solo };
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
      const plain = adapted
        .replace(/\[Friend\]/gi, partner)
        .replace(/\[Friend A\]/gi, (_, offset, full) => {
          const before = full.slice(0, offset).trim();
          return (!before || /[.!?]$/.test(before)) ? "You" : "you";
        })
        .replace(/\[Friend B\]/gi, partner);
      return { html, plain, target: partner };
    }

    const others = players.filter(p => p !== speaker);
    const hasSingle = /\[Friend\]/i.test(raw);
    const hasPair = /\[Friend A\]/i.test(raw) || /\[Friend B\]/i.test(raw);

    let friend;
    if (hasSingle) {
      if (forcedSingle && others.includes(forcedSingle)) {
        friend = forcedSingle;
        if (!dryRun) {
          recordFocusPairSingleMatch(speaker, friend);
        }
      } else if (dryRun) {
        friend = others[Math.floor(Math.random() * others.length)];
      } else {
        friend = resolveSingleTargetSoftReciprocity(speaker, others);
      }
    } else {
      friend = others[Math.floor(Math.random() * others.length)];
    }

    let friendA = others[0];
    let friendB = others[1] || speaker;
    if (hasPair) {
      if (forcedPair && others.includes(forcedPair[0]) && others.includes(forcedPair[1])) {
        friendA = forcedPair[0];
        friendB = forcedPair[1];
        if (!dryRun) {
          const mem = getPairMem(friendA, friendB);
          if (mem.lastABFirst === friendA) [friendA, friendB] = [friendB, friendA];
          else if (mem.lastABFirst !== friendB && Math.random() < 0.5) [friendA, friendB] = [friendB, friendA];
          mem.lastABFirst = friendA;
          saveState();
        }
      } else if (forcedPair && (others.includes(forcedPair[0]) || others.includes(forcedPair[1]))) {
        const partner = others.includes(forcedPair[0]) ? forcedPair[0] : forcedPair[1];
        const rest = others.filter(p => p !== partner);
        const second = rest.length > 0 ? rest[Math.floor(Math.random() * rest.length)] : speaker;
        [friendA, friendB] = Math.random() < 0.5 ? [partner, second] : [second, partner];
      } else {
        [friendA, friendB] = resolvePairTargetsUniform(speaker, others);
      }
    }

    const html = esc(raw)
      .replace(/\[Friend\]/gi, hl(friend))
      .replace(/\[Friend A\]/gi, hl(friendA))
      .replace(/\[Friend B\]/gi, hl(friendB));
    const plain = raw
      .replace(/\[Friend\]/gi, friend)
      .replace(/\[Friend A\]/gi, friendA)
      .replace(/\[Friend B\]/gi, friendB);
    return { html, plain, target: friend };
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

  function makeTodSlotCard() {
    return { id: null, deckId: "d08", isTodSlot: true, source: "BASE", adult: false };
  }

  function drawOrderedCardsFromPool(deckIds, count, excludeCardIds = new Set()) {
    const reservedRigs = getReservedRigCardIds();
    // For multi-deck party wildcard pools containing Truth or Dare, choose the deck fairly first
    // so independent Truth+Dare pools (94-128 prompts) don't outweigh 32-card party decks.
    if (deckIds.length > 1 && deckIds.includes("d08")) {
      const picks = [];
      const localExcl = new Set(excludeCardIds);
      for (let i = 0; i < count; i++) {
        const decksWithUnseen = deckIds.filter(did => {
          const seenSet = getSeenSet(did);
          return getDeckCards(did).some(c => !seenSet.has(c.id) && !localExcl.has(c.id));
        });
        const candidateDecks = decksWithUnseen.length > 0 ? decksWithUnseen : deckIds;
        const chosenDid = candidateDecks[Math.floor(Math.random() * candidateDecks.length)];
        if (chosenDid === "d08") {
          picks.push(makeTodSlotCard());
        } else {
          const drawn = drawOrderedCardsFromPool([chosenDid], 1, localExcl)[0]
            || drawOrderedCardsFromPool([chosenDid], 1, new Set())[0];
          if (drawn) {
            if (drawn.id) localExcl.add(drawn.id);
            picks.push(drawn);
          }
        }
      }
      return picks;
    }

    if (deckIds.length === 1 && deckIds[0] === "d08") {
      return Array.from({ length: count }, () => makeTodSlotCard());
    }

    const unseen = [];
    const seen = [];
    const reservedFallback = [];
    deckIds.forEach(did => {
      const seenSet = getSeenSet(did);
      getDeckCards(did).forEach(card => {
        if (excludeCardIds.has(card.id)) return;
        if (reservedRigs.has(card.id)) {
          reservedFallback.push(card);
          return;
        }
        if (!seenSet.has(card.id)) unseen.push(card);
        else seen.push(card);
      });
    });
    return [...shuffleArray(unseen), ...efraimidisSpirakisOrder(seen), ...shuffleArray(reservedFallback)].slice(0, count);
  }

  function drawTodCardForChoice(choice, entry) {
    const rigged = findEligibleRiggedCard(entry, choice);
    if (rigged) return { card: rigged.card, rig: rigged.rig };

    const allSide = getDeckCards("d08").filter(c => c.todType === choice);
    const seenSet = getSeenSet("d08");
    const usedInSession = new Set(
      (session && Array.isArray(session.queue) ? session.queue : [])
        .filter(q => q && q.kind === "card" && q.deckId === "d08" && q.cardId)
        .map(q => q.cardId)
    );
    const reservedRigs = getReservedRigCardIds();

    const pickForSpeaker = (pool, weighted = false) => {
      const speakerFresh = (entry && entry.speaker)
        ? pool.filter(c => !hasSpeakerAnsweredCard(c.id, entry.speaker) && !hasSpeakerSkippedCard(c.id, entry.speaker))
        : pool;
      let target = speakerFresh.length > 0 ? speakerFresh : pool;

      if (entry && entry.speaker && target.length > 1) {
        const { eligible, cardProb, boostPairKey } = getEligibleFocusBoostForSpeaker(entry.speaker);
        if (eligible) {
          const friendCards = target.filter(cardHasSingleFriendSlot);
          if (friendCards.length > 0 && friendCards.length < target.length && Math.random() < cardProb) {
            target = friendCards;
            recordFocusPairBoost(boostPairKey);
          }
        }
      }

      return weighted
        ? efraimidisSpirakisOrder(target)[0]
        : target[Math.floor(Math.random() * target.length)];
    };

    const unseenFresh = allSide.filter(c => !seenSet.has(c.id) && !usedInSession.has(c.id) && !reservedRigs.has(c.id));
    if (unseenFresh.length > 0) {
      return { card: pickForSpeaker(unseenFresh, false), rig: null };
    }
    const seenFresh = allSide.filter(c => !usedInSession.has(c.id) && !reservedRigs.has(c.id));
    if (seenFresh.length > 0) {
      return { card: pickForSpeaker(seenFresh, true), rig: null };
    }
    const anyNonReserved = allSide.filter(c => !reservedRigs.has(c.id));
    if (anyNonReserved.length > 0) {
      return { card: pickForSpeaker(anyNonReserved, true), rig: null };
    }
    if (allSide.length > 0) {
      return { card: pickForSpeaker(allSide, true), rig: null };
    }
    return {
      card: {
        id: `d08_fallback_${Date.now()}`, deckId: "d08", todType: choice,
        text: choice === "dare"
          ? "Let [Friend] invent a 15-second table dare for you right now."
          : "Share one candid truth nobody at this table has heard yet.",
        adult: false, source: "BASE", digKey: null
      },
      rig: null
    };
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
      deckId === "d08" ? `[${(c.todType || "truth").toUpperCase()}] ${c.text}` : c.text
    ).join("\n- ");

    let formatInstruction = "";
    const generatingAdultTod = deckId === "d08" && !!state.todAdultEnabled;
    if (generatingAdultTod) {
      formatInstruction = `Return a JSON array of EXACTLY 7 objects, each with {"type": "truth" or "dare", "text": "..."} (include 4 truths and 3 dares). 18+ After Dark mode is enabled for a consenting adult table: Truths should be bold, unfiltered late-night romantic, dating, or bedroom confessions; Dares should be high-tension, flirty, consensual in-person dares (safe and respectful of boundaries). Use [Friend] naturally in several prompts.`;
    } else if (deckId === "d08") {
      formatInstruction = `Return a JSON array of EXACTLY 7 objects, each with {"type": "truth" or "dare", "text": "..."} (include 4 truths and 3 dares). Truths should be candid, spicy, socially fun confessions; Dares must be immediate, table-friendly in-person dares (never unsafe). Use [Friend] naturally in several dares or truths.`;
    } else if (deckId === "d09") {
      formatInstruction = `Return a JSON array of EXACTLY 7 strings. Every string MUST address the active player directly (begin with "Lock in ..." or "Silently pick ...") and challenge the rest of the table to guess a specific everyday preference, habit, or secret answer of theirs. Do NOT use [Friend].`;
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
            truths: allExistingCards.filter(c => c.todType === "truth").map(c => makePromptSignature(c.text)),
            dares: allExistingCards.filter(c => c.todType === "dare").map(c => makePromptSignature(c.text))
          }
        : allExistingCards.map(c => makePromptSignature(c.text));

      arr.forEach((raw, idx) => {
        if (validNew.length >= 5) return;
        const baseTs = `${deckId}_ai_${Date.now()}_${idx}`;
        if (deckId === "d08" && raw && typeof raw === "object") {
          if ((raw.type === "truth" || raw.type === "dare" || raw.todType === "truth" || raw.todType === "dare") && raw.text) {
            const kind = (raw.type || raw.todType) === "dare" ? "dare" : "truth";
            const txt = cleanAiCardText(raw.text);
            if (txt.length <= 8) return;
            parsedCount++;
            const sig = makePromptSignature(txt);
            const bucket = kind === "dare" ? existingSigs.dares : existingSigs.truths;
            if (hasDuplicateMatch(sig, bucket)) return;
            bucket.push(sig);
            const itemObj = { id: `${baseTs}_${kind[0]}`, todType: kind, text: txt };
            if (generatingAdultTod) itemObj.adult = true;
            validNew.push(itemObj);
          } else if (raw.truth || raw.dare) {
            [["truth", raw.truth], ["dare", raw.dare]].forEach(([kind, val]) => {
              if (validNew.length >= 5 || !val) return;
              const txt = cleanAiCardText(val);
              if (txt.length <= 8) return;
              parsedCount++;
              const sig = makePromptSignature(txt);
              const bucket = kind === "dare" ? existingSigs.dares : existingSigs.truths;
              if (hasDuplicateMatch(sig, bucket)) return;
              bucket.push(sig);
              const itemObj = { id: `${baseTs}_${kind[0]}`, todType: kind, text: txt };
              if (generatingAdultTod) itemObj.adult = true;
              validNew.push(itemObj);
            });
          }
        } else if (deckId !== "d08") {
          const txt = cleanAiCardText(typeof raw === "string" ? raw : (raw && typeof raw.text === "string" ? raw.text : ""));
          if (txt.length <= 8) return;
          parsedCount++;
          const sig = makePromptSignature(txt);
          if (hasDuplicateMatch(sig, existingSigs)) return;
          existingSigs.push(sig);
          validNew.push({ id: baseTs, text: txt });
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
        const normalizedNew = deckId === "d08"
          ? pickedFive.map(() => makeTodSlotCard())
          : pickedFive.flatMap(item => normalizeDeckCards(deckId, item, item.id, "GEMINI AI"));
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
            session.maxCursor = session.cursor;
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

          const entries = normalizedNew.map((c, idx) => {
            const e = createCardQueueEntry(c, lvl, prevCardNum + idx + 1, isWcDeck, inheritedRound);
            e.isBonusAiCard = true;
            return e;
          });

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
    const digKey = entry.digKey || (entry.deckId === "d08" ? String(entry.cardId).replace(/_[td]$/, "") : entry.cardId);
    const rawEntry = CARD_DIG_DEEPER[digKey] || CARD_DIG_DEEPER[entry.cardId];
    if (!rawEntry) return "";
    let raw = "";
    if (entry.deckId === "d08" && typeof rawEntry === "object") {
      raw = entry.todChoice === "dare" ? String(rawEntry.dare || "") : String(rawEntry.truth || "");
    } else if (typeof rawEntry === "string") {
      raw = rawEntry;
    }
    return raw ? resolvePromptForCard(raw, entry.speaker, { dryRun: true }).plain : "";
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
    const nonRepeat = available.filter(p => resolvePromptForCard(p, entry.speaker, { dryRun: true }).plain !== entry.digPrompt);
    const pool = nonRepeat.length > 0 ? nonRepeat : available;
    const raw = pool[Math.floor(Math.random() * pool.length)];
    state.usedDigIds.push(raw);
    saveState();
    return resolvePromptForCard(raw, entry.speaker, { dryRun: true }).plain;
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
            <span>${isOn ? `${adultCount} bolder adult prompts mixed in` : `Off • toggle to add ${adultCount} bolder prompts`}</span>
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
    const tabBarEl = $("homeTabBar");
    if (tabBarEl) {
      tabBarEl.style.setProperty("--tab-index", isParty ? "1" : (isEditions ? "2" : "0"));
    }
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
    const paceRowEl = $("arcPaceRow");
    if (paceRowEl) {
      paceRowEl.style.setProperty("--pace-index", isQuick ? "1" : "0");
    }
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
      ? `A brisk ${roundsPerLevel}-round-per-level arc through <strong>Glimpses</strong>, <strong>Bonds</strong>, and <strong>Depths</strong>, with gates to add rounds or draw <strong>The Keepsake</strong>.`
      : `A guided ${roundsPerLevel}-round-per-level arc through <strong>Glimpses</strong>, <strong>Bonds</strong>, and <strong>Depths</strong>, closing with <strong>The Keepsake</strong> &amp; <strong>After Hours</strong>.`;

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
      kind: "card", cardId: card.id || null, deckId: card.deckId, source: card.source || "BASE",
      digKey: card.digKey || null, rigId: null,
      level: level || getDeck(card.deckId).level || null, arcCardIndex, roundNum,
      isWildcard: !!isWildcard, isRoundStart: !!isRoundStart, isEncoreRound: !!isEncoreRound,
      isAdult: !!card.adult, dealt: false, speaker: "", todChoice: null,
      resolvedHtml: "", resolvedPlain: "", resolvedTruthHtml: "", resolvedTruthPlain: "",
      resolvedDareHtml: "", resolvedDarePlain: "", targetName: "",
      digPrompt: "", digSource: "", curatedDigShown: false, mindState: null, voteState: null,
      swapped: false, swapToll: null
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
          if (wcPicked.id) usedIds.add(wcPicked.id);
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
        if (picked.id) usedIds.add(picked.id);
        const ahEntry = createCardQueueEntry(picked, 3, startIdx + newEntries.length + 1, useWildcard, null);
        ahEntry.isAfterHours = true;
        newEntries.push(ahEntry);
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
        if (picked.id) usedIds.add(picked.id);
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
        cursor: 0, mindScores: {},
        rigDealtIds: [], lastRigCardTurn: -999, dealtCardCount: 0, rigJitter: 0, maxCursor: 0, swapUsage: {}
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
      mindScores: state.guidedSession.mindScores || {},
      rigDealtIds: Array.isArray(state.guidedSession.rigDealtIds) ? state.guidedSession.rigDealtIds : [],
      lastRigCardTurn: typeof state.guidedSession.lastRigCardTurn === "number" ? state.guidedSession.lastRigCardTurn : -999,
      dealtCardCount: typeof state.guidedSession.dealtCardCount === "number" ? state.guidedSession.dealtCardCount : 0,
      rigJitter: typeof state.guidedSession.rigJitter === "number" ? state.guidedSession.rigJitter : 0,
      maxCursor: typeof state.guidedSession.maxCursor === "number" ? state.guidedSession.maxCursor : (state.guidedSession.cursor || 0),
      swapUsage: (state.guidedSession.swapUsage && typeof state.guidedSession.swapUsage === "object" && !Array.isArray(state.guidedSession.swapUsage)) ? state.guidedSession.swapUsage : {}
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
        queue: deckId === "d08"
          ? allCards.map((_, idx) => createCardQueueEntry(makeTodSlotCard(), null, idx + 1, false, null))
          : efraimidisSpirakisOrder(allCards).map((c, idx) => createCardQueueEntry(c, deck.level || null, idx + 1, false, null)),
        cursor: allCards.length, maxCursor: allCards.length, mindScores: {}, swapUsage: {},
        rigDealtIds: [], lastRigCardTurn: -999, dealtCardCount: 0, rigJitter: 0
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

    let cardEntries;
    if (deckId === "d08") {
      cardEntries = unseen.map((_, idx) =>
        createCardQueueEntry(makeTodSlotCard(), null, idx + 1, false, null, false)
      );
    } else {
      const reservedRigs = getReservedRigCardIds(null);
      const regularUnseen = unseen.filter(c => !reservedRigs.has(c.id));
      const reservedUnseen = unseen.filter(c => reservedRigs.has(c.id));
      // Hold rigged cards toward the back of the random pool so they fire via spaced host injection
      const ordered = [...shuffleArray(regularUnseen), ...shuffleArray(reservedUnseen)];
      cardEntries = ordered.map((c, idx) =>
        createCardQueueEntry(c, deck.level || null, idx + 1, false, null, false)
      );
    }

    session = {
      mode: "standalone", deckId, levelId: null, deckIds: [deckId], turnCursor: 0,
      queue: [introItem, ...cardEntries],
      cursor: 0, maxCursor: 0, mindScores: {}, swapUsage: {},
      rigDealtIds: [], lastRigCardTurn: -999, dealtCardCount: 0, rigJitter: 0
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

    const reservedRigs = getReservedRigCardIds(null);
    const reservedBack = [];
    decks.forEach(d => {
      const all = getDeckCards(d.id);
      const seen = getSeenSet(d.id);
      const unseen = all.filter(c => !seen.has(c.id));
      unseenCount += unseen.length;
      const regularUnseen = unseen.filter(c => !reservedRigs.has(c.id));
      unseen.filter(c => reservedRigs.has(c.id)).forEach(c => reservedBack.push(c));
      if (regularUnseen.length > 0) unseenLists.push(shuffleArray(regularUnseen));
      allWrappedLists.push(efraimidisSpirakisOrder(all));
    });

    if (unseenCount === 0) {
      const wrapped = interleaveCardLists(allWrappedLists);
      session = {
        mode: "standalone", deckId: null, levelId: level, deckIds, turnCursor: 0,
        queue: wrapped.map((c, idx) => createCardQueueEntry(c, level, idx + 1, false, null)),
        cursor: wrapped.length, maxCursor: wrapped.length, mindScores: {}, swapUsage: {},
        rigDealtIds: [], lastRigCardTurn: -999, dealtCardCount: 0, rigJitter: 0
      };
      pendingDealAnim = "next";
      showView("play");
      renderCompleteStage();
      return;
    }

    const interleaved = [...interleaveCardLists(unseenLists), ...shuffleArray(reservedBack)];
    const introItem = { kind: "intro", introType: "level", level, deckIds };
    const cardEntries = interleaved.map((c, idx) =>
      createCardQueueEntry(c, level, idx + 1, false, null, false)
    );

    session = {
      mode: "standalone", deckId: null, levelId: level, deckIds, turnCursor: 0,
      queue: [introItem, ...cardEntries],
      cursor: 0, maxCursor: 0, mindScores: {}, swapUsage: {},
      rigDealtIds: [], lastRigCardTurn: -999, dealtCardCount: 0, rigJitter: 0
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
      ensureSessionRigState(session);
      state.guidedSession.rigDealtIds = session.rigDealtIds;
      state.guidedSession.lastRigCardTurn = session.lastRigCardTurn;
      state.guidedSession.dealtCardCount = session.dealtCardCount;
      state.guidedSession.rigJitter = session.rigJitter;
      state.guidedSession.maxCursor = typeof session.maxCursor === "number" ? session.maxCursor : session.cursor;
      if (!session.swapUsage || typeof session.swapUsage !== "object" || Array.isArray(session.swapUsage)) session.swapUsage = {};
      state.guidedSession.swapUsage = session.swapUsage;
      const cur = getCurrentQueueItem();
      if (cur && cur.level) state.guidedSession.currentLevel = cur.level;
      saveState();
    }
  }

  function getCurrentQueueItem() {
    if (!session || session.cursor < 0 || session.cursor >= session.queue.length) return null;
    return session.queue[session.cursor];
  }

  function getMindReaderTargetForCard(rawCardText, entry) {
    // Active player locks in their own secret by default; preserve legacy custom/AI cards that explicitly use [Friend]
    if (typeof rawCardText === "string" && /\[Friend\]/i.test(rawCardText)) {
      return (entry && (entry.targetName || entry.speaker)) || "Current Player";
    }
    return (entry && entry.speaker) || "Current Player";
  }

  function dealCardEntryIfNeeded(entry, forceNewSpeaker = false) {
    ensureSessionRigState(session);

    // Independent Truth or Dare chooser: assign speaker only, defer card draw & name resolution until Truth/Dare is tapped
    if (entry.deckId === "d08" && !entry.todChoice) {
      if (!entry.speaker || forceNewSpeaker) {
        entry.speaker = drawSpeakerForCard(entry);
        syncGuidedSession();
        saveState();
      }
      return;
    }

    if (!entry.dealt || forceNewSpeaker) {
      const wasDealt = !!entry.dealt;
      entry.speaker = drawSpeakerForCard(entry);
      const cooldownKeysBeforeTurn = !wasDealt ? snapshotActiveCooldownKeysForSpeaker(entry.speaker) : [];

      // On fresh deal, check if a spaced Host Rigged card should inject here
      let rigMatch = null;
      if (!wasDealt && entry.deckId !== "d08") {
        rigMatch = findEligibleRiggedCard(entry, null);
        if (!rigMatch && shouldMorphWildcardToTodForRig(entry)) {
          entry.deckId = "d08";
          entry.cardId = null;
          entry.todChoice = null;
          entry.source = "BASE";
          entry.digKey = null;
          syncGuidedSession();
          saveState();
          return;
        }
      }

      let card;
      let rigOverride = {};
      if (rigMatch) {
        const displacedId = entry.cardId;
        const displacedDeckId = entry.deckId;
        if (session && Array.isArray(session.queue)) {
          const dupIdx = session.queue.findIndex((q, idx) => idx > session.cursor && q && q.kind === "card" && !q.dealt && q.cardId === rigMatch.card.id);
          if (dupIdx !== -1) {
            if (displacedId && displacedId !== rigMatch.card.id) {
              const dispFound = findCardById(displacedId);
              if (dispFound) {
                session.queue[dupIdx].cardId = dispFound.card.id;
                session.queue[dupIdx].deckId = dispFound.deck.id;
                session.queue[dupIdx].source = dispFound.card.source || "BASE";
                session.queue[dupIdx].isAdult = !!dispFound.card.adult;
              }
            } else {
              const dupSlot = session.queue[dupIdx];
              const usedNow = new Set(session.queue.filter(q => q && q.kind === "card" && q.cardId).map(q => q.cardId));
              usedNow.add(rigMatch.card.id);
              const poolIds = session.mode === "arc"
                ? (dupSlot.isWildcard ? getEffectiveWildcards().filter(id => id !== "d08") : getLevelDecks(dupSlot.level || 1).map(d => d.id))
                : [dupSlot.deckId];
              const replacement = drawOrderedCardsFromPool(poolIds, 1, usedNow)[0]
                || drawOrderedCardsFromPool(poolIds, 1, new Set([rigMatch.card.id]))[0];
              if (replacement && replacement.id) {
                dupSlot.cardId = replacement.id;
                dupSlot.deckId = replacement.deckId;
                dupSlot.source = replacement.source || "BASE";
                dupSlot.digKey = replacement.digKey || null;
                dupSlot.isAdult = !!replacement.adult;
              } else {
                session.queue.splice(dupIdx, 1);
              }
            }
          } else if (session.mode === "standalone" && displacedId && displacedId !== rigMatch.card.id && !getSeenSet(displacedDeckId).has(displacedId)) {
            const dispFound = findCardById(displacedId);
            if (dispFound) {
              session.queue.push(createCardQueueEntry(dispFound.card, dispFound.deck.level || null, null, false, null, false));
              renumberArcCardIndices(session.queue);
            }
          }
        }
        const displacedCardFound = (displacedId && displacedId !== rigMatch.card.id) ? findCardById(displacedId) : null;
        entry.preDealRigState = {
          rigId: rigMatch.rig.id,
          prevLastRigCardTurn: session.lastRigCardTurn,
          prevRigJitter: session.rigJitter,
          displacedCard: displacedCardFound ? {
            cardId: displacedCardFound.card.id,
            deckId: displacedCardFound.deck.id,
            source: displacedCardFound.card.source || "BASE",
            digKey: displacedCardFound.card.digKey || null,
            isAdult: !!displacedCardFound.card.adult
          } : null
        };
        card = rigMatch.card;
        entry.cardId = card.id;
        entry.deckId = card.deckId;
        entry.source = card.source || "BASE";
        entry.digKey = card.digKey || null;
        entry.rigId = rigMatch.rig.id;
        rigOverride = buildRigOverride(rigMatch.rig, entry.speaker);
      } else {
        if (!wasDealt) {
          entry.preDealFocusStats = cloneFocusPairStats(state.focusPairStats);
          swapForFreshSpeakerCardIfNeeded(entry);
          maybePromoteFriendCardForFocusPair(entry);
        }
        const found = entry.cardId ? findCardById(entry.cardId) : null;
        card = found ? found.card : { id: entry.cardId, deckId: entry.deckId, text: "", adult: false };
      }

      entry.isAdult = !!card.adult;
      if (!wasDealt) {
        entry.preDealFocusMem = cloneFocusPairMemory(state.focusPairMemory);
        if (!entry.preDealFocusStats) entry.preDealFocusStats = cloneFocusPairStats(state.focusPairStats);
        entry.preDealCooldownKeys = cooldownKeysBeforeTurn.slice();
      }
      const res = resolvePromptForCard(card.text || "", entry.speaker, rigOverride);
      entry.resolvedHtml = res.html;
      entry.resolvedPlain = res.plain;
      entry.targetName = res.target;

      if (entry.deckId === "d09" && (!entry.mindState || forceNewSpeaker)) {
        entry.mindState = {
          beat: 1, secret: "", showSecret: false, result: null, scorer: "", stake: "",
          target: getMindReaderTargetForCard(card && card.text, entry)
        };
      }

      if (entry.deckId === "d11" && (!entry.voteState || forceNewSpeaker)) {
        const counts = {};
        getActivePlayers().forEach(p => { counts[p] = 0; });
        entry.voteState = { counts, total: 0, revealed: false, votersDone: [] };
      }

      if (!wasDealt) {
        if (entry.cardId) {
          entry.preDealCardMem = {
            cardId: entry.cardId,
            deckId: entry.deckId,
            wasSeen: !!(entry.deckId && getSeenSet(entry.deckId).has(entry.cardId)),
            prevSpeakers: (state.cardSpeakers && Array.isArray(state.cardSpeakers[entry.cardId]))
              ? state.cardSpeakers[entry.cardId].slice()
              : null
          };
          markSeen(entry.deckId, entry.cardId);
          recordCardSpeaker(entry.cardId, entry.speaker);
        }
        entry.dealt = true;
        if (session) session.dealtCardCount = (session.dealtCardCount || 0) + 1;
        if (rigMatch) recordRigFired(rigMatch.rig.id);
        clearFocusCooldownsForSpeaker(entry.speaker, cooldownKeysBeforeTurn);
      }
      syncGuidedSession();
      saveState();
    }
  }

  function lockInTodChoice(choice) {
    const item = getCurrentQueueItem();
    if (!item || item.deckId !== "d08" || item.todChoice) return;
    ensureSessionRigState(session);
    if (!item.speaker) item.speaker = drawSpeakerForCard(item);
    const cooldownKeysBeforeTurn = !item.dealt ? snapshotActiveCooldownKeysForSpeaker(item.speaker) : [];

    const { card, rig } = drawTodCardForChoice(choice, item);
    const rigOverride = rig ? buildRigOverride(rig, item.speaker) : {};
    const res = resolvePromptForCard(card.text || "", item.speaker, rigOverride);

    item.cardId = card.id;
    item.source = card.source || "BASE";
    item.isAdult = !!card.adult;
    item.digKey = card.digKey || null;
    item.rigId = rig ? rig.id : null;
    item.todChoice = choice;
    item.resolvedHtml = res.html;
    item.resolvedPlain = res.plain;
    item.targetName = res.target;

    if (!item.dealt) {
      if (item.cardId) {
        markSeen("d08", item.cardId);
        recordCardSpeaker(item.cardId, item.speaker);
      }
      item.dealt = true;
      if (session) session.dealtCardCount = (session.dealtCardCount || 0) + 1;
      if (rig) recordRigFired(rig.id);
      clearFocusCooldownsForSpeaker(item.speaker, cooldownKeysBeforeTurn);
    }

    pendingDealAnim = "next";
    syncGuidedSession();
    saveState();
    renderCardStage(item);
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

    advanceMaxCursorIfNeeded();

    if (item.kind === "intro") { renderIntroStage(item); return; }
    if (item.kind === "milestone") { renderMilestoneStage(item); return; }
    if (item.kind === "gate") { renderGateStage(item); return; }
    if (item.kind === "final") { renderFinalStage(item, false); return; }

    dealCardEntryIfNeeded(item, false);

    if (item.deckId === "d08" && !item.todChoice) {
      renderTodStage(item);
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
    else if (stageMode === "gate") $("nextBtn").innerHTML = item && item.isPreFinal ? `THE KEEPSAKE &rarr;` : `NEXT LEVEL &rarr;`;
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
        brief: "On your turn, lock in a secret answer while everyone else guesses out loud. Nail it for +1 point, or face the stakes."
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
      ? "Stay for another round, or move on to The Keepsake."
      : `Stay for another round, or move on to Level ${item.nextLevel}.`;

    $("gateAddRoundBtn").textContent = "+1 MORE ROUND";
    $("gateAdvanceBtn").innerHTML = item.isPreFinal
      ? `DRAW THE KEEPSAKE &rarr;`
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

  function pickRandomSwapToll() {
    const pool = SWAP_TOLLS.filter(t => t.id !== state.lastSwapTollId);
    const activePool = pool.length > 0 ? pool : SWAP_TOLLS;
    const picked = activePool[Math.floor(Math.random() * activePool.length)];
    return { id: picked.id, title: picked.title, text: picked.text };
  }

  function advanceMaxCursorIfNeeded() {
    if (!session) return;
    const prevMax = typeof session.maxCursor === "number" ? session.maxCursor : 0;
    if (session.cursor > prevMax) {
      if (Array.isArray(session.queue)) {
        const limit = Math.min(session.cursor, session.queue.length);
        for (let i = prevMax; i < limit; i++) {
          if (session.queue[i] && session.queue[i].kind === "card") {
            clearEntryPreDealSnapshots(session.queue[i]);
          }
        }
      }
      session.maxCursor = session.cursor;
    }
  }

  function isCurrentCardPastTurn() {
    if (!session || !Array.isArray(session.queue)) return false;
    if (typeof session.maxCursor === "number" && session.cursor < session.maxCursor) return true;
    for (let i = session.cursor + 1; i < session.queue.length; i++) {
      const q = session.queue[i];
      if (q && q.kind === "card" && (q.dealt || !!q.speaker)) return true;
    }
    return false;
  }

  function isCardSwapAllowedForEntry(entry) {
    if (!entry || entry.kind !== "card" || !entry.cardId) return false;
    if (entry.deckId === "d08") return false; // No swaps at all for Truth or Dare
    if (entry.deckId === "d11") return false; // Table Vote: group vote, not a solo turn
    if (entry.deckId === "d09" && entry.mindState && entry.mindState.beat >= 2) return false; // Mind Reader: locked after secret is set
    if (isCurrentCardPastTurn()) return false; // Locked on past turns after swiping back
    return true;
  }

  function buildSwapTollBannerHtml(swapToll) {
    if (!swapToll || !swapToll.title || !swapToll.text) return "";
    const swapIcon12 = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"></path><path d="M20 7H4"></path><path d="M8 21l-4-4 4-4"></path><path d="M4 17h16"></path></svg>`;
    return `<div class="swap-toll-box" role="status"><div class="swap-toll-label">${swapIcon12}SWAP TOLL &bull; ${esc(swapToll.title.toUpperCase())}</div><div class="swap-toll-text">${esc(swapToll.text)}</div></div>`;
  }

  function renderTodStage(item) {
    const todBadge = $("todDeckBadge");
    if (todBadge) todBadge.textContent = state.todAdultEnabled ? "TRUTH OR DARE \u2022 18+ ON" : "TRUTH OR DARE";
    const todFootLeft = $("todFootLeft");
    if (todFootLeft) todFootLeft.textContent = state.todAdultEnabled ? "AFTER DARK \u2022 18+ MIXED IN" : "NO CHICKENING OUT";
    const todFootRight = $("todFootRight");
    if (todFootRight) todFootRight.textContent = item && item.arcCardIndex ? `CARD ${item.arcCardIndex}` : `CARD ${(session ? session.cursor : 0) + 1}`;
    const todTollMount = $("todSwapTollMount");
    if (todTollMount) todTollMount.innerHTML = buildSwapTollBannerHtml(item && item.swapToll);
    setStage("tod");
  }

  function findSwapReplacementCandidate(entry) {
    if (!session || !entry || !entry.cardId) return null;
    const allowTodTarget = !!(session.mode === "arc" && entry.isWildcard && entry.deckId !== "d08");
    const scopeDeckIds = getScopeDeckIdsForEntry(entry, { includeTod: allowTodTarget });
    // When swapping a wildcard card, avoid turning a solo prompt into a group Table Vote unless no other choice exists
    const allowTableVote = entry.deckId === "d11";
    const filteredDeckIds = allowTableVote
      ? scopeDeckIds
      : scopeDeckIds.filter(id => id !== "d11");
    const candidateDeckIds = filteredDeckIds.length > 0 ? filteredDeckIds : scopeDeckIds;
    if (candidateDeckIds.length === 0) return null;

    const reservedRigs = getReservedRigCardIds(session);
    const usedInQueue = new Set(
      (Array.isArray(session.queue) ? session.queue : [])
        .filter(q => q && q.kind === "card" && q.cardId)
        .map(q => q.cardId)
    );

    const speaker = entry.speaker || "";
    const notSkipped = c => !speaker || !hasSpeakerSkippedCard(c.id, speaker);
    const notAnswered = c => !speaker || !hasSpeakerAnsweredCard(c.id, speaker);

    // Build per-deck candidate buckets so Truth or Dare (94-128 prompts) gets fair deck-level odds alongside 32-card decks
    const includesTod = candidateDeckIds.includes("d08");
    const nonTodDeckIds = candidateDeckIds.filter(id => id !== "d08");
    const cardsByDeck = {};
    const allNonTod = [];
    nonTodDeckIds.forEach(did => {
      const list = getDeckCards(did).filter(card => card && card.id && card.id !== entry.cardId);
      cardsByDeck[did] = list;
      allNonTod.push(...list);
    });
    const todCards = includesTod
      ? getDeckCards("d08").filter(card => card && card.id)
      : [];
    const todTruths = todCards.filter(c => c.todType === "truth");
    const todDares = todCards.filter(c => c.todType === "dare");
    const todBothSidesPass = pred =>
      todCards.length > 0 &&
      (todTruths.length === 0 || todTruths.some(pred)) &&
      (todDares.length === 0 || todDares.some(pred));

    const tierPredicates = [
      c => !usedInQueue.has(c.id) && !reservedRigs.has(c.id) && !getSeenSet(c.deckId).has(c.id) && notSkipped(c) && notAnswered(c),
      c => !usedInQueue.has(c.id) && !reservedRigs.has(c.id) && notSkipped(c) && notAnswered(c),
      c => !usedInQueue.has(c.id) && !reservedRigs.has(c.id) && notSkipped(c)
    ];

    if (includesTod) {
      for (let t = 0; t < tierPredicates.length; t++) {
        const pred = tierPredicates[t];
        const eligibleDecks = [];
        nonTodDeckIds.forEach(did => {
          const matches = (cardsByDeck[did] || []).filter(pred);
          if (matches.length > 0) eligibleDecks.push({ did, matches });
        });
        if (todBothSidesPass(pred)) {
          eligibleDecks.push({ did: "d08", matches: null });
        }
        if (eligibleDecks.length > 0) {
          const chosen = eligibleDecks[Math.floor(Math.random() * eligibleDecks.length)];
          if (chosen.did === "d08") {
            return { card: makeTodSlotCard(), swapQueueIdx: -1, isTodSlot: true };
          }
          const pickedCard = t === 0
            ? chosen.matches[Math.floor(Math.random() * chosen.matches.length)]
            : efraimidisSpirakisOrder(chosen.matches)[0];
          return { card: pickedCard, swapQueueIdx: -1, isTodSlot: false };
        }
      }
    } else {
      for (let t = 0; t < tierPredicates.length; t++) {
        const matches = allNonTod.filter(tierPredicates[t]);
        if (matches.length > 0) {
          const pickedCard = t === 0
            ? matches[Math.floor(Math.random() * matches.length)]
            : efraimidisSpirakisOrder(matches)[0];
          return { card: pickedCard, swapQueueIdx: -1, isTodSlot: false };
        }
      }
    }

    // 4. Upcoming undealt slot in the same scope (swap payloads so skipped card stays available for others)
    if (Array.isArray(session.queue)) {
      const queueCands = [];
      for (let i = session.cursor + 1; i < session.queue.length; i++) {
        const q = session.queue[i];
        if (!q || q.kind !== "card" || q.dealt) continue;
        if (!allowTableVote && q.deckId === "d11") continue;
        if (q.rigId) continue;
        if (session.mode === "arc") {
          if (!!q.isWildcard !== !!entry.isWildcard) continue;
          if (!entry.isWildcard && q.level !== entry.level) continue;
        }
        if (q.deckId === "d08") {
          if (includesTod && !q.todChoice && todBothSidesPass(notSkipped)) {
            queueCands.push({ idx: i, card: makeTodSlotCard(), isTodSlot: true });
          }
          continue;
        }
        if (!q.cardId || q.cardId === entry.cardId || reservedRigs.has(q.cardId)) continue;
        const candFound = findCardById(q.cardId);
        if (!candFound || !notSkipped(candFound.card)) continue;
        queueCands.push({ idx: i, card: candFound.card, isTodSlot: false });
      }
      if (queueCands.length > 0) {
        const freshQ = queueCands.filter(x => x.isTodSlot || notAnswered(x.card));
        const pickPool = freshQ.length > 0 ? freshQ : queueCands;
        const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
        return { card: chosen.card, swapQueueIdx: chosen.idx, isTodSlot: !!chosen.isTodSlot };
      }
    }

    // 5. Tiny-deck fallback: any unqueued card != current card (or Truth or Dare slot if enabled)
    const fallbackDecks = [];
    const tier5 = allNonTod.filter(c => !usedInQueue.has(c.id) && !reservedRigs.has(c.id));
    const tier6 = allNonTod.filter(c => !usedInQueue.has(c.id));
    if (tier5.length > 0) fallbackDecks.push({ isTodSlot: false, matches: tier5 });
    else if (tier6.length > 0) fallbackDecks.push({ isTodSlot: false, matches: tier6 });
    if (includesTod && todCards.length > 0) fallbackDecks.push({ isTodSlot: true, matches: null });

    if (fallbackDecks.length > 0) {
      const chosen = fallbackDecks[Math.floor(Math.random() * fallbackDecks.length)];
      if (chosen.isTodSlot) {
        return { card: makeTodSlotCard(), swapQueueIdx: -1, isTodSlot: true };
      }
      return { card: chosen.matches[Math.floor(Math.random() * chosen.matches.length)], swapQueueIdx: -1, isTodSlot: false };
    }
    return null;
  }

  function doesSwapIncurToll(entry) {
    if (!session || !entry) return true;
    // Wildcards inside Classic Arc swap free (no Swap Toll); regular Arc cards and all standalone decks incur a Swap Toll
    if (session.mode === "arc" && entry.isWildcard) return false;
    return true;
  }

  function ensureSessionSwapUsage(targetSession = session) {
    if (!targetSession) return {};
    if (!targetSession.swapUsage || typeof targetSession.swapUsage !== "object" || Array.isArray(targetSession.swapUsage)) {
      targetSession.swapUsage = {};
    }
    return targetSession.swapUsage;
  }

  function isEntryAfterFinalInQueue(entry) {
    if (!session || !Array.isArray(session.queue) || !entry) return false;
    const finalIdx = session.queue.findIndex(q => q && q.kind === "final");
    if (finalIdx === -1) return false;
    const idx = session.queue.indexOf(entry);
    return idx > finalIdx;
  }

  function getSwapBucketForEntry(entry) {
    if (!session || !entry) return { key: "standalone", label: "this deck" };
    if (session.mode === "arc") {
      if (entry.isAfterHours || entry.isEncoreRound || isEntryAfterFinalInQueue(entry)) {
        return { key: "AH", label: "After Hours" };
      }
      const lvl = entry.level || 1;
      return { key: `L${lvl}`, label: `Level ${lvl}` };
    }
    return {
      key: "standalone",
      label: session.levelId ? `Level ${session.levelId}` : "this deck"
    };
  }

  function getSwapSpeakerKey(entry) {
    const key = normalizeSpeakerKey(entry && entry.speaker);
    return key || "__table__";
  }

  function getSwapsUsedForEntry(entry) {
    if (!session || !entry) return 0;
    const usage = ensureSessionSwapUsage(session);
    const bucket = getSwapBucketForEntry(entry);
    const spKey = getSwapSpeakerKey(entry);
    const map = usage[bucket.key];
    return (map && typeof map === "object") ? Math.max(0, Number(map[spKey]) || 0) : 0;
  }

  function getSwapsRemainingForEntry(entry) {
    const lim = [0, 1, 2, 3, 5].includes(Number(state.swapsPerLevel)) ? Number(state.swapsPerLevel) : 1;
    if (lim === 0) return Infinity;
    return Math.max(0, lim - getSwapsUsedForEntry(entry));
  }

  function recordSwapUsedForEntry(entry) {
    if (!session || !entry) return;
    const usage = ensureSessionSwapUsage(session);
    const bucket = getSwapBucketForEntry(entry);
    const spKey = getSwapSpeakerKey(entry);
    if (!usage[bucket.key] || typeof usage[bucket.key] !== "object") usage[bucket.key] = {};
    usage[bucket.key][spKey] = (Number(usage[bucket.key][spKey]) || 0) + 1;
  }

  function syncCardSwapButton(entry) {
    const btn = $("cardSwapBtn");
    const label = $("cardSwapBtnLabel");
    if (!btn || !label) return;
    if (entry && entry.deckId === "d08") {
      setVis("cardSwapBtn", false);
      btn.disabled = true;
      btn.classList.remove("swapped", "limit-hit");
      return;
    }
    if (entry && entry.swapped) {
      setVis("cardSwapBtn", true);
      btn.disabled = true;
      btn.classList.add("swapped");
      btn.classList.remove("limit-hit");
      label.textContent = "Swapped";
      btn.setAttribute("aria-label", "Swap already used this turn");
      return;
    }
    if (!isCardSwapAllowedForEntry(entry)) {
      setVis("cardSwapBtn", false);
      btn.disabled = true;
      btn.classList.remove("swapped", "limit-hit");
      return;
    }
    const hasReplacement = !!findSwapReplacementCandidate(entry);
    if (!hasReplacement) {
      setVis("cardSwapBtn", false);
      btn.disabled = true;
      btn.classList.remove("swapped", "limit-hit");
      return;
    }
    const remaining = getSwapsRemainingForEntry(entry);
    if (remaining <= 0) {
      const bucket = getSwapBucketForEntry(entry);
      setVis("cardSwapBtn", true);
      btn.disabled = true;
      btn.classList.add("swapped", "limit-hit");
      label.textContent = "0 Left";
      btn.setAttribute("aria-label", `No swaps left for ${bucket.label}`);
      return;
    }
    setVis("cardSwapBtn", true);
    btn.disabled = false;
    btn.classList.remove("swapped", "limit-hit");
    label.textContent = "Swap";
    btn.setAttribute("aria-label", doesSwapIncurToll(entry) ? "Swap card for a random Swap Toll" : "Swap wildcard");
  }

  function executeSwapForEntry(entry) {
    if (!session || !isCardSwapAllowedForEntry(entry) || entry.swapped) return;
    if (getSwapsRemainingForEntry(entry) <= 0) {
      const bucket = getSwapBucketForEntry(entry);
      const who = entry.speaker ? `${entry.speaker} has` : "You have";
      toast(`${who} no swaps left for ${bucket.label}`);
      return;
    }
    const picked = findSwapReplacementCandidate(entry);
    if (!picked || !picked.card) {
      toast("No other card available to swap in this deck");
      return;
    }

    const oldCard = {
      cardId: entry.cardId,
      deckId: entry.deckId,
      source: entry.source,
      digKey: entry.digKey,
      isAdult: !!entry.isAdult
    };
    const newCard = picked.card;
    const speaker = entry.speaker || "";

    // Stop Hot Seat timer if leaving a 30s Hot Seat card
    stopHotSeatTimer();
    hotSeatRemaining = 30;
    hotSeatCardKey = "";

    ensureSessionRigState(session);

    // 1. If the swapped-away card was a Host Rigged card, unrig it completely so it returns as a normal card for others
    const wasRiggedId = entry.rigId || (entry.preDealRigState && entry.preDealRigState.rigId) || null;
    const preRigState = entry.preDealRigState || null;
    if (wasRiggedId) {
      state.riggedCards = (state.riggedCards || []).filter(r => r && r.id !== wasRiggedId);
      session.rigDealtIds = (session.rigDealtIds || []).filter(id => id !== wasRiggedId);
      if (preRigState) {
        if (typeof preRigState.prevLastRigCardTurn === "number") session.lastRigCardTurn = preRigState.prevLastRigCardTurn;
        if (typeof preRigState.prevRigJitter === "number") session.rigJitter = preRigState.prevRigJitter;
      }
    }
    recordCardSkipped(oldCard.cardId, speaker);

    // 2. Restore exact pre-turn seen & repeat-speaker memory (preserves replay history & frees card for other players)
    if (entry.preDealCardMem && entry.preDealCardMem.cardId === oldCard.cardId) {
      if (Array.isArray(entry.preDealCardMem.prevSpeakers) && entry.preDealCardMem.prevSpeakers.length > 0) {
        state.cardSpeakers[oldCard.cardId] = entry.preDealCardMem.prevSpeakers.slice();
      } else {
        delete state.cardSpeakers[oldCard.cardId];
      }
      if (!entry.preDealCardMem.wasSeen) {
        if (oldCard.deckId && Array.isArray(state.seen[oldCard.deckId])) {
          state.seen[oldCard.deckId] = state.seen[oldCard.deckId].filter(id => id !== oldCard.cardId);
        }
      } else if (oldCard.deckId) {
        markSeen(oldCard.deckId, oldCard.cardId);
      }
    } else {
      releaseCardSpeakerAndSeen(oldCard.deckId, oldCard.cardId, speaker);
    }

    // 3. Return the skipped (now unrigged) card back into play for another player
    if (picked.swapQueueIdx >= 0 && session.queue[picked.swapQueueIdx]) {
      const q = session.queue[picked.swapQueueIdx];
      q.cardId = oldCard.cardId;
      q.deckId = oldCard.deckId;
      q.source = oldCard.source;
      q.digKey = oldCard.digKey;
      q.isAdult = oldCard.isAdult;
      q.rigId = null;
      q.todChoice = null;
    } else if (wasRiggedId && oldCard.cardId) {
      const alreadyQueued = session.queue.some((item, idx) => idx !== session.cursor && item && item.kind === "card" && item.cardId === oldCard.cardId);
      if (!alreadyQueued) {
        if (session.mode === "standalone") {
          const oldFound = findCardById(oldCard.cardId);
          if (oldFound) {
            session.queue.push(createCardQueueEntry(oldFound.card, oldFound.deck.level || null, null, false, null, false));
            renumberArcCardIndices(session.queue);
          }
        } else if (session.mode === "arc") {
          // Place the unrigged card into a random upcoming matching-scope slot so another player can actually draw it later in this Arc
          const slotCandidates = [];
          for (let i = session.cursor + 1; i < session.queue.length; i++) {
            const q = session.queue[i];
            if (!q || q.kind !== "card" || q.dealt || q.rigId || q.isBonusAiCard) continue;
            if (q.deckId === "d08" || q.deckId === "d11") continue;
            if (!!q.isWildcard !== !!entry.isWildcard) continue;
            if (!entry.isWildcard && q.level !== entry.level) continue;
            slotCandidates.push(i);
          }
          if (slotCandidates.length > 0) {
            const targetIdx = slotCandidates[Math.floor(Math.random() * slotCandidates.length)];
            const q = session.queue[targetIdx];
            q.cardId = oldCard.cardId;
            q.deckId = oldCard.deckId;
            q.source = oldCard.source;
            q.digKey = oldCard.digKey;
            q.isAdult = oldCard.isAdult;
            q.rigId = null;
            q.todChoice = null;
          }
        }
      }
    }

    // 4. Roll back Focus Pair memory to pre-turn state before resolving the replacement card
    const preCooldownKeys = Array.isArray(entry.preDealCooldownKeys) ? entry.preDealCooldownKeys.slice() : null;
    if (entry.preDealFocusMem && typeof entry.preDealFocusMem === "object") {
      const activePairKeys = new Set((state.focusPairs || []).map(([a, b]) => canonicalPairKey(a, b)));
      Object.keys(entry.preDealFocusMem).forEach(k => {
        if (!activePairKeys.has(k)) return;
        const m = entry.preDealFocusMem[k];
        if (!m || typeof m !== "object") return;
        state.focusPairMemory[k] = {
          owedSpeaker: m.owedSpeaker || null,
          cooldownTargets: Array.isArray(m.cooldownTargets) ? m.cooldownTargets.slice() : [],
          lastABFirst: m.lastABFirst || null
        };
      });
      Object.keys(state.focusPairMemory || {}).forEach(k => {
        if (activePairKeys.has(k) && !Object.prototype.hasOwnProperty.call(entry.preDealFocusMem, k)) {
          delete state.focusPairMemory[k];
        }
      });
    }
    if (entry.preDealFocusStats && typeof entry.preDealFocusStats === "object") {
      const activePairKeys = new Set((state.focusPairs || []).map(([a, b]) => canonicalPairKey(a, b)));
      Object.keys(entry.preDealFocusStats).forEach(k => {
        if (!activePairKeys.has(k)) return;
        const s = entry.preDealFocusStats[k];
        if (!s || typeof s !== "object") return;
        state.focusPairStats[k] = {
          boosts: Math.max(0, Number(s.boosts) || 0),
          matches: Math.max(0, Number(s.matches) || 0)
        };
      });
      Object.keys(state.focusPairStats || {}).forEach(k => {
        if (activePairKeys.has(k) && !Object.prototype.hasOwnProperty.call(entry.preDealFocusStats, k)) {
          delete state.focusPairStats[k];
        }
      });
    }

    // 5. Assign Swap Toll only on regular Arc cards & standalone decks (Arc wildcards swap free)
    const incurToll = doesSwapIncurToll(entry);
    const toll = incurToll ? pickRandomSwapToll() : null;
    entry.swapped = true;
    entry.swapToll = toll;
    if (toll) state.lastSwapTollId = toll.id;
    recordSwapUsedForEntry(entry);

    // 6. Install blind replacement card & clear card-specific transient state
    entry.rigId = null;
    entry.todChoice = null;
    entry.digPrompt = "";
    entry.digSource = "";
    entry.curatedDigShown = false;
    entry.mindState = null;
    entry.voteState = null;
    clearEntryPreDealSnapshots(entry);

    if (picked.isTodSlot || newCard.deckId === "d08") {
      // Wildcard swapped into Truth or Dare chooser — lockInTodChoice() finishes dealing, seen/speaker marks, and cooldown clear
      entry.cardId = null;
      entry.deckId = "d08";
      entry.source = "BASE";
      entry.digKey = null;
      entry.isAdult = false;
      entry.resolvedHtml = "";
      entry.resolvedPlain = "";
      entry.resolvedTruthHtml = "";
      entry.resolvedTruthPlain = "";
      entry.resolvedDareHtml = "";
      entry.resolvedDarePlain = "";
      entry.targetName = "";
      entry.dealt = false;
      session.dealtCardCount = Math.max(0, (session.dealtCardCount || 0) - 1);

      pendingDealAnim = "next";
      syncGuidedSession();
      saveState();
      if (wasRiggedId && hostUnlocked) renderHostFocusPanel();
      renderTodStage(entry);
      toast(toll ? `Truth or Dare! Swap Toll: ${toll.title}` : "Swapped to Truth or Dare!");
      return;
    }

    entry.cardId = newCard.id;
    entry.deckId = newCard.deckId;
    entry.source = newCard.source || "BASE";
    entry.digKey = newCard.digKey || null;
    entry.isAdult = !!newCard.adult;

    const res = resolvePromptForCard(newCard.text || "", speaker);
    entry.resolvedHtml = res.html;
    entry.resolvedPlain = res.plain;
    entry.targetName = res.target;
    if (preCooldownKeys && preCooldownKeys.length > 0) {
      clearFocusCooldownsForSpeaker(speaker, preCooldownKeys);
    }

    if (entry.deckId === "d09") {
      entry.mindState = {
        beat: 1, secret: "", showSecret: false, result: null, scorer: "", stake: "",
        target: getMindReaderTargetForCard(newCard.text || "", entry)
      };
    }

    markSeen(entry.deckId, entry.cardId);
    recordCardSpeaker(entry.cardId, speaker);

    pendingDealAnim = "next";
    syncGuidedSession();
    saveState();
    if (wasRiggedId && hostUnlocked) renderHostFocusPanel();
    renderPlayChrome();
    renderCardStage(entry);
    toast(toll ? `Swap Toll: ${toll.title}` : "Wildcard swapped (no toll)");
  }

  function promptSwapCurrentCard() {
    const entry = getCurrentQueueItem();
    if (!entry || !isCardSwapAllowedForEntry(entry) || entry.swapped) return;
    const bucket = getSwapBucketForEntry(entry);
    const remaining = getSwapsRemainingForEntry(entry);
    if (remaining <= 0) {
      const who = entry.speaker ? `${entry.speaker} has` : "You have";
      toast(`${who} no swaps left for ${bucket.label}`);
      return;
    }
    if (!findSwapReplacementCandidate(entry)) {
      toast("No other card available to swap in this deck");
      return;
    }
    const canHitTod = !!(session && session.mode === "arc" && entry.isWildcard && getEffectiveWildcards().includes("d08"));
    const scopeLabel = session && session.mode === "arc"
      ? (entry.isWildcard
        ? (canHitTod ? "this wildcard pool (can land on Truth or Dare)" : "this wildcard pool")
        : `Level ${entry.level || 1}`)
      : "this deck";
    const lim = [0, 1, 2, 3, 5].includes(Number(state.swapsPerLevel)) ? Number(state.swapsPerLevel) : 1;
    const quotaPrefix = lim > 0
      ? `${entry.speaker ? `${entry.speaker} has` : "You have"} ${remaining} of ${lim} ${lim === 1 ? "swap" : "swaps"} left for ${bucket.label}. `
      : "";
    const incurToll = doesSwapIncurToll(entry);
    openConfirm({
      title: incurToll ? "Swap This Card?" : "Swap Wildcard?",
      message: incurToll
        ? `${quotaPrefix}Draws a blind replacement from ${scopeLabel} and assigns a random Swap Toll punishment. The skipped card stays in the deck for other players.`
        : `${quotaPrefix}Draws a free blind replacement from ${scopeLabel} with no Swap Toll. The skipped card stays in the deck for other players.`,
      cancelLabel: "Keep Card",
      confirmLabel: incurToll ? "Accept Toll & Swap" : "Swap Card",
      onConfirm: () => executeSwapForEntry(entry)
    });
  }

  function renderCardStage(entry, { preserveTimer = false } = {}) {
    const deck = getDeck(entry.deckId);
    const badge = $("cardDeckBadge");
    badge.textContent = (entry.deckId === "d08" && entry.isAdult) ? `${deck.title.toUpperCase()} \u2022 18+` : deck.title.toUpperCase();
    badge.classList.toggle("wildcard-badge", !!entry.isWildcard || !!entry.isAdult);

    const isStarred = state.starredIds.includes(entry.cardId);
    $("cardStarBtn").innerHTML = isStarred
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.6l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.49l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.6z"></path></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.6l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.49l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.6z"></path></svg>';
    $("cardStarBtn").classList.toggle("starred", isStarred);

    const showSrc = entry.source && entry.source !== "BASE";
    setVis("cardSourceBadge", showSrc);
    if (showSrc) $("cardSourceBadge").textContent = entry.source;

    syncCardSwapButton(entry);

    const tollMount = $("cardSwapTollMount");
    if (tollMount) {
      tollMount.innerHTML = buildSwapTollBannerHtml(entry.swapToll);
    }

    if (entry.deckId === "d08") {
      setVis("cardSubTag", true);
      $("cardSubTag").textContent = entry.todChoice === "dare" ? "LOCKED IN: DARE" : "LOCKED IN: TRUTH";
      const legacyHtml = entry.todChoice === "dare" ? entry.resolvedDareHtml : entry.resolvedTruthHtml;
      $("cardPromptText").innerHTML = entry.resolvedHtml || legacyHtml || "";
    } else {
      setVis("cardSubTag", false);
      $("cardPromptText").innerHTML = entry.resolvedHtml;
    }

    const diveLabel = String(entry.digSource || "DIVE DEEPER").replace(/DIG DEEPER/gi, "DIVE DEEPER");
    $("cardDigMount").innerHTML = entry.digPrompt
      ? `<div class="dig-reveal-box"><div class="dig-reveal-label">&#9670; ${esc(diveLabel)}</div><div class="dig-reveal-text">${esc(decodeHtmlEntities(entry.digPrompt))}</div></div>`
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
          ms.secret = val; ms.showSecret = false; ms.beat = 2; syncGuidedSession(); renderPlayChrome(); syncCardSwapButton(entry); renderCardWidget(entry);
        });
        on("mindSecretInput", "keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("mindLockBtn").click(); } });
      } else if (ms.beat === 2) {
        mount.innerHTML = `<div class="interactive-zone" style="text-align:center;"><div class="micro" style="color:var(--accent);">&#128274; SECRET LOCKED &bull; MAKE YOUR GUESS OUT LOUD</div><div style="font-size:0.82rem;color:var(--ink-muted);margin:6px 0 10px;">Once everyone else makes their spoken guess, reveal the answer!</div><button id="mindRevealBtn" type="button" class="btn-primary btn-full" style="padding:11px 14px;font-size:0.75rem;">Reveal Secret Answer &rarr;</button></div>`;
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
  function syncUpcomingArcRoundSizes() {
    const active = getActivePlayers();
    if (active.length < 2) return;
    const targetLap = getTurnLapSize(active.length);

    const targets = [];
    if (session && session.mode === "arc" && Array.isArray(session.queue)) targets.push(session);
    if (state.guidedSession && state.guidedSession.active && Array.isArray(state.guidedSession.queue)) {
      if (!targets.some(t => t.queue === state.guidedSession.queue)) targets.push(state.guidedSession);
    }

    targets.forEach(obj => {
      const queue = obj.queue;
      const curCursor = typeof obj.cursor === "number" ? obj.cursor : 0;
      const usedIds = new Set(queue.filter(q => q && q.kind === "card" && q.cardId).map(q => q.cardId));
      const reservedRigs = getReservedRigCardIds(obj);
      let changed = false;

      // Scan contiguous regular (level, roundNum) groups from the end backwards so indices stay stable
      const groups = [];
      let i = 0;
      while (i < queue.length) {
        const q = queue[i];
        if (q && q.kind === "card" && !q.isWildcard && !q.isEncoreRound && typeof q.roundNum === "number" && q.level) {
          const lvl = q.level;
          const rNum = q.roundNum;
          let j = i;
          while (
            j + 1 < queue.length &&
            queue[j + 1] &&
            queue[j + 1].kind === "card" &&
            !queue[j + 1].isWildcard &&
            !queue[j + 1].isEncoreRound &&
            queue[j + 1].level === lvl &&
            queue[j + 1].roundNum === rNum
          ) {
            j++;
          }
          groups.push({ start: i, end: j, level: lvl, roundNum: rNum });
          i = j + 1;
        } else {
          i++;
        }
      }

      const isBonusAiEntry = q => !!(q && (q.isBonusAiCard || q.source === "GEMINI AI"));

      for (let g = groups.length - 1; g >= 0; g--) {
        const grp = groups[g];
        const regularIndices = [];
        let hasUndealtRegular = false;
        for (let k = grp.start; k <= grp.end; k++) {
          const item = queue[k];
          if (!item || isBonusAiEntry(item)) continue;
          regularIndices.push(k);
          if (!item.dealt) hasUndealtRegular = true;
        }
        if (!hasUndealtRegular) continue;

        const len = regularIndices.length;
        if (len < targetLap) {
          const need = targetLap - len;
          const levelDeckIds = getLevelDecks(grp.level).map(d => d.id);
          const toInsert = [];
          for (let n = 0; n < need; n++) {
            const excl = new Set([...usedIds, ...reservedRigs]);
            const picked = drawOrderedCardsFromPool(levelDeckIds, 1, excl)[0]
              || drawOrderedCardsFromPool(levelDeckIds, 1, usedIds)[0]
              || drawOrderedCardsFromPool(levelDeckIds, 1, new Set())[0];
            if (picked) {
              usedIds.add(picked.id);
              toInsert.push(createCardQueueEntry(picked, grp.level, null, false, grp.roundNum, false, false));
            }
          }
          if (toInsert.length > 0) {
            queue.splice(grp.end + 1, 0, ...toInsert);
            changed = true;
          }
        } else if (len > targetLap) {
          let excess = len - targetLap;
          for (let ri = regularIndices.length - 1; ri >= 0 && excess > 0; ri--) {
            const k = regularIndices[ri];
            const item = queue[k];
            if (item && !item.dealt && k > curCursor && !item.rigId) {
              queue.splice(k, 1);
              excess--;
              changed = true;
            }
          }
        }
      }

      if (changed) {
        // Re-sync isRoundStart flags cleanly on regular (non-bonus-AI) cards in each (level, roundNum) group
        let prevKey = null;
        for (let k = 0; k < queue.length; k++) {
          const q = queue[k];
          if (q && q.kind === "card" && !q.isWildcard && !q.isEncoreRound && typeof q.roundNum === "number" && q.level) {
            if (isBonusAiEntry(q)) {
              q.isRoundStart = false;
            } else {
              const key = `${q.level}:${q.roundNum}`;
              q.isRoundStart = key !== prevKey;
              prevKey = key;
            }
          } else if (q && q.kind !== "card") {
            prevKey = null;
          }
        }
        renumberArcCardIndices(queue);
      }
    });
  }

  function escapeRegexLiteral(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function replacePlayerNameInHtml(html, oldName, newName) {
    if (!html || !oldName) return html;
    const oldSpan = `<span class="player-hl">${esc(oldName)}</span>`;
    const newSpan = `<span class="player-hl">${esc(newName)}</span>`;
    return String(html).split(oldSpan).join(newSpan);
  }

  function replacePlayerNameInPlain(txt, oldName, newName) {
    if (!txt || !oldName) return txt;
    const re = new RegExp(`(^|[^A-Za-z0-9_])${escapeRegexLiteral(oldName)}(?=[^A-Za-z0-9_]|$)`, "g");
    return String(txt).replace(re, (_, prefix) => `${prefix}${newName}`);
  }

  function renamePlayerAt(idx, rawNewName) {
    if (idx < 0 || idx >= state.players.length) return false;
    const oldName = state.players[idx];
    const newName = String(rawNewName || "").trim();
    if (!newName) {
      toast("Enter a player name");
      return false;
    }
    if (newName === oldName) {
      editingPlayerIdx = null;
      renderPlayersModal();
      return true;
    }
    if (state.players.some((p, i) => i !== idx && p.toLowerCase() === newName.toLowerCase())) {
      toast("That friend is already at the table");
      return false;
    }

    // 1. Roster & sitting out list
    state.players[idx] = newName;
    if (Array.isArray(state.sittingOut)) {
      state.sittingOut = Array.from(new Set(state.sittingOut.map(p => p === oldName ? newName : p)));
    }

    // 2. Focus Pairs & pair memory (preserve owedSpeaker, cooldownTargets, lastABFirst)
    const oldHostKey = hostRigPairKey;
    const remappedMemory = {};
    const oldKeys = Object.keys(state.focusPairMemory || {});
    const oldPairKeyMap = {};

    state.focusPairs = (state.focusPairs || []).map(([a, b]) => {
      const oldPk = canonicalPairKey(a, b);
      const na = a === oldName ? newName : a;
      const nb = b === oldName ? newName : b;
      const newPk = canonicalPairKey(na, nb);
      oldPairKeyMap[oldPk] = newPk;
      if (oldHostKey === oldPk) hostRigPairKey = newPk;
      return [na, nb];
    });

    oldKeys.forEach(k => {
      const mem = state.focusPairMemory[k];
      if (!mem || typeof mem !== "object") return;
      const nk = oldPairKeyMap[k] || k;
      remappedMemory[nk] = {
        owedSpeaker: mem.owedSpeaker === oldName ? newName : (mem.owedSpeaker || null),
        cooldownTargets: Array.isArray(mem.cooldownTargets)
          ? mem.cooldownTargets.map(n => n === oldName ? newName : n)
          : [],
        lastABFirst: mem.lastABFirst === oldName ? newName : (mem.lastABFirst || null)
      };
    });
    state.focusPairMemory = remappedMemory;

    const remappedBiases = {};
    Object.keys(state.focusPairBiases || {}).forEach(k => {
      const nk = oldPairKeyMap[k] || k;
      remappedBiases[nk] = state.focusPairBiases[k];
    });
    state.focusPairBiases = remappedBiases;

    const remappedStats = {};
    Object.keys(state.focusPairStats || {}).forEach(k => {
      const s = state.focusPairStats[k];
      if (!s || typeof s !== "object") return;
      const nk = oldPairKeyMap[k] || k;
      remappedStats[nk] = {
        boosts: Math.max(0, Number(s.boosts) || 0),
        matches: Math.max(0, Number(s.matches) || 0)
      };
    });
    state.focusPairStats = remappedStats;

    // 3. Rigged cards
    if (Array.isArray(state.riggedCards)) {
      state.riggedCards.forEach(rig => {
        if (!rig || !Array.isArray(rig.pair) || rig.pair.length !== 2) return;
        rig.pair = rig.pair.map(n => n === oldName ? newName : n);
        rig.pairKey = canonicalPairKey(rig.pair[0], rig.pair[1]);
        if (rig.recipient === oldName) rig.recipient = newName;
      });
    }
    if (hostRigRecipient === oldName) hostRigRecipient = newName;

    // 4. Repeat-speaker history
    const oldLower = oldName.toLowerCase();
    const newLower = newName.toLowerCase();
    if (state.cardSpeakers && typeof state.cardSpeakers === "object") {
      Object.keys(state.cardSpeakers).forEach(cid => {
        if (!Array.isArray(state.cardSpeakers[cid])) return;
        state.cardSpeakers[cid] = Array.from(new Set(state.cardSpeakers[cid].map(n => n === oldLower ? newLower : n)));
      });
    }
    if (state.skippedCards && typeof state.skippedCards === "object") {
      Object.keys(state.skippedCards).forEach(cid => {
        if (!Array.isArray(state.skippedCards[cid])) return;
        state.skippedCards[cid] = Array.from(new Set(state.skippedCards[cid].map(n => n === oldLower ? newLower : n)));
      });
    }

    // 5. Active session & paused guidedSession (avoid double-mutating shared references)
    const seenQueues = new Set();
    const seenScores = new Set();
    const seenSwapUsage = new Set();
    [session, state.guidedSession].forEach(obj => {
      if (!obj || typeof obj !== "object") return;
      if (obj.mindScores && typeof obj.mindScores === "object" && !seenScores.has(obj.mindScores)) {
        seenScores.add(obj.mindScores);
        if (Object.prototype.hasOwnProperty.call(obj.mindScores, oldName)) {
          obj.mindScores[newName] = (obj.mindScores[newName] || 0) + obj.mindScores[oldName];
          delete obj.mindScores[oldName];
        }
      }
      if (obj.swapUsage && typeof obj.swapUsage === "object" && !seenSwapUsage.has(obj.swapUsage)) {
        seenSwapUsage.add(obj.swapUsage);
        Object.keys(obj.swapUsage).forEach(bKey => {
          const bMap = obj.swapUsage[bKey];
          if (!bMap || typeof bMap !== "object") return;
          if (Object.prototype.hasOwnProperty.call(bMap, oldLower)) {
            bMap[newLower] = (Number(bMap[newLower]) || 0) + (Number(bMap[oldLower]) || 0);
            delete bMap[oldLower];
          }
        });
      }
      if (Array.isArray(obj.queue) && !seenQueues.has(obj.queue)) {
        seenQueues.add(obj.queue);
        obj.queue.forEach(q => {
          if (!q || typeof q !== "object") return;
          if (q.speaker === oldName) q.speaker = newName;
          if (q.targetName === oldName) q.targetName = newName;
          if (typeof q.resolvedHtml === "string") q.resolvedHtml = replacePlayerNameInHtml(q.resolvedHtml, oldName, newName);
          if (typeof q.resolvedTruthHtml === "string") q.resolvedTruthHtml = replacePlayerNameInHtml(q.resolvedTruthHtml, oldName, newName);
          if (typeof q.resolvedDareHtml === "string") q.resolvedDareHtml = replacePlayerNameInHtml(q.resolvedDareHtml, oldName, newName);
          if (typeof q.resolvedPlain === "string") q.resolvedPlain = replacePlayerNameInPlain(q.resolvedPlain, oldName, newName);
          if (typeof q.resolvedTruthPlain === "string") q.resolvedTruthPlain = replacePlayerNameInPlain(q.resolvedTruthPlain, oldName, newName);
          if (typeof q.resolvedDarePlain === "string") q.resolvedDarePlain = replacePlayerNameInPlain(q.resolvedDarePlain, oldName, newName);
          if (typeof q.digPrompt === "string") q.digPrompt = replacePlayerNameInPlain(q.digPrompt, oldName, newName);
          if (q.mindState && typeof q.mindState === "object") {
            if (q.mindState.target === oldName) q.mindState.target = newName;
            if (q.mindState.scorer === oldName) q.mindState.scorer = newName;
          }
          if (q.preDealFocusMem && typeof q.preDealFocusMem === "object") {
            const remappedPreMem = {};
            Object.keys(q.preDealFocusMem).forEach(k => {
              const m = q.preDealFocusMem[k];
              if (!m || typeof m !== "object") return;
              const nk = oldPairKeyMap[k] || k;
              remappedPreMem[nk] = {
                owedSpeaker: m.owedSpeaker === oldName ? newName : (m.owedSpeaker || null),
                cooldownTargets: Array.isArray(m.cooldownTargets)
                  ? m.cooldownTargets.map(n => n === oldName ? newName : n)
                  : [],
                lastABFirst: m.lastABFirst === oldName ? newName : (m.lastABFirst || null)
              };
            });
            q.preDealFocusMem = remappedPreMem;
          }
          if (q.preDealFocusStats && typeof q.preDealFocusStats === "object") {
            const remappedPreStats = {};
            Object.keys(q.preDealFocusStats).forEach(k => {
              const s = q.preDealFocusStats[k];
              if (!s || typeof s !== "object") return;
              const nk = oldPairKeyMap[k] || k;
              remappedPreStats[nk] = {
                boosts: Math.max(0, Number(s.boosts) || 0),
                matches: Math.max(0, Number(s.matches) || 0)
              };
            });
            q.preDealFocusStats = remappedPreStats;
          }
          if (Array.isArray(q.preDealCooldownKeys)) {
            q.preDealCooldownKeys = q.preDealCooldownKeys.map(k => oldPairKeyMap[k] || k);
          }
          if (q.preDealCardMem && Array.isArray(q.preDealCardMem.prevSpeakers)) {
            q.preDealCardMem.prevSpeakers = Array.from(new Set(q.preDealCardMem.prevSpeakers.map(n => n === oldLower ? newLower : n)));
          }
          if (q.voteState && typeof q.voteState === "object") {
            if (q.voteState.counts && Object.prototype.hasOwnProperty.call(q.voteState.counts, oldName)) {
              q.voteState.counts[newName] = (q.voteState.counts[newName] || 0) + q.voteState.counts[oldName];
              delete q.voteState.counts[oldName];
            }
            if (Array.isArray(q.voteState.votersDone)) {
              q.voteState.votersDone = q.voteState.votersDone.map(n => n === oldName ? newName : n);
            }
          }
        });
      }
    });

    pruneFocusPairsAndMemory();
    editingPlayerIdx = null;
    saveState();
    renderPlayersModal();
    renderHome();
    if (hostUnlocked) renderHostFocusPanel();
    if (session) {
      renderPlayChrome();
      const cur = getCurrentQueueItem();
      if (cur && stageMode === "card") renderCardStage(cur, { preserveTimer: true });
      else if (cur && stageMode === "final") renderFinalStage(cur, false);
    }
    toast(`Renamed ${oldName} → ${newName}`);
    return true;
  }

  function movePlayerSeat(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= state.players.length || fromIdx === toIdx) return;
    const [moved] = state.players.splice(fromIdx, 1);
    state.players.splice(toIdx, 0, moved);
    editingPlayerIdx = null;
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
    editingPlayerIdx = null;
    syncUpcomingArcRoundSizes();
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

    syncUpcomingArcRoundSizes();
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

  function syncPlayersNewNightBar() {
    const hasPausedArc = !!(state.guidedSession && state.guidedSession.active);
    const totalSeen = getTotalSeenCardCount();
    const hasActivePlay = !!session;
    const showNewNight = hasPausedArc || totalSeen > 0 || hasActivePlay;
    setVis("newNightBar", showNewNight);
    if (showNewNight && $("newNightSummary")) {
      const parts = [];
      if (hasPausedArc) parts.push("Classic Arc paused");
      if (totalSeen > 0) parts.push(`${totalSeen} ${totalSeen === 1 ? "card" : "cards"} played`);
      if (parts.length === 0 && hasActivePlay) parts.push("Active game session");
      $("newNightSummary").textContent = parts.join(" • ");
    }
  }

  function renderPlayersModal() {
    syncPlayersNewNightBar();
    const list = $("playersModalList");
    if (state.players.length === 0) {
      list.innerHTML = `<div style="text-align:center;color:var(--ink-muted);font-size:0.86rem;padding:24px 8px;">No friends added yet. Add names to personalize prompts, pace full table rounds, and unlock Table Vote.</div>`;
      return;
    }

    const noteHtml = state.players.length >= 2
      ? `<div class="seat-order-note">Round starts at #1 (1 &rarr; 2 &rarr; 3&hellip;) &bull; Tap a name to rename</div>`
      : "";

    const outSet = new Set(state.sittingOut || []);
    const pencilIcon = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
    const rowsHtml = state.players.map((p, idx) => {
      const isOut = outSet.has(p);
      if (editingPlayerIdx === idx) {
        return `
          <div class="seat-row seat-row-editing">
            <span class="seat-num">${idx + 1}</span>
            <form class="seat-rename-form" data-rename-form="${idx}" autocomplete="off">
              <input id="seatRenameInput" type="text" maxlength="24" autocomplete="off" class="field-input seat-rename-input" value="${esc(p)}" aria-label="New name for ${esc(p)}" />
              <button type="submit" class="btn-primary seat-rename-save">Save</button>
              <button type="button" id="seatRenameCancelBtn" class="btn-outline seat-rename-cancel">Cancel</button>
            </form>
          </div>
        `;
      }
      return `
        <div class="seat-row${isOut ? " sitting-out" : ""}">
          <div class="seat-left">
            <span class="seat-num">${idx + 1}</span>
            <button type="button" class="seat-name-btn" data-rename-player="${idx}" aria-label="Rename ${esc(p)}" title="Tap to rename">
              <span class="seat-name">${esc(p)}${isOut ? `<span class="seat-sit-tag">SITTING OUT</span>` : ""}</span>
              <span class="seat-edit-icon">${pencilIcon}</span>
            </button>
          </div>
          <div class="seat-actions">
            <button type="button" class="seat-sit-btn" data-toggle-sit="${esc(p)}">${isOut ? "Rejoin" : "Sit out"}</button>
            <button type="button" class="seat-ctrl-btn" data-move-up="${idx}" aria-label="Move ${esc(p)} up" ${idx === 0 ? "disabled" : ""}>&uarr;</button>
            <button type="button" class="seat-ctrl-btn" data-move-down="${idx}" aria-label="Move ${esc(p)} down" ${idx === state.players.length - 1 ? "disabled" : ""}>&darr;</button>
            <button type="button" class="seat-ctrl-btn remove" data-remove-player="${idx}" aria-label="Remove ${esc(p)}"><svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="3" x2="11" y2="11"></line><line x1="11" y1="3" x2="3" y2="11"></line></svg></button>
          </div>
        </div>
      `;
    }).join("");

    list.innerHTML = `${noteHtml}<div class="seat-list">${rowsHtml}</div>`;

    list.querySelectorAll("[data-rename-player]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingPlayerIdx = Number(btn.getAttribute("data-rename-player"));
        renderPlayersModal();
        const inp = $("seatRenameInput");
        if (inp) { inp.focus(); inp.select(); }
      });
    });
    const renameForm = list.querySelector("[data-rename-form]");
    if (renameForm) {
      renameForm.addEventListener("submit", e => {
        e.preventDefault();
        const idx = Number(renameForm.getAttribute("data-rename-form"));
        const inp = $("seatRenameInput");
        renamePlayerAt(idx, inp ? inp.value : "");
      });
    }
    const cancelBtn = $("seatRenameCancelBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingPlayerIdx = null;
        renderPlayersModal();
      });
    }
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
        rowHtml += `<button type="button" class="wc-row wc-subrow${draftTodAdult ? " on" : ""}" data-wc-tod-adult="1" role="switch" aria-checked="${draftTodAdult}"><span class="wc-info"><span class="wc-name">After Dark <span class="badge-3plus">18+</span></span><span class="wc-sub">Mix in ${adultCount} bolder adult Truth &amp; Dare prompts</span></span><span class="wc-switch" aria-hidden="true"></span></button>`;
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

  let activeCustomInputId = "customPromptInput";

  function syncCustomCardFields() {
    const deckId = $("customDeckSelect").value;
    const deck = getDeck(deckId);
    const isTod = deckId === "d08";
    setVis("customPromptInput", !isTod);
    setVis("customTodWrap", isTod);
    setVis("tokenBlankBtn", deckId === "d10");
    setVis("tokenLocksInBtn", deckId === "d09");
    if (isTod) {
      if (activeCustomInputId !== "customTruthInput" && activeCustomInputId !== "customDareInput") {
        activeCustomInputId = "customTruthInput";
      }
    } else {
      activeCustomInputId = "customPromptInput";
      if ($("customPromptInput")) {
        let ph = "Write a prompt or tap a tag above...";
        if (deck && deck.customPlaceholder) ph = deck.customPlaceholder;
        else if (deckId === "d09") ph = "e.g. Lock in your go-to comfort meal. Can they guess it?";
        else if (deckId === "d10") ph = "e.g. The fastest way to win me over is ______.";
        $("customPromptInput").placeholder = ph;
      }
    }
  }

  function insertCustomPromptToken(rawToken) {
    const isTod = $("customDeckSelect").value === "d08";
    const fallbackId = isTod ? "customTruthInput" : "customPromptInput";
    const targetId = isTod
      ? (activeCustomInputId === "customDareInput" ? "customDareInput" : "customTruthInput")
      : fallbackId;
    const el = $(targetId);
    if (!el) return;

    const val = el.value || "";
    const start = typeof el.selectionStart === "number" ? el.selectionStart : val.length;
    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : val.length;
    const before = val.slice(0, start);
    const after = val.slice(end);

    let token = String(rawToken || "");
    if (token === "[Friend] locks in" && /\[Friend\]\s*$/i.test(before)) {
      token = "locks in";
    }

    const needLeadingSpace = before.length > 0 && !/[\s(\["'“‘]$/.test(before);
    const needTrailingSpace = after.length === 0 || !/^[\s.,!?;:)'"”’]/.test(after);
    const inserted = (needLeadingSpace ? " " : "") + token + (needTrailingSpace ? " " : "");

    el.value = before + inserted + after;
    const nextCaret = before.length + inserted.length;
    el.focus();
    try { el.setSelectionRange(nextCaret, nextCaret); } catch (_) {}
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
    $("starredCountHeader").innerHTML = `STARRED CARDS (<svg class="eyebrow-star" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.49l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.6z"></path></svg>${state.starredIds.length})`;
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
      const todTag = found.card.deckId === "d08" && found.card.todType ? ` • ${found.card.todType.toUpperCase()}` : "";
      const preview = found.card.text || "";
      return `<div class="saved-item-row"><div style="min-width:0;flex:1;"><div class="micro" style="color:var(--accent);">${esc(found.deck.title)}${todTag}</div><div style="font-size:0.8rem;color:var(--ink-primary);margin-top:2px;line-height:1.36;">${esc(preview)}</div></div><button type="button" class="btn-inline-reset" data-unstar="${esc(cid)}">Unstar</button></div>`;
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
        let preview = "";
        let typeTag = "";
        if (d.id === "d08" && item && typeof item === "object") {
          if (item.todType === "truth" || item.todType === "dare") {
            typeTag = ` &bull; ${item.todType.toUpperCase()}`;
            preview = item.text || "";
          } else {
            preview = `Truth: ${item.truth || ""} | Dare: ${item.dare || ""}`;
          }
        } else {
          preview = item && typeof item === "object" ? item.text : String(item);
        }
        const adultTag = (item && item.adult) ? " &bull; 18+" : "";
        rows.push(`<div class="saved-item-row"><div style="min-width:0;flex:1;"><div class="micro" style="color:${labelColor};">${esc(d.title)}${typeTag} &bull; ${sourceLabel}${adultTag}</div><div style="font-size:0.8rem;color:var(--ink-primary);margin-top:2px;line-height:1.35;">${esc(preview)}</div></div><button type="button" class="btn-inline-reset" data-del-saved="${bucketKey}:${d.id}:${idx}">Delete</button></div>`);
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
          pruneFocusPairsAndMemory();
          saveState();
          renderCustomCardsList();
          if (hostUnlocked) renderHostFocusPanel();
          renderHome();
          toast("Card deleted");
        }
      });
    });
  }

  function getCardPlaceholderType(card) {
    const txt = String((card && card.text) || "");
    const hasSingle = /\[Friend\]/i.test(txt);
    const hasPair = /\[Friend A\]/i.test(txt) || /\[Friend B\]/i.test(txt);
    if (hasSingle) return "single";
    if (hasPair) return "pair";
    return "universal";
  }

  function formatRigOptionLabel(card) {
    const prefixes = [];
    if (card.deckId === "d08" && card.todType) prefixes.push(card.todType === "dare" ? "[D]" : "[T]");
    if (card.adult) prefixes.push("[18+]");
    if (card.source && card.source !== "BASE") prefixes.push(card.source === "CUSTOM" ? "[CUSTOM]" : "[AI]");
    const pre = prefixes.length > 0 ? `${prefixes.join(" ")} ` : "";
    const txt = String(card.text || "").replace(/\s+/g, " ").trim();
    const shortTxt = txt.length > 68 ? `${txt.slice(0, 65)}...` : txt;
    return `${pre}${shortTxt}`;
  }

  function getFilteredRigCards(deckId) {
    const cards = getDeckCards(deckId, true);
    const q = (hostRigSearch || "").trim().toLowerCase();
    return cards.filter(c => {
      if (deckId === "d08") {
        if (hostRigTodFilter === "truth" && c.todType !== "truth") return false;
        if (hostRigTodFilter === "dare" && c.todType !== "dare") return false;
        if (hostRigTodFilter === "adult" && !c.adult) return false;
        if (hostRigTodFilter === "custom" && c.source === "BASE") return false;
      } else if (hostRigTodFilter === "custom" && c.source === "BASE") {
        return false;
      }
      if (q) {
        const hay = `${c.text || ""} ${c.todType || ""} ${c.source || ""} ${c.adult ? "18+ adult" : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getSelectedHostRigPair() {
    if (!state.focusPairs || state.focusPairs.length === 0) return null;
    const match = state.focusPairs.find(([a, b]) => canonicalPairKey(a, b) === hostRigPairKey);
    if (match) return match;
    hostRigPairKey = canonicalPairKey(state.focusPairs[0][0], state.focusPairs[0][1]);
    return state.focusPairs[0];
  }

  function buildRigTargetSummary(rig, card) {
    const [a, b] = rig.pair;
    const phType = getCardPlaceholderType(card);
    if (rig.recipient === "pair_both") {
      return `Table \u2192 ${a} & ${b}`;
    }
    if (rig.recipient === "either") {
      return phType === "single" ? `Either (${a} \u2194 ${b})` : `${a} or ${b}'s turn`;
    }
    const partner = rig.recipient === a ? b : a;
    if (phType === "single") return `${rig.recipient} \u2192 ${partner}`;
    if (phType === "pair") return `${rig.recipient}'s turn (incl. ${partner})`;
    return `${rig.recipient}'s turn`;
  }

  function syncHostRigCardSelectionUI() {
    const cardSel = $("rigCardSelect");
    const previewEl = $("rigCardPreview");
    const recipRow = $("rigRecipientRow");
    const recipHint = $("rigRecipientHint");
    const addBtn = $("addRigCardBtn");
    const pair = getSelectedHostRigPair();
    if (!cardSel || !pair) return;

    const filtered = getFilteredRigCards(hostRigDeckId);
    if (filtered.length === 0) {
      cardSel.innerHTML = `<option value="">No matching cards</option>`;
      hostRigCardId = "";
      if (previewEl) previewEl.textContent = "Try clearing the search or filter above.";
      if (addBtn) addBtn.disabled = true;
      if (recipHint) recipHint.textContent = "";
      return;
    }

    cardSel.innerHTML = filtered.map(c => `<option value="${esc(c.id)}">${esc(formatRigOptionLabel(c))}</option>`).join("");
    if (!filtered.some(c => c.id === hostRigCardId)) {
      hostRigCardId = filtered[0].id;
    }
    cardSel.value = hostRigCardId;
    if (addBtn) addBtn.disabled = false;

    const selectedCard = filtered.find(c => c.id === hostRigCardId) || filtered[0];
    if (previewEl) {
      const badges = [];
      if (selectedCard.deckId === "d08" && selectedCard.todType) badges.push(selectedCard.todType.toUpperCase());
      if (selectedCard.adult) badges.push("18+");
      if (selectedCard.source && selectedCard.source !== "BASE") badges.push(selectedCard.source);
      const head = badges.length > 0 ? `<div class="micro" style="color:var(--accent);margin-bottom:3px;">${esc(badges.join(" \u2022 "))}</div>` : "";
      previewEl.innerHTML = `${head}<div>${esc(selectedCard.text)}</div>`;
    }

    const [pA, pB] = pair;
    const phType = getCardPlaceholderType(selectedCard);
    const firstOptVal = phType === "pair" ? "pair_both" : "either";
    const firstOptTitle = phType === "pair" ? "About Pair" : "Either";
    const firstOptSub = phType === "pair" ? "Other asks" : `${pA} / ${pB}`;

    const validRecips = [firstOptVal, pA, pB];
    if (!validRecips.includes(hostRigRecipient)) hostRigRecipient = firstOptVal;

    if (recipRow) {
      recipRow.innerHTML = `
        <button type="button" class="seg-btn${hostRigRecipient === firstOptVal ? " active" : ""}" data-rig-recip="${esc(firstOptVal)}"><span>${esc(firstOptTitle)}</span><small>${esc(firstOptSub)}</small></button>
        <button type="button" class="seg-btn${hostRigRecipient === pA ? " active" : ""}" data-rig-recip="${esc(pA)}"><span>${esc(pA)}</span><small>${phType === "single" ? `\u2192 ${esc(pB)}` : "Gets card"}</small></button>
        <button type="button" class="seg-btn${hostRigRecipient === pB ? " active" : ""}" data-rig-recip="${esc(pB)}"><span>${esc(pB)}</span><small>${phType === "single" ? `\u2192 ${esc(pA)}` : "Gets card"}</small></button>
      `;
      recipRow.querySelectorAll("[data-rig-recip]").forEach(btn => {
        btn.addEventListener("click", () => {
          hostRigRecipient = btn.getAttribute("data-rig-recip");
          syncHostRigCardSelectionUI();
        });
      });
    }

    if (recipHint) {
      const todNote = selectedCard.deckId === "d08"
        ? ` when they pick ${selectedCard.todType === "dare" ? "Dare" : "Truth"}`
        : "";
      if (hostRigRecipient === "pair_both") {
        recipHint.textContent = `Dealt to another player at the table${todNote} \u2022 locks [Friend A]/[Friend B] to ${pA} & ${pB}.`;
      } else if (hostRigRecipient === "either") {
        recipHint.textContent = phType === "single"
          ? `Dealt on ${pA} or ${pB}'s turn${todNote} \u2022 locks [Friend] 100% to their partner.`
          : `Dealt on whichever of ${pA} or ${pB} comes up first${todNote}.`;
      } else {
        const partner = hostRigRecipient === pA ? pB : pA;
        recipHint.textContent = phType === "single"
          ? `Dealt specifically on ${hostRigRecipient}'s turn${todNote} \u2022 locks [Friend] 100% to ${partner}.`
          : (phType === "pair"
            ? `Dealt on ${hostRigRecipient}'s turn${todNote} \u2022 includes ${partner} in [Friend A]/[Friend B].`
            : `Dealt specifically on ${hostRigRecipient}'s turn${todNote}.`);
      }
    }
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

    const closeIcon12 = `<svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="3" x2="11" y2="11"></line><line x1="11" y1="3" x2="3" y2="11"></line></svg>`;
    const opts = `<option value="">Select friend</option>` + state.players.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
    const pairsHtml = state.focusPairs.length === 0
      ? `<div style="font-size:0.78rem;color:var(--ink-muted);">No focus pairs configured.</div>`
      : state.focusPairs.map(([a, b], idx) => {
          const pk = canonicalPairKey(a, b);
          const pairBias = getPairBias(a, b);
          const status = getPairLiveStatus(a, b);
          const st = (state.focusPairStats && state.focusPairStats[pk]) || { boosts: 0, matches: 0 };
          const bCnt = Number(st.boosts) || 0;
          const mCnt = Number(st.matches) || 0;
          const hitsText = (bCnt === 0 && mCnt === 0)
            ? "0 hits yet this night"
            : `${bCnt} ${bCnt === 1 ? "boost" : "boosts"} • ${mCnt} ${mCnt === 1 ? "match" : "matches"}`;
          return `
            <div class="pair-card">
              <div class="pair-card-top">
                <div style="min-width:0;flex:1;">
                  <div class="pair-card-title">
                    <span>${esc(a)} &harr; ${esc(b)}</span>
                    <span class="pair-status-pill is-${status.tone}">${esc(status.label)}</span>
                  </div>
                  <div class="pair-stats-line">${esc(hitsText)}</div>
                </div>
                <button type="button" data-del-pair="${idx}" style="color:var(--ink-muted);display:inline-flex;align-items:center;justify-content:center;padding:4px;line-height:0;flex-shrink:0;" aria-label="Remove pair">${closeIcon12}</button>
              </div>
              <div class="pair-bias-row" role="group" aria-label="Boost strength for ${esc(a)} and ${esc(b)}">
                <button type="button" class="pair-bias-btn${pairBias === 0.3 ? " active" : ""}" data-pair-bias-key="${esc(pk)}" data-pair-bias="0.3"><span>Subtle</span><small>40/30%</small></button>
                <button type="button" class="pair-bias-btn${pairBias === 0.45 ? " active" : ""}" data-pair-bias-key="${esc(pk)}" data-pair-bias="0.45"><span>Balanced</span><small>60/45%</small></button>
                <button type="button" class="pair-bias-btn${pairBias === 0.6 ? " active" : ""}" data-pair-bias-key="${esc(pk)}" data-pair-bias="0.6"><span>Strong</span><small>80/60%</small></button>
              </div>
            </div>
          `;
        }).join("");

    let currentDeckNoticeHtml = "";
    if (session && state.focusPairs.length > 0) {
      const activeDeck = session.mode === "standalone" && session.deckId ? getDeck(session.deckId) : null;
      if (activeDeck && !getDeckCards(activeDeck.id).some(cardHasSingleFriendSlot)) {
        currentDeckNoticeHtml = `<div class="host-deck-warn">Current deck (${esc(activeDeck.title)}) has no [Friend] cards, so Focus Pair boosts stay idle here.</div>`;
      }
    }

    let rigSectionHtml = "";
    if (state.focusPairs.length > 0) {
      const selectedPair = getSelectedHostRigPair();
      const classicOpts = DECKS.filter(d => d.kind === "classic").map(d => `<option value="${d.id}">${esc(d.title)} (Level ${d.level})</option>`).join("");
      const partyOpts = getOrderedPartyDecks().map(d => `<option value="${d.id}">${esc(d.title)}</option>`).join("");
      const editionOpts = getEditionDecks().map(d => `<option value="${d.id}">${esc(d.title)}</option>`).join("");
      const edGroup = editionOpts ? `<optgroup label="Editions">${editionOpts}</optgroup>` : "";
      const deckSelectHtml = `<optgroup label="Party Modes">${partyOpts}</optgroup><optgroup label="Classic">${classicOpts}</optgroup>${edGroup}`;

      const pairPickerHtml = state.focusPairs.length > 1
        ? `<select id="rigPairSelect" class="field-input">${state.focusPairs.map(([a, b]) => {
            const pk = canonicalPairKey(a, b);
            return `<option value="${esc(pk)}"${pk === hostRigPairKey ? " selected" : ""}>${esc(a)} \u2194 ${esc(b)}</option>`;
          }).join("")}</select>`
        : "";

      const isTodDeck = hostRigDeckId === "d08";
      const filterPillsHtml = isTodDeck
        ? `<div class="rig-filter-pills">
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "all" ? " active" : ""}" data-rig-filter="all">All</button>
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "truth" ? " active" : ""}" data-rig-filter="truth">Truth</button>
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "dare" ? " active" : ""}" data-rig-filter="dare">Dare</button>
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "adult" ? " active" : ""}" data-rig-filter="adult">18+</button>
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "custom" ? " active" : ""}" data-rig-filter="custom">Custom/AI</button>
          </div>`
        : `<div class="rig-filter-pills">
            <button type="button" class="rig-filter-pill${hostRigTodFilter !== "custom" ? " active" : ""}" data-rig-filter="all">All Cards</button>
            <button type="button" class="rig-filter-pill${hostRigTodFilter === "custom" ? " active" : ""}" data-rig-filter="custom">Custom/AI Only</button>
          </div>`;

      const dealtSet = new Set(session && Array.isArray(session.rigDealtIds) ? session.rigDealtIds : []);
      const riggedListHtml = state.riggedCards.length === 0
        ? `<div style="font-size:0.75rem;color:var(--ink-muted);">No cards rigged yet. Pick any card above to stealth-queue it for ${esc(selectedPair[0])} &amp; ${esc(selectedPair[1])}.</div>`
        : state.riggedCards.map((rig, idx) => {
            const found = findCardById(rig.cardId);
            if (!found) return "";
            const isDealt = dealtSet.has(rig.id);
            const deckTag = `${found.deck.title.toUpperCase()}${found.card.todType ? ` \u2022 ${found.card.todType.toUpperCase()}` : ""}${found.card.adult ? " \u2022 18+" : ""}`;
            const targetSummary = buildRigTargetSummary(rig, found.card);
            return `
              <div class="rig-item-row${isDealt ? " dealt" : ""}">
                <div style="min-width:0;flex:1;">
                  <div class="rig-item-meta">
                    <span class="micro" style="color:var(--accent);">${esc(deckTag)}</span>
                    <span class="rig-target-tag">${esc(targetSummary)}</span>
                    ${isDealt ? `<span class="rig-dealt-tag">DEALT</span>` : ""}
                  </div>
                  <div class="rig-item-text">${esc(found.card.text || "")}</div>
                </div>
                <button type="button" data-del-rig="${idx}" style="color:var(--ink-muted);display:inline-flex;align-items:center;justify-content:center;padding:4px;line-height:0;flex-shrink:0;" aria-label="Remove rigged card">${closeIcon12}</button>
              </div>
            `;
          }).join("");

      rigSectionHtml = `
        <div class="host-subdivider"></div>
        <div class="host-rig-block">
          <div class="host-rig-head">
            <div class="micro" style="color:var(--accent);">RIG SPECIFIC CARDS (${state.riggedCards.length})</div>
            ${state.riggedCards.length > 0 ? `<button id="clearRigCardsBtn" type="button" class="btn-inline-reset">Clear All</button>` : ""}
          </div>
          ${pairPickerHtml}
          <select id="rigDeckSelect" class="field-input">${deckSelectHtml}</select>
          ${filterPillsHtml}
          <input id="rigCardSearch" type="text" class="field-input" placeholder="Search cards..." value="${esc(hostRigSearch)}" />
          <select id="rigCardSelect" class="field-input"></select>
          <div id="rigCardPreview" class="rig-card-preview"></div>
          <div>
            <div class="micro" style="color:var(--ink-muted);margin-bottom:6px;">WHO GETS THIS CARD</div>
            <div id="rigRecipientRow" class="seg-row"></div>
          </div>
          <div id="rigRecipientHint" class="rig-recipient-hint"></div>
          <button id="addRigCardBtn" type="button" class="btn-primary btn-full" style="padding:10px 14px;font-size:0.74rem;">+ Queue Rigged Card</button>
          <div style="margin-top:4px;">
            <div class="micro" style="color:var(--ink-muted);margin-bottom:6px;">SPACING BETWEEN RIGGED CARDS</div>
            <div class="seg-row">
              <button type="button" class="seg-btn${state.rigSpacing === 1 ? " active" : ""}" data-rig-spacing="1"><span>Tight</span><small>~1 lap apart</small></button>
              <button type="button" class="seg-btn${state.rigSpacing === 2 ? " active" : ""}" data-rig-spacing="2"><span>Natural</span><small>~2 laps apart</small></button>
              <button type="button" class="seg-btn${state.rigSpacing === 3 ? " active" : ""}" data-rig-spacing="3"><span>Stealth</span><small>~3 laps apart</small></button>
            </div>
          </div>
          <div class="rig-queue-list">${riggedListHtml}</div>
        </div>
      `;
    }

    mount.innerHTML = `
      <div class="pair-select-row"><select id="focusPairA" class="field-input">${opts}</select><span style="font-weight:900;color:var(--accent);">&harr;</span><select id="focusPairB" class="field-input">${opts}</select></div>
      <button id="addFocusPairBtn" type="button" class="btn-primary btn-full" style="padding:10px 14px;font-size:0.74rem;">+ Add Focus Pair</button>
      ${currentDeckNoticeHtml}
      <div style="display:flex;flex-direction:column;gap:8px;">${pairsHtml}</div>
      ${rigSectionHtml}
      <div style="font-size:0.74rem;color:var(--ink-muted);line-height:1.42;">Each pair has its own boost (card% / match%) and live status. Boosts apply only to direct [Friend] cards with a 1-turn buffer until reciprocated. Auto-hides when Settings closes.</div>
    `;

    if (state.players.length >= 2) { $("focusPairA").value = state.players[0]; $("focusPairB").value = state.players[1]; }

    on("addFocusPairBtn", "click", () => {
      const a = $("focusPairA").value;
      const b = $("focusPairB").value;
      if (!a || !b || a === b) { toast("Choose two different friends"); return; }
      const key = canonicalPairKey(a, b);
      if (state.focusPairs.some(([x, y]) => canonicalPairKey(x, y) === key)) { toast("That pair is already active"); return; }
      state.focusPairs.push([a, b]);
      if (!state.focusPairBiases || typeof state.focusPairBiases !== "object") state.focusPairBiases = {};
      state.focusPairBiases[key] = [0.3, 0.45, 0.6].includes(state.focusBias) ? state.focusBias : 0.45;
      hostRigPairKey = key;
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

    mount.querySelectorAll("[data-pair-bias]").forEach(btn => {
      btn.addEventListener("click", () => {
        const pk = btn.getAttribute("data-pair-bias-key");
        const val = Number(btn.getAttribute("data-pair-bias"));
        if (!pk || ![0.3, 0.45, 0.6].includes(val)) return;
        if (!state.focusPairBiases || typeof state.focusPairBiases !== "object") state.focusPairBiases = {};
        state.focusPairBiases[pk] = val;
        saveState();
        renderHostFocusPanel();
      });
    });

    if (state.focusPairs.length > 0) {
      const deckSel = $("rigDeckSelect");
      if (deckSel) {
        if (!DECKS.some(d => d.id === hostRigDeckId)) hostRigDeckId = "d08";
        deckSel.value = hostRigDeckId;
        deckSel.addEventListener("change", () => {
          hostRigDeckId = deckSel.value;
          hostRigTodFilter = "all";
          hostRigCardId = "";
          renderHostFocusPanel();
        });
      }

      const pairSel = $("rigPairSelect");
      if (pairSel) {
        pairSel.addEventListener("change", () => {
          hostRigPairKey = pairSel.value;
          hostRigRecipient = "either";
          syncHostRigCardSelectionUI();
        });
      }

      mount.querySelectorAll("[data-rig-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
          hostRigTodFilter = btn.getAttribute("data-rig-filter");
          hostRigCardId = "";
          renderHostFocusPanel();
        });
      });

      const searchEl = $("rigCardSearch");
      if (searchEl) {
        searchEl.addEventListener("input", () => {
          hostRigSearch = searchEl.value || "";
          syncHostRigCardSelectionUI();
        });
      }

      const cardSel = $("rigCardSelect");
      if (cardSel) {
        cardSel.addEventListener("change", () => {
          hostRigCardId = cardSel.value;
          syncHostRigCardSelectionUI();
        });
      }

      on("addRigCardBtn", "click", () => {
        const pair = getSelectedHostRigPair();
        if (!pair || !hostRigCardId) { toast("Select a card first"); return; }
        const found = findCardById(hostRigCardId);
        if (!found) { toast("Card not found"); return; }
        const pk = canonicalPairKey(pair[0], pair[1]);
        const already = state.riggedCards.some(r => r.cardId === found.card.id && r.pairKey === pk);
        if (already) { toast("That card is already queued for this pair"); return; }
        state.riggedCards.push({
          id: `rig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          cardId: found.card.id,
          deckId: found.deck.id,
          todType: found.card.todType || null,
          pair: pair.slice(),
          pairKey: pk,
          recipient: hostRigRecipient || "either"
        });
        saveState();
        renderHostFocusPanel();
        toast("Card queued discreetly for Focus Pair");
      });

      on("clearRigCardsBtn", "click", () => {
        state.riggedCards = [];
        saveState();
        renderHostFocusPanel();
        toast("Cleared rigged cards");
      });

      mount.querySelectorAll("[data-del-rig]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.riggedCards.splice(Number(btn.getAttribute("data-del-rig")), 1);
          saveState();
          renderHostFocusPanel();
        });
      });

      mount.querySelectorAll("[data-rig-spacing]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.rigSpacing = Number(btn.getAttribute("data-rig-spacing"));
          saveState();
          renderHostFocusPanel();
        });
      });

      syncHostRigCardSelectionUI();
    }
  }

  function openSettingsModal(focusGemini = false) {
    hideHostFocusNow();
    $("geminiKeyInput").type = "password";
    $("geminiShowHideBtn").textContent = "Show";
    renderSwapLimitControls();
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
  function compareSemver(a, b) {
    const pa = String(a || "0").split(".").map(n => parseInt(n, 10) || 0);
    const pb = String(b || "0").split(".").map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const da = pa[i] || 0;
      const db = pb[i] || 0;
      if (da !== db) return da > db ? 1 : -1;
    }
    return 0;
  }

  async function purgeAppCachesAndReload(toastMsg = "Refreshing app from GitHub...") {
    toast(toastMsg);
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith("befriend-")).map(k => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.update().catch(() => {})));
      }
    } catch (_) {}
    setTimeout(() => {
      window.location.reload();
    }, 260);
  }

  async function checkForAppUpdate() {
    const btn = $("checkUpdateBtn");
    const badge = $("appUpdateBadge");
    const statusEl = $("appUpdateStatus");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner" style="margin-right:6px;"></span>Checking...`;
    }
    if (statusEl) statusEl.textContent = "Checking GitHub Pages for a newer version...";

    try {
      const resp = await fetch(`./sw.js?nocache=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const swText = await resp.text();
      const match = swText.match(/CACHE_NAME\s*=\s*["']befriend-v([0-9.]+)["']/);
      const remoteVersion = match ? match[1] : null;

      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.update().catch(() => {})));
      }

      if (remoteVersion && compareSemver(remoteVersion, APP_VERSION) > 0) {
        if (badge) {
          badge.textContent = `V${remoteVersion} READY`;
          badge.className = "key-badge saved";
        }
        if (statusEl) {
          statusEl.textContent = `New version V${remoteVersion} found (you have V${APP_VERSION}). Updating now...`;
        }
        await purgeAppCachesAndReload(`Updating to V${remoteVersion}...`);
        return;
      }

      if (badge) {
        badge.textContent = `V${APP_VERSION} LATEST`;
        badge.className = "key-badge saved";
      }
      if (statusEl) {
        statusEl.textContent = `You're on the latest version (V${APP_VERSION}). Tap Refresh Cache if styles look stale.`;
      }
      toast(`Up to date (V${APP_VERSION})`);
    } catch (_) {
      if (badge) {
        badge.textContent = "OFFLINE";
        badge.className = "key-badge unset";
      }
      if (statusEl) {
        statusEl.textContent = "Couldn't reach GitHub right now. Check your connection and try again.";
      }
      toast("Offline — couldn't check for updates");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Check for Update";
      }
    }
  }

  function exportBackupJson() {
    const blob = new Blob([JSON.stringify({ app: "Befriend", version: APP_VERSION, exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" });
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
        applyTheme();
        renderSwapLimitControls();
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
    const switchHomeTab = (tabName, paneId) => {
      if (state.homeTab === tabName) return;
      state.homeTab = tabName;
      saveState();
      renderHome();
      const pane = $(paneId);
      if (pane) {
        pane.classList.remove("pane-enter");
        void pane.offsetWidth;
        pane.classList.add("pane-enter");
      }
    };
    on("tabClassic", "click", () => switchHomeTab("classic", "homeClassicPane"));
    on("tabParty", "click", () => switchHomeTab("party", "homePartyPane"));
    on("tabEditions", "click", () => switchHomeTab("editions", "homeEditionsPane"));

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

    on("todTruthBtn", "click", () => lockInTodChoice("truth"));
    on("todDareBtn", "click", () => lockInTodChoice("dare"));

    on("cardSwapBtn", "click", promptSwapCurrentCard);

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
        advanceMaxCursorIfNeeded();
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
      editingPlayerIdx = null;
      syncUpcomingArcRoundSizes();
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
      editingPlayerIdx = null;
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
    ["customPromptInput", "customTruthInput", "customDareInput"].forEach(id => {
      on(id, "focus", () => { activeCustomInputId = id; });
    });
    const tokenBar = $("customTokenBar");
    if (tokenBar) {
      tokenBar.addEventListener("mousedown", e => {
        if (e.target && e.target.closest("[data-insert-token]")) e.preventDefault();
      });
      tokenBar.addEventListener("click", e => {
        const btn = e.target && e.target.closest("[data-insert-token]");
        if (!btn) return;
        insertCustomPromptToken(btn.getAttribute("data-insert-token"));
      });
    }
    on("saveCustomCardBtn", "click", () => {
      const deckId = $("customDeckSelect").value;
      if (!Array.isArray(state.customCards[deckId])) state.customCards[deckId] = [];
      let savedAdultHidden = false;
      let savedLabel = getDeck(deckId).title;
      if (deckId === "d08") {
        const truth = ($("customTruthInput").value || "").trim();
        const dare = ($("customDareInput").value || "").trim();
        if (!truth && !dare) { toast("Enter a Truth, a Dare, or both"); return; }
        const isAdult = !!($("customTodAdultChk") && $("customTodAdultChk").checked);
        const ts = Date.now();
        if (truth) {
          const tObj = { id: `${deckId}_cust_${ts}_t`, todType: "truth", text: truth };
          if (isAdult) tObj.adult = true;
          state.customCards[deckId].push(tObj);
        }
        if (dare) {
          const dObj = { id: `${deckId}_cust_${ts}_d`, todType: "dare", text: dare };
          if (isAdult) dObj.adult = true;
          state.customCards[deckId].push(dObj);
        }
        $("customTruthInput").value = "";
        $("customDareInput").value = "";
        if ($("customTodAdultChk")) $("customTodAdultChk").checked = false;
        savedAdultHidden = isAdult && !state.todAdultEnabled;
        savedLabel = truth && dare ? "Truth & Dare" : (truth ? "Truth" : "Dare");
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
      if (hostUnlocked) renderHostFocusPanel();
      renderHome();
      toast(savedAdultHidden ? `Saved 18+ ${savedLabel} (enable After Dark to play)` : (deckId === "d08" ? `Saved ${savedLabel} to Truth or Dare` : `Saved to ${savedLabel}`));
    });

    on("savedTabCustomBtn", "click", () => { savedCardsTab = "custom"; renderCustomCardsList(); });
    on("savedTabAiBtn", "click", () => { savedCardsTab = "ai"; renderCustomCardsList(); });
    on("savedDeckFilter", "change", () => {
      savedCardsDeckFilter = $("savedDeckFilter").value || "all";
      renderCustomCardsList();
    });

    document.querySelectorAll("[data-theme-choice]").forEach(btn => {
      btn.addEventListener("click", () => {
        const choice = btn.getAttribute("data-theme-choice");
        if (choice !== "auto" && choice !== "light" && choice !== "dark") return;
        state.theme = choice;
        saveState();
        applyTheme();
        toast(choice === "auto" ? "Theme: Auto (follows system)" : (choice === "dark" ? "Dark Mode: Midnight Merlot" : "Light Mode: Classic Crimson"));
      });
    });

    document.querySelectorAll("[data-swap-limit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = Number(btn.getAttribute("data-swap-limit"));
        if (![0, 1, 2, 3, 5].includes(val)) return;
        state.swapsPerLevel = val;
        saveState();
        renderSwapLimitControls();
        if (session && stageMode === "card") {
          const cur = getCurrentQueueItem();
          if (cur) syncCardSwapButton(cur);
        }
        toast(val === 0 ? "Swaps per level: Unlimited" : `Swaps per level: ${val} per player`);
      });
    });

    if (window.matchMedia) {
      const darkMq = window.matchMedia("(prefers-color-scheme: dark)");
      const onSystemThemeChange = () => { if (state.theme === "auto") applyTheme(); };
      if (typeof darkMq.addEventListener === "function") darkMq.addEventListener("change", onSystemThemeChange);
      else if (typeof darkMq.addListener === "function") darkMq.addListener(onSystemThemeChange);
    }

    on("checkUpdateBtn", "click", checkForAppUpdate);
    on("forceRefreshBtn", "click", () => {
      openConfirm({
        title: "Refresh Cached App Files?",
        message: "Downloads a fresh copy of Befriend's styles, decks, and scripts from GitHub. Your players, starred cards, custom cards, and Gemini key stay completely safe.",
        confirmLabel: "Refresh Now",
        onConfirm: () => purgeAppCachesAndReload("Refreshing app files...")
      });
    });

    on("exportBackupBtn", "click", exportBackupJson);
    on("importBackupBtn", "click", () => $("importBackupFile").click());
    on("importBackupFile", "change", e => { const file = e.target.files && e.target.files[0]; if (file) importBackupJsonFile(file); e.target.value = ""; });

    on("openNewNightBtn", "click", () => {
      const hasPlayers = state.players.length > 0;
      setVis("newNightClearPlayersWrap", hasPlayers);
      if ($("newNightClearPlayersChk")) $("newNightClearPlayersChk").checked = false;
      openModal("newNightModal");
    });
    const closeNewNight = () => closeModal("newNightModal");
    on("newNightCloseBtn", "click", closeNewNight);
    on("newNightCancelBtn", "click", closeNewNight);
    on("newNightConfirmBtn", "click", () => {
      const clearPlayers = state.players.length > 0 && !!($("newNightClearPlayersChk") && $("newNightClearPlayersChk").checked);
      state.seen = {};
      state.skippedCards = {};
      state.lastSwapTollId = null;
      state.guidedSession = null;
      state.focusPairMemory = {};
      state.focusPairStats = {};
      session = null;
      if (clearPlayers) {
        state.players = [];
        state.sittingOut = [];
        pruneFocusPairsAndMemory();
      }
      saveState();
      closeModal("newNightModal");
      showView("home");
      renderHome();
      if (clearPlayers) {
        renderPlayersModal();
        if ($("playerInput")) setTimeout(() => $("playerInput").focus(), 45);
      } else {
        closeModal("playersModal");
      }
      toast(clearPlayers ? "New night ready — add tonight's group" : "New night ready — all decks reset");
    });

    on("resetSeenBtn", "click", () => {
      openConfirm({
        title: "Reset All Seen History?",
        message: `Clears seen progress across all ${DECKS.length} decks, clears any paused Classic Arc, and resets Focus Pair reciprocity & per-player repeat memory. Your players, Gemini key, starred cards, and custom cards stay safe.`,
        confirmLabel: "Reset All History",
        onConfirm: () => { state.seen = {}; state.cardSpeakers = {}; state.skippedCards = {}; state.lastSwapTollId = null; state.guidedSession = null; state.focusPairMemory = {}; state.focusPairStats = {}; saveState(); renderHome(); if (hostUnlocked) renderHostFocusPanel(); toast("All seen & repeat history reset"); }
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

    ["playersModal", "wildcardsModal", "settingsModal", "newNightModal", "confirmModal", "standingsModal"].forEach(id => {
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
        ["confirmModal", "newNightModal", "standingsModal", "settingsModal", "wildcardsModal", "playersModal"].forEach(id => {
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

  function dismissAppSplash() {
    const splash = $("appSplash");
    if (!splash) return;

    // Skip web splash in standalone PWA mode (iOS already shows native launch PNG) or Capacitor (.ipa)
    const isStandalone = !!(window.navigator && window.navigator.standalone)
      || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
      || document.documentElement.dataset.standalone === "true";
    if (window.Capacitor || isStandalone) {
      splash.remove();
      return;
    }

    const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const minHoldMs = reducedMotion ? 60 : 180;
    const startTs = performance.now ? performance.now() : Date.now();
    let dismissed = false;

    const finishDismiss = () => {
      if (dismissed) return;
      dismissed = true;
      splash.classList.add("is-leaving");
      setTimeout(() => {
        if (splash && splash.parentNode) splash.parentNode.removeChild(splash);
      }, reducedMotion ? 160 : 400);
    };

    const scheduleAfterMinHold = () => {
      const now = performance.now ? performance.now() : Date.now();
      const remaining = Math.max(0, minHoldMs - (now - startTs));
      setTimeout(finishDismiss, remaining);
    };

    // Wait briefly for web fonts (max 450ms) so Fraunces & Jakarta paint cleanly before reveal
    const fontReady = (document.fonts && document.fonts.ready)
      ? Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 450))])
      : Promise.resolve();

    fontReady.then(scheduleAfterMinHold).catch(scheduleAfterMinHold);
    // Hard safety ceiling so splash can never stall
    setTimeout(finishDismiss, 1400);
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadState();
    applyTheme();
    renderSwapLimitControls();
    populateCustomDeckSelect();
    bindEvents();
    renderHome();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if ($("homeTabBar")) $("homeTabBar").classList.add("anim-ready");
        if ($("arcPaceRow")) $("arcPaceRow").classList.add("anim-ready");
      });
    });
    dismissAppSplash();
  });
})();
