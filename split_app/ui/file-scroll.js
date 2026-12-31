const LIST_SCROLL_SPECS = {
  hidden: { hostSel: '.js-file-list', shellSel: '.js-file-list-shell', threshold: 7, count: st => st.files.length },
  unpack: { hostSel: '.js-unpack-list', shellSel: '.js-unpack-scroll-shell', threshold: 10, count: st => st.unpackFiles.length }
};

function listScrollRt(inst, key) {
  if (!inst._listScrollRt) inst._listScrollRt = {};
  if (!inst._listScrollRt[key]) inst._listScrollRt[key] = { timer: null, wheelRaf: null, glideRaf: null, wheelTarget: 0, railVisible: false };
  return inst._listScrollRt[key];
}

function getSpecParts(inst, key) {
  const spec = LIST_SCROLL_SPECS[key];
  if (!spec) return null;
  const { doc } = inst;
  const host = doc.querySelector(spec.hostSel);
  const shell = doc.querySelector(spec.shellSel);
  const rail = shell ? shell.querySelector('.js-file-scroll-rail') : null;
  return host && shell && rail ? { spec, host, shell, rail } : null;
}

function updateListThumb(inst, key) {
  const parts = getSpecParts(inst, key);
  if (!parts) return;
  const { host, rail } = parts;
  const thumb = rail.querySelector('.js-file-scroll-thumb');
  const track = rail.querySelector('.js-file-scroll-track');
  if (!thumb || !track || rail.hidden) return;
  const trackH = track.clientHeight;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  if (trackH <= 0 || maxScroll <= 0) { thumb.style.height = Math.max(28, trackH) + 'px'; thumb.style.transform = 'translate3d(0,0,0)'; return; }
  const thumbH = Math.max(32, Math.min(trackH, Math.round(trackH * host.clientHeight / host.scrollHeight)));
  const top = (trackH - thumbH) * Math.min(1, Math.max(0, host.scrollTop / maxScroll));
  thumb.style.height = thumbH + 'px';
  thumb.style.transform = 'translate3d(0,' + top.toFixed(2) + 'px,0)';
  const up = rail.querySelector('.js-file-scroll-up');
  const down = rail.querySelector('.js-file-scroll-down');
  if (up) up.disabled = host.scrollTop <= 1;
  if (down) down.disabled = host.scrollTop >= maxScroll - 1;
}

function hideListRail(inst, key) {
  const parts = getSpecParts(inst, key);
  if (!parts) return;
  const s = listScrollRt(inst, key);
  s.railVisible = false;
  parts.rail.classList.add('is-idle');
  parts.rail.setAttribute('aria-hidden', 'true');
}

function showListRail(inst, key) {
  const parts = getSpecParts(inst, key);
  if (!parts || parts.rail.hidden || !parts.shell.classList.contains('is-scroll-mode')) return;
  const s = listScrollRt(inst, key);
  s.railVisible = true;
  parts.rail.classList.remove('is-idle');
  parts.rail.setAttribute('aria-hidden', 'false');
  if (s.timer) inst.win.clearTimeout(s.timer);
  s.timer = inst.win.setTimeout(() => { s.timer = null; hideListRail(inst, key); }, 1000);
}

function clearListScrollRaf(inst, key, prop) {
  const s = listScrollRt(inst, key);
  if (s[prop]) { inst.win.cancelAnimationFrame(s[prop]); s[prop] = null; }
}

function glideListTo(inst, key, targetTop, duration) {
  const parts = getSpecParts(inst, key);
  if (!parts || !parts.shell.classList.contains('is-scroll-mode')) return;
  const { host } = parts;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  const to = Math.max(0, Math.min(maxScroll, targetTop));
  clearListScrollRaf(inst, key, 'wheelRaf');
  clearListScrollRaf(inst, key, 'glideRaf');
  const s = listScrollRt(inst, key);
  s.wheelTarget = to;
  showListRail(inst, key);
  const from = host.scrollTop;
  const start = inst.win.performance.now();
  const dur = duration || 420;
  const ease = t => 1 - Math.pow(1 - t, 4);
  const step = now => {
    if (s.glideRaf !== id) return;
    const t = Math.min(1, (now - start) / dur);
    host.scrollTop = from + (to - from) * ease(t);
    updateListThumb(inst, key);
    if (t < 1) { id = inst.win.requestAnimationFrame(step); s.glideRaf = id; }
    else { s.glideRaf = null; s.wheelTarget = host.scrollTop; updateListThumb(inst, key); }
  };
  let id = inst.win.requestAnimationFrame(step);
  s.glideRaf = id;
}

function scrollOneListByPage(inst, key, dir) {
  const parts = getSpecParts(inst, key);
  if (!parts) return;
  const { host } = parts;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  const s = listScrollRt(inst, key);
  const base = (s.wheelRaf || s.glideRaf) ? (s.wheelTarget != null ? s.wheelTarget : host.scrollTop) : host.scrollTop;
  glideListTo(inst, key, base + dir * host.clientHeight * 0.8, 420);
}

