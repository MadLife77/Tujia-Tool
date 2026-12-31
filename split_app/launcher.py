import os
import sys
import shutil
import subprocess
from pathlib import Path
from urllib.parse import quote


def find_browser():
    candidates = [
        os.path.expandvars(r'%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe'),
        os.path.expandvars(r'%ProgramFiles%\Microsoft\Edge\Application\msedge.exe'),
        os.path.expandvars(r'%ProgramFiles%\Google\Chrome\Application\chrome.exe'),
        os.path.expandvars(r'%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe'),
        os.path.expandvars(r'%LocalAppData%\Google\Chrome\Application\chrome.exe'),
    ]
    try:
        import winreg
        for key_path in [r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe', r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe']:
            for hive in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
                try:
                    with winreg.OpenKey(hive, key_path) as k:
                        val, _ = winreg.QueryValueEx(k, '')
                        if val and 'edge' in key_path.lower():
                            candidates.insert(0, val)
                except OSError:
                    pass
    except Exception:
        pass
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    return None


def main():
    base_dir = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent))
    src_html = base_dir / 'app.html'
    local_root = Path(os.environ.get('LOCALAPPDATA') or str(Path.home())) / 'TujiaSplit'
    local_root.mkdir(parents=True, exist_ok=True)
    dst_html = local_root / 'app.html'
    try:
        if not dst_html.exists() or dst_html.read_bytes() != src_html.read_bytes():
            shutil.copyfile(src_html, dst_html)
    except Exception:
        shutil.copyfile(src_html, dst_html)

    browser = find_browser()
    file_url = 'file:///' + quote(str(dst_html).replace('\\', '/'))
    args = [
        browser,
        '--user-data-dir=' + str(local_root / 'profile'),
        '--allow-file-access-from-files',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-mode',
        '--disable-session-crashed-bubble',
        '--window-size=1440,920',
        '--app=' + file_url,
    ] if browser else ['explorer.exe', str(dst_html)]

    flags = 0x08000000 if os.name == 'nt' else 0
    try:
        subprocess.Popen(args, creationflags=flags, close_fds=True)
    except Exception:
        os.startfile(str(dst_html))


if __name__ == '__main__':
    main()
