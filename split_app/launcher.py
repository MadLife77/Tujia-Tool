import ctypes
import ctypes.wintypes as wt
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import quote

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32
dwmapi = ctypes.windll.dwmapi

SW_RESTORE = 9
SW_MAXIMIZE = 3
SWP_NOZORDER = 0x0004
SWP_NOACTIVATE = 0x0010
GW_OWNER = 4
DWMWA_EXTENDED_FRAME_BOUNDS = 9
MONITOR_DEFAULTTOPRIMARY = 1
MONITOR_DEFAULTTONEAREST = 2
ERROR_ALREADY_EXISTS = 183
MUTEX_NAME = r'Local\TujiaSplitDesktopAppMutex'

ENUMWINDOWSPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)


class MONITORINFO(ctypes.Structure):
    _fields_ = [
        ('cbSize', wt.DWORD),
        ('rcMonitor', wt.RECT),
        ('rcWork', wt.RECT),
        ('dwFlags', wt.DWORD),
    ]


user32.EnumWindows.argtypes = [ENUMWINDOWSPROC, wt.LPARAM]
user32.GetWindowThreadProcessId.argtypes = [wt.HWND, ctypes.POINTER(wt.DWORD)]
user32.GetWindowTextLengthW.argtypes = [wt.HWND]
user32.GetWindowTextW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
user32.GetWindow.argtypes = [wt.HWND, wt.UINT]
user32.GetWindow.restype = wt.HWND
user32.IsWindowVisible.argtypes = [wt.HWND]
user32.IsIconic.argtypes = [wt.HWND]
user32.IsZoomed.argtypes = [wt.HWND]
user32.GetWindowRect.argtypes = [wt.HWND, ctypes.POINTER(wt.RECT)]
user32.SetWindowPos.argtypes = [wt.HWND, wt.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, wt.UINT]
user32.ShowWindow.argtypes = [wt.HWND, ctypes.c_int]
user32.SetForegroundWindow.argtypes = [wt.HWND]
user32.BringWindowToTop.argtypes = [wt.HWND]
user32.MonitorFromPoint.argtypes = [wt.POINT, wt.DWORD]
user32.MonitorFromPoint.restype = ctypes.c_void_p
user32.GetMonitorInfoW.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
dwmapi.DwmGetWindowAttribute.argtypes = [wt.HWND, wt.DWORD, ctypes.c_void_p, wt.DWORD]
dwmapi.DwmGetWindowAttribute.restype = ctypes.c_long
kernel32.CreateMutexW.argtypes = [ctypes.c_void_p, wt.BOOL, wt.LPCWSTR]
kernel32.CreateMutexW.restype = ctypes.c_void_p
kernel32.CloseHandle.argtypes = [ctypes.c_void_p]


def enable_dpi_awareness():
    try:
        user32.SetProcessDpiAwarenessContext.argtypes = [ctypes.c_void_p]
        if user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4)):
            return
    except Exception:
        pass
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
        return
    except Exception:
        pass
    try:
        user32.SetProcessDPIAware()
    except Exception:
        pass


def find_browser():
    candidates = [
        os.path.expandvars(r'%ProgramFiles%\Google\Chrome\Application\chrome.exe'),
        os.path.expandvars(r'%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe'),
        os.path.expandvars(r'%LocalAppData%\Google\Chrome\Application\chrome.exe'),
        os.path.expandvars(r'%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe'),
        os.path.expandvars(r'%ProgramFiles%\Microsoft\Edge\Application\msedge.exe'),
    ]
    try:
        import winreg
        for key_path in [r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe', r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe']:
            for hive in (winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER):
                try:
                    with winreg.OpenKey(hive, key_path) as k:
                        val, _ = winreg.QueryValueEx(k, '')
                        if val:
                            candidates.append(val)
                except OSError:
                    pass
    except Exception:
        pass
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    return None


def work_area_for_point(x=None, y=None):
    flag = MONITOR_DEFAULTTOPRIMARY if x is None else MONITOR_DEFAULTTONEAREST
    px = 0 if x is None else int(x)
    py = 0 if y is None else int(y)
    hmon = user32.MonitorFromPoint(wt.POINT(px, py), flag)
    mi = MONITORINFO()
    mi.cbSize = ctypes.sizeof(MONITORINFO)
    if hmon and user32.GetMonitorInfoW(ctypes.c_void_p(hmon), ctypes.byref(mi)):
        r = mi.rcWork
        return r.left, r.top, r.right - r.left, r.bottom - r.top
    return 0, 0, 1920, 1040


