function createInstance(iframe, style, options) {
  const hooks = options || {};
  const opts = hooks;
  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  const ac = new win.AbortController();
  const initialPage = IS_PROD ? readMainTabPref() : (opts.initialPage || 'pack');
  const state = makeInitialState(initialPage, false);
  const rootMount = doc.getElementById('app-mount');
  rootMount.innerHTML = buildAppHTML(style, state);
  hydrateStaticImages(doc);

  const inst = {
    iframe, win, doc, style, state,
    usedNames: Object.create(null),
    timers: new Set(), intervals: new Set(),
    packInterval: null, unpackInterval: null, toastTimer: null, pageSwitchTimer: null,
    activeModal: null, lastFocus: null, waitingPassword: false, passwordConfirmed: false,
    pendingPasswordAction: null,
    lastDropToast: 0
  };
  INSTANCE_REGISTRY.add(inst);

  function later(fn, ms) {
    const id = win.setTimeout(() => { inst.timers.delete(id); fn(); }, ms);
    inst.timers.add(id);
    return id;
  }
  function every(fn, ms) {
    const id = win.setInterval(fn, ms);
    inst.intervals.add(id);
    return id;
  }
  function clearSlot(name) {
    if (inst[name]) {
      win.clearInterval(inst[name]);
      win.clearTimeout(inst[name]);
      inst.intervals.delete(inst[name]);
      inst.timers.delete(inst[name]);
      inst[name] = null;
    }
  }
  function listen(target, type, fn, extra) {
    const cfg = Object.assign({ signal: ac.signal }, extra || {});
    target.addEventListener(type, fn, cfg);
  }
  function directRegion(section) {
    if (!section) return null;
    return Array.from(section.children).find(el => el.classList && el.classList.contains('collapse-region')) || null;
  }

  function showToast(message) {
    const toast = doc.querySelector('.js-app-toast');
    if (!toast) return;
    toast.innerHTML = `${icon('info', 15)}<span>${esc(message)}</span>`;
    if (inst.toastTimer) clearTimeout(inst.toastTimer);
    win.requestAnimationFrame(() => toast.classList.add('is-visible'));
    inst.toastTimer = later(() => toast.classList.remove('is-visible'), 2900);
  }
  inst.showToast = showToast;

  function closeNavDrawer() {
    const drawer = doc.querySelector('.js-nav-drawer');
    if (drawer) drawer.classList.remove('is-open');
    const btn = doc.querySelector('.mobile-menu-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function toggleNavDrawer() {
    const drawer = doc.querySelector('.js-nav-drawer');
    if (!drawer) return;
    const open = !drawer.classList.contains('is-open');
    drawer.classList.toggle('is-open', open);
    const btn = doc.querySelector('.mobile-menu-btn');
    if (btn) btn.setAttribute('aria-expanded', String(open));
  }
  function setAidOpen(open) {
    const pop = doc.querySelector('.js-aid-popover');
    if (pop) pop.classList.toggle('is-open', !!open);
  }

  function switchPage(page, fromOuter) {
    if (!PAGE_ORDER.includes(page)) return;
    closeNavDrawer();
    setAidOpen(false);
    if (inst.activeModal) closeModal();
    const stage = doc.querySelector('.js-page-stage');
    const next = stage.querySelector(`.page-view[data-view="${page}"]`);
    if (!next) return;
    const views = Array.from(stage.querySelectorAll('.page-view'));
    const current = views.find(v => !v.hidden) || null;
    const currentOp = current ? (parseFloat(getComputedStyle(current).opacity) || 1) : 1;

    const token = (inst.pageSwitchToken = (inst.pageSwitchToken || 0) + 1);
    if (inst.pageAnims) inst.pageAnims.forEach(a => { try { a.cancel(); } catch (e) {} });
    inst.pageAnims = [];
    if (inst.pageSwitchTimer) { win.clearTimeout(inst.pageSwitchTimer); inst.timers.delete(inst.pageSwitchTimer); inst.pageSwitchTimer = null; }

    views.forEach(v => {
      v.classList.remove('is-leaving', 'is-entering');
      if (v !== current && v !== next) v.hidden = true;
    });

    state.page = page;
    if (IS_PROD) saveMainTabPref(page);
    syncNavState(inst);
    later(updateStickyPreviewTop, 30);

    if (!current || current === next || reducedMotion(win) || typeof next.animate !== 'function') {
      views.forEach(v => { v.hidden = v !== next; });
      stage.style.overflow = '';
      win.scrollTo({ top: 0, behavior: 'instant' });
      scheduleStickyUpdate();
      if (hooks.onPageChange && !fromOuter) hooks.onPageChange(page);
      return;
    }

    const oldHeight = stage.offsetHeight;
    current.classList.add('is-leaving');
    stage.style.overflow = 'hidden';

    const outAnim = current.animate([
      { opacity: currentOp, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(-6px)' }
    ], { duration: 170, easing: 'cubic-bezier(0.4,0,1,1)' });
    inst.pageAnims.push(outAnim);

    outAnim.finished.then(() => {
      if (token !== inst.pageSwitchToken) return;
      current.hidden = true;
      current.classList.remove('is-leaving');

      next.hidden = false;
      const newHeight = next.offsetHeight;
      const hAnim = stage.animate([{ height: oldHeight + 'px' }, { height: newHeight + 'px' }], { duration: 320, easing: TJ_EASE });
      const inAnim = next.animate([
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 330, easing: TJ_SPRING });
      inst.pageAnims.push(hAnim, inAnim);
      win.scrollTo({ top: 0, behavior: 'instant' });
      inAnim.finished.then(() => {
        if (token !== inst.pageSwitchToken) return;
        stage.style.overflow = '';
        inst.pageAnims = [];
        scheduleStickyUpdate();
      }).catch(() => {});
      scheduleStickyUpdate();
      if (hooks.onPageChange && !fromOuter) hooks.onPageChange(page);
    }).catch(() => {});
    scheduleStickyUpdate();
  }

  function openModal(name) {
    const layer = doc.querySelector(`.modal-layer[data-modal-layer="${name}"]`);
    if (!layer) return;
    closeNavDrawer();
    setAidOpen(false);
    if (inst.activeModal && inst.activeModal !== name) {
      const prev = doc.querySelector(`.modal-layer[data-modal-layer="${inst.activeModal}"]`);
      if (prev) { prev.classList.remove('is-open'); prev.setAttribute('aria-hidden', 'true'); try { prev.inert = true; } catch (e) {} }
    }
    inst.lastFocus = doc.activeElement;
    inst.activeModal = name;
    try { layer.inert = false; } catch (e) {}
    layer.setAttribute('aria-hidden', 'false');
    win.requestAnimationFrame(() => layer.classList.add('is-open'));
    doc.body.classList.add('modal-open');
    later(() => {
      if (inst.activeModal !== name) return;
      const target = name === 'password' ? layer.querySelector('.js-modal-pwd-input') : (layer.querySelector('.btn-primary, .sheet-close, .nav-sheet-item'));
      if (target) target.focus({ preventScroll: true });
    }, 90);
  }

  function closeModal() {
    if (!inst.activeModal) return;
    const closing = inst.activeModal;
    const layer = doc.querySelector(`.modal-layer[data-modal-layer="${closing}"]`);
    if (layer) {
      layer.classList.remove('is-open');
      layer.setAttribute('aria-hidden', 'true');
      try { layer.inert = true; } catch (e) {}
    }
    doc.body.classList.remove('modal-open');
    inst.activeModal = null;
    if (closing === 'password') {
      if (inst.waitingPassword && !inst.passwordConfirmed) cancelUnpackAtPassword();
      inst.waitingPassword = false;
      inst.passwordConfirmed = false;
      inst.pendingPasswordAction = null;
    }
    const prev = inst.lastFocus;
    later(() => { if (prev && prev.isConnected && prev.focus) prev.focus({ preventScroll: true }); }, 80);
  }

  function openLightbox(src, title, isDoc) {
    const img = doc.querySelector('.js-lightbox-img');
    const docCard = doc.querySelector('.js-doc-preview');
    const docTitle = doc.querySelector('.js-doc-preview-title');
    if (isDoc || !src) {
      img.hidden = true;
      docCard.hidden = false;
      if (docTitle) docTitle.textContent = title || '文件预览';
    } else {
      docCard.hidden = true;
      img.hidden = false;
      img.src = src;
    }
    doc.querySelectorAll('.js-lightbox-title').forEach(el => { el.textContent = title || '预览'; });
    setZoom(1);
    openModal('lightbox');
    syncLightboxCounter();
    win.requestAnimationFrame(() => updateLightboxNavButtons());
  }

  function setZoom(value) {
    state.zoom = Math.max(0.5, Math.min(4, value));
    const transform = `scale(${state.zoom})`;
    doc.querySelectorAll('.js-lightbox-img, .js-doc-preview').forEach(el => { el.style.transform = transform; });
    doc.querySelectorAll('.js-zoom-label').forEach(el => { el.textContent = Math.round(state.zoom * 100) + '%'; });
    win.requestAnimationFrame(() => layoutLightboxNavButtons());
  }

  function syncLightboxCounter() {
    const counter = doc.querySelector('.js-lightbox-counter');
    if (!counter) return;
    const id = inst.lightboxItemId || state.previewResultId;
    const idx = state.unpackFiles.findIndex(f => f.id === id);
    counter.textContent = ((idx >= 0 ? idx : 0) + 1) + ' / ' + state.unpackFiles.length;
  }

  function isPointOverLightboxMedia(x, y) {
    const img = doc.querySelector('.js-lightbox-img');
    const docCard = doc.querySelector('.js-doc-preview');
    const el = img && !img.hidden ? img : (docCard && !docCard.hidden ? docCard : null);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function layoutLightboxNavButtons() {
    const prev = doc.querySelector('.js-lightbox-prev');
    const next = doc.querySelector('.js-lightbox-next');
    const stage = doc.querySelector('.js-lightbox-stage');
    if (!prev || !next || !stage || prev.hidden || next.hidden) return;
    const img = doc.querySelector('.js-lightbox-img');
    const docCard = doc.querySelector('.js-doc-preview');
    const media = img && !img.hidden ? img : (docCard && !docCard.hidden ? docCard : null);
    if (!media) return;
    const sr = stage.getBoundingClientRect();
    const r = media.getBoundingClientRect();
    let prevLeft = r.left - sr.left - 46 - 16;
    if (prevLeft < 10) prevLeft = Math.max(10, r.left - sr.left + 12);
    let nextLeft = r.right - sr.left + 16;
    if (nextLeft > sr.width - 56) nextLeft = Math.min(sr.width - 56, r.right - sr.left - 46 - 12);
    prev.style.left = Math.round(prevLeft) + 'px';
    next.style.left = Math.round(nextLeft) + 'px';
  }

  function updateLightboxNavButtons(forceShow) {
    const prev = doc.querySelector('.js-lightbox-prev');
    const next = doc.querySelector('.js-lightbox-next');
    const counter = doc.querySelector('.js-lightbox-counter');
    if (!prev || !next) return;
    const canNav = inst.lightboxSource === 'unpack' && state.unpackFiles.length > 1;
    prev.hidden = !canNav;
    next.hidden = !canNav;
    if (counter) counter.hidden = !canNav;
    if (!canNav) return;
    syncLightboxCounter();
    layoutLightboxNavButtons();

    let overImg = false;
    if (!forceShow) {
      const p = inst._pointer || { x: -9999, y: -9999 };
      const onBtn = [prev, next].some(b => {
        const br = b.getBoundingClientRect();
        return p.x >= br.left && p.x <= br.right && p.y >= br.top && p.y <= br.bottom;
      });
      if (!onBtn) overImg = isPointOverLightboxMedia(p.x, p.y);
    }
    prev.classList.toggle('is-hover-hidden', overImg);
    next.classList.toggle('is-hover-hidden', overImg);
  }

  function stepLightboxItem(delta) {
    if (inst.lightboxSource !== 'unpack' || state.unpackFiles.length < 2) return;
    const curId = inst.lightboxItemId || state.previewResultId;
    let idx = state.unpackFiles.findIndex(f => f.id === curId);
    if (idx < 0) idx = 0;
    const len = state.unpackFiles.length;
    const nextIdx = (idx + delta + len) % len;
    const item = state.unpackFiles[nextIdx];
    inst.lightboxItemId = item.id;
    state.previewResultId = item.id;
    openLightbox(item.thumb, item.name, !item.thumb);
    syncUnpackContextPreviewUI(doc, state);
    updateLightboxNavButtons();
  }

  function setFormat(format) {
    if (!['gif', 'png', 'custom'].includes(format)) return;
    if (state.format !== 'custom' && format === 'custom') state.lastRandomFormat = state.format;
    state.format = format;
    if (format === 'custom' && !state.recent.some(r => r.id === state.selectedRecentId) && state.recent[0]) {
      state.selectedRecentId = state.recent[0].id;
    }
    syncCover(inst, true);
    if (prod && format !== 'custom') prod.randomCover(format, false);
    if (format === 'custom') maybeConvertCustom(inst);
  }

  function shuffleCover(btn) {
    if (btn) {
      btn.classList.remove('is-spinning');
      void btn.offsetWidth;
      btn.classList.add('is-spinning');
    }
    if (prod && state.format !== 'custom') { prod.randomCover(state.format === 'gif' ? 'gif' : 'png', true); return; }
    if (state.format === 'custom') {
      if (!state.recent.length) { showToast('暂无最近缓存，请先上传一张自定义表图'); return; }
      const idx = state.recent.findIndex(r => r.id === state.selectedRecentId);
      state.selectedRecentId = state.recent[(idx + 1) % state.recent.length].id;
      maybeConvertCustom(inst);
    } else if (state.format === 'gif') {
      state.gifIndex = (state.gifIndex + 1) % COVER_DATA.gifs.length;
    } else {
      const len = COVER_DATA.covers.length;
      state.coverIndex = (state.coverIndex + 1 + Math.floor(Math.random() * (len - 1))) % len;
    }
    syncCover(inst, true);
  }

  function syncPasswordInputFromState() {
    doc.querySelectorAll('.js-input-encrypt-pwd').forEach(i => { i.value = state.password; });
    doc.querySelectorAll('.js-input-watermark').forEach(i => { i.value = state.watermark; });
  }

  function maybeConvertCustom(targetInst) {
    const instRef = targetInst || inst;
    const s = instRef.state;
    if (s.algorithm !== 'stegano' || s.format !== 'custom') return;
    const item = s.recent.find(r => r.id === s.selectedRecentId);
    if (!item || item.isVideo || item.converted || item.converting) return;
    if (!['.jpg', '.jpeg', '.webp'].includes(item.ext)) return;
    item.converting = true;
    const note = doc.querySelector('.js-convert-note');
    if (note) {
      note.hidden = false;
      note.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span><span>表图正在转化…</span>`;
      tween(note, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: TJ_EASE });
    }
    showToast('表图正在转化（演示）');
    later(() => {
      item.converting = false;
      item.converted = true;
      item.rawExt = item.ext;
      item.ext = '.png';
      item.name = item.name.replace(/\.[^.]+$/, '') + '.png';
      const cell = doc.querySelector(`.recent-cell[data-recent-id="${item.id}"]`);
      if (cell) {
        const extEl = cell.querySelector('.recent-ext');
        const pick = cell.querySelector('.recent-pick');
        if (extEl) { extEl.textContent = '.png'; tween(extEl, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 300 }); }
        if (pick) pick.title = item.name;
      }
      syncCover(instRef, false);
      if (note) {
        note.innerHTML = `${icon('check', 14)}<span>转化已完成 · 已按 PNG 缓存到「最近选择」</span>`;
        later(() => { if (note.isConnected) note.hidden = true; }, 2400);
      }
      showToast('转化已完成，已缓存到最近选择');
    }, 950);
  }

  function setDemoFiles() {
    clearSlot('packInterval');
    state.files = demoHiddenFiles();
    state.filesDemo = true;
    reconcileFileList(inst, true);
    showToast('已填入 3 个示例隐藏文件');
  }

  function applyFileRowThumb(item) {
    if (!item.thumb) return;
    doc.querySelectorAll(`.file-row[data-file-id="${item.id}"]`).forEach(row => {
      const current = row.querySelector('.file-row-thumb img');
      if (current) { if (current.getAttribute('src') !== item.thumb) current.src = item.thumb; return; }
      const iconSpan = row.querySelector('.file-row-icon');
      if (!iconSpan) return;
      const tmp = doc.createElement('div');
      tmp.innerHTML = `<span class="file-row-thumb"><img src="${esc(item.thumb)}" alt=""></span>`;
      const el = tmp.firstElementChild;
      iconSpan.replaceWith(el);
      tween(el, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: TJ_SPRING });
    });
  }

  function captureVideoThumb(item, objectUrl) {
    const v = doc.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.style.display = 'none';
    doc.body.appendChild(v);
    let done = false;
    const finish = (thumbUrl) => {
      if (done) return;
      done = true;
      try { v.pause(); } catch (e) {}
      v.removeAttribute('src');
      try { v.load(); } catch (e) {}
      v.remove();
      if (thumbUrl) { item.thumb = thumbUrl; applyFileRowThumb(item); }
    };
    const timer = win.setTimeout(() => finish(null), 3500);
    inst.timers.add(timer);
    v.addEventListener('loadeddata', () => {
      try { v.currentTime = Math.min(0.15, (v.duration || 1) * 0.1); } catch (e) {}
    }, { once: true });
    v.addEventListener('seeked', () => {
      try {
        const w = v.videoWidth || 160, h = v.videoHeight || 120;
        const scale = Math.min(1, 120 / Math.max(w, h));
        const cv = doc.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * scale));
        cv.height = Math.max(1, Math.round(h * scale));
        cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
        finish(cv.toDataURL('image/jpeg', 0.82));
      } catch (e) { finish(null); }
    }, { once: true });
    v.addEventListener('error', () => finish(null), { once: true });
    v.src = objectUrl;
  }

  function addHiddenFiles(fileList) {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    if (state.filesDemo) state.files = [];
    state.filesDemo = false;
    if (!inst.objectUrls) inst.objectUrls = [];
    const videoTasks = [];
    arr.forEach((file, idx) => {
      const kind = fileKind(file);
      let thumb = null, objectUrl = null;
      if (kind === 'image' || kind === 'video') {
        try {
          objectUrl = win.URL.createObjectURL(file);
          inst.objectUrls.push(objectUrl);
        } catch (e) {}
      }
      if (kind === 'image') thumb = objectUrl || null;
      const item = {
        id: 'uf-' + Date.now() + '-' + idx + '-' + Math.floor(Math.random() * 999),
        name: file.name || ('文件 ' + (idx + 1)),
        bytes: file.size || 0,
        size: fmtBytes(file.size || 0),
        kind,
        thumb,
        file
      };
      state.files.push(item);
      if (kind === 'video' && objectUrl) videoTasks.push(() => captureVideoThumb(item, objectUrl));
    });
    reconcileFileList(inst, true);
    videoTasks.forEach(fn => fn());
    showToast(`已添加 ${arr.length} 个文件到列表，未自动打包`);
  }

  function handleCoverFile(file) {
    if (!file) return;
    const kind = fileKind(file);
    if (kind !== 'image' && kind !== 'video') { showToast('请选择图片或视频作为表图'); return; }
    const applyUrl = (url) => {
      const ext = extFromName(file.name, '.png');
      const item = {
        id: 'rc-' + Date.now(), name: file.name || ('自定义表图' + ext), ext, rawExt: ext,
        url, size: file.size || 0, isVideo: kind === 'video'
      };
      state.recent = state.recent.filter(r => !(r.name === item.name && r.size === item.size));
      state.recent.unshift(item);
      state.recent = state.recent.slice(0, 5);
      state.selectedRecentId = item.id;
      if (state.format !== 'custom') state.lastRandomFormat = state.format;
      state.format = 'custom';
      reconcileRecentList(inst);
      syncCover(inst, true);
      if (state.algorithm === 'stegano') maybeConvertCustom(inst);
      else showToast('已应用自定义表图（仅本地预览）');
    };
    if (kind === 'image') {
      const reader = new win.FileReader();
      reader.onload = () => applyUrl(String(reader.result));
      reader.onerror = () => showToast('读取本地图片失败，请重试');
      reader.readAsDataURL(file);
    } else {
      applyUrl(COVER_DATA.covers[0].png);
      showToast('视频表图已记录文件名（预览壳子以静态封面示意）');
    }
  }

  function syncPackResultClean() {
    setRegionOpen(doc.querySelector('.js-pack-progress-region'), false);
    doc.querySelectorAll('.js-pack-submit').forEach(btn => { btn.disabled = false; btn.innerHTML = `${icon('sparkles', 18)}<span>制作图夹</span>`; });
  }

  async function completePack(instant, runId) {
    clearSlot('packInterval');
    const myRun = runId == null ? (inst.packRunId = (inst.packRunId || 0) + 1) : runId;
    const info = currentCoverInfo(state);
    const wmText = state.watermark;
    const outExt = outputExtensionForState(state);
    const key = [info.url, wmText, outExt === '.gif'].join('|');
    let composed;
    if (inst.outputPreviewKey === key && inst.outputPreviewUrl) {
      composed = { url: inst.outputPreviewUrl, meta: inst.outputPreviewMeta };
    } else {
      try {
        composed = await composeWatermarkedImage(win, info.url, wmText, outExt === '.gif');
      } catch (e) {
        composed = { url: info.url, meta: { mode: 'none', label: '预览渲染回退' } };
      }
      inst.outputPreviewKey = key;
      inst.outputPreviewUrl = composed.url;
      inst.outputPreviewMeta = composed.meta;
    }
    if (myRun !== inst.packRunId) return;
    const bytes = state.files.reduce((s, f) => s + (f.bytes || 0), 0) + (info.sizeText.length * 900) + 62400;
    const r = {
      name: uniqueOutputName(inst),
      coverSrc: composed.url,
      outputExt: outExt,
      watermarkLabel: composed.meta.label,
      bytes: bytes + 180000,
      count: state.files.length,
      algo: state.algorithm,
      hasPassword: state.algorithm === 'stegano' && !!state.password.trim(),
      timeLabel: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
    };
    state.packResult = r;
    state.packProgress = null;
    syncPackResultClean();
    syncPackResult(inst);
    later(() => {
      const card = doc.querySelector('.js-pack-result-region');
      if (card && card.getBoundingClientRect().top > win.innerHeight - 120) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 160);
  }

  function startPack(instant) {
    if (!state.files.length) {
      showToast('请先添加要隐藏的里图或文件');
      const drop = doc.querySelector('.js-hidden-drop');
      if (drop) {
        tween(drop, [{ transform: 'scale(1)' }, { transform: 'scale(1.02)' }, { transform: 'scale(1)' }], { duration: 420, easing: TJ_EASE });
        drop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    if (IS_PROD && prod) { prod.startPack(); return; }
    clearSlot('packInterval');
    const packRunId = (inst.packRunId = (inst.packRunId || 0) + 1);
    if (instant) { completePack(true, packRunId); return; }
    const totalBytes = state.files.reduce((s, f) => s + (f.bytes || 0), 0);
    let pct = 4;
    setRegionOpen(doc.querySelector('.js-pack-progress-region'), true);
    doc.querySelectorAll('.js-pack-submit').forEach(btn => { btn.disabled = true; btn.innerHTML = `${icon('lock', 16)}<span>正在制作…</span>`; });
    paintProgressBar(doc,'pack', pct, '正在准备表图…', `0.00M / ${formatBytesPrecise(totalBytes)}`);
    const stages = [[22, '正在读取表图…'], [42, '正在整理隐藏文件…'], [72, state.algorithm === 'stegano' ? '正在执行图夹PRO算法…' : '正在执行动态混淆…'], [92, '正在写入图夹数据…'], [100, '即将完成…']];
    inst.packInterval = every(() => {
      pct = Math.min(100, pct + 5 + Math.random() * 8);
      let label = stages[0][1];
      for (const s of stages) if (pct >= s[0] - 14) label = s[1];
      paintProgressBar(doc,'pack', pct, label, `${formatBytesPrecise(totalBytes * pct / 100)} / ${formatBytesPrecise(totalBytes)}`);
      if (pct >= 100) {
        clearSlot('packInterval');
        later(() => { if (inst.packRunId === packRunId) completePack(false, packRunId); }, 240);
      }
    }, 165);
  }

  function syncUnpackSource() {
    doc.querySelectorAll('.js-unpack-source-row').forEach(row => {
      row.hidden = !state.unpackSource;
      if (state.unpackSource) {
        row.querySelectorAll('.js-unpack-source-name').forEach(el => { el.textContent = state.unpackSource.name; });
        row.querySelectorAll('.js-unpack-source-size').forEach(el => { el.textContent = state.unpackSource.size + ' · 已读取到本地（仅本地预览）'; });
        tween(row, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: TJ_EASE });
      }
    });
  }

  function updateStickyPreviewTop() {
    if (style !== 'split') return;
    const narrow = win.innerWidth < 960 || doc.body.classList.contains('is-mobile-sim');
    doc.querySelectorAll('.right-rail').forEach(rail => {
      if (!narrow && rail.offsetParent === null) return;
      if (narrow) { rail.style.top = ''; return; }
      const h = rail.offsetHeight || 460;
      const top = Math.max(76, Math.round((win.innerHeight - h) / 2));
      rail.style.top = top + 'px';
    });
  }

  function scheduleStickyUpdate() {
    win.requestAnimationFrame(updateStickyPreviewTop);
  }
  inst.updateSticky = scheduleStickyUpdate;

  let prod = null;
  if (IS_PROD) {
    prod = createProdActions({
      inst, win, doc, state, later, clearSlot, showToast, openModal, closeModal,
      switchPage, openLightbox, syncCover, syncPackResultClean, scheduleStickyUpdate, syncUnpackSource
    });
    inst.prod = prod;
  }

  function finishUnpack(preselect, message) {
    clearSlot('unpackInterval');
    state.unpackProgress = null;
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
    state.unpackDone = true;
    state.unpackFiles = demoUnpackFiles();
    if (preselect) state.unpackFiles[0].selected = true;
    state.previewResultId = state.unpackFiles[0].id;
    if (!state.unpackPreviewUrl) state.unpackPreviewUrl = COVER_DATA.covers[0].png;
    reconcileUnpackList(inst, true);
    syncUnpackContextPreviewUI(doc, state);
    scheduleStickyUpdate();
    showToast(message || '解包完成，已还原 3 个文件（演示数据）');
  }

  function cancelUnpackAtPassword() {
    if (prod) prod.cancelPassword();
    clearSlot('unpackInterval');
    state.unpackProgress = null;
    inst.waitingPassword = false;
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
    syncUnpackContextPreviewUI(doc, state);
    showToast('已取消密码解包');
  }

  function resumePasswordUnpack() {
    if (prod) { prod.submitPassword(state.modalPassword); return; }
    inst.waitingPassword = false;
    inst.passwordConfirmed = true;
    closeModal();
    let pct = 66;
    const resumeRunId = inst.unpackRunId;
    paintProgressBar(doc, 'unpack', pct, '正在继续提取隐藏文件…', '');
    inst.unpackInterval = every(() => {
      pct = Math.min(100, pct + 9);
      paintProgressBar(doc, 'unpack', pct, pct >= 95 ? '即将完成…' : '正在解密数据块…', '');
      if (pct >= 100) {
        clearSlot('unpackInterval');
        later(() => { if (inst.unpackRunId === resumeRunId) finishUnpack(false, '密码正确，解包完成（演示）'); }, 200);
      }
    }, 130);
  }

  function beginUnpack(opts) {
    clearSlot('unpackInterval');
    const unpackRunId = (inst.unpackRunId = (inst.unpackRunId || 0) + 1);
    inst.waitingPassword = false;
    inst.passwordConfirmed = false;
    state.unpackSource = { name: opts.name, size: opts.size || '2.18 MB' };
    state.unpackPreviewUrl = opts.previewUrl || COVER_DATA.covers[0].png;
    state.previewResultId = null;
    state.unpackProgress = { pct: 0 };
    state.unpackDone = false;
    state.unpackFiles = [];
    syncUnpackSource();
    reconcileUnpackList(inst, false);
    syncUnpackContextPreviewUI(doc, state);
    const emptyTitle = doc.querySelector('.js-unpack-empty-region h4');
    if (emptyTitle) emptyTitle.textContent = '正在本地解析图夹…';
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), true);
    scheduleStickyUpdate();
    let pct = 4;
    paintProgressBar(doc, 'unpack', pct, '正在读取本地文件…', '');
    inst.unpackInterval = every(() => {
      pct = Math.min(opts.encrypted ? 66 : 100, pct + 5 + Math.random() * 7);
      const label = pct < 25 ? '正在读取本地文件…' : pct < 48 ? '正在分析图夹结构…' : pct < 72 ? '正在识别算法与校验…' : pct < 92 ? '正在提取隐藏文件…' : '即将完成…';
      paintProgressBar(doc, 'unpack', pct, label, '');
      if (opts.encrypted && pct >= 62) {
        clearSlot('unpackInterval');
        inst.waitingPassword = true;
        paintProgressBar(doc, 'unpack', pct, '识别到图夹PRO密码保护，等待输入密码', '');
        syncUnpackContextPreviewUI(doc, state);
        openModal('password');
      } else if (pct >= 100) {
        clearSlot('unpackInterval');
        later(() => { if (inst.unpackRunId === unpackRunId) finishUnpack(false); }, 200);
      }
    }, 185);
  }

  function handleUnpackFile(file) {
    if (!file) return;
    if (IS_PROD && prod) { prod.unpackFile(file); return; }
    if (state.page !== 'unpack') switchPage('unpack');
    const encrypted = /pro|密码|pass|encrypt/i.test(file.name || '');
    const fallbackUrl = COVER_DATA.covers[0].png;
    beginUnpack({ name: file.name || '本地图夹图片.png', size: fmtBytes(file.size || 0), encrypted, previewUrl: fallbackUrl });
    if (file.type && file.type.indexOf('image/') === 0) {
      const reader = new win.FileReader();
      reader.onload = () => {
        state.unpackPreviewUrl = String(reader.result);
        syncUnpackContextPreviewUI(doc, state);
        scheduleStickyUpdate();
      };
      reader.readAsDataURL(file);
    }
    showToast('已读取本地图片并在右侧实时预览（不上传）');
  }

  function resetToEmpty() {
    inst.packRunId = (inst.packRunId || 0) + 1;
    inst.unpackRunId = (inst.unpackRunId || 0) + 1;
    ['packInterval', 'unpackInterval'].forEach(clearSlot);
    inst.waitingPassword = false;
    state.files = [];
    state.filesDemo = false;
    state.packResult = null;
    state.unpackSource = null;
    state.unpackDone = false;
    state.unpackFiles = [];
    state.packProgress = null;
    state.unpackProgress = null;
    state.previewResultId = null;
    state.unpackPreviewUrl = '';
    state.watermark = '图夹';
    state.password = '';
    syncPackResultClean();
    state.packResult = null;
    syncPackResult(inst);
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
    syncPasswordInputFromState();
    syncUnpackSource();
    reconcileFileList(inst, true);
    reconcileUnpackList(inst, false);
    syncAlgorithm(inst);
    syncCover(inst, false);
    syncUnpackContextPreviewUI(doc, state);
    scheduleStickyUpdate();
    showToast('已重置为空状态');
  }

  function runPreset(key) {
    setAidOpen(false);
    switch (key) {
      case 'demo':
        state.files = demoHiddenFiles();
        state.filesDemo = true;
        reconcileFileList(inst, true);
        switchPage('pack');
        scheduleStickyUpdate();
        showToast('已填入打包演示数据');
        break;
      case 'pack-progress':
        if (!state.files.length) {
          state.files = demoHiddenFiles();
          state.filesDemo = true;
          reconcileFileList(inst, true);
        }
        switchPage('pack');
        later(() => startPack(false), 120);
        break;
      case 'pack-done':
        if (!state.files.length) {
          state.files = demoHiddenFiles();
          state.filesDemo = true;
          reconcileFileList(inst, true);
        }
        switchPage('pack');
        later(() => startPack(true), 120);
        break;
      case 'unpack-progress':
        switchPage('unpack');
        later(() => beginUnpack({ name: '夏日旅行图夹_示例.gif', size: '3.46 MB', encrypted: false }), 120);
        break;
      case 'unpack-done':
        state.unpackSource = { name: '夏日旅行图夹_示例.gif', size: '3.46 MB' };
        state.unpackPreviewUrl = COVER_DATA.covers[0].png;
        state.unpackProgress = null;
        setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
        syncUnpackSource();
        switchPage('unpack');
        later(() => finishUnpack(true, '已载入解包完成示例，并预选第 1 项'), 120);
        break;
      case 'password':
        inst.waitingPassword = false;
        inst.pendingPasswordAction = 'standalone';
        inst.passwordConfirmed = false;
        state.modalPassword = '';
        doc.querySelectorAll('.js-modal-pwd-input').forEach(i => { i.value = ''; i.type = 'password'; });
        doc.querySelectorAll('.js-pwd-error').forEach(el => el.classList.remove('is-visible'));
        openModal('password');
        break;
      case 'announcement':
        openModal('announcement');
        break;
      case 'ios':
        openModal('ios');
        break;
      case 'reset':
      case 'empty':
        resetToEmpty();
        break;
      default:
        break;
    }
  }

  function handleAction(act, el, event) {
    switch (act) {
      case 'nav': switchPage(el.dataset.page); break;
      case 'toggle-nav-drawer': toggleNavDrawer(); break;
      case 'open-modal': openModal(el.dataset.modal); break;
      case 'close-modal': closeModal(); break;
      case 'toggle-aid': {
        const pop = doc.querySelector('.js-aid-popover');
        setAidOpen(pop && !pop.classList.contains('is-open'));
        break;
      }
      case 'toggle-block': {
        const key = el.dataset.block;
        const open = !state.openBlocks[key];
        state.openBlocks[key] = open;
        const section = doc.querySelector(`[data-block-key="${key}"]`);
        if (section) {
          section.classList.toggle('is-collapsed', !open);
          setRegionOpen(directRegion(section), open);
        }
        el.setAttribute('aria-expanded', String(open));
        break;
      }
      case 'format': setFormat(el.dataset.value); break;
      case 'shuffle-cover': shuffleCover(el); break;
      case 'back-random': setFormat(state.lastRandomFormat || 'png'); break;
      case 'pick-cover': doc.querySelector('.js-file-cover').click(); break;
      case 'pick-files': doc.querySelector('.js-file-hidden').click(); break;
      case 'demo-files': setDemoFiles(); break;
      case 'remove-file': {
        state.files = state.files.filter(f => f.id !== el.dataset.id);
        reconcileFileList(inst, true);
        break;
      }
      case 'algo':
        state.algorithm = el.dataset.value === 'dynamic' ? 'dynamic' : 'stegano';
        syncAlgorithm(inst);
        maybeConvertCustom(inst);
        break;
      case 'list-scroll-step': scrollOneListByPage(inst, el.dataset.key || 'hidden', Number(el.dataset.dir || 1)); break;
      case 'files-scroll-up': scrollOneListByPage(inst, 'hidden', -1); break;
      case 'files-scroll-down': scrollOneListByPage(inst, 'hidden', 1); break;
      case 'lightbox-prev': stepLightboxItem(-1); break;
      case 'lightbox-next': stepLightboxItem(1); break;
      case 'pick-recent':
        state.selectedRecentId = el.dataset.id;
        syncCover(inst, true);
        maybeConvertCustom(inst);
        break;
      case 'remove-recent': {
        event.stopPropagation();
        const id = el.dataset.id;
        const cell = doc.querySelector(`.recent-cell[data-recent-id="${id}"]`);
        state.recent = state.recent.filter(r => r.id !== id);
        if (state.selectedRecentId === id) state.selectedRecentId = state.recent[0] ? state.recent[0].id : '';
        if (cell) {
          tween(cell, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.86)' }], { duration: 240, easing: TJ_EASE });
          later(() => reconcileRecentList(inst), 180);
        } else reconcileRecentList(inst);
        syncCover(inst, true);
        showToast('已移除该条最近缓存（仅当前预览会话）');
        break;
      }
      case 'pack': startPack(false); break;
      case 'reset-pack': resetToEmpty(); break;
      case 'clear-pack-result': state.packResult = null; syncPackResult(inst); break;
      case 'copy-result-name':
        if (state.packResult) copyTextInDoc(doc, state.packResult.name).then(() => showToast('已复制文件名'));
        break;
      case 'mock-download-pack':
        if (prod) { prod.downloadPack(); break; }
        if (state.packResult) showToast(`演示模式：正式版此处下载「${state.packResult.name}」`);
        break;
      case 'preview-pack':
        inst.lightboxSource = 'pack'; inst.lightboxItemId = null;
        if (state.packResult) openLightbox(state.packResult.coverSrc, state.packResult.name, false);
        break;
      case 'pick-unpack': doc.querySelector('.js-file-unpack').click(); break;
      case 'demo-unpack': beginUnpack({ name: '夏日旅行图夹_示例.gif', size: '3.46 MB', encrypted: false }); break;
      case 'demo-unpack-pro': beginUnpack({ name: '【图夹PRO】_加密图夹.gif', size: '3.92 MB', encrypted: true }); break;
      case 'select-all':
        state.unpackFiles.forEach(f => { f.selected = true; });
        syncSelectionDOM(inst, true);
        break;
      case 'invert-selection':
        state.unpackFiles.forEach(f => { f.selected = !f.selected; });
        syncSelectionDOM(inst, true);
        break;
      case 'batch-download': {
        if (prod) { prod.downloadBatch(); break; }
        const count = state.unpackFiles.filter(f => f.selected).length || state.unpackFiles.length;
        if (count) showToast(`演示模式：将批量保存 ${count} 个文件（正式版逐个触发下载）`);
        break;
      }
      case 'clear-unpack': {
        state.unpackSource = null;
        state.unpackDone = false;
        state.unpackFiles = [];
        state.previewResultId = null;
        clearSlot('unpackInterval');
        setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
        const eh = doc.querySelector('.js-unpack-empty-region h4');
        if (eh) eh.textContent = '解包结果将显示在这里';
        syncUnpackSource();
        reconcileUnpackList(inst, false);
        syncUnpackContextPreviewUI(doc, state);
        scheduleStickyUpdate();
        break;
      }
      case 'result-select': {
        const item = state.unpackFiles.find(f => f.id === el.dataset.id);
        if (item) {
          item.selected = !item.selected;
          syncSelectionDOM(inst, true);
        }
        break;
      }
      case 'result-download': {
        const item = state.unpackFiles.find(f => f.id === el.dataset.id);
        if (prod) { prod.downloadItem(el.dataset.id); break; }
        if (item) showToast(`演示模式：正式版此处保存「${item.name}」`);
        break;
      }
      case 'result-preview': {
        const item = state.unpackFiles.find(f => f.id === el.dataset.id);
        if (item) {
          inst.lightboxSource = 'unpack'; inst.lightboxItemId = item.id; state.previewResultId = item.id;
          openLightbox(item.thumb, item.name, !item.thumb);
          syncUnpackContextPreviewUI(doc, state);
        }
        break;
      }
      case 'copy-domain':
        copyTextInDoc(doc, 'tj.qdqqd.com').then(() => showToast('已复制永久域名：tj.qdqqd.com'));
        break;
      case 'dismiss-announcement':
        closeModal();
        showToast('已记录“不再提醒”（预览会话内模拟）');
        break;
      case 'confirm-password': {
        const input = doc.querySelector('.js-modal-pwd-input');
        const val = input ? input.value.trim() : '';
        const err = doc.querySelector('.js-pwd-error');
        if (!val) {
          if (err) err.classList.add('is-visible');
          if (input) {
            input.focus();
            tween(input, [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 300, easing: TJ_EASE });
          }
          return;
        }
        state.modalPassword = val;
        if (inst.waitingPassword) {
          resumePasswordUnpack();
        } else if (inst.pendingPasswordAction === 'standalone') {
          inst.passwordConfirmed = true;
          inst.pendingPasswordAction = null;
          closeModal();
          switchPage('unpack');
          later(() => finishUnpack(true, '演示密码验证通过，已解出 3 个文件'), 200);
        } else {
          closeModal();
          showToast('密码已确认（模拟）');
        }
        break;
      }
      case 'fill-demo-pwd': {
        const input = doc.querySelector('.js-modal-pwd-input');
        state.modalPassword = 'tujia';
        if (input) {
          input.value = 'tujia';
          input.type = 'text';
          input.focus();
        }
        doc.querySelectorAll('.js-pwd-error').forEach(el => el.classList.remove('is-visible'));
        break;
      }

      case 'zoom-in': setZoom(state.zoom + 0.25); break;
      case 'zoom-out': setZoom(state.zoom - 0.25); break;
      case 'zoom-reset': setZoom(1); break;
      case 'toggle-acc': {
        const item = el.closest('.acc-item');
        if (!item) break;
        const region = item.querySelector('.collapse-region');
        const open = !(region && region.classList.contains('is-open'));
        item.classList.toggle('is-open', open);
        setRegionOpen(region, open);
        el.setAttribute('aria-expanded', String(open));
        break;
      }
      default:
        break;
    }
  }


  listen(doc, 'click', (e) => {
    const aidBtn = e.target.closest('[data-aid]');
    if (aidBtn) { runPreset(aidBtn.dataset.aid); return; }
    const actionEl = e.target.closest('[data-act]');
    if (!actionEl) {
      const itemCard = e.target.closest('.result-item[data-result-id]');
      if (itemCard) {
        const it = (state.unpackFiles || []).find(f => f.id === itemCard.dataset.resultId);
        if (it) {
          it.selected = !it.selected;
          state.previewResultId = it.id;
          syncSelectionDOM(inst, true);
          syncUnpackContextPreviewUI(doc, state);
        }
      }
      if (!e.target.closest('.preview-aid')) setAidOpen(false);
      if (!e.target.closest('.top-nav')) closeNavDrawer();
      return;
    }
    if (actionEl.tagName !== 'A') e.preventDefault();
    handleAction(actionEl.dataset.act, actionEl, e);
  });

  listen(doc, 'input', (e) => {
    const t = e.target;
    if (t.matches('[data-modal-input="password"]')) {
      state.modalPassword = t.value;
      if (t.value) doc.querySelectorAll('.js-pwd-error').forEach(el => el.classList.remove('is-visible'));
      return;
    }
    const key = t.dataset && t.dataset.input;
    if (key === 'password') {
      state.password = t.value;
      doc.querySelectorAll('.js-pwd-state-label').forEach(el => { el.textContent = state.password ? '已设置' : '可选'; });
      doc.querySelectorAll('.js-spec-name').forEach(el => { el.textContent = previewOutputName(state); });
    } else if (key === 'watermark') {
      state.watermark = t.value;
      requestOutputPreview(inst, false);
    }
  });

  listen(doc, 'change', (e) => {
    const t = e.target, files = t.files;
    if (!files || !files.length) return;
    if (t.classList.contains('js-file-cover')) handleCoverFile(files[0]);
    else if (t.classList.contains('js-file-hidden')) addHiddenFiles(files);
    else if (t.classList.contains('js-file-unpack')) handleUnpackFile(files[0]);
    t.value = '';
  });

  listen(doc, 'dragstart', (e) => {
    const card = e.target.closest('.result-item[data-result-id]');
    if (card && e.dataTransfer) {
      e.dataTransfer.setData('text/tj-result', card.dataset.resultId);
      e.dataTransfer.effectAllowed = 'copy';
    }
  });
  listen(doc, 'dragover', (e) => {
    e.preventDefault();
    const zone = e.target.closest('[data-drop]');
    if (e.dataTransfer) e.dataTransfer.dropEffect = zone ? 'copy' : 'none';
    if (zone && !doc.body.classList.contains('is-mobile-sim')) zone.classList.add('is-dragover');
  });
  listen(doc, 'dragleave', (e) => {
    const zone = e.target.closest('[data-drop]');
    if (zone && (!e.relatedTarget || !zone.contains(e.relatedTarget))) zone.classList.remove('is-dragover');
  });
  listen(doc, 'drop', (e) => {
    e.preventDefault();
    doc.querySelectorAll('.is-dragover').forEach(z => z.classList.remove('is-dragover'));
    const zone = e.target.closest('[data-drop]');
    if (!zone) {
      const now = Date.now();
      if (now - inst.lastDropToast > 1800) { inst.lastDropToast = now; showToast('仅指定选择框支持拖放，其他区域不会触发操作'); }
      return;
    }
    if (doc.body.classList.contains('is-mobile-sim')) return;
    const kind = zone.dataset.drop;
    const tjResultId = e.dataTransfer ? e.dataTransfer.getData('text/tj-result') : '';
    if (tjResultId && kind === 'unpack') {
      beginUnpack({ name: '解包结果图_再次解析.gif', size: '2.76 MB', encrypted: false });
      showToast('已接收解包结果图片，开始重新解析（演示）');
      return;
    }
    const files = e.dataTransfer ? e.dataTransfer.files : null;
    if (kind === 'hidden' && files) addHiddenFiles(files);
    else if (kind === 'unpack' && files && files.length) handleUnpackFile(files[0]);
  });

  listen(doc, 'keydown', (e) => {
    if (e.key === 'Escape') {
      if (inst.activeModal) { e.preventDefault(); closeModal(); return; }
      const pop = doc.querySelector('.aid-popover');
      if (pop && pop.classList.contains('is-open')) { setAidOpen(false); e.preventDefault(); return; }
      const drawer = doc.querySelector('.js-nav-drawer');
      if (drawer && drawer.classList.contains('is-open')) { closeNavDrawer(); e.preventDefault(); return; }
      if (hooks.onCloseChrome) hooks.onCloseChrome();
      return;
    }
    if (inst.activeModal === 'lightbox' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      if (inst.lightboxSource === 'unpack' && state.unpackFiles.length > 1) { e.preventDefault(); stepLightboxItem(e.key === 'ArrowLeft' ? -1 : 1); }
      return;
    }
    if (e.key === 'Enter' && inst.activeModal === 'password' && e.target.matches('.js-modal-pwd-input')) {
      e.preventDefault();
      handleAction('confirm-password', e.target, e);
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-drop]')) {
      e.preventDefault();
      const kind = e.target.dataset.drop;
      if (kind === 'hidden') doc.querySelector('.js-file-hidden').click();
      else if (kind === 'unpack') doc.querySelector('.js-file-unpack').click();
      return;
    }
    if (e.key === 'Tab' && inst.activeModal) {
      const layer = doc.querySelector(`.modal-layer[data-modal-layer="${inst.activeModal}"]`);
      if (!layer) return;
      const list = Array.from(layer.querySelectorAll('button:not([disabled]), input, a[href]')).filter(el => !el.hidden && el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  listen(doc.querySelector('.js-lightbox-stage'), 'wheel', (e) => { e.preventDefault(); setZoom(state.zoom + (e.deltaY < 0 ? 0.15 : -0.15)); }, { passive: false });
  listen(doc.querySelector('.js-lightbox-stage'), 'dblclick', () => setZoom(state.zoom > 1.01 ? 1 : 1.5));
  listen(doc.querySelector('.js-lightbox-img'), 'load', () => { updateLightboxNavButtons(); });
  listen(doc, 'pointermove', (e) => {
    inst._pointer = { x: e.clientX, y: e.clientY };
    if (inst.activeModal === 'lightbox') updateLightboxNavButtons();
  }, { passive: true });
  listen(doc.querySelector('.js-lightbox-stage'), 'pointerleave', () => {
    if (inst.activeModal === 'lightbox') updateLightboxNavButtons(true);
  }, { passive: true });

  function syncAll(animate) {
    syncNavState(inst);
    syncCover(inst, animate);
    syncAlgorithm(inst);
    reconcileFileList(inst, false);
    syncPackResult(inst);
    syncUnpackSource();
    reconcileUnpackList(inst, false);
    syncUnpackContextPreviewUI(doc, state);
    setRegionOpen(doc.querySelector('.js-pack-progress-region'), false);
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
    scheduleStickyUpdate();
  }

  listen(win, 'resize', () => { scheduleStickyUpdate(); syncFileScrollState(inst); });
  bindFileScrollEvents(inst, listen);
  if ('ResizeObserver' in win) {
    const ro = new win.ResizeObserver(scheduleStickyUpdate);
    doc.querySelectorAll('.right-rail').forEach(el => ro.observe(el));
    ac.signal.addEventListener('abort', () => ro.disconnect(), { once: true });
  }

  syncAll(false);
  if (prod) prod.randomCover('png', false);
  requestOutputPreview(inst, true);
  later(updateStickyPreviewTop, 120);
  later(updateStickyPreviewTop, 600);
  doc.querySelectorAll('.modal-layer').forEach(layer => { try { layer.inert = true; } catch (e) {} });
  win.requestAnimationFrame(() => win.requestAnimationFrame(() => { doc.body.classList.remove('is-booting'); doc.body.classList.add('is-ready'); }));

  return {
    style, state, prod,
    setPage: (page) => switchPage(page, true),
    getPage: () => state.page,
    runPreset,
    setMobileSimulation: (flag) => { doc.body.classList.toggle('is-mobile-sim', !!flag); scheduleStickyUpdate(); syncFileScrollState(inst); },
    openModal: (name) => openModal(name),
    showToast,
    destroy: () => {
      INSTANCE_REGISTRY.delete(inst);
      ac.abort();
      clearSlot('packInterval');
      clearSlot('unpackInterval');
      inst.timers.forEach(id => win.clearTimeout(id));
      inst.intervals.forEach(id => win.clearInterval(id));
      inst.timers.clear();
      inst.intervals.clear();
      if (inst.objectUrls && inst.win.URL && inst.win.URL.revokeObjectURL) inst.objectUrls.forEach(u => { try { inst.win.URL.revokeObjectURL(u); } catch (e) {} });
      cancelFileScrollRaf(inst, 'wheelRaf');
      cancelFileScrollRaf(inst, 'fileGlideRaf');
    }
  };
}
