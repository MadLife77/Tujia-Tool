const PAGE_META = {
  pack: { nav: '制作图夹', short: '打包', icon: 'lock' },
  unpack: { nav: '图片解包', short: '解包', icon: 'unlock' },
  guide: { nav: '使用须知', short: '须知', icon: 'info' }
};
const PAGE_ORDER = ['unpack', 'pack', 'guide'];

function collapseRegion(inner, open, cls) {
  return `<div class="collapse-region ${cls || ''} ${open ? 'is-open' : ''}" ${open ? '' : 'inert'}><div class="collapse-inner">${inner}</div></div>`;
}
function blockSection(key, title, sub, body, open, extraClass, footnote) {
  return `<section class="field-block ${extraClass || ''} ${open ? '' : 'is-collapsed'}" data-block-key="${key}">
    <div class="block-head">
      <div class="block-head-left">
        <span class="block-kicker">STEP 0${key === 'cover' ? '1' : key === 'files' ? '2' : '3'}</span>
        <h3 class="block-title">${esc(title)}</h3>
        ${sub ? `<p class="block-sub">${esc(sub)}</p>` : ''}
      </div>
      <button type="button" class="collapse-arrow-btn" data-act="toggle-block" data-block="${key}" aria-expanded="${open ? 'true' : 'false'}" aria-label="展开或收起${esc(title)}">${icon('chevronDown', 15)}</button>
    </div>
    ${collapseRegion(`<div class="collapse-content">${body}${footnote ? `<p class="group-footnote">${esc(footnote)}</p>` : ''}</div>`, open, `js-block-region-${key}`)}
  </section>`;
}
function modeSwitchSeg(activePage) {
  const idx = activePage === 'unpack' ? 0 : 1;
  return `<div class="seg-control js-mode-seg" style="--seg-count:2" role="group" aria-label="切换打包或解包">
    <span class="seg-thumb" style="transform:translateX(${idx * 100}%)"></span>
    <button type="button" class="${idx === 0 ? 'is-active' : ''}" data-act="nav" data-page="unpack" aria-pressed="${idx === 0}">图片解包</button>
    <button type="button" class="${idx === 1 ? 'is-active' : ''}" data-act="nav" data-page="pack" aria-pressed="${idx === 1}">制作图夹</button>
  </div>`;
}
function viewHead(style, page) {
  const map = {
    pack: {
      pure: ['图夹工具 · 本地隐私容器', '把文件，藏进一张图。', '选择一张表图，藏入多个文件。全程在本地完成，不上传任何数据。'],
      split: ['图夹工作台', '制作图夹', '配置表图与隐藏文件，右侧实时查看预览、参数和输出命名。'],
      grouped: ['', '制作图夹', '将多个文件藏进一张看似普通的图片中。'],
      dark: ['TUJIA · ON-DEVICE', '隐私封装，不动声色。', '图夹PRO 防查与极速混淆，全程在本地完成。']
    },
    unpack: {
      pure: ['本地图片解密', '看似一张图，不止一张图。', '选择本地图夹图片，一键还原其中隐藏的文件。'],
      split: ['图夹工作台', '图片解包', '导入本地图夹图片，在右侧预览、多选并批量保存结果。'],
      grouped: ['', '图片解包', '支持本地图夹图片与带密码的图夹PRO文件。'],
      dark: 'default'
    },
    guide: {
      pure: ['使用须知', '简单上手，安心分享。', '一分钟了解图夹的使用方式、算法差异与平台保存说明。'],
      split: ['帮助与支持', '使用须知', '从快速上手到命名规则，关键信息集中在这里。'],
      grouped: ['', '使用须知', '使用图夹前建议了解的说明与常见问题。'],
      dark: ['GUIDE & PRIVACY', '简单上手，安心分享。', '功能说明、算法对比与免责声明。']
    },
  };
  let item = map[page][style];
  if (item === 'default') item = ['本地解包 · 多选与批量保存', '还原被藏起的细节。', '支持图夹PRO密码验证、全选/反选、批量下载与拖放解析。'];
  const [eyebrow, title, sub] = item;
  const isMain = page === 'pack' || page === 'unpack';
  const rowLayout = style === 'grouped' || style === 'split' || style === 'dark';
  const titleBlock = `<h1 class="view-title">${esc(title)}</h1><p class="view-subtitle">${esc(sub)}</p>`;
  const segHTML = isMain ? `<div class="head-seg">${modeSwitchSeg(page)}</div>` : '';
  const bodyHTML = rowLayout ? `<div class="view-head-row"><div>${titleBlock}</div>${segHTML}</div>` : `${titleBlock}${segHTML}`;
  return `<header class="view-head anim-in">${eyebrow && style !== 'grouped' ? `<div class="view-eyebrow">${esc(eyebrow)}</div>` : ''}${bodyHTML}</header>`;
}

