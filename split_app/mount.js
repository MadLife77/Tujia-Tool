/* 启动入口：先把真实引擎离屏挂载初始化，再挂载全屏 Apple Split UI iframe */
(function () {
  function boot() {
    const body = document.body;
    body.style.margin = '0';
    body.style.padding = '0';
    body.style.overflow = 'hidden';
    body.style.background = '#f5f5f7';

    const iframe = document.createElement('iframe');
    iframe.id = 'tj-ui-surface';
    iframe.title = '图夹工作台';
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;border:0;z-index:2147483647;background:#f5f5f7;opacity:0;transition:opacity .32s ease;';
    body.appendChild(iframe);

    const idoc = iframe.contentDocument;
    idoc.open();
    idoc.write('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><style>' + UI_IFRAME_CSS + '</style></head><body class="theme-split is-booting"><div id="app-mount"></div></body></html>');
    idoc.close();

    window.__TJ_PROD__ = true;
    const api = createInstance(iframe, 'split', { initialPage: 'pack' });
    window.__tjUiApi = api;
    iframe.style.opacity = '1';

    const runBridge = () => {
      if (!window.TjEngine) return;
      window.TjEngine.init().then(() => {
        if (api.prod && api.state.format !== 'custom') api.prod.randomCover(api.state.format === 'gif' ? 'gif' : 'png', false);
      }).catch(err => console.error('Engine init error', err));
    };
    setTimeout(runBridge, 200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50));
  else setTimeout(boot, 50);
})();
