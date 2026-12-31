function unpackContextCard() {
  return `<section class="surface-card context-card js-context-preview-card js-unpack-context-card">
    <div class="preview-toolbar" style="margin-bottom:14px"><h3>实时预览</h3><span class="mini-badge">跟随显示</span></div>
    <div class="cover-frame">
      <img class="js-unpack-context-img" alt="解包图像预览">
      <div class="unpack-context-doc js-unpack-context-doc" hidden>
        ${icon('fileText', 34)}
        <strong class="js-unpack-context-doc-name"></strong>
      </div>
    </div>
    <div class="spec-list">
      <div class="spec-row"><span>当前文件</span><strong class="context-name-clamp js-unpack-context-name">尚未选择</strong></div>
      <div class="spec-row"><span>解析状态</span><strong class="js-unpack-context-status">待选择</strong></div>
      <div class="spec-row"><span>结果与多选</span><span class="js-unpack-context-count">0 个结果</span></div>
    </div>
    <div class="privacy-caption js-unpack-context-hint" style="margin-top:14px;line-height:1.5">${icon('eye', 13)}<span>点击结果卡片可切换预览，勾选状态实时同步</span></div>
  </section>`;
}

function modalsHTML() {
  return `
  <div class="modal-layer" data-modal-layer="announcement" aria-hidden="true">
    <div class="modal-backdrop" data-act="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="系统公告">
      <span class="sheet-handle"></span>
      <button type="button" class="icon-btn sheet-close" data-act="close-modal" aria-label="关闭">${icon('x', 18)}</button>
      <div class="sheet-icon">${icon('bell', 25)}</div>
      <h3 class="sheet-title">系统公告</h3>
      <p class="sheet-desc">图夹工具 v2.4.5 · 全面适配 iOS / 安卓系统</p>
      <div class="notice-list">
        <div class="notice-row">${icon('globe', 19)}<div class="notice-row-body"><strong>永久域名</strong><span>tj.qdqqd.com</span></div><button type="button" class="text-btn" data-act="copy-domain">复制</button></div>
        <div class="notice-row">${icon('monitor', 19)}<div class="notice-row-body"><strong>超大文件建议</strong><span>超大文件建议使用电脑打包，或分批打包。</span></div></div>
        <div class="notice-row">${icon('play', 19)}<div class="notice-row-body"><strong>教学视频</strong><span>使用指南与视频教学位于「使用须知」。</span><br><button type="button" class="text-btn" data-act="nav" data-page="guide">前往使用须知 →</button></div></div>
        <div class="notice-row">${icon('image', 19)}<div class="notice-row-body"><strong>本地表图</strong><span>软件实际加载 12 张（6 PNG + 6 GIF）· 完整目录部署网站为 120 张</span></div></div>
      </div>
      <p class="sheet-meta">公告版本：v2.4.5<br>软件由 Github 作者 MadLife77 整合生成</p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-act="dismiss-announcement">不再提醒</button>
        <button type="button" class="btn btn-primary" data-act="close-modal">确定</button>
      </div>
    </div>
  </div>

  <div class="modal-layer" data-modal-layer="password" aria-hidden="true">
    <div class="modal-backdrop" data-act="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="识别到图夹PRO文件">
      <button type="button" class="icon-btn sheet-close" data-act="close-modal" aria-label="关闭">${icon('x', 18)}</button>
      <div class="sheet-icon">${icon('lock', 25)}</div>
      <h3 class="sheet-title">识别到图夹PRO文件</h3>
      <p class="sheet-desc">该图夹已开启密码保护，请输入图夹密码后继续解包。</p>
      <div class="input-affix">
        <input type="text" class="text-input js-modal-pwd-input" data-modal-input="password" placeholder="请输入图夹密码" autocomplete="off">
      </div>
      <p class="field-error js-pwd-error">请输入密码后再确认解密</p>
      ${IS_PROD ? '<p class="field-helper" style="margin-top:10px">密码为明文输入，请核对后点击「确认解密」</p>' : '<div class="demo-fill-row"><span>预览体验可任意填写</span><button type="button" class="text-btn" data-act="fill-demo-pwd">填入演示密码</button></div>'}
      <div class="sheet-actions" style="margin-top:20px">
        <button type="button" class="btn btn-secondary" data-act="close-modal">取消</button>
        <button type="button" class="btn btn-primary" data-act="confirm-password">确认解密</button>
      </div>
    </div>
  </div>

  <div class="modal-layer" data-modal-layer="ios" aria-hidden="true">
    <div class="modal-backdrop" data-act="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="iOS设备保存文件弹窗">
      <button type="button" class="icon-btn sheet-close" data-act="close-modal" aria-label="关闭">${icon('x', 18)}</button>
      <div class="sheet-icon">${icon('download', 24)}</div>
      <h3 class="sheet-title">iOS设备保存文件</h3>
      <p class="sheet-desc">文件在新标签页打开后，可通过以下任一方式保存到设备。</p>
      <div class="ios-method">
        <div class="ios-method-head"><span class="num-circle">1</span><span>方法一 · 保存到图库</span></div>
        <ol><li>使用 Safari 浏览器打开</li><li>长按图片</li><li>选择「存储到照片」</li></ol>
      </div>
      <div class="ios-method">
        <div class="ios-method-head"><span class="num-circle">2</span><span>方法二 · 储存到文件</span></div>
        <ol><li>切换到新打开的标签页</li><li>点击底部工具栏的「分享」按钮</li><li>选择「存储到“文件”」</li></ol>
      </div>
      <button type="button" class="btn btn-primary" style="width:100%;margin-top:12px" data-act="close-modal">关闭</button>
    </div>
  </div>

  <div class="modal-layer lightbox-layer" data-modal-layer="lightbox" aria-hidden="true">
    <div class="modal-backdrop lightbox-backdrop" data-act="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="图片预览">
      <div class="lightbox-top">
        <div class="lightbox-top-left"><span class="lightbox-title js-lightbox-title">预览</span><span class="lightbox-counter js-lightbox-counter" hidden></span></div>
        <button type="button" class="icon-btn lightbox-close" data-act="close-modal" aria-label="关闭预览">${icon('x', 20)}</button>
      </div>
      <div class="lightbox-stage js-lightbox-stage">
        <button type="button" class="lightbox-nav-btn js-lightbox-prev" data-act="lightbox-prev" aria-label="上一张" title="上一张" hidden>${icon('chevronLeft', 22)}</button>
        <button type="button" class="lightbox-nav-btn js-lightbox-next" data-act="lightbox-next" aria-label="下一张" title="下一张" hidden>${icon('chevronRight', 22)}</button>
        <img class="lightbox-img js-lightbox-img" alt="大图预览">
        <div class="doc-preview-card js-doc-preview" hidden>
          <div class="doc-tag">DOCUMENT PREVIEW · 模拟预览</div>
          <h4 class="js-doc-preview-title">文件预览</h4>
          <div class="doc-line"></div><div class="doc-line"></div><div class="doc-line short"></div>
          <p style="font-size:12px;color:#86868b;margin:18px 0 0">非图片文件在正式版中按对应类型提供系统预览。</p>
        </div>
      </div>
      <div class="lightbox-toolbar">
        <button type="button" data-act="zoom-out" aria-label="缩小">${icon('zoomOut', 18)}</button>
        <span class="zoom-label js-zoom-label">100%</span>
        <button type="button" data-act="zoom-in" aria-label="放大">${icon('zoomIn', 18)}</button>
        <button type="button" data-act="zoom-reset">还原</button>
      </div>
    </div>
  </div>

  <div class="modal-layer align-bottom" data-modal-layer="nav" aria-hidden="true">
    <div class="modal-backdrop" data-act="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="功能目录">
      <span class="sheet-handle"></span>
      <h3 class="sheet-title" style="font-size:19px;margin-bottom:14px">功能目录</h3>
      <div class="nav-sheet-list">
        ${PAGE_ORDER.map(p => `<button type="button" class="nav-sheet-item" data-act="nav" data-page="${p}">${icon(PAGE_META[p].icon, 19)}<span>${PAGE_META[p].nav}</span>${icon('chevronRight', 16)}</button>`).join('')}
      </div>
      <button type="button" class="btn btn-secondary" style="width:100%" data-act="close-modal">取消</button>
    </div>
  </div>`;
}