function renderTopNav(style, state) {
  if (style === 'grouped') {
    return `<header class="top-nav"><div class="top-nav-inner grouped-nav-inner">
      <div class="gn-left"><button type="button" class="text-btn" data-act="open-modal" data-modal="nav">目录</button></div>
      <button type="button" class="gn-title" data-act="nav" data-page="pack">图夹工具</button>
      <div class="gn-right"><button type="button" class="text-btn" data-act="open-modal" data-modal="announcement">公告</button></div>
    </div></header>`;
  }
  const links = PAGE_ORDER.map(p => `<button type="button" class="nav-link ${state.page === p ? 'is-active' : ''}" data-act="nav" data-page="${p}">${PAGE_META[p].nav}</button>`).join('');
  const drawerLinks = PAGE_ORDER.map(p => `<button type="button" class="${state.page === p ? 'is-active' : ''}" data-act="nav" data-page="${p}"><span>${PAGE_META[p].nav}</span>${icon('chevronRight', 15)}</button>`).join('');
  return `<header class="top-nav">
    <div class="top-nav-inner">
      <button type="button" class="brand" data-act="nav" data-page="pack"><span class="brand-mark">${brandMarkSVG()}</span><span>图夹</span></button>
      <nav class="nav-links" aria-label="主导航">${links}</nav>
      <div class="nav-actions">
        <span class="local-indicator"><span class="status-dot"></span>本地处理</span>
        <button type="button" class="icon-btn" data-act="open-modal" data-modal="announcement" aria-label="系统公告" title="系统公告">${icon('bell', 18)}<span class="notice-dot"></span></button>
        <button type="button" class="icon-btn mobile-menu-btn" data-act="toggle-nav-drawer" aria-label="打开菜单" aria-expanded="false">${icon('menu', 19)}</button>
      </div>
    </div>
    <div class="nav-drawer js-nav-drawer">${drawerLinks}</div>
  </header>`;
}

function recentItemsHTML(state) {
  if (!state.recent.length) return '';
  return state.recent.map((item, idx) => `<div class="recent-cell ${state.selectedRecentId === item.id ? 'is-active' : ''}" data-recent-id="${esc(item.id)}">
    <button type="button" class="recent-pick" data-act="pick-recent" data-id="${esc(item.id)}" title="${esc(item.name)}">
      <span class="recent-thumb-wrap" style="display:block">${item.url ? `<img src="${item.url}" alt="">` : icon('film', 24)}</span>
      <span class="recent-ext">${esc(item.ext)}</span>
    </button>
    <button type="button" class="recent-remove" data-act="remove-recent" data-id="${esc(item.id)}" aria-label="删除此缓存">×</button>
  </div>`).join('');
}

