import { html } from '/demos/stronghold/play/js/ui/components.js';
import { GIcon } from '/demos/stronghold/play/js/ui/gameComponents.js';
import { data } from '/demos/stronghold/play/js/data.js';
import { assets } from '/demos/stronghold/play/js/assets.js';
import { resonanceOwnItemIconUrl, resonanceItemPactId, resonanceNativeItem, resolveResonanceItemIconUrl } from '/demos/stronghold/play/js/resonance/itemIconMap.js';
import { pactIconUrl } from '/demos/stronghold/play/js/resonance/pactIcon.js';
export { resonanceEmblemIconUrl, resonanceOwnItemIconUrl, resonanceItemPactId, resonanceNativeItem, resolveResonanceItemIconUrl } from '/demos/stronghold/play/js/resonance/itemIconMap.js';

// Resonance equipment IDs are mode data, not native chess_item IDs. Resolve them through the mode's own art
// (emblem badges, component material icons) or a small semantic bridge to assets already shipped by the game;
// never ask the native ItemIcon to render an unknown mode ID (its intentional unknown-item fallback is a question mark).
const GLYPH = Object.freeze({ blade: 'sell', staff: 'bolt', bow: 'target', plate: 'shield', cloak: 'eye', belt: 'dp', tear: 'bolt', crest: 'flag' });

export function resonanceItemIconUrl(catalog, id) {
  const own = resonanceOwnItemIconUrl(catalog, id);
  if (own) return own;
  const pactId = resonanceItemPactId(catalog, id);
  if (pactId) return pactIconUrl(catalog, pactId);
  return resolveResonanceItemIconUrl(catalog, id, data.list('items'), assets.manifest);
}

export function ResonanceItemIcon({ catalog, itemId, size = 'sm', showTier = true }) {
  const record = catalog?.equipment?.[itemId];
  const native = resonanceNativeItem(catalog, itemId, data.list('items'));
  const src = resonanceItemIconUrl(catalog,itemId) || (native ? assets.itemIcon(native) : null);
  const glyph = GLYPH[itemId] || (record?.kind === 'emblem' ? 'flag' : 'bolt');
  return html`<span class=${`rs-item-icon rs-item-icon--${size}`} data-item-id=${itemId} data-item-kind=${record?.kind || 'equipment'} data-show-quality=${showTier ? 'true' : 'false'} title=${record?.name || '装备'}>
    ${src ? html`<img src=${src} alt="" loading="lazy"/>` : html`<${GIcon} name=${glyph}/>`}
  </span>`;
}
