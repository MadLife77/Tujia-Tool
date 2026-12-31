const IS_PROD = typeof window !== 'undefined' && !!window.__TJ_PROD__;
const TJ_EASE = 'cubic-bezier(0.25,0.1,0.25,1)';
const TJ_SPRING = 'cubic-bezier(0.22,1,0.36,1)';
const INSTANCE_REGISTRY = new Set();

function defaultRecent() {
  const c = COVER_DATA.covers, g = COVER_DATA.gifs;
  return [
    { id: 'rc-a', name: '粉心汽水.jpg', ext: '.jpg', rawExt: '.jpg', url: c[2].png, size: c[2].size },
    { id: 'rc-b', name: '星星动图.gif', ext: '.gif', rawExt: '.gif', url: g[0].src, size: g[0].size },
    { id: 'rc-c', name: '薄荷清透.png', ext: '.png', rawExt: '.png', url: c[1].png, size: c[1].size }
  ];
}
function demoHiddenFiles() {
  const c = COVER_DATA.covers;
  return [
    { id: 'hf-1', name: '海边日落_原图.jpg', size: '4.82 MB', bytes: 5054136, kind: 'image', thumb: c[3 % c.length].png },
    { id: 'hf-2', name: '设计稿_配色参考.png', size: '2.16 MB', bytes: 2264924, kind: 'image', thumb: c[1 % c.length].png },
    { id: 'hf-3', name: '旅途备忘与清单.pdf', size: '680 KB', bytes: 713032, kind: 'doc' }
  ];
}
function demoUnpackFiles() {
  const c = COVER_DATA.covers;
  return [
    { id: 'u-1', name: '海边日落_原图.png', size: '2.84 MB', bytes: 2977955, kind: 'image', thumb: c[3].png, selected: false },
    { id: 'u-2', name: '设计参考_配色.jpg', size: '1.26 MB', bytes: 1321205, kind: 'image', thumb: c[2].png, selected: false },
    { id: 'u-3', name: '旅行清单与说明.pdf', size: '248 KB', bytes: 253952, kind: 'doc', thumb: null, selected: false }
  ];
}
function makeInitialState(initialPage, empty) {
  const startFmt = IS_PROD ? readCoverFormatPref() : 'png';
  return {
    page: PAGE_ORDER.includes(initialPage) ? initialPage : 'pack',
    format: startFmt, lastRandomFormat: startFmt === 'gif' ? 'gif' : 'png', coverIndex: 1, gifIndex: 0,
    selectedRecentId: IS_PROD ? '' : 'rc-a', recent: IS_PROD ? [] : defaultRecent(),
    algorithm: 'stegano', watermark: '图夹', password: '',
    engineCoverUrl: '',
    files: (empty || IS_PROD) ? [] : demoHiddenFiles(), filesDemo: !(empty || IS_PROD),
    packResult: null, unpackSource: null, unpackDone: false, unpackError: '', unpackFiles: [],
    packProgress: null, unpackProgress: null,
    openBlocks: { cover: true, files: true, algo: true, source: true },
    previewResultId: null, unpackPreviewUrl: '',
    modalPassword: '', textCopy: '', zoom: 1
  };
}
function reducedMotion(win) {
  try { return win.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}
function tween(el, frames, options) {
  if (!el || typeof el.animate !== 'function' || (el.ownerDocument && reducedMotion(el.ownerDocument.defaultView))) return null;
  return el.animate(frames, options);
}
function setRegionOpen(el, open) {
  if (!el) return;
  const next = !!open;
  if (el.classList.contains('is-open') === next) return;
  el.classList.toggle('is-open', next);
  try { el.inert = !next; } catch (e) {}
  el.setAttribute('aria-hidden', String(!next));
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function stamp12() {
  const d = new Date();
  return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + pad2(d.getHours()) + pad2(d.getMinutes());
}
function safeFilePart(s) { return String(s || '').replace(/[\\/:*?"<>|\r\n\t]/g, '_').trim(); }
function fmtBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(2) + ' MB';
  return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}
function formatBytesPrecise(bytes) {
  if (!bytes) return '0.00M';
  return (bytes / 1048576).toFixed(2) + 'M';
}
function fileKind(file) {
  const t = file && file.type ? file.type : '';
  if (t.indexOf('image/') === 0) return 'image';
  if (t.indexOf('video/') === 0) return 'video';
  if (/\.(pdf|txt|md|docx?|xlsx?)$/i.test(file.name || '')) return 'doc';
  return 'file';
}
function extFromName(name, fallback) {
  const m = String(name || '').match(/\.([a-z0-9]+)$/i);
  return m ? '.' + m[1].toLowerCase() : (fallback || '.png');
}
function iconForFileKind(kind) {
  return kind === 'image' ? 'image' : kind === 'video' ? 'film' : kind === 'doc' ? 'fileText' : 'files';
}
function fileRowHTML(f) {
  return `<div class="file-row" data-file-id="${esc(f.id)}">
    ${f.thumb ? `<span class="file-row-thumb"><img src="${esc(f.thumb)}" alt=""></span>` : `<span class="file-row-icon">${icon(iconForFileKind(f.kind), 17)}</span>`}
    <div class="file-row-info"><strong title="${esc(f.name)}">${esc(f.name)}</strong><span>${esc(f.size)}</span></div>
    <button type="button" class="icon-btn remove-row-btn" data-act="remove-file" data-id="${esc(f.id)}" aria-label="移除 ${esc(f.name)}">${icon('x', 14)}</button>
  </div>`;
}
function currentCoverInfo(state) {
  if (state.format === 'custom') {
    const item = state.recent.find(r => r.id === state.selectedRecentId) || state.recent[0];
    if (item) {
      const extLabel = item.ext.replace('.', '').toUpperCase();
      return {
        url: item.url || COVER_DATA.covers[0].png,
        formatLabel: item.isVideo ? '自定义视频表图' : `${extLabel} 自定义表图`,
        badge: item.isVideo ? 'VIDEO' : extLabel,
        sizeText: item.size ? `${item.name} · ${fmtBytes(item.size)}` : item.name,
        ext: item.ext
      };
    }
    return { url: COVER_DATA.covers[0].png, formatLabel: '自定义表图', badge: 'CUSTOM', sizeText: '选择一张自定义表图', ext: '.png' };
  }
  if (state.format === 'gif') {
    const g = COVER_DATA.gifs[state.gifIndex % COVER_DATA.gifs.length];
    return { url: (IS_PROD && state.engineCoverUrl) ? state.engineCoverUrl : g.src, formatLabel: 'GIF格式', badge: 'GIF', sizeText: `640 × 480 · ${g.label}`, ext: '.gif' };
  }
  const c = COVER_DATA.covers[state.coverIndex % COVER_DATA.covers.length];
  return { url: (IS_PROD && state.engineCoverUrl) ? state.engineCoverUrl : c.png, formatLabel: 'PNG格式', badge: 'PNG', sizeText: `640 × 480 · ${c.label}`, ext: '.png' };
}
function previewOutputName(state) {
  const isPro = state.algorithm === 'stegano';
  const pwd = isPro ? safeFilePart(state.password) : '';
  const wm = safeFilePart(state.watermark);
  return (isPro ? '【图夹PRO】_' : '【图夹】_') + (pwd ? `密码${pwd}_` : '') + (wm ? `水印${wm}_` : '') + stamp12() + outputExtensionForState(state);
}
function uniqueOutputName(inst) {
  const base = previewOutputName(inst.state);
  if (!inst.usedNames[base]) { inst.usedNames[base] = 1; return base; }
  const dot = base.lastIndexOf('.');
  const stem = dot >= 0 ? base.slice(0, dot) : base;
  const ext = dot >= 0 ? base.slice(dot) : '.png';
  let i = 1, name = `${stem}(${i})${ext}`;
  while (inst.usedNames[name]) { i++; name = `${stem}(${i})${ext}`; }
  inst.usedNames[name] = 1;
  return name;
}
function copyTextInDoc(doc, text) {
  const win = doc.defaultView;
  if (win.navigator && win.navigator.clipboard && win.isSecureContext) {
    return win.navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(doc, text));
  }
  return Promise.resolve(fallbackCopy(doc, text));
}
function fallbackCopy(doc, text) {
  try {
    const ta = doc.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.pointerEvents = 'none';
    doc.body.appendChild(ta); ta.select();
    const ok = doc.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

function hydrateStaticImages(doc) {
  doc.querySelectorAll('img[data-cover]').forEach(img => {
    const i = Number(img.dataset.cover || 0);
    img.src = COVER_DATA.covers[i % COVER_DATA.covers.length].png;
  });
}

function syncSegControl(seg, activeIndex) {
  if (!seg) return;
  const thumb = seg.querySelector('.seg-thumb');
  if (thumb) thumb.style.transform = `translateX(${activeIndex * 100}%)`;
  const buttons = seg.querySelectorAll('button');
  buttons.forEach((b, i) => {
    const on = i === activeIndex;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function syncNavState(inst) {
  const { doc, state } = inst;
  doc.querySelectorAll('.nav-link, .nav-drawer button').forEach(b => {
    const on = b.dataset.page === state.page;
    b.classList.toggle('is-active', on);
  });
  doc.querySelectorAll('.js-mode-seg').forEach(seg => syncSegControl(seg, state.page === 'unpack' ? 0 : 1));
}

function readMainTabPref() {
  try {
    const v = window.localStorage.getItem('tujia_main_tab');
    if (v === 'pack' || v === 'unpack') return v;
  } catch (e) {}
  try {
    const m = document.cookie.match(/(?:^|;\s*)tujia_main_tab=(pack|unpack)/);
    if (m) return m[1];
  } catch (e) {}
  return 'unpack';
}

function readCoverFormatPref() {
  try {
    const v = window.localStorage.getItem('tujia_cover_format');
    if (v === 'gif' || v === 'png' || v === 'custom') return v;
  } catch (e) {}
  try {
    const m = document.cookie.match(/(?:^|;\s*)tujia_cover_format=(gif|png|custom)/);
    if (m) return m[1];
  } catch (e) {}
  return 'png';
}

function saveCoverFormatPref(format) {
  if (format !== 'gif' && format !== 'png' && format !== 'custom') return;
  try { window.localStorage.setItem('tujia_cover_format', format); } catch (e) {}
  try { document.cookie = 'tujia_cover_format=' + format + '; path=/; max-age=31536000'; } catch (e) {}
}

function saveMainTabPref(page) {
  if (page !== 'pack' && page !== 'unpack') return;
  try { window.localStorage.setItem('tujia_main_tab', page); } catch (e) {}
  try { document.cookie = 'tujia_main_tab=' + page + '; path=/; max-age=31536000'; } catch (e) {}
}

function openRecentCacheDb(win) {
  return new Promise(resolve => {
    try {
      const req = win.indexedDB.open('tujia_cover_cache_v1', 1);
      req.onupgradeneeded = () => {
        try { const db = req.result; if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers', { keyPath: 'id' }); } catch (e) {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

function readAllRecentBlobs(win) {
  return openRecentCacheDb(win).then(db => new Promise(resolve => {
    if (!db) { resolve({}); return; }
    try {
      const tx = db.transaction('covers', 'readonly');
      const req = tx.objectStore('covers').getAll();
      req.onsuccess = () => {
        const map = {};
        (req.result || []).forEach(rec => { if (rec && rec.id && typeof rec.url === 'string') map[rec.id] = rec.url; });
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch (e) { resolve({}); }
  }));
}

function writeRecentBlobs(win, items) {
  const idMap = {};
  items.forEach(it => { idMap[it.id] = true; if (it._url) { try { if (it._url.length < 1200000) window.localStorage.setItem('tujia_rc_ls_' + it.id, it._url); } catch (e) {} } });
  return openRecentCacheDb(win).then(db => new Promise(resolve => {
    if (!db) { resolve(); return; }
    try {
      const tx = db.transaction('covers', 'readwrite');
      const store = tx.objectStore('covers');
      items.forEach(it => { if (it._url) store.put({ id: it.id, url: it._url }); });
      const kreq = store.getAllKeys();
      kreq.onsuccess = () => {
        (kreq.result || []).forEach(k => { if (!idMap[k]) { try { store.delete(k); } catch (e) {} } });
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { try { db.close(); } catch (e) {} resolve(); };
    } catch (e) { resolve(); }
  }));
}

function saveRecentPrefs(inst) {
  if (!IS_PROD) return;
  const { state } = inst;
  const items = (state.recent || []).slice(0, 5).map(it => ({
    id: it.id, name: it.name || '', ext: it.ext || '.png', rawExt: it.rawExt || it.ext || '.png',
    size: it.size || 0, isVideo: !!it.isVideo, converted: !!it.converted
  }));
  const metaJson = JSON.stringify({ items, selectedRecentId: state.selectedRecentId || '' });
  try { window.localStorage.setItem('tujia_recent_meta', metaJson); } catch (e) {}
  try {
    const nb = (window.TujiaNative) || (window.parent && window.parent.TujiaNative);
    if (nb && typeof nb.setPref === 'function') nb.setPref('tujia_recent_meta', metaJson);
  } catch (e) {}
  const withUrls = items.map((m, i) => Object.assign({}, m, { _url: (state.recent[i] && typeof state.recent[i].url === 'string') ? state.recent[i].url : '' }));
  writeRecentBlobs(window, withUrls);
}

function loadRecentPrefsIntoState(inst) {
  if (!IS_PROD) return;
  let meta = null;
  let rawMeta = null;
  try { rawMeta = window.localStorage.getItem('tujia_recent_meta'); } catch (e) {}
  if (!rawMeta) {
    try {
      const nb = (window.TujiaNative) || (window.parent && window.parent.TujiaNative);
      if (nb && typeof nb.getPref === 'function') rawMeta = nb.getPref('tujia_recent_meta') || null;
    } catch (e) {}
  }
  try { meta = JSON.parse(rawMeta || 'null'); } catch (e) { meta = null; }
  if (!meta || !Array.isArray(meta.items)) return;
  readAllRecentBlobs(window).then(urlMap => {
    const items = meta.items.slice(0, 5).map(m => {
      let url = urlMap[m.id] || '';
      if (!url) { try { url = window.localStorage.getItem('tujia_rc_ls_' + m.id) || ''; } catch (e) {} }
      return Object.assign({}, m, { url });
    }).filter(it => !!it.url);
    inst.state.recent = items;
    const wanted = meta.selectedRecentId;
    inst.state.selectedRecentId = items.some(it => it.id === wanted) ? wanted : (items[0] ? items[0].id : '');
    reconcileRecentList(inst);
    syncCover(inst, false);
    if (typeof requestOutputPreview === 'function') requestOutputPreview(inst, true);
  });
}

function syncCover(inst, animate) {
  const { doc, state } = inst;
  const info = currentCoverInfo(state);
  doc.querySelectorAll('img[data-cover-current]').forEach(img => {
    if (img.src !== info.url) {
      img.src = info.url;
      if (animate !== false) tween(img, [{ opacity: 0.45, transform: 'scale(.985)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 430, easing: TJ_SPRING });
    }
  });
  doc.querySelectorAll('.js-cover-badge').forEach(el => { el.textContent = info.badge; });
  doc.querySelectorAll('.js-cover-format').forEach(el => { el.textContent = info.formatLabel; });
  doc.querySelectorAll('.js-cover-size').forEach(el => { el.textContent = info.sizeText; });
  doc.querySelectorAll('.js-format-seg').forEach(seg => {
    syncSegControl(seg, { gif: 0, png: 1, custom: 2 }[state.format] ?? 1);
  });
  doc.querySelectorAll('.js-custom-cover-region').forEach(el => setRegionOpen(el, state.format === 'custom'));
  const outExt = outputExtensionForState(state);
  doc.querySelectorAll('.js-spec-format').forEach(el => { el.textContent = outExt === '.gif' ? 'GIF (.gif)' : 'PNG (.png)'; });
  doc.querySelectorAll('.js-spec-files').forEach(el => { el.textContent = `${state.files.length} 个文件`; });
  doc.querySelectorAll('.js-spec-name').forEach(el => { el.textContent = previewOutputName(state); });
  doc.querySelectorAll('.js-preview-ext-badge').forEach(el => { el.textContent = outExt === '.gif' ? 'GIF' : 'PNG'; });
  syncRecentDOM(inst);
  if (typeof requestOutputPreview === 'function') requestOutputPreview(inst, animate === false);
}
function syncRecentDOM(inst) {
  const { doc, state } = inst;
  doc.querySelectorAll('.recent-cell').forEach(cell => {
    cell.classList.toggle('is-active', cell.dataset.recentId === state.selectedRecentId);
  });
}

function reconcileRecentList(inst) {
  const { doc, state } = inst;
  const host = doc.querySelector('.js-recent-list');
  if (!host) return;
  host.innerHTML = recentItemsHTML(state);
  const empty = doc.querySelector('.js-recent-empty');
  if (empty) empty.hidden = state.recent.length > 0;
  host.querySelectorAll('.recent-cell').forEach((cell, i) => {
    tween(cell, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: i * 28, easing: TJ_SPRING, fill: 'both' });
  });
  syncRecentDOM(inst);
}

function reconcileFileList(inst, animate) {
  const { doc, state } = inst;
  const host = doc.querySelector('.js-file-list');
  if (!host) return;
  const oldRects = new Map();
  host.querySelectorAll('.file-row').forEach(row => oldRects.set(row.dataset.fileId, row.getBoundingClientRect()));
  const existing = new Map();
  host.querySelectorAll('.file-row').forEach(row => existing.set(row.dataset.fileId, row));
  const keep = new Set(state.files.map(f => f.id));
  existing.forEach((row, id) => { if (!keep.has(id)) row.remove(); });
  state.files.forEach((f, index) => {
    let row = existing.get(f.id);
    const isNew = !row;
    if (!row) {
      const tmp = doc.createElement('div');
      tmp.innerHTML = fileRowHTML(f);
      row = tmp.firstElementChild;
    }
    const currentAtIndex = host.children[index];
    if (currentAtIndex !== row) host.insertBefore(row, currentAtIndex || null);
    if (animate !== false) {
      if (isNew) {
        tween(row, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 380, delay: index * 22, easing: TJ_SPRING });
      } else {
        const prev = oldRects.get(f.id);
        if (prev) {
          const next = row.getBoundingClientRect();
          const dx = prev.left - next.left, dy = prev.top - next.top;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) tween(row, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0,0)' }], { duration: 420, easing: TJ_SPRING });
        }
      }
    }
  });
  const bytes = state.files.reduce((sum, f) => sum + (f.bytes || 0), 0);
  doc.querySelectorAll('.js-files-summary').forEach(el => {
    el.textContent = state.files.length ? `${state.files.length} 个文件 · 共 ${fmtBytes(bytes)}${state.filesDemo ? '（示例）' : ''}` : '尚未添加文件';
  });
  doc.querySelectorAll('.js-spec-files').forEach(el => { el.textContent = `${state.files.length} 个文件`; });
  if (typeof syncFileScrollState === 'function') syncFileScrollState(inst);
}

function syncAlgorithm(inst) {
  const { doc, state } = inst;
  doc.querySelectorAll('.js-algo-card').forEach(card => {
    const on = card.dataset.value === state.algorithm;
    card.classList.toggle('is-selected', on);
    card.setAttribute('aria-pressed', String(on));
  });
  doc.querySelectorAll('.js-password-region').forEach(el => setRegionOpen(el, state.algorithm === 'stegano'));
  doc.querySelectorAll('.js-top-algo-badge').forEach(el => { el.textContent = state.algorithm === 'stegano' ? '图夹PRO(防查)' : '动态混淆(极速)'; });
  doc.querySelectorAll('.js-spec-algo').forEach(el => { el.textContent = state.algorithm === 'stegano' ? '图夹PRO(防查)' : '动态混淆(极速)'; });
  doc.querySelectorAll('.js-pwd-state-label').forEach(el => { el.textContent = state.password ? '已设置' : '可选'; });
  doc.querySelectorAll('.js-spec-name').forEach(el => { el.textContent = previewOutputName(state); });
}

function paintProgressBar(root, kind, pct, label, subText) {
  root.querySelectorAll(`.js-${kind}-progress-fill`).forEach(el => { el.style.width = Math.max(0, Math.min(100, pct)) + '%'; });
  root.querySelectorAll(`.js-${kind}-progress-pct`).forEach(el => { el.textContent = Math.round(pct) + '%'; });
  root.querySelectorAll(`.js-${kind}-progress-label`).forEach(el => {
    if (label && el.textContent !== label) {
      el.textContent = label;
      tween(el, [{ opacity: 0.45 }, { opacity: 1 }], { duration: 260, easing: TJ_EASE });
    }
  });
  if (subText && kind === 'pack') root.querySelectorAll('.js-pack-progress-frac').forEach(el => { el.textContent = subText; });
}

function reconcileUnpackList(inst, animate) {
  const { doc, state } = inst;
  const host = doc.querySelector('.js-unpack-list');
  if (!host) return;
  const ids = new Set(state.unpackFiles.map(f => f.id));
  host.querySelectorAll('.result-item').forEach(el => {
    if (!ids.has(el.dataset.resultId)) el.remove();
  });
  state.unpackFiles.forEach((f, index) => {
    let card = Array.from(host.children).find(el => el.dataset && el.dataset.resultId === f.id);
    const isNew = !card;
    if (!card) {
      const tmp = doc.createElement('div');
      tmp.innerHTML = unpackResultItemHTML(f);
      card = tmp.firstElementChild;
    }
    const current = host.children[index];
    if (current !== card) host.insertBefore(card, current || null);
    if (isNew && animate !== false) {
      tween(card, [{ opacity: 0, transform: 'translateY(12px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 440, delay: index * 55, easing: TJ_SPRING });
    }
  });
  const hasItems = state.unpackFiles.length > 0;
  setRegionOpen(doc.querySelector('.js-bulk-region'), hasItems && !state.unpackProgress);
  setRegionOpen(doc.querySelector('.js-unpack-empty-region'), !hasItems);
  syncSelectionDOM(inst, false);
  syncUnpackContextPreviewUI(doc, state);
  if (typeof syncFileScrollState === 'function') syncFileScrollState(inst);
}

function syncSelectionDOM(inst, pulse) {
  const { doc, state } = inst;
  const selected = state.unpackFiles.filter(f => f.selected).length;
  doc.querySelectorAll('.result-item').forEach(card => {
    const item = state.unpackFiles.find(f => f.id === card.dataset.resultId);
    if (!item) return;
    card.classList.toggle('is-selected', !!item.selected);
    const btn = card.querySelector('.btn-select');
    if (btn) btn.setAttribute('aria-pressed', String(!!item.selected));
  });
  doc.querySelectorAll('.js-selected-count').forEach(el => {
    const text = `已选择 ${selected} 个文件`;
    if (el.textContent !== text) {
      el.textContent = text;
      if (pulse !== false) tween(el, [{ opacity: 0.5, transform: 'translateY(2px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: TJ_EASE });
    }
  });
  doc.querySelectorAll('.js-unpack-fraction').forEach(el => { el.textContent = `${state.unpackFiles.length}/${state.unpackFiles.length}`; });
  doc.querySelectorAll('.js-batch-download-label').forEach(el => { el.textContent = selected > 0 ? `下载已选 (${selected})` : `下载全部 (${state.unpackFiles.length})`; });
  syncUnpackContextPreviewUI(doc, state);
}

function syncPackResult(inst) {
  const { doc, state } = inst;
  const r = state.packResult;
  setRegionOpen(doc.querySelector('.js-pack-result-region'), !!r);
  if (!r) return;
  doc.querySelectorAll('.js-pack-result-img').forEach(img => { img.src = r.coverSrc; });
  doc.querySelectorAll('.js-pack-result-name').forEach(el => { el.textContent = r.name; });
  doc.querySelectorAll('.js-pack-result-meta').forEach(el => { el.textContent = `${fmtBytes(r.bytes)} · 内含 ${r.count} 个隐藏文件 · ${r.algo === 'stegano' ? '图夹PRO(防查)' : '动态混淆(极速)'}`; });
  doc.querySelectorAll('.js-pack-result-badges').forEach(el => {
    const extBadge = r.outputExt === '.gif' ? 'GIF (.gif)' : 'PNG (.png)';
    el.innerHTML = `<span class="mini-badge">${esc(extBadge)}</span><span class="mini-badge neutral">${r.algo === 'stegano' ? '图夹PRO' : '极速'}</span><span class="mini-badge neutral">${esc(r.watermarkLabel || '')}</span><span class="mini-badge neutral">${r.hasPassword ? '已设密码' : '无密码'}</span>`;
  });
}

function syncUnpackContextPreviewUI(doc, state) {
  const card = doc.querySelector('.js-unpack-context-card');
  if (!card) return;
  const active = state.unpackFiles.find(f => f.id === state.previewResultId) || null;
  const fallbackSrc = state.unpackPreviewUrl || COVER_DATA.covers[0].png;
  const src = (active && active.thumb) || fallbackSrc;
  const isDoc = !!(active && !active.thumb);
  const img = card.querySelector('.js-unpack-context-img');
  const docBox = card.querySelector('.js-unpack-context-doc');
  if (img) {
    img.hidden = isDoc;
    if (!isDoc && img.getAttribute('src') !== src) {
      img.src = src;
      tween(img, [{ opacity: 0.5, transform: 'scale(.99)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 360, easing: TJ_SPRING });
    }
  }
  if (docBox) {
    docBox.hidden = !isDoc;
    const nameEl = docBox.querySelector('.js-unpack-context-doc-name');
    if (nameEl && active) nameEl.textContent = active.name;
  }
  const title = active ? active.name : (state.unpackSource ? state.unpackSource.name : '示例表图预览');
  card.querySelectorAll('.js-unpack-context-name').forEach(el => { el.textContent = title; });
  const statusText = state.unpackError ? '解密失败' : (state.unpackProgress ? '正在解析…' : (state.unpackDone ? '加载完成' : (state.unpackSource ? '本地图片已载入' : '待选择图片')));
  card.querySelectorAll('.js-unpack-context-status').forEach(el => { el.textContent = statusText; el.style.color = state.unpackError ? '#d70015' : ''; });
  const selectedCount = state.unpackFiles.filter(f => f.selected).length;
  const metaText = state.unpackError ? state.unpackError : (state.unpackFiles.length ? `${state.unpackFiles.length} 个结果 · 已选 ${selectedCount} 个` : (state.unpackSource ? '解析完成后显示结果' : '选择图夹图片开始'));
  card.querySelectorAll('.js-unpack-context-count').forEach(el => { el.textContent = metaText; });
}
