import base64
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
SITE = REPO / 'site'
UI = ROOT / 'ui'
DIST = REPO / 'dist'
NODE = r'C:\Users\Madlife\Documents\vibe-tools\node-v22.24.0\node.exe'

ENGINE_SCRIPT_ORDER = [
    'vendor/noty.min.js',
    'vendor/zip.min.js',
    'naming-patch.js',
    'worker-manager.js',
    'worker-shim.js',
    'compat.js',
    'covers.js',
    'index.js',
    'ui-patch.js',
]


def extract_fn(src, name):
    marker = 'function ' + name + '('
    i = src.index(marker)
    b = src.index('{', i)
    depth = 0
    in_s = None
    esc = False
    for j in range(b, len(src)):
        ch = src[j]
        if in_s:
            if esc:
                esc = False
            elif ch == '\\':
                esc = True
            elif ch == in_s:
                in_s = None
            continue
        if ch in ('"', "'", '`'):
            in_s = ch
        elif ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                return src[i:j + 1]
    raise RuntimeError('Unclosed function ' + name)


def read_ui(name):
    return (UI / name).read_text(encoding='utf-8')


def main():
    wp = read_ui('watermark-preview.js')
    wm_fns = [extract_fn(wp, n) for n in [
        'drawRoundedWatermarkPath', 'sampleWatermarkColorStats', 'pickWatermarkContrastStyle', 'drawHighContrastWatermark'
    ]]
    bridge = (ROOT / 'bridge.js').read_text(encoding='utf-8').replace('/*__WM_IMPL__*/', '\n\n'.join(wm_fns))
    assert '</script>' not in bridge.lower()

    iframe_css = read_ui('base.css') + '\n' + read_ui('themes.css')
    ui_js = '\n\n'.join([
        'const UI_IFRAME_CSS = ' + json.dumps(iframe_css, ensure_ascii=False) + ';',
        'const COVER_DATA = ' + read_ui('covers.json') + ';',
        read_ui('icons.js'),
        read_ui('templates-core.js'),
        read_ui('templates-tools.js'),
        read_ui('watermark-preview.js'),
        read_ui('file-scroll.js'),
        read_ui('engine-utils.js'),
        read_ui('engine-main.js'),
        read_ui('prod-actions.js'),
        (ROOT / 'mount.js').read_text(encoding='utf-8'),
    ])
    assert '</script>' not in ui_js.lower()

    tmp = Path(tempfile.gettempdir()) / 'tj-split-build'
    tmp.mkdir(parents=True, exist_ok=True)
    (tmp / 'bridge.check.js').write_text(bridge, encoding='utf-8')
    (tmp / 'split-app.check.js').write_text(ui_js, encoding='utf-8')
    subprocess.run([NODE, '--check', str(tmp / 'bridge.check.js')], check=True)
    subprocess.run([NODE, '--check', str(tmp / 'split-app.check.js')], check=True)

    (SITE / 'bridge.js').write_text(bridge, encoding='utf-8', newline='\n')
    (SITE / 'split-app.js').write_text(ui_js, encoding='utf-8', newline='\n')

    icon_png = ROOT / 'assets' / 'icon.png'
    favicon_uri = 'data:image/png;base64,' + base64.b64encode(icon_png.read_bytes()).decode('ascii')

    engine_body = (ROOT / 'engine-body.html').read_text(encoding='utf-8')
    inline_scripts = json.loads((ROOT / 'engine-inline-scripts.json').read_text(encoding='utf-8'))
    for rel in ENGINE_SCRIPT_ORDER:
        assert (SITE / rel).exists(), f'missing site script {rel}'

    css_12 = (SITE / '12.css').read_text(encoding='utf-8')
    host_style = '''<style>
html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #f5f5f7 !important; width: 100% !important; height: 100% !important; }
#tj-engine-root { position: fixed !important; left: -14000px !important; top: 0 !important; width: 1280px !important; height: 1000px !important; overflow: hidden !important; pointer-events: none !important; }
</style>'''
    favicon_keep = '''<script>
(function(){
  function keep(){ var m=document.getElementById('tj-brand-favicon'); document.querySelectorAll('link[rel~="icon"]').forEach(function(l){ if(l!==m) l.remove(); }); if(m&&document.head.lastElementChild!==m) document.head.appendChild(m); }
  keep(); document.addEventListener('DOMContentLoaded', keep); window.addEventListener('load', keep);
})();
</script>'''
    head_open = f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
<link id="tj-brand-favicon" rel="icon" type="image/png" href="{favicon_uri}">
<title>图夹工具 v3.0.0 - 安全便捷的图片加密与隐藏分享工具</title>
<script>window.__TJ_PROD__ = true;</script>
'''
    body_open = f'''{host_style}
</head>
<body oncontextmenu="return false">
<div id="tj-engine-root">
{engine_body}
</div>
'''

    inline_script_tags = '\n'.join('<script>\n' + s + '\n</script>' for s in inline_scripts)

    # 1) site/index.html: formal project multi-file front-back integrated page
    src_tags = '\n'.join(f'<script src="./{rel}"></script>' for rel in ENGINE_SCRIPT_ORDER)
    site_html = (
        head_open
        + '<link rel="stylesheet" href="./12.css">\n'
        + body_open
        + src_tags + '\n'
        + inline_script_tags + '\n'
        + '<script src="./bridge.js"></script>\n<script src="./split-app.js"></script>\n'
        + favicon_keep + '\n</body>\n</html>\n'
    )
    (SITE / 'index.html').write_text(site_html, encoding='utf-8', newline='\n')
    print(f'wrote {SITE / "index.html"} ({len(site_html)} chars)')

    # 2) Single-file portable HTML: all scripts inline from site/ source
    inline_tags = []
    for rel in ENGINE_SCRIPT_ORDER:
        txt = (SITE / rel).read_text(encoding='utf-8')
        assert '</script>' not in txt.lower(), f'script close tag in {rel}'
        inline_tags.append('<script>\n' + txt + '\n</script>')
    single_html = (
        head_open
        + f'<style>\n{css_12}\n</style>\n'
        + body_open
        + '\n'.join(inline_tags) + '\n'
        + inline_script_tags + '\n'
        + '<script>\n' + bridge + '\n</script>\n'
        + '<script>\n' + ui_js + '\n</script>\n'
        + favicon_keep + '\n</body>\n</html>\n'
    )
    out_dist = DIST / '图夹工具-Split.html'
    out_dist.write_text(single_html, encoding='utf-8', newline='\n')
    print(f'wrote {out_dist} ({out_dist.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
