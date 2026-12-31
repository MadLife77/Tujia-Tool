function loadWatermarkSourceImage(win, url) {
  if (!win.__tjWmImgCache) win.__tjWmImgCache = new Map();
  const cache = win.__tjWmImgCache;
  const cached = cache.get(url);
  if (cached && cached.complete && cached.naturalWidth) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = new win.Image();
    img.onload = () => { cache.set(url, img); resolve(img); };
    img.onerror = () => { cache.delete(url); reject(new Error('表图预览加载失败')); };
    img.src = url;
  });
}

function drawRoundedWatermarkPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function sampleWatermarkLuminance(ctx, x, y, w, h) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const sx = Math.max(0, Math.min(W - 1, Math.floor(x)));
  const sy = Math.max(0, Math.min(H - 1, Math.floor(y)));
  const sw = Math.max(1, Math.min(W - sx, Math.floor(w)));
  const sh = Math.max(1, Math.min(H - sy, Math.floor(h)));
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let total = 0, count = 0;
  const stepX = Math.max(1, Math.floor(sw / 36)), stepY = Math.max(1, Math.floor(sh / 12));
  for (let py = 0; py < sh; py += stepY) {
    for (let px = 0; px < sw; px += stepX) {
      const i = (py * sw + px) * 4;
      const a = data[i + 3] / 255;
      const r = data[i] * a + 255 * (1 - a);
      const g = data[i + 1] * a + 255 * (1 - a);
      const b = data[i + 2] * a + 255 * (1 - a);
      total += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count++;
    }
  }
  return count ? total / count : 255;
}

function drawHighContrastWatermark(canvas, text) {
  const clean = String(text == null ? '' : text).trim();
  if (!clean) return { mode: 'none', label: '未设置水印文字' };
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.save();
  const fontSize = Math.max(30, Math.min(120, Math.max(W, H) * 0.06));
  const margin = fontSize * 0.3;
  const padX = fontSize * 0.42;
  const fontFamily = '"PingFang SC", "Microsoft YaHei", "Microsoft YaHei UI", sans-serif';
  ctx.font = 'bold ' + fontSize + 'px ' + fontFamily;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const maxTextW = Math.max(40, W - margin * 2 - padX * 2 - fontSize);
  let displayText = clean;
  if (ctx.measureText(displayText).width > maxTextW) {
    let cut = '';
    for (let i = 0; i < clean.length; i++) {
      const next = cut + clean[i] + '...';
      if (ctx.measureText(next).width <= maxTextW) cut += clean[i];
      else { displayText = cut + '...'; break; }
    }
    if (displayText === clean) displayText = cut + '...';
  }
  const textW = ctx.measureText(displayText).width;
  const boxW = Math.min(W - margin * 2, textW + padX * 2);
  const boxH = fontSize * 1.48;
  const boxX = margin, boxY = margin;

  const stats = sampleWatermarkColorStats(ctx, boxX, boxY, boxW, boxH);
  const style = pickWatermarkContrastStyle(stats);
  const fg = style.fg;

  drawRoundedWatermarkPath(ctx, boxX, boxY, boxW, boxH, fontSize * 0.2);
  ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.06));
  ctx.strokeStyle = fg;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(displayText, boxX + padX, boxY + boxH / 2);
  ctx.restore();
  return { mode: style.mode, label: style.label, fg, luminance: Math.round(stats.lum) };
}

function sampleWatermarkColorStats(ctx, x, y, w, h) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const sx = Math.max(0, Math.min(W - 1, Math.floor(x)));
  const sy = Math.max(0, Math.min(H - 1, Math.floor(y)));
  const sw = Math.max(1, Math.min(W - sx, Math.floor(w)));
  const sh = Math.max(1, Math.min(H - sy, Math.floor(h)));
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let sr = 0, sg = 0, sb = 0, count = 0;
  const stepX = Math.max(1, Math.floor(sw / 36)), stepY = Math.max(1, Math.floor(sh / 14));
  for (let py = 0; py < sh; py += stepY) {
    for (let px = 0; px < sw; px += stepX) {
      const i = (py * sw + px) * 4;
      const a = data[i + 3] / 255;
      sr += data[i] * a + 255 * (1 - a);
      sg += data[i + 1] * a + 255 * (1 - a);
      sb += data[i + 2] * a + 255 * (1 - a);
      count++;
    }
  }
  const r = sr / count, g = sg / count, b = sb / count;
  const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
  const delta = maxC - minC;
  const s = maxC === 0 ? 0 : delta / maxC;
  let hDeg = 0;
  if (delta > 0) {
    if (maxC === r) hDeg = ((g - b) / delta) % 6;
    else if (maxC === g) hDeg = (b - r) / delta + 2;
    else hDeg = (r - g) / delta + 4;
    hDeg *= 60;
    if (hDeg < 0) hDeg += 360;
  }
  const lin = v => { const n = v / 255; return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); };
  const relLum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { r, g, b, h: hDeg, s, lum, relLum };
}

