function isApkScrollThresholdEnv(doc, win) {
  if (win.TJ_APK_MODE || doc.body.classList.contains('is-apk')) return true;
  if (doc.body.classList.contains('is-mobile-sim')) return true;
  if (win.innerWidth < 768) return true;
  try { if (/Android/i.test(win.navigator.userAgent || '') && win.innerWidth < 960) return true; } catch (e) {}
  return false;
}

function fileScrollThreshold(doc, win) {
  return isApkScrollThresholdEnv(doc, win) ? 7 : 10;
}

function updateFileScrollThumb(inst) {
  const { doc } = inst;
  const host = doc.querySelector('.js-file-list');
  const rail = doc.querySelector('.js-file-scroll-rail');
  const thumb = doc.querySelector('.js-file-scroll-thumb');
  if (!host || !rail || !thumb || rail.hidden) return;
  const track = rail.querySelector('.js-file-scroll-track');
  const trackH = track.clientHeight;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  if (trackH <= 0 || maxScroll <= 0) { thumb.style.height = trackH + 'px'; thumb.style.transform = 'translateY(0px)'; return; }
  const thumbH = Math.max(32, Math.min(trackH, Math.round(trackH * host.clientHeight / host.scrollHeight)));
  const top = (trackH - thumbH) * Math.min(1, Math.max(0, host.scrollTop / maxScroll));
  thumb.style.height = thumb.style.height && Math.abs(parseFloat(thumb.style.height) - thumbH) < 1 ? thumb.style.height : thumbH + 'px';
  thumb.style.transform = 'translate3d(0,' + top.toFixed(2) + 'px,0)';
  const up = rail.querySelector('.js-file-scroll-up');
  const down = rail.querySelector('.js-file-scroll-down');
  if (up) up.disabled = host.scrollTop <= 1;
  if (down) down.disabled = host.scrollTop >= maxScroll - 1;
}

function syncFileScrollState(inst) {
  const { doc, win, state } = inst;
  const host = doc.querySelector('.js-file-list');
  const shell = doc.querySelector('.js-file-list-shell');
  const rail = doc.querySelector('.js-file-scroll-rail');
  if (!host || !shell || !rail) return;
  const limit = fileScrollThreshold(doc, win);
  const needs = state.files.length > limit;
  shell.classList.toggle('is-scroll-mode', needs);
  rail.hidden = !needs;
  rail.setAttribute('aria-hidden', String(!needs));

  if (needs) {
    const rows = host.querySelectorAll('.file-row');
    let h = isApkScrollThresholdEnv(doc, win) ? 360 : 470;
    if (rows.length) {
      const firstTop = rows[0].getBoundingClientRect().top;
      const lastIdx = Math.min(rows.length, limit) - 1;
      const measured = rows[lastIdx].getBoundingClientRect().bottom - firstTop + 2;
      const cap = isApkScrollThresholdEnv(doc, win) ? 380 : 500;
      if (measured > 40) h = Math.min(cap, measured);
    }
    host.style.maxHeight = Math.round(h) + 'px';
  } else {
    host.style.maxHeight = '';
    if (host.scrollTop) host.scrollTop = 0;
    inst.wheelTarget = 0;
  }

  const bytes = state.files.reduce((sum, f) => sum + (f.bytes || 0), 0);
  doc.querySelectorAll('.js-files-summary').forEach(el => {
    el.textContent = state.files.length
      ? `${state.files.length} 个文件 · 共 ${fmtBytes(bytes)}${state.filesDemo ? '（示例）' : ''}${needs ? (isApkScrollThresholdEnv(doc, win) ? ' · 超7项右侧滑动' : ' · 超10项右侧滑动') : ''}`
      : '尚未添加文件';
  });

  if (needs) {
    updateFileScrollThumb(inst);
    win.requestAnimationFrame(() => { if (rail.isConnected && !rail.hidden) updateFileScrollThumb(inst); });
  }
}

function cancelFileScrollRaf(inst, key) {
  if (inst[key]) {
    inst.win.cancelAnimationFrame(inst[key]);
    inst[key] = null;
  }
}

function animateFileScrollTo(inst, targetTop, duration) {
  const { win, doc } = inst;
  const host = doc.querySelector('.js-file-list');
  if (!host || !host.closest('.is-scroll-mode')) return;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  const from = host.scrollTop;
  const to = Math.max(0, Math.min(maxScroll, targetTop));
  cancelFileScrollRaf(inst, 'wheelRaf');
  cancelFileScrollRaf(inst, 'fileGlideRaf');
  inst.wheelTarget = to;
  const start = win.performance.now();
  const dur = duration || 420;
  const ease = t => 1 - Math.pow(1 - t, 4);
  const step = now => {
    const t = Math.min(1, (now - start) / dur);
    host.scrollTop = from + (to - from) * ease(t);
    updateFileScrollThumb(inst);
    if (t < 1) inst.fileGlideRaf = win.requestAnimationFrame(step);
    else { inst.fileGlideRaf = null; inst.wheelTarget = host.scrollTop; updateFileScrollThumb(inst); }
  };
  inst.fileGlideRaf = win.requestAnimationFrame(step);
}

