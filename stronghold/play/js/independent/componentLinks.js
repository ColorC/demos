import { copyText } from '/demos/stronghold/play/js/ui/clipboard.js';
import { toast } from '/demos/stronghold/play/js/ui/toasts.js';
import { t } from '/demos/stronghold/play/shared/i18n.js';

export function copyComponentLink(event, anchor) {
  event.preventDefault(); event.stopPropagation();
  const url = new URL(location.href); url.hash = anchor;
  copyText(url.href).then((ok) => toast(ok ? t('链接已复制') : t('未能复制链接'), ok ? 'info' : 'warn'));
}
