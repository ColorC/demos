// The effect implementation is split by concern under render/fx/. This barrel
// preserves the renderer's public import surface.

export { setSimProjectileSpeeds, projSpeed } from '/demos/stronghold/play/js/render/fx/speeds.js';
export { SHOT_HEIGHT, bodyZ } from '/demos/stronghold/play/js/render/fx/camera.js';
export { ensureDamageFonts } from '/demos/stronghold/play/js/render/fx/fonts.js';
export { FX_KINDS, fxSpec, tilesAround, wallTiles } from '/demos/stronghold/play/js/render/fx/kinds.js';
export { FxSystem } from '/demos/stronghold/play/js/render/fx/system.js';
