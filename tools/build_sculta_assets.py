#!/usr/bin/env python3
"""Build every 3D game asset through the local Sculta Rattle MCP server.

The only geometry producer in this pipeline is Sculta Rattle:
  * `sculta_compose` performs every union/array/transform and writes OBJ.
  * `sculta_inspect` validates each mesh before it is copied into the demo.

Run with the Sculta virtual environment:
  D:\\tools\\sculta-rattle\\.venv\\Scripts\\python.exe tools\\build_sculta_assets.py
Optional:
  --only char_,ship_      only rebuild assets whose id starts with one prefix
  --force                 ignore cache and regenerate
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import math
import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK_DIR = Path(os.environ.get("SCULTA_WORK", r"D:\tools\sculta-rattle\models"))
DEST_DIR = ROOT / "demo" / "assets" / "models"
CACHE_FILE = WORK_DIR / ".sculta_p0_demo_cache.json"
SERVER = Path(os.environ.get("SCULTA_MCP", r"D:\tools\sculta-rattle\tools\sculta_mcp.py"))
PYTHON = Path(os.environ.get("SCULTA_PYTHON", r"D:\tools\sculta-rattle\.venv\Scripts\python.exe"))
SPEC_VERSION = 7


def S(shape, dims, t=(0, 0, 0), *, scale=None, rot=None, seg=None, copies=None,
      pitch=None, op="union"):
    step = {
        "op": op,
        "shape": shape,
        "dimensions": list(dims),
        "translate": list(t),
    }
    if scale is not None:
        step["scale"] = list(scale)
    if rot is not None:
        step["rotate_deg"] = list(rot)
    if seg is not None:
        step["segments"] = seg
    if copies is not None:
        step["copies"] = copies
    if pitch is not None:
        step["pitch"] = list(pitch)
    return step


def C(shape, dims, t=(0, 0, 0), *, n=1, pitch=None, **kw):
    """Linear array helper: first copy at t, then (n-1) copies at pitch steps."""
    if n == 1:
        return S(shape, dims, t, **kw)
    return S(shape, dims, t, copies=n, pitch=pitch, **kw)


def chain(base, *others):
    base = dict(base)
    base["op"] = "base"
    out = []
    if base.get("copies", 1) > 1:
        # Sculta requires the base to be a single solid. Split a linear-array
        # base into one single base plus a union array for the remaining copies.
        n = base.pop("copies")
        pitch = base.pop("pitch", None)
        if pitch is None:
            raise ValueError("array base needs an explicit linear pitch")
        first = dict(base)
        out.append(first)
        rest = dict(base)
        rest["op"] = "union"
        rest["translate"] = [base["translate"][i] + pitch[i] for i in range(3)]
        if n - 1 > 1:
            # Sculta rejects arrays with a single copy; a 2-item array becomes plain union.
            rest["copies"] = n - 1
            rest["pitch"] = pitch
        out.append(rest)
    else:
        out.append(base)
    for s in others:
        x = dict(s)
        x["op"] = x.get("op", "union")
        out.append(x)
    return out


def asset(name, group, color, steps, *, expect=None, note=""):
    return {"name": name, "group": group, "color": color, "steps": steps,
            "expect": expect, "note": note}


# ---------------------------------------------------------------------------
# Character: rigid segmented chibi crew member ("阿岚", 2 heads+ body, Q style).
# Each part is authored around its own joint pivot so the engine rig can use
# explicit joint limits and rigid parenting instead of deformable skinning.
# Sculta uses Z up, +Y forward, +X right. All values are metres.
# ---------------------------------------------------------------------------
CHAR = [
    # v1.18 「略微拟真」工装手办：头身比由 2.4 头收到约 2.7 头（头半径 0.345），
    # 收窄眼距/眼裂、杏仁眼白 + 深褐虹膜 + 小高光，加眉骨阴影、鼻梁鼻尖、下颌转折、
    # 耳廓与细颈；保留暖绘本底色，但不再是早教动画式的大头大眼。
    asset("char_head_skin", "character", "skin", chain(
        S("sphere", [0.345], (0, 0, 0.300), scale=(0.96, 1.00, 1.08), seg=40),
        # 下颌 / 下巴：收出一点颌线，脸不再是一颗球。
        S("sphere", [0.135], (0, 0.170, 0.165), scale=(1.45, 0.95, 0.72), seg=28),
        # 颧骨侧面轻微填充，情绪更自然。
        S("sphere", [0.082], (-0.205, 0.190, 0.275), scale=(1.0, 0.72, 0.86), seg=20),
        S("sphere", [0.082], (0.205, 0.190, 0.275), scale=(1.0, 0.72, 0.86), seg=20),
        # 耳廓：贴头、略后、竖向椭圆。
        S("sphere", [0.062], (-0.334, 0.000, 0.292), scale=(0.36, 0.72, 1.06), seg=20),
        S("sphere", [0.062], (0.334, 0.000, 0.292), scale=(0.36, 0.72, 1.06), seg=20),
        # 鼻梁 + 鼻尖（小而立体，不再是平贴圆片）。
        S("sphere", [0.026], (0, 0.340, 0.296), scale=(0.78, 0.95, 1.30), seg=18),
        S("sphere", [0.024], (0, 0.351, 0.268), scale=(0.96, 0.94, 0.76), seg=18),
    )),
    asset("char_head_hair", "character", "hair", chain(
        # 后脑 + 头顶发量（帽子以下不再光秃）；侧分四束碎刘海 + 贴脸鬓角。
        S("sphere", [0.352], (0, -0.022, 0.420), scale=(0.99, 0.98, 0.62), seg=36),
        S("sphere", [0.092], (-0.195, 0.268, 0.470), scale=(1.26, 0.50, 0.52), rot=(0, 0, 0.38), seg=22),
        S("sphere", [0.094], (-0.060, 0.302, 0.482), scale=(1.06, 0.48, 0.48), rot=(0, 0, 0.12), seg=22),
        S("sphere", [0.094], (0.070, 0.300, 0.480), scale=(1.10, 0.48, 0.46), rot=(0, 0, -0.18), seg=22),
        S("sphere", [0.086], (0.196, 0.258, 0.462), scale=(1.18, 0.52, 0.54), rot=(0, 0, -0.42), seg=22),
        S("sphere", [0.060], (-0.305, 0.070, 0.305), scale=(0.56, 0.82, 1.34), seg=18),
        S("sphere", [0.060], (0.305, 0.070, 0.305), scale=(0.56, 0.82, 1.34), seg=18),
    )),
    asset("char_head_eye_white", "character", "eye_white", chain(
        # 杏仁形眼白：不再占半张脸，两眼中心 ±0.098。
        S("sphere", [0.064], (-0.098, 0.322, 0.344), scale=(0.94, 0.28, 0.98), seg=24),
        S("sphere", [0.064], (0.098, 0.322, 0.344), scale=(0.94, 0.28, 0.98), seg=24),
    )),
    asset("char_head_eye_ink", "character", "ink", chain(
        # 深褐虹膜（稍小于眼白留出细边）+ 自然弧形眉 + 轻微上扬的嘴角。
        S("sphere", [0.050], (-0.097, 0.334, 0.342), scale=(0.88, 0.28, 1.12), seg=28),
        S("sphere", [0.050], (0.097, 0.334, 0.342), scale=(0.88, 0.28, 1.12), seg=28),
        # 上眼睑细线（压一点眼型，避免圆瞪）。
        S("sphere", [0.040], (-0.098, 0.330, 0.392), scale=(1.16, 0.20, 0.20), rot=(0, -0.10, 0), seg=18),
        S("sphere", [0.040], (0.098, 0.330, 0.392), scale=(1.16, 0.20, 0.20), rot=(0, 0.10, 0), seg=18),
        # 眉毛：略粗的柔弧，位置抬到眼睑上方。
        S("sphere", [0.022], (-0.102, 0.312, 0.432), scale=(1.48, 0.22, 0.30), rot=(0, -0.16, 0), seg=16),
        S("sphere", [0.022], (0.102, 0.312, 0.432), scale=(1.48, 0.22, 0.30), rot=(0, 0.16, 0), seg=16),
        # 嘴：薄唇微笑 + 两侧嘴角微抬。
        S("sphere", [0.026], (0, 0.330, 0.206), scale=(1.30, 0.26, 0.24), seg=20),
        S("sphere", [0.011], (-0.031, 0.325, 0.214), scale=(0.9, 0.26, 0.6), seg=14),
        S("sphere", [0.011], (0.031, 0.325, 0.214), scale=(0.9, 0.26, 0.6), seg=14),
    )),
    asset("char_head_eye_glint", "character", "eye_white", chain(
        # 虹膜内大小两点高光（左上主光），尺寸收小更接近真实眼神。
        S("sphere", [0.016], (-0.107, 0.346, 0.354), scale=(1.0, 0.42, 1.0), seg=14),
        S("sphere", [0.016], (0.087, 0.346, 0.354), scale=(1.0, 0.42, 1.0), seg=14),
        S("sphere", [0.007], (-0.086, 0.346, 0.330), scale=(1.0, 0.42, 1.0), seg=10),
        S("sphere", [0.007], (0.108, 0.346, 0.330), scale=(1.0, 0.42, 1.0), seg=10),
    )),
    asset("char_head_blush", "character", "blush", chain(
        # 很淡的颧侧血色，不做卡通圆腮红。
        S("sphere", [0.042], (-0.168, 0.298, 0.252), scale=(1.25, 0.16, 0.52), seg=20),
        S("sphere", [0.042], (0.168, 0.298, 0.252), scale=(1.25, 0.16, 0.52), seg=20),
    )),
    asset("char_cap", "character", "cream", chain(
        # 船员帽随新头围收小：帽筒 + 软顶 + 短帽檐 + 顶扣。
        S("cylinder", [0.298, 0.13], (0, 0, 0.588), seg=36),
        S("sphere", [0.308], (0, 0, 0.642), scale=(1.04, 1.00, 0.52), seg=36),
        S("sphere", [0.268], (0, 0.248, 0.562), scale=(1.06, 0.80, 0.14), seg=28),
        S("sphere", [0.036], (0, 0, 0.798), seg=16),
    )),
    asset("char_cap_band", "character", "shirt", chain(
        S("torus", [0.297, 0.030], (0, 0, 0.584), seg=36),
        S("sphere", [0.038], (0, 0.296, 0.618), seg=16),
    )),
    asset("char_neck", "character", "skin", chain(
        S("cylinder", [0.108, 0.16], (0, 0, 0.545), seg=24),
        S("sphere", [0.118], (0, 0, 0.475), scale=(1.08, 0.92, 0.55), seg=20),
    )),
    # All torso pieces are authored in torsoPivot space (hips + 0.02 m).
    asset("char_torso", "character", "overalls", chain(
        S("sphere", [0.29], (0, 0, 0.285), scale=(0.99, 0.75, 1.04), seg=32),
    )),
    asset("char_shirt", "character", "shirt", chain(
        S("sphere", [0.298], (0, 0, 0.44), scale=(1.04, 0.77, 0.55), seg=32),
    )),
    asset("char_bib", "character", "overalls", chain(
        S("round_box", [0.29, 0.075, 0.25, 0.032], (0, 0.224, 0.40), seg=24),
    )),
    asset("char_torso_detail", "character", "accent", chain(
        # 工装反光条腰带 + 双肩背带 + 右侧胸袋 + 拉链门襟（更接近真实连体工装）。
        S("round_box", [0.47, 0.065, 0.048, 0.018], (0, 0.200, 0.345), seg=20),
        S("round_box", [0.056, 0.050, 0.30, 0.02], (-0.132, 0.196, 0.500), seg=16),
        S("round_box", [0.056, 0.050, 0.30, 0.02], (0.132, 0.196, 0.500), seg=16),
        S("round_box", [0.105, 0.032, 0.095, 0.011], (0.105, 0.232, 0.452), seg=16),
        S("round_box", [0.020, 0.026, 0.30, 0.006], (0, 0.262, 0.430), seg=12),
    )),
    asset("char_collar", "character", "accent", chain(
        # 翻领：贴在颈根的两片软领 + 领口围条。
        S("torus", [0.150, 0.032], (0, 0, 0.560), seg=32),
        S("sphere", [0.075], (-0.088, 0.170, 0.556), scale=(1.10, 0.42, 0.42), rot=(0, 0, 0.45), seg=18),
        S("sphere", [0.075], (0.088, 0.170, 0.556), scale=(1.10, 0.42, 0.42), rot=(0, 0, -0.45), seg=18),
    )),
    asset("char_upperarm", "character", "shirt", chain(
        S("sphere", [0.136], (0, 0, -0.012), scale=(1.05, 1.0, 0.9), seg=24),
        S("cylinder", [0.118, 0.27], (0, 0, -0.135), seg=24),
    )),
    asset("char_forearm", "character", "skin", chain(
        S("sphere", [0.12], (0, 0, -0.025), seg=24),
        S("cylinder", [0.104, 0.25], (0, 0, -0.15), seg=24),
        S("sphere", [0.115], (0, 0, -0.295), scale=(1.04, 1.02, 0.94), seg=24),
        S("sphere", [0.05], (0.068, 0.058, -0.30), seg=16),
    )),
    asset("char_thigh", "character", "overalls", chain(
        S("sphere", [0.156], (0, 0, -0.01), seg=24),
        S("cylinder", [0.148, 0.27], (0, 0, -0.14), seg=24),
        S("sphere", [0.134], (0, 0, -0.27), seg=24),
    )),
    asset("char_shin", "character", "overalls", chain(
        S("sphere", [0.13], (0, 0, -0.01), seg=24),
        S("cylinder", [0.122, 0.25], (0, 0, -0.135), seg=24),
        S("sphere", [0.126], (0, 0, -0.255), scale=(1.02, 1.0, 0.9), seg=24),
    )),
    asset("char_boot", "character", "boots", chain(
        # 圆角雨靴：底 z=-0.19 / 脚尖包络与 rig.test 采样点保持不变，只把方盒倒圆。
        S("round_box", [0.215, 0.30, 0.16, 0.055], (0, 0.055, -0.11), seg=20),
        S("sphere", [0.122], (0, 0.16, -0.10), scale=(0.88, 0.95, 0.75), seg=24),
    )),
    asset("char_boot_cuff", "character", "accent", chain(
        S("torus", [0.138, 0.03], (0, 0, -0.015), seg=24),
    )),
    asset("prop_cargo_crate", "character", "coral", chain(
        S("round_box", [0.58, 0.44, 0.38, 0.06], (0, 0, 0), seg=24),
    )),
    asset("prop_cargo_tape", "character", "cream", chain(
        S("box", [0.14, 0.455, 0.395], (0, 0, 0)),
        S("box", [0.595, 0.10, 0.395], (0, 0, 0)),
    )),
    asset("char_stage_floor", "character", "stage_mint", chain(
        S("round_box", [7.2, 2.8, 0.26, 0.12], (0, 0, -0.13), seg=24),
    )),
    asset("char_stage_stripe", "character", "cream", chain(
        C("box", [0.22, 2.3, 0.018], (-1.5, 0, 0.009), n=4, pitch=[1.0, 0, 0]),
    )),
]


# ---------------------------------------------------------------------------
# Whole ship exterior: stylised 215 m container ship, one coherent toy-like
# design language (warm orange hull, cream house, teal trim, pastel containers).
# +Y is bow, Z is up; x/y/z are metres.
# ---------------------------------------------------------------------------
def container_row(x, tier, start_bay, count):
    z = 11.88 + 2.65 * tier
    y = -34 + 13.0 * start_bay
    return C("round_box", [2.46, 12.3, 2.62, 0.22], (x, y, z), n=count, pitch=[0, 13.0, 0], seg=8)


import math


def bow_rail_steps():
    """Forecastle rail following the elliptical bow deck (deck top ~z=11.3)."""
    pts = []
    steps = []
    for i in range(11):
        th = math.radians(-74 + 14.8 * i)
        x = 15.5 * math.sin(th)
        y = 80 + 24.0 * math.cos(th)
        pts.append((x, y))
        steps.append(S("cylinder", [0.13, 1.55], (x, y, 11.25), seg=12))
    for i in range(10):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        dx, dy = x1 - x0, y1 - y0
        length = math.hypot(dx, dy)
        ang = math.degrees(-math.atan2(dx, dy))
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        steps.append(S("box", [0.20, length + 0.12, 0.20], (mx, my, 12.02), rot=(0, 0, ang)))
        steps.append(S("box", [0.14, length + 0.12, 0.14], (mx, my, 11.48), rot=(0, 0, ang)))
    return steps


def port_tug_steps(builder):
    steps = []
    for bx, by in [(-26.5, 48.0), (-27.5, -62.0)]:
        steps.extend(builder(bx, by))
    return steps


SHIP = [
    asset("ship_hull_orange", "ship", "hull_orange", chain(
        S("round_box", [36.4, 186.0, 16.0, 4.2], (0, -10, 1.5), seg=48),
        S("sphere", [18.5], (0, 80, 1.1), scale=(0.99, 1.55, 0.54), seg=48),
        S("sphere", [18.5], (0, -96.8, 1.2), scale=(0.99, 0.55, 0.54), seg=48),
    ), expect=([36.8, 216.0, 19.7], 2.0), note="215m-class stylised hull"),
    asset("ship_bottom_red", "ship", "hull_red", chain(
        S("round_box", [36.85, 182.0, 4.7, 2.0], (0, -10, -3.4), seg=40),
        S("sphere", [18.5], (0, 80, -3.9), scale=(1.0, 1.55, 0.22), seg=40),
    )),
    asset("ship_deck_cream", "ship", "cream", chain(
        S("round_box", [34.2, 176.0, 1.1, 0.5], (0, -8, 10.0), seg=36),
        S("sphere", [18.0], (0, 80, 11.0), scale=(0.92, 1.42, 0.05), seg=36),
    )),
    asset("ship_superstructure_cream", "ship", "cream", chain(
        S("round_box", [27.0, 25.0, 7.3, 2.1], (0, -55, 14.2), seg=32),
        S("round_box", [24.0, 21.0, 4.8, 1.6], (0, -56.5, 20.2), seg=32),
        S("round_box", [28.5, 12.5, 3.5, 1.4], (0, -54.5, 24.1), seg=32),
        S("round_box", [26.5, 10.5, 0.9, 0.38], (0, -55, 26.15), seg=32),
        S("round_box", [4.6, 9.5, 2.0, 0.9], (-14.8, -54.5, 23.85), seg=24),
        S("round_box", [4.6, 9.5, 2.0, 0.9], (14.8, -54.5, 23.85), seg=24),
        S("round_box", [7.2, 6.4, 8.0, 1.5], (0, -67, 26.5), seg=28),
    )),
    asset("ship_windows_glass", "ship", "glass_navy", chain(
        C("box", [3.4, 0.35, 1.55], (-9, -48.15, 24.0), n=4, pitch=[6, 0, 0]),
        C("box", [0.35, 3.3, 1.55], (14.12, -58.3, 24.0), n=2, pitch=[0, 5.2, 0]),
        C("box", [0.35, 3.3, 1.55], (-14.12, -58.3, 24.0), n=2, pitch=[0, 5.2, 0]),
        C("box", [0.3, 1.5, 1.2], (13.55, -64, 14.2), n=4, pitch=[0, 5.5, 0]),
        C("box", [0.3, 1.5, 1.2], (-13.55, -64, 14.2), n=4, pitch=[0, 5.5, 0]),
        C("box", [0.3, 1.3, 1.05], (12.12, -61.5, 20.4), n=3, pitch=[0, 6.0, 0]),
        C("box", [0.3, 1.3, 1.05], (-12.12, -61.5, 20.4), n=3, pitch=[0, 6.0, 0]),
    )),
    asset("ship_orange_caps", "ship", "hull_orange", chain(
        S("round_box", [7.85, 7.05, 2.3, 1.0], (0, -67, 31.0), seg=32),
        S("sphere", [2.17], (16.15, -61.2, 17.25), scale=(0.62, 1.85, 0.52), seg=32),
        S("sphere", [2.17], (16.15, -52.7, 17.25), scale=(0.62, 1.85, 0.52), seg=32),
        S("sphere", [2.17], (-16.15, -61.2, 17.25), scale=(0.62, 1.85, 0.52), seg=32),
        S("sphere", [2.17], (-16.15, -52.7, 17.25), scale=(0.62, 1.85, 0.52), seg=32),
    )),
    asset("ship_trim_teal", "ship", "trim_teal", chain(
        S("box", [0.18, 176.0, 0.55], (18.22, -8, 8.4)),
        S("box", [0.18, 176.0, 0.55], (-18.22, -8, 8.4)),
        S("round_box", [7.38, 6.58, 1.1, 0.5], (0, -67, 28.9), seg=20),
        S("box", [0.14, 170.0, 0.25], (17.15, -7, 11.85)),
        S("box", [0.14, 170.0, 0.25], (-17.15, -7, 11.85)),
        C("box", [0.16, 0.16, 1.45], (17.15, -94, 11.22), n=18, pitch=[0, 10, 0]),
        C("box", [0.16, 0.16, 1.45], (-17.15, -94, 11.22), n=18, pitch=[0, 10, 0]),
        S("box", [4.9, 0.28, 0.28], (0, -55, 31.3)),
        S("box", [2.7, 0.55, 0.34], (0, -55, 32.05)),
    )),
    asset("ship_details_cream", "ship", "cream", chain(
        S("cylinder", [0.22, 6.4], (0, -55, 29.75), seg=16),
        S("box", [5.2, 0.24, 0.24], (0, -55, 31.25)),
        S("sphere", [0.55], (0, -55, 33.8), scale=(1.0, 1.0, 0.7), seg=20),
        S("cylinder", [1.05, 1.45], (0, 90, 12.35), seg=24),
        S("cylinder", [0.16, 4.2], (0, 103, 14.3), seg=16),
        S("sphere", [0.20], (0, 103, 16.4), seg=16),
    )),
    asset("ship_container_teal", "ship", "container_teal", chain(
        container_row(-11.0, 0, 0, 8), container_row(-11.0, 1, 0, 8), container_row(-11.0, 2, 0, 5),
        container_row(0.0, 0, 0, 8), container_row(0.0, 1, 0, 8), container_row(0.0, 2, 0, 8), container_row(0.0, 3, 4, 2),
        container_row(13.75, 0, 0, 8), container_row(13.75, 1, 0, 4),
    )),
    asset("ship_container_coral", "ship", "container_coral", chain(
        container_row(-8.25, 0, 0, 8), container_row(-8.25, 1, 0, 6), container_row(-8.25, 2, 1, 3), container_row(-8.25, 3, 2, 1),
        container_row(2.75, 0, 0, 8), container_row(2.75, 1, 0, 8), container_row(2.75, 2, 3, 3),
    )),
    asset("ship_container_yellow", "ship", "container_yellow", chain(
        container_row(-5.5, 0, 0, 8), container_row(-5.5, 1, 0, 8), container_row(-5.5, 2, 2, 5),
        container_row(8.25, 0, 0, 8), container_row(8.25, 1, 1, 7), container_row(8.25, 2, 0, 3),
    )),
    asset("ship_container_blue", "ship", "container_blue", chain(
        container_row(-13.75, 0, 0, 8), container_row(-13.75, 1, 1, 6), container_row(-13.75, 2, 3, 2),
        container_row(5.5, 0, 0, 8), container_row(5.5, 1, 1, 7), container_row(5.5, 2, 0, 4),
    )),
    asset("ship_container_cream", "ship", "container_cream", chain(
        container_row(-2.75, 0, 0, 8), container_row(-2.75, 1, 0, 8), container_row(-2.75, 2, 0, 8), container_row(-2.75, 3, 1, 3),
        container_row(11.0, 0, 0, 8), container_row(11.0, 1, 0, 5), container_row(11.0, 2, 1, 2),
    )),
    # ---- v1.6 exterior detail: bow rail, bridge balcony rail, hawse/anchor, forecastle gear ----
    asset("ship_bow_rail", "ship", "cream", chain(*bow_rail_steps())),
    asset("ship_bridge_rail", "ship", "cream", chain(
        S("box", [26.7, 0.22, 0.22], (0, -60.05, 27.42)),
        S("box", [26.7, 0.22, 0.22], (0, -49.95, 27.42)),
        S("box", [0.22, 10.3, 0.22], (-13.3, -55, 27.42)),
        S("box", [0.22, 10.3, 0.22], (13.3, -55, 27.42)),
        S("box", [26.7, 0.16, 0.16], (0, -60.05, 26.98)),
        S("box", [26.7, 0.16, 0.16], (0, -49.95, 26.98)),
        S("box", [0.16, 10.3, 0.16], (-13.3, -55, 26.98)),
        S("box", [0.16, 10.3, 0.16], (13.3, -55, 26.98)),
        C("box", [0.16, 0.16, 1.15], (-12.8, -60.0, 26.85), n=6, pitch=[5.12, 0, 0]),
        C("box", [0.16, 0.16, 1.15], (-12.8, -50.0, 26.85), n=6, pitch=[5.12, 0, 0]),
        C("box", [0.16, 0.16, 1.15], (-13.25, -58.8, 26.85), n=4, pitch=[0, 2.53, 0]),
        C("box", [0.16, 0.16, 1.15], (13.25, -58.8, 26.85), n=4, pitch=[0, 2.53, 0]),
    ), note="驾驶台顶层露台栏杆：上下两道横杆+周圈立柱"),
    asset("ship_hawse", "ship", "trim_teal", chain(
        S("torus", [1.25, 0.32], (17.55, 86, 6.7), rot=(0, 90, 0), seg=24),
        S("torus", [1.25, 0.32], (-17.55, 86, 6.7), rot=(0, 90, 0), seg=24),
        S("cylinder", [1.05, 0.25], (17.35, 86, 6.7), rot=(0, 90, 0), seg=24),
        S("cylinder", [1.05, 0.25], (-17.35, 86, 6.7), rot=(0, 90, 0), seg=24),
    ), note="船首左右锚链筒：青绿筒口+深色内孔"),
    asset("ship_anchor", "ship", "dash_navy", chain(
        S("round_box", [0.55, 0.55, 4.4, 0.16], (18.35, 86, 4.2), seg=8),
        S("round_box", [2.5, 0.5, 0.55, 0.16], (18.35, 86, 6.4), seg=8),
        S("sphere", [1.05], (18.35, 86, 2.1), scale=(0.45, 1.35, 0.5), seg=16),
        S("round_box", [0.55, 0.55, 4.4, 0.16], (-18.35, 86, 4.2), seg=8),
        S("round_box", [2.5, 0.5, 0.55, 0.16], (-18.35, 86, 6.4), seg=8),
        S("sphere", [1.05], (-18.35, 86, 2.1), scale=(0.45, 1.35, 0.5), seg=16),
    ), note="左右舷锚：锚干+横杆+锚爪"),
    asset("ship_forecastle", "ship", "trim_teal", chain(
        S("round_box", [7.4, 3.4, 0.6, 0.2], (0, 86, 11.35), seg=16),
        S("cylinder", [1.25, 5.2], (0, 86, 12.45), rot=(0, 90, 0), seg=24),
        S("round_box", [1.3, 1.7, 1.7, 0.3], (-3.15, 86, 12.3), seg=12),
        S("round_box", [1.3, 1.7, 1.7, 0.3], (3.15, 86, 12.3), seg=12),
        S("cylinder", [0.55, 1.35], (6.2, 92, 12.25), seg=16),
        S("cylinder", [0.55, 1.35], (6.2, 97, 12.25), seg=16),
        S("cylinder", [0.55, 1.35], (-6.2, 92, 12.25), seg=16),
        S("cylinder", [0.55, 1.35], (-6.2, 97, 12.25), seg=16),
        S("cylinder", [0.32, 5.2], (0, 98.5, 15.0), seg=16),
        S("box", [4.4, 0.28, 0.28], (0, 98.5, 16.9)),
        S("sphere", [0.36], (0, 98.5, 17.8), seg=16),
    ), note="船首设备：绞缆机底座+滚筒+两侧绞盘+四根系缆桩+旗杆"),
    asset("ship_forecastle_trim", "ship", "console_gold", chain(
        S("torus", [1.28, 0.18], (-1.5, 86, 12.45), rot=(0, 90, 0), seg=24),
        S("torus", [1.28, 0.18], (1.5, 86, 12.45), rot=(0, 90, 0), seg=24),
        S("sphere", [0.62], (6.2, 92, 13.02), seg=16),
        S("sphere", [0.62], (6.2, 97, 13.02), seg=16),
        S("sphere", [0.62], (-6.2, 92, 13.02), seg=16),
        S("sphere", [0.62], (-6.2, 97, 13.02), seg=16),
    ), note="船首设备黄铜件：绞缆滚筒箍+系缆桩圆帽"),
]

# ---------------------------------------------------------------------------
# v1.6 Port environment (container terminal seen behind the ship in the
# port-departure view / ship gallery): quay, gantry cranes, container yard,
# sheds, control tower, breakwater + lighthouse, tugs, skyline. Sculta Z-up m.
# Ship sits around x±18, y -107..108; quay runs along the ship's port side
# at x -34..-92 so it frames the background of the ship camera.
# ---------------------------------------------------------------------------
def seq(steps):
    return chain(*steps)


def crane3(shape, dims, t, **kw):
    """Repeat a gantry-crane part at the three berths (y=-76, -24, +28)."""
    return C(shape, dims, t, n=3, pitch=[0, 52, 0], **kw)


def rod_xz(x0, y, z0, x1, z1, r):
    dx, dz = x1 - x0, z1 - z0
    length = math.hypot(dx, dz)
    ang = math.degrees(math.atan2(dx, dz))
    return S("cylinder", [r, length], ((x0 + x1) / 2, y, (z0 + z1) / 2), rot=(0, ang, 0), seg=10)


def port_crane_frame_steps():
    steps = []
    for xs in (-56.0, -44.0):
        for dy in (-8.0, 8.0):
            steps.append(crane3("round_box", [2.0, 2.0, 34.0, 0.45], (xs, -76.0 + dy, 20.2), seg=12))
        steps.append(crane3("round_box", [2.5, 18.4, 2.5, 0.45], (xs, -76.0, 36.6), seg=12))
        steps.append(crane3("round_box", [2.2, 18.4, 1.8, 0.4], (xs, -76.0, 18.0), seg=12))
    for dy in (-8.0, 8.0):
        steps.append(crane3("round_box", [14.0, 2.4, 2.3, 0.45], (-50.0, -76.0 + dy, 18.0), seg=12))
        steps.append(crane3("round_box", [14.0, 2.4, 2.3, 0.45], (-50.0, -76.0 + dy, 36.6), seg=12))
    # A-frame portal legs + cross beam
    for xs in (-53.4, -46.6):
        steps.append(crane3("round_box", [1.7, 1.7, 12.2, 0.4], (xs, -76.0, 43.3), seg=12))
    steps.append(crane3("round_box", [8.8, 2.0, 1.9, 0.4], (-50.0, -76.0, 49.6), seg=12))
    steps.append(crane3("round_box", [10.0, 2.0, 1.6, 0.4], (-50.0, -76.0, 37.9), seg=12))
    return steps


def port_crane_boom_steps():
    steps = [
        crane3("round_box", [68.0, 2.8, 2.7, 0.45], (-49.0, -76.0, 38.0), seg=12),
        crane3("round_box", [16.0, 3.2, 3.0, 0.5], (-77.5, -76.0, 38.2), seg=12),  # rear counterweight / machinery deck
        crane3("box", [66.0, 0.18, 0.18], (-49.0, -77.35, 39.45)),
        crane3("box", [66.0, 0.18, 0.18], (-49.0, -74.65, 39.45)),
    ]
    for yc in (-76.0, -24.0, 28.0):
        for dy in (-0.95, 0.95):
            steps.append(rod_xz(-50.0, yc + dy, 49.2, -70.0, 39.5, 0.16))
            steps.append(rod_xz(-50.0, yc + dy, 49.2, -24.0, 39.5, 0.16))
    return steps


def port_crane_cabin_steps():
    return [
        crane3("round_box", [9.4, 8.4, 4.8, 0.6], (-76.0, -76.0, 42.0), seg=16),   # machinery house
        crane3("round_box", [4.8, 4.4, 1.5, 0.3], (-23.0, -76.0, 39.7), seg=12),  # trolley
        crane3("round_box", [3.6, 3.2, 2.8, 0.45], (-23.0, -76.0, 35.2), seg=12), # operator cab
        crane3("round_box", [9.6, 8.6, 0.5, 0.2], (-76.0, -76.0, 44.5), seg=12),
    ]


def port_crane_glass_steps():
    steps = []
    for hs in (-76.0 + 52.0 * k for k in range(3)):
        for i in range(3):
            steps.append(S("box", [0.16, 1.5, 1.15], (-70.97, hs - 2.2 + 2.2 * i, 42.6)))
        steps.append(S("box", [0.16, 2.2, 1.15], (-21.12, hs, 35.7)))
        steps.append(S("box", [2.2, 0.16, 1.15], (-23.0, hs + 1.63, 35.7)))
    return steps


def port_crane_cables_steps():
    steps = []
    for yc in (-76.0, -24.0, 28.0):
        for dx in (-1.2, 1.2):
            for dy in (-1.0, 1.0):
                steps.append(S("cylinder", [0.13, 2.4], (-23.0 + dx, yc + dy, 37.8), seg=10))
                steps.append(S("cylinder", [0.12, 3.9], (-23.0 + dx * 1.45, yc + dy, 31.85), seg=10))
        steps.append(S("round_box", [4.9, 2.7, 0.5, 0.15], (-23.0, yc, 29.8), seg=8))
        steps.append(S("box", [4.9, 0.25, 0.5], (-23.0, yc - 1.35, 29.8)))
        steps.append(S("box", [4.9, 0.25, 0.5], (-23.0, yc + 1.35, 29.8)))
    return steps


def yard_stack(x, tier, y0, count):
    z = 3.1 + 1.31 + 2.65 * tier
    return C("round_box", [2.46, 12.3, 2.62, 0.22], (x, y0, z), n=count, pitch=[0, 13.0, 0], seg=8)


# Far-harbour skyline: (cx, cy, width, depth, height); all sit at z=0.
SKYLINE_BLOCKS = [
    (-214.0, -168.0, 26.0, 38.0, 26.0),
    (-220.0, -110.0, 30.0, 46.0, 16.0),
    (-232.0, -52.0, 24.0, 34.0, 34.0),
    (-226.0, 6.0, 32.0, 52.0, 20.0),
    (-238.0, 62.0, 22.0, 36.0, 30.0),
    (-226.0, 116.0, 30.0, 44.0, 14.0),
    (-244.0, -8.0, 24.0, 30.0, 22.0),
]


def skyline_step_rows(h):
    rows, z = [], 5.0
    while z <= h - 3.0 + 1e-6:
        rows.append(z)
        z += 5.2
    return rows


def skyline_window_steps():
    # One linear array per facade (rows pitched in Z) keeps the step list short.
    steps = []
    for cx, cy, w, d, h in SKYLINE_BLOCKS:
        rows = skyline_step_rows(h)
        if not rows or w - 7.0 < 6.0 or d - 7.0 < 6.0:
            continue
        k = len(rows)
        steps.append(C("box", [0.26, d - 7.0, 1.5], (cx + w / 2 + 0.02, cy, rows[0]), n=k, pitch=[0, 0, 5.2]))
        steps.append(C("box", [w - 7.0, 0.26, 1.5], (cx, cy + d / 2 + 0.02, rows[0]), n=k, pitch=[0, 0, 5.2]))
        steps.append(C("box", [w - 7.0, 0.26, 1.5], (cx, cy - d / 2 - 0.02, rows[0]), n=k, pitch=[0, 0, 5.2]))
    return steps


def skyline_roof_steps():
    steps = []
    for i, (cx, cy, w, d, h) in enumerate(SKYLINE_BLOCKS):
        steps.append(S("round_box", [w + 1.8, d + 1.8, 1.4, 0.5], (cx, cy, h + 0.3), seg=16))
        steps.append(S("round_box", [w * 0.38, d * 0.30, 2.6, 0.5], (cx, cy, h + 1.9), seg=12))
        if i in (2, 3):
            steps.append(S("cylinder", [0.32, 7.0], (cx - w * 0.2, cy + d * 0.18, h + 5.8), seg=12))
    return steps


# ---------------------------------------------------------------------------
# v1.7 port dressing: high-mast lights along the land/quay boundary, a tank
# farm + bund on the north plateau, shed roof vents and loading canopies,
# container trucks in the apron lanes and a north container block.
# Quay/land top surface is z=3.10, so every ground-standing part starts there.
# ---------------------------------------------------------------------------
PORT_MASTS_Y = (-108.0, -57.0, -6.0, 45.0, 96.0)
PORT_TANKS = ((-126.0, 58.0), (-126.0, 82.0), (-143.0, 58.0), (-143.0, 82.0))
PORT_TRUCKS = ((-40.8, -6.0), (-50.0, 14.0), (-40.8, 46.0))


def port_mast_pole_steps():
    steps = []
    steps.append(C("cylinder", [0.85, 1.3], (-93.5, PORT_MASTS_Y[0], 3.75), n=5, pitch=[0, 51.0, 0], seg=16))
    steps.append(C("cylinder", [0.30, 24.6], (-93.5, PORT_MASTS_Y[0], 16.7), n=5, pitch=[0, 51.0, 0], seg=14))
    steps.append(C("cylinder", [1.5, 0.35], (-93.5, PORT_MASTS_Y[0], 29.25), n=5, pitch=[0, 51.0, 0], seg=20))
    steps.append(C("sphere", [0.55], (-93.5, PORT_MASTS_Y[0], 29.62), n=5, pitch=[0, 51.0, 0],
                   scale=(1.0, 1.0, 0.6), seg=16))
    return steps


def port_mast_lamp_steps():
    steps = []
    for k in range(6):
        a = math.radians(60 * k)
        dx, dy = 0.98 * math.cos(a), 0.98 * math.sin(a)
        steps.append(C("sphere", [0.42], (round(-93.5 + dx, 4), round(PORT_MASTS_Y[0] + dy, 4), 28.95),
                       n=5, pitch=[0, 51.0, 0], seg=12))
    return steps


def port_tank_steps():
    steps = []
    for tx, ty in PORT_TANKS:
        steps.append(S("cylinder", [7.5, 0.5], (tx, ty, 3.35), seg=32))
        steps.append(S("cylinder", [7.2, 12.4], (tx, ty, 9.8), seg=32))
    return steps


def port_tank_roof_steps():
    steps = []
    for tx, ty in PORT_TANKS:
        steps.append(S("sphere", [7.35], (tx, ty, 16.0), scale=(1.0, 1.0, 0.34), seg=28))
        steps.append(S("cylinder", [0.55, 1.1], (tx, ty, 18.7), seg=14))
        steps.append(S("torus", [7.3, 0.12], (tx, ty, 16.05), seg=32))
        steps.append(S("box", [0.12, 0.6, 12.8], (tx + 7.22, ty, 9.75)))
    return steps


def port_shed_vent_steps():
    steps = []
    for sy in (-92.0, -8.0):
        for oy in (-24.0, -8.0, 8.0, 24.0):
            steps.append(S("cylinder", [1.15, 1.5], (-118.0, sy + oy, 23.3), seg=20))
            steps.append(S("cylinder", [1.5, 0.32], (-118.0, sy + oy, 24.18), seg=20))
    return steps


def port_shed_canopy_steps():
    steps = []
    for sy in (-92.0, -8.0):
        steps.append(S("round_box", [4.4, 46.0, 0.55, 0.18], (-102.8, sy, 13.9), seg=16))
        for oy in (-22.0, -11.0, 0.0, 11.0, 22.0):
            steps.append(S("cylinder", [0.26, 10.6], (-101.05, sy + oy, 8.4), seg=14))
    return steps


def port_truck_cab_steps():
    steps = []
    for tx, ty in PORT_TRUCKS:
        steps.append(S("round_box", [2.4, 2.05, 2.35, 0.3], (tx, ty + 1.55, 5.42), seg=16))
        steps.append(S("box", [2.2, 5.6, 0.42], (tx, ty - 0.1, 4.10)))
    return steps


def port_truck_dark_steps():
    steps = []
    for tx, ty in PORT_TRUCKS:
        for ax in (1.9, -1.1, -10.3, -11.6):
            for sx in (-1.12, 1.12):
                steps.append(S("cylinder", [0.52, 0.36], (tx + sx, ty + ax, 3.62), rot=(0, 90, 0), seg=14))
        steps.append(S("box", [2.5, 11.6, 0.32], (tx, ty - 7.0, 4.24)))
        steps.append(S("cylinder", [0.085, 2.6], (tx + 1.0, ty + 0.38, 5.0), seg=10))
        steps.append(S("box", [2.0, 0.10, 0.78], (tx, ty + 2.56, 5.95)))
        steps.append(S("box", [0.06, 0.9, 0.65], (tx - 1.2, ty + 1.7, 5.95)))
        steps.append(S("box", [0.06, 0.9, 0.65], (tx + 1.2, ty + 1.7, 5.95)))
    return steps


PORT = [
    asset("port_land", "port", "container_cream", chain(
        S("round_box", [60.6, 284.0, 5.2, 1.8], (-121.7, -10.0, 0.5), seg=24),
    ), note="港区陆域堆场台地（与码头齐平 z=3.10，托起仓库/堆场后场）"),
    asset("port_quay", "port", "floor_slate", chain(
        S("round_box", [58.0, 232.0, 5.2, 0.8], (-63.0, -28.0, 0.5), seg=24),
    ), note="码头岸壁平台（顶 z=3.10，前沿 x=-34，长 232m）"),
    asset("port_quay_coping", "port", "container_cream", chain(
        S("round_box", [1.4, 232.0, 0.34, 0.12], (-34.55, -28.0, 3.2), seg=12),
    ), note="码头前沿浅色压顶石"),
    asset("port_quay_fender", "port", "dash_navy", chain(
        S("round_box", [0.5, 232.0, 0.9, 0.12], (-33.9, -28.0, 1.35), seg=12),
        C("round_box", [0.7, 1.5, 2.7, 0.24], (-33.5, -138.0, 1.7), n=17, pitch=[0, 13.5, 0], seg=12),
    ), note="岸壁深青护舷带+17 个橡胶护舷"),
    asset("port_quay_markings", "port", "container_yellow", chain(
        S("box", [0.3, 218.0, 0.05], (-40.0, -28.0, 3.13)),
        C("box", [4.2, 0.28, 0.05], (-42.5, -134.0, 3.13), n=12, pitch=[0, 19.0, 0]),
        S("box", [16.5, 0.24, 0.05], (-50.0, -144.5, 3.13)),
    ), note="码头面黄色车道线与集卡待命位标线"),
    asset("port_crane_rails", "port", "trim_teal", chain(
        S("round_box", [1.3, 224.0, 0.22, 0.08], (-44.0, -28.0, 3.18), seg=12),
        S("round_box", [1.3, 224.0, 0.22, 0.08], (-56.0, -28.0, 3.18), seg=12),
        S("box", [0.42, 224.0, 0.2], (-44.0, -28.0, 3.32)),
        S("box", [0.42, 224.0, 0.2], (-56.0, -28.0, 3.32)),
    ), note="岸桥行走轨道两条（中心 x=-44/-56）"),
    asset("port_bollards", "port", "dash_navy", chain(
        C("cylinder", [0.95, 0.45], (-36.8, -136.0, 3.33), n=11, pitch=[0, 21.0, 0], seg=20),
        C("cylinder", [0.58, 1.25], (-36.8, -136.0, 4.05), n=11, pitch=[0, 21.0, 0], seg=20),
        C("cylinder", [0.82, 0.34], (-36.8, -136.0, 4.72), n=11, pitch=[0, 21.0, 0], seg=20),
    ), note="码头前沿 11 个系缆桩（底座+桩身+圆盘帽）"),
    asset("port_crane_frame", "port", "hull_orange", seq(port_crane_frame_steps())),
    asset("port_crane_boom", "port", "hull_orange", seq(port_crane_boom_steps())),
    asset("port_crane_cabin", "port", "cream", seq(port_crane_cabin_steps())),
    asset("port_crane_glass", "port", "glass_navy", seq(port_crane_glass_steps())),
    asset("port_crane_cables", "port", "dash_navy", seq(port_crane_cables_steps())),
    asset("port_yard_teal", "port", "container_teal", seq([
        yard_stack(-63.0, 0, -126.0, 11), yard_stack(-63.0, 1, -113.0, 8), yard_stack(-63.0, 2, -100.0, 5),
        yard_stack(-68.4, 0, -120.0, 10), yard_stack(-68.4, 1, -107.0, 7),
        yard_stack(-79.0, 0, -126.0, 10), yard_stack(-79.0, 1, -113.0, 6), yard_stack(-79.0, 2, -120.0, 3),
        yard_stack(-86.8, 0, -115.0, 6), yard_stack(-86.8, 1, -102.0, 4),
    ])),
    asset("port_yard_coral", "port", "container_coral", seq([
        yard_stack(-65.7, 0, -118.0, 9), yard_stack(-65.7, 1, -105.0, 6), yard_stack(-65.7, 2, -110.0, 3),
        yard_stack(-71.1, 0, -126.0, 10), yard_stack(-71.1, 1, -113.0, 6),
        yard_stack(-81.7, 0, -118.0, 9), yard_stack(-81.7, 1, -105.0, 5),
    ])),
    asset("port_yard_cream", "port", "container_cream", seq([
        yard_stack(-73.8, 0, -120.0, 10), yard_stack(-73.8, 1, -107.0, 8), yard_stack(-73.8, 2, -94.0, 5), yard_stack(-73.8, 3, -100.0, 2),
        yard_stack(-76.4, 0, -115.0, 8), yard_stack(-76.4, 1, -102.0, 5),
        yard_stack(-84.2, 0, -122.0, 9), yard_stack(-84.2, 1, -109.0, 5),
    ])),
    asset("port_shed_body", "port", "container_cream", chain(
        C("round_box", [26.0, 66.0, 16.0, 1.6], (-118.0, -92.0, 11.1), n=2, pitch=[0, 84.0, 0], seg=16),
    ), note="港区两座仓库主体（长 66m × 高 16m）"),
    asset("port_shed_roof", "port", "trim_teal", chain(
        C("round_box", [28.4, 68.6, 2.2, 0.8], (-118.0, -92.0, 20.2), n=2, pitch=[0, 84.0, 0], seg=16),
        C("round_box", [13.5, 68.6, 1.8, 0.6], (-118.0, -92.0, 21.8), n=2, pitch=[0, 84.0, 0], seg=16),
    ), note="仓库深青双坡屋面"),
    asset("port_shed_doors", "port", "container_coral", seq([
        S("box", [0.35, 9.0, 9.2], (-104.8, sy + oy, 7.7))
        for sy in (-92.0, -8.0) for oy in (-20.0, 0.0, 20.0)
    ] + [
        S("box", [0.42, 9.6, 0.55], (-104.74, sy + oy, 12.55))
        for sy in (-92.0, -8.0) for oy in (-20.0, 0.0, 20.0)
    ])),
    asset("port_tower_body", "port", "cream", chain(
        S("cylinder", [4.1, 27.5], (-88.0, 68.0, 16.85), seg=32),
        S("cylinder", [5.4, 1.6], (-88.0, 68.0, 30.9), seg=32),
    ), note="港区调度塔：奶油塔身+联络环"),
    asset("port_tower_glass", "port", "glass_navy", chain(
        S("cylinder", [5.8, 4.7], (-88.0, 68.0, 34.0), seg=32),
    ), note="调度塔深青玻璃指挥舱"),
    asset("port_tower_top", "port", "trim_teal", chain(
        S("cylinder", [6.4, 1.2], (-88.0, 68.0, 36.95), seg=32),
        S("torus", [5.9, 0.25], (-88.0, 68.0, 33.3), seg=32),
        S("cylinder", [0.26, 7.6], (-88.0, 68.0, 41.2), seg=16),
        S("box", [2.6, 0.2, 0.2], (-88.0, 68.0, 42.4)),
    ), note="调度塔顶盖+观察环+天线桅"),
    asset("port_lights", "port", "warm_light", chain(
        S("sphere", [0.55], (-88.0, 68.0, 45.4), seg=16),
        S("sphere", [0.5], (-176.0, 100.0, 25.4), seg=16),
        S("sphere", [0.55], (-56.0, 120.0, 3.5), seg=16),
        S("sphere", [0.55], (-72.0, -140.0, 3.5), seg=16),
    ), note="塔顶/灯塔/两座航标灯（暖光灯球）"),
    asset("port_breakwater", "port", "floor_slate", chain(
        S("round_box", [10.0, 262.0, 4.8, 1.0], (-176.0, -18.0, 1.15), seg=24),
        S("round_box", [7.8, 262.0, 0.55, 0.2], (-176.0, -18.0, 3.8), seg=16),
    ), note="防波堤：胸墙+堤顶步道"),
    asset("port_lighthouse", "port", "cream", chain(
        S("cylinder", [3.6, 2.4], (-176.0, 100.0, 5.4), seg=28),
        S("cylinder", [3.1, 12.0], (-176.0, 100.0, 12.3), seg=28),
        S("cylinder", [4.6, 1.2], (-176.0, 100.0, 18.9), seg=28),
    ), note="防波堤灯塔：基座+奶油塔身+瞭望环"),
    asset("port_lighthouse_band", "port", "hull_red", chain(
        S("cylinder", [3.18, 3.2], (-176.0, 100.0, 10.2), seg=28),
        S("cylinder", [3.18, 1.4], (-176.0, 100.0, 15.4), seg=28),
        S("sphere", [3.3], (-176.0, 100.0, 23.6), scale=(1.0, 1.0, 0.55), seg=24),
        S("cylinder", [0.22, 3.0], (-176.0, 100.0, 26.6), seg=12),
    ), note="灯塔红色腰箍+红色顶帽+避雷针"),
    asset("port_lighthouse_lamp", "port", "glass_navy", chain(
        S("cylinder", [2.5, 3.0], (-176.0, 100.0, 20.8), seg=24),
    ), note="灯塔灯室玻璃罩（内透暖光灯球）"),
    asset("port_tug_hull", "port", "hull_orange", seq(port_tug_steps(lambda bx, by: [
        S("round_box", [7.6, 25.0, 4.8, 1.8], (bx, by, 1.5), seg=24),
        S("sphere", [3.9], (bx, by + 10.8, 1.4), scale=(0.95, 1.45, 0.62), seg=24),
    ])), note="两艘港作拖轮橙色圆角船体（左舷待命 + 船尾待命）"),
    asset("port_tug_cabin", "port", "cream", seq(port_tug_steps(lambda bx, by: [
        S("round_box", [5.4, 9.6, 4.2, 0.7], (bx, by + 1.8, 5.9), seg=20),
        S("round_box", [4.2, 5.2, 2.8, 0.55], (bx, by + 2.4, 9.3), seg=20),
        S("round_box", [5.8, 10.0, 0.45, 0.18], (bx, by + 1.8, 8.1), seg=16),
    ])), note="拖轮奶油驾驶室+上层操舵室"),
    asset("port_tug_trim", "port", "trim_teal", seq(port_tug_steps(lambda bx, by: [
        S("cylinder", [1.15, 3.2], (bx, by - 2.8, 8.7), seg=24),
        S("cylinder", [0.18, 4.4], (bx, by + 3.2, 11.5), seg=12),
        S("box", [1.9, 0.2, 0.2], (bx, by + 3.2, 12.1)),
        S("torus", [0.72, 0.22], (bx - 4.0, by - 8.0, 2.6), rot=(0, 90, 0), seg=16),
        S("torus", [0.72, 0.22], (bx + 4.0, by - 8.0, 2.6), rot=(0, 90, 0), seg=16),
    ])), note="拖轮青绿烟囱+桅杆+两舷靠球"),
    asset("port_tug_fender", "port", "hull_red", seq(port_tug_steps(lambda bx, by: [
        S("cylinder", [1.18, 0.7], (bx, by - 2.8, 9.4), seg=24),
        S("round_box", [7.7, 25.1, 0.55, 0.2], (bx, by, 3.75), seg=16),
    ])), note="拖轮烟囱红箍+吃水线红腰线"),
    asset("port_tug_glass", "port", "glass_navy", seq(port_tug_steps(lambda bx, by: [
        S("box", [0.16, 3.6, 1.15], (bx + 2.12, by + 2.4, 9.65)),
        S("box", [3.4, 0.16, 1.15], (bx, by + 5.02, 9.65)),
        S("box", [3.4, 0.16, 1.15], (bx, by - 0.22, 9.65)),
        S("box", [0.16, 2.2, 1.0], (bx + 2.72, by + 2.4, 6.4)),
    ])), note="拖轮深青舷窗与驾驶室观察窗"),
    asset("port_buoys", "port", "hull_red", chain(
        S("cylinder", [1.6, 1.3], (-56.0, 120.0, 0.35), seg=24),
        S("cylinder", [0.9, 2.4], (-56.0, 120.0, 1.9), seg=20),
        S("sphere", [1.15], (-56.0, 120.0, 3.0), scale=(1.0, 1.0, 0.35), seg=16),
        S("cylinder", [1.6, 1.3], (-72.0, -140.0, 0.35), seg=24),
        S("cylinder", [0.9, 2.4], (-72.0, -140.0, 1.9), seg=20),
        S("sphere", [1.15], (-72.0, -140.0, 3.0), scale=(1.0, 1.0, 0.35), seg=16),
    ), note="港池口两座红色航标浮筒"),
    asset("port_skyline", "port", "stage_mint", chain(*[
        S("round_box", [w, d, h, 1.4], (cx, cy, h / 2), seg=16)
        for cx, cy, w, d, h in SKYLINE_BLOCKS
    ]), note="远景港城市天际线剪影（薄雾青绿）"),
    asset("port_skyline_windows", "port", "container_teal", seq(skyline_window_steps()),
          note="天际线楼体三面水平窗带"),
    asset("port_skyline_roof", "port", "trim_teal", seq(skyline_roof_steps()),
          note="天际线女儿墙压顶+屋顶机房+两根桅杆"),
    asset("port_far_hills", "port", "mint", chain(
        S("sphere", [58.0], (-360.0, -150.0, -8.0), scale=(1.2, 2.6, 0.55), seg=24),
        S("sphere", [66.0], (-390.0, 40.0, -10.0), scale=(1.1, 2.9, 0.62), seg=24),
        S("sphere", [52.0], (-350.0, 180.0, -8.0), scale=(1.2, 2.2, 0.5), seg=24),
    ), note="极远景薄荷色低缓山体"),
    # v1.7 port dressing: ground-level life between the quay and the plateau.
    asset("port_mast_poles", "port", "trim_teal", seq(port_mast_pole_steps()),
          note="港区 5 座高杆灯（x=-93.5，y=-108…96 步距 51 m，顶高约 30 m）：基座+灯杆+灯盘+顶帽"),
    asset("port_mast_lamps", "port", "warm_light", seq(port_mast_lamp_steps()),
          note="高杆灯灯盘下 6 盏暖光灯球 ×5 座"),
    asset("port_tanks", "port", "cream", seq(port_tank_steps()),
          note="北侧罐区 4 座奶油色立式储罐（r 7.2 m，顶 z=16.0）"),
    asset("port_tank_roofs", "port", "trim_teal", seq(port_tank_roof_steps()),
          note="储罐青绿拱顶+顶栏+呼吸阀+侧梯"),
    asset("port_tank_bund", "port", "floor_slate", chain(
        S("box", [0.5, 45.6, 1.0], (-151.7, 70.0, 3.6)),
        S("box", [0.5, 45.6, 1.0], (-116.3, 70.0, 3.6)),
        S("box", [35.9, 0.5, 1.0], (-134.0, 47.2, 3.6)),
        S("box", [35.9, 0.5, 1.0], (-134.0, 92.8, 3.6)),
    ), note="罐区防火围堰（35.9×45.6 m，高 1 m）"),
    asset("port_shed_vents", "port", "trim_teal", seq(port_shed_vent_steps()),
          note="两座仓库屋脊通风帽（每座 4 个）"),
    asset("port_shed_canopy", "port", "trim_teal", seq(port_shed_canopy_steps()),
          note="仓库东侧装卸雨棚（46 m 长）+ 每座 5 根立柱"),
    asset("port_truck_cab", "port", "container_yellow", seq(port_truck_cab_steps()),
          note="码头集卡牵引车：黄色驾驶室+牵引底盘（3 辆，车道 x=-40.8/-50.0）"),
    asset("port_truck_dark", "port", "dash_navy", seq(port_truck_dark_steps()),
          note="集卡深青件：每辆 8 轮+挂车底架+排气管+前挡/侧窗"),
    asset("port_truck_cargo_coral", "port", "container_coral", chain(
        S("round_box", [2.46, 12.4, 2.6, 0.2], (-40.8, -13.0, 5.68), seg=8),
    ), note="集卡 1 上的珊瑚色 40 尺箱（车道 x=-40.8, y=-6）"),
    asset("port_truck_cargo_teal", "port", "container_teal", chain(
        S("round_box", [2.46, 12.4, 2.6, 0.2], (-50.0, 7.0, 5.68), seg=8),
    ), note="集卡 2 上的青绿 40 尺箱（两轨之间 x=-50.0, y=14）"),
    asset("port_truck_cargo_cream", "port", "container_cream", chain(
        S("round_box", [2.46, 12.4, 2.6, 0.2], (-40.8, 39.0, 5.68), seg=8),
    ), note="集卡 3 上的奶油色 40 尺箱（车道 x=-40.8, y=46）"),
    asset("port_yard_north_teal", "port", "container_teal", seq([
        yard_stack(-63.0, 0, 16.5, 2), yard_stack(-63.0, 1, 16.5, 1),
        yard_stack(-68.4, 0, 29.5, 1), yard_stack(-68.4, 1, 16.5, 1),
        yard_stack(-76.4, 0, 29.5, 1), yard_stack(-84.2, 0, 16.5, 1),
    ]), note="堆场北区青绿箱组（y 10.4–35.7，接在既有堆场北端）"),
    asset("port_yard_north_coral", "port", "container_coral", seq([
        yard_stack(-65.7, 0, 29.5, 1), yard_stack(-65.7, 1, 16.5, 1),
        yard_stack(-71.1, 0, 16.5, 2),
        yard_stack(-79.0, 0, 29.5, 1), yard_stack(-81.7, 0, 16.5, 1),
    ]), note="堆场北区珊瑚色箱组"),
    asset("port_yard_north_cream", "port", "container_cream", seq([
        yard_stack(-73.8, 0, 16.5, 2), yard_stack(-76.4, 0, 16.5, 1),
        yard_stack(-86.8, 0, 29.5, 1), yard_stack(-84.2, 1, 29.5, 1),
    ]), note="堆场北区奶油色箱组"),
]


# ---------------------------------------------------------------------------
# Engine room: open cutaway diorama for the P0 model gallery. Same metres,
# same cream/teal/orange/yellow family as the exterior and the bridge.
# ---------------------------------------------------------------------------
ENGINE = [
    asset("engine_floor_slate", "engine", "floor_slate", chain(
        S("box", [14.2, 18.2, 0.35], (0, 0, -0.175)),
    )),
    asset("engine_walls_cream", "engine", "cream", chain(
        S("box", [14.2, 0.4, 5.9], (0, -9.0, 2.95)),
        S("box", [0.4, 18.0, 5.9], (-7.0, 0, 2.95)),
        S("box", [0.4, 18.0, 2.0], (7.0, 0, 1.0)),
        S("box", [14.2, 0.4, 1.2], (0, 9.0, 0.6)),
        C("box", [14.2, 0.45, 0.45], (0, -6.0, 5.65), n=3, pitch=[0, 5.0, 0]),
    )),
    asset("engine_trim_teal", "engine", "trim_teal", chain(
        S("box", [14.0, 0.55, 1.0], (0, -8.82, 0.55)),
        S("box", [0.55, 18.0, 1.0], (-6.82, 0, 0.55)),
        S("box", [0.6, 18.0, 0.28], (7.0, 0, 2.0)),
        C("box", [2.2, 0.14, 1.8], (-4.5, -8.75, 3.05), n=4, pitch=[3.0, 0, 0]),
    )),
    asset("engine_main_teal", "engine", "engine_teal", chain(
        S("round_box", [4.2, 8.8, 2.9, 0.9], (0, 0, 1.65), seg=24),
        S("round_box", [4.6, 9.0, 0.5, 0.22], (0, 0, 0.45), seg=20),
    )),
    asset("engine_heads_orange", "engine", "hull_orange", chain(
        C("cylinder", [0.58, 1.15], (0, -3.25, 3.62), n=6, pitch=[0, 1.3, 0], seg=24),
        C("sphere", [0.30], (0, -3.25, 4.25), n=6, pitch=[0, 1.3, 0], scale=(1.2, 1.2, 0.45), seg=20),
        S("cylinder", [1.35, 0.55], (0, -4.62, 1.9), rot=(90, 0, 0), seg=32),
        S("cylinder", [0.52, 0.68], (0, -4.78, 1.9), rot=(90, 0, 0), seg=24),
    )),
    asset("engine_steel_cream", "engine", "cream", chain(
        S("round_box", [3.6, 7.8, 0.55, 0.25], (0, 0, 3.05), seg=20),
        C("box", [0.16, 1.15, 0.95], (2.16, -2.85, 1.55), n=5, pitch=[0, 1.45, 0]),
        C("box", [0.16, 1.15, 0.95], (-2.16, -2.85, 1.55), n=5, pitch=[0, 1.45, 0]),
    )),
    asset("engine_aux_cream", "engine", "cream", chain(
        S("round_box", [2.3, 3.2, 1.75, 0.55], (-4.25, 3.1, 1.1), seg=24),
        S("cylinder", [0.95, 3.6], (4.2, 4.1, 1.8), seg=28),
        S("sphere", [0.96], (4.2, 4.1, 3.6), scale=(1.0, 1.0, 0.45), seg=28),
        C("cylinder", [0.65, 2.4], (-4.9, -3.6, 1.25), n=2, pitch=[0, 0, 1.45], rot=(90, 0, 0), seg=24),
    )),
    asset("engine_aux_orange", "engine", "container_coral", chain(
        S("round_box", [2.0, 2.9, 0.4, 0.18], (-4.25, 3.1, 2.03), seg=20),
        S("cylinder", [1.02, 0.34], (4.2, 4.1, 2.65), seg=28),
        S("cylinder", [1.02, 0.28], (4.2, 4.1, 0.95), seg=28),
    )),
    asset("engine_pipes_yellow", "engine", "accent", chain(
        S("cylinder", [0.24, 8.8], (1.45, -0.1, 3.75), rot=(90, 0, 0), seg=20),
        S("cylinder", [0.18, 8.0], (-1.45, -0.1, 3.68), rot=(90, 0, 0), seg=20),
        S("box", [13.6, 0.35, 0.35], (0, 0, 5.32)),
        S("cylinder", [0.35, 0.35], (2.2, 0, 5.0), seg=20),
        S("box", [0.18, 10.0, 0.06], (2.6, 0, 0.03)),
        S("box", [0.18, 10.0, 0.06], (-2.6, 0, 0.03)),
        S("box", [5.38, 0.18, 0.06], (0, 4.85, 0.03)),
        S("box", [5.38, 0.18, 0.06], (0, -4.85, 0.03)),
        S("cylinder", [0.07, 5.2], (2.55, 0, 1.05), rot=(90, 0, 0), seg=16),
        C("box", [0.09, 0.09, 1.05], (2.55, -2.4, 0.525), n=4, pitch=[0, 1.6, 0]),
    )),
    asset("engine_pipes_mint", "engine", "mint", chain(
        S("cylinder", [0.28, 16.5], (-6.42, -0.5, 4.45), rot=(90, 0, 0), seg=20),
        S("cylinder", [0.22, 13.0], (0, -8.45, 5.05), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.22, 4.4], (-6.42, 5.8, 2.25), seg=20),
        S("cylinder", [0.22, 4.4], (-6.42, -5.8, 2.25), seg=20),
        S("cylinder", [0.22, 10.6], (-1.1, 2.5, 5.0), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.78, 2.0], (4.45, -2.6, 1.15), seg=28),
        S("sphere", [0.78], (4.45, -2.6, 2.15), scale=(1.0, 1.0, 0.45), seg=24),
    )),
    asset("engine_console_teal", "engine", "trim_teal", chain(
        S("round_box", [2.4, 1.3, 0.95, 0.3], (-4.55, 6.4, 0.68), seg=24),
        S("round_box", [1.9, 0.95, 0.18, 0.08], (-4.55, 6.25, 1.22), rot=(-12, 0, 0), seg=20),
    )),
    asset("engine_console_cream", "engine", "cream", chain(
        S("box", [1.45, 0.12, 0.52], (-4.55, 5.98, 1.38), rot=(-12, 0, 0)),
        C("sphere", [0.065], (-5.02, 5.92, 1.4), n=4, pitch=[0.28, 0, 0], seg=16),
        S("box", [0.9, 0.5, 0.62], (4.4, 6.7, 0.55)),
        S("sphere", [0.32], (4.4, 6.75, 0.9), scale=(1.0, 0.8, 0.45), seg=20),
    )),
    asset("engine_lights", "engine", "warm_light", chain(
        C("sphere", [0.20], (-3.5, 0, 5.1), n=3, pitch=[3.5, 0, 0], seg=20),
    )),
]


# ---------------------------------------------------------------------------
# Bridge: P0 main playable space. Local room x[-3.4,3.4], y[-3,3], z[0,2.95].
# Camera looks toward +Y through the open front window.
# ---------------------------------------------------------------------------
def bridge_binocular_steps():
    """Twin-barrel binoculars resting on the sloped port console top.

    The console top slab is tilted -8 deg about X, so the barrels lie along
    that slope (tangent to the surface) with the eyepieces toward the officer
    and the larger objective rings toward the window.
    """
    tilt = math.radians(8.0)
    uy, uz = -math.cos(tilt), math.sin(tilt)   # along the slope, toward viewer
    cx, cy, cz = -2.25, 1.560, 1.148            # centre of the barrel pair

    def at(d, dx=0.0):
        return (round(cx + dx, 4), round(cy + uy * d, 4), round(cz + uz * d, 4))

    steps = []
    for dx in (-0.08, 0.08):
        steps.append(S("cylinder", [0.075, 0.30], at(0.0, dx), rot=(82, 0, 0), seg=18))
        steps.append(S("cylinder", [0.088, 0.07], at(-0.10, dx), rot=(82, 0, 0), seg=18))
        steps.append(S("cylinder", [0.045, 0.08], at(0.18, dx), rot=(82, 0, 0), seg=14))
    steps.append(S("round_box", [0.20, 0.14, 0.10, 0.03], (cx, cy, cz), rot=(-8, 0, 0), seg=12))
    return steps


BRIDGE = [
    asset("bridge_floor", "bridge", "floor_slate", chain(
        S("round_box", [6.8, 6.0, 0.22, 0.08], (0, 0, -0.11), seg=20),
    )),
    asset("bridge_walls_cream", "bridge", "cream", chain(
        S("box", [6.8, 0.24, 2.95], (0, -3.0, 1.475)),
        S("box", [6.8, 0.26, 1.0], (0, 3.0, 0.50)),
        S("box", [6.8, 0.28, 0.25], (0, 2.98, 2.825)),
        S("box", [0.24, 6.0, 1.02], (-3.4, 0, 0.51)),
        S("box", [0.24, 6.0, 1.02], (3.4, 0, 0.51)),
        S("box", [0.25, 6.0, 0.28], (-3.4, 0, 2.81)),
        S("box", [0.25, 6.0, 0.28], (3.4, 0, 2.81)),
        S("box", [0.28, 0.32, 2.95], (-3.3, 2.9, 1.475)),
        S("box", [0.28, 0.32, 2.95], (3.3, 2.9, 1.475)),
        C("box", [0.10, 0.18, 1.75], (-1.05, 2.96, 1.875), n=2, pitch=[2.1, 0, 0]),
        C("box", [0.16, 0.22, 1.65], (-3.25, -1.15, 1.845), n=2, pitch=[0, 2.3, 0]),
        C("box", [0.16, 0.22, 1.65], (3.25, -1.15, 1.845), n=2, pitch=[0, 2.3, 0]),
        S("round_box", [6.8, 6.0, 0.22, 0.08], (0, 0, 3.06), seg=20),
    )),
    asset("bridge_trim_teal", "bridge", "trim_teal", chain(
        C("box", [1.35, 0.12, 0.60], (-2.30, -2.82, 0.56), n=4, pitch=[1.55, 0, 0]),
        S("box", [1.35, 4.1, 0.035], (0, 0.0, 0.018)),
        S("box", [4.2, 0.055, 0.075], (0, 1.405, 0.57)),
        S("box", [6.5, 0.14, 0.10], (0, 2.84, 2.69)),
        S("box", [0.14, 5.7, 0.10], (-3.23, 0, 2.68)),
        S("box", [0.14, 5.7, 0.10], (3.23, 0, 2.68)),
        S("round_box", [0.75, 0.35, 0.10, 0.04], (1.55, 1.72, 1.05), seg=20),
    )),
    asset("bridge_console_body", "bridge", "console_gold", chain(
        S("round_box", [5.0, 0.88, 0.88, 0.28], (0, 1.85, 0.46), seg=24),
        S("round_box", [4.95, 0.92, 0.18, 0.08], (0, 1.86, 0.94), rot=(-8, 0, 0), seg=24),
        S("round_box", [0.95, 0.7, 0.72, 0.2], (-2.2, 1.72, 0.60), seg=24),
        S("round_box", [0.95, 0.7, 0.72, 0.2], (2.2, 1.72, 0.60), seg=24),
    )),
    asset("bridge_dash_navy", "bridge", "dash_navy", chain(
        S("round_box", [2.65, 0.22, 0.74, 0.10], (0, 2.18, 1.15), rot=(-10, 0, 0), seg=24),
        S("round_box", [0.42, 0.16, 0.32, 0.06], (-1.75, 1.86, 1.06), seg=20),
    )),
    asset("bridge_gauge_rims", "bridge", "hull_orange", chain(
        C("cylinder", [0.185, 0.075], (-0.78, 2.012, 1.14), n=4, pitch=[0.52, 0, 0], rot=(90, 0, 0), seg=32),
    )),
    asset("bridge_gauge_faces", "bridge", "gauge_cream", chain(
        C("cylinder", [0.15, 0.035], (-0.78, 1.974, 1.14), n=4, pitch=[0.52, 0, 0], rot=(90, 0, 0), seg=32),
    )),
    asset("bridge_gauge_ticks", "bridge", "dash_navy", chain(
        # small tick marks on the top arc of each of the four dials
        C("box", [0.022, 0.030, 0.030], (-0.78, 1.953, 1.262), n=4, pitch=[0.52, 0, 0]),
        C("box", [0.022, 0.030, 0.024], (-0.84, 1.953, 1.247), n=4, pitch=[0.52, 0, 0], rot=(0, -15, 0)),
        C("box", [0.022, 0.030, 0.024], (-0.72, 1.953, 1.247), n=4, pitch=[0.52, 0, 0], rot=(0, 15, 0)),
        C("box", [0.022, 0.030, 0.022], (-0.88, 1.953, 1.218), n=4, pitch=[0.52, 0, 0], rot=(0, -30, 0)),
        C("box", [0.022, 0.030, 0.022], (-0.68, 1.953, 1.218), n=4, pitch=[0.52, 0, 0], rot=(0, 30, 0)),
    )),
    asset("bridge_needle", "bridge", "needle_orange", chain(
        S("box", [0.024, 0.018, 0.145], (0, 0, 0.06)),
        S("sphere", [0.030], (0, 0, 0), scale=(1.0, 0.55, 1.0), seg=16),
    )),
    asset("bridge_wheel", "bridge", "hull_orange", chain(
        S("torus", [0.27, 0.045], (0, 0, 0), seg=32),
        S("box", [0.48, 0.055, 0.055], (0.22, 0, 0), copies=6),
        S("cylinder", [0.075, 0.10], (0, 0, 0), seg=24),
    ), note="generated in XY plane; runtime rotates X=90deg to face the camera"),
    asset("bridge_levers_orange", "bridge", "hull_orange", chain(
        S("cylinder", [0.035, 0.33], (1.42, 1.72, 1.19), seg=16),
        S("sphere", [0.075], (1.42, 1.72, 1.36), seg=20),
        S("cylinder", [0.035, 0.26], (1.68, 1.72, 1.16), seg=16),
        S("sphere", [0.075], (1.68, 1.72, 1.30), seg=20),
        S("sphere", [0.035], (-0.58, 1.39, 0.68), seg=16),
        S("sphere", [0.035], (-0.40, 1.39, 0.68), seg=16),
        S("sphere", [0.035], (-0.22, 1.39, 0.68), seg=16),
        S("cylinder", [0.07, 0.13], (2.35, 1.67, 1.12), seg=20),
        S("torus", [0.048, 0.016], (2.43, 1.67, 1.12), rot=(90, 0, 0), seg=20),
    )),
    asset("bridge_warning_lamp", "bridge", "lamp_orange", chain(
        S("sphere", [0.075], (1.25, 2.09, 1.36), seg=24),
    )),
    asset("bridge_glass", "bridge", "glass_clear", chain(
        S("box", [6.2, 0.035, 1.65], (0, 3.035, 1.845)),
    )),
    asset("bridge_lights", "bridge", "warm_light", chain(
        C("round_box", [1.05, 0.36, 0.07, 0.028], (-1.8, 0.25, 2.91), n=3, pitch=[1.8, 0, 0], seg=20),
        S("round_box", [0.55, 0.55, 0.06, 0.025], (0.0, 1.55, 2.91), seg=20),
    )),
    # v1.7 bridge dressing: twin-barrel binoculars resting on the port console
    # top (tangent to its -8 deg slope), eyepieces toward the watch officer.
    asset("bridge_binoculars", "bridge", "dash_navy", seq(bridge_binocular_steps()),
          note="驾驶台左控制台顶的双筒望远镜（镜筒+铰接桥+物镜圈+目镜，沿台面 8° 斜面摆放）"),
]


# ---------------------------------------------------------------------------
# Corridor: narrow walkway connecting bridge and cabins.
# x[-0.85,0.85], y[-4,4], z[0,2.45].
# ---------------------------------------------------------------------------
CORRIDOR = [
    asset("corridor_floor", "corridor", "floor_slate", chain(
        S("round_box", [1.75, 8.1, 0.16, 0.06], (0, 0, -0.08), seg=20),
    )),
    asset("corridor_walls_cream", "corridor", "cream", chain(
        S("box", [0.16, 8.0, 0.92], (-0.84, 0, 0.55)),
        S("box", [0.16, 8.0, 0.92], (0.84, 0, 0.55)),
        S("box", [1.84, 0.18, 2.45], (0, 4.03, 1.225)),
        S("box", [1.84, 0.18, 2.45], (0, -4.03, 1.225)),
        S("round_box", [1.78, 8.1, 0.16, 0.06], (0, 0, 2.38), seg=20),
    )),
    asset("corridor_upper_mint", "corridor", "mint", chain(
        S("box", [0.12, 8.0, 1.3], (-0.86, 0, 1.67)),
        S("box", [0.12, 8.0, 1.3], (0.86, 0, 1.67)),
    )),
    asset("corridor_runner_coral", "corridor", "container_coral", chain(
        S("box", [0.62, 6.6, 0.025], (0, 0, 0.013)),
    )),
    asset("corridor_doors_coral", "corridor", "container_coral", chain(
        S("round_box", [0.10, 1.02, 1.95, 0.045], (-0.74, -2.1, 0.99), seg=20),
        S("round_box", [0.10, 1.02, 1.95, 0.045], (0.74, 0.9, 0.99), seg=20),
        S("round_box", [1.02, 0.10, 1.95, 0.045], (0, 3.88, 0.99), seg=20),
    )),
    asset("corridor_door_portholes_teal", "corridor", "trim_teal", chain(
        S("torus", [0.19, 0.035], (0, 3.815, 1.58), rot=(90, 0, 0), seg=28),
        S("torus", [0.17, 0.03], (-0.685, -2.1, 1.58), rot=(0, 90, 0), seg=24),
        S("torus", [0.17, 0.03], (0.685, 0.9, 1.58), rot=(0, 90, 0), seg=24),
    )),
    asset("corridor_porthole_glass", "corridor", "glass_navy", chain(
        S("cylinder", [0.15, 0.03], (0, 3.805, 1.58), rot=(90, 0, 0), seg=28),
        S("cylinder", [0.135, 0.03], (-0.69, -2.1, 1.58), rot=(0, 90, 0), seg=24),
        S("cylinder", [0.135, 0.03], (0.69, 0.9, 1.58), rot=(0, 90, 0), seg=24),
    )),
    asset("corridor_trim_teal", "corridor", "trim_teal", chain(
        S("cylinder", [0.035, 7.5], (-0.68, -0.3, 1.07), rot=(90, 0, 0), seg=16),
        S("cylinder", [0.035, 7.5], (0.68, -0.3, 1.07), rot=(90, 0, 0), seg=16),
        C("box", [1.62, 0.16, 0.14], (0, -3.0, 2.27), n=5, pitch=[0, 1.5, 0]),
        S("sphere", [0.055], (-0.60, 3.82, 1.05), seg=16),
    )),
    asset("corridor_pipes_mint", "corridor", "mint", chain(
        S("cylinder", [0.065, 7.7], (-0.56, -0.1, 2.23), rot=(90, 0, 0), seg=16),
        S("cylinder", [0.065, 7.7], (0.56, -0.1, 2.23), rot=(90, 0, 0), seg=16),
    )),
    asset("corridor_stripes_orange", "corridor", "hull_orange", chain(
        S("box", [0.025, 7.9, 0.11], (-0.755, 0, 1.01)),
        S("box", [0.025, 7.9, 0.11], (0.755, 0, 1.01)),
    )),
    asset("corridor_lights", "corridor", "warm_light", chain(
        C("round_box", [0.48, 0.72, 0.055, 0.025], (0, -2.7, 2.305), n=5, pitch=[0, 1.35, 0], seg=20),
    )),
    # v1.7 corridor dressing: wall-mounted extinguisher (port wall, beside the
    # near cabin door), lifebuoy + watch notice board (starboard wall) and a
    # cream label / band set so every prop reads at corridor eye height.
    asset("corridor_extinguisher", "corridor", "hull_red", chain(
        S("cylinder", [0.095, 0.42], (-0.685, -1.15, 1.44), seg=20),
        S("sphere", [0.095], (-0.685, -1.15, 1.65), scale=(1.0, 1.0, 0.55), seg=20),
        S("cylinder", [0.103, 0.04], (-0.685, -1.15, 1.215), seg=20),
    ), note="走廊左墙挂式灭火器：红瓶身+半球顶+底箍（z 1.19–1.70，扶手以上）"),
    asset("corridor_fittings_navy", "corridor", "dash_navy", seq([
        # extinguisher valve, squeeze lever, hose, nozzle, two wall straps
        S("cylinder", [0.036, 0.11], (-0.685, -1.15, 1.745), seg=14),
        S("box", [0.045, 0.20, 0.03], (-0.685, -1.10, 1.82)),
        S("cylinder", [0.024, 0.48], (-0.605, -1.07, 1.47), seg=12),
        S("cylinder", [0.034, 0.11], (-0.605, -1.07, 1.195), seg=12),
        S("box", [0.12, 0.055, 0.05], (-0.745, -1.15, 1.56)),
        S("box", [0.12, 0.055, 0.05], (-0.745, -1.15, 1.33)),
        # notice-board lettering + pins
        S("box", [0.010, 0.46, 0.024], (0.702, -0.42, 1.72)),
        S("box", [0.010, 0.46, 0.024], (0.702, -0.42, 1.64)),
        S("box", [0.010, 0.46, 0.024], (0.702, -0.42, 1.56)),
        S("box", [0.010, 0.46, 0.024], (0.702, -0.42, 1.48)),
        S("box", [0.010, 0.30, 0.024], (0.702, -0.50, 1.38)),
        S("sphere", [0.018], (0.696, -0.83, 1.775), seg=12),
        S("sphere", [0.018], (0.696, -0.83, 1.525), seg=12),
        S("sphere", [0.018], (0.696, -0.93, 1.885), seg=12),
        S("sphere", [0.018], (0.696, -0.42, 1.745), seg=12),
    ]), note="走廊深青小件：灭火器阀门/压把/软管/喷嘴/抱箍 + 公告板文字线与图钉"),
    asset("corridor_lifebuoy", "corridor", "hull_orange", chain(
        S("torus", [0.27, 0.075], (0.755, -1.75, 1.62), rot=(0, 90, 0), seg=32),
    ), note="走廊右墙救生圈（橙色环，z 1.28–1.97，扶手以上）"),
    asset("corridor_notice_board", "corridor", "wood_warm", chain(
        S("box", [0.07, 1.06, 0.78], (0.765, -0.55, 1.62)),
    ), note="走廊右墙值班/安全公告板木框（1.06×0.78 m）"),
    asset("corridor_board_notes", "corridor", "container_yellow", chain(
        S("box", [0.012, 0.86, 0.065], (0.703, -0.55, 1.885)),
        S("box", [0.014, 0.22, 0.19], (0.701, -0.83, 1.70)),
        S("box", [0.014, 0.22, 0.17], (0.701, -0.83, 1.46)),
    ), note="公告板黄色标题条+两张便签"),
    asset("corridor_accents_cream", "corridor", "cream", seq([
        # extinguisher instruction label
        S("box", [0.012, 0.10, 0.15], (-0.592, -1.15, 1.46)),
        # lifebuoy four white bands + top mounting stub
        S("box", [0.175, 0.085, 0.05], (0.755, -1.75, 1.89)),
        S("box", [0.175, 0.085, 0.05], (0.755, -1.75, 1.35)),
        S("box", [0.175, 0.05, 0.085], (0.755, -1.48, 1.62)),
        S("box", [0.175, 0.05, 0.085], (0.755, -2.02, 1.62)),
        S("box", [0.16, 0.07, 0.075], (0.73, -1.75, 1.975)),
        # notice-board backing paper
        S("box", [0.024, 0.94, 0.66], (0.722, -0.55, 1.62)),
    ]), note="走廊奶油色小件：灭火器说明牌、救生圈四道白带+挂座、公告板底纸"),
]


# ---------------------------------------------------------------------------
# Crew cabin: x[-2.1,2.1], y[-1.9,2.2], z[0,2.35].
# ---------------------------------------------------------------------------
CABIN = [
    asset("cabin_floor_wood", "cabin", "wood_warm", chain(
        S("round_box", [4.2, 4.1, 0.16, 0.06], (0, 0.15, -0.08), seg=20),
    )),
    asset("cabin_walls_cream", "cabin", "cream", chain(
        S("box", [4.2, 0.22, 2.35], (0, 2.31, 1.175)),
        S("box", [0.22, 4.1, 2.35], (-2.21, 0.15, 1.175)),
        S("box", [0.22, 4.1, 2.35], (2.21, 0.15, 1.175)),
        S("box", [4.2, 0.22, 2.35], (0, -2.01, 1.175)),
        S("round_box", [4.2, 4.1, 0.16, 0.06], (0, 0.15, 2.43), seg=20),
    )),
    asset("cabin_bed_teal", "cabin", "trim_teal", chain(
        S("round_box", [0.98, 2.12, 0.22, 0.10], (1.42, 0.28, 0.52), seg=20),
        S("round_box", [0.82, 1.05, 0.35, 0.08], (1.42, 0.12, 0.23), seg=20),
        S("round_box", [0.98, 0.12, 0.72, 0.05], (1.42, 1.34, 0.86), seg=20),
    )),
    asset("cabin_bedding_cream", "cabin", "cream", chain(
        S("round_box", [0.86, 1.98, 0.20, 0.09], (1.42, 0.25, 0.74), seg=20),
        S("sphere", [0.32], (1.42, 1.0, 0.93), scale=(1.15, 0.62, 0.36), seg=28),
    )),
    asset("cabin_blanket_coral", "cabin", "container_coral", chain(
        S("round_box", [0.88, 1.25, 0.16, 0.07], (1.42, -0.22, 0.90), seg=20),
    )),
    asset("cabin_desk_wood", "cabin", "wood_warm", chain(
        S("round_box", [1.38, 0.68, 0.12, 0.05], (-1.25, 1.78, 0.84), seg=20),
    )),
    asset("cabin_desk_teal", "cabin", "trim_teal", chain(
        S("round_box", [0.48, 0.55, 0.72, 0.07], (-1.72, 1.72, 0.36), seg=20),
        S("box", [0.07, 0.07, 0.78], (-0.72, 1.48, 0.39)),
        S("box", [0.07, 0.07, 0.78], (-0.72, 2.02, 0.39)),
    )),
    asset("cabin_porthole_glass", "cabin", "glass_navy", chain(
        S("cylinder", [0.48, 0.04], (-0.2, 2.16, 1.58), rot=(90, 0, 0), seg=32),
    )),
    asset("cabin_porthole_orange", "cabin", "hull_orange", chain(
        S("torus", [0.52, 0.075], (-0.2, 2.155, 1.58), rot=(90, 0, 0), seg=32),
        C("sphere", [0.04], (-0.2, 2.083, 2.12), n=3, pitch=[0.34, 0, 0], seg=12),
    )),
    asset("cabin_pot_coral", "cabin", "container_coral", chain(
        S("cylinder", [0.11, 0.20], (-0.55, 1.72, 1.0), seg=24),
        S("cylinder", [0.125, 0.035], (-0.55, 1.72, 0.915), seg=24),
        S("cylinder", [0.085, 0.18], (-0.86, 1.62, 1.03), seg=24),
        S("round_box", [0.36, 0.07, 0.40, 0.03], (-1.55, 1.95, 1.115), rot=(-8, 0, 0), seg=20),
    )),
    asset("cabin_photo_cream", "cabin", "photo_gold", chain(
        S("box", [0.25, 0.025, 0.29], (-1.55, 1.902, 1.13), rot=(-8, 0, 0)),
        S("box", [0.04, 0.02, 0.08], (-1.62, 1.889, 1.12), rot=(-8, 0, 0)),
        S("box", [0.04, 0.02, 0.08], (-1.55, 1.889, 1.14), rot=(-8, 0, 0)),
        S("box", [0.04, 0.02, 0.08], (-1.48, 1.889, 1.12), rot=(-8, 0, 0)),
        S("cylinder", [0.098, 0.03], (-0.86, 1.62, 1.135), seg=24),
    )),
    asset("cabin_sprouts_green", "cabin", "sprout_green", chain(
        S("sphere", [0.05], (-0.61, 1.72, 1.18), scale=(0.8, 0.5, 1.3), seg=16),
        S("sphere", [0.05], (-0.49, 1.72, 1.17), scale=(0.8, 0.5, 1.25), seg=16),
        S("sphere", [0.04], (-0.55, 1.78, 1.19), scale=(0.8, 0.5, 1.25), seg=16),
        S("sphere", [0.04], (-0.55, 1.66, 1.18), scale=(0.8, 0.5, 1.2), seg=16),
        S("sphere", [0.036], (-0.61, 1.66, 1.21), scale=(0.8, 0.5, 1.2), seg=12),
        S("sphere", [0.036], (-0.50, 1.77, 1.22), scale=(0.8, 0.5, 1.2), seg=12),
    )),
    asset("cabin_poster_yellow", "cabin", "accent", chain(
        S("box", [0.62, 0.035, 0.72], (0.63, 2.175, 1.65)),
        S("sphere", [0.09], (0.78, 2.15, 1.82), scale=(1.0, 0.1, 1.0), seg=20),
    )),
    asset("cabin_poster_teal", "cabin", "trim_teal", chain(
        S("sphere", [0.26], (0.63, 2.15, 1.44), scale=(1.02, 0.06, 0.5), seg=24),
    )),
    asset("cabin_rug_mint", "cabin", "mint", chain(
        S("box", [1.4, 1.1, 0.035], (-0.75, 0.3, 0.018)),
    )),
    asset("cabin_light", "cabin", "warm_light", chain(
        S("round_box", [0.7, 0.4, 0.06, 0.025], (0, 0.4, 2.33), seg=20),
    )),
    # v1.7 cabin dressing: wall clock, shelf above the desk, bedside nightstand
    # with a small lamp, a round stool tucked under the desk, wall hooks + towel
    # and a framed route chart above the bed. Coordinates stay inside the
    # x[-2.1,2.1] y[-1.9,2.2] z[0,2.35] room and clear of the bed/porthole.
    asset("cabin_wood_furniture", "cabin", "wood_warm", seq([
        # wall shelf above the desk + two block brackets
        S("box", [1.04, 0.30, 0.055], (-1.36, 2.04, 1.52)),
        S("box", [0.05, 0.26, 0.10], (-1.76, 2.03, 1.44)),
        S("box", [0.05, 0.26, 0.10], (-0.96, 2.03, 1.44)),
        # bedside nightstand body, top, drawer front and four stub legs
        S("round_box", [0.50, 0.42, 0.46, 0.05], (0.86, 1.80, 0.27), seg=16),
        S("box", [0.56, 0.46, 0.045], (0.86, 1.80, 0.5225)),
        S("box", [0.42, 0.03, 0.22], (0.86, 1.578, 0.28)),
        C("cylinder", [0.03, 0.06], (0.65, 1.63, 0.03), n=2, pitch=[0.42, 0, 0], seg=10),
        C("cylinder", [0.03, 0.06], (0.65, 1.97, 0.03), n=2, pitch=[0.42, 0, 0], seg=10),
        # hook strip + three pegs on the starboard wall
        S("box", [0.07, 0.72, 0.07], (2.065, 1.35, 1.72)),
        C("cylinder", [0.022, 0.10], (2.015, 1.14, 1.72), n=3, pitch=[0, 0.21, 0], rot=(0, 90, 0), seg=12),
        # framed route chart above the bed
        S("box", [0.07, 1.16, 0.78], (2.065, 0.10, 1.86)),
    ]), note="宿舍木作家具：书桌上墙搁板+托块、床头柜+抽屉面板+四脚、右墙挂钩条、床上海图木框"),
    asset("cabin_teal_details", "cabin", "trim_teal", seq([
        # wall clock rim + four hour ticks
        S("torus", [0.235, 0.04], (1.45, 2.165, 1.95), rot=(90, 0, 0), seg=28),
        S("box", [0.018, 0.014, 0.05], (1.63, 2.142, 1.95)),
        S("box", [0.018, 0.014, 0.05], (1.27, 2.142, 1.95)),
        S("box", [0.05, 0.014, 0.018], (1.45, 2.142, 2.13)),
        S("box", [0.05, 0.014, 0.018], (1.45, 2.142, 1.77)),
        # bedside lamp base + stem (shade is warm_light)
        S("cylinder", [0.085, 0.03], (0.95, 1.86, 0.56), seg=20),
        S("cylinder", [0.022, 0.20], (0.95, 1.86, 0.665), seg=12),
        # round stool post, weighted base disc and foot ring
        S("cylinder", [0.04, 0.36], (-1.18, 1.16, 0.27), seg=14),
        S("cylinder", [0.21, 0.045], (-1.18, 1.16, 0.0225), seg=24),
        S("torus", [0.14, 0.018], (-1.18, 1.16, 0.20), seg=24),
    ]), note="宿舍青绿小件：挂钟外圈+四刻度、床头灯座/灯杆、圆凳立柱+底盘+踏环"),
    asset("cabin_cream_textiles", "cabin", "cream", seq([
        # clock face
        S("cylinder", [0.235, 0.05], (1.45, 2.175, 1.95), rot=(90, 0, 0), seg=28),
        # chart paper
        S("box", [0.024, 1.04, 0.66], (2.022, 0.10, 1.86)),
        # hanging towel: cloth + fold over the middle peg
        S("box", [0.075, 0.34, 0.56], (1.985, 1.35, 1.405)),
        S("box", [0.10, 0.34, 0.06], (2.0, 1.35, 1.705)),
        # enamel mug on the shelf + handle
        S("cylinder", [0.052, 0.11], (-0.98, 2.03, 1.6025), seg=20),
        S("torus", [0.036, 0.012], (-0.925, 2.03, 1.605), rot=(0, 90, 0), seg=16),
    ]), note="宿舍奶油/布艺小件：钟面、海图纸、墙上毛巾+挂折、搁板搪瓷杯"),
    asset("cabin_navy_details", "cabin", "dash_navy", seq([
        # clock hub + hour / minute hands
        S("sphere", [0.022], (1.45, 2.135, 1.95), seg=12),
        S("box", [0.034, 0.018, 0.13], (1.407, 2.142, 1.984), rot=(0, -52, 0)),
        S("box", [0.026, 0.018, 0.19], (1.52, 2.138, 1.997), rot=(0, 56, 0)),
        # route chart: title bar, dashed track, two port dots
        S("box", [0.010, 0.30, 0.024], (2.006, -0.24, 2.04)),
        S("box", [0.012, 0.075, 0.026], (2.005, -0.30, 1.66), rot=(28, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, -0.16, 1.74), rot=(28, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, -0.02, 1.82), rot=(30, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, 0.12, 1.90), rot=(24, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, 0.26, 1.96), rot=(14, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, 0.40, 2.00), rot=(12, 0, 0)),
        S("box", [0.012, 0.075, 0.026], (2.005, 0.54, 2.03), rot=(4, 0, 0)),
        S("sphere", [0.022], (2.005, -0.35, 1.63), seg=12),
        S("sphere", [0.022], (2.005, 0.59, 2.035), seg=12),
        # nightstand drawer pull
        S("box", [0.13, 0.025, 0.025], (0.86, 1.556, 0.28)),
    ]), note="宿舍深青小件：钟针+轴帽、海图标题/虚线航线/两端港口点、床头柜拉手"),
    asset("cabin_books_blue", "cabin", "container_blue", seq([
        # three upright books + one leaning on the shelf
        S("box", [0.035, 0.17, 0.24], (-1.80, 2.04, 1.6675)),
        S("box", [0.030, 0.16, 0.21], (-1.762, 2.04, 1.6525)),
        S("box", [0.042, 0.175, 0.26], (-1.722, 2.04, 1.6775)),
        S("box", [0.035, 0.16, 0.22], (-1.66, 2.04, 1.653), rot=(0, 18, 0)),
        # flat stack of two books beside the mug
        S("box", [0.24, 0.17, 0.04], (-1.34, 2.05, 1.5675)),
        S("box", [0.21, 0.15, 0.035], (-1.335, 2.045, 1.605), rot=(0, 0, 7)),
    ]), note="宿舍搁板上的蓝色书列（三立一倚+两本平叠）"),
    asset("cabin_stool_seat", "cabin", "container_coral", chain(
        S("round_box", [0.46, 0.46, 0.10, 0.04], (-1.18, 1.16, 0.50), seg=20),
    ), note="书桌前的珊瑚色圆凳坐垫（z 0.45–0.55，桌沿前 0.28 m）"),
    asset("cabin_coral_details", "cabin", "container_coral", chain(
        S("box", [0.08, 0.34, 0.05], (1.985, 1.35, 1.17)),
    ), note="墙上毛巾的珊瑚色织带"),
    asset("cabin_lamp_glow", "cabin", "warm_light", chain(
        S("sphere", [0.15], (0.95, 1.86, 0.80), scale=(1.0, 1.0, 0.78), seg=20),
    ), note="床头灯暖光灯罩（落在地灯杆上，和宿舍顶灯同一暖光材质）"),
]


# ---------------------------------------------------------------------------
# v0.4 3D hands-on workstations (all geometry still authored via Sculta).
# Sculta axes: X right, Y depth (towards camera is -Y), Z up. Metres.
# The runtime only instances/rigidly arranges these assets along gestures.
# ---------------------------------------------------------------------------
def wheel_steps(rim_r, tube_r, hub_r, hub_h, knob_r, spoke_w=0.075, spoke_d=0.085):
    """Sculta-authored handwheel: torus rim + hub + six radial spokes + rim grips."""
    mid = (rim_r + hub_r) * 0.5
    spoke_len = rim_r - hub_r + 0.14
    base = S("torus", [rim_r, tube_r], (0, 0, 0), rot=(90, 0, 0), seg=32)
    others = [S("cylinder", [hub_r, hub_h], (0, -0.02, 0), rot=(90, 0, 0), seg=28)]
    for a in range(0, 360, 60):
        t = math.radians(a)
        others.append(S("box", [spoke_w, spoke_d, spoke_len],
                        (round(mid * math.sin(t), 4), -0.02, round(mid * math.cos(t), 4)),
                        rot=(0, a, 0)))
        others.append(S("sphere", [knob_r],
                        (round(rim_r * math.sin(t), 4), -0.065, round(rim_r * math.cos(t), 4)), seg=14))
    return chain(base, *others)


WORK3D = [
    asset("work_cargo_deck", "work3d", "engine_teal", chain(
        S("round_box", [9.6, 5.8, 0.22, 0.09], (0, 0, -0.11), seg=24),
        C("box", [8.9, 0.05, 0.025], (0, -2.05, 0.008), n=9, pitch=[0, 0.5, 0]),
        S("round_box", [0.28, 5.5, 0.24, 0.10], (-4.60, 0, 0.02), seg=20),
        S("round_box", [0.28, 5.5, 0.24, 0.10], (4.60, 0, 0.02), seg=20),
    ), note="风暴甲板：圆角防滑板+甲板肋条+两侧挡边"),
    asset("work_cargo_crate", "work3d", "hull_orange", chain(
        S("round_box", [2.62, 2.0, 2.04, 0.15], (0, 0.02, 1.02), seg=24),
        S("round_box", [2.70, 2.08, 0.14, 0.06], (0, 0.02, 2.04), seg=24),
        S("box", [2.68, 0.12, 0.16], (0, -1.0, 1.58)),
        S("box", [2.68, 0.12, 0.16], (0, -1.0, 0.48)),
        S("box", [0.16, 0.12, 1.82], (-0.82, -1.0, 1.03)),
        S("box", [0.16, 0.12, 1.82], (0.82, -1.0, 1.03)),
    ), note="3D 绑扎/刷漆演示主货箱：橙色圆角箱体+加强筋"),
    asset("work_cargo_guards", "work3d", "trim_teal", chain(
        C("round_box", [0.30, 0.15, 0.34, 0.06], (-1.16, -1.02, 0.34), n=3, pitch=[1.16, 0, 0], seg=16),
        C("round_box", [0.30, 0.15, 0.34, 0.06], (-1.16, -1.02, 1.70), n=3, pitch=[1.16, 0, 0], seg=16),
    ), note="货箱前脸六个青色护角"),
    asset("work_cargo_label", "work3d", "cream", chain(
        S("round_box", [1.40, 0.10, 0.58, 0.04], (0, -1.05, 1.10), seg=20),
    ), note="货箱正面奶油标牌底板"),
    asset("work_bg_containers_teal", "work3d", "container_teal", chain(
        S("round_box", [2.7, 1.5, 2.55, 0.14], (-3.25, 2.15, 1.28), seg=20),
        S("round_box", [1.6, 1.4, 1.60, 0.14], (-4.60, 2.30, 3.32), seg=20),
    ), note="货箱后方左舷叠放青色集装箱剪影"),
    asset("work_bg_containers_coral", "work3d", "container_coral", chain(
        S("round_box", [2.4, 1.5, 2.20, 0.14], (3.45, 2.20, 1.10), seg=20),
        S("round_box", [1.8, 1.3, 1.50, 0.12], (3.20, 2.30, 2.90), seg=20),
    ), note="货箱后方右舷珊瑚色集装箱叠层"),
    asset("work_rig_spool", "work3d", "accent", chain(
        S("cylinder", [0.26, 0.12], (0, 0, 0.06), seg=24),
        S("cylinder", [0.17, 0.28], (0, 0, 0.16), seg=24),
        S("cylinder", [0.065, 0.40], (0, 0, 0.20), seg=20),
        S("round_box", [0.30, 0.10, 0.09, 0.03], (0, -0.16, 0.12), seg=16),
    ), note="绑扎起点缠带轴"),
    asset("work_rig_ring", "work3d", "container_yellow", chain(
        S("torus", [0.20, 0.05], (0, 0, 0), rot=(90, 0, 0), seg=28),
    ), note="导环（运行时实例到左右两个挂点）"),
    asset("work_rig_ratchet_body", "work3d", "dash_navy", chain(
        S("cylinder", [0.085, 0.64], (2.45, -1.05, 0.32), seg=24),
        S("round_box", [0.52, 0.28, 0.46, 0.08], (2.45, -1.12, 0.68), seg=20),
    ), note="右舷棘轮底座：立轴+圆角机头"),
    asset("work_rig_lever", "work3d", "hull_orange", chain(
        S("round_box", [0.58, 0.20, 0.24, 0.09], (0, 0, 0), seg=20),
        S("round_box", [0.46, 0.06, 0.045, 0.02], (0, -0.115, 0.055)),
        S("round_box", [0.46, 0.06, 0.045, 0.02], (0, -0.115, -0.055)),
    ), note="可动棘轮手柄；原点即握把中心"),
    asset("work_strap_link", "work3d", "accent", chain(
        S("round_box", [0.31, 0.055, 0.105, 0.025], (0, 0, 0), seg=16),
    ), note="绑带链节；运行时沿 3D 路径刚性排布，几何来自 Sculta"),
    asset("work_maint_wall", "work3d", "engine_teal", chain(
        S("round_box", [12.0, 0.30, 6.4, 0.12], (0, 1.35, 3.15), seg=24),
    ), note="3D 保养工位背景墙"),
    asset("work_maint_frame", "work3d", "dash_navy", chain(
        S("round_box", [7.20, 0.34, 3.95, 0.14], (0, 0.78, 2.15), seg=24),
    ), note="护栏底板描边框体（深青）"),
    asset("work_maint_panel", "work3d", "console_gold", chain(
        S("round_box", [6.35, 0.14, 3.15, 0.06], (0, 0.56, 2.15), seg=24),
    ), note="可动态贴图面板：运行时 CanvasTexture 表现锈层/钢面/新漆，几何来自 Sculta"),
    asset("work_tool_wire_handle", "work3d", "wood_warm", chain(
        S("round_box", [1.0, 0.15, 0.24, 0.07], (0.68, 0, 0), seg=20),
    ), note="钢丝刷木柄（原点在刷头中心）"),
    asset("work_tool_wire_head", "work3d", "floor_slate", chain(
        S("round_box", [0.26, 0.18, 0.38, 0.07], (0.12, 0, 0), seg=16),
        C("box", [0.28, 0.035, 0.045], (-0.05, -0.06, -0.15), n=5, pitch=[0, 0, 0.075]),
        C("box", [0.28, 0.035, 0.045], (-0.05, 0.06, -0.15), n=5, pitch=[0, 0, 0.075]),
    ), note="钢丝刷卡箍+双排十根钢丝束"),
    asset("work_tool_paint_handle", "work3d", "hull_orange", chain(
        S("round_box", [1.0, 0.15, 0.21, 0.07], (0.70, 0, 0), seg=20),
    ), note="漆刷橙色手柄"),
    asset("work_tool_paint_ferrule", "work3d", "console_gold", chain(
        S("round_box", [0.26, 0.17, 0.30, 0.055], (0.18, 0, 0), seg=16),
    ), note="漆刷金属箍"),
    asset("work_tool_paint_bristles", "work3d", "trim_teal", chain(
        S("round_box", [0.52, 0.17, 0.42, 0.075], (-0.18, 0, 0), seg=16),
    ), note="蘸满青漆的漆刷毛；与工具柄组合成整体工具"),
    # ---- v0.5: 3D wheel workstations (emergency steering + purifier valve) ----
    asset("work_steer_console", "work3d", "dash_navy", chain(
        S("round_box", [5.72, 0.42, 3.28, 0.16], (0, 0.50, 1.96), seg=24),
        S("round_box", [6.15, 0.65, 0.28, 0.10], (0, 0.38, 0.14), seg=20),
        S("round_box", [5.95, 0.58, 0.30, 0.10], (0, 0.32, 3.66), seg=20),
        S("round_box", [0.32, 0.40, 2.40, 0.10], (-2.72, 0.42, 2.25), seg=16),
        S("round_box", [0.32, 0.40, 2.40, 0.10], (2.72, 0.42, 2.25), seg=16),
    ), note="应急舵机控制台：深青圆角台体+底座+顶檐+两侧握边"),
    asset("work_steer_panel", "work3d", "engine_teal", chain(
        S("round_box", [1.95, 0.22, 2.05, 0.09], (-1.78, 0.15, 2.35), seg=24),
        S("round_box", [1.95, 0.22, 2.05, 0.09], (1.78, 0.15, 2.35), seg=24),
        S("round_box", [2.15, 0.16, 0.38, 0.07], (0, 0.10, 3.20), seg=20),
    ), note="舵机仪表左右嵌板+顶部铭牌底板"),
    asset("work_steer_label", "work3d", "cream", chain(
        S("round_box", [1.70, 0.06, 0.24, 0.025], (0, 0.015, 3.20), seg=16),
        S("round_box", [1.45, 0.05, 0.20, 0.020], (1.78, 0.02, 1.78), seg=16),
    ), note="舵机台奶油铭牌条与右侧说明条"),
    asset("work_gauge_face", "work3d", "gauge_cream", chain(
        S("cylinder", [0.44, 0.08], (0, 0, 0), rot=(90, 0, 0), seg=40),
    ), note="通用模拟表盘（运行时缩放给舵机压力表/分离器 ppm 表）"),
    asset("work_gauge_trim", "work3d", "console_gold", chain(
        S("torus", [0.47, 0.045], (0, 0, 0), rot=(90, 0, 0), seg=32),
        *[S("box", [0.035, 0.05, 0.075],
             (round(0.385 * math.sin(math.radians(a)), 4), -0.045, round(0.385 * math.cos(math.radians(a)), 4)),
             rot=(0, a, 0)) for a in (-135, -90, -45, 0, 45, 90, 135)],
    ), note="表盘金色外圈+七枚立体刻度"),
    asset("work_gauge_needle", "work3d", "needle_orange", chain(
        S("box", [0.06, 0.07, 0.30], (0, -0.01, 0.13)),
        S("sphere", [0.085], (0, -0.01, 0), seg=20),
    ), note="可旋转表针：原点在轴心，默认指向 +Z（上）"),
    asset("work_status_lamp", "work3d", "lamp_orange", chain(
        S("sphere", [0.14], (0, 0, 0), seg=24),
    ), note="通用状态灯球（运行时材质红→绿）"),
    asset("work_wheel_orange", "work3d", "hull_orange", wheel_steps(0.62, 0.085, 0.16, 0.20, 0.09),
          note="橙色六辐应急舵机手轮，原点在轴心、面向相机"),
    asset("work_sep_cabinet", "work3d", "trim_teal", chain(
        S("round_box", [5.0, 0.74, 3.30, 0.18], (0, 0.45, 1.90), seg=24),
        S("round_box", [5.35, 0.86, 0.26, 0.10], (0, 0.38, 0.13), seg=20),
        S("round_box", [5.2, 0.30, 0.24, 0.09], (0, 0.48, 3.64), seg=20),
        S("round_box", [0.28, 0.82, 3.0, 0.10], (-2.38, 0.38, 1.80), seg=16),
        S("round_box", [0.28, 0.82, 3.0, 0.10], (2.38, 0.38, 1.80), seg=16),
    ), note="油水分离器青绿机柜：主柜+底座+顶檐+两侧立柱"),
    asset("work_sep_panel", "work3d", "dash_navy", chain(
        S("round_box", [1.80, 0.22, 2.05, 0.09], (-1.48, 0.02, 2.15), seg=24),
        S("round_box", [1.70, 0.22, 1.35, 0.09], (1.50, 0.02, 2.88), seg=24),
        S("round_box", [1.70, 0.22, 0.50, 0.10], (1.50, 0.02, 1.12), seg=24),
    ), note="油水分离器左侧显示屏嵌板+右侧仪表/底部深色板"),
    asset("work_sep_screen", "work3d", "glass_navy", chain(
        S("round_box", [1.42, 0.12, 0.92, 0.045], (-1.48, -0.115, 2.15), seg=16),
    ), note="油水分离器电子屏面板：运行时用 CanvasTexture 显示 ppm/旁通"),
    asset("work_sep_stripe", "work3d", "container_yellow", chain(
        S("round_box", [4.30, 0.08, 0.15, 0.035], (0, -0.01, 0.72), seg=16),
    ), note="机柜底部黄色安全条"),
    asset("work_wheel_red", "work3d", "container_coral", wheel_steps(0.48, 0.075, 0.13, 0.18, 0.075, spoke_w=0.062, spoke_d=0.075),
          note="珊瑚红六辐排污阀手轮，原点在轴心、面向相机"),
]


# v0.8 crew role accessories: every named crew member is a complete Sculta
# rigid-segment character (reusing the char_* body parts with role palettes)
# plus these Sculta-authored costume pieces. Group "character" keeps them out
# of the main stage groups; CrewActor instances them per role.
NPC = [
    asset("npc_captain_visor", "character", "dash_navy", chain(
        S("round_box", [0.64, 0.34, 0.055, 0.025], (0, 0.41, 0.652), rot=(-14, 0, 0), seg=16),
    ), note="船长白色大檐帽的蓝莓蓝帽檐（挂到头部组，替换原帽带）"),
    asset("npc_captain_braid", "character", "accent", chain(
        S("torus", [0.358, 0.038], (0, 0, 0.63), seg=32),
        S("sphere", [0.062], (0, 0.375, 0.67), scale=(1.0, 0.45, 1.15), seg=20),
    ), note="船长帽金色帽箍+正面帽徽（v1.15 按新头围 +0.02）"),
    asset("npc_epaulettes", "character", "accent", chain(
        S("round_box", [0.24, 0.16, 0.045, 0.018], (-0.30, 0.02, 0.565), seg=16),
        S("round_box", [0.24, 0.16, 0.045, 0.018], (0.30, 0.02, 0.565), seg=16),
        S("sphere", [0.027], (-0.30, 0.02, 0.60), seg=14),
        S("sphere", [0.027], (0.30, 0.02, 0.60), seg=14),
    ), note="高级船员肩章：船长与大副共用，挂到躯干组"),
    asset("npc_safety_helmet", "character", "container_yellow", chain(
        S("sphere", [0.45], (0, 0, 0.75), scale=(1.04, 1.0, 0.68), seg=32),
        S("cylinder", [0.475, 0.06], (0, 0, 0.675), seg=32),
        S("round_box", [0.12, 0.46, 0.08, 0.038], (0, 0, 0.945), seg=16),
    ), note="安全帽：老轨/大副/老周共用几何，运行时按岗位换成橙/白/黄材质（v1.15 按新头围 +0.02）"),
    asset("npc_hi_vis_vest", "character", "hull_orange", chain(
        S("round_box", [0.50, 0.07, 0.50, 0.030], (0, 0.232, 0.34), seg=20),
        S("round_box", [0.50, 0.07, 0.50, 0.030], (0, -0.232, 0.34), seg=20),
        S("round_box", [0.06, 0.36, 0.10, 0.025], (-0.255, 0, 0.46), seg=16),
        S("round_box", [0.06, 0.36, 0.10, 0.025], (0.255, 0, 0.46), seg=16),
    ), note="水手长橙色高可视背心，挂到躯干组"),
    asset("npc_toolbelt_pouch", "character", "wood_warm", chain(
        S("round_box", [0.19, 0.14, 0.16, 0.045], (0.265, 0.13, 0.26), seg=16),
        S("box", [0.07, 0.20, 0.05], (0.265, 0.03, 0.39)),
    ), note="轮机长腰侧工具袋，挂到躯干组"),
    # v1.13 roster cast (13 non-core posts): shared char_* body + role gear.
    # Frames match the rig: head parts are in head-pivot space (head sphere
    # centre z≈0.33, front y≈0.37); torso parts are in torso-pivot space.
    asset("npc_chef_toque", "character", "cream", chain(
        S("cylinder", [0.355, 0.18], (0, 0, 0.715), seg=32),
        S("sphere", [0.395], (0, 0, 0.885), scale=(1.06, 1.02, 0.66), seg=32),
        S("sphere", [0.155], (-0.205, 0.02, 0.99), scale=(1.0, 1.0, 0.72), seg=20),
        S("sphere", [0.155], (0.205, 0.02, 0.99), scale=(1.0, 1.0, 0.72), seg=20),
    ), note="大厨高筒厨师帽：帽箍+蓬松帽顶（v1.15 按新头围 +0.02，挂到头组）"),
    asset("npc_apron", "character", "cream", chain(
        S("round_box", [0.34, 0.06, 0.24, 0.025], (0, 0.245, 0.44), seg=20),
        S("round_box", [0.56, 0.065, 0.34, 0.03], (0, 0.21, 0.19), seg=24),
        S("round_box", [0.60, 0.065, 0.08, 0.025], (0, 0.238, 0.32), seg=16),
        S("round_box", [0.05, 0.05, 0.20, 0.015], (-0.115, 0.20, 0.55), seg=12),
        S("round_box", [0.05, 0.05, 0.20, 0.015], (0.115, 0.20, 0.55), seg=12),
    ), note="岗位围裙：胸挡+下摆+腰带+两条颈带（大厨/大台/木工/焊工运行时换色）"),
    asset("npc_welding_mask", "character", "hull_red", chain(
        S("round_box", [0.80, 0.24, 0.50, 0.11], (0, 0.36, 0.35), seg=24),
        S("torus", [0.432, 0.045], (0, 0, 0.47), seg=32),
    ), note="焊工面罩：兜住面部的圆角罩壳+头箍（v1.15 按新头围 +0.02，替换基础帽，挂到头组）"),
    asset("npc_welding_lens", "character", "glass_navy", chain(
        S("round_box", [0.47, 0.05, 0.18, 0.02], (0, 0.485, 0.40), seg=20),
    ), note="焊工面罩深色护目镜片（贴在面罩正面上）"),
    asset("npc_bow_tie", "character", "dash_navy", chain(
        S("sphere", [0.105], (-0.105, 0.26, 0.575), scale=(1.05, 0.34, 0.62), seg=20),
        S("sphere", [0.105], (0.105, 0.26, 0.575), scale=(1.05, 0.34, 0.62), seg=20),
        S("sphere", [0.048], (0, 0.275, 0.575), scale=(0.85, 0.6, 0.9), seg=16),
    ), note="大台领结：两翼+中央结（挂到躯干组）"),
    asset("npc_steward_tray", "character", "cream", chain(
        S("cylinder", [0.30, 0.035], (0, 0.40, 0.28), seg=40),
        S("torus", [0.298, 0.022], (0, 0.40, 0.305), seg=40),
        S("cylinder", [0.055, 0.11], (-0.13, 0.40, 0.352), seg=20),
        S("cylinder", [0.055, 0.11], (0.08, 0.40, 0.352), seg=20),
        S("cylinder", [0.075, 0.06], (0.20, 0.40, 0.328), seg=20),
    ), note="大台托盘：圆托盘+托沿+两只茶杯+小碗（挂到躯干组，随身体一起动）"),
    asset("npc_shoulder_radio", "character", "dash_navy", chain(
        S("round_box", [0.11, 0.075, 0.17, 0.025], (-0.26, 0.12, 0.54), seg=16),
        S("cylinder", [0.014, 0.16], (-0.26, 0.10, 0.70), seg=12),
        S("round_box", [0.075, 0.025, 0.045, 0.01], (-0.26, 0.163, 0.555), seg=12),
    ), note="肩挂对讲机：机身+天线+扬声器（二副/三副/舵工/ETO 等岗位共用）"),
]

# v0.9 environment detail & realistic equipment placement (all Sculta geometry).
DETAIL = [
    # ---- cargo deck: corrugated crate ribs, hazard marks, lashing eyes, bitts, fire box ----
    asset("work_cargo_ribs", "work3d", "hull_orange", chain(
        C("box", [0.06, 0.10, 1.76], (-1.33, -0.72, 1.02), n=5, pitch=[0, 0.36, 0]),
        C("box", [0.06, 0.10, 1.76], (1.33, -0.72, 1.02), n=5, pitch=[0, 0.36, 0]),
        C("box", [2.30, 0.09, 0.045], (0, -0.55, 2.135), n=3, pitch=[0, 0.55, 0]),
    ), note="货箱侧面/顶面波纹加强筋，让橙色箱体不再是光滑砖块"),
    asset("work_cargo_hazard", "work3d", "container_yellow", chain(
        S("round_box", [1.05, 0.055, 0.13, 0.025], (0, -1.035, 0.255), seg=16),
        S("round_box", [0.20, 0.04, 0.055, 0.015], (-1.16, -1.105, 1.72), seg=16),
        S("round_box", [0.20, 0.04, 0.055, 0.015], (1.16, -1.105, 1.72), seg=16),
    ), note="主货箱底部警示反光条+护角上两枚反光片"),
    asset("work_cargo_eye", "work3d", "container_yellow", chain(
        S("torus", [0.14, 0.035], (0, 0, 0.16), rot=(90, 0, 0), seg=24),
        S("round_box", [0.30, 0.22, 0.05, 0.02], (0, 0, 0.025), seg=16),
        S("round_box", [0.10, 0.07, 0.11, 0.025], (0, 0, 0.09), seg=16),
    ), note="甲板 D 形系固环（实例 4 个沿甲板前沿）"),
    asset("work_cargo_bollard", "work3d", "floor_slate", chain(
        S("round_box", [0.78, 0.50, 0.12, 0.05], (0, 0, 0.06), seg=20),
        S("cylinder", [0.13, 0.42], (-0.20, 0, 0.28), seg=24),
        S("cylinder", [0.13, 0.42], (0.20, 0, 0.28), seg=24),
        S("sphere", [0.16], (-0.20, 0, 0.50), seg=20),
        S("sphere", [0.16], (0.20, 0, 0.50), seg=20),
        S("box", [0.48, 0.14, 0.10], (0, 0, 0.36)),
    ), note="甲板双柱系缆桩/系固柱（实例 2 个在两侧）"),
    asset("work_cargo_firebox", "work3d", "container_coral", chain(
        S("round_box", [0.48, 0.17, 0.64, 0.06], (0, 0, 0), seg=20),
        S("cylinder", [0.085, 0.46], (0, -0.11, 0), seg=20),
        S("box", [0.05, 0.08, 0.12], (0, -0.11, 0.27)),
        S("torus", [0.10, 0.025], (0, -0.11, 0.33), rot=(90, 0, 0), seg=16),
    ), note="背景集装箱上的红色消防箱+灭火器轮廓"),

    # ---- maintenance bay: floor, stand, mat, cart, paint can, wall pipes, valve ----
    asset("work_maint_floor", "work3d", "floor_slate", chain(
        S("round_box", [10.5, 3.6, 0.12, 0.05], (0, 1.0, -0.06), seg=20),
        C("box", [8.6, 0.045, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.32, 0]),
    ), note="护栏保养工位地面+防滑格栅条"),
    asset("work_maint_stand", "work3d", "dash_navy", chain(
        S("round_box", [7.20, 0.58, 0.32, 0.10], (0, 0.85, 0.18), seg=24),
        S("round_box", [0.34, 0.44, 1.35, 0.08], (-3.18, 0.80, 0.78), seg=16),
        S("round_box", [0.34, 0.44, 1.35, 0.08], (3.18, 0.80, 0.78), seg=16),
    ), note="底板框架下方检修底座柜+左右支撑立柱"),
    asset("work_maint_mat", "work3d", "container_yellow", chain(
        S("round_box", [2.6, 0.07, 0.025, 0.010], (-1.80, -0.60, 0.026), seg=12),
        S("round_box", [2.6, 0.07, 0.025, 0.010], (-1.80, 0.25, 0.026), seg=12),
        S("round_box", [0.07, 0.85, 0.025, 0.010], (-3.10, -0.175, 0.026), seg=12),
        S("round_box", [0.07, 0.85, 0.025, 0.010], (-0.50, -0.175, 0.026), seg=12),
    ), note="左前工具区地面黄色警示胶带边框（四条细带，不是实心大色块）"),
    asset("work_maint_toolcart", "work3d", "trim_teal", chain(
        S("round_box", [1.0, 0.68, 0.68, 0.08], (3.55, -0.35, 0.47), seg=20),
        S("cylinder", [0.11, 0.09], (3.17, -0.59, 0.11), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.11, 0.09], (3.93, -0.59, 0.11), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.11, 0.09], (3.17, -0.11, 0.11), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.11, 0.09], (3.93, -0.11, 0.11), rot=(0, 90, 0), seg=20),
        S("box", [0.055, 0.055, 0.58], (3.17, 0.0, 0.82)),
        S("box", [0.055, 0.055, 0.58], (3.93, 0.0, 0.82)),
        S("cylinder", [0.04, 0.82], (3.55, 0.0, 1.10), rot=(0, 90, 0), seg=20),
    ), note="右前青色移动工具车（箱体/四轮/推把）"),
    asset("work_maint_cart_tray", "work3d", "hull_orange", chain(
        S("round_box", [1.08, 0.76, 0.08, 0.035], (3.55, -0.35, 0.86), seg=20),
    ), note="工具车橙色顶托盘"),
    asset("work_maint_paint_can", "work3d", "floor_slate", chain(
        S("cylinder", [0.17, 0.36], (0, 0, 0.18), seg=24),
        S("torus", [0.17, 0.025], (0, 0, 0.36), seg=24),
    ), note="开盖漆桶桶身（实例放工具车托盘上）"),
    asset("work_maint_paint_top", "work3d", "trim_teal", chain(
        S("cylinder", [0.145, 0.03], (0, 0, 0.358), seg=24),
    ), note="漆桶里的青绿新漆液面"),
    asset("work_maint_pipes", "work3d", "container_blue", chain(
        S("cylinder", [0.11, 4.05], (-4.16, 0.92, 2.12), seg=24),
        S("cylinder", [0.11, 4.05], (4.16, 0.92, 2.12), seg=24),
        S("cylinder", [0.10, 9.0], (0, 0.92, 4.16), rot=(0, 90, 0), seg=24),
        S("sphere", [0.145], (-4.16, 0.92, 4.16), seg=20),
        S("sphere", [0.145], (4.16, 0.92, 4.16), seg=20),
        S("cylinder", [0.17, 0.075], (-4.16, 0.92, 1.35), seg=24),
        S("cylinder", [0.17, 0.075], (-4.16, 0.92, 2.90), seg=24),
        S("cylinder", [0.17, 0.075], (4.16, 0.92, 1.35), seg=24),
        S("cylinder", [0.17, 0.075], (4.16, 0.92, 2.90), seg=24),
    ), note="保养工位两侧墙管+顶部横管+弯头/法兰，包围底板机位"),
    asset("work_maint_valve", "work3d", "container_coral", chain(
        S("torus", [0.19, 0.045], (0, 0, 0), rot=(90, 0, 0), seg=24),
        S("cylinder", [0.06, 0.10], (0, 0, 0), rot=(90, 0, 0), seg=20),
        S("box", [0.34, 0.045, 0.045], (0, 0, 0)),
        S("box", [0.045, 0.045, 0.34], (0, 0, 0)),
    ), note="左侧墙管上的珊瑚红手轮阀门"),

    # ---- emergency steering console: telegraph, VHF radio, switch bank, grab rail ----
    asset("work_steer_telegraph", "work3d", "dash_navy", chain(
        S("round_box", [0.50, 0.22, 0.26, 0.06], (0, 0, 0), seg=20),
        S("round_box", [0.42, 0.10, 0.34, 0.045], (0, -0.105, 0.11), seg=20),
    ), note="左下车钟 telegraph 底座（车钟手柄另件）"),
    asset("work_steer_telegraph_lever", "work3d", "accent", chain(
        S("box", [0.075, 0.075, 0.46], (0, 0, 0.20)),
        S("sphere", [0.085], (0, 0, 0.45), seg=20),
        S("sphere", [0.06], (0, 0, 0), seg=16),
    ), note="车钟黄铜手柄（原点枢轴；运行时固定右倾）"),
    asset("work_steer_vhf", "work3d", "floor_slate", chain(
        S("round_box", [0.72, 0.24, 0.44, 0.06], (0, 0, 0), seg=20),
        S("round_box", [0.16, 0.11, 0.42, 0.05], (0.47, -0.09, -0.02), seg=16),
        S("torus", [0.10, 0.025], (0.34, -0.10, -0.12), rot=(90, 0, 0), seg=20),
    ), note="右下 VHF 电台主机+手麦+盘线"),
    asset("work_steer_vhf_display", "work3d", "mint", chain(
        S("round_box", [0.35, 0.045, 0.14, 0.020], (-0.12, -0.13, 0.09), seg=16),
        S("box", [0.05, 0.04, 0.04], (0.20, -0.13, -0.06)),
        S("box", [0.05, 0.04, 0.04], (0.10, -0.13, -0.06)),
    ), note="VHF 频道显示屏+两枚按键"),
    asset("work_steer_switches", "work3d", "console_gold", chain(
        S("round_box", [1.35, 0.07, 0.24, 0.03], (1.78, 0.00, 2.08), seg=20),
        C("sphere", [0.045], (1.30, -0.055, 2.08), n=6, pitch=[0.19, 0, 0], seg=16),
    ), note="右仪表盘下方六键开关阵列（固定位置绝对坐标）"),
    asset("work_steer_grabrail", "work3d", "trim_teal", chain(
        S("cylinder", [0.045, 4.4], (0, -0.16, 0.56), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.04, 0.22], (-2.0, 0.0, 0.56), rot=(90, 0, 0), seg=16),
        S("cylinder", [0.04, 0.22], (2.0, 0.0, 0.56), rot=(90, 0, 0), seg=16),
    ), note="控制台下沿青色扶手横杆+两支架，打破大片空白前台"),
    asset("work_steer_floor", "work3d", "floor_slate", chain(
        S("round_box", [12.0, 4.2, 0.12, 0.05], (0, 1.25, -0.06), seg=20),
        C("box", [9.6, 0.05, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.34, 0]),
    ), note="v1.1 应急舵机驾驶台地面+防滑筋，承托旁站老轨与控制台"),
    asset("work_steer_wall", "work3d", "engine_teal", chain(
        S("round_box", [12.5, 0.30, 6.20, 0.12], (0, 1.75, 2.75), seg=24),
        S("round_box", [12.5, 0.18, 0.28, 0.07], (0, 1.52, 2.35), seg=20),
        S("round_box", [12.5, 0.20, 0.55, 0.07], (0, 1.55, 1.22), seg=20),
    ), note="v1.1 应急舵机驾驶台背景舱壁+腰线/踢脚，让右侧旁站老轨有真实站位"),

    # ---- oil separator: engine-room wall/floor, pipes, valve, drip bucket, vent ----
    asset("work_sep_wall", "work3d", "engine_teal", chain(
        S("round_box", [11.5, 0.30, 6.20, 0.12], (0, 1.45, 2.90), seg=24),
        S("round_box", [11.5, 0.18, 0.55, 0.07], (0, 1.22, 1.22), seg=20),
    ), note="油水分离器机舱背景墙+下部踢脚/护墙沿"),
    asset("work_sep_floor", "work3d", "floor_slate", chain(
        S("round_box", [10.5, 3.8, 0.12, 0.05], (0, 1.05, -0.06), seg=20),
        C("box", [8.8, 0.05, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.32, 0]),
    ), note="机舱地面+防滑格栅条"),
    asset("work_sep_pipes", "work3d", "container_blue", chain(
        S("cylinder", [0.11, 3.30], (2.74, 0.45, 2.05), seg=24),
        S("sphere", [0.135], (2.74, 0.45, 3.72), seg=20),
        S("cylinder", [0.105, 1.10], (2.25, 0.45, 3.82), rot=(0, 90, 0), seg=24),
        S("cylinder", [0.09, 3.50], (-2.72, 0.55, 2.05), seg=24),
        S("sphere", [0.12], (-2.72, 0.55, 3.80), seg=20),
        S("cylinder", [0.09, 0.62], (-2.43, 0.55, 3.80), rot=(0, 90, 0), seg=24),
        S("cylinder", [0.07, 0.72], (1.28, -0.48, 0.62), rot=(90, 0, 0), seg=20),
        S("sphere", [0.095], (1.28, -0.15, 0.62), seg=16),
    ), note="顶部/左右进出管+弯头+下方排油短管"),
    asset("work_sep_valve", "work3d", "container_coral", chain(
        S("torus", [0.17, 0.04], (0, 0, 0), rot=(90, 0, 0), seg=24),
        S("cylinder", [0.055, 0.10], (0, 0, 0), rot=(90, 0, 0), seg=20),
        S("box", [0.28, 0.04, 0.04], (0, 0, 0)),
        S("box", [0.04, 0.04, 0.28], (0, 0, 0)),
    ), note="左侧管路旁通阀手轮"),
    asset("work_sep_bucket", "work3d", "floor_slate", chain(
        S("cylinder", [0.30, 0.44], (0, 0, 0.24), seg=24),
        S("cylinder", [0.325, 0.045], (0, 0, 0.03), seg=24),
        S("torus", [0.30, 0.035], (0, 0, 0.46), seg=24),
    ), note="排油口下的油污泥收集桶"),
    asset("work_sep_oil", "work3d", "ink", chain(
        S("cylinder", [0.265, 0.025], (0, 0, 0.44), seg=24),
    ), note="收集桶里的深色废油液面"),
    asset("work_sep_vent", "work3d", "container_blue", chain(
        C("box", [1.16, 0.06, 0.045], (0, -0.055, -0.18), n=5, pitch=[0, 0, 0.09]),
        S("cylinder", [0.035, 0.06], (-0.56, -0.055, -0.18), rot=(90, 0, 0), seg=12),
        S("cylinder", [0.035, 0.06], (0.56, -0.055, -0.18), rot=(90, 0, 0), seg=12),
        S("cylinder", [0.035, 0.06], (-0.56, -0.055, 0.18), rot=(90, 0, 0), seg=12),
        S("cylinder", [0.035, 0.06], (0.56, -0.055, 0.18), rot=(90, 0, 0), seg=12),
    ), note="左嵌板下部五片钢蓝百叶+四角螺钉（无背板，深色嵌板从缝隙透出）"),
    asset("work_bg_teal_ribs", "work3d", "container_teal", chain(
        C("box", [0.10, 0.055, 2.00], (-4.25, 1.385, 1.28), n=6, pitch=[0.40, 0, 0]),
        C("box", [0.09, 0.055, 1.28], (-5.15, 1.585, 3.32), n=4, pitch=[0.35, 0, 0]),
    ), note="背景青色叠箱正面的竖向波纹板，避免大色块"),
    asset("work_bg_teal_bars", "work3d", "floor_slate", chain(
        S("cylinder", [0.032, 1.80], (-2.78, 1.36, 1.24), seg=16),
        S("cylinder", [0.032, 1.80], (-2.42, 1.36, 1.24), seg=16),
        S("round_box", [0.32, 0.07, 0.07, 0.025], (-2.60, 1.33, 1.40), seg=12),
        S("round_box", [0.32, 0.07, 0.07, 0.025], (-2.60, 1.33, 0.98), seg=12),
    ), note="青色背景箱右侧双门锁杆+把手"),
    asset("work_bg_coral_ribs", "work3d", "container_coral", chain(
        C("box", [0.10, 0.055, 1.84], (2.55, 1.435, 1.10), n=6, pitch=[0.40, 0, 0]),
        C("box", [0.09, 0.055, 1.22], (2.50, 1.635, 2.90), n=5, pitch=[0.35, 0, 0]),
    ), note="背景珊瑚色叠箱正面的竖向波纹板"),
    asset("work_bg_coral_bars", "work3d", "floor_slate", chain(
        S("cylinder", [0.032, 1.72], (4.02, 1.41, 1.05), seg=16),
        S("cylinder", [0.032, 1.72], (4.32, 1.41, 1.05), seg=16),
        S("round_box", [0.34, 0.07, 0.07, 0.025], (4.17, 1.38, 1.25), seg=12),
        S("round_box", [0.34, 0.07, 0.07, 0.025], (4.17, 1.38, 0.86), seg=12),
    ), note="珊瑚色背景箱右侧双门锁杆+把手"),
]

# v1.2 handover-stamp 3D workstation (值班交接章): all new geometry comes from
# Sculta Rattle, Z-up metres. Coordinates are authored in world space of the
# handover root: dispatcher desk top z=1.25, logbook page top z=1.36 (Z=up).
HANDOVER = [
    asset("work_hand_wall", "work3d", "engine_teal", chain(
        S("round_box", [12.2, 0.30, 6.20, 0.12], (0, 1.85, 3.05), seg=24),
        S("round_box", [12.2, 0.18, 0.34, 0.07], (0, 1.62, 2.55), seg=20),
        S("round_box", [12.2, 0.20, 0.55, 0.07], (0, 1.65, 0.28), seg=20),
    ), note="值班交接工位背景舱壁：青绿墙面+腰线+踢脚"),
    asset("work_hand_floor", "work3d", "floor_slate", chain(
        S("round_box", [12.0, 4.2, 0.12, 0.05], (0, 1.25, -0.06), seg=20),
        C("box", [9.6, 0.05, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.34, 0]),
    ), note="值班工位地面+防滑筋"),
    asset("work_hand_window", "work3d", "glass_navy", chain(
        S("round_box", [4.10, 0.07, 1.75, 0.02], (0.10, 1.62, 3.42), seg=24),
    ), note="桌后驾驶台侧窗深青玻璃"),
    asset("work_hand_window_frame", "work3d", "console_gold", chain(
        S("round_box", [4.36, 0.16, 0.14, 0.05], (0.10, 1.62, 4.365), seg=20),
        S("round_box", [4.36, 0.16, 0.14, 0.05], (0.10, 1.62, 2.475), seg=20),
        S("round_box", [0.14, 0.16, 2.04, 0.05], (-2.08, 1.62, 3.42), seg=20),
        S("round_box", [0.14, 0.16, 2.04, 0.05], (2.28, 1.62, 3.42), seg=20),
        S("round_box", [0.075, 0.12, 1.75, 0.03], (-0.60, 1.60, 3.42), seg=16),
        S("round_box", [0.075, 0.12, 1.75, 0.03], (0.80, 1.60, 3.42), seg=16),
    ), note="金色侧窗边框（上下横梁+左右边框+两根竖棂）"),
    asset("work_hand_desk", "work3d", "wood_warm", chain(
        S("round_box", [4.70, 1.42, 0.14, 0.06], (0, 0.08, 1.10), seg=24),
        S("round_box", [4.36, 1.16, 0.12, 0.04], (0, 0.08, 0.97), seg=20),
        S("round_box", [0.52, 1.22, 1.02, 0.07], (-1.96, 0.08, 0.51), seg=20),
        S("round_box", [0.52, 1.22, 1.02, 0.07], (1.96, 0.08, 0.51), seg=20),
        C("round_box", [0.42, 0.05, 0.22, 0.02], (-1.96, -0.55, 0.30), n=3, pitch=[0, 0, 0.27], seg=16),
        C("round_box", [0.42, 0.05, 0.22, 0.02], (1.96, -0.55, 0.30), n=3, pitch=[0, 0, 0.27], seg=16),
    ), note="值班交接桌：木质桌体+围板+左右抽屉柜+两侧三层抽屉面板"),
    asset("work_hand_desk_top", "work3d", "trim_teal", chain(
        S("round_box", [4.94, 1.60, 0.10, 0.04], (0, 0.06, 1.20), seg=24),
    ), note="青绿值班桌面（台面顶 z=1.25）"),
    asset("work_hand_blotter", "work3d", "dash_navy", chain(
        S("round_box", [2.92, 1.24, 0.025, 0.012], (-0.62, -0.10, 1.2625), seg=20),
    ), note="记录簿下深青书写垫"),
    asset("work_hand_book_cover", "work3d", "hull_orange", chain(
        S("round_box", [2.44, 1.08, 0.05, 0.02], (-0.62, -0.10, 1.30), seg=20),
    ), note="航海日志硬面护封（橙色，承托值班记录簿纸页）"),
    asset("work_hand_book_pages", "work3d", "cream", chain(
        S("round_box", [2.28, 0.96, 0.075, 0.028], (-0.62, -0.10, 1.325), seg=24),
    ), note="打开的记录簿纸页：运行时用 CanvasTexture 绘制填写记录/复核/章印"),
    asset("work_hand_inkpad", "work3d", "dash_navy", chain(
        S("round_box", [0.72, 0.52, 0.13, 0.04], (0.86, -0.26, 1.315), seg=20),
    ), note="深青印泥盒底座"),
    asset("work_hand_inkpad_ink", "work3d", "container_coral", chain(
        S("round_box", [0.56, 0.38, 0.035, 0.015], (0.86, -0.26, 1.378), seg=16),
    ), note="印泥盒朱红印泥表面"),
    asset("work_hand_stamp_brass", "work3d", "console_gold", chain(
        S("round_box", [0.48, 0.42, 0.10, 0.035], (0, 0, 0.05), seg=20),
        S("round_box", [0.42, 0.36, 0.17, 0.05], (0, 0, 0.165), seg=20),
        S("torus", [0.145, 0.035], (0, 0, 0.27), seg=24),
        S("cylinder", [0.10, 0.26], (0, 0, 0.34), seg=20),
    ), note="值班交接章铜质章体+底座+颈环（原点在章底中心）"),
    asset("work_hand_stamp_handle", "work3d", "wood_warm", chain(
        S("round_box", [0.34, 0.30, 0.30, 0.12], (0, 0, 0.59), seg=20),
        S("sphere", [0.13], (0, 0, 0.76), seg=20),
    ), note="值班交接章木柄+圆顶（与铜章体同组，可被真实手势拿起）"),
    asset("work_hand_pen", "work3d", "hull_orange", chain(
        S("cylinder", [0.032, 0.56], (0, 0, 0.032), rot=(0, 90, 0), seg=16),
        S("cylinder", [0.045, 0.09], (0.29, 0, 0.032), rot=(0, 90, 0), seg=16),
    ), note="记录簿前的橙色签字笔（沿 X 轴横放）"),
    asset("work_hand_lamp", "work3d", "console_gold", chain(
        S("cylinder", [0.22, 0.06], (0, 0, 0.03), seg=24),
        S("cylinder", [0.13, 0.06], (0, 0, 0.09), seg=20),
        S("cylinder", [0.035, 0.72], (0, 0, 0.45), seg=16),
        S("cylinder", [0.03, 0.44], (0.17, 0, 0.82), rot=(0, 90, 0), seg=16),
    ), note="桌面铜台灯：圆座+立柱+横臂"),
    asset("work_hand_lamp_shade", "work3d", "cream", chain(
        S("sphere", [0.25], (0.39, 0, 0.78), scale=(1, 1, 0.62), seg=24),
        S("torus", [0.225, 0.03], (0.39, 0, 0.635), seg=24),
    ), note="奶油色台灯灯罩（与铜灯臂同坐标组合）"),
]

# v1.3 meal-pour 3D galley table (泡面注水, personal rest). Sculta Z-up metres.
# Station coordinates: table top z=1.00, cup centre (0.62,-0.05), rim z=1.72.
# Dynamic pieces (kettle group, broth, stream, steam) are authored around
# their own origins and placed/animated by Work3DStation at runtime.
MEAL = [
    asset("work_meal_wall", "work3d", "engine_teal", chain(
        S("round_box", [12.2, 0.30, 6.20, 0.12], (0, 1.85, 3.05), seg=24),
    ), note="生活区茶水间背景舱壁（青绿）"),
    asset("work_meal_wall_trim", "work3d", "cream", chain(
        S("round_box", [12.2, 0.16, 0.20, 0.05], (0, 1.66, 2.42), seg=20),
        S("round_box", [12.2, 0.20, 0.45, 0.06], (0, 1.68, 0.23), seg=20),
    ), note="奶油色护墙腰线+踢脚"),
    asset("work_meal_floor", "work3d", "floor_slate", chain(
        S("round_box", [12.0, 4.2, 0.12, 0.05], (0, 1.25, -0.06), seg=20),
        C("box", [9.6, 0.05, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.34, 0]),
    ), note="生活区地面+防滑筋"),
    asset("work_meal_window", "work3d", "glass_navy", chain(
        S("cylinder", [0.72, 0.08], (1.15, 1.44, 2.98), rot=(90, 0, 0), seg=36),
    ), note="右墙深青圆舷窗玻璃"),
    asset("work_meal_window_frame", "work3d", "console_gold", chain(
        S("torus", [0.76, 0.07], (1.15, 1.36, 2.98), rot=(90, 0, 0), seg=36),
        S("torus", [0.62, 0.03], (1.15, 1.37, 2.98), rot=(90, 0, 0), seg=32),
    ), note="舷窗金框+内圈压条"),
    asset("work_meal_table", "work3d", "wood_warm", chain(
        S("round_box", [3.60, 1.50, 0.12, 0.05], (0, -0.05, 0.94), seg=24),
        S("round_box", [3.28, 1.20, 0.10, 0.04], (0, -0.05, 0.83), seg=20),
        S("round_box", [0.16, 0.16, 0.82, 0.05], (-1.52, -0.62, 0.41), seg=16),
        S("round_box", [0.16, 0.16, 0.82, 0.05], (1.52, -0.62, 0.41), seg=16),
        S("round_box", [0.16, 0.16, 0.82, 0.05], (-1.52, 0.52, 0.41), seg=16),
        S("round_box", [0.16, 0.16, 0.82, 0.05], (1.52, 0.52, 0.41), seg=16),
        S("round_box", [2.90, 0.08, 0.08, 0.03], (0, -0.62, 0.22), seg=16),
        S("round_box", [2.90, 0.08, 0.08, 0.03], (0, 0.52, 0.22), seg=16),
    ), note="木质四人茶水桌：桌体+围板+四腿+前后横撑"),
    asset("work_meal_table_top", "work3d", "cream", chain(
        S("round_box", [3.74, 1.64, 0.08, 0.035], (0, -0.05, 0.96), seg=24),
    ), note="奶油色桌面（台面顶 z=1.00）"),
    asset("work_meal_mat", "work3d", "dash_navy", chain(
        S("round_box", [1.25, 0.95, 0.022, 0.009], (0.55, -0.10, 1.011), seg=16),
    ), note="深青餐垫（托泡面杯与汤勺位）"),
    asset("work_meal_shelf", "work3d", "wood_warm", chain(
        S("round_box", [2.15, 0.34, 0.07, 0.03], (-0.55, 1.36, 2.62), seg=20),
        S("round_box", [0.10, 0.26, 0.22, 0.04], (-1.25, 1.44, 2.52), seg=16),
        S("round_box", [0.10, 0.26, 0.22, 0.04], (0.15, 1.44, 2.52), seg=16),
    ), note="左墙木置物架+两个托架"),
    asset("work_meal_bowls", "work3d", "cream", chain(
        S("cylinder", [0.25, 0.07], (-1.05, 1.33, 2.685), seg=24),
        S("cylinder", [0.21, 0.10], (-1.05, 1.33, 2.755), seg=24),
        S("torus", [0.215, 0.022], (-1.05, 1.33, 2.80), seg=24),
        S("cylinder", [0.22, 0.11], (-0.60, 1.35, 2.71), seg=24),
        S("torus", [0.225, 0.024], (-0.60, 1.35, 2.765), seg=24),
    ), note="置物架上的两叠奶油瓷碗与碗沿"),
    asset("work_meal_flask", "work3d", "hull_orange", chain(
        S("cylinder", [0.13, 0.36], (0.12, 1.34, 2.845), seg=24),
        S("cylinder", [0.10, 0.10], (0.12, 1.34, 3.06), seg=20),
        S("cylinder", [0.07, 0.10], (0.12, 1.34, 3.15), seg=16),
    ), note="置物架上的橙色保温壶（盖+颈）"),
    # ---- kettle group pieces (local origin = base centre; +x = spout side) ----
    asset("work_meal_kettle", "work3d", "trim_teal", chain(
        S("cylinder", [0.37, 0.06], (0, 0, 0.03), seg=32),
        S("cylinder", [0.31, 0.60], (0, 0, 0.36), seg=32),
        S("cylinder", [0.22, 0.10], (0, 0, 0.70), seg=24),
        S("cylinder", [0.07, 0.30], (0.37, 0, 0.54), rot=(0, 72, 0), seg=20),
    ), note="电热水壶：青绿壶体+底座+壶颈+斜出壶嘴（提手另件）"),
    asset("work_meal_kettle_trim", "work3d", "dash_navy", chain(
        S("cylinder", [0.24, 0.07], (0, 0, 0.765), seg=28),
        S("sphere", [0.055], (0, 0, 0.82), seg=16),
        S("torus", [0.19, 0.05], (-0.40, 0, 0.46), seg=28),
    ), note="热水壶深青壶盖+盖钮+左侧环形提手"),
    # ---- noodle cup: genuinely hollow via Sculta difference ----
    asset("work_meal_cup", "work3d", "container_yellow", chain(
        S("cylinder", [0.36, 0.72], (0.62, -0.05, 1.36), seg=32),
        S("cylinder", [0.30, 0.62], (0.62, -0.05, 1.44), op="difference", seg=28),
    ), note="开口泡面纸杯：外壁 r.36、中空内腔 r.30、杯底厚 .13（真实开口）"),
    asset("work_meal_cup_band", "work3d", "container_coral", chain(
        S("cylinder", [0.374, 0.26], (0.62, -0.05, 1.34), seg=32),
        S("cylinder", [0.325, 0.30], (0.62, -0.05, 1.34), op="difference", seg=28),
    ), note="泡面杯珊瑚红标签环（空心环，不填内腔）"),
    asset("work_meal_noodle", "work3d", "cream", chain(
        S("cylinder", [0.285, 0.12], (0.62, -0.05, 1.40), seg=28),
        S("torus", [0.15, 0.03], (0.62, -0.05, 1.47), seg=24),
    ), note="杯口内的干面饼+卷曲面纹"),
    # ---- dynamic pieces around their own origins ----
    asset("work_meal_broth", "work3d", "warm_light", chain(
        S("cylinder", [0.29, 0.05], (0, 0, 0), seg=28),
    ), note="杯中汤面水位盘（原点中心，运行时随进度抬升）"),
    asset("work_meal_stream", "work3d", "glass_clear", chain(
        S("cylinder", [0.035, 0.42], (0, 0, 0.21), seg=16),
    ), note="倒水柱（原点底端，运行时显隐+透明高光）"),
    asset("work_meal_steam", "work3d", "mint", chain(
        S("sphere", [0.08], (0, 0, 0.02), seg=16),
        S("sphere", [0.10], (0.10, 0, 0.16), seg=16),
        S("sphere", [0.07], (-0.08, 0, 0.24), seg=16),
        S("sphere", [0.11], (0.05, 0, 0.36), seg=16),
    ), note="杯口上升蒸汽团（原点中心，运行时透明飘动）"),
]

# v1.4 cold-water wash bay (冷水洗脸, night corridor). Sculta Z-up metres.
# Corridor wash bay: wall front y=1.70; basin rim z=1.08; faucet spout mouth at
# (-0.35,1.19,1.30); red cold-water valve wheel centre (1.55,1.48,1.42).
# Dynamic pieces (water surface, stream, ripple) are authored around their own
# origins and placed/animated by Work3DStation at runtime.
WASH = [
    asset("work_wash_wall", "work3d", "engine_teal", chain(
        S("round_box", [12.2, 0.30, 6.20, 0.12], (0, 1.85, 3.05), seg=24),
    ), note="走廊盥洗区背景舱壁（青绿）"),
    asset("work_wash_wall_trim", "work3d", "cream", chain(
        S("round_box", [12.2, 0.16, 0.10, 0.04], (0, 1.66, 1.99), seg=20),
        S("round_box", [12.2, 0.20, 0.42, 0.06], (0, 1.68, 0.21), seg=20),
    ), note="奶油色腰线压条+踢脚"),
    asset("work_wash_tile", "work3d", "container_cream", chain(
        S("round_box", [3.90, 0.055, 1.60, 0.025], (-0.35, 1.69, 1.16), seg=20),
        S("box", [3.96, 0.065, 0.055], (-0.35, 1.69, 1.935)),
        S("box", [0.055, 0.065, 1.60], (-2.30, 1.69, 1.16)),
        S("box", [0.055, 0.065, 1.60], (1.60, 1.69, 1.16)),
    ), note="奶油釉面墙砖+边框线（防溅背墙）"),
    asset("work_wash_tile_accent", "work3d", "container_coral", chain(
        C("box", [0.20, 0.065, 0.075], (-2.03, 1.69, 1.86), n=11, pitch=[0.34, 0, 0]),
    ), note="墙砖上沿的珊瑚红腰花砖一排"),
    asset("work_wash_floor", "work3d", "floor_slate", chain(
        S("round_box", [12.0, 4.2, 0.12, 0.05], (0, 1.25, -0.06), seg=20),
        C("box", [9.6, 0.05, 0.022], (0, -0.55, 0.012), n=10, pitch=[0, 0.34, 0]),
    ), note="走廊地面+防滑筋"),
    asset("work_wash_mat", "work3d", "dash_navy", chain(
        S("round_box", [1.90, 0.95, 0.022, 0.009], (-0.35, 0.62, 0.012), seg=16),
        C("box", [0.04, 0.86, 0.018], (-1.15, 0.62, 0.026), n=8, pitch=[0.22, 0, 0]),
    ), note="盥洗台前深青防滑垫+防滑棱"),
    asset("work_wash_drain", "work3d", "console_gold", chain(
        S("round_box", [0.46, 0.28, 0.028, 0.008], (0.98, 0.64, 0.014), seg=12),
        C("box", [0.055, 0.225, 0.03], (0.80, 0.64, 0.026), n=5, pitch=[0.09, 0, 0]),
    ), note="甲板面黄铜地漏格栅"),
    asset("work_wash_mirror_frame", "work3d", "console_gold", chain(
        S("round_box", [1.96, 0.10, 0.10, 0.035], (-0.35, 1.62, 3.14), seg=16),
        S("round_box", [1.96, 0.10, 0.10, 0.035], (-0.35, 1.62, 2.10), seg=16),
        S("round_box", [0.10, 0.10, 0.94, 0.035], (-1.28, 1.62, 2.62), seg=16),
        S("round_box", [0.10, 0.10, 0.94, 0.035], (0.58, 1.62, 2.62), seg=16),
        S("sphere", [0.055], (-1.22, 1.59, 2.14), seg=16),
        S("sphere", [0.055], (0.52, 1.59, 2.14), seg=16),
        S("sphere", [0.055], (-1.22, 1.59, 3.10), seg=16),
        S("sphere", [0.055], (0.52, 1.59, 3.10), seg=16),
    ), note="黄铜镜框+四角铆钉（内嵌 1.76×0.94 镜面反馈板）"),
    asset("work_wash_shelf", "work3d", "wood_warm", chain(
        S("round_box", [1.86, 0.30, 0.07, 0.03], (-0.35, 1.55, 2.005), seg=20),
        S("round_box", [0.08, 0.26, 0.16, 0.02], (-1.15, 1.59, 1.90), seg=12),
        S("round_box", [0.08, 0.26, 0.16, 0.02], (0.45, 1.59, 1.90), seg=12),
    ), note="镜下水木置物架+两个托架"),
    asset("work_wash_cup", "work3d", "container_yellow", chain(
        S("cylinder", [0.10, 0.22], (-0.95, 1.52, 2.15), seg=24),
        S("torus", [0.105, 0.022], (-0.95, 1.52, 2.255), seg=24),
        S("cylinder", [0.02, 0.32], (-0.93, 1.50, 2.38), rot=(14, 0, 0), seg=12),
        S("round_box", [0.06, 0.035, 0.10, 0.015], (-0.93, 1.42, 2.515), seg=12),
    ), note="置物架上的漱口杯+插着的牙刷"),
    asset("work_wash_soap", "work3d", "container_coral", chain(
        S("cylinder", [0.10, 0.18], (0.22, 1.52, 2.135), seg=24),
        S("cylinder", [0.035, 0.06], (0.22, 1.52, 2.25), seg=16),
        S("sphere", [0.055], (0.22, 1.52, 2.295), seg=16),
        S("round_box", [0.11, 0.04, 0.035, 0.012], (0.175, 1.52, 2.31), seg=12),
    ), note="珊瑚红按压洗手液瓶（泵头+出液嘴）"),
    asset("work_wash_towel_rail", "work3d", "console_gold", chain(
        S("cylinder", [0.035, 0.86], (-2.64, 1.60, 1.62), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.05, 0.10], (-3.02, 1.65, 1.62), rot=(90, 0, 0), seg=16),
        S("cylinder", [0.05, 0.10], (-2.26, 1.65, 1.62), rot=(90, 0, 0), seg=16),
        S("sphere", [0.045], (-2.94, 1.60, 1.62), seg=16),
        S("sphere", [0.045], (-2.34, 1.60, 1.62), seg=16),
    ), note="左侧黄铜毛巾杆+两端墙座与圆头"),
    asset("work_wash_towel", "work3d", "cream", chain(
        S("round_box", [0.55, 0.075, 0.50, 0.03], (-2.64, 1.545, 1.36), seg=16),
        S("cylinder", [0.07, 0.55], (-2.64, 1.57, 1.615), rot=(0, 90, 0), seg=20),
        S("round_box", [0.55, 0.08, 0.08, 0.03], (-2.64, 1.545, 1.11), seg=16),
    ), note="搭在毛巾杆上的奶油色毛巾（含折叠顶边）"),
    asset("work_wash_towel_stripe", "work3d", "container_coral", chain(
        S("round_box", [0.56, 0.082, 0.075, 0.02], (-2.64, 1.545, 1.47), seg=16),
        S("round_box", [0.56, 0.082, 0.05, 0.02], (-2.64, 1.545, 1.22), seg=16),
    ), note="毛巾上的两条珊瑚红条纹"),
    asset("work_wash_basin", "work3d", "cream", chain(
        S("round_box", [2.06, 0.82, 0.44, 0.10], (-0.35, 1.29, 0.86), seg=24),
        S("round_box", [1.80, 0.60, 0.36, 0.07], (-0.35, 1.28, 0.995), op="difference", seg=24),
        S("round_box", [2.12, 0.09, 0.10, 0.03], (-0.35, 0.905, 0.99), seg=16),
    ), note="陶瓷盥洗槽：外壁+真实中空内腔（difference）+前缘挡水条"),
    asset("work_wash_basin_brackets", "work3d", "console_gold", chain(
        S("round_box", [0.09, 0.50, 0.28, 0.025], (-1.15, 1.29, 0.50), seg=16),
        S("round_box", [0.09, 0.50, 0.28, 0.025], (0.45, 1.29, 0.50), seg=16),
        S("cylinder", [0.055, 0.03], (-0.35, 1.30, 0.828), seg=16),
        S("torus", [0.075, 0.02], (-0.35, 1.30, 0.836), seg=20),
    ), note="盥洗槽黄铜托架+槽底排水口"),
    asset("work_wash_faucet", "work3d", "console_gold", chain(
        S("cylinder", [0.17, 0.05], (-0.35, 1.55, 1.105), seg=24),
        S("cylinder", [0.085, 0.40], (-0.35, 1.55, 1.33), seg=24),
        S("sphere", [0.095], (-0.35, 1.55, 1.53), seg=16),
        S("cylinder", [0.078, 0.40], (-0.35, 1.36, 1.53), rot=(90, 0, 0), seg=20),
        S("sphere", [0.085], (-0.35, 1.16, 1.53), seg=16),
        S("cylinder", [0.075, 0.18], (-0.35, 1.16, 1.44), seg=20),
        S("torus", [0.082, 0.025], (-0.35, 1.16, 1.365), seg=20),
    ), note="黄铜鹅颈水龙头：底座+立管+横臂+弯头+出水嘴与起泡器（出水口 z=1.35）"),
    asset("work_wash_faucet_band", "work3d", "hull_red", chain(
        S("cylinder", [0.09, 0.04], (-0.35, 1.55, 1.19), seg=20),
    ), note="水龙头立管上的红色冷水标识环"),
    asset("work_wash_valve_body", "work3d", "hull_red", chain(
        S("cylinder", [0.15, 0.05], (1.55, 1.67, 1.42), rot=(90, 0, 0), seg=24),
        S("cylinder", [0.10, 0.10], (1.55, 1.60, 1.42), rot=(90, 0, 0), seg=24),
        S("cylinder", [0.075, 0.06], (1.55, 1.535, 1.42), rot=(90, 0, 0), seg=20),
    ), note="墙面红色冷水阀阀体：墙法兰+阀身+阀盖"),
    asset("work_wash_valve_wheel", "work3d", "hull_red", chain(
        S("torus", [0.26, 0.045], (0, 0, 0), rot=(90, 0, 0), seg=32),
        S("box", [0.46, 0.045, 0.055], (0, 0, 0)),
        S("box", [0.055, 0.045, 0.46], (0, 0, 0)),
        S("cylinder", [0.085, 0.09], (0, 0, 0), rot=(90, 0, 0), seg=24),
    ), note="红色冷水阀手轮（原点=轮心、轮面朝向相机，运行时按住旋转）"),
    asset("work_wash_valve_cap", "work3d", "cream", chain(
        S("cylinder", [0.075, 0.035], (0, -0.055, 0), rot=(90, 0, 0), seg=20),
        S("sphere", [0.05], (0, -0.085, 0), seg=16),
    ), note="手轮中央奶油色轮帽（随手轮同转）"),
    asset("work_wash_pipes", "work3d", "trim_teal", chain(
        S("cylinder", [0.10, 0.04], (1.55, 1.66, 0.04), seg=20),
        S("cylinder", [0.05, 1.36], (1.55, 1.66, 0.74), seg=20),
        S("sphere", [0.062], (1.55, 1.66, 1.24), seg=16),
        S("cylinder", [0.045, 1.90], (0.60, 1.66, 1.24), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.045, 0.13], (-0.35, 1.66, 1.175), seg=20),
        S("round_box", [0.12, 0.075, 0.06, 0.02], (0.10, 1.655, 1.24), seg=12),
        S("round_box", [0.12, 0.075, 0.06, 0.02], (0.98, 1.655, 1.24), seg=12),
    ), note="青绿冷水管路：地面法兰立管+横向给水管+落水短接+两处管卡"),
    asset("work_wash_lamp", "work3d", "warm_light", chain(
        S("cylinder", [0.23, 0.06], (-0.35, 1.66, 3.42), rot=(90, 0, 0), seg=24),
        S("sphere", [0.17], (-0.35, 1.53, 3.42), seg=20),
        S("torus", [0.19, 0.022], (-0.35, 1.60, 3.42), rot=(90, 0, 0), seg=24),
    ), note="镜上壁灯：底座+奶油灯罩+护圈"),
    # ---- dynamic runtime pieces around their own origins ----
    asset("work_wash_water", "work3d", "trim_teal", chain(
        S("round_box", [1.80, 0.50, 0.03, 0.014], (0, 0, 0), seg=16),
    ), note="槽内水面（原点中心，运行时随进度铺开）"),
    asset("work_wash_stream", "work3d", "glass_clear", chain(
        S("cylinder", [0.028, 0.36], (0, 0, 0.18), seg=16),
    ), note="龙嘴落下的冷水流（原点底端，按住时显隐+抖动）"),
    asset("work_wash_ripple", "work3d", "mint", chain(
        S("torus", [0.16, 0.022], (0, 0, 0), seg=24),
        S("torus", [0.08, 0.016], (0, 0, 0), seg=20),
    ), note="落水点双圈涟漪（原点中心，运行时扩散淡出）"),
]

# v1.5 departure horn bridge wing (离泊鸣笛, captain order / chief engineer witness).
# Sculta Z-up metres. Bridge-wing deck top z=0; bulwark front y=2.02;
# brass horn axis at y=1.42, z=2.28 (bell mouth x=-0.44); pull ring home centre
# (1.35,1.36,1.38); gauge centre (0.22,1.36,1.84). Dynamic pieces (ring, cord,
# needle, waves) are authored around their own origins and driven by Work3DStation.
HORN = [
    asset("work_horn_deck", "work3d", "floor_slate", chain(
        S("round_box", [8.6, 3.6, 0.16, 0.05], (0, 0.55, -0.08), seg=24),
        C("box", [0.06, 2.85, 0.022], (-3.6, 0.42, 0.011), n=17, pitch=[0.45, 0, 0]),
    ), note="驾驶台侧翼甲板（防滑筋沿纵向）+ 甲板顶 z=0"),
    asset("work_horn_deck_line", "work3d", "container_yellow", chain(
        S("round_box", [8.5, 0.14, 0.022, 0.008], (0, 1.62, 0.012), seg=16),
    ), note="舷墙前黄色警示线"),
    asset("work_horn_bulwark", "work3d", "trim_teal", chain(
        S("round_box", [8.6, 0.16, 1.04, 0.06], (0, 2.02, 0.52), seg=24),
        S("round_box", [8.6, 0.19, 0.10, 0.04], (0, 2.03, 0.05), seg=16),
    ), note="前舷墙围板+底部踢脚条"),
    asset("work_horn_bulwark_inset", "work3d", "engine_teal", chain(
        C("round_box", [0.16, 0.06, 0.78, 0.02], (-3.6, 1.925, 0.54), n=7, pitch=[1.20, 0, 0], seg=12),
    ), note="舷墙内侧 7 道竖向加强嵌板"),
    asset("work_horn_caprail", "work3d", "wood_warm", chain(
        S("round_box", [8.72, 0.30, 0.10, 0.04], (0, 2.02, 1.09), seg=20),
        S("sphere", [0.15], (-4.30, 2.02, 1.09), seg=16),
        S("sphere", [0.15], (4.30, 2.02, 1.09), seg=16),
    ), note="柚木扶手帽（顶 z=1.14）+ 两端圆头"),
    asset("work_horn_railing", "work3d", "cream", chain(
        S("cylinder", [0.05, 1.02], (3.35, 0.62, 0.51), seg=16),
        S("cylinder", [0.05, 1.02], (3.35, 1.24, 0.51), seg=16),
        S("cylinder", [0.05, 1.02], (3.35, 1.86, 0.51), seg=16),
        S("cylinder", [0.055, 1.62], (3.35, 1.10, 1.04), rot=(90, 0, 0), seg=16),
        S("cylinder", [0.038, 1.46], (3.35, 1.10, 0.62), rot=(90, 0, 0), seg=16),
    ), note="右侧奶油色栏杆：三立柱+上下横杆"),
    asset("work_horn_mast", "work3d", "trim_teal", chain(
        S("round_box", [0.48, 0.48, 0.06, 0.025], (0.22, 1.55, 0.03), seg=16),
        S("cylinder", [0.10, 2.48], (0.22, 1.55, 1.30), seg=24),
        S("round_box", [0.26, 0.10, 0.34, 0.03], (0.22, 1.67, 0.24), seg=12),
        S("torus", [0.115, 0.03], (0.22, 1.55, 1.12), seg=20),
    ), note="黄铜汽笛立柱：底座法兰+立柱+后斜撑+装饰箍（顶 z=2.54）"),
    asset("work_horn_trumpet", "work3d", "console_gold", chain(
        S("torus", [0.36, 0.04], (-0.66, 0, 0), rot=(0, 90, 0), seg=32),
        S("cylinder", [0.34, 0.10], (-0.60, 0, 0), rot=(0, 90, 0), seg=32),
        S("cylinder", [0.30, 0.10], (-0.52, 0, 0), rot=(0, 90, 0), seg=32),
        S("cylinder", [0.25, 0.10], (-0.44, 0, 0), rot=(0, 90, 0), seg=32),
        S("cylinder", [0.20, 0.10], (-0.36, 0, 0), rot=(0, 90, 0), seg=32),
        S("cylinder", [0.16, 0.12], (-0.27, 0, 0), rot=(0, 90, 0), seg=28),
        S("cylinder", [0.12, 0.10], (-0.18, 0, 0), rot=(0, 90, 0), seg=24),
        S("cylinder", [0.085, 0.60], (0.08, 0, 0), rot=(0, 90, 0), seg=24),
        S("cylinder", [0.12, 0.07], (0.40, 0, 0), rot=(0, 90, 0), seg=24),
        S("torus", [0.095, 0.022], (-0.06, 0, 0), rot=(0, 90, 0), seg=24),
        S("torus", [0.095, 0.022], (0.12, 0, 0), rot=(0, 90, 0), seg=24),
        S("torus", [0.095, 0.022], (0.28, 0, 0), rot=(0, 90, 0), seg=24),
    ), note="黄铜长笛：分段扩张喇叭口（口沿 r.36 在 x=-0.66）+喉管+三道箍环（局部原点=咽喉中心）"),
    asset("work_horn_mouth", "work3d", "dash_navy", chain(
        S("cylinder", [0.30, 0.02], (-0.672, 0, 0), rot=(0, 90, 0), seg=32),
    ), note="喇叭口内部深色内壁（局部原点同长笛）"),
    asset("work_horn_mount", "work3d", "trim_teal", chain(
        S("round_box", [0.18, 0.24, 0.16, 0.03], (0.22, 1.49, 2.28), seg=16),
        S("cylinder", [0.05, 0.20], (0.34, 1.50, 2.28), rot=(90, 0, 0), seg=16),
    ), note="立柱到长笛喉部的托架+横向销轴"),
    asset("work_horn_airpipe", "work3d", "trim_teal", chain(
        S("cylinder", [0.042, 0.66], (0.40, 1.47, 1.97), seg=20),
        S("sphere", [0.055], (0.40, 1.47, 2.30), seg=16),
        S("cylinder", [0.042, 0.24], (0.52, 1.47, 2.30), rot=(0, 90, 0), seg=20),
        S("cylinder", [0.042, 0.11], (0.64, 1.45, 2.28), rot=(90, 0, 0), seg=20),
        S("round_box", [0.14, 0.07, 0.06, 0.02], (0.40, 1.47, 1.92), seg=12),
    ), note="青绿压缩空气管：立管+弯头+进长笛后腔短管+管卡"),
    asset("work_horn_box", "work3d", "trim_teal", chain(
        S("round_box", [0.56, 0.22, 0.42, 0.06], (0.22, 1.40, 1.45), seg=20),
        S("round_box", [0.60, 0.26, 0.06, 0.025], (0.22, 1.40, 1.66), seg=16),
        S("cylinder", [0.035, 0.06], (0.42, 1.32, 1.31), rot=(90, 0, 0), seg=16),
    ), note="长笛控制盒：盒体+顶盖沿+前下方排水塞"),
    asset("work_horn_plate", "work3d", "console_gold", chain(
        S("round_box", [0.42, 0.03, 0.12, 0.012], (0.22, 1.285, 1.56), seg=16),
        S("sphere", [0.022], (0.04, 1.27, 1.56), seg=12),
        S("sphere", [0.022], (0.40, 1.27, 1.56), seg=12),
    ), note="控制盒黄铜铭牌+两颗铆钉"),
    asset("work_horn_gauge_face", "work3d", "cream", chain(
        S("cylinder", [0.12, 0.026], (0.22, 1.36, 1.84), rot=(90, 0, 0), seg=28),
    ), note="空气压力表奶油表盘（局部朝向由整体坐标决定）"),
    asset("work_horn_gauge_trim", "work3d", "console_gold", chain(
        S("torus", [0.145, 0.035], (0.22, 1.345, 1.84), rot=(90, 0, 0), seg=32),
        S("cylinder", [0.03, 0.07], (0.22, 1.44, 1.72), seg=16),
    ), note="压力表黄铜表圈+下方接管"),
    asset("work_horn_needle", "work3d", "hull_orange", chain(
        S("box", [0.024, 0.016, 0.17], (0, 0, 0.072)),
        S("sphere", [0.032], (0, 0, 0), seg=12),
    ), note="压力表橙色指针（枢轴在原点，沿 +z 指向；运行时绕 y 摆动）"),
    asset("work_horn_arm", "work3d", "trim_teal", chain(
        S("round_box", [1.18, 0.10, 0.10, 0.03], (0.80, 1.50, 2.02), seg=16),
        S("round_box", [0.10, 0.10, 0.30, 0.03], (0.30, 1.52, 1.93), seg=12),
    ), note="拉索悬臂：自立柱向右伸出的横梁+根部三角托"),
    asset("work_horn_pulley", "work3d", "console_gold", chain(
        S("round_box", [0.06, 0.06, 0.26, 0.02], (1.29, 1.46, 1.94), seg=12),
        S("round_box", [0.06, 0.06, 0.26, 0.02], (1.41, 1.46, 1.94), seg=12),
        S("cylinder", [0.09, 0.06], (1.35, 1.44, 1.94), rot=(90, 0, 0), seg=24),
        S("sphere", [0.04], (1.35, 1.44, 1.79), seg=12),
    ), note="黄铜滑轮组：两侧夹板+滑轮+下吊眼"),
    asset("work_horn_cord_run", "work3d", "hull_orange", chain(
        S("box", [0.98, 0.028, 0.028], (0.86, 1.44, 1.985)),
    ), note="橙色拉索沿悬臂的静态段"),
    asset("work_horn_cord", "work3d", "hull_orange", chain(
        S("cylinder", [0.022, 1.0], (0, 0, -0.5), seg=16),
    ), note="滑轮下垂的可变长度拉索（原点在上端，运行时按拉环高度缩放 z）"),
    asset("work_horn_ring", "work3d", "hull_orange", chain(
        S("torus", [0.24, 0.05], (0, 0, 0), rot=(90, 0, 0), seg=32),
        S("sphere", [0.06], (0, 0, 0.25), seg=16),
    ), note="橙色汽笛拉环（原点=环心、环面朝向相机，运行时按住下拉）"),
    asset("work_horn_lifebuoy", "work3d", "hull_orange", chain(
        S("torus", [0.28, 0.075], (-1.42, 1.90, 0.60), rot=(90, 0, 0), seg=32),
    ), note="舷墙内侧橙色救生圈"),
    asset("work_horn_lifebuoy_band", "work3d", "cream", chain(
        S("round_box", [0.09, 0.17, 0.06, 0.02], (-1.42, 1.90, 0.88), seg=12),
        S("round_box", [0.09, 0.17, 0.06, 0.02], (-1.42, 1.90, 0.32), seg=12),
        S("round_box", [0.06, 0.17, 0.09, 0.02], (-1.70, 1.90, 0.60), seg=12),
        S("round_box", [0.06, 0.17, 0.09, 0.02], (-1.14, 1.90, 0.60), seg=12),
    ), note="救生圈四段奶油色反光带"),
    asset("work_horn_wave", "work3d", "container_yellow", chain(
        S("torus", [0.34, 0.025], (0, 0, 0), rot=(0, 90, 0), seg=32),
    ), note="汽笛音波环（原点=环心、环面垂直长笛轴线，运行时克隆扩散淡出）"),
]

# ---------------------------------------------------------------------------
# v1.16 第一人称 3D 瞭望：风暴海面上的三个可报告目标（浮标 / 拖轮 / 灯标）。
# 归入 work3d 组（主舞台不直接挂载，仅由 Lookout3D 按目标摆放）。
# ---------------------------------------------------------------------------
LOOKOUT = [
    asset("work_lookout_buoy", "work3d", "hull_red", chain(
        S("cylinder", [0.74, 0.34], (0, 0, 0.42), seg=24),
        S("sphere", [0.66], (0, 0, 0.58), scale=(1.0, 1.0, 0.72), seg=24),
        S("cylinder", [0.085, 1.62], (0, 0, 1.45), seg=16),
        S("cylinder", [0.34, 0.12], (0, 0, 2.18), seg=20),
        S("sphere", [0.22], (0, 0, 2.34), seg=16),
    ), note="瞭望目标：左舷红色浮标（浮体 + 立杆 + 灯座）"),
    asset("work_lookout_buoy_lamp", "work3d", "lamp_orange", chain(
        S("sphere", [0.27], (0, 0, 2.36), seg=18),
        S("sphere", [0.44], (0, 0, 2.36), scale=(1.0, 1.0, 0.34), seg=18),
    ), note="浮标顶灯（运行时自发光）"),
    asset("work_lookout_tug", "work3d", "dash_navy", chain(
        S("round_box", [5.2, 17.0, 3.0, 1.0], (0, 0, 1.25), seg=20),
        S("sphere", [2.45], (0, 8.0, 1.25), scale=(1.02, 1.35, 0.60), seg=20),
        S("round_box", [4.2, 7.2, 2.8, 0.8], (0, -1.2, 3.75), seg=20),
        S("cylinder", [0.55, 2.3], (0, -2.2, 5.9), seg=20),
        S("cylinder", [0.36, 0.5], (0, -2.2, 7.0), seg=16),
    ), note="瞭望目标：右前方拖轮（船体 + 驾驶室 + 烟囱）"),
    asset("work_lookout_tug_light", "work3d", "lamp_orange", chain(
        S("sphere", [0.22], (0, 4.2, 4.2), scale=(1.7, 0.42, 0.85), seg=16),
        S("sphere", [0.30], (0, -2.2, 7.36), seg=16),
        S("sphere", [0.18], (-2.35, -0.4, 4.0), scale=(0.42, 1.7, 0.9), seg=16),
        S("sphere", [0.18], (2.35, -0.4, 4.0), scale=(0.42, 1.7, 0.9), seg=16),
    ), note="拖轮窗灯 / 桅灯（运行时自发光）"),
    asset("work_lookout_rail", "work3d", "wood_warm", chain(
        S("round_box", [4.8, 0.10, 0.10, 0.04], (0, 0, 1.35), seg=16),
        S("round_box", [4.8, 0.08, 0.08, 0.035], (0, 0, 0.88), seg=16),
        S("cylinder", [0.065, 1.40], (-2.2, 0, 0.70), seg=16),
        S("cylinder", [0.065, 1.40], (-0.72, 0, 0.70), seg=16),
        S("cylinder", [0.065, 1.40], (0.72, 0, 0.70), seg=16),
        S("cylinder", [0.065, 1.40], (2.2, 0, 0.70), seg=16),
        S("round_box", [4.9, 0.26, 0.12, 0.05], (0, -0.04, 0.06), seg=16),
    ), note="眺望栏杆：原点在底部中心，四立柱+双横杆+甲板压条（第一人称前景）"),
    asset("work_lookout_beacon", "work3d", "container_yellow", chain(
        S("cylinder", [0.95, 0.36], (0, 0, 0.22), seg=20),
        S("cylinder", [0.42, 2.45], (0, 0, 1.5), seg=20),
        S("sphere", [0.40], (0, 0, 2.86), seg=18),
        S("torus", [0.58, 0.13], (0, 0, 1.35), seg=20),
    ), note="瞭望目标：防波堤黄色灯标"),
]

ASSETS = CHAR + SHIP + ENGINE + BRIDGE + CORRIDOR + CABIN + WORK3D + LOOKOUT + NPC + DETAIL + HANDOVER + MEAL + WASH + HORN + PORT


def spec_hash(a):
    payload = json.dumps({"v": SPEC_VERSION, "steps": a["steps"]}, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


async def build(args):
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    DEST_DIR.mkdir(parents=True, exist_ok=True)
    cache = {}
    if CACHE_FILE.exists():
        try:
            cache = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    selected = [a for a in ASSETS if not args.only or any(a["name"].startswith(p) for p in args.only)]
    if not selected:
        raise SystemExit("No assets matched --only")
    print(f"[sculta] {len(selected)} assets selected ({len(ASSETS)} total) -> {DEST_DIR}")
    todo = []
    for a in selected:
        h = spec_hash(a)
        dest = DEST_DIR / (a["name"] + ".obj")
        old = cache.get(a["name"])
        if not args.force and old and old.get("hash") == h and dest.exists():
            continue
        todo.append((a, h))

    if todo:
        params = StdioServerParameters(
            command=str(PYTHON),
            args=[str(SERVER), "--output-dir", str(WORK_DIR)],
            cwd=str(SERVER.parents[1]),
        )
        async with stdio_client(params) as streams:
            async with ClientSession(*streams) as client:
                await client.initialize()
                for idx, (a, h) in enumerate(todo, 1):
                    print(f"[{idx:02d}/{len(todo):02d}] {a['name']} ({len(a['steps'])} steps) ...", flush=True)
                    reply = await client.call_tool("sculta_compose", {"steps": a["steps"], "format": "obj"})
                    if reply.isError:
                        raise RuntimeError(f"sculta_compose failed for {a['name']}: {reply.content}")
                    res = reply.structuredContent
                    src = Path(res["path"])
                    check_reply = await client.call_tool("sculta_inspect", {"filename": src.name})
                    if check_reply.isError:
                        raise RuntimeError(f"sculta_inspect failed for {a['name']}: {check_reply.content}")
                    chk = check_reply.structuredContent
                    if not chk.get("solid_check_passed"):
                        raise RuntimeError(f"{a['name']} did not pass Sculta solid check: {chk.get('issues')}")
                    dims = chk["dimensions_xyz"]
                    if a.get("expect"):
                        target, tol = a["expect"]
                        worst = max(abs(x - y) for x, y in zip(dims, target))
                        if worst > tol:
                            raise RuntimeError(f"{a['name']} dimensions {dims} differ from expected {target} by {worst:.3f} > {tol}")
                    dest = DEST_DIR / (a["name"] + ".obj")
                    shutil.copyfile(src, dest)
                    meta = {
                        "id": a["name"], "group": a["group"], "color": a["color"],
                        "file": dest.name, "dims": [round(x, 4) for x in dims],
                        "vertices": chk["vertices"], "triangles": chk["triangles"],
                        "bytes": chk.get("bytes", dest.stat().st_size),
                    }
                    cache[a["name"]] = {"hash": h, "meta": meta}
                    print(f"      ✓ {chk['triangles']} tris, dims {[round(x,2) for x in dims]}, solid={chk['solid_check_passed']}")
                    CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    manifest = []
    for a in ASSETS:
        m = cache.get(a["name"], {}).get("meta")
        if not m:
            raise RuntimeError(f"missing metadata for {a['name']} (run without --only or delete cache)")
        p = DEST_DIR / m["file"]
        if not p.exists():
            raise RuntimeError(f"missing runtime file {p}")
        manifest.append(m)
    manifest_path = DEST_DIR / "index.json"
    manifest_path.write_text(json.dumps({"generator": "Sculta Rattle", "units": "metres",
                                         "up": "Z in Sculta OBJ, converted to Y-up by runtime", "models": manifest},
                                        ensure_ascii=False, indent=2), encoding="utf-8")
    total_tris = sum(m["triangles"] for m in manifest)
    total_bytes = sum(m["bytes"] for m in manifest)
    groups = {}
    for m in manifest:
        groups[m["group"]] = groups.get(m["group"], 0) + 1
    print(f"[sculta] done: {len(manifest)} models, {total_tris} triangles, {total_bytes/1024:.0f} KiB, groups={groups}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", default=[])
    ap.add_argument("--force", action="store_true")
    asyncio.run(build(ap.parse_args()))
