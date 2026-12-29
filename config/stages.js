/*
 * 关卡数据（可配置）。
 *
 * 规则上限：
 * - 技能格固定 4 列 × 4 行 = 16 格，最多 16 个技能；
 * - 经典模式最多 10 技能（limits.classicMaxSkills，可配）；
 * - 挑战每关最多 3 个特殊技能；
 * - 每轮手牌仍固定 3 张红书（高级兽决）。
 *
 * 挑战结构（默认 10 大关 × 10 小关 = 100 关）：
 * - 第 1-10 大关的技能数依次为 7, 8, 9, 10, 11, 12, 13, 14, 15, 16；
 * - 每个大关内的 10 小关，特殊技能数按 10 关线性从 1 递增到 3，
 *   默认序列为 [1, 1, 1, 2, 2, 2, 2, 3, 3, 3]。
 * - 可以增删大关、改 n、改 specials 数组或小关数量，页面会按数据自动生成关卡。
 *
 * 经典结构（临时 30 关，可继续调整）：
 * - 第 1 关为 4 技能（2 红 2 蓝，必定顶蓝触发双连）；第 2 关为 4 技能（1 红 3 蓝）；第 3-5 关为 5 技能全蓝；
 * - 第 6-10 关为 6 技能，此后每 5 关递增一档，第 26-30 关为 10 技能；
 * - 目标全红；无特殊技能。
 *
 * 字段说明：
 * - n: 本关技能总数；
 * - specials: 本关开局自带的特殊技能数量（0-3）；
 * - coreHigh: 初始高级红格数量；挑战默认 4，经典可在对象项中配置（默认 0）；
 * - forceBlue: 经典关卡对象项可选；为 true 时每次打书必定顶掉蓝格（不触发冲突跳位）。
 *   若 4 红 + 特殊数会填满全部格子，挑战会自动减少红底，至少保留 1 个蓝格。
 * - attackType: 本关高级兽决流派，physical / spell / alternate（默认 alternate）。
 *   alternate 按关卡序号奇偶交替：奇数关物理流、偶数关法术流；
 *   经典对象项或挑战大关配置可写 physical / spell 强制整段关卡使用同一流派。
 */
