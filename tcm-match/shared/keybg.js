// 生成药材图是宣纸底的不透明 PNG：在浏览器里按四角取纸色，把接近纸色的像素变透明（同「颜色转透明」），
// 这样放在任何底上都只剩画。结果按地址缓存。只处理 herb.keyBg 的药材，预置药材本来就是透明底。
const cache = new Map();

export function keyPaper(url, maxSide = 900) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h), a = d.data;
        // 纸色：四角 12×12 区块的中位数
        const samp = [];
        for (const [x0, y0] of [[0, 0], [w - 12, 0], [0, h - 12], [w - 12, h - 12]])
          for (let y = y0; y < y0 + 12; y++) for (let x = x0; x < x0 + 12; x++) { const i = (y * w + x) * 4; samp.push([a[i], a[i + 1], a[i + 2]]); }
        const med = [0, 1, 2].map((ch) => samp.map((s) => s[ch]).sort((p, q) => p - q)[samp.length >> 1]);
        for (let i = 0; i < a.length; i += 4) {
          const dr = med[0] - a[i], dg = med[1] - a[i + 1], db = med[2] - a[i + 2];
          const dist = Math.max(dr, dg, db, Math.sqrt(dr * dr + dg * dg + db * db) * 0.6);   // 比纸暗/偏色多少
          const al = Math.max(0, Math.min(1, (dist - 14) / 46));
          if (al < 1) {   // 半透明处把颜色从纸色里「解」出来，避免发白的边
            const f = al > 0 ? 1 / al : 0;
            a[i] = Math.min(255, Math.max(0, med[0] - dr * f)); a[i + 1] = Math.min(255, Math.max(0, med[1] - dg * f)); a[i + 2] = Math.min(255, Math.max(0, med[2] - db * f));
          }
          a[i + 3] = Math.round(al * 255);
        }
        g.putImageData(d, 0, 0);
        c.toBlob((b) => resolve(b ? URL.createObjectURL(b) : url), "image/png");
      } catch { resolve(url); }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
  cache.set(url, p);
  return p;
}

export async function prepareHerb(h) {
  if (!h.keyBg) return h;
  const illus = await keyPaper(h.illus);
  return { ...h, illus, cutout: illus };
}