function coverBlock(state) {
  const formatIndex = { gif: 0, png: 1, custom: 2 }[state.format] ?? 1;
  const body = `
    <div class="block-body cover-body">
      <div class="cover-toolbar">
        <span class="cover-toolbar-label">表图来源</span>
        <div class="seg-control seg-compact js-format-seg" style="--seg-count:3" role="group" aria-label="表图格式">
          <span class="seg-thumb" style="transform:translateX(${formatIndex * 100}%)"></span>
          <button type="button" class="${state.format === 'gif' ? 'is-active' : ''}" data-act="format" data-value="gif" aria-pressed="${state.format === 'gif'}">GIF</button>
          <button type="button" class="${state.format === 'png' ? 'is-active' : ''}" data-act="format" data-value="png" aria-pressed="${state.format === 'png'}">PNG</button>
          <button type="button" class="${state.format === 'custom' ? 'is-active' : ''}" data-act="format" data-value="custom" aria-pressed="${state.format === 'custom'}">自定义</button>
        </div>
      </div>
      <div class="cover-stage">
        <div class="cover-frame">
          <img data-cover-current="1" class="js-cover-anim" alt="当前表图预览">
          <span class="cover-badge js-cover-badge">PNG</span>
        </div>
        <div class="cover-info-row">
          <div class="cover-meta-text"><strong class="js-cover-format">PNG格式</strong><span class="js-cover-size">640 × 480</span></div>
          <button type="button" class="btn btn-secondary btn-sm shuffle-btn js-shuffle-btn" data-act="shuffle-cover">${icon('refresh', 15)}<span>换一张</span></button>
        </div>
      </div>
      ${collapseRegion(`<div class="collapse-content-tight"><div class="custom-cover-panel">
        <div class="custom-actions-row">
          <button type="button" class="btn btn-outline btn-sm" data-act="pick-cover">${icon('upload', 14)} 上传自定义表图</button>
          <button type="button" class="text-btn muted" data-act="back-random">${icon('arrowLeft', 13)} 返回随机表图</button>
        </div>
        <div class="recent-section">
          <div class="mini-label"><span>最近选择</span><span>最多 5 张 · 显示真实后缀</span></div>
          <div class="recent-list js-recent-list">${recentItemsHTML(state)}</div>
          <p class="recent-empty js-recent-empty" ${state.recent.length ? 'hidden' : ''}>暂无自定义表图缓存，选择图片后会保留最近 5 张。</p>
        </div>
        <div class="convert-note js-convert-note" hidden>${icon('sparkles', 14)}<span>表图正在转化…</span></div>
      </div></div>`, state.format === 'custom', 'js-custom-cover-region')}
    </div>`;
  return blockSection('cover', '表图', '外层展示的图片，支持随机与自定义', body, true, 'block-cover', '支持 GIF、PNG 随机表图；自定义 JPG、JPEG、WebP 在图夹PRO下自动转为 PNG。');
}

function filesBlock(state) {
  const body = `
    <div class="block-body files-body">
      <div class="drop-zone js-hidden-drop" data-drop="hidden" data-act="pick-files" tabindex="0">
        <div class="drop-icon">${icon('upload', 21)}</div>
        <div class="drop-text-wrap">
          <div class="drop-title">选择隐藏文件</div>
          <div class="drop-hint"><span class="drop-desktop-hint">点击选择，或将文件拖放到此处</span><span class="drop-mobile-hint">点击从设备选择文件</span></div>
        </div>
        <span class="row-chevron">›</span>
      </div>
      <div class="drop-subrow">
        ${IS_PROD ? '' : `<button type="button" class="text-btn" data-act="demo-files">${icon('plus', 14)} 填入示例文件</button>`}
        <span class="files-summary-text js-files-summary"></span>
      </div>
      <div class="file-list-shell js-file-list-shell">
        <div class="file-list js-file-list"></div>
        <div class="file-scroll-rail js-file-scroll-rail" data-key="hidden" hidden aria-hidden="true">
          <button type="button" class="file-scroll-btn js-file-scroll-up" data-act="list-scroll-step" data-key="hidden" data-dir="-1" aria-label="向上滚动文件列表">${icon('chevronUp', 13)}</button>
          <div class="file-scroll-track js-file-scroll-track" title="点击或拖动滑块浏览文件"><div class="file-scroll-thumb js-file-scroll-thumb"></div></div>
          <button type="button" class="file-scroll-btn js-file-scroll-down" data-act="list-scroll-step" data-key="hidden" data-dir="1" aria-label="向下滚动文件列表">${icon('chevronDown', 13)}</button>
        </div>
      </div>
    </div>`;
  return blockSection('files', '隐藏文件', '要藏进图夹里的图片、视频或任意文件', body, true, 'block-files', '拖入隐藏文件只会加入待打包列表并刷新预览，不会自动开始打包。');
}

