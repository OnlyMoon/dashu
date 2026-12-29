(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const rules = node ? require('./rules') : root.GAME_RULE_CONFIG;
  const skills = (node ? require('../generated/cbg-skills') : root.CBG_GAME_SKILLS).skills;
  const { RED_TIERS } = node ? require('../engine') : root.RuleEngine;
  const labels = {
    highCount: '红书（含特殊）', noBlue: '清除蓝书', preserveSpecials: '保留特殊',
    preserveInitialCore: '保留开局核心', maxBooksUsed: '用书不超过', hasSkills: '持有',
  };

  function coreNames(stage) {
    return (stage.attackType === 'spell' ? rules.challengeSpellCoreSkills : rules.challengeCoreSkills)
      .slice(0, stage.coreHigh);
  }

  function evaluate(stage, run = {}) {
    const { pet = [], specialNames = [], initialCore = [], usedBooks = 0 } = run;
    const custom = !!stage.goals && !run.legacy;
    // Only previously finished v1 runs retain the original high-only scorecard.
    const oldScore = run.goalVersion === 1;
    function row(goal) {
      const { type, count, skills: names } = goal;
      const oldHigh = oldScore && type === 'highCount';
      const target = oldHigh ? (stage.index === 1 ? 5 : 6) : type === 'noBlue' ? 0 : type === 'hasSkills' ? names.length : count;
      const actual = {
        highCount: () => pet.filter(s => oldHigh ? s.tier === 'high' : RED_TIERS.has(s.tier)).length,
        noBlue: () => pet.filter(s => s.tier === 'low' || s.tier === 'weak').length,
        preserveSpecials: () => pet.filter(s => s.tier === 'sp' && specialNames.includes(s.name)).length,
        preserveInitialCore: () => pet.filter(s => s.tier === 'high' && s.enteredRound === 0 && initialCore.includes(s.name)).length,
        hasSkills: () => names.filter(name => pet.some(s => s.name === name)).length,
        maxBooksUsed: () => usedBooks,
      }[type]();
      const done = type === 'maxBooksUsed' || type === 'noBlue' ? actual <= target : actual >= target;
      const label = oldHigh ? '高级技能' : names ? '持有' + names.join('、') : labels[type];
      return { type, label, actual, target, done };
    }
    const required = (custom ? stage.goals : [{ type: 'noBlue' }]).map(row);
    const optional = (custom ? stage.starGoals || [] : stage.specials
      ? [{ type: 'preserveSpecials', count: stage.specials }] : []).map(row);
    const limit = custom && stage.maxBooks ? row({ type: 'maxBooksUsed', count: stage.maxBooks }) : null;
    const won = required.every(r => r.done) && (!limit || limit.done);
    const depleted = required.find(r => !r.done && ['preserveSpecials', 'preserveInitialCore'].includes(r.type));
    const exhausted = [limit, ...required].some(r => r && r.type === 'maxBooksUsed' && usedBooks >= r.target);
    const reason = won ? '' : depleted ? (depleted.type === 'preserveSpecials' ? '开局特殊技能保留不足' : '开局核心技能保留不足')
      : exhausted ? '用书次数已耗尽' : '';
    const stars = won ? 1 + optional.filter(r => r.done).length * (custom ? 1 : 2) : 0;
    const meter = required.length === 1 && required[0].type === 'noBlue'
      ? { label: '清蓝进度', value: pet.length - required[0].actual, total: pet.length }
      : { label: '必达条件', value: required.filter(row => row.done).length, total: required.length };
    return { required, optional, meter, limit, won, failed: !!reason, reason, stars, custom };
  }

  // One pass for the mandatory conditions, then one line per independent bonus.
  // A legacy perfect clear grants both bonus stars together.
  function objectiveRows(verdict, red, total) {
    if (!verdict) return [{
      title: '通关条件', body: '全部技能变红', value: red + ' / ' + total, done: red === total, missed: false,
    }];
    const { required, optional, limit, custom, won } = verdict;
    function detail(r) {
      switch (r.type) {
        case 'noBlue': return ['清除全部蓝书', '剩 ' + r.actual + ' 本'];
        case 'maxBooksUsed': return [r.target + ' 本内通关', '已用 ' + r.actual + ' 本'];
        case 'hasSkills': return [r.label, r.done ? '已持有' : '未集齐'];
        case 'preserveInitialCore': return ['至少保留 ' + r.target + ' 个开局核心', '现有 ' + r.actual + ' 个'];
        case 'preserveSpecials': return ['至少保留 ' + r.target + ' 个特殊技能', '现有 ' + r.actual + ' 个'];
        default: return r.label === '高级技能'
          ? ['至少拥有 ' + r.target + ' 个高级技能', '现有 ' + r.actual + ' 个']
          : ['至少 ' + r.target + ' 本' + r.label, '现有 ' + r.actual + ' 本'];
      }
    }
    const [label, progress] = detail(required[0]);
    const body = required.length === 1 && !limit ? label : required.map(r => {
      if (r.type === 'hasSkills') return r.label + (r.done ? ' ✓' : '');
      if (r.type === 'highCount') return (r.label === '高级技能' ? '高级 ' : '红书 ') + r.actual + '/' + r.target;
      if (r.type === 'preserveSpecials') return '特殊 ≥ ' + r.target + (r.done ? ' ✓' : ' ×');
      return detail(r).join(' ');
    }).join(' · ');
    const value = limit ? '余 ' + Math.max(0, limit.target - limit.actual) + ' 本'
      : required.length === 1 ? progress : '';
    const rows = [{ title: '通关', body, value, done: won, missed: verdict.failed }];
    for (const r of optional) {
      const [body, value] = detail(r);
      const missed = !r.done && ['preserveInitialCore', 'preserveSpecials', 'maxBooksUsed'].includes(r.type);
      rows.push({ title: custom ? '+1 星' : '+2 星', body, value, done: r.done, missed });
    }
    return rows;
  }

  function validate(stage) {
    const fail = msg => { throw new Error('挑战第' + stage.index + '关：' + msg); };
    const valid = n => Number.isInteger(n) && n > 0;
    if (!Array.isArray(stage.goals) || !stage.goals.length ||
        !Array.isArray(stage.starGoals || []) || (stage.starGoals || []).length > 2 ||
        (stage.maxBooks !== undefined && !valid(stage.maxBooks))) fail('目标或用书上限无效');
    const core = coreNames(stage);
    const wanted = new Set();
    let red = 0, special = 0, keep = 0, clear = false, cap = stage.maxBooks || Infinity;
    const pool = skills.filter(s => s.tier === 'high' && (s.category === stage.attackType ||
      (s.category === 'support' && (!rules.supportTypeFilter || s.types.includes(stage.attackType)))));
    for (const group of [stage.goals, stage.starGoals || []]) {
      const seen = new Set();
      for (const goal of group) {
        if (!goal || seen.has(goal.type)) fail('目标重复或缺失');
        const { type, count } = goal;
        seen.add(type);
        if (!['hasSkills', 'noBlue'].includes(type) && !valid(count)) fail('目标数量无效');
        switch (type) {
          case 'highCount': red = Math.max(red, count); break;
          case 'preserveSpecials': special = Math.max(special, count); break;
          case 'preserveInitialCore': keep = Math.max(keep, count); break;
          case 'noBlue': clear = true; break;
          case 'maxBooksUsed': cap = Math.min(cap, count); break;
          case 'hasSkills':
            if (!Array.isArray(goal.skills) || !goal.skills.length ||
                new Set(goal.skills).size !== goal.skills.length) fail('指定技能列表无效');
            for (const name of goal.skills) {
              if (!pool.some(s => s.name === name)) fail('不可用技能 ' + name);
              wanted.add(name);
            }
            break;
          default: fail('未知目标 ' + type);
        }
      }
    }
    for (const group of rules.sameTypeGroups) {
      if (group.members.filter(name => wanted.has(name)).length > 1) fail('指定技能互斥');
    }
    const extra = [...wanted].filter(name => !core.includes(name)).length;
    // A retained special fills a red slot, but cannot replace a required high skill.
    const minimum = Math.max(wanted.size, keep + extra, (clear ? stage.n : red) - stage.specials);
    if (red > stage.n || special > stage.specials || keep > core.length || minimum + special > stage.n ||
        Math.max(extra, minimum - core.length) > cap) fail('技能容量或用书次数不足');
    const specialNames = Array.from({ length: stage.specials }, (_, i) => String(i));
    const pet = [...core.map(name => ({ name, tier: 'high', enteredRound: 0 })),
      ...specialNames.map(name => ({ name, tier: 'sp' })),
      ...Array.from({ length: stage.n - stage.specials - core.length }, () => ({ tier: 'low' }))];
    if (evaluate(stage, { pet, initialCore: core, specialNames }).won) fail('开局已满足目标');
  }

  function updateProgress(progress, index, total, used, verdict) {
    if (!verdict.won) return progress;
    const old = progress.clears[index];
    const perfect = verdict.stars === 3;
    const clear = {
      stars: Math.max(old?.stars || 0, verdict.stars),
      bestBooks: Math.min(old?.bestBooks ?? Infinity, used),
      perfect: !!old?.perfect || perfect,
      perfectBestBooks: perfect ? Math.min(old?.perfectBestBooks ?? Infinity, used)
        : old?.perfectBestBooks ?? null,
    };
    return { ...progress, clears: { ...progress.clears, [index]: clear },
      unlocked: Math.min(total, Math.max(progress.unlocked, index + 1)) };
  }

  const api = { objectiveRows, evaluate, validate, coreNames, updateProgress };
  if (node) module.exports = api;
  else root.TrialGoals = api;
})(globalThis);
