# 開発者向け情報（cpk-calc）

利用者向けの説明は [README.md](../README.md) にあります。

## ファイル構成

```
index.html             画面（スタイルを含む）。解説は docs/explanation.md から埋め込む
en/index.html          英語版の画面。tools/make-en.js が index.html と i18n/ から作る（手で直さない）
i18n/en.json           英語の訳（日本語の文 → 英語の文の辞書）
i18n/explanation.en.html 英語の解説。tools/build.py が docs/explanation.en.md から作る（手で直さない）
js/i18n.js             画面の文を <html lang> に合わせて訳す I18N.t()。{0} などに値を差し込む
js/i18n-en.js          英語の辞書（window.I18N_EN）。tools/make-en.js が作る（手で直さない）
js/stats.js            統計計算（分布関数、Shapiro-Wilk、検定、工程能力指数、管理図、計数値の管理図、不良率の比較）。Node でも読み込み可
js/xlsx.js             .xlsx の読み書きと CSV の読み込み（外部ライブラリなし）
js/spec.js             図面の寸法・公差の書き方（10 +0.1/-0.05 など）から規格上限値・下限値を求める
js/grid.js             測定値を画面で入力する表（キー操作・複数セルの貼り付け）
js/charts.js           SVG のグラフと PNG 保存
js/app.js              画面処理
sw.js                  オフライン用のキャッシュ処理（Service Worker）
manifest.webmanifest   アプリとして追加するための設定
en/manifest.webmanifest 英語版をアプリとして追加するための設定。tools/make-en.js が manifest.webmanifest と i18n/en.json から作る（手で直さない）
icons/                 アプリアイコン
og.png / og-en.png     SNS 共有用の画像（tools/make_og.py で作る。英語は --en）
README.en.md           英語の README
samples/sample.xlsx    「サンプルデータで試す」のデータ
docs/explanation.md    「解説」タブの原稿
docs/explanation.en.md 英語の「解説」タブの原稿（見出し・表・箇条書きの数は日本語と同じにする）
docs/screenshots/      README 用のスクリーンショット（tools/screenshots.py で撮る）
tools/build.py         解説を index.html に埋め込み、英語の解説を i18n/explanation.en.html に書き出す
tools/make-en.js       英語版（en/index.html・en/manifest.webmanifest・js/i18n-en.js）を作る
tools/i18n-scan.js     js/ の中の訳す文（tr('…')）を集める（テストが使う）
tools/check-en.js      英語版の画面の確認（Playwright）
tests/                 テスト（下記）
.github/workflows/     push 時の自動テスト
docs/development.md    この文書
```

## 更新して公開するとき

- 解説を直すときは `docs/explanation.md` を編集し、`python tools/build.py`（Python 3.11 以上で `pip install markdown`）で index.html に埋め込んでください。埋め込み忘れは CI で検出します
- GitHub Pages は main ブランチのルートを公開しています

## 英語版

- 英語版は `en/` に置く。ブラウザの言語で自動では切り替えない。画面の右上の `English` / `日本語` で行き来する
- 画面の文を変えたら、`i18n/en.json` に訳を足して `node tools/make-en.js` を実行する。訳が無い文があると、一覧を出して終了コード 1 で止まる
- `js/` の画面の文は `tr('日本語の文')` で囲む（`app.js` は変数名 `t` を多く使うので訳す関数を `tr` と呼ぶ）。値は `tr('{0}個', n)` のように `{0}` で差し込む（テンプレート文字列に日本語を直接書かない）。`stats.js` など Node でも読むファイルは、I18N が無いときは日本語のまま返す
- 利用者のファイルの見出しを読み取る文字列（`SPEC_USL`・`SPEC_LSL`、`spec.js` の正規表現など）と、設定の JSON・localStorage に保存する値（`列方向`・`サンプル標準偏差` など）は訳さない。行に `// i18n-ignore` を付けるとテストの対象から外れる
- 解説は `docs/explanation.en.md` を直して `python tools/build.py` を実行する
- 英語は数値と単位の間を空け、生成のときに改行しない空白（U+00A0）に置き換える
- `node tests/test.js` が、訳の漏れ・使っていない訳・生成したファイルの食い違い・英語版に残った日本語・`{0}` の不一致・解説の見出しや表の数を確かめる
- 画面の動作は `node tools/check-en.js`（Playwright）で確かめる。日本語版と英語版に同じ入力を入れて数値が一致すること（工程能力・検定・計数値の管理図・不良率の比較・必要データ数）、操作のあとや Excel の書き出しで英語版に日本語が残らないこと、言語のリンク

## テスト

```
node tests/test.js                    # 不一致があれば終了コード 1
node tests/published.js               # NIST の認証値・数値例との照合（不一致があれば終了コード 1）
python tests/make_reference.py        # 参照値 tests/reference.json を作り直す（numpy・scipy・pandas）
python tests/make_xlsx_fixtures.py    # Excel 入出力テスト用のファイルと期待値を作り直す（openpyxl）
```

