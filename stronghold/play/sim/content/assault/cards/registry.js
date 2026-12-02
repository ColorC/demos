import { assaultKits as assaultCards } from '/demos/stronghold/play/sim/content/assault/cards/assault.js';
import { supportKits } from '/demos/stronghold/play/sim/content/assault/cards/support.js';
import { rangedKits } from '/demos/stronghold/play/sim/content/assault/cards/ranged.js';
import { assaultTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/assault-tokens.js';
import { supportTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/support-tokens.js';
import { rangedTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/ranged-tokens.js';
import { rangedMidCards, rangedMidTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/ranged-mid.js';
import { rangedEliteCards, rangedEliteTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/ranged-elite.js';
import { latestOperatorKits } from '/demos/stronghold/play/sim/content/assault/cards/latest-operators.js';
import { synergyAssaultKits } from '/demos/stronghold/play/sim/content/assault/cards/synergy-assault.js';
import { synergyRangedKits } from '/demos/stronghold/play/sim/content/assault/cards/synergy-ranged.js';
import { synergySupportKits } from '/demos/stronghold/play/sim/content/assault/cards/synergy-support.js';
import { adaptationKits, adaptationTokens, adaptationCompleteTokenKits } from '/demos/stronghold/play/sim/content/assault/cards/adaptation-registry.js';

// Content groups own exact keys. An omitted template stays a visible development
// error at the core boundary instead of inheriting a different mode's behavior.
const registry = {};
for (const group of [assaultCards, supportKits, rangedKits, rangedMidCards, rangedEliteCards,
  assaultTokenKits, supportTokenKits, rangedTokenKits, rangedMidTokenKits, rangedEliteTokenKits, latestOperatorKits]) {
  for (const [key, builder] of Object.entries(group)) {
    if (Object.hasOwn(registry, key)) throw new Error(`Duplicate assault content key: ${key}`);
    if (typeof builder !== 'function') throw new TypeError(`Invalid assault content builder: ${key}`);
    registry[key] = builder;
  }
}
// Synergy cards (design of 2026-10-21) replace the kit of their operator: each key must already be a registered card.
for (const group of [synergyAssaultKits, synergyRangedKits, synergySupportKits]) {
  for (const [key, builder] of Object.entries(group)) {
    if (!Object.hasOwn(registry, key)) throw new Error(`Synergy kit for an unknown assault card: ${key}`);
    if (typeof builder !== 'function') throw new TypeError(`Invalid synergy builder: ${key}`);
    registry[key] = builder;
  }
}
for (const [key, builder] of Object.entries(adaptationKits)) {
  const legacy = registry[key];
  registry[key] = (bb, raw, def) => (def.raw?.assaultBody?.adaptation ? builder : legacy)(bb, raw, def);
}
for (const [key, install] of Object.entries(adaptationTokens)) {
  const legacy = registry[key];
  registry[key] = (bb, raw, def) => {
    const kit = legacy(bb, raw, def);
    return { ...kit, install: (battle, token, ...args) => token.ownerUnit?.def.raw?.assaultBody?.adaptation
      ? install(battle, token) : kit.install?.(battle, token, ...args) };
  };
}
for (const [key, builder] of Object.entries(adaptationCompleteTokenKits)) {
  const legacy=registry[key];
  registry[key]=(bb,raw,def,unit)=>{
    if(unit?.ownerUnit?.def.raw?.assaultBody?.adaptation)return builder(bb,raw,def,unit);
    if(!legacy)throw new Error(`Legacy assault token has no exact kit: ${key}`);
    return legacy(bb,raw,def,unit);
  };
}
export const assaultKits = Object.freeze(registry);