function pickWatermarkContrastStyle(st) {
  const isRed = (st.h <= 24 || st.h >= 334) && st.s >= 0.35 && st.r > 110;
  if (isRed) {
    return { fg: '#0038ff', fgName: '蓝', mode: 'red', label: '红底 · 蓝字蓝框' };
  }
  if (st.s < 0.22) {
    return st.lum >= 128
      ? { fg: '#000000', fgName: '黑', mode: 'light', label: '浅底 · 黑字黑框' }
      : { fg: '#ffffff', fgName: '白', mode: 'dark', label: '深底 · 白字白框' };
  }
  const lin = v => { const n = v / 255; return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); };
  const relLum = rgb => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  const candidates = [
    { hex: '#000000', name: '黑', rgb: [0, 0, 0], h: st.h },
    { hex: '#ffffff', name: '白', rgb: [255, 255, 255], h: st.h },
    { hex: '#ffe600', name: '黄', rgb: [255, 230, 0], h: 53 },
    { hex: '#0038ff', name: '蓝', rgb: [0, 56, 255], h: 227 },
    { hex: '#ff007a', name: '品红', rgb: [255, 0, 122], h: 331 },
    { hex: '#00e5ff', name: '青', rgb: [0, 229, 255], h: 188 }
  ];
  let best = candidates[0], bestScore = -1;
  candidates.forEach(c => {
    const L = relLum(c.rgb);
    const ratio = (Math.max(L, st.relLum) + 0.05) / (Math.min(L, st.relLum) + 0.05);
    const hd = Math.abs(c.h - st.h);
    const hDist = Math.min(hd, 360 - hd);
    const score = ratio + (c.name === '黑' || c.name === '白' ? Math.min(hDist, 90) / 120 : hDist / 55);
    if (score > bestScore) { bestScore = score; best = c; }
  });
  return { fg: best.hex, fgName: best.name, mode: 'color', label: '彩底 · ' + best.name + '字' + best.name + '框' };
}

async function composeWatermarkedImage(win, srcUrl, watermarkText, skipWatermark) {
  if (skipWatermark) {
    return { url: srcUrl, meta: { mode: 'gif', label: 'GIF 表图 · 按原规则无水印' } };
  }
  const img = await loadWatermarkSourceImage(win, srcUrl);
  const cv = win.document.createElement('canvas');
  cv.width = img.naturalWidth || img.width || 640;
  cv.height = img.naturalHeight || img.height || 480;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  const meta = drawHighContrastWatermark(cv, watermarkText);
  return { url: cv.toDataURL('image/png'), meta };
}

function outputExtensionForState(state) {
  if (state.format === 'gif') return '.gif';
  if (state.format === 'custom') {
    const item = state.recent.find(r => r.id === state.selectedRecentId) || state.recent[0];
    return item && item.ext === '.gif' ? '.gif' : '.png';
  }
  return '.png';
}

function renderOutputPreviewMeta(doc, meta, outExt) {
  doc.querySelectorAll('.js-watermark-mode-badge').forEach(badge => {
    badge.textContent = meta.label;
  });
  doc.querySelectorAll('.js-preview-ext-badge').forEach(b => {
    b.textContent = outExt.replace('.', '').toUpperCase();
  });
}

function requestOutputPreview(inst, immediate) {
  const { win, doc, state } = inst;
  if (inst.wmTimer) win.clearTimeout(inst.wmTimer);
  const token = (inst.wmToken = (inst.wmToken || 0) + 1);
  inst.wmTimer = win.setTimeout(async () => {
    try {
      const info = currentCoverInfo(state);
      const outExt = outputExtensionForState(state);
      const skipWm = outExt === '.gif';
      const key = [info.url, state.watermark, skipWm].join('|');
      let composed;
      if (inst.outputPreviewKey === key && inst.outputPreviewUrl) {
        composed = { url: inst.outputPreviewUrl, meta: inst.outputPreviewMeta };
      } else {
        composed = await composeWatermarkedImage(win, info.url, state.watermark, skipWm);
      }
      if (token !== inst.wmToken) return;
      inst.outputPreviewKey = key;
      inst.outputPreviewUrl = composed.url;
      inst.outputPreviewMeta = composed.meta;
      doc.querySelectorAll('.js-output-preview-img').forEach(img => {
        if (img.getAttribute('src') !== composed.url) {
          img.src = composed.url;
          tween(img, [{ opacity: 0.45 }, { opacity: 1 }], { duration: 300, easing: TJ_EASE });
        }
      });
      renderOutputPreviewMeta(doc, composed.meta, outExt);
      if (inst.updateSticky) inst.updateSticky();
    } catch (e) {
      doc.querySelectorAll('.js-output-preview-img').forEach(img => { img.src = currentCoverInfo(state).url; });
    }
  }, immediate ? 0 : 70);
}