function previewAidHTML() {
  return `<div class="preview-aid">
    <div class="aid-popover js-aid-popover">
      <div class="aid-title">原型预览工具（非正式功能）<br>仅切换本地模拟状态，便于检查各种界面。</div>
      <div class="aid-grid">
        <button type="button" class="aid-btn" data-aid="demo">填入示例</button>
        <button type="button" class="aid-btn" data-aid="pack-progress">打包进度中</button>
        <button type="button" class="aid-btn" data-aid="unpack-progress">解包进度中</button>
        <button type="button" class="aid-btn" data-aid="pack-done">打包完成态</button>
        <button type="button" class="aid-btn" data-aid="unpack-done">解包完成态</button>
        <button type="button" class="aid-btn" data-aid="password">PRO 密码框</button>
        <button type="button" class="aid-btn" data-aid="announcement">系统公告</button>
        <button type="button" data-aid="ios" class="aid-btn">iOS 保存说明</button>
        <button type="button" class="aid-btn aid-reset" data-aid="reset">重置为空白状态</button>
      </div>
    </div>
    <button type="button" class="aid-fab" data-act="toggle-aid"><i></i><span>预览控制台</span></button>
  </div>`;
}

function footerHTML() {
  return `<footer class="concept-footer">
    <div class="footer-links">
      <a href="https://github.com/MadLife77/Tujia-Tool" target="_blank" rel="noopener">GitHub</a>
      <button type="button" data-act="nav" data-page="guide">使用须知</button>
      <a href="https://tj.qdqqd.com" target="_blank" rel="noopener">tj.qdqqd.com</a>
    </div>
    <p>©2026 图夹工具 · 永久免费</p>
    <p>Github 作者 MadLife77 整合生成 · 版本 v2.4.5</p>
  </footer>`;
}

