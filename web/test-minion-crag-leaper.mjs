import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../data/generated/poe2-1.0.0.1.json' with { type: 'json' }
import { MODELED_ACTORS } from './extract-game-data.mjs'
import { loadResolvedMinionCatalog } from './load-catalog.mjs'
import { calculateArmyCapacity, calculateArmyHits } from './src/minion-budget.ts'
import { compareCustomArmy, compareMinionOptions } from './src/minion-comparison.ts'
import { defaultPublicJournal } from './src/minion-planning.ts'
import { evaluateMinionCandidate } from './src/minion-search.ts'
import { traceLineup, traceSections } from './src/minion-trace.ts'

const research = loadResolvedMinionCatalog()
const { skills, supports } = research.planning_catalog
const id = 'crag-leaper'
const skill = skills.find(s => s.id === id)
const actorId = 'Metadata/Monsters/SandLeaper02/DesertLeaper1_'

test('Crag Leaper uses the Vastiri actor and an editable player observation over the older export', () => {
  const actor = snapshot.actors[id]
  assert.equal(MODELED_ACTORS.find(s => s.id === id)?.monsterVarietyId, actorId)
  assert.equal(actor.pob_key, actorId)
  assert.equal(actor.monster_variety_id, actorId)
  assert.equal(actor.attack_time.patch, '1.0.1.2')
  assert.deepEqual([actor.life.value, actor.damage.value, actor.damage_spread.value, actor.attack_time.value, actor.attack_range.value, actor.crit_chance.value], [.6, 1.08, .2, .99, 6, 5])
  assert.equal(actor.pob_pre10_spectre_reservation.value, 34)
  assert.equal(skill.default_included, false)
  assert.equal(skill.bind_location.confidence, 'high')
  assert.equal(skill.delivery.actor, actorId)
  assert.equal(skill.delivery.skill, 'MeleeAtAnimationSpeed')
  assert.equal(skill.reviving_type, 'spectre')
  assert.equal(skill.min_cut_level, 7)
  assert.deepEqual(skill.reservation.constant, [22, 22])
  assert.equal(skill.reservation.evidence.confidence, 'medium')
  assert.match(skill.reservation.evidence.source, /1yn1qg3/)
  assert.match(skill.reservation.evidence.note, /34/)
})

test('Crag Leaper scores only one physical melee hit per attack and uses melee support legality', () => {
  const compatible = group => supports.filter(s => s.compatible_groups.includes(group)).map(s => s.name)
  assert.deepEqual(compatible(id), compatible('faridun-impaler'))
  const unit = { name: skill.name, count: 1, effective_level: 7, spectre: true, damage_profile: skill.profiles[0], supports: [], base_spirit: [22, 22], role: 'test' }
  const assumptions = { ...research.damage_assumptions, warrior_attack_uptime: 1, shock_uptime: 0, pack_targets: 3 }
  const hits = calculateArmyHits([unit], NaN, assumptions, {})
  assert.equal(hits.length, 1)
  assert.equal(hits[0].component, 'Basic Attack (leap and dodges unscored)')
  assert.equal(hits[0].packTargets, 1)
  assert.deepEqual(hits[0].nonCritical.raw.physical, [30.14, 45.21])
  assert.ok(Math.abs(hits[0].critical.rate - .05 / .99) < 1e-9)
  assert.ok(Math.abs(hits[0].nonCritical.rate - .95 / .99) < 1e-9)
  assert.equal(calculateArmyCapacity([unit], NaN, assumptions, {}).raw, 339)
  for (const support of ['Multishot I', 'Pierce II', 'Magnified Area I', 'Loyalty', 'Rapid Casting I']) {
    assert.throws(() => calculateArmyHits([{ ...unit, supports: [support] }], NaN, assumptions, {}), /Projectile or area support|Loyalty requires|Spell support/)
  }
})

test('one level 7 gem buys multiple Crag Leapers, fixed armies enforce Spirit, support and inventory limits', () => {
  const plan = (spirit, override = {}) => compareMinionOptions(defaultPublicJournal, research, {
    overrides: {
      spirit, effective_level: 7, free_warriors_from_sceptre: 0, bones_of_ullr_efficiency_percent: 0,
      skill_gems_by_level: { 7: 1 }, support_sockets: 2,
      groups: Object.fromEntries(skills.map(s => [s.id, s.id === id ? { summoned: true, ...override } : { summoned: s.id === 'frost-wraith' }])),
    },
  })
  const row = { group: id, count: 2, supports: ['Heavy Swing'] }
  const result = plan(44)
  assert.ok(result.rows.some(r => r.candidate.allocations.some(a => a.group === id && a.count === 2)))
  const fixed = compareCustomArmy(result, [row])
  assert.equal(fixed.status, 'feasible')
  assert.equal(fixed.candidate.resources.spirit.max, 44)
  assert.equal(fixed.candidate.allocations[0].skillGemLevel, 7)
  const trace = JSON.stringify(traceSections(result, fixed.candidate, traceLineup(result, fixed.candidate)))
  assert.match(trace, /1yn1qg3/)
  assert.match(trace, /1\.0 player report · pre-1\.0 formula 34/)
  assert.match(trace, /L8631-L8674/)
  const rejected = evaluateMinionCandidate(result.snapshot, result.assumptions, [{ ...row, supports: ['Multishot I'] }])
  assert.equal(rejected.candidate, null)
  assert.ok(rejected.reasons.includes('Incompatible support: crag-leaper'))
  assert.equal(compareCustomArmy(result, [{ ...row, count: 3 }]).status, 'infeasible')
  const conflict = compareCustomArmy(plan(110), [row, { group: 'frost-wraith', count: 1, supports: [] }])
  assert.ok(conflict.reasons.includes('Skill gem inventory'))
  const custom = plan(44, { base_spirit: [34, 34] })
  assert.equal(compareCustomArmy(custom, [row]).status, 'infeasible')
  const one = compareCustomArmy(custom, [{ ...row, count: 1 }])
  assert.equal(one.candidate.resources.spirit.max, 34)
  assert.match(JSON.stringify(traceSections(custom, one.candidate, traceLineup(custom, one.candidate))), /custom override/)
})
