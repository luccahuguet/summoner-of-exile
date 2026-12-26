import assert from 'node:assert/strict'
import test from 'node:test'
import { loadResolvedMinionCatalog } from './load-catalog.mjs'
import { calculateArmyCapacity, calculateArmyHits, calculateArmyMetrics } from './src/minion-budget.ts'
import { compareMinionOptions } from './src/minion-comparison.ts'
import { defaultPublicJournal, normalizeMinionPlanning } from './src/minion-planning.ts'
import { traceLineup, traceSections } from './src/minion-trace.ts'
import { encodeXmlToPobCode, importPobCode, pobSkillMappings } from './src/pob-code.ts'
import { decodeShareUrl, encodeShareUrl, publicDefaultInputs } from './src/share-url.ts'

const research = loadResolvedMinionCatalog()
const id = 'drowned-crawler'
const actor = 'Metadata/Monsters/DrownedCrawler/DrownedCrawler__'
const skill = research.planning_catalog.skills.find(s => s.id === id)

test('Drowned Crawler scores one Physical Basic Attack per 1.17 s of melee uptime', () => {
  assert.equal(skill.delivery.actor, actor)
  assert.equal(skill.delivery.skill, 'MeleeAtAnimationSpeedComboTEMP')
  for (const support of research.planning_catalog.supports) {
    assert.equal(support.compatible_groups.includes(id), support.compatible_groups.includes('faridun-impaler'), support.name)
  }
  const assumptions = { ...research.damage_assumptions, shock_uptime: 0, warrior_attack_uptime: 1, pack_targets: 3 }
  for (const [level, min, max, scale, life] of [[7, 31, 46, 1.37, 847], [10, 44, 66, 1.69, 1329], [20, 108, 162, 2.83, 3735]]) {
    const army = [{ name: skill.name, count: 1, effective_level: level, spectre: true, damage_profile: skill.profiles[0], supports: [], base_spirit: [58, 58] }]
    const hits = calculateArmyHits(army, NaN, assumptions, {})
    assert.deepEqual(hits.map(hit => hit.component), ['Basic Attack (Swipe, Leap and combo stages unscored)'])
    assert.equal(hits[0].packTargets, 1)
    assert.deepEqual(hits[0].nonCritical.raw.physical, [min * scale, max * scale])
    assert.equal(calculateArmyCapacity(army, NaN, assumptions, {}).raw, life)
    for (const uptime of [0.5, 1]) {
      const { damage } = calculateArmyMetrics(army, NaN, { ...assumptions, warrior_attack_uptime: uptime }, {})
      const expected = (min + max) / 2 * scale * 1.05 / 1.17 * uptime
      assert.ok(Math.abs(damage.singleTarget - expected) < 1e-8)
      assert.equal(damage.multipleMobs, damage.singleTarget)
    }
  }
})

test('Drowned Crawler ranks at 58 Spirit, keeps the old estimate visible and honors shared cost overrides', () => {
  const defaults = normalizeMinionPlanning(defaultPublicJournal, research, publicDefaultInputs)
  assert.equal(defaults.groups.find(g => g.id === id).inputs.summoned.value, false)
  const groups = Object.fromEntries(research.planning_catalog.skills.map(s => [s.id, { summoned: s.id === id }]))
  const overrides = { ...publicDefaultInputs, groups, effective_level: 10, spirit: 116, free_warriors_from_sceptre: 0, max_support_gems: 0 }
  const result = compareMinionOptions(defaultPublicJournal, research, { overrides })
  const candidate = result.rows[0].candidate
  assert.deepEqual(candidate.allocations.map(a => [a.group, a.count]), [[id, 2]])
  const section = traceSections(result, candidate, traceLineup(result, candidate))[0].sections.find(s => s.title.endsWith(skill.name))
  const base = section.lines.find(line => line.label === 'Base Spirit')
  assert.match(base.value, /^58 .*player report.*67/)
  assert.equal(base.sources[0].confidence, 'medium')
  assert.equal(base.sources[0].source, skill.reservation.evidence.source)
  const state = {
    metric: 'averageDps', objective: 'balanced', case: 'default', includeSupportVariants: false,
    overrides: { ...overrides, groups: { ...groups, [id]: { summoned: true, base_spirit: [67, 67] } } },
  }
  const decoded = decodeShareUrl(encodeShareUrl(state), research)
  assert.equal(decoded.error, undefined)
  const group = normalizeMinionPlanning(defaultPublicJournal, research, decoded.state.overrides).groups.find(g => g.id === id)
  assert.equal(group.inputs.summoned.value, true)
  assert.deepEqual(group.inputs.baseSpirit.value, [67, 67])
  assert.equal(group.hasCustomBaseSpirit, true)
})

test('PoB2 recognizes the exact Drowned Crawler actor and its name-only fallback', async () => {
  assert.equal(pobSkillMappings.find(mapping => mapping.groupId === id).skillMinion, actor)
  for (const identity of [`skillMinion="${actor}"`, 'nameSpec="Spectre: Drowned Crawler"']) {
    const xml = `<PathOfBuilding2><Build targetVersion="0_1"/><Skills activeSkillSet="1"><Skill enabled="true">
      <Gem ${identity} skillId="SummonSpectrePlayer" level="12" quality="0" enabled="true" count="2"/>
    </Skill></Skills></PathOfBuilding2>`
    const imported = await importPobCode(await encodeXmlToPobCode(xml), research)
    assert.equal(imported.ok, true)
    assert.deepEqual(imported.sandboxRows, [{ group: id, count: 2, supports: [] }])
  }
})