function syncOneListScroll(inst, key) {
  const parts = getSpecParts(inst, key);
  if (!parts) return;
  const { spec, host, shell, rail } = parts;
  const s = listScrollRt(inst, key);
  const wasMode = shell.classList.contains('is-scroll-mode');
  const count = spec.count(inst.state);
  const needs = count > spec.threshold;

  if (!needs) {
    if (s.timer) { inst.win.clearTimeout(s.timer); s.timer = null; }
    clearListScrollRaf(inst, key, 'wheelRaf');
    clearListScrollRaf(inst, key, 'glideRaf');
    shell.classList.remove('is-scroll-mode');
    rail.hidden = true;
    rail.classList.remove('is-idle');
    s.railVisible = false;
    host.style.maxHeight = '';
    if (host.scrollTop) host.scrollTop = 0;
    return;
  }

  shell.classList.add('is-scroll-mode');
  const firstOpen = !wasMode;
  rail.hidden = false;

  let h = 450;
  const gap = Math.round(parseFloat(getComputedStyle(host).rowGap || getComputedStyle(host).gap) || 12) || 12;
  if (key === 'hidden') {
    const rows = host.querySelectorAll('.file-row');
    h = 430;
    if (rows.length) {
      const visibleRows = Math.min(rows.length, spec.threshold);
      const rowH = rows[0].offsetHeight || 56;
      h = Math.min(490, rowH * visibleRows + gap * (visibleRows - 1) + 4);
    }
  } else {
    const cards = host.querySelectorAll('.result-item');
    h = 460;
    if (cards.length) {
      const cardH = cards[0].offsetHeight || 215;
      h = Math.min(520, cardH * 2 + gap + 4);
    }
  }
  host.style.maxHeight = Math.round(h) + 'px';
  updateListThumb(inst, key);

  if (firstOpen) showListRail(inst, key);
  else if (s.railVisible && !s.timer) showListRail(inst, key);
}

function syncFileScrollState(inst) {
  syncOneListScroll(inst, 'hidden');
  syncOneListScroll(inst, 'unpack');
}

function bindOneListEvents(inst, key, listen) {
  const { win } = inst;
  const parts = getSpecParts(inst, key);
  if (!parts) return;
  const { host, shell, rail } = parts;

  listen(host, 'scroll', () => {
    updateListThumb(inst, key);
    showListRail(inst, key);
  }, { passive: true });

  listen(host, 'wheel', (e) => {
    if (!shell.classList.contains('is-scroll-mode')) return;
    const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
    if (maxScroll <= 0) return;
    const delta = e.deltaY * (e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? host.clientHeight : 1);
    if (!delta) return;
    const atTop = host.scrollTop <= 0.5, atBottom = host.scrollTop >= maxScroll - 0.5;
    if ((atTop && delta < 0) || (atBottom && delta > 0)) return;

    e.preventDefault();
    showListRail(inst, key);
    clearListScrollRaf(inst, key, 'glideRaf');
    const s = listScrollRt(inst, key);
    const base = s.wheelRaf ? (s.wheelTarget != null ? s.wheelTarget : host.scrollTop) : host.scrollTop;
    s.wheelTarget = Math.max(0, Math.min(maxScroll, base + delta * 1.12));
    if (!s.wheelRaf) {
      const tick = () => {
        s.wheelRaf = null;
        const cur = host.scrollTop;
        const target = s.wheelTarget != null ? s.wheelTarget : cur;
        const diff = target - cur;
        if (Math.abs(diff) < 0.6) {
          host.scrollTop = target;
          updateListThumb(inst, key);
          return;
        }
        host.scrollTop = cur + diff * 0.2;
        updateListThumb(inst, key);
        s.wheelRaf = win.requestAnimationFrame(tick);
      };
      s.wheelRaf = win.requestAnimationFrame(tick);
    }
  }, { passive: false });

  listen(host, 'touchmove', () => { if (shell.classList.contains('is-scroll-mode')) showListRail(inst, key); }, { passive: true });

  const track = rail.querySelector('.js-file-scroll-track');
  const thumb = rail.querySelector('.js-file-scroll-thumb');
  if (track) {
    listen(track, 'click', (e) => {
      if (thumb && (e.target === thumb || thumb.contains(e.target))) return;
      const rect = track.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const tRect = thumb ? thumb.getBoundingClientRect() : null;
      const thumbCenter = tRect ? (tRect.top - rect.top + tRect.height / 2) : rect.height / 2;
      scrollOneListByPage(inst, key, y < thumbCenter ? -1 : 1);
    });
  }
  if (thumb) {
    listen(thumb, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      clearListScrollRaf(inst, key, 'wheelRaf');
      clearListScrollRaf(inst, key, 'glideRaf');
      showListRail(inst, key);
      const startY = e.clientY, startScroll = host.scrollTop;
      const trackH = track.getBoundingClientRect().height;
      const thumbH = thumb.getBoundingClientRect().height;
      const maxThumbTravel = Math.max(1, trackH - thumbH);
      const maxScroll = Math.max(1, host.scrollHeight - host.clientHeight);
      thumb.classList.add('is-dragging');
      try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
      const onMove = (ev) => {
        const dy = ev.clientY - startY;
        const next = Math.max(0, Math.min(maxScroll, startScroll + (dy / maxThumbTravel) * maxScroll));
        host.scrollTop = next;
        listScrollRt(inst, key).wheelTarget = next;
        updateListThumb(inst, key);
      };
      const onUp = () => {
        thumb.classList.remove('is-dragging');
        try { thumb.releasePointerCapture(e.pointerId); } catch (_) {}
        win.removeEventListener('pointermove', onMove);
        win.removeEventListener('pointerup', onUp);
        win.removeEventListener('pointercancel', onUp);
        showListRail(inst, key);
      };
      win.addEventListener('pointermove', onMove);
      win.addEventListener('pointerup', onUp);
      win.addEventListener('pointercancel', onUp);
    });
  }

  listen(shell, 'pointermove', (e) => {
    if (!shell.classList.contains('is-scroll-mode')) return;
    const sr = shell.getBoundingClientRect();
    if (e.clientX >= sr.right - 44) showListRail(inst, key);
  }, { passive: true });
}

function bindFileScrollEvents(inst, listen) {
  bindOneListEvents(inst, 'hidden', listen);
  bindOneListEvents(inst, 'unpack', listen);
}