function algoBlock(state) {
  const algoOption = (value, title, desc, meta, tag) => {
    const on = state.algorithm === value;
    return `<button type="button" class="choice-card js-algo-card ${on ? 'is-selected' : ''}" data-act="algo" data-value="${value}" aria-pressed="${on}">
      <span class="radio-dot"><span></span></span>
      <span class="choice-text">
        <span class="choice-title">${esc(title)}${tag ? `<span class="choice-tag">${esc(tag)}</span>` : ''}</span>
        <span class="choice-desc">${esc(desc)}</span>
        <span class="choice-meta">${esc(meta)}</span>
      </span>
      <span class="row-check">${icon('check', 18)}</span>
    </button>`;
  };
  const body = `
    <div class="block-body algo-body">
      <div class="algo-options">
        ${algoOption('stegano', '图夹PRO(防查)', '防 AI 检测，适合社交平台传播', '更安全 · 支持可选密码', '默认推荐')}
        ${algoOption('dynamic', '动态混淆(极速)', '动态混淆，速度快', '极速处理 · 适合快速分享', '')}
      </div>
      ${collapseRegion(`<div class="collapse-content-tight"><div class="field-row">
        <div class="field-label-row"><label class="field-label" for="tjEncryptPwd">图夹密码</label><span class="field-value-badge js-pwd-state-label">可选</span></div>
        <div class="input-affix">
          <input type="text" id="tjEncryptPwd" class="text-input js-input-encrypt-pwd" placeholder="留空则不设密码" autocomplete="off" data-input="password" value="${esc(state.password)}">
        </div>
        <p class="field-helper">文件名形如「【图夹PRO】_密码你的密码_水印文字_时间」（后缀随输出格式为 .png 或 .gif；密码或水印留空则不添加对应段），请牢记密码。</p>
      </div></div>`, state.algorithm === 'stegano', 'js-password-region')}
      <div class="field-row">
        <div class="field-label-row"><label class="field-label" for="tjWatermark">水印文字</label><span class="field-value-badge">高对比自适应</span></div>
        <input type="text" id="tjWatermark" class="text-input js-input-watermark" maxlength="20" placeholder="图夹" value="${esc(state.watermark)}" data-input="watermark" autocomplete="off">
        <p class="field-helper">水印位于左上角，不填充容器底色：浅底黑字黑框，深底白字白框，红底蓝字蓝框，其他彩色底自动选高对比色。GIF 输出保留原动图动画。</p>
      </div>
    </div>`;
  return blockSection('algo', '算法与选项', '图夹PRO默认开启，可手动切换且不记忆', body, true, 'block-algo', '图夹PRO默认开启，保留手动切换但不持久化；选择PRO且自定义表图为JPG/JPEG/WebP时会自动转PNG。');
}

function packActionArea() {
  return `<div class="action-area">
    ${collapseRegion(`<div class="collapse-content-tight"><div class="progress-inner-card">
      <div class="progress-head"><span class="js-pack-progress-label">正在准备表图…</span><span class="progress-pct js-pack-progress-pct">0%</span></div>
      <div class="progress-track"><div class="progress-fill js-pack-progress-fill"></div></div>
      <div class="progress-sub"><span>${IS_PROD ? '本地 Worker 真实打包处理' : '本地 Worker 处理（界面演示）'}</span><span class="js-pack-progress-frac">0.00M / 0.00M</span></div>
    </div></div>`, false, 'js-pack-progress-region')}
    <div class="primary-action-row">
      <button type="button" class="btn btn-primary btn-lg btn-pack-primary js-pack-submit" data-act="pack">${icon('sparkles', 18)}<span>制作图夹</span></button>
      <button type="button" class="btn btn-secondary btn-lg" data-act="reset-pack">重置</button>
    </div>
    <div class="privacy-caption">${icon('lock', 13)}<span>完全在浏览器本地处理，文件不会上传到任何服务器</span></div>
  </div>`;
}

