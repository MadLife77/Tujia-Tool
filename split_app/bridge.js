/* 图夹 Split UI 生产桥接：覆写全局 addWatermarkToCanvas，通过真实 DOM/Worker 完成打包与解包 */
(function () {
  'use strict';
  window.__TJ_PROD__ = true;
  window.__tjLastAlert = '';
  try {
    const st = document.createElement('style');
    st.textContent = '#announcementModal{display:none !important;}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  /*__WM_IMPL__*/

  window.alert = function (msg) {
    window.__tjLastAlert = String(msg == null ? '' : msg);
    try { console.warn('[TjEngine alert]', msg); } catch (e) {}
  };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById(id);

  function visible(el) {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function visiblePwdInput() {
    const list = Array.from(document.querySelectorAll('.modal-input')).filter(visible);
    return list.length ? list[list.length - 1] : null;
  }

  function visibleBtnById(id) {
    const list = Array.from(document.querySelectorAll('#' + id)).filter(visible);
    return list.length ? list[list.length - 1] : null;
  }

  function setInputFiles(input, fileArr) {
    const dt = new DataTransfer();
    fileArr.forEach(f => { if (f && typeof f.arrayBuffer === 'function') dt.items.add(f); });
    input.value = '';
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function fireValue(el, val) {
    if (!el) return;
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function urlToBlob(url) {
    if (url && typeof url.arrayBuffer === 'function' && typeof url.size === 'number') return url;
    const res = await fetch(url);
    if (!res.ok && res.status !== 0) throw new Error('读取表图数据失败');
    return await res.blob();
  }

  async function blobToPng(blob) {
    const bmp = await createImageBitmap(blob);
    const cv = document.createElement('canvas');
    cv.width = bmp.width || 640;
    cv.height = bmp.height || 480;
    const ctx = cv.getContext('2d');
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    if (bmp.close) bmp.close();
    const out = await new Promise(r => cv.toBlob(r, 'image/png'));
    return out || blob;
  }

  async function makeCoverFile(url, ext) {
    const blob = await urlToBlob(url);
    if (ext === '.gif' || blob.type === 'image/gif') {
      return new File([blob], 'tj-cover.gif', { type: 'image/gif' });
    }
    const png = await blobToPng(blob);
    return new File([png], 'tj-cover.png', { type: 'image/png' });
  }

  async function clearEngineFiles() {
    const host = $('targetPreview');
    if (!host) return;
    for (let i = 0; i < 300; i++) {
      const btn = host.querySelector('.delete-btn') || host.querySelector('button');
      if (!btn) break;
      btn.click();
      if (i % 20 === 19) await sleep(16);
    }
  }

  function parsePct(text) {
    if (!text) return null;
    const m = String(text).match(/(\d+(?:\.\d+)?)\s*%/);
    return m ? Math.min(100, Math.max(0, Math.round(parseFloat(m[1])))) : null;
  }

  function coverSrc() {
    const img = $('currentCoverPreview');
    return img ? (img.getAttribute('src') || '') : '';
  }

  async function waitCoverReady(prevSrc, timeoutMs) {
    const t0 = Date.now();
    while (Date.now() - t0 < (timeoutMs || 6000)) {
      const cur = coverSrc();
      const info = $('coverSizeInfo') ? $('coverSizeInfo').textContent : '';
      if (cur && cur !== prevSrc && cur !== 'blob:') return cur;
      if (cur && info && info.indexOf('加载中') < 0 && Date.now() - t0 > 650) return cur;
      await sleep(90);
    }
    return coverSrc();
  }

  const TjEngine = {
    ready: false,
    watermarkOverrideActive: true,

    async init() {
      const am = $('announcementModal');
      if (am) am.style.setProperty('display', 'none', 'important');
      if (typeof window.addWatermarkToCanvas === 'function') {
        window.addWatermarkToCanvas = function (canvas, text) {
          drawHighContrastWatermark(canvas, text);
        };
      } else {
        TjEngine.watermarkOverrideActive = false;
      }
      const t0 = Date.now();
      while (Date.now() - t0 < 12000) {
        const src = coverSrc();
        const info = $('coverSizeInfo') ? $('coverSizeInfo').textContent : '';
        if (src && src !== 'blob:' && info && info.indexOf('加载中') < 0) break;
        await sleep(150);
      }
      TjEngine.ready = true;
      return { ok: true, url: coverSrc(), watermarkOverrideActive: TjEngine.watermarkOverrideActive };
    },

    async randomCover(fmt, forceShuffle) {
      const prev = coverSrc();
      const kind = fmt === 'gif' ? 'gif' : 'png';
      if (forceShuffle && typeof window.refreshRandomCover === 'function') {
        try { window.refreshRandomCover(); } catch (e) {}
      } else {
        const btn = document.querySelector('.format-btn[data-format="' + kind + '"]');
        if (btn) btn.click();
      }
      const url = await waitCoverReady(prev, 6000);
      return { url: url || prev, format: kind };
    },

    async pack(opts) {
      window.__tjLastAlert = '';
      window.__tjNotyLast = { text: '', ts: 0 };
      document.querySelectorAll('.noty_bar').forEach(n => { try { n.remove(); } catch (e) {} });
      const coverFile = await makeCoverFile(opts.coverUrl, opts.coverExt);
      await clearEngineFiles();
      setInputFiles($('targetFile'), opts.files || []);
      await sleep(200);
      setInputFiles($('coverFile'), [coverFile]);
      await sleep(250);

      const radio = $(opts.algorithm === 'dynamic' ? 'algorithmDynamic' : 'algorithmStegano');
      if (radio && !radio.checked) radio.click();
      await sleep(50);
      fireValue($('encryptPasswordText'), opts.password || '');
      fireValue($('watermarkText'), opts.watermark || '');
      await sleep(100);

      const oldLink = document.querySelector('#packResult a[download]');
      const oldHref = oldLink ? oldLink.getAttribute('href') : '';
      const enc = $('encryptBtn');
      if (enc) { enc.disabled = false; enc.click(); }

      const t0 = Date.now();
      while (Date.now() - t0 < 90000) {
        const pt = $('progressText') ? $('progressText').textContent : '';
        const pct = parsePct(pt);
        if (opts.onProgress) opts.onProgress(pct != null ? pct : 10, pt ? ('正在打包… ' + pt) : '正在打包…');
        const a = document.querySelector('#packResult a[download]');
        if (a && a.getAttribute('href') && a.getAttribute('href').indexOf('blob:') === 0) {
          const hrefNow = a.getAttribute('href');
          const txt = ($('packResult') && $('packResult').textContent) || '';
          if ((hrefNow !== oldHref || txt.indexOf('打包成功') >= 0)) {
            const blob = await (await fetch(hrefNow)).blob();
            const url = URL.createObjectURL(blob);
            return { ok: true, name: a.download || '图夹.png', blob: blob, url: url, size: blob.size };
          }
        }
        if (window.__tjLastAlert) throw new Error(window.__tjLastAlert);
        if (window.__tjNotyLast && window.__tjNotyLast.ts >= t0 && /失败|错误/.test(window.__tjNotyLast.text)) throw new Error(window.__tjNotyLast.text.slice(0, 80));
        await sleep(120);
      }
      throw new Error('打包超时，请重试');
    },

    async unpack(file, opts) {
      window.__tjLastAlert = '';
      window.__tjNotyLast = { text: '', ts: 0 };
      document.querySelectorAll('.noty_bar').forEach(n => { try { n.remove(); } catch (e) {} });
      const clearUnpack = $('clearUnpackResult');
      if (clearUnpack && getComputedStyle(clearUnpack).display !== 'none') clearUnpack.click();
      setInputFiles($('localDecryptInput'), [file]);

      let lastSubmitAt = 0;
      let pwdErr = '';
      const t0 = Date.now();
      while (Date.now() - t0 < 120000) {
        const pi = visiblePwdInput();
        if (pi) {
          const now = Date.now();
          if (lastSubmitAt && now - lastSubmitAt < 2400) { await sleep(100); continue; }
          if (lastSubmitAt && now - lastSubmitAt >= 2400) { pwdErr = '密码不正确或校验失败，请重新输入'; lastSubmitAt = 0; }
          const pw = await opts.requestPassword(pwdErr || '');
          if (pw == null) throw new Error('已取消密码输入');
          fireValue(pi, pw);
          const btn = visibleBtnById('confirmBtn');
          if (btn) btn.click();
          lastSubmitAt = Date.now();
          await sleep(200);
        }

        const ut = $('unpackResult_progressText') ? $('unpackResult_progressText').textContent : '';
        const pt = $('progressText') ? $('progressText').textContent : '';
        let pct = parsePct(pt);
        const m2 = String(ut).match(/(\d+)\s*\/\s*(\d+)/);
        if (m2 && Number(m2[2]) > 0) pct = Math.min(100, Math.round(Number(m2[1]) / Number(m2[2]) * 100));
        if (opts.onProgress) opts.onProgress(pct != null ? Math.max(12, pct) : 18, '正在解包提取文件…');

        const items = Array.from(document.querySelectorAll('#unpackResult .decrypted-file-item'));
        const loadingTxt = ($('unpackResult') && $('unpackResult').querySelector('.loading-text')) ? $('unpackResult').querySelector('.loading-text').textContent : '';
        const ratioOk = (() => { const m = String(ut).match(/(\d+)\s*\/\s*(\d+)/); return m && Number(m[2]) > 0 && Number(m[1]) >= Number(m[2]); })();
        if (items.length > 0 && (ratioOk || loadingTxt.indexOf('完成') >= 0)) {
          const out = [];
          for (const it of items) {
            const a = it.querySelector('a[download]') || it.querySelector('a[href^="blob:"]') || it.querySelector('a[href^="data:"]');
            const nameEl = it.querySelector('.file-name');
            const rawName = (nameEl && (nameEl.getAttribute('title') || nameEl.textContent)) || (a && a.download) || '文件';
            if (a) {
              const href = a.getAttribute('href') || '';
              if (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0) {
                const blob = await (await fetch(href)).blob();
                out.push({ name: String(rawName).trim() || ('文件_' + out.length), blob: blob, size: blob.size });
              }
            }
          }
          if (out.length) return { ok: true, files: out };
        }
        const urText = $('unpackResult') ? ($('unpackResult').innerText || $('unpackResult').textContent || '') : '';
        if (items.length === 0 && urText.indexOf('解密失败') >= 0 && !visiblePwdInput()) {
          const lines = urText.split(/\n+/).map(s => s.trim()).filter(Boolean);
          const reasonLine = lines.find(s => /非原图|非图夹/.test(s)) || lines.find(s => !/解密失败|解密中|正在|加载|解包结果/.test(s)) || '非图夹图片';
          throw new Error(reasonLine);
        }
        const nt = window.__tjNotyLast;
        if (nt && nt.ts >= t0 && nt.text && !visiblePwdInput() && nt.text.indexOf('非原图或非图夹') >= 0) {
          throw new Error('非原图或非图夹');
        }
        if (window.__tjLastAlert && !visiblePwdInput()) throw new Error(window.__tjLastAlert);
        await sleep(120);
      }
      throw new Error('解包超时或不是有效的图夹文件');
    }
  };

  window.__tjNotyLast = { text: '', ts: 0 };
  try {
    const noticeObserver = new MutationObserver(records => {
      for (const r of records) {
        if (!r.addedNodes) continue;
        for (const n of r.addedNodes) {
          if (!n || n.nodeType !== 1) continue;
          const isBar = n.classList && (n.classList.contains('noty_bar') || n.classList.contains('noty_cont'));
          const barChild = n.querySelector ? n.querySelector('.noty_bar') : null;
          if (isBar || barChild) {
            const el = (n.querySelector && n.querySelector('.noty_body')) || (n.classList && n.classList.contains('noty_bar') ? n : barChild) || n;
            const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
            if (txt) window.__tjNotyLast = { text: txt, ts: Date.now() };
          }
        }
      }
    });
    noticeObserver.observe(document.body || document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  window.TjEngine = TjEngine;
})();
