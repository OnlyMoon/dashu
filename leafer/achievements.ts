import type { Game } from './model'

export const categories = ['基础', '打书', '挑战', '技巧', '里程碑']
export type Ledger = {
  books: number
  reds: number
  triples: number
  combo: number
  kept: number
  feats: string[]
  seen?: boolean
}
type Progress = Game['progress']

// A best score proves at least one clear. Never infer replays from a best score.
export function migrate(game: Game, challenges: { goals?: unknown }[]) {
  const p = game.progress
  if (p.ledger) return
  const classic = Object.values(p.classic)
  const trials = Object.entries(p.challenge)
  const records = [...classic, ...Object.values(p.challenge)]
  const live = game.run && !game.atHome && !game.won ? game.run : undefined
  p.ledger = {
    books: records.reduce((sum, r) => sum + (r.bestBooks || 0), live?.usedBooks || 0),
    reds: classic.length + trials.filter(([i]) => challenges[+i - 1] && !challenges[+i - 1].goals).length,
    triples: trials.filter(([, r]) => r.stars === 3).length,
    combo: live?.combo || 0,
    kept: 0,
    feats: [],
  }
}

export function recordBook(game: Game, win: boolean) {
  const l = game.progress.ledger!
  const r = game.run
  l.books++
  l.combo = Math.max(l.combo, r.combo)
  if (!win) return
  const mark = (id: string) => {
    if (!l.feats.includes(id)) l.feats.push(id)
  }
  if (r.pet.every((s) => s.tier !== 'low' && s.tier !== 'weak')) l.reds++
  const v = game.trial
  if (!v) return
  if (v.stars === 3) l.triples++
  const kept = r.pet.filter((s) => s.tier === 'sp' && r.specialNames.includes(s.name)).length
  l.kept = Math.max(l.kept, kept)
  if (kept && kept === r.specialNames.length) mark('all')
  if (v.limit && v.limit.actual === v.limit.target) mark('last')
  if (v.limit && v.stars === 3) mark('perfect')
  if (v.stars === 3) mark(r.attackType)
  if (
    r.initialCore.length &&
    r.initialCore.every((name) =>
      r.pet.some((s) => s.name === name && s.tier === 'high' && s.enteredRound === 0),
    )
  )
    mark('core')
}

export function achievements(p: Progress) {
  const l = p.ledger!
  const classic = Object.keys(p.classic).length
  const trials = Object.values(p.challenge)
  const stars = trials.reduce((n, r) => n + (r.stars || 0), 0)
  const rows: {
    group: number
    name: string
    desc: string
    icon: number
    value: number
    target: number
    done: boolean
  }[] = []
  function add(icon: number, name: string, desc: string, value: number | string, target = 1) {
    const n = typeof value === 'string' ? Number(l.feats.includes(value)) : value
    rows.push({
      group: Math.floor(rows.length / 8) + 1,
      name,
      desc,
      icon,
      value: Math.min(n, target),
      target,
      done: n >= target,
    })
  }
  add(0, '初试灵诀', '首次使用兽诀', l.books)
  add(1, '百卷通灵', '累计使用 100 本兽诀', l.books, 100)
  add(2, '挥毫千卷', '累计使用 1000 本兽诀', l.books, 1000)
  add(3, '赤霞满堂', '首次全红通关（无蓝书）', l.reds)
  add(0, '百炼成灵', '累计全红通关 10 次', l.reds, 10)
  add(11, '连珠妙手', '单局连续 2 本打掉蓝书', l.combo, 2)
  add(14, '势如破竹', '单局连续 3 本打掉蓝书', l.combo, 3)
  add(5, '灵诀小成', '通过 5 个不同经典关', classic, 5)
  add(4, '初入仙途', '首次通过挑战关', trials.length)
  add(6, '十境踏遍', '通过 10 个不同挑战关', trials.length, 10)
  add(5, '五十境游', '通过 50 个不同挑战关', trials.length, 50)
  add(14, '百境圆满', '通过 100 个不同挑战关', trials.length, 100)
  add(7, '星辉初照', '首次三星通过挑战关', l.triples)
  add(9, '三星无瑕', '累计三星通关 10 次', l.triples, 10)
  add(15, '星河入梦', '挑战关最佳星级合计 30 星', stars, 30)
  add(8, '众星拱月', '10 个不同挑战关获得三星', trials.filter((r) => r.stars === 3).length, 10)
  add(12, '灵印不灭', '挑战通关时保住全部初始特殊', 'all')
  add(9, '三灵归一', '挑战通关时保住 3 个特殊', l.kept, 3)
  add(10, '一书定乾坤', '挑战恰好用尽上限通关', 'last')
  add(7, '妙手天成', '有用书上限的挑战三星通关', 'perfect')
  add(11, '破阵如风', '物理流挑战三星通关', 'physical')
  add(13, '术法通玄', '法术流挑战三星通关', 'spell')
  add(8, '守心如一', '挑战通关时保住全部开局核心', 'core')
  add(3, '双灵相护', '挑战通关时保住 2 个特殊', l.kept, 2)
  return rows
}

// These long-term records never gate the limited portrait.
export function milestones(p: Progress) {
  const classic = Object.keys(p.classic).length
  const challenge = Object.keys(p.challenge).length
  return [200, 1000, 2000, 3000].flatMap((target, i) =>
    [classic, challenge].map((count, mode) => ({
      group: 4,
      icon: mode ? 14 : 0,
      name: (mode ? '灵境' : '经典') + ' · ' + ['两百关', '千关', '两千关', '三千关'][i],
      desc: '通过 ' + target + ' 个不同' + (mode ? '挑战' : '经典') + '关',
      value: Math.min(count, target),
      target,
      done: count >= target,
    })),
  )
}
