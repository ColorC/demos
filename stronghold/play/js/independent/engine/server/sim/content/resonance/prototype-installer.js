import { activePrototypeTraits } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-meta.js';
import { installPrototypePacts, preparePrototypeScrapGear } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-pacts.js';
import { installPrototypeBattleAugments, installPrototypeTeamStrategies } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-strategies.js';
import { installPrototypeSignatures } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-signatures.js';
import { installPrototypeEconomy } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-economy.js';
import { installPrototypeGearActions } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-gear.js';
import { installStrongholdPacts } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/stronghold-pacts.js';
import { prototypeSeasonForCatalog, redesignedTraitIds } from '/demos/stronghold/play/js/independent/engine/shared/resonance/season-registry.js';
import { installPrototypeSourceGear } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/prototype-source-gear.js';
import { installOperatorAdaptations } from '/demos/stronghold/play/js/independent/engine/server/sim/content/resonance/operator-adaptations.js';

const installedBattles=new WeakMap();
export function prototypePveWinCount(state) {
  return Math.min(7,(state?.history??[]).filter((row)=>row?.type==='fight-settled'&&row.won===true).length);
}
/** Install source-backed V3 battle content once for either direct or Runner-created Battles. */
export function installPrototypeBattleContent(battle,state,catalog) {
  if(catalog?.prototypeMeta?.rulesVersion!==3)return null;
  if(installedBattles.has(battle))return installedBattles.get(battle);
  const redesigned=redesignedTraitIds(prototypeSeasonForCatalog(catalog));
  const activeTraits=activePrototypeTraits(state,catalog).map((trait)=>trait.id==='emissary'?{
    ...trait,
    pveWins:prototypePveWinCount(state),
  }:trait);
  const specialUids=new Set((state?.specialEntities??[]).filter((entity)=>Number.isInteger(entity.row)&&Number.isInteger(entity.col)).map((entity)=>String(entity.uid)));
  for(const unit of battle.allyUnits??[])if(unit?.kind==='token'&&specialUids.has(String(unit.uid)))
    battle.addBuff(unit,{key:'resonance:training-dummy-duty',persist:true,flags:{noMove:true,disarm:true}});
  preparePrototypeScrapGear(battle,state,catalog,activeTraits);
  // the season-1 突袭 critical rule belongs to the replaced pact: a redesigned tier is not handed to it
  installPrototypeSourceGear(battle,state,catalog,activeTraits.filter((trait)=>!redesigned.has(trait.id)));
  installPrototypePacts(battle,catalog,activeTraits);
  installStrongholdPacts(battle,state,catalog,activeTraits);
  installPrototypeBattleAugments(battle,state,catalog);
  installPrototypeTeamStrategies(battle,state,catalog);
  installPrototypeSignatures(battle,state,catalog);
  installPrototypeEconomy(battle,state,catalog);
  installPrototypeGearActions(battle,state,catalog);
  installOperatorAdaptations(battle,state,catalog);
  installedBattles.set(battle,activeTraits);
  return activeTraits;
}
