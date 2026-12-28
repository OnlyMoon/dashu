declare function require(path: string): any
export const data = require('../generated/cbg-skills.js')
export const rules = require('../config/rules.js')
export const stages = require('../config/stages.js').data
const save = require('../run-save.js')
const { createGameEngine } = require('../engine.js')
const deps = {
  skills: data.skills,
  ruleConfig: rules,
  skillOrder: require('../config/skill-order.js'),
  conflicts: require('../config/conflicts.js'),
}
export const engine = createGameEngine(deps)
const skills = new Map(data.skills.map((s: Skill) => [s.name, s]))
export type Mode = 'classic' | 'challenge'
export type Skill = {
  name: string
  icon: number
  tier: string
  main?: boolean
  description?: string
  category?: string
}
type Run = {
  mode: Mode
  stageIndex: number
  attackType: string
  pet: Skill[]
  cards: Skill[]
  usedBooks: number
  combo: number
  history: unknown[]
  specialNames: string[]
}
type RecordData = { bestBooks: number; perfect: boolean; perfectBestBooks: number | null }
export const roles = ['cat', 'fox', 'phoenix', 'deer', 'dragon', 'rabbit'] as const
export type Spirit = (typeof roles)[number]
export const classes: Record<Spirit, 1 | 2 | 3> = {
  cat: 1,
  fox: 2,
  phoenix: 3,
  deer: 2,
  dragon: 1,
  rabbit: 2,
}
export const names = {
  cat: '月影猫灵',
  fox: '青丘狐灵',
  phoenix: '赤羽凤灵',
  deer: '灵鹿仙子',
  dragon: '应龙',
  rabbit: '玉兔灵姬',
}
type Progress = Record<Mode, Record<number, RecordData>> & { sound: boolean; spirit?: Spirit }
export interface StoragePort {
  read(): string | null
  write(value: string): void
}
const getStage = (mode: Mode, index: number) => stages[mode][index - 1]
export class Game {
  run!: Run
  progress: Progress = { classic: {}, challenge: {}, sound: true }
  atHome = false
  private randomSpirit: 'cat' | 'phoenix' = 'cat'
  constructor(
    private store: StoragePort,
    private cosmeticRandom = Math.random,
    homeOnFirstVisit = false,
  ) {
    try {
      const saved = store.read()
      const raw = JSON.parse(saved || '{}')
      if (raw.progress?.classic && raw.progress?.challenge) this.progress = raw.progress
      this.atHome = saved ? !!raw.home : homeOnFirstVisit
      const run = save.normalize(raw.run, { skills, engine, getStage, rules })
      if (run) {
        this.run = run
        if (raw.randomSpirit === 'cat' || raw.randomSpirit === 'phoenix') this.randomSpirit = raw.randomSpirit
        else {
          this.rollSpirit()
          this.persist()
        }
        return
      }
    } catch (error) {
      console.warn('存档无法读取', error)
    }
    this.start('classic', this.unlocked('classic'), this.atHome)
  }
  private rollSpirit() {
    this.randomSpirit = this.cosmeticRandom() < 0.5 ? 'cat' : 'phoenix'
  }
  get spirit(): Spirit {
    const s = this.progress.spirit
    return s && roles.includes(s) ? s : this.randomSpirit
  }
  get stage() {
    return getStage(this.run.mode, this.run.stageIndex)
  }
  get won() {
    return engine.redCount(this.run.pet) === this.stage.n
  }
  get perfect() {
    return (
      this.run.mode === 'challenge' &&
      (rules.perfectRequiresSpecial === false || this.run.specialNames.length > 0) &&
      this.run.specialNames.every((name) => this.run.pet.some((s) => s.name === name))
    )
  }
  get best() {
    return this.progress[this.run.mode][this.run.stageIndex]?.bestBooks
  }
  persist() {
    try {
      this.store.write(
        JSON.stringify({
          progress: this.progress,
          home: this.atHome,
          randomSpirit: this.atHome ? undefined : this.randomSpirit,
          run: this.atHome ? null : save.serialize(this.run),
        }),
      )
    } catch (error) {
      console.warn('无法保存本局', error)
    }
  }
  unlocked(mode: Mode) {
    return (
      stages[mode].find((s: { index: number }) => !this.progress[mode][s.index])?.index ?? stages[mode].length
    )
  }
  start(mode: Mode, index: number, home = false) {
    const stage = getStage(mode, index)
    if (!stage || index > this.unlocked(mode)) return
    const attackType =
      stage.attackType === 'spell' || stage.attackType === 'physical'
        ? stage.attackType
        : index % 2
          ? 'physical'
          : 'spell'
    const pet =
      mode === 'classic' && !stage.coreHigh
        ? engine.createClassicPet(stage.n)
        : engine.createChallengePet(stage.n, {
            specialCount: stage.specials,
            coreHigh: stage.coreHigh,
            attackType,
          })
    if (!home) this.rollSpirit()
    this.atHome = home
    this.run = {
      mode,
      stageIndex: index,
      attackType,
      pet: engine.sortPet(pet),
      cards: engine.drawRound(pet, { attackType }),
      specialNames: pet.filter((s: Skill) => s.tier === 'sp').map((s: Skill) => s.name),
      usedBooks: 0,
      combo: 0,
      history: [],
    }
    this.persist()
  }
  reroll() {
    const r = this.run
    if (this.won) return
    const cards = engine.drawRound(r.pet, {
      attackType: r.attackType,
      excludeNames: r.cards.map((s) => s.name),
    })
    if (cards.length === r.cards.length) {
      r.cards = cards
      this.persist()
    }
  }
  play(index: number) {
    const r = this.run,
      card = r.cards[index],
      old = r.pet
    if (!card || this.won) return
    const blue = this.stage.forceBlue ? old.findIndex((s) => engine.isBlueTier(s.tier)) : -1
    const active = blue < 0 ? engine : createGameEngine({ ...deps, rng: () => (blue + 0.5) / old.length })
    const { pet, result } = active.applyBook(old, card.name, r.usedBooks)
    const win = engine.redCount(pet) === old.length
    const cards = win ? [] : engine.drawRound(pet, { attackType: r.attackType })
    const success = result.redAfter > result.redBefore && engine.isBlueTier(result.lost.tier)
    r.pet = engine.sortPet(pet)
    r.cards = cards
    r.usedBooks++
    r.combo = success ? r.combo + 1 : 0
    r.history = [...r.history, { ...result, n: old.length }].slice(-save.HISTORY_LIMIT)
    if (win) {
      const records = this.progress[r.mode],
        prev = records[r.stageIndex]
      records[r.stageIndex] = {
        bestBooks: Math.min(prev?.bestBooks ?? Infinity, r.usedBooks),
        perfect: this.perfect || !!prev?.perfect,
        perfectBestBooks: this.perfect
          ? Math.min(prev?.perfectBestBooks ?? Infinity, r.usedBooks)
          : (prev?.perfectBestBooks ?? null),
      }
    }
    this.persist()
    return { index, card, old, result, success, win }
  }
}
export type Move = NonNullable<ReturnType<Game['play']>>