function packResultBlock() {
  const inner = `<section class="surface-card result-card pack-result-card">
    <div class="result-card-head">
      <div class="result-card-title">${icon('box', 19)}<span>打包结果</span></div>
      <button type="button" class="text-btn muted" data-act="clear-pack-result">${icon('trash', 13)} 清空</button>
    </div>
    <div class="pack-result-inner">
      <div class="pack-result-preview" data-act="preview-pack" title="点击预览大图"><img class="js-pack-result-img" alt="生成的图夹预览"></div>
      <div class="pack-result-info">
        <div class="success-line"><span class="success-icon">${icon('check', 14)}</span><span>${IS_PROD ? '打包成功！' : '打包成功！（演示结果）'}</span></div>
        <div class="filename-chip"><span class="js-pack-result-name"></span><button type="button" class="icon-btn" data-act="copy-result-name" aria-label="复制文件名" title="复制文件名">${icon('copy', 14)}</button></div>
        <div class="result-meta js-pack-result-meta"></div>
        <div class="result-badges js-pack-result-badges"></div>
        <div class="result-actions-row">
          <button type="button" class="btn btn-primary btn-sm" data-act="mock-download-pack">${icon('download', 15)} 下载图夹</button>
          <button type="button" class="btn btn-secondary btn-sm" data-act="preview-pack">${icon('eye', 15)} 预览</button>
          <button type="button" class="text-btn" data-act="open-modal" data-modal="ios">iOS 保存方法</button>
        </div>
        <div class="result-footnote">${IS_PROD ? '本地真实加密生成，点击下方「下载图夹」保存到设备。' : '预览壳子不执行真实加密，此处展示完成态、命名规则与保存入口。'}</div>
      </div>
    </div>
  </section>`;
  return collapseRegion(inner, false, 'js-pack-result-region');
}

function packContextCard() {
  return `<section class="surface-card context-card js-context-preview-card">
    <div class="preview-toolbar" style="margin-bottom:14px"><h3>实时预览</h3><span class="mini-badge js-preview-ext-badge">PNG</span></div>
    <div class="cover-frame"><img class="js-output-preview-img" alt="带水印输出实时预览"></div>
    <div class="spec-list">
      <div class="spec-row"><span>输出格式</span><strong class="js-spec-format">PNG (.png)</strong></div>
      <div class="spec-row"><span>水印样式</span><span class="mini-badge neutral js-watermark-mode-badge">浅底 · 黑字黑框</span></div>
      <div class="spec-row"><span>隐藏文件</span><strong class="js-spec-files"></strong></div>
      <div class="spec-row"><span>使用算法</span><strong class="js-spec-algo">图夹PRO(防查)</strong></div>
      <div class="spec-row"><span>输出命名</span><span class="js-spec-name" style="font-family:var(--font-mono);font-size:11.5px"></span></div>
    </div>
    <div class="privacy-caption" style="margin-top:14px">${icon('lock', 12)}<span>预览即水印实际效果 · 打包结果可全屏查看</span></div>
  </section>`;
}

