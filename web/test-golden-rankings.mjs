// Reviewed golden ranking snapshot guard for pos-rqoc automated game-data updates.
// Pins the exact top-3 lineups (army composition, support loadouts, Fit score to 4 decimals,
// Spirit spent, Boss DPS, Pack DPS, Boss/Pack first-Freeze seconds, and Durability) across
// 5 representative setups against the live calculator engine on Content Update 1.0.0 data.
// Any future game-data refresh that shifts rankings or balance numbers will surface here
// immediately so the diff can be reviewed before updating this baseline.

import assert from 'node:assert/strict'
import test from 'node:test'
import { loadResolvedMinionCatalog } from './load-catalog.mjs'
import { compareMinionOptions } from './src/minion-comparison.ts'
import { createDefaultPlanningJournal } from './src/minion-planning.ts'

const research = loadResolvedMinionCatalog()

function round4(value) {
  return value == null ? null : Math.round(value * 10000) / 10000
}

function summarizeTop3(result) {
  assert.equal(result.completion, 'complete', 'Golden ranking search must finish exhaustively')
  assert.ok(result.rows.length >= 3, `Expected at least 3 ranked lineups, got ${result.rows.length}`)
  return result.rows.slice(0, 3).map(row => ({
    allocations: row.candidate.allocations.map(a => ({
      group: a.group,
      count: a.count,
      supports: [...a.supports],
    })),
    fitScore: round4(row.fitScore),
    spiritSpent: row.candidate.resources.spirit.max,
    bossDps: round4(row.candidate.metrics.damage.singleTarget),
    packDps: round4(row.candidate.metrics.damage.multipleMobs),
    bossFirstFreezeSeconds: round4(row.firstFreeze?.seconds ?? null),
    packFirstFreezeSeconds: round4(row.freezeControl.multipleMobs.firstFreeze?.seconds ?? null),
    durability: round4(row.candidate.metrics.durability),
  }))
}

