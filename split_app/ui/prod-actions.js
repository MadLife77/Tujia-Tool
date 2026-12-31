function createProdActions(ctx) {
  const { inst, win, doc, state, later, clearSlot, showToast, openModal, closeModal, switchPage, openLightbox, syncCover, syncPackResultClean, scheduleStickyUpdate } = ctx;
  const bridge = () => (win.parent && win.parent.TjEngine) || window.TjEngine;

  const NATIVE_CHUNK_BYTES = 1024 * 1024;

  function nativeSaveBridge() {
    try {
      const list = [window, window.parent, win, win.parent];
      for (const w of list) {
        const n = w && w.TujiaNative;
        if (n && typeof n.beginSave === 'function' && typeof n.appendChunk === 'function' && typeof n.endSave === 'function') return n;
      }
    } catch (e) {}
    return null;
  }

  function readSliceBase64(slice) {
    return new Promise((resolve, reject) => {
      try {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || '').split(',').pop() || '');
        fr.onerror = () => reject(new Error('读取保存数据失败'));
        fr.readAsDataURL(slice);
      } catch (e) { reject(e); }
    });
  }

  async function saveBlobNative(nb, blob, name) {
    const safeName = String(name || ('tujia_' + Date.now() + '.bin')).replace(/[\\/:*?"<>|\r\n]/g, '_');
    const size = blob.size || 0;
    const total = Math.max(1, Math.ceil(size / NATIVE_CHUNK_BYTES));
    nb.beginSave(safeName, String(total));
    try {
      for (let i = 0, off = 0; i < total; i++, off += NATIVE_CHUNK_BYTES) {
        const slice = blob.slice(off, Math.min(size, off + NATIVE_CHUNK_BYTES));
        const b64 = await readSliceBase64(slice);
        nb.appendChunk(b64);
      }
      nb.endSave();
      return true;
    } catch (err) {
      try { if (typeof nb.saveFail === 'function') nb.saveFail(String((err && err.message) || err)); } catch (e) {}
      return false;
    }
  }

  function saveBlob(blob, name) {
    if (!blob) return false;
    const nb = nativeSaveBridge();
    if (nb) {
      inst.nativeSaveQueue = (inst.nativeSaveQueue || Promise.resolve()).then(() => saveBlobNative(nb, blob, name)).catch(() => {});
      return true;
    }
    const hostWin = (win.parent && win.parent.URL) ? win.parent : win;
    const hostDoc = hostWin.document;
    const url = hostWin.URL.createObjectURL(blob);
    const a = hostDoc.createElement('a');
    a.href = url;
    a.download = String(name || 'download').replace(/[\\/:*?"<>|\r\n]/g, '_');
    a.style.display = 'none';
    hostDoc.body.appendChild(a);
    a.click();
    later(() => { try { a.remove(); hostWin.URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    return true;
  }

  function setPackBusy(busy, text) {
    doc.querySelectorAll('.js-pack-submit').forEach(btn => {
      btn.disabled = !!busy;
      btn.innerHTML = busy ? `${icon('lock', 16)}<span>${esc(text || '正在制作…')}</span>` : `${icon('sparkles', 18)}<span>制作图夹</span>`;
    });
  }

  function randomCover(format, forceShuffle) {
    const b = bridge();
    if (!b || !b.ready) return;
    b.randomCover(format === 'gif' ? 'gif' : 'png', !!forceShuffle).then(info => {
      if (info && info.url) {
        state.engineCoverUrl = info.url;
        syncCover(inst, true);
        scheduleStickyUpdate();
      }
    }).catch(e => showToast('加载随机表图失败：' + ((e && e.message) || '')));
  }

  async function startPack() {
    if (inst.prodPackBusy) return;
    if (!state.files.length) { showToast('请先添加要隐藏的里图或文件'); return; }
    const b = bridge();
    if (!b || !b.ready) { showToast('本地引擎正在初始化，请稍后再试'); return; }
    const runId = (inst.packRunId = (inst.packRunId || 0) + 1);
    inst.prodPackBusy = true;
    clearSlot('packInterval');
    const info = currentCoverInfo(state);
    const packFiles = state.files.map(f => f.file).filter(Boolean);
    setRegionOpen(doc.querySelector('.js-pack-progress-region'), true);
    setPackBusy(true, '正在制作…');
    paintProgressBar(doc, 'pack', 5, '正在准备表图…', '');
    try {
      const res = await b.pack({
        coverUrl: info.url,
        coverExt: info.ext || outputExtensionForState(state),
        files: packFiles,
        algorithm: state.algorithm,
        password: state.password || '',
        watermark: state.watermark || '',
        onProgress: (pct, label) => {
          if (runId !== inst.packRunId) return;
          paintProgressBar(doc, 'pack', pct, label || '正在处理…', '');
        }
      });
      if (runId !== inst.packRunId) return;
      state.packResult = {
        name: res.name,
        coverSrc: res.url,
        blob: res.blob,
        outputExt: res.name.toLowerCase().endsWith('.gif') ? '.gif' : '.png',
        watermarkLabel: outputExtensionForState(state) === '.gif' ? 'GIF 原动图保留' : (String(state.watermark || '').trim() ? '高对比水印已烧录' : '无水印文字'),
        bytes: res.size || (res.blob ? res.blob.size : 0),
        count: packFiles.length || state.files.length,
        algo: state.algorithm,
        hasPassword: state.algorithm === 'stegano' && !!String(state.password || '').trim(),
        timeLabel: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
      };
      paintProgressBar(doc, 'pack', 100, '打包完成', '');
      syncPackResultClean();
      syncPackResult(inst);
      setRegionOpen(doc.querySelector('.js-pack-progress-region'), false);
      showToast('打包成功，已生成真实图夹文件！');
      later(() => {
        const card = doc.querySelector('.js-pack-result-region');
        if (card && card.getBoundingClientRect().top > win.innerHeight - 120) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 180);
      scheduleStickyUpdate();
    } catch (err) {
      syncPackResultClean();
      setRegionOpen(doc.querySelector('.js-pack-progress-region'), false);
      if (runId === inst.packRunId) showToast('打包未完成：' + ((err && err.message) || '未知错误'));
    } finally {
      inst.prodPackBusy = false;
      setPackBusy(false);
    }
  }

  async function unpackFile(file) {
    if (!file) return;
    if (inst.prodUnpackBusy) { showToast('正在解包中，请稍候…'); return; }
    const b = bridge();
    if (!b || !b.ready) { showToast('本地引擎正在初始化，请稍后再试'); return; }
    if (state.page !== 'unpack') switchPage('unpack');
    const runId = (inst.unpackRunId = (inst.unpackRunId || 0) + 1);
    inst.prodUnpackBusy = true;
    clearSlot('unpackInterval');
    state.unpackSource = { name: file.name || '本地图夹图片', size: fmtBytes(file.size || 0) };
    state.unpackDone = false;
    state.unpackError = '';
    state.unpackFiles = [];
    state.previewResultId = null;
    state.unpackProgress = { pct: 0 };
    state.unpackPreviewUrl = (file.type && file.type.indexOf('image/') === 0) ? win.URL.createObjectURL(file) : COVER_DATA.covers[0].png;
    ctx.syncUnpackSource();
    reconcileUnpackList(inst, false);
    const startEmptyTitle = doc.querySelector('.js-unpack-empty-region h4');
    const startEmptyP = doc.querySelector('.js-unpack-empty-region p');
    const startEmptyIcon = doc.querySelector('.js-unpack-empty-region .empty-icon');
    if (startEmptyTitle) { startEmptyTitle.textContent = '正在本地解析图夹…'; startEmptyTitle.style.color = ''; }
    if (startEmptyP) { startEmptyP.textContent = '正在读取并校验图夹文件…'; startEmptyP.style.color = ''; }
    if (startEmptyIcon) startEmptyIcon.style.color = '';
    setRegionOpen(doc.querySelector('.js-unpack-empty-region'), true);
    syncUnpackContextPreviewUI(doc, state);
    setRegionOpen(doc.querySelector('.js-unpack-progress-region'), true);
    paintProgressBar(doc, 'unpack', 6, '正在读取本地文件…', '');
    scheduleStickyUpdate();
    try {
      const res = await b.unpack(file, {
        onProgress: (pct, label) => {
          if (runId !== inst.unpackRunId) return;
          paintProgressBar(doc, 'unpack', pct, label || '正在解包…', '');
        },
        requestPassword: (errMsg) => new Promise((resolve, reject) => {
          if (runId !== inst.unpackRunId) { reject(new Error('已取消解包')); return; }
          state.modalPassword = '';
          inst.waitingPassword = true;
          inst.passwordConfirmed = false;
          doc.querySelectorAll('.js-modal-pwd-input').forEach(i => { i.value = ''; });
          const errEl = doc.querySelector('.js-pwd-error');
          if (errEl) {
            errEl.textContent = errMsg || '';
            errEl.classList.toggle('is-visible', !!errMsg);
          }
          inst.prodPwdResolve = resolve;
          inst.prodPwdReject = reject;
          doc.querySelectorAll('.js-modal-pwd-file').forEach(el => { el.textContent = file.name || (state.unpackSource && state.unpackSource.name) || '当前图夹文件'; });
          doc.querySelectorAll('.js-unpack-progress-label').forEach(el => { el.textContent = '识别到图夹PRO密码保护，等待输入密码'; });
          openModal('password');
        })
      });
      if (runId !== inst.unpackRunId) return;
      const outList = (res.files || []).map((f, idx) => {
        const blob = f.blob;
        const isImg = !!(blob && blob.type && blob.type.indexOf('image/') === 0);
        const url = blob ? win.URL.createObjectURL(blob) : '';
        return {
          id: 'u-real-' + Date.now() + '-' + idx,
          name: f.name || ('文件_' + (idx + 1)),
          bytes: f.size || (blob ? blob.size : 0),
          size: fmtBytes(f.size || (blob ? blob.size : 0)),
          kind: isImg ? 'image' : fileKind({ name: f.name || '', type: blob ? blob.type : '' }),
          thumb: isImg ? url : null,
          blob,
          selected: false
        };
      });
      inst.prodPwdResolve = null;
      inst.prodPwdReject = null;
      inst.waitingPassword = false;
      state.unpackProgress = null;
      state.unpackDone = true;
      state.unpackFiles = outList;
      state.previewResultId = outList[0] ? outList[0].id : null;
      if (outList[0] && outList[0].thumb) state.unpackPreviewUrl = outList[0].thumb;
      setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
      reconcileUnpackList(inst, true);
      syncUnpackContextPreviewUI(doc, state);
      if (inst.activeModal === 'password') { inst.passwordConfirmed = true; closeModal(); }
      scheduleStickyUpdate();
      showToast('解包完成，共还原 ' + outList.length + ' 个文件');
    } catch (err) {
      if (runId !== inst.unpackRunId) return;
      inst.prodPwdResolve = null;
      inst.prodPwdReject = null;
      state.unpackProgress = null;
      inst.waitingPassword = false;
      setRegionOpen(doc.querySelector('.js-unpack-progress-region'), false);
      if (inst.activeModal === 'password') { inst.passwordConfirmed = true; closeModal(); }
      const msg = (err && err.message) || '解密失败';
      const cancelled = msg.indexOf('取消') >= 0;
      const emptyTitle = doc.querySelector('.js-unpack-empty-region h4');
      const emptyP = doc.querySelector('.js-unpack-empty-region p');
      const emptyIcon = doc.querySelector('.js-unpack-empty-region .empty-icon');
      setRegionOpen(doc.querySelector('.js-unpack-empty-region'), true);
      if (cancelled) {
        state.unpackError = '';
        if (emptyTitle) { emptyTitle.textContent = '解包结果将显示在这里'; emptyTitle.style.color = ''; }
        if (emptyP) { emptyP.textContent = '选择一张本地图夹图片开始解析。'; emptyP.style.color = ''; }
        if (emptyIcon) emptyIcon.style.color = '';
      } else {
        const reason = String(msg).replace(/^解密失败[:：]\s*/, '').replace(/^解包失败[:：]\s*/, '').slice(0, 60) || '非图夹图片';
        state.unpackError = reason;
        if (emptyTitle) { emptyTitle.textContent = '解密失败'; emptyTitle.style.color = '#d70015'; }
        if (emptyP) { emptyP.textContent = reason; emptyP.style.color = '#d70015'; }
        if (emptyIcon) emptyIcon.style.color = '#d70015';
        showToast('解密失败：' + reason);
      }
      syncUnpackContextPreviewUI(doc, state);
      scheduleStickyUpdate();
    } finally {
      inst.prodUnpackBusy = false;
    }
  }

  function submitPassword(pwd) {
    const res = inst.prodPwdResolve;
    if (!res) return false;
    inst.prodPwdResolve = null;
    inst.prodPwdReject = null;
    state.modalPassword = pwd;
    inst.passwordConfirmed = true;
    closeModal();
    res(pwd);
    return true;
  }

  function cancelPassword() {
    const rej = inst.prodPwdReject;
    if (!rej) return;
    inst.prodPwdResolve = null;
    inst.prodPwdReject = null;
    rej(new Error('已取消密码输入'));
  }

  function downloadPack() {
    const r = state.packResult;
    if (!r || !r.blob) { showToast('暂无可下载的打包结果'); return; }
    saveBlob(r.blob, r.name);
    showToast('已开始下载：' + r.name);
  }

  function downloadItem(id) {
    const item = state.unpackFiles.find(f => f.id === id);
    if (!item || !item.blob) return;
    saveBlob(item.blob, item.name);
    showToast('已开始下载：' + item.name);
  }

  function downloadBatch() {
    const list = state.unpackFiles.filter(f => f.selected);
    const targets = list.length ? list : state.unpackFiles;
    if (!targets.length) { showToast('没有可下载的文件'); return; }
    targets.forEach((it, i) => later(() => saveBlob(it.blob, it.name), i * 380));
    showToast('正在依次保存 ' + targets.length + ' 个文件…');
  }

  return { startPack, unpackFile, submitPassword, cancelPassword, downloadPack, downloadItem, downloadBatch, randomCover, saveBlob };
}
