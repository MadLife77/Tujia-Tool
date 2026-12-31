from pathlib import Path
import base64
import subprocess

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
ASSETS.mkdir(parents=True, exist_ok=True)
WORK = Path(r'C:\Users\Madlife\AppData\Local\Temp\tj-icon-render')
WORK.mkdir(parents=True, exist_ok=True)

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
  <rect x="0" y="0" width="256" height="256" rx="76.8" fill="#1d1d1f"/>
  <g transform="translate(46.5,47.5) scale(6.78)" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
    <rect x="3.5" y="3.5" width="12" height="14" rx="3"/>
    <rect x="8.5" y="7.5" width="12" height="13" rx="3" fill="#ffffff" fill-opacity="0.18"/>
  </g>
</svg>'''
(ASSETS / 'icon.svg').write_text(svg, encoding='utf-8')

html = f'''<!DOCTYPE html><html><head><meta charset="UTF-8"><style>html,body{{margin:0;padding:0;background:transparent;overflow:hidden}}</style></head>
<body><div style="width:256px;height:256px;display:flex;align-items:center;justify-content:center">{svg.replace('width="512" height="512" ', 'width="256" height="256" ')}</div></body></html>'''
(WORK / 'icon.html').write_text(html, encoding='utf-8')

js = r'''
const { spawn } = require('child_process');
const fs = require('fs');
(async () => {
  const chrome = process.env.BROWSER_BIN || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const prof = 'C:\\Users\\Madlife\\AppData\\Local\\Temp\\tj-icon-prof-' + process.pid;
  const p = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise(r => { let b = ''; p.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) r(m[1]); }); });
  const ts = await (await fetch('http://127.0.0.1:' + new URL(wsUrl).port + '/json/list')).json();
  const ws = new WebSocket(ts.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const m = new Map();
  ws.addEventListener('message', ev => { const d = JSON.parse(ev.data); if (d.id && m.has(d.id)) { m.get(d.id)(d); m.delete(d.id); } });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; m.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 256, height: 256, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: 'file:///C:/Users/Madlife/AppData/Local/Temp/tj-icon-render/icon.html' });
  await new Promise(r => setTimeout(r, 1200));
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 256, height: 256, scale: 1 }, omitBackground: true });
  fs.writeFileSync(process.argv[2], Buffer.from(shot.result.data, 'base64'));
  ws.close(); p.kill(); process.exit(0);
})();
'''
(WORK / 'shot.js').write_text(js, encoding='utf-8')
raw_png = WORK / 'raw512.png'
subprocess.run([r'C:\Users\Madlife\Documents\vibe-tools\node-v22.24.0\node.exe', str(WORK / 'shot.js'), str(raw_png)], check=True)

from PIL import Image
im = Image.open(raw_png).convert('RGBA')
im.save(ASSETS / 'icon.png', format='PNG')
im.save(ASSETS / 'icon.ico', format='ICO', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
b64 = base64.b64encode((ASSETS / 'icon.png').read_bytes()).decode('ascii')
(ASSETS / 'favicon-uri.txt').write_text('data:image/png;base64,' + b64, encoding='ascii')
print('icon assets written to', ASSETS, 'png size:', (ASSETS / 'icon.png').stat().st_size)
