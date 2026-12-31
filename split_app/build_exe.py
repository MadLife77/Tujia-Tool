import base64
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DIST = REPO / 'dist'
DESKTOP = Path.home() / 'Desktop'
PY = sys.executable
WORK = Path(r'C:\Users\Madlife\AppData\Local\Temp\tj-split-exe-build')
WORK.mkdir(parents=True, exist_ok=True)


def make_icon() -> bytes:
    s = 512
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([16, 16, s - 16, s - 16], radius=116, fill=(0, 113, 227, 255))
    # inner photo card (Apple minimal geometric)
    d.rounded_rectangle([118, 130, 394, 382], radius=44, fill=(255, 255, 255, 255))
    d.ellipse([170, 176, 232, 238], fill=(0, 113, 227, 255))
    d.polygon([(140, 350), (218, 266), (272, 322), (316, 276), (372, 350)], fill=(0, 113, 227, 255))
    ico_path = WORK / 'app.ico'
    im.save(ico_path, format='ICO', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    png_path = WORK / 'icon.png'
    im.resize((128, 128), Image.LANCZOS).save(png_path, format='PNG')
    return png_path.read_bytes()


def main():
    subprocess.run([PY, str(ROOT / 'build.py')], check=True)
    png_bytes = make_icon()
    b64 = base64.b64encode(png_bytes).decode('ascii')

    html_path = DIST / '图夹工具-Split.html'
    text = html_path.read_text(encoding='utf-8')
    icon_tag = f'<link rel="icon" type="image/png" href="data:image/png;base64,{b64}">'
    if 'rel="icon"' not in text:
        text = text.replace('<title>', icon_tag + '\n<title>', 1)
        html_path.write_text(text, encoding='utf-8', newline='\n')

    bundle_html = WORK / 'app.html'
    bundle_html.write_bytes(html_path.read_bytes())

    exe_dist = WORK / 'out'
    subprocess.run([
        PY, '-m', 'PyInstaller',
        '--noconfirm', '--clean',
        '--onefile', '--noconsole',
        '--name', 'TujiaSplit',
        '--icon', str(WORK / 'app.ico'),
        '--distpath', str(exe_dist),
        '--workpath', str(WORK / 'work'),
        '--specpath', str(WORK / 'spec'),
        '--add-data', f'{bundle_html};.',
        str(ROOT / 'launcher.py'),
    ], check=True)

    built_exe = exe_dist / 'TujiaSplit.exe'
    assert built_exe.exists(), 'PyInstaller exe not found'

    targets = [
        DIST / '图夹工具-Split版.exe',
        DESKTOP / '图夹工具-Split版.exe',
    ]
    for t in targets:
        t.write_bytes(built_exe.read_bytes())
        print(f'EXE ready: {t} ({t.stat().st_size} bytes)')

    html_desktop = DESKTOP / '图夹工具-Split.html'
    html_desktop.write_bytes(html_path.read_bytes())
    print(f'HTML ready: {html_desktop}')


if __name__ == '__main__':
    main()
