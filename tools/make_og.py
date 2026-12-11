import math
from qcw_og import EN, K, SOFT, render

OUT = "og.png"
NAME = ["工程能力解析"]
SUBTITLE = ["Excel・CSVの測定データから", "工程能力指数と管理図を計算"]
CHIPS = [["Cp / Cpk / Pp / Ppk", "管理図"], ["F検定 / t検定 / 相関", "必要データ数"]]
FIG_W = 380
if EN:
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


render(OUT, NAME, SUBTITLE, CHIPS, figure)