function hiddenInputsHTML() {
  return `
    <input type="file" class="js-file-cover" accept="image/*,video/*" hidden>
    <input type="file" class="js-file-hidden" multiple hidden>
    <input type="file" class="js-file-unpack" accept="image/*,video/*" hidden>`;
}

function buildAppHTML(style, state) {
  const splitRailPack = style === 'split' ? `<aside class="right-rail">${packContextCard()}</aside>` : '';
  const splitRailUnpack = style === 'split' ? `<aside class="right-rail">${unpackContextCard()}</aside>` : '';
  const packView = `${viewHead(style, 'pack')}
    <div class="work-layout anim-in" style="--d:80ms">
      <div class="primary-col">
        <section class="surface-card config-card pack-card">
          <div class="card-topbar">
            <div class="card-topbar-title"><span class="card-topbar-icon">${icon('lock', 18)}</span><span>图片打包</span></div>
            <span class="mini-badge js-top-algo-badge">图夹PRO(防查)</span>
          </div>
          <div class="config-fields">
            ${coverBlock(state)}
            ${filesBlock(state)}
            ${algoBlock(state)}
          </div>
          ${packActionArea()}
        </section>
        ${packResultBlock()}
      </div>
      ${splitRailPack}
    </div>`;
  const unpackView = `${viewHead(style, 'unpack')}
    <div class="work-layout anim-in" style="--d:80ms">
      <div class="primary-col">
        <section class="surface-card config-card unpack-source-card">
          <div class="card-topbar">
            <div class="card-topbar-title"><span class="card-topbar-icon">${icon('unlock', 18)}</span><span>本地图片解密</span></div>
            <span class="mini-badge neutral">本地运行</span>
          </div>
          <div class="block-head unpack-group-head"><div class="block-head-left"><h3 class="block-title">本地图片解密</h3></div></div>
          ${unpackBlockBody()}
          <p class="group-footnote">仅本地图片选择框与解包结果区域响应解包拖放。</p>
        </section>
        <div class="unpack-result-flow">${unpackResultCard()}</div>
      </div>
      ${splitRailUnpack}
    </div>`;
  return `
    <div class="concept-shell theme-${style}" id="tj-root">
      ${renderTopNav(style, state)}
      <main class="concept-main">
        <div class="page-stage js-page-stage">
          <section class="page-view" data-view="pack" ${state.page !== 'pack' ? 'hidden' : ''}>${packView}</section>
          <section class="page-view" data-view="unpack" ${state.page !== 'unpack' ? 'hidden' : ''}>${unpackView}</section>
          <section class="page-view" data-view="guide" ${state.page !== 'guide' ? 'hidden' : ''}>${renderGuidePage(style)}</section>
        </div>
      </main>
      ${footerHTML()}
      ${previewAidHTML()}
      ${modalsHTML()}
      ${hiddenInputsHTML()}
      <div class="toast-root"><div class="app-toast js-app-toast" role="status" aria-live="polite"></div></div>
    </div>`;
}
