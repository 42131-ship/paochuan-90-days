#!/usr/bin/env python3
"""把 demo/ 的 H5 包打进一个离线 Android WebView 壳 APK（不依赖 Gradle）。

依赖（仅构建期需要，都不是运行期依赖）：
  * Android SDK：build-tools（aapt2 / d8 / zipalign / apksigner）与 platforms/android-34 的 android.jar
    通过环境变量 ANDROID_HOME / ANDROID_SDK_ROOT 或默认 %LOCALAPPDATA%\\Android\\Sdk 查找
  * JDK 17：通过 JAVA_HOME、PATH，或仓库 .work/jdk/*/bin/javac.exe 查找
  * Python Pillow（可选，仅用于生成各密度启动图标；没有则跳过图标重生成）
  * 演示签名 keystore：默认 .work/apk/paochuan-demo.keystore（缺失时用 keytool 自动生成，不入库）

用法：
  D:\\tools\\sculta-rattle\\.venv\\Scripts\\python.exe tools\\build_android_apk.py
输出：
  release/wode-paochuan-tangping-rensheng-v<versionName>.apk
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ANDROID_SRC = ROOT / 'android'
WORK = ROOT / '.work' / 'apk-build'
KEYSTORE = ROOT / '.work' / 'apk' / 'paochuan-demo.keystore'
ALIAS = 'paochuan'
KS_PASS = 'paochuan115'
ICON_SRC = ROOT / '.work' / 'store-assets' / 'icon-1024.png'


def find_sdk() -> Path:
    env = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
    cands = ([Path(env)] if env else []) + [Path(os.environ.get('LOCALAPPDATA', '')) / 'Android' / 'Sdk', Path(r'C:\Android\Sdk')]
    for c in cands:
        if (c / 'build-tools').is_dir() and (c / 'platforms').is_dir():
            return c
    raise SystemExit('Android SDK not found (set ANDROID_HOME)')


def find_jdk() -> Path:
    env = os.environ.get('JAVA_HOME')
    cands = ([Path(env)] if env else []) + sorted((ROOT / '.work' / 'jdk').glob('*'))
    for c in cands:
        if (c / 'bin' / 'javac.exe').exists():
            return c
    raise SystemExit('JDK not found (set JAVA_HOME or put a JDK under .work/jdk)')


def pick_version_dir(base: Path, pattern: str) -> Path:
    dirs = [p for p in base.iterdir() if p.is_dir() and p.name.startswith(pattern)] if base.is_dir() else []
    if not dirs:
        raise SystemExit(f'missing {pattern} under {base}')

    def key(p: Path):
        return [int(x) for x in re.findall(r'\d+', p.name)] or [0]
    return sorted(dirs, key=key)[-1]


def run(cmd, env=None):
    print('>>', ' '.join(str(c) for c in cmd[:3]), '...')
    p = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding='utf-8', errors='replace', env=env)
    tail = (p.stdout or '').strip()[-1200:] + ('\n' + (p.stderr or '').strip()[-1800:] if p.stderr else '')
    if tail.strip():
        print(tail)
    if p.returncode != 0:
        raise SystemExit(f'command failed ({p.returncode}): {cmd[0]}')


def stage_assets(www: Path):
    """与 TapTap H5 包同口径的干净目录：demo/{index.html,styles.css,src,assets,vendor}。"""
    demo = ROOT / 'demo'
    if www.exists():
        shutil.rmtree(www)
    www.mkdir(parents=True)
    shutil.copy2(demo / 'index.html', www / 'index.html')
    shutil.copy2(demo / 'styles.css', www / 'styles.css')
    ignore = shutil.ignore_patterns('.DS_Store', '._*', '.git', 'node_modules', '__pycache__')
    for d in ('src', 'assets', 'vendor'):
        shutil.copytree(demo / d, www / d, ignore=ignore)
    files = [p for p in www.rglob('*') if p.is_file()]
    print('assets/www:', len(files), 'files', round(sum(p.stat().st_size for p in files) / 1048576, 2), 'MB')


def refresh_icons():
    if not ICON_SRC.exists():
        print('skip icon refresh (no', ICON_SRC, ')')
        return
    try:
        from PIL import Image
    except Exception:
        print('skip icon refresh (Pillow missing)')
        return
    icon = Image.open(ICON_SRC).convert('RGB')
    for density, px in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        d = ANDROID_SRC / 'res' / f'mipmap-{density}'
        d.mkdir(parents=True, exist_ok=True)
        icon.resize((px, px), Image.LANCZOS).save(d / 'ic_launcher.png', 'PNG', optimize=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--keystore', default=str(KEYSTORE))
    ap.add_argument('--ks-pass', default=KS_PASS)
    ap.add_argument('--alias', default=ALIAS)
    ap.add_argument('--out-dir', default=str(ROOT / 'release'))
    args = ap.parse_args()

    sdk = find_sdk()
    jdk = find_jdk()
    bt = pick_version_dir(sdk / 'build-tools', '')
    platform = pick_version_dir(sdk / 'platforms', 'android-')
    android_jar = platform / 'android.jar'
    env = os.environ.copy()
    env['JAVA_HOME'] = str(jdk)
    env['PATH'] = str(jdk / 'bin') + os.pathsep + env.get('PATH', '')
    manifest = ANDROID_SRC / 'AndroidManifest.xml'
    text = manifest.read_text(encoding='utf-8')
    version_name = re.search(r'android:versionName="([^"]+)"', text).group(1)
    print(f'JDK {jdk.name} | build-tools {bt.name} | platform {platform.name} | versionName {version_name}')

    if WORK.exists():
        shutil.rmtree(WORK)
    for d in ('gen', 'classes', 'dex'):
        (WORK / d).mkdir(parents=True)
    refresh_icons()
    stage_assets(WORK / 'assets' / 'www')

    res_zip = WORK / 'res.zip'
    run([bt / 'aapt2.exe', 'compile', '--dir', ANDROID_SRC / 'res', '-o', res_zip])
    unsigned = WORK / 'unsigned.apk'
    run([bt / 'aapt2.exe', 'link', '-o', unsigned, '-I', android_jar,
         '--manifest', manifest, '--java', WORK / 'gen',
         '-A', WORK / 'assets', '--auto-add-overlay', '--no-version-vectors', res_zip])

    pkg_dir = WORK / 'gen' / 'cn' / 'starxin' / 'paochuantangping'
    sources = [str(pkg_dir / 'R.java'), str(ANDROID_SRC / 'java' / 'cn' / 'starxin' / 'paochuantangping' / 'MainActivity.java')]
    run([jdk / 'bin' / 'javac.exe', '-encoding', 'UTF-8', '-source', '8', '-target', '8',
         '-classpath', android_jar, '-d', WORK / 'classes', *sources], env=env)

    classes = [str(p) for p in (WORK / 'classes').rglob('*.class')]
    run([bt / 'd8.bat', '--release', '--lib', android_jar, '--min-api', '24', '--output', WORK / 'dex', *classes], env=env)
    dex = WORK / 'dex' / 'classes.dex'

    unaligned = WORK / 'unaligned.apk'
    shutil.copyfile(unsigned, unaligned)
    with zipfile.ZipFile(unaligned, 'a', zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex, 'classes.dex')
    aligned = WORK / 'aligned.apk'
    run([bt / 'zipalign.exe', '-f', '-p', '4', unaligned, aligned])

    keystore = Path(args.keystore)
    keystore.parent.mkdir(parents=True, exist_ok=True)
    if not keystore.exists():
        run([jdk / 'bin' / 'keytool.exe', '-genkeypair', '-keystore', keystore, '-alias', args.alias,
             '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
             '-storepass', args.ks_pass, '-keypass', args.ks_pass,
             '-dname', 'CN=Starxin Studio, OU=Paochuan Demo, O=Starxin, L=Shanghai, ST=Shanghai, C=CN'], env=env)
    signed = WORK / 'signed.apk'
    run([bt / 'apksigner.bat', 'sign', '--ks', keystore, '--ks-key-alias', args.alias,
         '--ks-pass', f'pass:{args.ks_pass}', '--key-pass', f'pass:{args.ks_pass}', '--out', signed, aligned], env=env)
    run([bt / 'apksigner.bat', 'verify', '--verbose', '--print-certs', signed], env=env)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f'wode-paochuan-tangping-rensheng-v{version_name}.apk'
    shutil.copyfile(signed, out)
    print('APK:', out, round(out.stat().st_size / 1048576, 2), 'MB')


if __name__ == '__main__':
    main()