def default_placement():
    wl, wt_, ww, wh = work_area_for_point()
    w = min(1440, max(640, int(ww * 0.9)))
    h = min(920, max(420, int(wh * 0.92)))
    return {'x': wl + (ww - w) // 2, 'y': wt_ + (wh - h) // 2, 'w': w, 'h': h, 'maximized': False}


def clamp_placement(pl):
    try:
        x = int(pl['x'])
        y = int(pl['y'])
        w0 = int(pl['w'])
        h0 = int(pl['h'])
    except Exception:
        return default_placement()
    wl, wt_, ww, wh = work_area_for_point(x, y)
    w = max(640, min(w0, ww))
    h = max(420, min(h0, wh))
    nx = min(max(x, wl), wl + ww - w)
    ny = min(max(y, wt_), wt_ + wh - h)
    return {'x': nx, 'y': ny, 'w': w, 'h': h, 'maximized': bool(pl.get('maximized', False))}


def load_saved_placement(state_path):
    try:
        if state_path.exists():
            data = json.loads(state_path.read_text(encoding='utf-8'))
            if isinstance(data, dict):
                return clamp_placement(data)
    except Exception:
        pass
    return None


def save_placement(state_path, pl):
    try:
        tmp = state_path.with_suffix('.json.tmp')
        tmp.write_text(json.dumps(pl, ensure_ascii=False), encoding='utf-8')
        os.replace(tmp, state_path)
    except Exception:
        pass


def window_rects(hwnd):
    outer = wt.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(outer))
    vis = wt.RECT()
    hr = dwmapi.DwmGetWindowAttribute(wt.HWND(hwnd), DWMWA_EXTENDED_FRAME_BOUNDS, ctypes.byref(vis), ctypes.sizeof(vis))
    if hr != 0:
        vis = wt.RECT(outer.left, outer.top, outer.right, outer.bottom)
    return (outer.left, outer.top, outer.right, outer.bottom), (vis.left, vis.top, vis.right, vis.bottom)


def read_visible_placement(hwnd):
    if not hwnd or user32.IsIconic(hwnd):
        return None
    _, vis = window_rects(hwnd)
    w = vis[2] - vis[0]
    h = vis[3] - vis[1]
    if w < 100 or h < 100:
        return None
    return {'x': int(round(vis[0])), 'y': int(round(vis[1])), 'w': int(round(w)), 'h': int(round(h)), 'maximized': bool(user32.IsZoomed(hwnd))}


def place_window_now(hwnd, pl):
    if not pl.get('maximized') and user32.IsZoomed(hwnd):
        user32.ShowWindow(hwnd, SW_RESTORE)
    ox = oy = ow = oh = None
    for _ in range(4):
        if pl.get('maximized'):
            break
        cur = read_visible_placement(hwnd)
        if cur is None:
            time.sleep(0.15)
            continue
        if ox is None:
            outer, vis = window_rects(hwnd)
            dl, dt = vis[0] - outer[0], vis[1] - outer[1]
            dr, db = outer[2] - vis[2], outer[3] - vis[3]
            ox = int(pl['x']) - dl
            oy = int(pl['y']) - dt
            ow = int(pl['w']) + dl + dr
            oh = int(pl['h']) + dt + db
        else:
            dx, dy = int(pl['x']) - cur['x'], int(pl['y']) - cur['y']
            dw, dh = int(pl['w']) - cur['w'], int(pl['h']) - cur['h']
            if abs(dx) <= 40 and abs(dy) <= 40 and abs(dw) <= 40 and abs(dh) <= 40:
                ox += dx
                oy += dy
                ow += dw
                oh += dh
            else:
                break
        user32.SetWindowPos(wt.HWND(hwnd), None, ox, oy, ow, oh, SWP_NOZORDER | SWP_NOACTIVATE)
        time.sleep(0.15)
    if pl.get('maximized') and not user32.IsZoomed(hwnd):
        user32.ShowWindow(hwnd, SW_MAXIMIZE)


def windows_for_pid(pid):
    matched = []
    fallback = []

    def cb(hwnd, lParam):
        p = wt.DWORD(0)
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(p))
        if p.value == pid and user32.IsWindowVisible(hwnd) and not user32.GetWindow(hwnd, GW_OWNER):
            n = user32.GetWindowTextLengthW(hwnd)
            buf = ctypes.create_unicode_buffer(n + 2)
            user32.GetWindowTextW(hwnd, buf, n + 2)
            fallback.append(hwnd)
            if '图夹工具' in buf.value:
                matched.append(hwnd)
        return True

    user32.EnumWindows(ENUMWINDOWSPROC(cb), 0)
    return matched or fallback


