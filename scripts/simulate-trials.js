// Select the requested book if offered, otherwise take the first. No rerolls.
const { evaluate } = require('../config/goals');
const stages = require('../config/stages').data.challenge;
let seed = 478;
const engine = require('../engine').createGameEngine({
  skills: require('../generated/cbg-skills').skills,
  skillOrder: require('../config/skill-order'),
  ruleConfig: require('../config/rules'),
  conflicts: require('../config/conflicts'),
  rng: () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296),
});
for (const stage of stages.filter(s => s.goals)) {
  const stars = [0, 0, 0, 0], wins = [];
  const { n, specials, coreHigh, attackType } = stage;
  const wanted = stage.goals.find(g => g.type === 'hasSkills')?.skills || [];
  for (let i = 0; i < 5000; i++) {
    const pet = engine.createChallengePet(n, { specialCount: specials, coreHigh, attackType });
    const names = tier => pet.filter(s => s.tier === tier).map(s => s.name);
    const run = { pet, initialCore: names('high'), specialNames: names('sp'), usedBooks: 0 };
    for (;;) {
      const cards = engine.drawRound(run.pet, { attackType });
      const card = cards.find(c => wanted.includes(c.name)) || cards[0];
      run.pet = engine.applyBook(run.pet, card.name, run.usedBooks++).pet;
      const result = evaluate(stage, run);
      if (result.won || result.failed) {
        stars[result.stars]++;
        if (result.won) wins.push(run.usedBooks);
        break;
      }
      if (run.usedBooks >= 1000) throw Error(stage.name);
    }
  }
  wins.sort((a, b) => a - b);
  console.log(stage.name, { stars, median: wins[Math.floor(wins.length / 2)], p90: wins[Math.floor(wins.length * .9)] });
}