(function (root) {
  'use strict';

  const GRID = { cols: 4, rows: 4, capacity: 16 };
  const LIMITS = { maxSkills: 16, maxSpecials: 3, minBlue: 1, classicMaxSkills: 10 };
  const DEFAULT_CORE_HIGH = 4;
  const ATTACK_TYPES = ['physical', 'spell'];

  // 10 小关的特殊技能线性曲线，可复制/修改到任意大关。
  const SPECIALS_LINEAR_10 = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];

  // 挑战大关配置：每项一个大关，n 为该大关技能数，specials 为各小关特殊技能数量。
  const CHALLENGE_CHAPTERS = [
    { n: 7, specials: SPECIALS_LINEAR_10.slice(), trials: {
      1: { name: '初试灵诀', goals: [{ type: 'highCount', count: 5 }],
        starGoals: [{ type: 'preserveSpecials', count: 1 }, { type: 'maxBooksUsed', count: 3 }] },
      2: { name: '聚灵成诀', goals: [{ type: 'highCount', count: 6 }],
        starGoals: [{ type: 'preserveInitialCore', count: 2 }, { type: 'maxBooksUsed', count: 8 }] },
      3: { name: '夜影追踪', maxBooks: 9,
        goals: [{ type: 'highCount', count: 6 }, { type: 'hasSkills', skills: ['高级夜战'] }],
        starGoals: [{ type: 'preserveInitialCore', count: 3 }, { type: 'maxBooksUsed', count: 6 }] },
      4: { name: '灵印觉醒', maxBooks: 12,
        goals: [{ type: 'highCount', count: 6 }, { type: 'preserveSpecials', count: 1 }],
        starGoals: [{ type: 'preserveInitialCore', count: 3 }, { type: 'maxBooksUsed', count: 7 }] },
    } },
    { n: 8, specials: SPECIALS_LINEAR_10.slice() },
    { n: 9, specials: SPECIALS_LINEAR_10.slice() },
    { n: 10, specials: SPECIALS_LINEAR_10.slice() },
    { n: 11, specials: SPECIALS_LINEAR_10.slice() },
    { n: 12, specials: SPECIALS_LINEAR_10.slice() },
    { n: 13, specials: SPECIALS_LINEAR_10.slice() },
    { n: 14, specials: SPECIALS_LINEAR_10.slice() },
    { n: 15, specials: SPECIALS_LINEAR_10.slice() },
    { n: 16, specials: SPECIALS_LINEAR_10.slice() },
  ];

  // 经典关卡配置（临时 30 关）：
  // - 1-2 关为 4 技能开局（第 1 关 2 红 2 蓝且必定顶蓝，第 2 关 1 红 3 蓝）；
  // - 3-5 关为 5 技能全蓝；6-10 技能各 5 关，第 26-30 关为 10 技能。
  // 数字即全蓝技能数；对象项可配 n / coreHigh / forceBlue。后续规划配置时可直接替换这个数组。
  const CLASSIC_LEVELS = [
    { n: 4, coreHigh: 2, forceBlue: true },
    { n: 4, coreHigh: 1 },
    5, 5, 5,
    6, 6, 6, 6, 6,
    7, 7, 7, 7, 7,
    8, 8, 8, 8, 8,
    9, 9, 9, 9, 9,
    10, 10, 10, 10, 10,
  ];

  function fail(message) {
    throw new Error(`[StageConfig] ${message}`);
  }

  function resolveAttackType(raw, index) {
    if (raw === undefined || raw === null || raw === 'alternate') {
      return index % 2 === 1 ? 'physical' : 'spell';
    }
    if (ATTACK_TYPES.includes(raw)) return raw;
    fail(`第 ${index} 关 attackType=${raw} 无效（physical / spell / alternate）`);
  }

  function normalizeSpecials(raw) {
    if (!Array.isArray(raw) || raw.length === 0) fail('specials 必须是非空数组');
    return raw.map((value, i) => {
      if (!Number.isInteger(value) || value < 0 || value > LIMITS.maxSpecials) {
        fail(`第 ${i + 1} 小关 specials=${value} 超出 0-${LIMITS.maxSpecials}`);
      }
      return value;
    });
  }

  function buildStageData(config) {
    const cfg = config || {};
    const grid = cfg.grid || GRID;
    const limits = cfg.limits || LIMITS;
    const maxSkills = Math.min(Number(limits.maxSkills) || grid.capacity, grid.capacity);
    const classicMaxSkills = Math.min(Number(limits.classicMaxSkills) || 10, maxSkills);

    const classicLevels = Array.isArray(cfg.classicLevels) ? cfg.classicLevels : CLASSIC_LEVELS;
    const classic = classicLevels.map((item, i) => {
      const isObject = Boolean(item && typeof item === 'object');
      const rawN = typeof item === 'number' ? item : (isObject ? item.n : undefined);
      const n = Number(rawN);
      if (!Number.isInteger(n) || n < 1 || n > classicMaxSkills) {
        fail(`经典第 ${i + 1} 关 n=${rawN} 超出 1-${classicMaxSkills}`);
      }
      const rawCoreHigh = isObject && item.coreHigh !== undefined ? Number(item.coreHigh) : 0;
      const maxCoreHigh = Math.min(DEFAULT_CORE_HIGH, n - limits.minBlue);
      if (!Number.isInteger(rawCoreHigh) || rawCoreHigh < 0 || rawCoreHigh > maxCoreHigh) {
        fail(`经典第 ${i + 1} 关 coreHigh=${isObject ? item.coreHigh : 0} 超出 0-${maxCoreHigh}`);
      }
      return {
        index: i + 1,
        n,
        specials: 0,
        coreHigh: rawCoreHigh,
        forceBlue: isObject && item.forceBlue === true,
        attackType: resolveAttackType(isObject ? item.attackType : undefined, i + 1),
      };
    });
    if (!classic.length) fail('经典关卡不能为空');

    const chaptersCfg = Array.isArray(cfg.challengeChapters) ? cfg.challengeChapters : CHALLENGE_CHAPTERS;
    if (!chaptersCfg.length) fail('挑战大关不能为空');

    const challenge = [];
    const challengeChapters = [];
    let index = 1;

    chaptersCfg.forEach((chapterCfg, chapterPos) => {
      const chapterIndex = chapterPos + 1;
      const n = Number(chapterCfg && chapterCfg.n);
      if (!Number.isInteger(n) || n < 1 || n > maxSkills) {
        fail(`挑战第 ${chapterIndex} 大关 n=${chapterCfg && chapterCfg.n} 超出 1-${maxSkills}`);
      }
      const specialsList = normalizeSpecials(chapterCfg && chapterCfg.specials);
      const desiredCore = Number.isFinite(chapterCfg && chapterCfg.coreHigh)
        ? Number(chapterCfg.coreHigh)
        : DEFAULT_CORE_HIGH;
      const chapterStages = [];

      specialsList.forEach((specials, stagePos) => {
        const chapterStage = stagePos + 1;
        // 给 4 红打底留最大空间；但必须至少留出 minBlue 个蓝格。
        let coreHigh = Math.min(desiredCore, Math.max(0, n - specials - limits.minBlue));
        if (!Number.isInteger(coreHigh) || coreHigh < 0 || coreHigh > DEFAULT_CORE_HIGH) {
          fail(`挑战第 ${chapterIndex}-${chapterStage} 关红底数量无效`);
        }
        const blue = n - coreHigh - specials;
        if (blue < limits.minBlue) {
          fail(`挑战第 ${chapterIndex}-${chapterStage} 关无法保留 ${limits.minBlue} 个蓝格（n=${n}, specials=${specials}）`);
        }
        const stage = {
          index,
          chapter: chapterIndex,
          chapterStage,
          n,
          specials,
          coreHigh,
          attackType: resolveAttackType(chapterCfg && chapterCfg.attackType, index),
        };
        const trial = chapterCfg.trials && chapterCfg.trials[chapterStage];
        if (trial) {
          const { name, goals, starGoals, maxBooks } = trial;
          Object.assign(stage, { name, goals, starGoals, maxBooks });
          const api = typeof module !== 'undefined' && module.exports ? require('./goals') : root.TrialGoals;
          api.validate(stage);
        }
        index += 1;
        challenge.push(stage);
        chapterStages.push(stage);
      });

      challengeChapters.push({
        index: chapterIndex,
        n,
        stages: chapterStages,
        firstIndex: chapterStages[0].index,
        lastIndex: chapterStages[chapterStages.length - 1].index,
        specialMin: Math.min(...chapterStages.map((s) => s.specials)),
        specialMax: Math.max(...chapterStages.map((s) => s.specials)),
      });
    });

    if (!challenge.length) fail('挑战关卡不能为空');

    return {
      grid,
      limits: { maxSkills, maxSpecials: limits.maxSpecials, minBlue: limits.minBlue, classicMaxSkills },
      classic,
      challenge,
      challengeChapters,
      counts: {
        classic: classic.length,
        challenge: challenge.length,
        chapters: challengeChapters.length,
      },
    };
  }

  const STAGE_CONFIG = { grid: GRID, limits: LIMITS, challengeChapters: CHALLENGE_CHAPTERS, classicLevels: CLASSIC_LEVELS };
  let data = null;
  let error = null;
  try {
    data = buildStageData(STAGE_CONFIG);
  } catch (err) {
    error = err && err.message ? err.message : String(err);
  }

  root.GAME_STAGE_DATA = data;
  root.GAME_STAGE_ERROR = error;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { data, error, buildStageData, config: STAGE_CONFIG, GRID, LIMITS };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
