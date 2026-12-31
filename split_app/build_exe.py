import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DIST = REPO / 'dist'
DESKTOP = Path.home() / 'Desktop'
PY = sys.executable
WORK = Path(r'C:\Users\Madlife\AppData\Local\Temp\tj-split-exe-build')
WORK.mkdir(parents=True, exist_ok=True)

VERSION = '3.0.0'
VERSION_TUPLE = (3, 0, 0, 0)


def write_version_info() -> Path:
    info = f'''# UTF-8
VSVersionInfo(
  ffi=FixedFileInfo(
    filevers={VERSION_TUPLE},
    prodvers={VERSION_TUPLE},
    mask=0x3f,
    flags=0x0,
    OS=0x40004,
    fileType=0x1,
    subtype=0x0,
    date=(0, 0)
  ),
  kids=[
    StringFileInfo(
      [
        StringTable(
          '080404B0',
          [StringStruct('CompanyName', 'MadLife77'),
           StringStruct('FileDescription', '图夹工具 v{VERSION}'),
           StringStruct('FileVersion', '{VERSION}.0'),
           StringStruct('InternalName', 'TujiaSplit'),
           StringStruct('LegalCopyright', 'Copyright (C) MadLife77'),
           StringStruct('OriginalFilename', '图夹工具-Split版.exe'),
           StringStruct('ProductName', '图夹工具'),
           StringStruct('ProductVersion', '{VERSION}.0')])
      ]),
    VarFileInfo([VarStruct('Translation', [2052, 1200])])
  ]
)
'''
    p = WORK / 'version_info.txt'
    p.write_text(info, encoding='utf-8')
    return p


def main():
    subprocess.run([PY, str(ROOT / 'build.py')], check=True)

    html_path = DIST / '图夹工具-Split.html'
    assert html_path.exists(), 'single-file HTML not found'

    bundle_html = WORK / 'app.html'
    bundle_html.write_bytes(html_path.read_bytes())

    ico_path = ROOT / 'assets' / 'icon.ico'
    assert ico_path.exists(), 'brand icon.ico not found'
    version_file = write_version_info()

    exe_dist = WORK / 'out'
    subprocess.run([
        PY, '-m', 'PyInstaller',
        '--noconfirm', '--clean',
        '--onefile', '--noconsole',
        '--name', 'TujiaSplit',
        '--icon', str(ico_path),
        '--version-file', str(version_file),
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