const GOLDEN_SCENARIOS = [
  {
    name: 'CLI default Level 7 campaign setup (Spirit 100, Balanced)',
    options: {
      objective: 'balanced',
    },
    expectedTop3: [
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 2,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Minion Mastery'],
          },
        ],
        fitScore: 75.4335,
        spiritSpent: 92,
        bossDps: 183.7485,
        packDps: 356.4405,
        bossFirstFreezeSeconds: 6.1497,
        packFirstFreezeSeconds: 1.5851,
        durability: 541.5385,
      },
      {
        allocations: [
          {
            group: 'arsonist',
            count: 1,
            supports: ['Elemental Penetration', 'Feeding Frenzy II', 'Fire Attunement', 'Minion Mastery'],
          },
          {
            group: 'frost-mage',
            count: 1,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Minion Mastery'],
          },
        ],
        fitScore: 59.2605,
        spiritSpent: 90,
        bossDps: 128.8043,
        packDps: 289.0103,
        bossFirstFreezeSeconds: 12.2994,
        packFirstFreezeSeconds: 3.1702,
        durability: 551.5385,
      },
      {
        allocations: [
          {
            group: 'lightning-wraith',
            count: 1,
            supports: ['Controlled Destruction', 'Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement'],
          },
        ],
        fitScore: 57.0096,
        spiritSpent: 71,
        bossDps: 112.6125,
        packDps: 337.8375,
        bossFirstFreezeSeconds: null,
        packFirstFreezeSeconds: null,
        durability: 695.3846,
      },
    ],
  },
  {
    name: 'Early campaign with Rattling Sceptre (Level 7 + 1, Spirit 220, Balanced)',
    options: {
      objective: 'balanced',
      overrides: {
        effective_level: 7,
        gem_level_bonus: 1,
        warrior_follows_common_level: true,
        spirit: 220,
        free_warriors_from_sceptre: 2,
      },
    },
    expectedTop3: [
      {
        allocations: [
          { group: 'frost-mage', count: 3, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Muster'] },
          { group: 'lightning-wraith', count: 1, supports: ['Controlled Destruction', 'Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement'] },
          { group: 'warrior', count: 2, supports: ['Brutality II', 'Feeding Frenzy II', 'Heavy Swing', 'Minion Mastery'] },
        ],
        fitScore: 81.9706,
        spiritSpent: 209,
        bossDps: 555.3854,
        packDps: 1155.5541,
        bossFirstFreezeSeconds: 3.0802,
        packFirstFreezeSeconds: 0.7939,
        durability: 2675.3846,
      },
      {
        allocations: [
          { group: 'frost-mage', count: 4, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Muster'] },
          { group: 'sniper', count: 1, supports: ['Brutality II', 'Feeding Frenzy II', 'Minion Mastery', 'Muster'] },
          { group: 'warrior', count: 2, supports: ['Brutality II', 'Heavy Swing', 'Minion Mastery', 'Muster'] },
        ],
        fitScore: 77.9639,
        spiritSpent: 219,
        bossDps: 556.5285,
        packDps: 974.4432,
        bossFirstFreezeSeconds: 2.5412,
        packFirstFreezeSeconds: 0.655,
        durability: 2767.2308,
      },
      {
        allocations: [
          { group: 'frost-mage', count: 4, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Rapid Casting II'] },
          { group: 'warrior', count: 3, supports: ['Brutality II', 'Feeding Frenzy II', 'Heavy Swing', 'Minion Mastery'] },
        ],
        fitScore: 75.2855,
        spiritSpent: 207,
        bossDps: 523.9559,
        packDps: 938.4167,
        bossFirstFreezeSeconds: 2.5624,
        packFirstFreezeSeconds: 0.6605,
        durability: 2650,
      },
    ],
    expectedSteadyTop3: [
      {
        allocations: [
          { group: 'frost-mage', count: 3, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Muster'] },
          { group: 'lightning-wraith', count: 1, supports: ['Controlled Destruction', 'Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement'] },
          { group: 'warrior', count: 2, supports: ['Brutality II', 'Heavy Swing', 'Minion Mastery', 'Rage I'] },
        ],
        fitScore: 81.931,
        spiritSpent: 209,
        bossDps: 552.8013,
        packDps: 1152.97,
        bossFirstFreezeSeconds: 3.0802,
        packFirstFreezeSeconds: 0.7939,
        durability: 2988.7692,
      },
      {
        allocations: [
          { group: 'frost-mage', count: 4, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Muster'] },
          { group: 'sniper', count: 1, supports: ['Brutality II', 'Feeding Frenzy II', 'Minion Mastery', 'Muster'] },
          { group: 'warrior', count: 2, supports: ['Brutality II', 'Heavy Swing', 'Minion Mastery', 'Rage I'] },
        ],
        fitScore: 77.9332,
        spiritSpent: 219,
        bossDps: 560.7474,
        packDps: 978.6621,
        bossFirstFreezeSeconds: 2.5412,
        packFirstFreezeSeconds: 0.655,
        durability: 2767.2308,
      },
      {
        allocations: [
          { group: 'frost-mage', count: 4, supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Rapid Casting II'] },
          { group: 'warrior', count: 3, supports: ['Brutality II', 'Heavy Swing', 'Minion Mastery', 'Rage I'] },
        ],
        fitScore: 75.4848,
        spiritSpent: 207,
        bossDps: 520.4322,
        packDps: 934.893,
        bossFirstFreezeSeconds: 2.5624,
        packFirstFreezeSeconds: 0.6605,
        durability: 3120.0769,
      },
    ],
  },
  {
    name: 'Mid-campaign Level 10 setup (Spirit 180, Balanced)',
    options: {
      objective: 'balanced',
      overrides: {
        effective_level: 10,
        spirit: 180,
      },
    },
    expectedTop3: [
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 4,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Rapid Casting II'],
          },
        ],
        fitScore: 74.8239,
        spiritSpent: 172,
        bossDps: 610.6104,
        packDps: 1184.4792,
        bossFirstFreezeSeconds: 4.8967,
        packFirstFreezeSeconds: 1.2622,
        durability: 1443.0769,
      },
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 2,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Rapid Casting II'],
          },
          {
            group: 'lightning-wraith',
            count: 1,
            supports: ['Controlled Destruction', 'Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement'],
          },
        ],
        fitScore: 69.508,
        spiritSpent: 157,
        bossDps: 492.6888,
        packDps: 1122.0229,
        bossFirstFreezeSeconds: 8.9032,
        packFirstFreezeSeconds: 2.2948,
        durability: 1811.5385,
      },
      {
        allocations: [
          {
            group: 'arsonist',
            count: 1,
            supports: ['Elemental Armament II', 'Elemental Penetration', 'Feeding Frenzy II', 'Fire Attunement'],
          },
          {
            group: 'frost-mage',
            count: 3,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Rapid Casting II'],
          },
        ],
        fitScore: 67.7908,
        spiritSpent: 171,
        bossDps: 520.3198,
        packDps: 1075.4453,
        bossFirstFreezeSeconds: 6.529,
        packFirstFreezeSeconds: 1.6829,
        durability: 1456.9231,
      },
    ],
  },
  {
    name: 'Endgame Level 20 setup with opt-in Spectres enabled (Spirit 300, Balanced)',
    options: {
      objective: 'balanced',
      overrides: {
        effective_level: 20,
        spirit: 300,
        groups: {
          'vaal-guard': { summoned: true },
          'gargantuan-wasp': { summoned: true },
          'plague-harvester': { summoned: true },
          // pos-h645 hides Powered Zealot from rankings until pos-5s5p.10.
        },
      },
    },
    expectedTop3: [
      {
        allocations: [
          {
            group: 'storm-mage',
            count: 1,
            supports: ['Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement', 'Rapid Casting II'],
          },
          {
            group: 'vaal-guard',
            count: 8,
            supports: ['Brutality II', 'Feeding Frenzy II', 'Heft', 'Muster'],
          },
        ],
        fitScore: 67.9386,
        spiritSpent: 295,
        bossDps: 9485.81,
        packDps: 28457.43,
        bossFirstFreezeSeconds: null,
        packFirstFreezeSeconds: null,
        durability: 16337.6923,
      },
      {
        allocations: [
          {
            group: 'vaal-guard',
            count: 9,
            supports: ['Brutality II', 'Feeding Frenzy II', 'Heft', 'Minion Mastery'],
          },
        ],
        fitScore: 66.9114,
        spiritSpent: 288,
        bossDps: 9138.2664,
        packDps: 27414.7991,
        bossFirstFreezeSeconds: null,
        packFirstFreezeSeconds: null,
        durability: 18747.6923,
      },
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 1,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy II', 'Minion Mastery'],
          },
          {
            group: 'storm-mage',
            count: 1,
            supports: ['Elemental Penetration', 'Feeding Frenzy II', 'Lightning Attunement', 'Minion Mastery'],
          },
          {
            group: 'vaal-guard',
            count: 7,
            supports: ['Brutality II', 'Feeding Frenzy II', 'Heft', 'Muster'],
          },
        ],
        fitScore: 66.5402,
        spiritSpent: 300,
        bossDps: 9472.2739,
        packDps: 27808.5806,
        bossFirstFreezeSeconds: 558.4373,
        packFirstFreezeSeconds: 143.5917,
        durability: 15615.3846,
      },
    ],
  },
  {
    name: 'Attribute-limited Level 10 setup (Spirit 180, Support gems by level + Str/Dex/Int limits)',
    options: {
      objective: 'balanced',
      overrides: {
        effective_level: 10,
        spirit: 180,
        support_gems_by_level: { 1: 4, 2: 3, 3: 2 },
        attributes: { strength: 10, dexterity: 10, intelligence: 20 },
      },
    },
    expectedTop3: [
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 4,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy I', 'Rapid Casting I'],
          },
        ],
        fitScore: 75.4314,
        spiritSpent: 172,
        bossDps: 563.4954,
        packDps: 1093.0842,
        bossFirstFreezeSeconds: 5.3062,
        packFirstFreezeSeconds: 1.3677,
        durability: 1563.3333,
      },
      {
        allocations: [
          {
            group: 'arsonist',
            count: 1,
            supports: ['Elemental Armament II', 'Fire Attunement', 'Maim', 'Rapid Attacks I'],
          },
          {
            group: 'frost-mage',
            count: 3,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy I', 'Rapid Casting I'],
          },
        ],
        fitScore: 66.2545,
        spiritSpent: 171,
        bossDps: 460.5087,
        packDps: 933.4747,
        bossFirstFreezeSeconds: 7.0749,
        packFirstFreezeSeconds: 1.8236,
        durability: 1659.5,
      },
      {
        allocations: [
          {
            group: 'frost-mage',
            count: 3,
            supports: ['Cold Attunement', 'Elemental Penetration', 'Feeding Frenzy I', 'Rapid Casting I'],
          },
          {
            group: 'sniper',
            count: 1,
            supports: ['Brutality II', 'Fire Attunement', 'Multishot II', 'Rapid Attacks I'],
          },
        ],
        fitScore: 64.3212,
        spiritSpent: 162,
        bossDps: 447.1646,
        packDps: 893.4422,
        bossFirstFreezeSeconds: 7.0749,
        packFirstFreezeSeconds: 1.8236,
        durability: 1659.5,
      },
    ],
  },
]

for (const scenario of GOLDEN_SCENARIOS) {
  test(`golden ranking guard: ${scenario.name}`, () => {
    const result = compareMinionOptions(createDefaultPlanningJournal(), research, scenario.options)
    assert.deepEqual(summarizeTop3(result), scenario.expectedTop3)
  })
}

test('Gas Arrow frequency leaves the Never golden ranking with Snipers unchanged', () => {
  const { options, expectedTop3 } = GOLDEN_SCENARIOS[1]
  for (const command_use of ['often', 2.5]) {
    const overrides = { ...options.overrides, command_use }
    const result = compareMinionOptions(createDefaultPlanningJournal(), research, { ...options, overrides })
    assert.deepEqual(summarizeTop3(result), expectedTop3)
  }
})

test('Steady-state Rage changes Warrior loadouts and preserves the other golden rankings', () => {
  for (const { name, options, expectedTop3, expectedSteadyTop3 } of GOLDEN_SCENARIOS) {
    const overrides = { ...options.overrides, combat: { rage_mode: 'steady' } }
    const result = compareMinionOptions(createDefaultPlanningJournal(), research, { ...options, overrides })
    assert.deepEqual(summarizeTop3(result), expectedSteadyTop3 ?? expectedTop3, name)
  }
})
