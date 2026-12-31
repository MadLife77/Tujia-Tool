import argparse
import io
import os
import re
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
APK_SRC = REPO / 'apk_src'
DIST = REPO / 'dist'
DESKTOP = Path.home() / 'Desktop'
BRAND_ICON = ROOT / 'assets' / 'icon.png'

VERSION = '3.0.0'
VERSION_CODE = '10'
MIN_SDK = '21'
TARGET_SDK = '28'

SDK_BASE = Path(os.environ.get('TJ_ANDROID_SDK_DIR') or (Path(tempfile.gettempdir()) / 'tj-android-sdk'))
BT_DIR = SDK_BASE / 'build-tools'
PLATFORM_DIR = SDK_BASE / 'platforms'
ANDROID_JAR = PLATFORM_DIR / 'android.jar'
WORK = Path(tempfile.gettempdir()) / 'tj-apk-build'
CREATE_NO_WINDOW = 0x08000000

DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def ensure_sdk():
    AAPT2 = BT_DIR / 'aapt2.exe'
    ZIPALIGN = BT_DIR / 'zipalign.exe'
    D8 = BT_DIR / 'lib' / 'd8.jar'
    APKSIGNER = BT_DIR / 'lib' / 'apksigner.jar'
    if AAPT2.exists() and ZIPALIGN.exists() and D8.exists() and ANDROID_JAR.exists():
        return

    SDK_BASE.mkdir(parents=True, exist_ok=True)
    packages = [
        ('https://dl.google.com/android/repository/build-tools_r34-windows.zip', 'build-tools_r34-windows.zip', 'bt'),
        ('https://dl.google.com/android/repository/platform-35_r01.zip', 'platform-35_r01.zip', 'plat'),
    ]
    for url, fname, kind in packages:
        zp = SDK_BASE / fname
        if not zp.exists():
            print('Downloading', url)
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=180) as resp, open(zp, 'wb') as out:
                shutil.copyfileobj(resp, out)
        with zipfile.ZipFile(zp) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                n = info.filename.replace('\\', '/')
                if kind == 'bt':
                    parts = n.split('/')
                    rel = '/'.join(parts[1:]) if len(parts) >= 2 else n
                    keep = rel in ('aapt2.exe', 'zipalign.exe', 'aapt.exe') or rel.startswith('lib/') and rel.endswith('.jar')
                    if keep:
                        target = BT_DIR / rel
                    else:
                        continue
                else:
                    if n.endswith('/android.jar'):
                        target = ANDROID_JAR
                    else:
                        continue
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(z.read(info))
    assert AAPT2.exists() and ZIPALIGN.exists() and D8.exists() and APKSIGNER.exists() and ANDROID_JAR.exists(), 'SDK tools incomplete'


def make_launcher_icons(dst_res: Path):
    src = Image.open(BRAND_ICON).convert('RGBA')
    base = Image.new('RGBA', src.size, (29, 29, 31, 255))
    base.alpha_composite(src)
    opaque = base.convert('RGBA')
    for name, size in DENSITIES.items():
        d = dst_res / ('mipmap-' + name)
        d.mkdir(parents=True, exist_ok=True)
        opaque.resize((size, size), Image.Resampling.LANCZOS).save(d / 'ic_launcher.png', format='PNG')


def run(cmd, **kw):
    print('RUN:', ' '.join(str(c) for c in cmd[:6]), '...')
    subprocess.run([str(c) for c in cmd], check=True, creationflags=CREATE_NO_WINDOW if os.name == 'nt' else 0, **kw)


def java_bins():
    jhome = Path(os.environ.get('JAVA_HOME') or r'C:\JAVA\JAVA17')
    javac = jhome / 'bin' / 'javac.exe'
    java = jhome / 'bin' / 'java.exe'
    if not javac.exists():
        javac = Path(shutil.which('javac'))
        java = Path(shutil.which('java'))
    return javac, java


