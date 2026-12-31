import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
UI = ROOT / 'ui'
NODE = r'C:\Users\Madlife\Documents\vibe-tools\node-v22.24.0\node.exe'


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
    wm_impl = '\n\n'.join(wm_fns)
    bridge = read_root('bridge.js').replace('/*__WM_IMPL__*/', wm_impl)
    import tempfile as _tf
    _bc_path = Path(_tf.gettempdir()) / 'tj-split-bridge.combined.js'
    _bc_path.write_text(bridge, encoding='utf-8')

    base_and_themes = read_ui('base.css') + '\n' + read_ui('themes.css')
    iframe_css = base_and_themes

    ui_js_parts = [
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
        read_root('mount.js'),
    ]
    combined_ui_js = '\n\n'.join(ui_js_parts)
    import tempfile
    tmp_check = Path(tempfile.gettempdir()) / 'tj-split-build'
    tmp_check.mkdir(parents=True, exist_ok=True)
    check_file = tmp_check / 'combined.check.js'
    check_file.write_text(combined_ui_js, encoding='utf-8')
    subprocess.run([NODE, '--check', str(check_file)], check=True)
    subprocess.run([NODE, '--check', str(_bc_path)], check=True)

    dist_html_path = REPO / 'dist' / '图夹工具v2.4.5.html'
    dist_html = dist_html_path.read_text(encoding='utf-8', errors='replace')

    styles = re.findall(r'<style[^>]*>[\s\S]*?</style>', dist_html)
    body_match = re.search(r'<body[^>]*>([\s\S]*)</body>', dist_html)
    assert body_match, 'dist html body missing'
    body_inner = body_match.group(1)
    scripts = []
    for m in re.finditer(r'<script([^>]*)>([\s\S]*?)</script>', dist_html):
        attrs = m.group(1).lower()
        if 'src=' in attrs or 'application/ld+json' in attrs or 'application/json' in attrs:
            continue
        scripts.append(m.group(2))
    body_no_scripts = re.sub(r'<script[\s\S]*?</script>', '', body_inner)
    print('engine scripts extracted:', len(scripts), 'styles:', len(styles))

    for s in scripts:
        assert '</script>' not in s.lower(), 'Unexpected </script> inside inline script block'

    engine_script_tags = '\n'.join('<script>\n' + s + '\n</script>' for s in scripts if s.strip())

    import base64 as _b64
    favicon_uri = 'data:image/png;base64,' + _b64.b64encode((ROOT / 'assets' / 'icon.png').read_bytes()).decode('ascii')
    html = f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="referrer" content="no-referrer">
<link id="tj-brand-favicon" rel="icon" type="image/png" href="{favicon_uri}">
<title>图夹工具 · Apple 工作台</title>
<script>window.__TJ_PROD__ = true;</script>
{chr(10).join(styles)}
<style>
html, body {{ margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #f5f5f7 !important; width: 100% !important; height: 100% !important; }}
#tj-engine-stage {{ position: fixed !important; left: -14000px !important; top: 0 !important; width: 1280px !important; height: 1000px !important; overflow: hidden !important; pointer-events: none !important; }}
</style>
</head>
<body>
<div id="tj-engine-stage">
{body_no_scripts}
</div>
{engine_script_tags}
<script>
{bridge}
</script>
<script>
{combined_ui_js}
</script>
<script>
(function() {{
  function keepBrandIcon() {{
    var mine = document.getElementById('tj-brand-favicon');
    document.querySelectorAll('link[rel~="icon"]').forEach(function(l) {{ if (l !== mine) l.remove(); }});
    if (mine && document.head.lastElementChild !== mine) document.head.appendChild(mine);
  }}
  keepBrandIcon();
  document.addEventListener('DOMContentLoaded', keepBrandIcon);
  window.addEventListener('load', keepBrandIcon);
}})();
</script>
</body>
</html>
'''
    assert '</script>' not in iframe_css.lower()
    out_dist = REPO / 'dist' / '图夹工具-Split.html'
    out_dist.write_text(html, encoding='utf-8', newline='\n')
    print(f'built {out_dist} ({out_dist.stat().st_size} bytes)')


def read_root(name):
    return (ROOT / name).read_text(encoding='utf-8')


if __name__ == '__main__':
    main()
