import math, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

# ---- ツールごとに変えるところ ----
OUT = "og.png"
NAME = ["工程能力解析"]
SUBTITLE = ["Excel・CSVの測定データから", "工程能力指数と管理図を計算"]
CHIPS = [["Cp / Cpk / Pp / Ppk", "管理図"], ["F検定 / t検定 / 相関", "必要データ数"]]
FIG_W = 380
EN = "--en" in sys.argv
if EN:
    sys.argv.remove("--en")
    OUT = "og-en.png"
    NAME = ["Process", "Capability", "Analysis"]
    SUBTITLE = ["Capability indices and control charts", "from Excel or CSV measurements"]
    CHIPS = [["Cp / Cpk / Pp / Ppk", "Control charts"], ["F-test / t-test / Correlation", "Sample size"]]


def figure(d, font):
    base, amp, m, s = 360, 250, FIG_W / 2, FIG_W * 0.14
    for i in range(-5, 6):
        x0, x1 = m + (i - 0.5) * s * 0.55, m + (i + 0.5) * s * 0.55
        h = amp * 0.92 * math.exp(-((i * s * 0.55) / s) ** 2 / 2) * (1 + 0.08 * math.sin(i * 1.7))
        d.rectangle([x0 * K + K, (base - h) * K, x1 * K - K, base * K], fill=(255, 255, 255, 34))
    curve = [(x * K, (base - amp * math.exp(-((x - m) / s) ** 2 / 2)) * K) for x in range(0, FIG_W + 1, 2)]
    d.line(curve, fill=(225, 235, 246), width=4 * K, joint="curve")
    d.line([(0, base * K), (FIG_W * K, base * K)], fill=(255, 255, 255, 90), width=2 * K)
    lf = font("Regular", 20)
    for x, lab in ((24, "LSL"), (FIG_W - 24, "USL")):
        for y in range(46, base, 12):
            d.line([(x * K, y * K), (x * K, min(y + 6, base) * K)], fill=(255, 255, 255, 150), width=2 * K)
        d.text((x * K, 22 * K), lab, font=lf, fill=SOFT, anchor="mm")


# ---- ここから下は QC Workbench の og 画像で共通（qc-workbench-new-tool の references/images.md） ----
REPO = pathlib.Path(__file__).resolve().parent.parent
FONT_DIRS = [pathlib.Path(sys.argv[1])] if len(sys.argv) > 1 else [pathlib.Path("C:/Windows/Fonts"), pathlib.Path.home() / ".fonts"]
FONT_FILES = {"Regular": ["BIZUDPGothic-Regular.ttf", "BIZ-UDGothicR.ttc"], "Bold": ["BIZUDPGothic-Bold.ttf", "BIZ-UDGothicB.ttc"]}
TOP, BOTTOM = (29, 92, 150), (26, 83, 136)
SOFT = (222, 232, 244)
K = 2
MARGIN, GAP = 72, 48


def font(weight, size):
    for d in FONT_DIRS:
        for name in FONT_FILES[weight]:
            path = d / name
            if not path.exists():
                continue
            for index in range(4):
                try:
                    f = ImageFont.truetype(str(path), size * K, index=index)
                except OSError:
                    break
                if f.getname()[0] == "BIZ UDPGothic":
                    return f
    sys.exit(f"BIZ UDPGothic（{weight}）が見つからない。フォントのフォルダを引数で指定する")


def main():
    W, H = 1200 * K, 630 * K
    im = Image.new("RGB", (W, H))
    g = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        g.line([(0, y), (W, y)], fill=tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))

    left = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(left)
    d.text((0, 0), "QC Workbench", font=font("Regular", 28), fill=SOFT)
    y = 44
    for line in NAME:
        d.text((-2 * K, y * K), line, font=font("Bold", 66), fill=(255, 255, 255))
        y += 80
    y += 16
    for line in SUBTITLE:
        d.text((0, y * K), line, font=font("Regular", 27), fill=SOFT)
        y += 42
    y += 26
    pf = font("Regular", 22)
    for row in CHIPS:
        x = 0
        for name in row:
            w = d.textlength(name, font=pf) + 40 * K
            d.rounded_rectangle([x, y * K, x + w, (y + 46) * K], radius=23 * K, fill=(255, 255, 255, 28), outline=(255, 255, 255, 110), width=2 * K)
            d.text((x + 20 * K, (y + 9) * K), name, font=pf, fill=(255, 255, 255))
            x += w + 12 * K
        y += 56

    right = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    figure(ImageDraw.Draw(right), font)

    lb, rb = left.getbbox(), right.getbbox()
    M = MARGIN * K
    lx, ly = M - lb[0], (H - (lb[3] - lb[1])) // 2 - lb[1]
    rx, ry = W - M - rb[2], (H - (rb[3] - rb[1])) // 2 - rb[1]
    assert lb[2] + lx + GAP * K <= rb[0] + rx, "左の文字と右の図が近すぎる"
    assert ly + lb[1] >= M // 2, "上下の余白が狭すぎる"
    im.paste(left, (lx, ly), left)
    im.paste(right, (rx, ry), right)
    im.resize((1200, 630), Image.LANCZOS).save(REPO / OUT, optimize=True)
    print(f"{OUT} を書き出した")


if __name__ == "__main__":
    main()