def build_unsigned():
    ensure_sdk()
    subprocess.run([os.sys.executable, str(ROOT / 'build.py')], check=True)

    if WORK.exists():
        shutil.rmtree(WORK, ignore_errors=True)
    (WORK / 'assets').mkdir(parents=True)
    res_dir = WORK / 'res'
    if res_dir.exists():
        shutil.rmtree(res_dir)
    shutil.copytree(APK_SRC / 'res', res_dir)
    shutil.copyfile(APK_SRC / 'AndroidManifest.xml', WORK / 'AndroidManifest.xml')
    make_launcher_icons(res_dir)

    html_src = DIST / '图夹工具-Split.html'
    shutil.copyfile(html_src, WORK / 'assets' / 'index.html')

    aapt2 = BT_DIR / 'aapt2.exe'
    res_zip = WORK / 'compiled-res.zip'
    run([aapt2, 'compile', '--dir', res_dir, '-o', res_zip])

    base_apk = WORK / 'base.apk'
    run([
        aapt2, 'link', '-o', base_apk,
        '-I', ANDROID_JAR,
        '--manifest', WORK / 'AndroidManifest.xml',
        '-A', WORK / 'assets',
        '-R', res_zip,
        '--auto-add-overlay',
        '--min-sdk-version', MIN_SDK,
        '--target-sdk-version', TARGET_SDK,
        '--version-code', VERSION_CODE,
        '--version-name', VERSION,
        '--java', WORK / 'gen',
    ])

    javac, java = java_bins()
    classes_dir = WORK / 'classes'
    classes_dir.mkdir(parents=True, exist_ok=True)
    run([
        javac, '-encoding', 'UTF-8', '-source', '8', '-target', '8', '-Xlint:-options',
        '-classpath', ANDROID_JAR, '-d', classes_dir,
        APK_SRC / 'MainActivity.java',
    ])

    class_files = sorted(str(p) for p in classes_dir.rglob('*.class'))
    assert class_files, 'javac produced no class files'
    dex_dir = WORK / 'dex'
    dex_dir.mkdir(parents=True, exist_ok=True)
    run([
        java, '-cp', BT_DIR / 'lib' / 'd8.jar', 'com.android.tools.r8.D8',
        '--lib', ANDROID_JAR, '--min-api', MIN_SDK, '--output', dex_dir,
    ] + class_files)
    classes_dex = dex_dir / 'classes.dex'
    assert classes_dex.exists() and classes_dex.stat().st_size > 0, 'd8 failed to produce classes.dex'

    unaligned = WORK / 'unaligned.apk'
    with zipfile.ZipFile(base_apk, 'r') as zin, zipfile.ZipFile(unaligned, 'w') as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            if info.filename == 'classes.dex':
                continue
            zi = zipfile.ZipInfo(info.filename, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = info.compress_type
            zi.external_attr = info.external_attr
            zout.writestr(zi, data)
        dzi = zipfile.ZipInfo('classes.dex', date_time=(2026, 1, 1, 0, 0, 0))
        dzi.compress_type = zipfile.ZIP_DEFLATED
        zout.writestr(dzi, classes_dex.read_bytes())

    aligned = WORK / 'aligned.apk'
    zipalign = BT_DIR / 'zipalign.exe'
    run([zipalign, '-f', '-p', '4', unaligned, aligned])
    run([zipalign, '-c', '-p', '4', aligned])

    info = subprocess.run(
        [str(BT_DIR / 'aapt2.exe'), 'dump', 'badging', str(aligned)],
        capture_output=True, text=True, encoding='utf-8', errors='replace', check=True,
    ).stdout
    print('Aligned APK:', aligned, aligned.stat().st_size, 'bytes')
    for line in info.splitlines()[:6]:
        print('  ', line)
    return aligned


def sign_apk(aligned: Path, keystore: Path, alias: str | None, ks_pass: str, expect_sha256: str | None) -> Path:
    _, java = java_bins()
    apksigner_jar = BT_DIR / 'lib' / 'apksigner.jar'
    tool = [java, '-cp', apksigner_jar, 'com.android.apksigner.ApkSignerTool']
    unsigned_final = DIST / f'图夹工具v{VERSION}.apk'
    signed = WORK / 'signed.apk'

    cmd = [
        *tool, 'sign',
        '--ks', keystore,
        '--ks-pass', 'stdin',
        '--v1-signing-enabled', 'true',
        '--v2-signing-enabled', 'true',
        '--v3-signing-enabled', 'true',
        '--out', signed,
        aligned,
    ]
    if alias:
        cmd[cmd.index('--ks')] = '--ks'
        cmd.insert(cmd.index('--ks-pass'), '--ks-key-alias')
        cmd.insert(cmd.index('--ks-pass'), alias)

    r = subprocess.run([str(c) for c in cmd], input=(ks_pass + '\n').encode('utf-8'), capture_output=True, text=False, creationflags=CREATE_NO_WINDOW)
    if r.returncode != 0:
        raise RuntimeError('apksigner failed: ' + (r.stderr or r.stdout).decode('utf-8', 'replace')[-1500:])

    vr = subprocess.run(
        [str(c) for c in [*tool, 'verify', '--verbose', '--print-certs', signed]],
        capture_output=True, text=True, encoding='utf-8', errors='replace',
    )
    out = vr.stdout + '\n' + vr.stderr
    print('=== apksigner verify ===')
    print(out)
    if vr.returncode != 0:
        raise RuntimeError('apksigner verify failed')
    for tag in ('Verified using v1 scheme', 'Verified using v2 scheme', 'Verified using v3 scheme'):
        if tag not in out:
            raise RuntimeError(f'Signature verification missing {tag}')

    m = re.search(r'Signer #1 certificate SHA-256 digest:\s*([0-9a-fA-F:]+)', out)
    actual_sha = m.group(1).replace(':', '').upper() if m else ''
    if expect_sha256:
        exp = expect_sha256.replace(':', '').upper()
        if actual_sha != exp:
            raise RuntimeError(f'Certificate SHA-256 mismatch! actual={actual_sha}, expected={exp}')

    shutil.copyfile(signed, unsigned_final)
    targets = [unsigned_final, DESKTOP / unsigned_final.name, DIST / 'tujiagongju.apk']
    for t in targets:
        if t.resolve() != unsigned_final.resolve():
            t.write_bytes(signed.read_bytes())
        print('APK ready:', t, t.stat().st_size, 'bytes')
    return unsigned_final


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--keystore', default=None, help='Path to release keystore (omit to build aligned unsigned APK only)')
    p.add_argument('--key-alias', default=None, help='Key alias inside keystore')
    p.add_argument('--ks-pass-env', default='TJ_APK_KS_PASS', help='Env var containing keystore password (passed to apksigner via stdin)')
    p.add_argument('--ks-pass-stdin', action='store_true', help='Read keystore password from stdin')
    p.add_argument('--ks-pass-prompt', action='store_true', help='Prompt interactively for keystore password (hidden input)')
    p.add_argument('--expect-cert-sha256', default=None, help='Expected signer cert SHA-256 hex to guarantee upgrade compatibility')
    args = p.parse_args()

    if not args.keystore:
        print('Must pass --keystore to sign (unsigned test build is produced with internal test runner only).')
        sys.exit(2)

    ks_pass = None
    if args.ks_pass_prompt:
        import getpass
        ks_pass = getpass.getpass('请输入 keystore 密码 (输入时不显示): ')
    elif args.ks_pass_stdin:
        ks_pass = os.sys.stdin.readline().rstrip('\r\n')
    else:
        ks_pass = os.environ.get(args.ks_pass_env)
    if not ks_pass:
        raise RuntimeError('Missing keystore password (use --ks-pass-prompt, --ks-pass-stdin or --ks-pass-env)')

    aligned = build_unsigned()
    sign_apk(aligned, Path(args.keystore), args.key_alias, ks_pass, args.expect_cert_sha256)


if __name__ == '__main__':
    main()