function scrollFilesByPage(inst, dir) {
  const host = inst.doc.querySelector('.js-file-list');
  if (!host) return;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  const base = inst.wheelRaf || inst.fileGlideRaf ? (inst.wheelTarget != null ? inst.wheelTarget : host.scrollTop) : host.scrollTop;
  const target = Math.max(0, Math.min(maxScroll, base + dir * host.clientHeight * 0.75));
  animateFileScrollTo(inst, target, 440);
}

function bindFileScrollEvents(inst, listen) {
  const { win, doc } = inst;
  const host = doc.querySelector('.js-file-list');
  const shell = doc.querySelector('.js-file-list-shell');
  const rail = doc.querySelector('.js-file-scroll-rail');
  const track = rail && rail.querySelector('.js-file-scroll-track');
  const thumb = rail && rail.querySelector('.js-file-scroll-thumb');
  if (!host || !shell) return;

  listen(host, 'scroll', () => updateFileScrollThumb(inst), { passive: true });

  listen(host, 'wheel', (e) => {
    if (!shell.classList.contains('is-scroll-mode')) return;
    const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
    if (maxScroll <= 0) return;
    let delta = e.deltaY * (e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? host.clientHeight : 1);
    if (!delta) return;
    const atTop = host.scrollTop <= 0.5;
    const atBottom = host.scrollTop >= maxScroll - 0.5;
    if ((atTop && delta < 0) || (atBottom && delta > 0)) return;

    e.preventDefault();
    cancelFileScrollRaf(inst, 'fileGlideRaf');
    const base = inst.wheelRaf ? (inst.wheelTarget != null ? inst.wheelTarget : host.scrollTop) : host.scrollTop;
    inst.wheelTarget = Math.max(0, Math.min(maxScroll, base + delta * 1.12));
    if (!inst.wheelRaf) {
      const tick = () => {
        inst.wheelRaf = null;
        const cur = host.scrollTop;
        const target = inst.wheelTarget != null ? inst.wheelTarget : cur;
        const diff = target - cur;
        if (Math.abs(diff) < 0.6) {
          host.scrollTop = target;
          updateFileScrollThumb(inst);
          return;
        }
        host.scrollTop = cur + diff * 0.2;
        updateFileScrollThumb(inst);
        inst.wheelRaf = win.requestAnimationFrame(tick);
      };
      inst.wheelRaf = win.requestAnimationFrame(tick);
    }
  }, { passive: false });

  if (track) {
    listen(track, 'click', (e) => {
      if (thumb && (e.target === thumb || thumb.contains(e.target))) return;
      const rect = track.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const thumbEl = rail.querySelector('.js-file-scroll-thumb');
      const tRect = thumbEl ? thumbEl.getBoundingClientRect() : null;
      const thumbCenter = tRect ? (tRect.top - rect.top + tRect.height / 2) : rect.height / 2;
      scrollFilesByPage(inst, y < thumbCenter ? -1 : 1);
    });
  }

  if (thumb) {
    listen(thumb, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      cancelFileScrollRaf(inst, 'wheelRaf');
      cancelFileScrollRaf(inst, 'fileGlideRaf');
      inst.wheelTarget = host.scrollTop;
      const startY = e.clientY, startScroll = host.scrollTop;
      const trackRect = track.getBoundingClientRect();
      const thumbH = thumb.getBoundingClientRect().height;
      const maxThumbTravel = Math.max(1, trackRect.height - thumbH);
      const maxScroll = Math.max(1, host.scrollHeight - host.clientHeight);
      thumb.classList.add('is-dragging');
      try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
      const onMove = (ev) => {
        const dy = ev.clientY - startY;
        const next = Math.max(0, Math.min(maxScroll, startScroll + (dy / maxThumbTravel) * maxScroll));
        host.scrollTop = next;
        inst.wheelTarget = next;
        updateFileScrollThumb(inst);
      };
      const onUp = (ev) => {
        thumb.classList.remove('is-dragging');
        try { thumb.releasePointerCapture(e.pointerId); } catch (_) {}
        win.removeEventListener('pointermove', onMove);
        win.removeEventListener('pointerup', onUp);
        win.removeEventListener('pointercancel', onUp);
      };
      listen(win, 'pointermove', onMove);
      listen(win, 'pointerup', onUp);
      listen(win, 'pointercancel', onUp);
    });
  }
}