def find_existing_app_window():
    found = []

    def cb(hwnd, lParam):
        if user32.IsWindowVisible(hwnd):
            n = user32.GetWindowTextLengthW(hwnd)
            if n > 0:
                buf = ctypes.create_unicode_buffer(n + 2)
                user32.GetWindowTextW(hwnd, buf, n + 2)
                if buf.value.startswith('图夹工具') and '安全便捷' in buf.value:
                    found.append(hwnd)
        return True

    user32.EnumWindows(ENUMWINDOWSPROC(cb), 0)
    return found[0] if found else None


def bring_to_front(hwnd):
    if user32.IsIconic(hwnd):
        user32.ShowWindow(hwnd, SW_RESTORE)
    user32.BringWindowToTop(wt.HWND(hwnd))
    user32.SetForegroundWindow(wt.HWND(hwnd))


def main():
    enable_dpi_awareness()
    kernel32.SetLastError(0)
    mutex = kernel32.CreateMutexW(None, True, MUTEX_NAME)
    already_running = kernel32.GetLastError() == ERROR_ALREADY_EXISTS

    base_dir = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent))
    src_html = base_dir / 'app.html'
    local_root = Path(os.environ.get('LOCALAPPDATA') or str(Path.home())) / 'TujiaSplit'
    local_root.mkdir(parents=True, exist_ok=True)
    dst_html = local_root / 'app.html'
    state_path = local_root / 'window-state.json'

    try:
        if not dst_html.exists() or dst_html.read_bytes() != src_html.read_bytes():
            tmp_html = local_root / 'app.html.tmp'
            tmp_html.write_bytes(src_html.read_bytes())
            os.replace(tmp_html, dst_html)
    except Exception:
        try:
            shutil.copyfile(src_html, dst_html)
        except Exception:
            pass

    if already_running:
        hwnd = find_existing_app_window()
        if hwnd:
            bring_to_front(hwnd)
        if mutex:
            kernel32.CloseHandle(mutex)
        return

    placement = load_saved_placement(state_path) or default_placement()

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
        '--window-size=' + str(placement['w']) + ',' + str(placement['h']),
        '--window-position=' + str(placement['x']) + ',' + str(placement['y']),
        '--app=' + file_url,
    ] if browser else ['explorer.exe', str(dst_html)]

    flags = 0x08000000 if os.name == 'nt' else 0
    proc = None
    try:
        if browser:
            proc = subprocess.Popen(args, creationflags=flags, close_fds=True)
        else:
            os.startfile(str(dst_html))
    except Exception:
        try:
            os.startfile(str(dst_html))
        except Exception:
            pass
        if mutex:
            kernel32.CloseHandle(mutex)
        return

    last_saved = placement
    last_seen = placement
    hwnd = None
    track_pid = -1
    apply_rounds_left = 0
    next_apply_at = 0.0
    hold_until = 0.0
    missing_since = None
    dirty_since = None

    try:
        while True:
            now = time.time()

            if hwnd is None:
                cand = windows_for_pid(proc.pid) if (proc and proc.poll() is None) else []
                if not cand and proc and proc.poll() is not None:
                    ew = find_existing_app_window()
                    if ew:
                        cand = [ew]
                if cand:
                    hwnd = cand[0]
                    pid_val = wt.DWORD(0)
                    user32.GetWindowThreadProcessId(wt.HWND(hwnd), ctypes.byref(pid_val))
                    track_pid = pid_val.value or (proc.pid if proc else -1)
                    apply_rounds_left = 2
                    next_apply_at = now
                    hold_until = now + 3.0

            wins = windows_for_pid(track_pid) if track_pid > 0 else []

            if hwnd is not None and wins:
                missing_since = None
                if hwnd not in wins:
                    hwnd = wins[0]

                if apply_rounds_left > 0 and now >= next_apply_at:
                    place_window_now(hwnd, placement)
                    apply_rounds_left -= 1
                    next_apply_at = now + 0.9
                    hold_until = now + 0.6

                if apply_rounds_left == 0 and now >= hold_until:
                    cur = read_visible_placement(hwnd)
                    if cur is not None:
                        last_seen = cur
                        if cur != last_saved:
                            last_saved = cur
                            dirty_since = now
                        elif dirty_since is not None and now - dirty_since >= 0.8:
                            save_placement(state_path, last_saved)
                            dirty_since = None
            elif hwnd is not None:
                if missing_since is None:
                    missing_since = now
                elif now - missing_since > 1.5:
                    break
            else:
                if proc and proc.poll() is not None:
                    if missing_since is None:
                        missing_since = now
                    elif now - missing_since > 3.0:
                        break

            time.sleep(0.25)

        if last_seen and last_seen.get('w', 0) >= 100 and last_seen.get('h', 0) >= 100:
            save_placement(state_path, last_seen)
        else:
            save_placement(state_path, last_saved)
    finally:
        if mutex:
            kernel32.CloseHandle(mutex)


if __name__ == '__main__':
    main()