function unpackBlockBody() {
  return `<div class="block-body">
    <div class="drop-zone unpack-drop js-unpack-drop" data-drop="unpack" data-act="pick-unpack" tabindex="0">
      <div class="drop-icon">${icon('image', 22)}</div>
      <div class="drop-text-wrap">
        <div class="drop-title">选择本地图片</div>
        <div class="drop-hint"><span class="drop-desktop-hint">支持点击选择或拖入图夹图片，也支持拖入解包结果再次解析</span><span class="drop-mobile-hint">点击从相册或文件选择图片</span></div>
      </div>
      <span class="row-chevron">›</span>
    </div>
    <div class="cover-info-row js-unpack-source-row" style="padding:0 2px" hidden>
      <div class="cover-meta-text"><strong class="js-unpack-source-name"></strong><span class="js-unpack-source-size"></span></div>
      <button type="button" class="text-btn muted" data-act="pick-unpack">更换图片</button>
    </div>
    <div class="unpack-demo-row" ${IS_PROD ? 'hidden style="display:none"' : ''}>
      <span>流程演示：</span>
      <button type="button" class="text-btn" data-act="demo-unpack">普通图夹示例</button>
      <span>·</span>
      <button type="button" class="text-btn" data-act="demo-unpack-pro">带密码 PRO 示例</button>
    </div>
    ${collapseRegion(`<div class="collapse-content-tight"><div class="progress-inner-card">
      <div class="progress-head"><span class="js-unpack-progress-label">正在读取本地文件…</span><span class="progress-pct js-unpack-progress-pct">0%</span></div>
      <div class="progress-track"><div class="progress-fill js-unpack-progress-fill"></div></div>
      <div class="progress-sub"><span>${IS_PROD ? '本地 Worker 真实解包处理' : '本地并行解包（界面演示）'}</span><span>文件不上传</span></div>
    </div></div>`, false, 'js-unpack-progress-region')}
  </div>`;
}

function unpackResultCard() {
  const bulkInner = `<div>
    <div class="bulk-bar">
      <span class="loaded-label"><span class="status-dot"></span>加载完成</span>
      <button type="button" class="bulk-btn" data-act="select-all">全选</button>
      <button type="button" class="bulk-btn" data-act="invert-selection">反选</button>
      <span class="selected-count-text js-selected-count">已选择 0 个文件</span>
      <span class="bulk-fraction js-unpack-fraction">0/0</span>
    </div>
    <div class="bulk-download-row">
      <span>未勾选时默认下载全部</span>
      <button type="button" class="btn btn-outline btn-sm js-batch-download-btn" data-act="batch-download">${icon('download', 14)}<span class="js-batch-download-label">批量下载</span></button>
    </div>
  </div>`;
  return `<section class="surface-card result-card unpack-result-card">
    <div class="result-card-head">
      <div class="result-card-title">${icon('folder', 19)}<span>解包结果</span></div>
      <button type="button" class="text-btn muted js-clear-unpack-btn" data-act="clear-unpack">${icon('trash', 13)} 清空</button>
    </div>
    <div class="results-group-box">
      ${collapseRegion(bulkInner, false, 'js-bulk-region')}
      <div class="file-list-shell unpack-scroll-shell js-unpack-scroll-shell">
        <div class="unpack-results-list js-unpack-list"></div>
        <div class="file-scroll-rail js-file-scroll-rail" data-key="unpack" hidden aria-hidden="true">
          <button type="button" class="file-scroll-btn js-file-scroll-up" data-act="list-scroll-step" data-key="unpack" data-dir="-1" aria-label="向上滚动解包结果">${icon('chevronUp', 13)}</button>
          <div class="file-scroll-track js-file-scroll-track" title="点击或拖动滑块浏览解包结果"><div class="file-scroll-thumb js-file-scroll-thumb"></div></div>
          <button type="button" class="file-scroll-btn js-file-scroll-down" data-act="list-scroll-step" data-key="unpack" data-dir="1" aria-label="向下滚动解包结果">${icon('chevronDown', 13)}</button>
        </div>
      </div>
      ${collapseRegion(`<div class="empty-state">
        <div class="empty-icon">${icon('box', 25)}</div>
        <h4>解包结果将显示在这里</h4>
        <p>${IS_PROD ? '选择一张本地图夹图片开始解析。' : '选择一张本地图夹图片，或点击上方示例体验完整解包流程。'}</p>
      </div>`, true, 'js-unpack-empty-region')}
    </div>
  </section>`;
}

