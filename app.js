(function () {
  'use strict';

  const root = document.getElementById('app');
  const fxLayer = document.getElementById('fx-layer');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');

  const DATA = window.CBG_GAME_SKILLS;
  const ORDER = window.GAME_SKILL_ORDER;
  const RULES = window.GAME_RULE_CONFIG;
  const CONFLICTS = window.GAME_SKILL_CONFLICTS;
  const STAGE_DATA = window.GAME_STAGE_DATA;
  const STAGE_DATA_ERROR = window.GAME_STAGE_ERROR;
  const TrialGoals = window.TrialGoals;
  const RUN_SAVE = window.RunSave || null;
  const SFX = window.GameSfx || null;
  const loadingScreen = document.getElementById('loading-screen');
  let loadingScreenHidden = false;

  function hideLoadingScreen(immediate) {
    if (!loadingScreen || loadingScreenHidden) return;
    loadingScreenHidden = true;
    if (!loadingScreen.isConnected) return;
    if (immediate) {
      loadingScreen.remove();
      return;
    }
    loadingScreen.classList.add('done');
    window.setTimeout(() => {
      if (loadingScreen.isConnected) loadingScreen.remove();
    }, 360);
  }

  function fatal(message) {
    hideLoadingScreen(true);
    root.innerHTML = `
      <div class="screen" style="justify-content:center">
        <section class="modal-panel" style="margin:auto;width:100%">
          <h1 class="modal-title" style="margin-right:0">加载失败</h1>
          <p class="confirm-message">${esc(message)}</p>
        </section>
      </div>`;
  }

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  }

  if (!DATA || !Array.isArray(DATA.skills) || !ORDER || !RULES || !Array.isArray(CONFLICTS) || !window.RuleEngine || !RUN_SAVE) {
    fatal('技能数据、规则或存档模块没有加载成功，请刷新页面重试。');
    return;
  }
  if (!STAGE_DATA || !Array.isArray(STAGE_DATA.challenge) || !Array.isArray(STAGE_DATA.classic) || !Array.isArray(STAGE_DATA.challengeChapters)) {
    fatal(`关卡数据加载失败：${STAGE_DATA_ERROR || 'config/stages.js 未正确加载'}`);
    return;
  }

  const engine = (function () {
    try {
      return window.RuleEngine.createGameEngine({
        skills: DATA.skills,
        skillOrder: ORDER,
        ruleConfig: RULES,
        conflicts: CONFLICTS,
        rng: Math.random,
      });
    } catch (err) {
      fatal(`规则引擎初始化失败：${err && err.message ? err.message : String(err)}`);
      return null;
    }
  })();
  if (!engine) return;
  if (!SFX) console.warn('音效模块没有加载，游戏将以静音运行。');

  // 经典指定关卡（forceBlue）用的“必定顶蓝”引擎：无冲突跳位，用固定随机数指向蓝格。
  let forcedBlueRngValue = 0.5;
  const forcedBlueEngine = (function () {
    try {
      return window.RuleEngine.createGameEngine({
        skills: DATA.skills,
        skillOrder: ORDER,
        ruleConfig: RULES,
        conflicts: [],
        rng: () => forcedBlueRngValue,
      });
    } catch (err) {
      console.error(err);
      return null;
    }
  })();

  const SKILLS = new Map(DATA.skills.map((s) => [s.name, s]));
  const ICON_ATLAS = DATA.iconAtlas;

  if (ICON_ATLAS) {
    const iconAtlasStyle = document.documentElement.style;
    iconAtlasStyle.setProperty('--skill-atlas-image', `url("${ICON_ATLAS.url}")`);
    iconAtlasStyle.setProperty('--skill-atlas-size-x', `${(ICON_ATLAS.width / ICON_ATLAS.tile) * 100}%`);
    iconAtlasStyle.setProperty('--skill-atlas-size-y', `${(ICON_ATLAS.height / ICON_ATLAS.tile) * 100}%`);
  }

  function atlasIconHtml(iconIndex, className) {
    if (!ICON_ATLAS || !Number.isInteger(iconIndex)) return '';
    const col = iconIndex % ICON_ATLAS.columns;
    const row = Math.floor(iconIndex / ICON_ATLAS.columns);
    const x = ICON_ATLAS.padding + col * (ICON_ATLAS.tile + ICON_ATLAS.gap);
    const y = ICON_ATLAS.padding + row * (ICON_ATLAS.tile + ICON_ATLAS.gap);
    const positionX = ((x * 100) / (ICON_ATLAS.width - ICON_ATLAS.tile)).toFixed(4);
    const positionY = ((y * 100) / (ICON_ATLAS.height - ICON_ATLAS.tile)).toFixed(4);
    return `<span class="${className} atlas-icon" style="background-position:${positionX}% ${positionY}%" aria-hidden="true"></span>`;
  }
  const STORAGE_KEY = 'gaishu-blast:v1';
  const CHALLENGE_STAGES = STAGE_DATA.challenge;
  const CLASSIC_STAGES = STAGE_DATA.classic;
  const CHALLENGE_CHAPTERS = STAGE_DATA.challengeChapters;

  const STAGE_MAPS = {
    classic: new Map(CLASSIC_STAGES.map((stage) => [stage.index, stage])),
    challenge: new Map(CHALLENGE_STAGES.map((stage) => [stage.index, stage])),
  };
  const CHAPTER_MAP = new Map(CHALLENGE_CHAPTERS.map((chapter) => [chapter.index, chapter]));
  const CHALLENGE_STAGE_COUNT = CHALLENGE_STAGES.length;
  const CLASSIC_STAGE_COUNT = CLASSIC_STAGES.length;
  const CHALLENGE_CHAPTER_COUNT = CHALLENGE_CHAPTERS.length;
  const CHALLENGE_FIRST_N = CHALLENGE_STAGES[0].n;
  const CHALLENGE_LAST_N = CHALLENGE_STAGES[CHALLENGE_STAGES.length - 1].n;
  const CLASSIC_FIRST_N = CLASSIC_STAGES[0].n;
  const CLASSIC_LAST_N = CLASSIC_STAGES[CLASSIC_STAGES.length - 1].n;
  const VISIBLE_SLOTS = Number(RULES.visibleSlots) || Number(STAGE_DATA.grid && STAGE_DATA.grid.capacity) || 16;
  const MAX_SPECIALS = Number(STAGE_DATA.limits && STAGE_DATA.limits.maxSpecials) || 3;
  const CYCLE_WINDOW = Number(RULES.cycleWindow) || 3;

  // 本局战报界面暂时隐藏：战报数据、存档与对局逻辑继续保留，后续恢复显示时改回 true。
  const SHOW_BATTLE_LOG = false;

  const PRIMARY_LABELS = {
    cover: '覆盖',
    front: '插入·前推',
    back: '插入·后推',
    jump: '跳位',
  };

  // 连续顶掉蓝书的连击档位：2 连起飘字，5 连及以上封顶。
  const COMBO_TIERS = [
    { min: 2, key: 'great', label: 'GREAT!', rings: 1, sparks: 12, palette: ['#ffe78e', '#ffc44f', '#fff7d8'] },
    { min: 3, key: 'excellent', label: 'EXCELLENT!', rings: 1, sparks: 16, palette: ['#ffd76a', '#ff9d3e', '#fff2c7'] },
    { min: 4, key: 'amazing', label: 'AMAZING!', rings: 2, sparks: 20, palette: ['#ffd47a', '#ff7d5c', '#ff4358', '#fff1d0'] },
    { min: 5, key: 'unbelievable', label: 'UNBELIEVABLE!', rings: 2, sparks: 28, palette: ['#ffe27a', '#ff7a8a', '#c79bff', '#7fe7ff', '#fff6cf'] },
  ];

  function comboTierFor(combo) {
    let tier = null;
    for (const entry of COMBO_TIERS) {
      if (combo >= entry.min) tier = entry;
    }
    return tier;
  }

  // 插入·前推 / 插入·后推的滑动时长；被推动的图标统一同时移动。
  const PUSH_MOVE_MS = 460;

  // 点击兽决 → 飞入落点 → 推书 / 覆盖落位 的阶段节奏。
  const CARD_FLIGHT_MS = 230;
  const CARD_INSERT_END_SCALE = 0.32;
  const INSERT_START_SCALE = 0.26;
  const COVER_REVEAL_DELAY_MS = 70;
  const COVER_HOLD_MS = 400;
  const SORT_HINT_DELAY_MS = 300;

  const ICONS = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.61-.22l-2.39.96a7.03 7.03 0 00-1.62-.94l-.36-2.54a.5.5 0 00-.5-.42h-3.84a.5.5 0 00-.5.42l-.36 2.54c-.59.24-1.13.55-1.62.94l-2.39-.96a.5.5 0 00-.61.22L2.65 8.84a.5.5 0 00.12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 00-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.49.39 1.03.71 1.62.94l.36 2.54c.05.25.26.42.5.42h3.84c.25 0 .46-.17.5-.42l.36-2.54c.59-.24 1.13-.55 1.62-.94l2.39.96c.25.12.55.02.68-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1112 8.5a3.5 3.5 0 010 7z"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18h18l-1.6-9-4.5 3.7L12 6l-2.9 6.7L4.6 9z"/><rect x="3" y="19" width="18" height="2" rx="1"/></svg>',
    scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  };

  function petPortraitHtml() {
    return '<span class="pet-portrait beast-frames" aria-hidden="true"><span class="cat-tail"></span><span class="cat-body"></span></span>';
  }

  function playPetIdle() {
    const pet = root.querySelector('.beast-frames');
    if (!pet || !pet.animate || prefersReducedMotion()) return;
    const duration = 2400;
    // Hold the open pose and step through half-closed, closed and half-closed.
    const frames = [0, 1355, 1425, 1495, 1565, duration].map((time, i) => ({
      '--eye-frame': [0, 50, 100, 50, 0, 0][i] + '% 0%',
      easing:'steps(1,end)',
      offset:time / duration,
    }));
    const idle = pet.animate(frames,{duration,iterations:Infinity});
    // Keep the idle cycle continuous when a book redraws the board.
    const phase = document.timeline.currentTime % duration;
    idle.currentTime = phase;
    // Lift the chest and head together from just above the planted paws.
    const breath = pet.querySelector('.cat-body').animate([
      { transform:'scaleY(1)', easing:'ease-in-out' },
      { transform:'scaleY(1.027)', offset:0.43, easing:'ease-in-out' },
      { transform:'scaleY(1)' },
    ], {duration, iterations:Infinity});
    breath.currentTime = phase;
    const tail = pet.querySelector('.cat-tail').animate([
      { transform:'rotate(-3deg)' },
      { transform:'rotate(3deg)' },
    ], {duration:duration/2, direction:'alternate', easing:'ease-in-out', iterations:Infinity});
    tail.currentTime = phase;
  }

  // 胜利界面的神兽：即梦纯文生图产物（art/20261217-172116-fd09bf）。
  function divineBeastHtml() {
    return `
      <picture class="beast-pic" aria-hidden="true">
        <source type="image/webp" srcset="assets/beasts/shuling-awakened.webp">
        <img class="beast-img" src="assets/beasts/shuling-awakened.png" alt="" draggable="false" decoding="async" width="550" height="721">
      </picture>`;
  }

  function victoryHeroMotesHtml() {
    const motes = [
      [8, 32, 4, 0.2, 3.1, -10, -18, '#ffe6a0'],
      [17, 74, 3, 1.1, 2.8, 8, -16, '#a8f0d8'],
      [27, 20, 2.5, 0.6, 3.4, 4, -22, '#fff4ce'],
      [38, 84, 3.5, 1.5, 3.6, -6, -18, '#ffce6c'],
      [49, 12, 2.5, 0.9, 3.2, 6, -20, '#fff7dc'],
      [61, 17, 3, 1.8, 3.8, -8, -16, '#ffe2a0'],
      [70, 78, 4, 0.4, 3.3, 9, -22, '#9ce5d1'],
      [81, 28, 2.5, 1.3, 2.9, -5, -18, '#fff2c4'],
      [90, 68, 3.5, 0.8, 3.5, 7, -20, '#ffd27a'],
      [95, 39, 2.5, 1.9, 3.1, -4, -14, '#fff7dd']
    ];
    return motes.map(([left, top, size, delay, duration, dx, dy, color]) => (
      `<span class="hero-mote" style="--x:${left}%;--y:${top}%;--size:${size}px;--delay:${delay}s;--dur:${duration}s;--dx:${dx}px;--dy:${dy}px;--color:${color}"></span>`
    )).join('');
  }

  function victoryFlowCopy(modal) {
    if (modal.mode === 'challenge') {
      return { kicker: '灵境试炼 · 第 ' + modal.stageIndex + ' 关', title: '挑战成功', sub: '必达条件已完成' };
    }
    const last = !getStage('classic', modal.stageIndex + 1);
    return {
      kicker: `经典模式 · 第 ${modal.stageIndex} 关`,
      title: last ? '经典全通' : '神兽升级',
      sub: last ? `${CLASSIC_STAGE_COUNT} 关全通` : `${modal.stageN} 技能全红`,
    };
  }

  function logoHtml() {
    return `
      <div class="home-logo-wrap">
        <h1 class="logo-plaque" aria-label="打书改书布拉斯">
          <span class="logo-main" aria-hidden="true">打书改书</span>
          <span class="logo-seal" aria-hidden="true">布拉斯</span>
        </h1>
        <p class="logo-sub">点击兽决 · 全红成书</p>
      </div>`;
  }

  function defaultProgress() {
    return {
      version: 5,
      userType: 'new',
      classic: { unlocked: 1, clears: {} },
      challenge: { unlocked: 1, clears: {} },
      settings: { sound: true },
      meta: {},
    };
  }

  function clampInt(value, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.min(max, Math.max(min, Math.floor(number)));
  }

  function normalizeClearEntries(mode, rawClears) {
    const result = {};
    const stages = STAGE_MAPS[mode];
    if (!rawClears || typeof rawClears !== 'object') return result;
    for (const [key, entry] of Object.entries(rawClears)) {
      const index = Number(key);
      if (!Number.isInteger(index) || !stages.has(index)) continue;
      if (!entry || !Number.isFinite(entry.bestBooks)) continue;
      if (mode === 'classic') {
        result[index] = { bestBooks: entry.bestBooks };
      } else {
        const perfect = entry.perfect === true;
        const perfectBestBooks = Number.isFinite(entry.perfectBestBooks)
          ? entry.perfectBestBooks
          : (perfect ? entry.bestBooks : null);
        const stars = Number.isInteger(entry.stars) ? clampInt(entry.stars, 1, 3) : perfect ? 3 : 1;
        result[index] = { bestBooks: entry.bestBooks, perfect, perfectBestBooks, stars };
      }
    }
    return result;
  }

  function normalizeProgress(raw) {
    const next = defaultProgress();
    if (!raw || typeof raw !== 'object') return next;

    // 老存档没有 userType：按老用户处理；新用户由 defaultProgress 生成。
    next.userType = raw.userType === 'new' || raw.userType === 'existing' ? raw.userType : 'existing';

    if (Number(raw.version) >= 3) {
      const classic = raw.classic && typeof raw.classic === 'object' ? raw.classic : {};
      next.classic.clears = normalizeClearEntries('classic', classic.clears);
      next.classic.unlocked = clampInt(classic.unlocked, 1, CLASSIC_STAGE_COUNT);
      const highestClassic = Object.keys(next.classic.clears).reduce((max, key) => Math.max(max, Number(key)), 0);
      if (highestClassic) next.classic.unlocked = Math.min(CLASSIC_STAGE_COUNT, Math.max(next.classic.unlocked, highestClassic + 1));

      const challenge = raw.challenge && typeof raw.challenge === 'object' ? raw.challenge : {};
      next.challenge.clears = normalizeClearEntries('challenge', challenge.clears);
      next.challenge.unlocked = clampInt(challenge.unlocked, 1, CHALLENGE_STAGE_COUNT);
      const highestChallenge = Object.keys(next.challenge.clears).reduce((max, key) => Math.max(max, Number(key)), 0);
      if (highestChallenge) next.challenge.unlocked = Math.min(CHALLENGE_STAGE_COUNT, Math.max(next.challenge.unlocked, highestChallenge + 1));
    } else {
      // v2 → v3 迁移：老经典最佳映射到经典第 1 关（当前为 4 技能开局）；老挑战的 N 关映射到对应大关第 1 小关。
      const oldClassic = raw.classic && typeof raw.classic === 'object' ? raw.classic : {};
      if (Number.isFinite(oldClassic.bestBooks)) {
        next.classic.clears[1] = { bestBooks: oldClassic.bestBooks };
        next.classic.unlocked = Math.min(CLASSIC_STAGE_COUNT, 2);
      }
      const oldChallenge = raw.challenge && typeof raw.challenge === 'object' ? raw.challenge : {};
      if (oldChallenge.clears && typeof oldChallenge.clears === 'object') {
        let highest = 0;
        for (let n = 7; n <= 16; n += 1) {
          const entry = oldChallenge.clears[n];
          if (!entry || !Number.isFinite(entry.bestBooks)) continue;
          const chapter = CHAPTER_MAP.get(n - 6);
          if (!chapter || !chapter.stages.length) continue;
          const firstStage = chapter.stages[0];
          const perfect = entry.perfect === true;
          next.challenge.clears[firstStage.index] = {
            stars: perfect ? 3 : 1,
            bestBooks: entry.bestBooks,
            perfect,
            perfectBestBooks: Number.isFinite(entry.perfectBestBooks)
              ? entry.perfectBestBooks
              : (perfect ? entry.bestBooks : null),
          };
          highest = Math.max(highest, firstStage.index);
        }
        if (highest) next.challenge.unlocked = Math.min(CHALLENGE_STAGE_COUNT, Math.max(1, highest + 1));
      }
    }

    if (raw.settings && typeof raw.settings === 'object') {
      next.settings = Object.assign({}, next.settings, raw.settings);
      next.settings.sound = raw.settings.sound !== false;
    }
    if (raw.meta && typeof raw.meta === 'object') next.meta = raw.meta;
    return next;
  }

  function writeProgress(progress) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (err) {
      // 浏览器禁用存储时，本局仍可玩，只是不记进度。
    }
  }

  function loadProgress() {
    try {
      const rawText = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (!rawText) {
        const fresh = defaultProgress();
        // 新用户类型要立刻落盘，之后刷新也保持同一用户类型。
        writeProgress(fresh);
        return fresh;
      }
      const raw = JSON.parse(rawText);
      const normalized = normalizeProgress(raw);
      if (!raw || raw.userType !== normalized.userType || Number(raw.version) !== normalized.version || Object.prototype.hasOwnProperty.call(raw, 'tutorial')) {
        writeProgress(normalized);
      }
      return normalized;
    } catch (err) {
      const fresh = defaultProgress();
      writeProgress(fresh);
      return fresh;
    }
  }

  function saveProgress() {
    writeProgress(state.progress);
  }

  // 未完成的本局单独保存：直接关闭 / 刷新页面后可直接回到关卡并还原打书进度。
  function writeRunSave() {
    if (!RUN_SAVE || state.screen !== 'game' || !state.mode || !state.stage) return;
    try {
      if (!window.localStorage) return;
      const payload = RUN_SAVE.serialize({
        mode: state.mode,
        stageIndex: state.stage.index,
        attackType: state.attackType,
        pet: state.pet,
        cards: state.cards,
        usedBooks: state.usedBooks,
        combo: state.combo,
        history: state.history,
        specialNames: state.specialNames,
        initialCore: state.initialCore,
        settled: state.settled,
        legacy: state.legacy,
        savedAt: Date.now(),
      });
      window.localStorage.setItem(RUN_SAVE.KEY, JSON.stringify(payload));
    } catch (err) {
      // 浏览器禁用存储或配额不足时，本局仍可玩，只是不能续玩。
    }
  }

  function clearRunSave() {
    if (!RUN_SAVE) return;
    try {
      if (window.localStorage) window.localStorage.removeItem(RUN_SAVE.KEY);
    } catch (err) {
      // 忽略存储异常。
    }
  }

  function loadRunSave() {
    if (!RUN_SAVE) return null;
    try {
      const rawText = window.localStorage ? window.localStorage.getItem(RUN_SAVE.KEY) : null;
      if (!rawText) return null;
      const raw = JSON.parse(rawText);
      const run = RUN_SAVE.normalize(raw, {
        skills: SKILLS,
        engine,
        getStage,
        rules: RULES,
      });
      if (!run) {
        clearRunSave();
        return null;
      }
      return run;
    } catch (err) {
      clearRunSave();
      return null;
    }
  }

  function getModeStages(mode) {
    if (mode === 'classic') return CLASSIC_STAGES;
    return CHALLENGE_STAGES;
  }

  function getStage(mode, index) {
    const map = STAGE_MAPS[mode];
    return map ? map.get(Number(index)) || null : null;
  }

  function getChapter(chapterIndex) {
    return CHAPTER_MAP.get(Number(chapterIndex)) || null;
  }

  function getUnlocked(mode) {
    const bucket = state.progress[mode];
    return bucket ? clampInt(bucket.unlocked, 1, getModeStages(mode).length) : 1;
  }

  function getStageClear(mode, index) {
    const bucket = state.progress[mode];
    return bucket && bucket.clears ? bucket.clears[index] || null : null;
  }

  function getClearedCount(mode) {
    let count = 0;
    for (const stage of getModeStages(mode)) {
      if (getStageClear(mode, stage.index)) count += 1;
    }
    return count;
  }

  function getClassicResumeStage() {
    for (const stage of CLASSIC_STAGES) {
      if (!getStageClear('classic', stage.index)) return stage;
    }
    return CLASSIC_STAGES[0] || null;
  }

  function classicHomeLabel() {
    const cleared = getClearedCount('classic');
    const total = CLASSIC_STAGE_COUNT;
    const next = getClassicResumeStage();
    if (!next) return '经典关卡待配置';
    if (cleared >= total) return `已通关 ${cleared}/${total} · 点击重玩`;
    return `进度 ${cleared}/${total} · 第 ${next.index} 关 · ${next.n} 技能`;
  }

  function getPerfectCount(mode) {
    if (mode !== 'challenge') return 0;
    let count = 0;
    for (const stage of CHALLENGE_STAGES) {
      const entry = getStageClear('challenge', stage.index);
      if (entry && entry.perfect) count += 1;
    }
    return count;
  }

  function getBestBooksForCurrent() {
    if (!state.mode || !state.stage) return null;
    const entry = getStageClear(state.mode, state.stage.index);
    return entry ? entry.bestBooks : null;
  }

  function currentN() {
    return state.stage ? state.stage.n : 0;
  }

  function tierLabel(tier) {
    return (RULES.tierLabels && RULES.tierLabels[tier]) || tier;
  }

  function bookCategoryLabel(category) {
    return (category && RULES.bookCategoryLabels && RULES.bookCategoryLabels[category]) || '';
  }

  function attackTypeLabel(type) {
    const category = bookCategoryLabel(type);
    return category ? `${category}流` : '';
  }

  function supportTypeKey(types) {
    const list = Array.isArray(types) ? types : [];
    const physical = list.includes('physical');
    const spell = list.includes('spell');
    if (physical && spell) return 'both';
    if (physical) return 'physical';
    if (spell) return 'spell';
    return '';
  }

  function supportTypeLabel(types) {
    const key = supportTypeKey(types);
    if (key === 'both') return '物理·法术双型';
    if (key === 'physical') return '物理型';
    if (key === 'spell') return '法术型';
    return '';
  }

  function qualityOf(tier) {
    return tier === 'high' || tier === 'sp' ? 'red' : 'blue';
  }

  function formatBest(value) {
    return Number.isFinite(value) ? String(value) : '—';
  }

  function formatSpecialNames(names) {
    return (Array.isArray(names) ? names : []).map((name) => `「${esc(name)}」`).join('');
  }

  function wait(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function copyRect(rect) {
    if (!rect) return null;
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }

  /* ------------------------------ state ------------------------------ */

  const state = {
    screen: 'home',
    mode: null,
    chapter: null,
    stageIndex: null,
    stage: null,
    attackType: null,
    pet: [],
    cards: [],
    usedBooks: 0,
    busy: false,
    combo: 0,
    history: [],
    specialNames: [],
    modal: null,
    pendingAnimation: null,
    progress: loadProgress(),
  };

  function isSoundEnabled() {
    const settings = state.progress && state.progress.settings;
    return !settings || settings.sound !== false;
  }

  function playSfx(name, options) {
    if (!SFX || !isSoundEnabled()) return;
    SFX.play(name, options);
  }

  function unlockAudio() {
    if (SFX) SFX.unlock();
  }

  if (SFX) SFX.setEnabled(isSoundEnabled());

  let toastTimer = 0;
  let sortHintTimer = 0;
  let sortHintStartedAt = 0;

  function clearToast() {
    if (!toastRoot) return;
    window.clearTimeout(toastTimer);
    toastRoot.innerHTML = '';
  }

  function showToast(message) {
    if (!toastRoot) return;
    window.clearTimeout(toastTimer);
    toastRoot.innerHTML = `<div class="toast">${esc(message)}</div>`;
    toastTimer = window.setTimeout(() => {
      toastRoot.innerHTML = '';
    }, 2000);
  }

  /* ------------------------------ modal ------------------------------ */

  const CLASSIC_OPENING_NOTE = CLASSIC_STAGES
    .filter((stage) => stage.coreHigh > 0 || stage.forceBlue)
    .map((stage) => {
      const red = Math.max(0, Number(stage.coreHigh) || 0);
      const blue = Math.max(0, stage.n - red);
      const start = red > 0 ? `${red} 红 ${blue} 蓝起手` : '全蓝起手';
      return `第 ${stage.index} 关 ${stage.n} 技能（${start}${stage.forceBlue ? '，必定顶蓝' : ''}）`;
    })
    .join('、');

  const RULES_CONTENT = `
    <div class="rules-content">
      <h3>一轮怎么玩</h3>
      <p>每轮固定刷出 <strong>三张红书（高级兽决）</strong>：三张互不重复，也不会出现灵宠已有的技能。点击其中一张即立即打入灵宠，另外两张作废，然后进入下一轮。</p>
      <p><strong>兽决分类与流派</strong>：高级兽决按功能分为<strong>物理</strong>、<strong>法术</strong>、<strong>辅助</strong>三类。每局只启用一种攻击流派（关卡数据默认奇数关物理流、偶数关法术流）；物理书与法术书不会在同一局出现。每轮三张手牌至少两张为本局攻击类型、最多一张辅助兽决；攻击书不足时由辅助书补位。<strong>辅助型别</strong>：辅助再分物理型、法术型、双型；物理局只出物理型 / 双型辅助，法术局只出法术型 / 双型辅助。书卡辅助标签用颜色区分：橙=物理型、蓝=法术型、金=双型。</p>
      <p><strong>主书优先</strong>：物理主书为高级连击 / 高级必杀 / 高级偷袭 / 高级夜战 / 高级吸血；法术主书为高级魔之心 / 高级法术暴击 / 高级法术连击 / 高级法术波动。主书可用时优先进入手牌（书卡名字旁有“主”标记）；主书用尽后才轮到非主书攻击书与辅助书。</p>
      <p><strong>同类型表</strong>：同类型表里的互斥组，组内兽决同时只能出现一本。当前组为<strong>四系群法</strong>：地狱烈火 / 奔雷咒 / 水漫金山 / 泰山压顶；灵宠已有其中一本时其余三本不再出书，同一轮手牌也最多一本。后续可继续增加同类型组。</p>
      <p>经典模式用书不限。挑战中用尽限定次数或无法保留必达技能会失败，最后一本达标仍算成功。</p>

      <h3>技能格与模式</h3>
      <p>灵宠技能格固定 <strong>4 列 × 4 行，共 16 格</strong>，最多 16 个技能，所有技能都会显示。高级兽决与特殊技能是红格，低级 / 弱点兽决是蓝格；蓝格只来自开局初始技能，红书不会把红格变蓝。</p>
      <ul>
        <li><strong>经典模式</strong>：${CLASSIC_STAGE_COUNT} 关（技能数 ${CLASSIC_FIRST_N}-${CLASSIC_LAST_N}）；${CLASSIC_OPENING_NOTE ? `${CLASSIC_OPENING_NOTE}，其余关卡全蓝起手` : '每关全蓝起手'}；目标全红；无特殊技能。</li>
        <li><strong>挑战模式</strong>：${CHALLENGE_CHAPTER_COUNT} 大关 · ${CHALLENGE_STAGE_COUNT} 小关；大关技能数从 ${CHALLENGE_FIRST_N} 到 ${CHALLENGE_LAST_N}，每大关内的特殊技能数量线性递增到 ${MAX_SPECIALS} 个。</li>
        <li><strong>挑战开局</strong>：默认 4 个高级红格（物理流：高级必杀 / 高级连击 / 高级偷袭 / 高级吸血；法术流：高级法术暴击 / 高级法术波动 / 高级魔之心 / 高级法术连击）+ 本关特殊技能 + 其余蓝格。高级技能目标只统计高级兽决，特殊技能单独统计。若 4 红 + 特殊技能会占满全部格子，会自动减少红底，至少保留 1 个蓝格。</li>
        <li><strong>完美通关</strong>：挑战完成全部必达条件得一星，附加条件按关卡说明计星。三星为完美通关。开局核心被顶掉后重新打入不算保留。</li>
      </ul>

      <h3>打书规则（社区参考模型）</h3>
      <ul>
        <li><strong>技能顺序</strong>：所有兽决按顺序表排列，每次打书后重新排序。</li>
        <li><strong>随机顶书</strong>：每次随机顶掉一个现有技能，再把新兽决按顺序插入。</li>
        <li><strong>覆盖</strong>：被顶掉的是插入位紧邻的前 / 后技能，其他技能位置不变。</li>
        <li><strong>插入·前推 / 后推</strong>：被顶技能与插入位隔着其他技能，中间技能整体前移或后移。</li>
        <li><strong>跳位</strong>：部分技能互为冲突。例如高级神佑复生与力劈华山、须弥真言与再生、高级感知与鬼魂术、高级夜战与连击。冲突对象可能跳到端位并挤掉端位技能。</li>
        <li><strong>循环</strong>：新书顶掉最近 ${CYCLE_WINDOW} 次内刚打上的技能，且红格没有增加，会记录“循环”。它不改变概率，只是“白给”的结果。</li>
      </ul>

      <h3>本版说明</h3>
      <ul>
        <li>每轮手牌只有三张高级兽决；特殊技能不会进入手牌，只作为挑战开局的保留目标。</li>
        <li>物理 / 法术流派只约束高级兽决手牌与挑战红底核心；挑战特殊技能、经典蓝格起手不参与流派锁定。</li>
        <li>关卡数据在 <strong>config/stages.js</strong> 中配置：可改大关数、小关数、每关技能数、特殊技能数量、红底数量与 attackType（physical / spell / alternate）。当前共 ${CHALLENGE_CHAPTER_COUNT} 大关、${CHALLENGE_STAGE_COUNT} 小关。</li>
        <li>4×4 共 16 格，最多 16 个技能，所有技能都直接显示，不再有隐藏页。</li>
        <li>本版不做认证 / 天赋技能保护，也不做内丹、其他、进阶等页签。</li>
        <li>规则依据玩家社区讨论整理，<strong>不是网易官方内部公式</strong>；顺序表、冲突表与概率都是本作可调配置。</li>
        <li>技能图标与技能说明来自 cbg 目录；本作是非官方同人小游戏。</li>
      </ul>
      <div class="rule-note">提示：要退出本局，点左上角返回；主动返回后本局不保留。直接关闭或刷新页面会恢复到当前关卡，并还原灵宠技能、待用红书、用书数与战报。</div>
    </div>`;

  function renderModal() {
    if (!modalRoot) return;
    document.body.classList.toggle('modal-open', Boolean(state.modal));

    if (!state.modal) {
      modalRoot.innerHTML = '';
      return;
    }

    const modal = state.modal;
    let panel = '';

    if (['trialPreview', 'trialDetails', 'trialResult'].includes(modal.type)) {
      panel = trialPanel(modal);
    } else if (modal.type === 'rules') {
      panel = `
        <section class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="关闭玩法说明">${ICONS.close}</button>
          <div class="modal-body">
            <h2 class="modal-title" id="modal-title">玩法说明</h2>
            ${RULES_CONTENT}
            <div class="modal-actions">
              <button type="button" class="btn primary" data-action="close-modal" data-autofocus>知道了</button>
            </div>
          </div>
        </section>`;
    } else if (modal.type === 'settings') {
      const inGame = state.screen === 'game';
      const soundOn = isSoundEnabled();
      panel = `
        <section class="modal-panel settings-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="关闭设置">${ICONS.close}</button>
          <div class="modal-body">
            <h2 class="modal-title" id="modal-title">设置</h2>
            <p class="modal-lead">${inGame ? `当前：${esc(modeLabel())}。可以继续打书，也可以重新开始本局；直接关闭或刷新页面会自动恢复到当前关卡并还原本局进度。` : '进度、最佳用书、完美记录与未完成的本局都会自动保存在本机浏览器中。'}</p>
            <div class="settings-list">
              <button type="button" class="btn primary block" data-action="close-modal" data-autofocus>${inGame ? '继续打书' : '关闭'}</button>
              <button type="button" class="btn ghost block" data-action="open-rules">玩法说明</button>
              <button type="button" class="btn ghost block" data-action="toggle-sound" aria-pressed="${soundOn ? 'true' : 'false'}">音效：${soundOn ? '开' : '关'}</button>
              ${inGame ? `
              <button type="button" class="btn gold block" data-action="settings-restart">重新开始本局</button>
              <button type="button" class="btn ghost block" data-action="settings-leave">${state.mode === 'challenge' ? '返回挑战选关' : '返回主页'}</button>
              ` : ''}
              <button type="button" class="btn danger block" data-action="settings-clear-data">清除本地数据</button>
            </div>
          </div>
        </section>`;
    } else if (modal.type === 'confirm') {
      panel = `
        <section class="modal-panel confirm-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="取消">${ICONS.close}</button>
          <div class="modal-body">
            <h2 class="modal-title" id="modal-title">${esc(modal.title)}</h2>
            <p class="confirm-message">${esc(modal.message)}</p>
            <div class="modal-actions">
              <button type="button" class="btn ghost" data-action="close-modal" data-autofocus>取消</button>
              <button type="button" class="btn ${modal.danger ? 'danger' : 'primary'}" data-action="confirm-primary">${esc(modal.confirmLabel || '确定')}</button>
            </div>
          </div>
        </section>`;
    } else if (modal.type === 'victory') {
      const stage = getStage('classic', modal.stageIndex);
      const showNext = !!getStage('classic', stage.index + 1);
      const seal = !showNext ? '全通' : stage.n === 4 ? '四红' : '全红';
      const title = !showNext ? '经典全通' : stage.n === 4 ? '四红达成' : `${stage.n}技能 · 全红达成`;
      const subtitle = !showNext ? `${CLASSIC_STAGE_COUNT} 关全部通关，经典毕业！`
        : `${stage.n} 个技能格全部改红，灵宠成型！`;
      const badges = [];
      if (modal.newRecord) badges.push('<span class="new-record">新纪录</span>');
      const ribbonSub = !showNext ? '经典全通' : `${stage.n} 技能全红`;

      panel = `
        <section class="modal-panel victory-panel victory-scene" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <div class="modal-body">
          <div class="victory-hero" aria-hidden="true">
            <div class="hero-aurora"></div>
            <div class="hero-rays"></div>
            <div class="hero-halo"></div>
            <div class="hero-motes">${victoryHeroMotesHtml()}</div>
            <div class="beast-wrap">
            <div class="beast-float">${divineBeastHtml()}</div>
            </div>
            <div class="beast-ribbon">
              <span class="ribbon-kicker">本局神兽</span>
              <strong class="ribbon-title">神兽升级</strong>
              <span class="ribbon-sub">${esc(ribbonSub)}</span>
            </div>
            <div class="victory-seal">${seal}</div>
            <span class="hero-up-burst"></span>
            <div class="hero-flare"></div>
          </div>
          <div class="victory-content">
            <h2 class="modal-title victory-title" id="modal-title">${title}</h2>
            <p class="victory-subtitle">${subtitle}</p>
            <div class="win-stats">
              <div class="win-stat"><span>本局用书</span><strong>${modal.usedBooks}<small>本</small></strong></div>
              <div class="win-stat"><span>最佳用书</span><strong>${modal.bestBooks}<small>本</small></strong></div>
            </div>
            ${badges.length ? `<div class="win-badges">${badges.join('')}</div>` : ''}
            ${showNext ? `<div class="modal-actions">
              <button type="button" class="btn primary" data-action="victory-next" data-autofocus>下一关</button>
            </div>` : ''}
          </div>
          </div>
        </section>`;
    }

    modalRoot.innerHTML = `<div class="modal-overlay">${panel}</div>`;
    window.requestAnimationFrame(() => {
      if (!modalRoot) return;
      const auto = modalRoot.querySelector('[data-autofocus]');
      if (auto) auto.focus({ preventScroll: true });
    });
  }

  function openModal(modal) {
    clearToast();
    state.modal = modal;
    renderModal();
  }

  function closeModal() {
    if (!state.modal) return;
    state.modal = null;
    renderModal();
  }

  function openRulesModal() {
    openModal({ type: 'rules', dismissible: true });
  }

  function openSettingsModal() {
    if (state.busy) return;
    if (state.screen !== 'game' && state.screen !== 'home') return;
    openModal({ type: 'settings', dismissible: true });
  }

  function openConfirm({ title, message, confirmLabel, onConfirm, danger }) {
    openModal({ type: 'confirm', dismissible: true, title, message, confirmLabel, onConfirm, danger: Boolean(danger) });
  }

  function requestLeaveConfirm() {
    if (state.screen !== 'game' || state.busy) return;
    openConfirm({
      title: '离开本局？',
      message: '离开后本局灵宠、技能顺序和用书进度不会保留；直接关闭或刷新页面则能自动恢复。',
      confirmLabel: '离开',
      onConfirm: 'leave',
    });
  }

  function requestRestartConfirm() {
    if (state.screen !== 'game' || state.busy) return;
    openConfirm({
      title: '重新开始本局？',
      message: '当前灵宠、技能顺序、待用红书与用书数会重置。',
      confirmLabel: '重新开始',
      onConfirm: 'restart',
    });
  }

  function requestClearLocalDataConfirm() {
    openConfirm({
      title: '清除本地数据？',
      message: '将删除本机保存的经典 / 挑战进度、最佳用书、完美记录、设置与未完成的本局，并以新用户身份直接进入经典第 1 关，清除后无法恢复。',
      confirmLabel: '清除',
      onConfirm: 'clear-data',
      danger: true,
    });
  }

  function clearLocalData() {
    try {
      if (window.localStorage) window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error(err);
    }
    clearRunSave();
    state.progress = defaultProgress();
    writeProgress(state.progress);
    if (SFX) SFX.setEnabled(isSoundEnabled());
    if (!autoEnterClassicIfNeeded()) {
      goHome();
      showToast('本地数据已清除');
    } else {
      showToast('本地数据已清除，进入经典第 1 关');
    }
  }

  function toggleSound(button) {
    const next = !isSoundEnabled();
    if (next) {
      state.progress.settings = Object.assign({}, state.progress.settings, { sound: true });
      saveProgress();
      if (SFX) SFX.setEnabled(true);
      playSfx('toggleOn');
    } else {
      playSfx('click');
      state.progress.settings = Object.assign({}, state.progress.settings, { sound: false });
      saveProgress();
      if (SFX) SFX.setEnabled(false);
    }
    if (button) {
      button.textContent = next ? '音效：开' : '音效：关';
      button.setAttribute('aria-pressed', next ? 'true' : 'false');
    } else if (state.modal && state.modal.type === 'settings') {
      renderModal();
    }
  }

  function handleConfirmAction() {
    if (!state.modal || state.modal.type !== 'confirm') return;
    const intent = state.modal.onConfirm;
    closeModal();
    if (intent === 'restart') {
      startStage(state.mode, state.stageIndex);
    } else if (intent === 'leave') {
      exitCurrentGame();
    } else if (intent === 'clear-data') {
      clearLocalData();
    }
  }

  /* ------------------------------ game actions ------------------------------ */

  function resetRunState() {
    state.pet = [];
    state.attackType = null;
    state.cards = [];
    state.usedBooks = 0;
    state.busy = false;
    state.combo = 0;
    state.history = [];
    state.specialNames = [];
    state.initialCore = [];
    state.settled = false;
    state.legacy = false;
    state.pendingAnimation = null;
    cancelSortHints();
    clearRunSave();
    clearTransientFx();
  }

  function startStage(mode, stageIndex) {
    const stage = getStage(mode, stageIndex);
    if (mode === 'challenge' && stageIndex > getUnlocked(mode)) return;
    if (!stage) {
      showToast('关卡不存在，请返回主页');
      return;
    }
    clearToast();
    resetRunState();
    state.modal = null;
    state.screen = 'game';
    state.mode = mode;
    state.stageIndex = stage.index;
    state.stage = stage;
    state.chapter = mode === 'challenge' ? stage.chapter : null;
    const attackType = stage.attackType === 'physical' || stage.attackType === 'spell'
      ? stage.attackType
      : (stage.index % 2 === 1 ? 'physical' : 'spell');
    state.attackType = attackType;
    try {
      if (mode === 'classic') {
        state.pet = stage.coreHigh > 0
          ? engine.createChallengePet(stage.n, { specialCount: 0, coreHigh: stage.coreHigh, attackType })
          : engine.createClassicPet(stage.n);
      } else {
        state.pet = engine.createChallengePet(stage.n, { specialCount: stage.specials, coreHigh: stage.coreHigh, attackType });
      }
      state.specialNames = mode === 'challenge'
        ? state.pet.filter((entry) => entry.tier === 'sp').map((entry) => entry.name)
        : [];
      if (mode === 'challenge' && state.specialNames.length !== stage.specials) {
        throw new Error(`expected ${stage.specials} special skills, got ${state.specialNames.length}`);
      }
      if (mode === 'challenge') state.initialCore = state.pet.filter(s => s.tier === 'high').map(s => s.name);
      state.cards = engine.drawRound(state.pet, { attackType });
      writeRunSave();
    } catch (err) {
      console.error(err);
      showToast('初始化灵宠失败，请刷新重试');
      state.screen = 'home';
      state.mode = null;
      state.chapter = null;
      state.stageIndex = null;
      state.stage = null;
      state.attackType = null;
    }
    renderApp();
    const freshScreen = root.querySelector('.screen');
    if (freshScreen) freshScreen.scrollTop = 0;
    renderModal();
    document.body.classList.remove('modal-open');
  }

  function autoEnterClassicIfNeeded() {
    if (state.progress.userType !== 'new') return false;
    if (getClearedCount('classic') > 0) return false;
    const firstStage = CLASSIC_STAGES[0];
    if (!firstStage) return false;
    startStage('classic', firstStage.index);
    return true;
  }

  function resumeRunSave() {
    const run = loadRunSave();
    if (!run) return false;
    const stage = getStage(run.mode, run.stageIndex);
    if (!stage) {
      clearRunSave();
      return false;
    }
    clearToast();
    state.screen = 'game';
    state.mode = run.mode;
    state.stageIndex = stage.index;
    state.stage = stage;
    state.chapter = run.mode === 'challenge' ? stage.chapter : null;
    state.attackType = run.attackType;
    state.pet = run.pet;
    state.cards = run.cards;
    state.usedBooks = run.usedBooks;
    state.combo = run.combo;
    state.history = run.history;
    state.specialNames = run.specialNames;
    state.initialCore = run.initialCore;
    state.legacy = run.legacy;
    state.settled = run.settled;
    state.busy = false;
    state.modal = null;
    state.pendingAnimation = null;
    renderApp();
    const restoredScreen = root.querySelector('.screen');
    if (restoredScreen) restoredScreen.scrollTop = 0;
    document.body.classList.remove('modal-open');
    if (run.mode === 'challenge' && (run.won || run.failed)) {
      openModal(settleTrial(TrialGoals.evaluate(stage, state)));
      return true;
    }
    if (run.won) {
      // 全红后还没来得及弹出结算就被关闭：直接补结算，避免停留在没有手牌的全红盘面。
      const result = recordVictory();
      clearRunSave();
      openModal(result);
      return true;
    }
    window.setTimeout(() => {
      if (state.screen === 'game' && state.mode === run.mode && state.stageIndex === run.stageIndex) {
        showToast('已恢复上次未完成的本局');
      }
    }, 450);
    return true;
  }

  function goHome() {
    clearToast();
    resetRunState();
    state.mode = null;
    state.chapter = null;
    state.stageIndex = null;
    state.stage = null;
    state.modal = null;
    state.screen = 'home';
    renderApp();
    renderModal();
    document.body.classList.remove('modal-open');
  }

  function goChapters() {
    clearToast();
    resetRunState();
    state.mode = 'challenge';
    state.chapter = null;
    state.stageIndex = null;
    state.stage = null;
    state.modal = null;
    state.screen = 'chapters';
    renderApp();
    renderModal();
    document.body.classList.remove('modal-open');
  }

  function startNextClassicStage() {
    const stage = getClassicResumeStage();
    if (!stage) {
      showToast('经典关卡尚未配置');
      return;
    }
    startStage('classic', stage.index);
  }

  function goStageList(mode, chapterIndex) {
    if (mode !== 'challenge') {
      startNextClassicStage();
      return;
    }
    clearToast();
    resetRunState();
    state.mode = 'challenge';
    const chapter = getChapter(chapterIndex) || CHALLENGE_CHAPTERS[0];
    state.chapter = chapter ? chapter.index : 1;
    state.stageIndex = null;
    state.stage = null;
    state.modal = null;
    state.screen = 'stages';
    renderApp();
    renderModal();
    document.body.classList.remove('modal-open');
  }

  function exitCurrentGame() {
    if (state.mode === 'classic') {
      goHome();
    } else if (state.mode === 'challenge') {
      goStageList('challenge', state.chapter || 1);
    } else {
      goHome();
    }
  }

  function enableCards() {
    document.querySelectorAll('.book-card, .round-reroll').forEach((btn) => {
      btn.disabled = false;
    });
  }

  function settleTrial(verdict) {
    const result = { type: 'trialResult', mode: 'challenge', stageIndex: state.stageIndex,
      dismissible: false, perfect: verdict.stars === 3 };
    if (!state.settled) {
      if (verdict.won) recordVictory(verdict);
      state.settled = true;
      writeRunSave();
    }
    return result;
  }

  function finishResolution(anim) {
    if (!anim || state.pendingAnimation !== anim) return;
    state.pendingAnimation = null;
    const verdict = state.mode === 'challenge' ? TrialGoals.evaluate(state.stage, state) : null;
    if (verdict?.failed) {
      playSfx('failure');
      state.busy = false;
      openModal(settleTrial(verdict));
      return;
    }
    if (verdict ? verdict.won : anim.win) {
      // 胜利后先锁住操作并播完整屏流光，流光的 Promise 结束后才弹出升级/胜利界面。
      state.busy = true;
      const result = verdict ? settleTrial(verdict) : recordVictory();
      playSfx('victory', {
        perfect: result.perfect,
        final: !getStage(result.mode, result.stageIndex + 1),
      });
      const revealVictory = () => {
        if (state.screen !== 'game' || state.mode !== result.mode || state.stageIndex !== result.stageIndex) return;
        if (!verdict) clearRunSave();
        state.busy = false;
        openModal(result);
      };
      playVictoryFlow(result).then(revealVictory, (err) => {
        console.error(err);
        revealVictory();
      });
      return;
    }
    state.busy = false;
    enableCards();
    if (anim.specialLostNow) {
      const lostLabel = formatSpecialNames(anim.lostSpecialNames || []);
      playSfx('specialLost');
      if (verdict?.custom) showToast('已失去特殊技能' + lostLabel);
      else showToast(`特殊技能${lostLabel || ''}已掉：仍可继续全红通关，但本局无法完美通关`);
    }
    checkSortHintDue();
  }

  function recordVictory(verdict) {
    const used = state.usedBooks;
    const mode = state.mode;
    const stage = state.stage;

    if (mode === 'challenge') {
      state.progress.challenge = TrialGoals.updateProgress(state.progress.challenge,
        stage.index, CHALLENGE_STAGE_COUNT, used, verdict);
      saveProgress();
      return;
    }
    const old = getStageClear(mode, stage.index);
    const bestBooks = Math.min(old?.bestBooks ?? Infinity, used);
    state.progress.classic.clears[stage.index] = { bestBooks };
    state.progress.classic.unlocked = Math.min(
      CLASSIC_STAGE_COUNT, Math.max(getUnlocked('classic'), stage.index + 1)
    );
    saveProgress();
    return {
      type: 'victory', dismissible: false, mode, stageIndex: stage.index,
      stageN: stage.n, usedBooks: used, bestBooks, newRecord: bestBooks !== old?.bestBooks, perfect: false,
    };
  }

  function rerollCards() {
    if (state.screen !== 'game' || state.busy || state.modal || !state.cards.length) return;
    let nextCards = null;
    try {
      nextCards = engine.drawRound(state.pet, {
        attackType: state.attackType,
        excludeNames: state.cards.map((card) => card.name),
      });
    } catch (err) {
      console.error(err);
      showToast('兽决刷新失败，请重试');
      return;
    }
    if (!nextCards || nextCards.length !== state.cards.length) {
      showToast('没有可更换的兽决');
      return;
    }
    state.cards = nextCards;
    writeRunSave();
    renderApp();
  }

  function applyCard(index) {
    if (state.screen !== 'game' || state.busy || state.modal) return;
    const card = state.cards[index];
    if (!card) return;

    clearTransientFx();

    const cardEl = document.querySelector(`.book-card[data-index="${index}"]`);
    const cardRect = copyRect(cardEl ? cardEl.getBoundingClientRect() : null);
    const oldVisible = snapshotGrid();
    const oldUsed = state.usedBooks;

    let outcome;
    try {
      let activeEngine = engine;
      if (state.stage && state.stage.forceBlue && forcedBlueEngine) {
        const sorted = engine.sortPet(state.pet);
        const blueIndex = sorted.findIndex((entry) => engine.isBlueTier(entry.tier));
        if (blueIndex >= 0) {
          forcedBlueRngValue = (blueIndex + 0.5) / sorted.length;
          activeEngine = forcedBlueEngine;
        }
      }
      outcome = activeEngine.applyBook(state.pet, card.name, oldUsed);
    } catch (err) {
      console.error(err);
      showToast('打书失败，请重试');
      return;
    }

    const n = currentN();
    // Predict the hand to persist before animation. Only finishResolution settles the run.
    const verdict = state.mode === 'challenge'
      ? TrialGoals.evaluate(state.stage, { ...state, pet: outcome.pet, usedBooks: oldUsed + 1 }) : null;
    const win = verdict ? verdict.won : engine.redCount(outcome.pet) === n;
    const terminal = win || !!verdict?.failed;
    const lost = outcome.result.lost;
    const blueKnocked = outcome.result.redAfter > outcome.result.redBefore
      && Boolean(lost && qualityOf(lost.tier) === 'blue');
    const nextCombo = blueKnocked ? state.combo + 1 : 0;
    const lostSpecialNames = state.mode === 'challenge'
      ? state.specialNames.filter((name) => state.pet.some((entry) => entry.name === name)
        && !outcome.pet.some((entry) => entry.name === name))
      : [];
    const specialLostNow = lostSpecialNames.length > 0;
    let nextCards = [];
    if (!terminal) {
      try {
        nextCards = engine.drawRound(outcome.pet, { attackType: state.attackType });
      } catch (err) {
        console.error(err);
        showToast('兽决刷新失败，请重试');
        return;
      }
    }

    state.pet = outcome.pet;
    state.usedBooks = oldUsed + 1;
    state.combo = nextCombo;
    state.history.push({ ...outcome.result, n });
    if (state.history.length > 60) state.history.shift();
    state.cards = nextCards;
    // 先落盘再演出：即使此时关闭页面，重开也能还原到这次打书后的结果。
    writeRunSave();
    state.busy = true;

    const anim = {
      oldVisible,
      cardRect,
      card: { name: card.name, tier: card.tier, icon: card.icon, group: card.group },
      win,
      blueKnocked,
      combo: nextCombo,
      specialLostNow,
      lostSpecialNames,
      result: outcome.result,
    };
    state.pendingAnimation = anim;

    renderApp();
    runResolutionAnimation(anim).catch((err) => {
      console.error(err);
      finishResolution(anim);
    });
  }

  /* ------------------------------ rendering ------------------------------ */

  function renderApp() {
    if (!root) return;
    clearSortHintTimer();
    const oldScreen = root.querySelector('.screen');
    const keepGameScroll = Boolean(oldScreen && oldScreen.classList.contains('game-screen') && state.screen === 'game');
    const oldScrollTop = oldScreen ? oldScreen.scrollTop : 0;
    if (state.screen === 'home') {
      root.innerHTML = renderHome();
    } else if (state.screen === 'chapters') {
      root.innerHTML = renderChapters();
    } else if (state.screen === 'stages') {
      root.innerHTML = renderStageList();
      positionMap();
    } else if (state.screen === 'game') {
      const oldProgress = Number(oldScreen?.querySelector('.progress-track')?.getAttribute('aria-valuenow'));
      root.innerHTML = renderGame();
      const board = root.querySelector('.game-screen');
      if (!keepGameScroll || !state.pendingAnimation) board.classList.add('deal-in');
      if (keepGameScroll && state.pendingAnimation) {
        board.classList.add('book-used');
        const track = board.querySelector('.progress-track');
        const value = Number(track.getAttribute('aria-valuenow'));
        for (let i = Math.min(oldProgress, value); i < Math.max(oldProgress, value); i++) {
          track.children[i]?.classList.add('changed');
        }
      }
      playPetIdle();
      layoutSortHints();
      beginSortHintClock();
    }
    if (keepGameScroll) {
      const newScreen = root.querySelector('.screen');
      if (newScreen) newScreen.scrollTop = oldScrollTop;
    }
  }

  function modeLabel() {
    if (!state.stage) return '';
    if (state.mode === 'classic') return `经典模式 · 第 ${state.stage.index} 关 · ${state.stage.n} 技能`;
    return `挑战模式 · 第 ${state.stage.index} 关 · ${state.stage.n} 技能`;
  }

  function renderHome() {
    const classicProgress = classicHomeLabel();
    return `
      <div class="screen home-screen">
        <button type="button" class="icon-btn home-settings" data-action="open-settings" aria-label="设置">${ICONS.gear}</button>
        ${logoHtml()}
        <div class="home-cta">
          <button type="button" class="mode-btn jade" data-action="home-classic">
            <span class="mode-title">经典模式</span>
            <span class="mode-sub">${esc(classicProgress)}</span>
          </button>
          <button type="button" class="mode-btn red" data-action="home-challenge">
            <span class="mode-title">挑战模式</span>
            <span class="mode-sub">${CHALLENGE_FIRST_N}-${CHALLENGE_LAST_N}技能 · ${CHALLENGE_STAGE_COUNT}关</span>
          </button>
        </div>
      </div>`;
  }

  function renderChapters() {
    const unlocked = getUnlocked('challenge');
    const clearedTotal = getClearedCount('challenge');
    const perfectTotal = getPerfectCount('challenge');

    const rows = CHALLENGE_CHAPTERS.map((chapter) => {
      const total = chapter.stages.length;
      const cleared = chapter.stages.filter((stage) => getStageClear('challenge', stage.index)).length;
      const perfect = chapter.stages.filter((stage) => {
        const clear = getStageClear('challenge', stage.index);
        return Boolean(clear && clear.perfect);
      }).length;
      const locked = chapter.firstIndex > unlocked;
      const allClear = cleared === total;
      const allPerfect = allClear && perfect === total;
      const current = !locked && !allClear && unlocked >= chapter.firstIndex;
      let stateText = '可挑战';
      let stateIcon = ICONS.spark;
      if (locked) {
        stateText = '未解锁';
        stateIcon = ICONS.lock;
      } else if (allPerfect) {
        stateText = '完美通关';
        stateIcon = ICONS.crown;
      } else if (allClear) {
        stateText = '已通关';
        stateIcon = ICONS.check;
      } else if (cleared > 0 || unlocked > chapter.firstIndex) {
        stateText = '进行中';
      }
      const cls = `${locked ? 'locked' : (allPerfect ? 'cleared perfect' : (allClear ? 'cleared' : 'open'))}${current ? ' current' : ''}`;
      const aria = `第 ${chapter.index} 大关，${chapter.n} 技能，${total} 小关，${stateText}，已通关 ${cleared}/${total}${perfect ? `，完美 ${perfect}/${total}` : ''}`;
      return `
        <button type="button" class="chapter-row ${cls}" data-action="open-chapter" data-chapter="${chapter.index}" aria-label="${esc(aria)}">
          <span class="chapter-badge" aria-hidden="true">${String(chapter.index).padStart(2, '0')}</span>
          <span class="chapter-info">
            <span class="chapter-title">第 ${chapter.index} 大关 <b>· ${chapter.n} 技能</b></span>
            <span class="chapter-meta">${total} 小关 · 特殊 ${chapter.specialMin}→${chapter.specialMax}</span>
          </span>
          <span class="chapter-side">
            <span class="chapter-state">${stateIcon}<span>${stateText}</span></span>
            <span class="chapter-progress">通关 ${cleared}/${total}${perfect ? ` · 完美 ${perfect}` : ''}</span>
          </span>
          <span class="chapter-arrow" aria-hidden="true">${ICONS.chevron}</span>
        </button>`;
    }).join('');

    return `
      <div class="screen stage-screen chapter-screen">
        <header class="topbar">
          <button type="button" class="icon-btn" data-action="chapters-back" aria-label="返回主页">${ICONS.back}</button>
          <div class="topbar-title">
            <h1>挑战模式</h1>
            <p>${CHALLENGE_STAGE_COUNT} 关 · ${CHALLENGE_FIRST_N}-${CHALLENGE_LAST_N} 技能 · 完美改书</p>
          </div>
          <div class="topbar-side" aria-hidden="true"></div>
        </header>
        <div class="stage-summary">
          <div>
            <h2>选择大关</h2>
            <p>技能越多，特殊越多；保全部特殊才完美</p>
          </div>
          <span class="stage-progress">已通关 ${clearedTotal}/${CHALLENGE_STAGE_COUNT}${perfectTotal ? ` · 完美 ${perfectTotal}` : ''}</span>
        </div>
        <div class="chapter-list">${rows}</div>
        <div class="stage-note">
          <strong>说明：</strong>每个大关含多个小关；同一大关内技能数相同，特殊技能数量按小关线性递增到 ${MAX_SPECIALS} 个。点击关卡查看必达与附加条件，重玩保留最佳星级。
        </div>
      </div>`;
  }

  function trialStars(count) {
    return `<span class="trial-stars" aria-label="${count} 星">${[1, 2, 3].map(i =>
      `<i class="${i <= count ? 'lit' : ''}" style="--i:${i}" aria-hidden="true">★</i>`).join('')}</span>`;
  }

  function renderStageList() {
    const chapter = getChapter(state.chapter);
    const levels = chapter.stages;
    const unlocked = getUnlocked('challenge');
    const points = levels.map((stage, i) => ({
      x: [31, 52, 75, 64, 34, 23, 45, 74, 65, 39][i % 10],
      y: 82 + (levels.length - i - 1) * 106,
    }));
    const height = points[0].y + 94;
    let stars = 0;
    const nodes = levels.map((stage, i) => {
      const { index } = stage;
      const clear = getStageClear('challenge', index);
      const locked = index > unlocked;
      const status = locked ? 'locked' : clear ? 'done' : 'current';
      const count = clear?.stars || 0;
      stars += count;
      return `<button type="button" data-action="start-stage" data-index="${index}"
        class="trial-node ${status}" style="left:${points[i].x}%;top:${points[i].y}px"
        aria-label="第${index}关，${locked ? '未解锁' : clear ? '已通关 ' + count + '星' : '可挑战'}" ${locked ? 'disabled' : ''}>
        <span class="trial-stone"></span><b>${index}</b>
        ${locked ? ICONS.lock : trialStars(count)}
      </button>`;
    }).join('');
    const paths = points.slice(1).map(({x,y}, i) => {
      const prev = points[i];
      return `<path d="M${prev.x * 4} ${prev.y} C${prev.x * 4} ${y + 40} ${x * 4} ${y + 66} ${x * 4} ${y}"
        class="${levels[i + 1].index <= unlocked ? 'lit' : ''}"/>`;
    }).join('');
    return `<main class="screen trial-map">
      <header><button data-action="stages-back" aria-label="返回章节"></button>
        <h1>灵境试炼</h1><span>★ ${stars}/${levels.length * 3}</span>
        <h2>第 ${chapter.index} 大关 · ${chapter.n} 技能</h2></header>
      <div class="trial-scroll"><div class="trial-road" style="height:${height}px">
        <svg viewBox="0 0 400 ${height}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>
        ${nodes}
      </div></div>
    </main>`;
  }

  function positionMap() {
    const scroller = root.querySelector('.trial-scroll');
    const focus = scroller.querySelector('.current') || scroller.querySelector('.trial-node:last-child');
    scroller.scrollTop = state.mapReturn?.chapter === state.chapter
      ? state.mapReturn.top : focus.offsetTop - scroller.clientHeight * .45;
  }

  function trialPanel(modal) {
    const stage = getStage('challenge', modal.stageIndex);
    const preview = modal.type === 'trialPreview';
    const result = modal.type === 'trialResult';
    const v = preview ? TrialGoals.evaluate(stage) : TrialGoals.evaluate(stage, state);
    const success = result && v.won;
    const best = getStageClear('challenge', stage.index);
    const next = success && getStage('challenge', stage.index + 1);
    const title = `第 ${stage.index} 关 · ${esc(!preview && state.legacy ? '原规则试炼' : stage.name || stage.n + ' 技能试炼')}`;
    let order = 0;
    const row = r => {
      const max = r.type === 'maxBooksUsed';
      const text = r.type === 'noBlue' ? (preview ? '无蓝书' : '剩余蓝书') : esc(r.label);
      const value = preview ? (max ? r.target + ' 本' : ['noBlue','hasSkills'].includes(r.type) ? '' : '≥ ' + r.target)
        : r.actual + (r.type === 'noBlue' ? ' 个' : ' / ' + r.target);
      return `<div class="trial-row ${r.type}" style="--i:${order++}"><span>${text}</span><b>${value}</b>
        ${preview ? '' : `<i class="${r.done ? 'met' : ''}">${r.done ? '✓' : '−'}</i>`}</div>`;
    };
    const button = (action, label, primary = false) =>
      `<button data-action="${action}" ${primary ? 'class="main" data-autofocus' : ''}>${label}</button>`;
    return `<section class="trial-panel ${result ? (success ? 'success' : 'failure') : ''}" role="dialog" aria-modal="true" aria-labelledby="trial-title">
      ${result ? '' : '<button class="trial-close" data-action="close-modal" aria-label="关闭">×</button>'}
      <h2 id="trial-title">${result ? success ? '挑战成功' : '挑战失败' : title}</h2>
      ${preview ? `<small>历史最佳</small>${trialStars(best?.stars || 0)}` : ''}
      ${result ? `${success ? trialStars(v.stars) : `<p>${v.reason}</p>`}<h3>${title}</h3>` : ''}
      <h4>必达条件</h4>${v.required.map(row).join('')}
      ${v.optional.length ? `<h4>附加条件 · 每项${v.custom ? '一' : '两'}星</h4>${v.optional.map(row).join('')}` : ''}
      ${v.limit ? `<div class="trial-limit">${row({ ...v.limit, label: '本关用书上限' })}</div>` : ''}
      ${preview ? '' : `<p>本局用书 ${state.usedBooks} 本${success && best ? `　最高 ${best.stars} 星 · 最少 ${best.bestBooks} 本` : ''}</p>`}
      <footer>${preview ? button('begin-trial', '开始挑战', true) : !result ? button('close-modal', '继续挑战', true)
        : success ? button('retry-trial', '重新挑战') + button(next ? 'next-trial' : 'trial-map', next ? '下一关' : '返回地图', true)
        : button('trial-map', '返回地图') + button('retry-trial', '重新挑战', true)}</footer>
      ${next ? '<button class="trial-return" data-action="trial-map">返回地图</button>' : ''}
    </section>`;
  }

  function petCellHtml(skill, index) {
    const quality = qualityOf(skill.tier);
    const sp = skill.tier === 'sp';
    const red = quality === 'red';
    const slotLabel = sp ? '超级格' : (red ? '红格' : '蓝格');
    const badgeHtml = sp ? '<span class="skill-badge">超</span>' : '';
    const name = esc(skill.name);
    return `
      <div class="skill-cell filled quality-${quality}${sp ? ' sp' : ''}" role="img" data-name="${name}" data-index="${index}" data-quality="${quality}" data-sp="${sp ? '1' : '0'}" aria-label="${name}，${esc(tierLabel(skill.tier))}，${slotLabel}">
        ${atlasIconHtml(skill.icon, 'skill-icon')}
        ${badgeHtml}
        ${sp ? '<span class="skill-star" aria-hidden="true">★</span>' : ''}
      </div>`;
  }

  function cardHtml(card, index, disabled) {
    const group = card.group === 'high' ? 'high' : (card.group === 'sp' ? 'sp' : 'blue');
    const isMain = card.main === true;
    const category = card.category && RULES.bookCategoryLabels && RULES.bookCategoryLabels[card.category]
      ? card.category
      : null;
    const supportKey = category === 'support' ? supportTypeKey(card.types) : '';
    const supportText = category === 'support' ? supportTypeLabel(card.types) : '';
    const categoryHtml = category
      ? `<span class="book-category category-${category}${supportKey ? ` support-${supportKey}` : ''}">${esc(bookCategoryLabel(category))}</span>`
      : '';
    const categoryAria = category
      ? (supportText ? `，${esc(supportText)}辅助` : `，${esc(bookCategoryLabel(category))}类`)
      : '';
    const titleText = [tierLabel(card.tier), category ? bookCategoryLabel(category) : '', supportText, isMain ? '主书' : '']
      .filter(Boolean)
      .join(' · ');
    return `
      <button type="button" class="book-card group-${group}${isMain ? ' main-book' : ''}" data-action="play-card" data-index="${index}" ${disabled ? 'disabled' : ''} title="${esc(titleText)}" aria-label="使用${esc(card.name)}，${esc(tierLabel(card.tier))}${categoryAria}${isMain ? '，主书' : ''}">
        <span class="book-meta">
          <span class="book-tier">${esc(tierLabel(card.tier))}</span>
          ${categoryHtml}
        </span>
        <span class="book-icon">${atlasIconHtml(card.icon, 'skill-icon')}</span>
        <span class="book-name">${esc(card.name)}${isMain ? '<span class="main-mark" aria-hidden="true">主</span>' : ''}</span>
      </button>`;
  }

  function battleLogHtml() {
    const maxShown = 40;
    const entries = state.history.slice(-maxShown).reverse();
    if (!entries.length) {
      const goalTip = state.mode === 'challenge'
        ? '完成全部必达条件即可通关，点击目标查看详情。'
        : '红格全部点亮即达成。';
      return `
        <section class="battle-log" aria-label="本局战报">
          <div class="battle-log-head"><span>本局战报</span><span>暂无记录</span></div>
          <div class="battle-log-empty">
            <strong>第一局 · 打书流程</strong>
            <div class="log-empty-step"><b>1</b><span>每轮三张红书（高级兽决），选一张点击立即打入。</span></div>
            <div class="log-empty-step"><b>2</b><span>${esc(goalTip)}</span></div>
          </div>
        </section>`;
    }

    const items = entries.map((res) => {
      const primaryLabel = PRIMARY_LABELS[res.primary] || res.primary;
      const specialLost = Boolean(res.lost && res.lost.tier === 'sp');
      const page = (hidden) => hidden ? '<span class="page-tag">第2页</span>' : '';
      const applied = `<b>${esc(res.applied.name)}</b>${page(res.addedHidden)}`;
      const lost = `<b>${esc(res.lost.name)}</b>${page(res.lostHidden)}`;
      let detail;
      if (res.jumped) {
        detail = `${applied} 打入，${esc(res.conflictPartner)} 跳${res.jumpSide === 'front' ? '前' : '后'}排，${lost} 被挤出`;
      } else {
        detail = `${applied} 顶掉 ${lost}`;
      }
      const deltaClass = res.redAfter > res.redBefore ? 'red-up' : (res.redAfter < res.redBefore ? 'red-down' : '');
      return `
        <div class="log-item">
          <div class="log-item-head">
            <span class="log-round">第${res.round}轮</span>
            <span class="result-tag primary-${esc(res.primary)}">${esc(primaryLabel)}</span>
            ${res.cycle ? '<span class="log-cycle">循环</span>' : ''}
            ${specialLost ? '<span class="log-cycle special-lost">特殊已掉</span>' : ''}
            <span class="log-delta ${deltaClass}">${res.redBefore}/${res.n} → ${res.redAfter}/${res.n}</span>
          </div>
          <div class="log-text">${detail}</div>
        </div>`;
    }).join('');

    return `
      <section class="battle-log" aria-label="本局战报">
        <div class="battle-log-head"><span>本局战报</span><span>最近 ${entries.length} 步</span></div>
        <div class="battle-log-list">${items}</div>
      </section>`;
  }

  function specialGoalHtml(v) {
    const short = { highCount: '红', preserveSpecials: '特', preserveInitialCore: '核',
      noBlue: '蓝', hasSkills: '指定', maxBooksUsed: '用' };
    const parts = v.required.map(r => r.type === 'noBlue' ? '余蓝' + r.actual : `${short[r.type]}${r.actual}/${r.target}`);
    if (!v.custom && v.optional.length) parts.push(`特${v.optional[0].actual}/${v.optional[0].target}`);
    if (v.limit) parts.push(`余${v.limit.target - state.usedBooks}本`);
    return `<button class="special-goal trial-chip" data-action="trial-details" aria-label="查看挑战条件">
      <span>${parts.join('·')}</span> ›</button>`;
  }

  function sortHintInsertIndex(card, sortedPet) {
    const rank = engine.rankOf(card.name);
    return sortedPet.reduce((count, entry) => (
      count + (engine.rankOf(entry.name) < rank ? 1 : 0)
    ), 0);
  }

  function sortHintsHtml(cards, sortedPet) {
    if (!cards.length) return '';
    return cards.map((card, index) => {
      const insert = sortHintInsertIndex(card, sortedPet);
      return `<span class="sort-hint" data-insert="${insert}" data-index="${index}">${atlasIconHtml(card.icon, 'sort-hint-icon')}</span>`;
    }).join('');
  }

  // 把三张手牌按技能顺序表插到当前 4×4 序列的缝隙位置；行末插入位挂在该行右侧边缘。
  function layoutSortHints() {
    if (!root) return;
    const grid = root.querySelector('.skill-grid');
    const overlay = grid ? grid.querySelector('.sort-hints') : null;
    if (!grid || !overlay) return;
    const cellEls = Array.from(grid.children).filter((node) => node.classList && node.classList.contains('skill-cell'));
    if (cellEls.length < 16) return;
    const tokens = Array.from(overlay.querySelectorAll('.sort-hint'));
    if (!tokens.length) return;
    const gridRect = grid.getBoundingClientRect();
    const rects = cellEls.map((node) => node.getBoundingClientRect());
    const rowGap = Math.max(2, rects[4].top - rects[0].bottom);
    const groups = new Map();
    for (const token of tokens) {
      const raw = Number(token.dataset.insert);
      const insert = Number.isFinite(raw) ? Math.max(0, Math.min(cellEls.length, Math.round(raw))) : 0;
      if (!groups.has(insert)) groups.set(insert, []);
      groups.get(insert).push(token);
    }
    for (const [insert, group] of groups) {
      let x;
      let y;
      let axis;
      if (insert <= 0) {
        const first = rects[0];
        x = first.left;
        y = first.top + first.height / 2;
        axis = 'y';
      } else {
        const prev = rects[Math.min(insert, rects.length) - 1];
        if (insert % 4 === 0) {
          // 行末插入位挂在上一行最后一格的右侧，不要沉到下一行的下边。
          x = prev.right;
          y = prev.top + prev.height / 2;
          axis = 'y';
        } else {
          const next = insert < rects.length ? rects[insert] : null;
          x = next ? (prev.right + next.left) / 2 : prev.right + rowGap / 2;
          y = prev.top + prev.height / 2;
          axis = 'y';
        }
      }
      const size = Math.max(14, group[0].offsetWidth || 20);
      const step = size * 0.84;
      group.forEach((token, index) => {
        const offset = (index - (group.length - 1) / 2) * step;
        const px = axis === 'x' ? x + offset : x;
        const py = axis === 'y' ? y + offset : y;
        token.style.left = `${(px - gridRect.left).toFixed(2)}px`;
        token.style.top = `${(py - gridRect.top).toFixed(2)}px`;
        token.style.setProperty('--hint-delay', `${(Number(token.dataset.index) || 0) * 90}ms`);
      });
    }
  }

  function clearSortHintTimer() {
    if (sortHintTimer) {
      window.clearTimeout(sortHintTimer);
      sortHintTimer = 0;
    }
  }

  function cancelSortHints() {
    clearSortHintTimer();
    const overlay = root ? root.querySelector('.sort-hints') : null;
    if (overlay) overlay.classList.remove('show');
  }

  function armSortHintTimer(delay) {
    clearSortHintTimer();
    sortHintTimer = window.setTimeout(() => {
      sortHintTimer = 0;
      checkSortHintDue();
    }, Math.max(0, delay));
  }

  function checkSortHintDue() {
    if (sortHintTimer) return;
    if (state.screen !== 'game' || state.modal || !state.cards.length) return;
    if (state.busy) return;
    const elapsed = Date.now() - sortHintStartedAt;
    if (elapsed < SORT_HINT_DELAY_MS) {
      armSortHintTimer(SORT_HINT_DELAY_MS - elapsed);
      return;
    }
    const overlay = root ? root.querySelector('.sort-hints') : null;
    if (!overlay) return;
    layoutSortHints();
    overlay.classList.add('show');
  }

  function beginSortHintClock() {
    cancelSortHints();
    sortHintStartedAt = Date.now();
    if (state.screen !== 'game' || state.modal || !state.cards.length) return;
    armSortHintTimer(SORT_HINT_DELAY_MS);
  }

  function interruptPendingSortHint() {
    if (state.screen !== 'game' || !state.cards.length || state.busy) return;
    const overlay = root ? root.querySelector('.sort-hints') : null;
    if (overlay && overlay.classList.contains('show')) return;
    clearSortHintTimer();
  }

  function renderGame() {
    const pet = engine.sortPet(state.pet);
    const n = pet.length;
    const trial = state.mode === 'challenge' ? TrialGoals.evaluate(state.stage, state) : null;
    const red = trial?.meter.value ?? engine.redCount(pet);
    const total = trial?.meter.total ?? n;
    const isClassic = state.mode === 'classic';
    const stage = state.stage;
    const initialRed = isClassic ? Math.max(0, Number(stage.coreHigh) || 0) : 0;
    const initialBlue = Math.max(0, n - initialRed);
    const title = `${isClassic ? '经典' : '挑战'}·第${stage.index}关`;
    const subtitle = isClassic
      ? `${n} 技能 · ${initialRed > 0 ? `${initialRed} 红 ${initialBlue} 蓝起手` : '全蓝起手'}`
      : `第 ${stage.chapter} 大关 · ${n} 技能 · 特殊×${stage.specials}`;
    const progressLabel = trial?.meter.label ?? (n === 4 ? '四红进度' : '全红进度');
    const statLeadValue = esc(formatBest(getBestBooksForCurrent()));
    const visible = pet.slice(0, Math.min(n, VISIBLE_SLOTS));
    const pageHint = '4×4 技能格';
    const headChip = isClassic
      ? `<span class="page-hint">${pageHint}</span>`
      : (specialGoalHtml(trial) || `<span class="page-hint">${pageHint}</span>`);
    const cells = [];

    for (let i = 0; i < VISIBLE_SLOTS; i += 1) {
      if (i < visible.length) {
        cells.push(petCellHtml(visible[i], i));
      } else {
        cells.push('<div class="skill-cell empty" aria-hidden="true"></div>');
      }
    }

    const cards = state.cards.length
      ? state.cards.map((card, i) => cardHtml(card, i, state.busy)).join('')
      : '';

    const hasCurrentRound = state.cards.length > 0;
    const sortHints = hasCurrentRound ? sortHintsHtml(state.cards, pet) : '';
    const roundNo = state.usedBooks + 1;
    const roundPill = hasCurrentRound ? `第 ${roundNo} 轮` : '本局完成';
    const attackTypeText = attackTypeLabel(state.attackType);
    const attackTypeChip = attackTypeText
      ? `<span class="pet-type type-${state.attackType}" title="本局流派">${esc(attackTypeText)}</span>`
      : '';
    const roundHint = isClassic ? (n === 4 ? '四红达成' : '全红达成') : '本局结束';
    const roundAction = hasCurrentRound
      ? `<button type="button" class="round-reroll" data-action="reroll-cards" aria-label="换一批兽决"${state.busy ? ' disabled' : ''}>换一批</button>`
      : `<span class="round-hint">${roundHint}</span>`;

    return `
      <div class="screen game-screen${SHOW_BATTLE_LOG ? '' : ' battle-log-hidden'}">
        <header class="topbar game-top">
          <button type="button" class="icon-btn" data-action="game-back" aria-label="返回"></button>
          <div class="topbar-title">
            <h1>${esc(title)}</h1>
            <p>${esc(subtitle)}</p>
          </div>
          <button type="button" class="icon-btn" data-action="open-settings" aria-label="设置"></button>
        </header>

        <section class="stat-row" aria-label="用书记录">
          <div class="stat-chip best">
            <div>
              <span class="stat-label">最佳用书</span>
              <strong class="stat-value">${statLeadValue}</strong>
            </div>
          </div>
          <div class="stat-chip current">
            <div>
              <span class="stat-label">本局用书</span>
              <strong class="stat-value">${state.usedBooks}</strong>
            </div>
          </div>
        </section>

        <section class="progress-section">
          <div class="progress-head">
            <span>${progressLabel}</span>
            <strong>${red}/${total}</strong>
          </div>
          <div class="progress-track" role="progressbar" aria-label="${progressLabel}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${red}">
            ${Array.from({ length: total }, (_, i) => '<i class="'+ (i < red ? 'progress-fill' : 'progress-empty') +'"></i>').join('')}
          </div>
        </section>

        <section class="pet-panel" aria-label="灵宠打书台">
          <div class="pet-side">
            ${attackTypeChip}
            ${petPortraitHtml()}
            <span class="pet-name">灵宠</span>
            <span class="pet-count">${n} 技能</span>
          </div>
          <div class="pet-main">
            <div class="pet-main-head">
              <span class="panel-tag">打书台</span>
              ${headChip}
            </div>
            <div class="skill-grid" role="group" aria-label="灵宠技能格">
              ${cells.join('')}
              <div class="sort-hints" aria-hidden="true">${sortHints}</div>
            </div>
          </div>
        </section>

        ${SHOW_BATTLE_LOG ? battleLogHtml() : ''}

        <div class="round-line">
          <span class="round-pill">${roundPill}</span>
          ${roundAction}
        </div>

        ${hasCurrentRound ? `<section class="book-tray" aria-label="待用红书">${cards}</section>` : ''}
      </div>`;
  }

  /* ------------------------------ result animation ------------------------------ */

  function victoryCinematicHtml(modal) {
    const copy = victoryFlowCopy(modal);
    const palette = ['#ffe6a0', '#fff4ce', '#a8f0d8', '#ffce6c', '#ff9c7b'];
    const motes = Array.from({ length: 34 }, (_, i) => {
      const left = (i * 37 + 11) % 100;
      const top = (i * 53 + 19) % 100;
      const size = 2 + (i % 5) * 0.8;
      const dx = ((i % 7) - 3) * 14;
      const dy = -30 - (i % 6) * 12;
      const dur = 1.05 + (i % 5) * 0.16;
      const delay = (i % 10) * 0.08;
      return `<span class="vc-mote" style="left:${left}%;top:${top}%;--size:${size.toFixed(1)}px;--dx:${dx}px;--dy:${dy}px;--dur:${dur.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--color:${palette[i % palette.length]}"></span>`;
    }).join('');
    return `
      <div class="vc-backdrop"></div>
      <div class="vc-rays"></div>
      <div class="vc-sweep sweep-one"></div>
      <div class="vc-sweep sweep-two"></div>
      <div class="vc-pillar"></div>
      <div class="vc-bloom"></div>
      <div class="vc-beams">
        <span class="vc-beam beam-a"></span>
        <span class="vc-beam beam-b"></span>
        <span class="vc-beam beam-c"></span>
        <span class="vc-beam beam-d"></span>
      </div>
      <div class="vc-rings">
        <span class="vc-ring ring-a"></span>
        <span class="vc-ring ring-b"></span>
        <span class="vc-ring ring-c"></span>
      </div>
      <div class="vc-motes">${motes}</div>
      <div class="vc-emblem">
        <span class="vc-emblem-ring"></span>
        <div class="vc-emblem-inner">
          <span class="vc-kicker">${esc(copy.kicker)}</span>
          <strong class="vc-emblem-title">${esc(copy.title)}</strong>
          <span class="vc-emblem-sub">${esc(copy.sub)}</span>
        </div>
      </div>
      <div class="vc-flash"></div>`;
  }

  function playVictoryFlow(modal) {
    if (prefersReducedMotion()) return wait(70);
    return new Promise((resolve) => {
      let node = null;
      let settled = false;
      const timers = [];
      const finish = () => {
        if (settled) return;
        settled = true;
        timers.forEach((timer) => window.clearTimeout(timer));
        if (node && node.isConnected) node.remove();
        resolve();
      };
      try {
        node = document.createElement('div');
        node.className = 'victory-cinematic';
        node.setAttribute('aria-hidden', 'true');
        node.innerHTML = victoryCinematicHtml(modal);
        document.body.appendChild(node);
        timers.push(window.setTimeout(() => {
          if (node && node.isConnected) node.classList.add('leaving');
        }, 1240));
        timers.push(window.setTimeout(finish, 1600));
      } catch (err) {
        console.error(err);
        finish();
      }
    });
  }

  const transientFx = new Set();
  const transientTimers = new Set();

  function trackFx(node, ttl) {
    if (!node) return;
    transientFx.add(node);
    window.setTimeout(() => {
      transientFx.delete(node);
      if (node.isConnected) node.remove();
    }, ttl);
  }

  function scheduleTransient(delay, fn) {
    if (!(delay > 0)) {
      fn();
      return;
    }
    const timer = window.setTimeout(() => {
      transientTimers.delete(timer);
      fn();
    }, delay);
    transientTimers.add(timer);
  }

  function clearTransientFx() {
    transientTimers.forEach((timer) => window.clearTimeout(timer));
    transientTimers.clear();
    transientFx.forEach((node) => {
      if (node.isConnected) node.remove();
    });
    transientFx.clear();
    if (fxLayer) {
      fxLayer
        .querySelectorAll('.combo-float, .success-tag, .success-flash, .success-ring, .success-spark, .impact-flash, .shatter-shard')
        .forEach((node) => node.remove());
    }
    document
      .querySelectorAll('.pet-panel.success-pulse, .progress-section.success-pulse, .pet-main.success-shake, .skill-grid.cover-shake')
      .forEach((node) => node.classList.remove('success-pulse', 'success-shake', 'cover-shake'));
  }

  function spawnFxSpark(x, y, dx, dy, size, color, duration) {
    if (!fxLayer) return;
    const spark = document.createElement('span');
    spark.className = 'success-spark';
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.width = `${size}px`;
    spark.style.height = `${size}px`;
    spark.style.background = color;
    spark.style.boxShadow = `0 0 ${Math.round(size * 2.4)}px ${color}`;
    fxLayer.appendChild(spark);
    if (typeof spark.animate === 'function') {
      spark.animate(
        [
          { transform: 'translate(-50%, -50%) translate(0px, 0px) scale(1)', opacity: 1 },
          { transform: `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.22)`, opacity: 0 },
        ],
        { duration, easing: 'cubic-bezier(0.16, 0.74, 0.3, 1)', fill: 'both' }
      );
    }
    trackFx(spark, duration + 90);
  }

  function spawnFxSparks(x, y, count, palette, spread) {
    const colors = palette && palette.length ? palette : ['#ffe58a', '#ffbe4d'];
    const phase = Math.random() * Math.PI * 2;
    const scale = Number.isFinite(spread) ? spread : 1;
    for (let i = 0; i < count; i += 1) {
      const angle = phase + (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const distance = (28 + Math.random() * 40) * scale;
      spawnFxSpark(
        x,
        y,
        Math.cos(angle) * distance,
        Math.sin(angle) * distance - 8,
        3 + Math.random() * 3.5,
        colors[i % colors.length],
        460 + Math.random() * 300
      );
    }
  }

  function spawnFxRing(x, y, size, delay, color) {
    if (!fxLayer) return;
    const ring = document.createElement('span');
    ring.className = 'success-ring';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.width = `${size}px`;
    ring.style.height = `${size}px`;
    ring.style.setProperty('--ring-color', color);
    ring.style.animationDelay = `${delay}ms`;
    fxLayer.appendChild(ring);
    trackFx(ring, 820 + delay);
  }

  function spawnFxFlash(x, y) {
    if (!fxLayer) return;
    const flash = document.createElement('div');
    flash.className = 'success-flash';
    flash.style.setProperty('--fx-x', `${x}px`);
    flash.style.setProperty('--fx-y', `${y}px`);
    fxLayer.appendChild(flash);
    trackFx(flash, 560);
  }

  const SHATTER_PIECES = [
    { clip: 'polygon(48% 52%, 0% 0%, 52% 0%)', x: -0.55, y: -0.85 },
    { clip: 'polygon(48% 52%, 52% 0%, 100% 0%)', x: 0.15, y: -0.95 },
    { clip: 'polygon(48% 52%, 100% 0%, 100% 48%)', x: 0.9, y: -0.35 },
    { clip: 'polygon(48% 52%, 100% 48%, 100% 100%)', x: 0.85, y: 0.6 },
    { clip: 'polygon(48% 52%, 100% 100%, 55% 100%)', x: 0.3, y: 0.95 },
    { clip: 'polygon(48% 52%, 55% 100%, 0% 100%)', x: -0.35, y: 0.95 },
    { clip: 'polygon(48% 52%, 0% 100%, 0% 45%)', x: -0.9, y: 0.55 },
    { clip: 'polygon(48% 52%, 0% 45%, 0% 0%)', x: -0.85, y: -0.2 },
  ];

  function shatterTile(old, cover) {
    if (!fxLayer || !old || !old.rect) return;
    const rect = old.rect;
    const quality = old.quality === 'red' ? 'quality-red' : 'quality-blue';
    SHATTER_PIECES.forEach((part, index) => {
      const piece = document.createElement('div');
      piece.className = `skill-cell filled shatter-shard ${quality}${old.sp ? ' sp' : ''}`;
      piece.innerHTML = old.html;
      piece.style.left = `${rect.left}px`;
      piece.style.top = `${rect.top}px`;
      piece.style.width = `${rect.width}px`;
      piece.style.height = `${rect.height}px`;
      piece.style.setProperty('clip-path', part.clip);
      piece.style.setProperty('-webkit-clip-path', part.clip);
      piece.style.zIndex = `${77 - (index % 2)}`;
      const distance = (cover ? 42 : 30) + Math.random() * (cover ? 38 : 28);
      const dx = part.x * distance + (Math.random() - 0.5) * 8;
      const dy = part.y * distance + (Math.random() - 0.5) * 8;
      const rotate = (Math.random() * 2 - 1) * (cover ? 300 : 200);
      const duration = (cover ? 400 : 340) + Math.random() * 100 + index * 8;
      fxLayer.appendChild(piece);
      trackFx(piece, duration + 90);
      if (typeof piece.animate === 'function') {
        piece.animate(
          [
            { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
            {
              transform: `translate(${(dx * 0.68).toFixed(1)}px, ${(dy * 0.68).toFixed(1)}px) rotate(${(rotate * 0.55).toFixed(1)}deg) scale(0.92)`,
              opacity: 0.96,
              offset: 0.55,
            },
            {
              transform: `translate(${dx.toFixed(1)}px, ${(dy + 28).toFixed(1)}px) rotate(${rotate.toFixed(1)}deg) scale(0.62)`,
              opacity: 0,
            },
          ],
          { duration, easing: 'cubic-bezier(0.18, 0.62, 0.3, 1)', fill: 'both' }
        );
      }
    });
  }

  function spawnImpactFlash(x, y, cover) {
    if (!fxLayer) return;
    const flash = document.createElement('div');
    flash.className = `impact-flash${cover ? ' cover' : ''}`;
    flash.style.setProperty('--fx-x', `${x}px`);
    flash.style.setProperty('--fx-y', `${y}px`);
    fxLayer.appendChild(flash);
    trackFx(flash, cover ? 640 : 520);
  }

  function playImpactFx(old, options) {
    if (!old || !old.rect) return;
    const cover = Boolean(options && options.cover);
    const rect = old.rect;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const cellSize = Math.max(42, rect.width);
    const palette = old.quality === 'blue'
      ? ['#b8dcff', '#e9f6ff', '#69a4d6', '#ffffff']
      : (old.sp ? ['#ffe27a', '#ffb347', '#fff7d0'] : ['#ffd2a0', '#ff8c6a', '#ff5b52', '#fff1c8']);
    const ringColor = old.quality === 'blue' ? '#a5d6ff' : (old.sp ? '#ffe28a' : '#ffd09a');
    shatterTile(old, cover);
    spawnImpactFlash(cx, cy, cover);
    spawnFxRing(cx, cy, cellSize * (cover ? 1.55 : 1.25), 0, ringColor);
    if (cover) spawnFxRing(cx, cy, cellSize * 2.1, 90, '#fff4d2');
    spawnFxSparks(cx, cy, cover ? 20 : 12, palette, cover ? 1.28 : 1);
    if (cover) {
      const grid = document.querySelector('.skill-grid');
      if (grid) {
        grid.classList.add('cover-shake');
        window.setTimeout(() => grid.classList.remove('cover-shake'), 560);
      }
    }
  }

  function pulseSuccess(combo) {
    const panel = document.querySelector('.pet-panel');
    if (panel) {
      panel.classList.add('success-pulse');
      window.setTimeout(() => panel.classList.remove('success-pulse'), 900);
    }
    const progress = document.querySelector('.progress-section');
    if (progress) {
      progress.classList.add('success-pulse');
      window.setTimeout(() => progress.classList.remove('success-pulse'), 900);
    }
    if (combo >= 3) {
      const main = document.querySelector('.pet-main');
      if (main) {
        main.classList.add('success-shake');
        window.setTimeout(() => main.classList.remove('success-shake'), 640);
      }
    }
  }

  function spawnSuccessTag(x, y) {
    if (!fxLayer) return;
    const tag = document.createElement('div');
    tag.className = 'success-tag';
    tag.textContent = '改书成功 +1';
    tag.style.left = `${x}px`;
    tag.style.top = `${y}px`;
    fxLayer.appendChild(tag);
    trackFx(tag, 1050);
  }

  function spawnComboFloat(x, y, tier, combo) {
    if (!fxLayer) return;
    const float = document.createElement('div');
    float.className = `combo-float combo-${tier.key}`;
    const word = document.createElement('span');
    word.className = 'combo-word';
    word.textContent = tier.label;
    const count = document.createElement('span');
    count.className = 'combo-count';
    count.textContent = `×${combo} COMBO`;
    float.appendChild(word);
    float.appendChild(count);
    float.style.left = `${x}px`;
    float.style.top = `${y}px`;
    fxLayer.appendChild(float);
    trackFx(float, 1200);
  }

  function comboNoticeText(combo) {
    const tier = comboTierFor(combo);
    return tier
      ? `改书成功！${tier.label.replace('!', '')} ×${combo} 连击`
      : '改书成功！敲掉蓝书 +1';
  }

  function playSuccessFx(anim, targetCell, comboDelayMs) {
    if (!fxLayer || !anim || !anim.blueKnocked) return;
    const tier = comboTierFor(anim.combo);
    const fx = tier || { rings: 1, sparks: 10, palette: ['#ffe58a', '#ffbe4d', '#fff4c9'] };
    const rect = targetCell && targetCell.rect;
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const cellSize = rect ? Math.max(40, rect.width) : 54;

    const palette = fx.palette && fx.palette.length ? fx.palette : ['#ffe58a', '#ffbe4d', '#fff4c9'];
    const ringColor = palette[1] || palette[0];
    for (let i = 0; i < (fx.rings || 1); i += 1) {
      spawnFxRing(cx, cy, cellSize * (1.2 + i * 0.38), i * 110, ringColor);
    }
    const spread = 1 + Math.min(0.5, Math.max(0, anim.combo - 2) * 0.1);
    spawnFxSparks(cx, cy, fx.sparks || 10, palette, spread);
    spawnFxFlash(cx, cy);
    pulseSuccess(anim.combo);
    playSfx('success', { combo: anim.combo });

    const panel = document.querySelector('.pet-panel');
    if (!panel) return;
    const panelRect = panel.getBoundingClientRect();
    if (tier) {
      const x = panelRect.left + panelRect.width / 2;
      const y = panelRect.top + panelRect.height * 0.44;
      scheduleTransient(comboDelayMs, () => spawnComboFloat(x, y, tier, anim.combo));
    } else {
      // 首次成功不飘连击词，改用小标签提示，并贴在技能格上沿，避免遮住新技能图标。
      spawnSuccessTag(cx, cy - cellSize * 0.72);
    }
  }

  function snapshotGrid() {
    const nodes = Array.from(document.querySelectorAll('.skill-grid .skill-cell.filled'));
    return nodes.map((el) => ({
      name: el.dataset.name,
      index: Number(el.dataset.index),
      quality: el.dataset.quality,
      sp: el.dataset.sp === '1',
      html: el.innerHTML,
      rect: copyRect(el.getBoundingClientRect()),
    }));
  }

  function createSkillGhost(old) {
    const ghost = document.createElement('div');
    ghost.className = `skill-cell filled ghost quality-${old.quality}${old.sp ? ' sp' : ''}`;
    ghost.innerHTML = old.html;
    ghost.style.position = 'fixed';
    ghost.style.left = `${old.rect.left}px`;
    ghost.style.top = `${old.rect.top}px`;
    ghost.style.width = `${old.rect.width}px`;
    ghost.style.height = `${old.rect.height}px`;
    ghost.style.margin = '0';
    ghost.style.zIndex = '71';
    fxLayer.appendChild(ghost);
    return ghost;
  }

  function createBookGhost(card, cardRect, targetRect, options) {
    if (!cardRect || !targetRect) return null;
    const opts = options || {};
    const ghost = document.createElement('div');
    ghost.className = `book-ghost group-${card.group === 'high' ? 'high' : (card.group === 'sp' ? 'sp' : 'blue')}${opts.cover ? ' cover' : ''}`;
    ghost.innerHTML = atlasIconHtml(card.icon, 'skill-icon');
    const size = 60;
    const startX = cardRect.left + cardRect.width / 2 - size / 2;
    const startY = cardRect.top + cardRect.height / 2 - size / 2;
    ghost.style.left = `${startX}px`;
    ghost.style.top = `${startY}px`;
    ghost.style.width = `${size}px`;
    ghost.style.height = `${size}px`;
    fxLayer.appendChild(ghost);

    const targetX = targetRect.left + targetRect.width / 2;
    const targetY = targetRect.top + targetRect.height / 2;
    const dx = targetX - (cardRect.left + cardRect.width / 2);
    const dy = targetY - (cardRect.top + cardRect.height / 2);
    const endScale = Number.isFinite(opts.endScale) ? opts.endScale : 0.82;
    const animation = ghost.animate(
      [
        { transform: 'translate(0px, 0px) scale(1.08) rotate(-3deg)', opacity: 0.98 },
        {
          transform: `translate(${(dx * 0.55).toFixed(1)}px, ${(dy * 0.5 - 18).toFixed(1)}px) scale(0.92) rotate(4deg)`,
          opacity: 1,
          offset: 0.55,
        },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${endScale}) rotate(0deg)`, opacity: 1 },
      ],
      { duration: opts.duration || CARD_FLIGHT_MS, easing: 'cubic-bezier(0.22, 0.64, 0.25, 1)', fill: 'both' }
    );
    return { ghost, animation };
  }

  // 打书落位音效：插入 / 覆盖 / 冲突跳位分别使用不同音色。
  function playBookLandSfx(anim) {
    if (!anim || !anim.result) return;
    const primary = anim.result.primary;
    if (primary === 'cover') playSfx('cover');
    else if (primary === 'jump') playSfx('jump');
    else playSfx('insert');
    if (anim.result.lost?.tier === 'high') playSfx('redBreak');
    if (anim.result.cycle) playSfx('cycle', { delay: 0.18 });
  }

  async function runResolutionAnimation(anim) {
    if (prefersReducedMotion()) {
      playBookLandSfx(anim);
      if (anim.blueKnocked) playSfx('success', { combo: anim.combo });
      if (anim.blueKnocked && !anim.win) showToast(comboNoticeText(anim.combo));
      await wait(180);
      finishResolution(anim);
      return;
    }

    const cleanups = [];
    try {
      const newCells = new Map(
        Array.from(document.querySelectorAll('.skill-grid .skill-cell.filled')).map((el) => [
          el.dataset.name,
          { el, index: Number(el.dataset.index), rect: copyRect(el.getBoundingClientRect()) },
        ])
      );
      const oldNames = new Set(anim.oldVisible.map((entry) => entry.name));
      const finalNames = new Set(state.pet.map((entry) => entry.name));
      const appliedName = anim.result.applied && anim.result.applied.name;
      const appliedCell = appliedName ? newCells.get(appliedName) : null;
      const lostName = anim.result.lost ? anim.result.lost.name : null;
      const lostOld = lostName ? anim.oldVisible.find((entry) => entry.name === lostName) : null;
      const isCover = anim.result.primary === 'cover';
      const appliedIndex = appliedCell ? appliedCell.index : null;
      // 插入方向由引擎分类决定：前推链条向左，后推链条向右；跳位按目标相对插入位判断。
      let pushesLeft = true;
      if (anim.result.primary === 'back') pushesLeft = false;
      else if (anim.result.primary === 'front') pushesLeft = true;
      else if (lostOld && Number.isInteger(appliedIndex)) pushesLeft = lostOld.index <= appliedIndex;

      // 新技能先藏起来：手牌落点后由“挤入”动画接管。
      if (appliedCell) {
        appliedCell.el.classList.add('insert-pending');
        cleanups.push(() => appliedCell.el.classList.remove('insert-pending'));
      }
      newCells.forEach((cell, name) => {
        if (!oldNames.has(name) && cell !== appliedCell) cell.el.classList.add('pop-in');
      });
      const appliedTile = appliedCell ? {
        quality: appliedCell.el.dataset.quality,
        sp: appliedCell.el.dataset.sp === '1',
        html: appliedCell.el.innerHTML,
        rect: appliedCell.rect,
      } : null;

      // 目标技能先原样留在原位（含旧技能内容）；覆盖时高亮瞄准，插入时参与同刻碎裂。
      let targetGhost = null;
      if (lostOld && lostOld.rect) {
        targetGhost = createSkillGhost(lostOld);
        if (isCover) targetGhost.classList.add('target-ghost');
        cleanups.push(() => targetGhost.remove());
      }

      // 先摆好旧位置的“待推动”残影，飞行和碎裂阶段它们保持不动。
      const moveTasks = [];
      const laterGhosts = [];
      for (const old of anim.oldVisible) {
        if (old.name === lostName || !old.rect) continue;
        const targetCell = newCells.get(old.name);
        if (targetCell) {
          if (targetCell.index === old.index) continue;
          targetCell.el.classList.add('ghost-target');
          const ghost = createSkillGhost(old);
          cleanups.push(() => ghost.remove());
          const dx = targetCell.rect.left - old.rect.left;
          const dy = targetCell.rect.top - old.rect.top;
          let settled = false;
          const settleMove = () => {
            if (settled) return;
            settled = true;
            ghost.remove();
            targetCell.el.classList.remove('ghost-target');
          };
          cleanups.push(settleMove);
          moveTasks.push({ old, ghost, targetCell, dx, dy, settleMove });
        } else {
          const ghost = createSkillGhost(old);
          cleanups.push(() => ghost.remove());
          laterGhosts.push({ ghost, stillExists: finalNames.has(old.name) });
        }
      }

      const revealApplied = (effect) => {
        if (!appliedCell) return;
        appliedCell.el.classList.remove('insert-pending');
        if (effect === 'cover') appliedCell.el.classList.add('cover-slam');
        else if (effect === 'pop') appliedCell.el.classList.add('pop-in');
      };

      const createInsertingGhost = () => {
        if (!appliedTile) return null;
        const ghost = createSkillGhost(appliedTile);
        ghost.classList.add('inserting');
        ghost.style.zIndex = '74';
        ghost.style.transformOrigin = pushesLeft ? 'right center' : 'left center';
        const animation = ghost.animate(
          [
            { transform: `scale(${INSERT_START_SCALE})`, opacity: 0.68, filter: 'brightness(1.45)' },
            { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' },
          ],
          { duration: PUSH_MOVE_MS, easing: 'cubic-bezier(0.2, 0.2, 0.6, 1)', fill: 'both' }
        );
        return { ghost, animation };
      };

      const startSurvivorAnimations = () => {
        const started = [];
        for (const task of moveTasks) {
          task.ghost.classList.add('pushing');
          const moveAnim = task.ghost.animate(
            [{ transform: 'translate(0px, 0px)' }, { transform: `translate(${task.dx}px, ${task.dy}px)` }],
            {
              duration: PUSH_MOVE_MS,
              // 所有被推动的格子同时起步、同时到位；不要前段一口气冲完的曲线。
              easing: 'cubic-bezier(0.2, 0.2, 0.6, 1)',
              fill: 'both',
            }
          );
          // 滑到目标格就落位，不必等整段动画结束。
          moveAnim.finished.then(task.settleMove, () => {});
          started.push(moveAnim.finished);
        }
        for (const item of laterGhosts) {
          const outAnim = item.stillExists
            ? item.ghost.animate(
              [
                { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
                { transform: 'translate(26px, -18px) scale(0.72)', opacity: 0 },
              ],
              { duration: 360, easing: 'ease-in', fill: 'both' }
            )
            : item.ghost.animate(
              [
                { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1, filter: 'brightness(1)' },
                { transform: 'translate(0px, 34px) scale(0.78) rotate(-7deg)', opacity: 0, filter: 'brightness(1.35)' },
              ],
              { duration: 430, easing: 'ease-in', fill: 'both' }
            );
          started.push(outAnim.finished);
        }
        return started;
      };

      const flashJumpPartner = () => {
        if (!anim.result.jumped || !anim.result.conflictPartner) return;
        const partnerCell = newCells.get(anim.result.conflictPartner);
        if (partnerCell) {
          partnerCell.el.classList.remove('jump-flash');
          partnerCell.el.classList.add('jump-flash');
        }
      };

      // 第一步：点击的兽决飞向落点。覆盖飞向目标格；插入飞向新技能将挤入的格子缝。
      let targetRect = (lostOld && lostOld.rect) || (appliedCell && appliedCell.rect) || null;
      if (!isCover && appliedCell && appliedCell.rect) {
        targetRect = {
          left: pushesLeft ? appliedCell.rect.left + appliedCell.rect.width : appliedCell.rect.left,
          top: appliedCell.rect.top + appliedCell.rect.height / 2,
          width: 0,
          height: 0,
        };
      }
      const flight = anim.cardRect && targetRect
        ? createBookGhost(
          anim.card,
          anim.cardRect,
          targetRect,
          isCover
            ? { duration: CARD_FLIGHT_MS, cover: true }
            : { duration: CARD_FLIGHT_MS, endScale: CARD_INSERT_END_SCALE }
        )
        : null;
      if (flight) {
        cleanups.push(() => flight.ghost.remove());
        try {
          await flight.animation.finished;
        } catch (err) { /* 动画被取消时继续落书 */ }
        flight.ghost.remove();
      }

      if (targetGhost) targetGhost.remove();

      playBookLandSfx(anim);

      if (isCover) {
        // 覆盖：碎裂后直接顶上新技能，落位更重、更强。
        if (lostOld) playImpactFx(lostOld, { cover: true });
        await wait(COVER_REVEAL_DELAY_MS);
        revealApplied('cover');
        flashJumpPartner();
        if (anim.blueKnocked) playSuccessFx(anim, appliedCell, 0);
        const animations = startSurvivorAnimations();
        if (animations.length) await Promise.all(animations);
        await wait(COVER_HOLD_MS);
      } else {
        // 插入：书已落在格子缝。新技能从缝里挤出并放大，所有被推动的图标同时滑动，
        // 被顶技能在同一刻碎裂；三者同起同落，不再先碎再推。
        if (lostOld) playImpactFx(lostOld, { cover: false });
        flashJumpPartner();
        const inserting = createInsertingGhost();
        const animations = startSurvivorAnimations();
        if (inserting) {
          cleanups.push(() => inserting.ghost.remove());
          animations.push(inserting.animation.finished);
        }
        await Promise.all(animations);
        if (inserting) inserting.ghost.remove();
        revealApplied(null);
        if (anim.blueKnocked) playSuccessFx(anim, appliedCell, 0);
      }
    } catch (err) {
      console.error(err);
      await wait(180);
    } finally {
      for (const cleanup of cleanups) {
        try { cleanup(); } catch (err) { /* ignore cleanup error */ }
      }
    }

    if (anim.win && anim.blueKnocked) {
      // 让成功演出和连击飘字完整展示后再弹胜利弹层。
      await wait(460);
    }
    finishResolution(anim);
  }

  /* ------------------------------ click / keyboard ------------------------------ */

  function handleAction(action, el) {
    if (!action) return;

    if (state.busy) return;
    unlockAudio();
    cancelSortHints();

    if (action === 'toggle-sound') {
      toggleSound(el);
      return;
    }
    if (action === 'play-card') playSfx('card');
    else if (action === 'reroll-cards') playSfx('reroll');
    else playSfx('click');

    switch (action) {
      case 'home-classic':
        startNextClassicStage();
        break;
      case 'home-challenge':
        goChapters();
        break;
      case 'open-rules':
        openRulesModal();
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'chapters-back':
        goHome();
        break;
      case 'stages-back':
        if (state.mode === 'classic') goHome();
        else goChapters();
        break;
      case 'open-chapter': {
        const chapterIndex = Number(el.dataset.chapter);
        const chapter = getChapter(chapterIndex);
        if (!chapter) break;
        if (chapter.firstIndex > getUnlocked('challenge')) {
          showToast('先通关前面的大关');
          break;
        }
        state.mapReturn = null;
        goStageList('challenge', chapter.index);
        break;
      }
      case 'start-stage': {
        const index = Number(el.dataset.index);
        const mode = state.mode === 'classic' ? 'classic' : 'challenge';
        if (!Number.isInteger(index)) break;
        if (index > getUnlocked(mode)) {
          showToast(`先通关第 ${index - 1} 关`);
          break;
        }
        if (mode === 'classic') startStage(mode, index);
        else {
          state.mapReturn = { chapter: state.chapter, top: root.querySelector('.trial-scroll').scrollTop };
          openModal({ type: 'trialPreview', stageIndex: index, dismissible: true });
        }
        break;
      }
      case 'begin-trial':
        if (state.modal?.type === 'trialPreview') startStage('challenge', state.modal.stageIndex);
        break;
      case 'trial-details':
        openModal({ type: 'trialDetails', stageIndex: state.stageIndex, dismissible: true });
        break;
      case 'retry-trial':
        startStage('challenge', state.stageIndex);
        break;
      case 'next-trial':
        startStage('challenge', state.stageIndex + 1);
        break;
      case 'trial-map':
        exitCurrentGame();
        break;
      case 'game-back':
        requestLeaveConfirm();
        break;
      case 'open-settings':
        openSettingsModal();
        break;
      case 'play-card': {
        const index = Number(el.dataset.index);
        applyCard(index);
        break;
      }
      case 'reroll-cards':
        rerollCards();
        break;
      case 'confirm-primary':
        handleConfirmAction();
        break;
      case 'settings-restart':
        requestRestartConfirm();
        break;
      case 'settings-leave':
        requestLeaveConfirm();
        break;
      case 'settings-clear-data':
        requestClearLocalDataConfirm();
        break;
      case 'victory-next': {
        if (!state.modal || state.modal.type !== 'victory') break;
        const mode = state.modal.mode;
        const nextIndex = state.modal.stageIndex + 1;
        if (!getStage(mode, nextIndex)) break;
        startStage(mode, nextIndex);
        break;
      }
      default:
        break;
    }
  }

  /* ------------------------------ loading / preload ------------------------------ */

  function supportsWebp() {
    try {
      const canvas = document.createElement('canvas');
      return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (err) {
      return false;
    }
  }

  function collectCssAssetUrls() {
    const urls = new Set();
    try {
      for (const sheet of Array.from(document.styleSheets)) {
        let rules;
        try {
          rules = sheet.cssRules;
        } catch (err) {
          continue;
        }
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          const text = rule && rule.cssText ? String(rule.cssText) : '';
          if (text.indexOf('assets/') === -1) continue;
          const pattern = /url\((["']?)([^"')]+)\1\)/g;
          let match;
          while ((match = pattern.exec(text))) {
            const raw = match[2];
            const at = raw.indexOf('assets/');
            if (at !== -1) urls.add(raw.slice(at));
          }
        }
      }
    } catch (err) {
      console.warn('读取样式素材列表失败', err);
    }
    return urls;
  }

  function collectPreloadUrls() {
    const urls = collectCssAssetUrls();
    urls.delete('assets/bg/sanjie-bookshop.webp');
    urls.add('assets/court/palace.jpg');
    const beastExt = supportsWebp() ? 'webp' : 'png';
    urls.add(`assets/beasts/shuling-awakened.${beastExt}`);
    urls.add('assets/court/cat-idle.webp');
    urls.add('assets/court/cat-tail.png');
    if (ICON_ATLAS && ICON_ATLAS.url) urls.add(ICON_ATLAS.url);
    return Array.from(urls);
  }

  function preloadImage(url) {
    return new Promise((resolve) => {
      const image = new Image();
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      image.onload = () => {
        if (typeof image.decode === 'function') {
          image.decode().then(done, done);
        } else {
          done();
        }
      };
      image.onerror = done;
      image.decoding = 'async';
      image.src = url;
    });
  }

  let preloadDone = 0;
  let preloadTotal = 0;
  let preloadFrame = 0;

  function renderPreloadProgress(done, total) {
    const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 100;
    const bar = document.getElementById('loading-bar');
    const label = document.getElementById('loading-percent');
    const track = document.getElementById('loading-track');
    if (bar) bar.style.width = `${percent}%`;
    if (label) label.textContent = `${percent}%`;
    if (track) track.setAttribute('aria-valuenow', String(percent));
  }

  function schedulePreloadProgress() {
    if (preloadFrame) return;
    preloadFrame = window.requestAnimationFrame(() => {
      preloadFrame = 0;
      renderPreloadProgress(preloadDone, preloadTotal);
    });
  }

  function markPreloadDone() {
    preloadDone += 1;
    schedulePreloadProgress();
  }

  function preloadGameAssets() {
    const urls = collectPreloadUrls();
    const networkUrls = urls.filter((url) => !url.startsWith('data:'));
    const iconUrls = urls.filter((url) => url.startsWith('data:'));
    const hasIcons = iconUrls.length > 0;
    preloadTotal = networkUrls.length + (hasIcons ? 1 : 0);
    preloadDone = 0;
    renderPreloadProgress(0, preloadTotal);
    const tasks = [];
    for (const url of networkUrls) tasks.push(preloadImage(url).then(markPreloadDone));
    if (hasIcons) {
      tasks.push(Promise.all(iconUrls.map((url) => preloadImage(url))).then(markPreloadDone));
    }
    if (!tasks.length) return Promise.resolve();
    return Promise.race([Promise.all(tasks), wait(12000)]);
  }

  function onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const overlay = target.closest('.modal-overlay');
    if (overlay && target === overlay) {
      if (state.modal && state.modal.dismissible) {
        playSfx('click');
        closeModal();
      }
      return;
    }

    const actionEl = target.closest('[data-action]');
    if (!actionEl) return;
    if (actionEl.disabled) return;
    if (state.busy) return;

    // Modal 打开时，底层界面的按钮不应该响应；overlay 已盖住，但这里再保护一次。
    if (state.modal && !actionEl.closest('.modal-overlay')) return;

    handleAction(actionEl.dataset.action, actionEl);
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && state.modal && state.modal.dismissible) {
      playSfx('click');
      closeModal();
    }
  }

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  document.addEventListener('keydown', unlockAudio, { capture: true });
  document.addEventListener('pointerdown', interruptPendingSortHint, { capture: true, passive: true });
  document.addEventListener('keydown', interruptPendingSortHint, { capture: true });
  window.addEventListener('resize', () => {
    if (state.screen === 'game') layoutSortHints();
  });

  const preloadStart = Promise.resolve()
    .then(preloadGameAssets)
    .catch((err) => {
      console.warn('素材预加载失败，继续进入游戏', err);
    });
  Promise.all([preloadStart, wait(320)]).then(() => {
    renderPreloadProgress(preloadTotal, preloadTotal);
    try {
      if (!resumeRunSave() && !autoEnterClassicIfNeeded()) {
        renderApp();
        renderModal();
      }
    } catch (err) {
      console.error(err);
      fatal(`启动失败：${err && err.message ? err.message : String(err)}`);
    } finally {
      hideLoadingScreen();
    }
  });
})();