- `tests/test.js`：分布関数・Shapiro-Wilk・歪度・尖度・検定・相関・工程能力指数・推定不良率（ppm）・サイズが揃わないサブグループの σ と管理限界を scipy / numpy / pandas の参照値と照合し、d2 係数を数値積分で求め直して照合します。管理図の異常判定ルールは、ルールごとに作った並びで判定結果を確認します。計数値の管理図は教科書の式を numpy で独立に書いた値と、不良率の信頼区間は scipy の binomtest、Fisher の正確検定は scipy の fisher_exact、χ² 検定は scipy の chi2_contingency（連続修正なし）、Newcombe の差の区間は scipy の Wilson 区間から組んだ値と照合します。図面の表記の読み取りと、必要データ数（Python で総当たりした値と照合）も確認します
- `tests/test-xlsx.js`：openpyxl で作ったファイルと Excel で作ったサンプルを読み、openpyxl で読んだ値と全セル照合します。書き出したファイルは自分で読み戻し、openpyxl でも読めることを確認します（python と openpyxl がない環境ではこの確認だけ省略）
- 工程能力指数の参照値は、同じ定義を numpy で独立に書いて求めています
- `tests/published.js`：答えが公開されているものだけで照合します。NIST StRD の一変量データ（`tests/published/` に原本のまま置いている）の平均・標準偏差と、NIST/SEMATECH e-Handbook の数値例（工程能力指数 6.1.6、係数表 6.3.2.1、I-MR 管理図 6.3.2.2、c 管理図 6.3.3.1）です。必要な一致桁数は、入力を倍精度で読んだ時点で失われる桁を上限として決めています

## 実装のメモ

- **Shapiro-Wilk 検定**：Royston (1995) の AS R94（scipy.stats.shapiro と同じアルゴリズム）。n は 3〜5000
- **正規分布**：相補誤差関数は W. J. Cody の有理近似、分位点は Wichura の AS241
- **t・F・カイ二乗分布**：不完全ベータ関数・不完全ガンマ関数（連分数展開）から計算し、分位点は二分法
- **xlsx の読み込み**：ZIP をブラウザ標準の `DecompressionStream('deflate-raw')` で展開し、`xl/workbook.xml`・共有文字列・ワークシートの XML を読みます。ふりがな（`rPh`）は除きます
- **サイズが揃わないサブグループ**：σ(群内) は各サブグループの R/d2(n) の平均。管理限界は X̄: X̄̄ ± A2(n)·d2(n)·σ、R: D3(n)·d2(n)·σ 〜 D4(n)·d2(n)·σ、s: B3(n)·c4(n)·σs 〜 B4(n)·c4(n)·σs（σs は s/c4(n) の平均）。サイズが揃えば通常の A2·R̄、D4·R̄、B4·s̄ と一致します
- **異常判定ルール**：JIS Z 9020-2 の 8 ルール（`runRules`）。点ごとの σ（管理限界までの 1/3）で領域を決めるので、管理限界が変わる図にも使えます
- **画面で入力したデータ**：ブラウザの localStorage（キー `cpk-calc-grid-v1`）に、表・規格値・解析対象を自動で保存します
- **計数値の管理図**：`attrChart`。下側管理限界は 0、p は上限 1、np は上限 n で打ち切ります。異常判定ルールの領域は打ち切る前の σ（`sigma`）で決めます
- **不良率の比較**：`propCI`（Clopper-Pearson）、`twoProp`（z 検定・Fisher・Newcombe の差の区間・期待度数の最小）、`propChi2`（2×k の χ²）。画面では期待度数がすべて 5 以上なら z 検定、そうでなければ Fisher の正確検定で判定します
- **必要データ数**：`requiredN`。Bissell の下限は n とともに単調に増えるので、二分法で最小の n を求めます
- **xlsx の書き出し**：無圧縮 ZIP の最小構成（インライン文字列、1 行目を太字・固定）

## ツールの使い方

### `tools/screenshots.py`

- README 用のスクリーンショットを撮り直す（docs/screenshots/ に保存。英語版の en-*.png も撮る）
- Python 3.11 以上。スクリプトが一時的な HTTP サーバーを自分で立ててページを開くので、別のウィンドウで `http.server` を起動しなくてよい

```
pip install playwright && python -m playwright install chromium
npm pack @fontsource/biz-udpgothic @fontsource/ibm-plex-mono  → 展開した 2 つのフォルダを 1 つのフォルダ（FONT_DIR）に置く
python tools/screenshots.py FONT_DIR
```

- 画面と同じ字体（BIZ UDPGothic・IBM Plex Mono）で撮るため、Google Fonts への要求を FONT_DIR のフォントで返し、読み込めたことを確かめてから撮る（読めていなければ止まる）
- ファイルの先頭（サーバー・字体の差し替え）は QC Workbench の全ツールで共通。qc-workbench-new-tool の `references/images.md` にそろえる

### `tools/make_og.py`

- SNS 共有用の画像 og.png（1200×630）を作る。英語版の og-en.png は `python tools/make_og.py --en`。ツール名・説明・札を変えたら作り直す
- Python 3.11 以上と Pillow（`pip install pillow`）。字体は BIZ UDPゴシック（Google Fonts の `BIZUDPGothic-Regular.ttf`・`BIZUDPGothic-Bold.ttf`）

```
python tools/make_og.py [TTF のフォルダ]   （省略時は C:\Windows\Fonts と ~/.fonts を探す）
```

- 直すのは上の「ツールごとに変えるところ」（名前・説明・札・右の図）だけ。下の共通部分は qc-workbench-new-tool の `references/images.md`（見本は cpk-calc）と同じに保つ

## コードの根拠（規格・資料）

コードの各所が依っている規格・表・資料です。`` の中は、その根拠を使っている宣言です。

### `js/app.js`

- `function decodeText(buf) {`：CSV の文字コード：UTF-8 として不正なら Shift_JIS とみなす

### `js/stats.js`

- `const FACTORS = {`：工程能力指数（AIAG SPC マニュアルの定義）
- `const FACTORS = {`：管理図係数（AIAG / ASTM E2587）。n: [A2, A3, D3, D4, B3, B4, c4, d2]
- `const RULES = {`：管理図の異常判定ルール（JIS Z 9020-2 / ISO 7870-2 の 8 つのルール。Nelson のルールと同じ）

### `js/xlsx.js`

- `function readCsv(text) {`：RFC 4180 形式（引用符・改行を含むセルに対応）。区切りはカンマかタブを自動判定