function unpackResultItemHTML(f) {
  const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [null, 'FILE'])[1].toUpperCase();
  const media = f.thumb ? `<img src="${f.thumb}" alt="${esc(f.name)}" draggable="false">` : `<div class="file-kind-icon">${icon(f.kind === 'video' ? 'film' : 'fileText', 30)}</div>`;
  return `<article class="result-item${f.selected ? ' is-selected' : ''}" data-result-id="${esc(f.id)}" draggable="true">
    <div class="result-media">${media}<span class="result-ext">${esc(ext)}</span></div>
    <div class="result-body"><strong class="result-name" title="${esc(f.name)}">${esc(f.name)}</strong><span class="result-size">${esc(f.size)}${f.encrypted ? ' · PRO' : ''}</span></div>
    <div class="result-actions">
      <button type="button" class="result-act" data-act="result-download" data-id="${esc(f.id)}">${icon('download', 13)}<span>下载</span></button>
      <button type="button" class="result-act" data-act="result-preview" data-id="${esc(f.id)}">${icon('eye', 13)}<span>预览</span></button>
      <button type="button" class="result-act btn-select" data-act="result-select" data-id="${esc(f.id)}" aria-pressed="${f.selected ? 'true' : 'false'}"><span class="check-circle">${icon('check', 11)}</span><span>选择</span></button>
    </div>
  </article>`;
}
function renderGuidePage(style) {
  return `${viewHead(style, 'guide')}
  <div class="guide-content anim-in" style="--d:70ms">
    <section class="surface-card guide-hero-card">
      <div class="guide-hero-top">
        <div><h2>三步做出一张图夹</h2><p class="guide-hero-sub">不需要注册，也不需要把文件交给任何服务器。</p></div>
        <button type="button" class="btn btn-primary btn-sm" data-act="nav" data-page="pack">立即制作 ${icon('arrowRight', 14)}</button>
      </div>
      <div class="steps-grid">
        <div class="guide-step"><div class="step-circle">1</div><h3>选择表图</h3><p>使用内置随机 GIF / PNG 表图，或上传自己喜欢的图片作为外层封面。</p></div>
        <div class="guide-step"><div class="step-circle">2</div><h3>放入里图与文件</h3><p>选择要隐藏的多个文件。也可以直接把本地图片拖入打包区域。</p></div>
        <div class="guide-step"><div class="step-circle">3</div><h3>生成图夹</h3><p>默认图夹PRO防查算法，一键在本机生成图片，按平台规则保存即可。</p></div>
      </div>
    </section>
    <div class="guide-grid">
      <section class="surface-card info-card">
        <h3>算法怎么选</h3>
        <div class="compare-cols">
          <div class="mini-plan is-pro"><h4>图夹PRO(防查) <span class="mini-badge">默认</span></h4><ul><li>防 AI 检测更安全</li><li>支持可选图夹密码</li><li>JPG / WebP 自动转 PNG</li><li>适合社交平台传播</li></ul></div>
          <div class="mini-plan"><h4>动态混淆(极速)</h4><ul><li>动态混淆算法</li><li>处理速度快</li><li>适合快速分享</li><li>无需密码设置</li></ul></div>
        </div>
      </section>
      <section class="surface-card info-card">
        <h3>本地处理与多端</h3>
        <div class="spec-row"><span>隐私保护</span><strong>100% 本地处理 · 文件不上传</strong></div>
        <div class="spec-row"><span>永久域名</span><span class="domain-row"><strong>tj.qdqqd.com</strong><button type="button" class="text-btn icon-btn" style="width:26px;height:26px" data-act="copy-domain" aria-label="复制域名">${icon('copy', 13)}</button></span></div>
        <div class="spec-row"><span>超大文件</span><strong>建议使用电脑或分批打包</strong></div>
        <div class="spec-row"><span>多端支持</span><span class="domain-row"><strong>Windows · Android · iOS · Web</strong><button type="button" class="text-btn" data-act="open-modal" data-modal="ios">iOS 保存</button></span></div>
      </section>
      <div class="acc-list span-all">
        ${accordionItem('accordion-q1', '为什么默认使用图夹PRO(防查)？', '为提升社交平台传播的兼容性，三端（网页、EXE、APK）默认统一使用「图夹PRO(防查)」。你仍可手动切换为「动态混淆(极速)」，每次打开页面会恢复默认PRO，不会记住上次选择。', true)}
        ${accordionItem('accordion-q2', '自定义图片与「最近选择」有什么规则？', '支持 GIF / PNG 随机表图和自定义上传。使用图夹PRO且自定义表图为 JPG、JPEG 或 WebP 时，页面会自动转为 PNG，提示「表图正在转化」与「转化已完成」。最近选择最多缓存 5 张，并在缩略图下方显示真实小写后缀（如 .jpg、.png）。', false)}
        ${accordionItem('accordion-q3', '解包结果如何多选和批量保存？', '解包完成后支持「全选 / 反选」与单卡「选择」，右侧实时显示「已选择 N 个文件」。每个结果提供「下载 / 预览 / 选择」三个等宽操作；底部支持批量下载（选中部分或全部）。解包结果图片也可以再次拖入解包区域。', false)}
        ${accordionItem('accordion-q4', 'iOS 设备如何保存图片？', '由于 iOS 对直接下载的限制，iOS 设备可选择在 Safari 新标签页长按图片「存储到照片」，或通过系统分享按钮「储存到文件」。点击下方按钮查看图文步骤。', false, `<button type="button" class="btn btn-outline btn-sm" data-act="open-modal" data-modal="ios">${icon('smartphone', 14)} 查看 iOS 保存图文指南</button>`)}
      </div>
      <section class="surface-card info-card">
        <h3>系统公告与教程</h3>
        <ul class="update-list">
          <li>${icon('check', 14)}<span>全面适配 iOS / 安卓系统，三端体验一致</span></li>
          <li>${icon('check', 14)}<span>默认图夹PRO，选择框加高，主卡片支持平滑折叠</span></li>
          <li>${icon('check', 14)}<span>本地表图实际加载：单文件 / APK / EXE 内置 12 张（6 PNG + 6 GIF）；完整目录部署网站为 120 张（60 PNG + 60 GIF）</span></li>
        </ul>
        <div class="result-actions-row">
          <a class="btn btn-primary btn-sm" href="https://tj.qdqqd.com/help" target="_blank" rel="noopener">使用指南 + 教学视频 ${icon('arrowUpRight', 13)}</a>
          <button type="button" class="btn btn-secondary btn-sm" data-act="open-modal" data-modal="announcement">查看 v2.4.5 公告</button>
        </div>
      </section>
      <section class="surface-card info-card disclaimer-card">
        <h3>免责声明</h3>
        <p>本页面仅供技术研究使用，使用者做出的行为及后果本站概不负责。</p>
        <p>打包 / 解包由浏览器本地处理，速度快慢由设备性能决定！</p>
        <p>软件由 Github 作者 MadLife77 整合生成。</p>
      </section>
    </div>
  </div>`;
}

function accordionItem(id, title, body, open, extraHTML) {
  return `<div class="acc-item ${open ? 'is-open' : ''}" data-acc-id="${id}">
    <button type="button" class="acc-trigger" data-act="toggle-acc" aria-expanded="${open ? 'true' : 'false'}"><span>${esc(title)}</span><span class="chevron">${icon('chevronDown', 16)}</span></button>
    ${collapseRegion(`<div class="acc-content">${esc(body)}${extraHTML ? `<div style="margin-top:12px">${extraHTML}</div>` : ''}</div>`, open)}
  </div>`;
}
