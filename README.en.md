<div align="center">

<img src="icons/icon-512.png" width="112" alt="">

<h1>Process Capability Analysis (cpk-calc)</h1>

<p><b>A web tool that computes Cp, Cpk, Pp, Ppk, control charts, histograms and more from measurement data in Excel.</b><br>
It also runs <b>F-tests, t-tests and correlation</b> on two samples.</p>

<p>
<a href="https://kotaooka.github.io/cpk-calc/en/"><b>Open the web app</b></a> ·
<a href="https://kotaooka.github.io/qc-workbench/en/"><b>QC Workbench</b></a> ·
<a href="#features"><b>Features</b></a> ·
<a href="#verification"><b>Verification</b></a> ·
<a href="README.md" lang="ja"><b>日本語</b></a>
</p>

<p>
<a href="https://github.com/kotaooka/cpk-calc/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/kotaooka/cpk-calc/test.yml?branch=main&style=flat&label=tests" alt="tests"></a>
<img src="https://img.shields.io/badge/PWA-offline-1d5c96?style=flat" alt="PWA offline">
<a href="LICENSE"><img src="https://img.shields.io/github/license/kotaooka/cpk-calc?style=flat&color=1d5c96" alt="License"></a>
</p>

<p>
<img src="docs/screenshots/en-capability.png" width="800" alt="Process capability results">
</p>

</div>

- No installation needed: open it in your browser.
- **Your data and files never leave this device.** All calculations run in your browser.
- The fonts (BIZ UDPGothic, IBM Plex Mono) are loaded from Google Fonts, so opening the page connects to Google's servers.
- Your inputs are saved in this browser and restored the next time you open it.
- Once opened, it **works offline**. You can also add it to your phone or PC as an app.

<p>
<img src="docs/screenshots/en-input.png" width="560" alt="Entering data on screen">
<img src="docs/screenshots/en-mobile.png" width="220" alt="Phone screen (dark)">
</p>

## Features

### Process capability

1. **Load the data**: drag in or choose an Excel (.xlsx) or CSV file. **You can also paste a range copied in Excel by pressing Ctrl+V on the page.** **Switch to "Enter on screen" to type measured values into a table** (they are saved automatically in this browser). "Try sample data" shows how it works
2. **Choose characteristics and enter specification limits**: choose columns (or rows) and enter the limits. **Type the tolerance as written on the drawing, such as `10 +0.1/-0.05`, `φ10±0.02` or `≦0.05`, and the upper and lower specification limits are filled in.** You can also enter the limits directly. For a one-sided specification, leave the unused limit blank. If the sheet has rows named `USL` and `LSL` (or `Upper limit`, `Lower limit`, or the Japanese equivalents), they are read as the limits
3. **Analyze**: a summary table and, for each characteristic, statistics and charts are shown

| Output | Contents |
|---|---|
| Capability indices | Cp, Cpk (within-subgroup variation), Pp, Ppk (overall variation), CPU, CPL, 95 % confidence intervals of Pp and Ppk |
| Nonconforming | Expected nonconforming in ppm and % (within and overall, upper and lower), and the observed count out of spec |
| Statistics | n, max, min, mean, σ (within), σ (overall), skewness, kurtosis, Shapiro-Wilk p-value |
| Charts | Capability histogram (with within and overall normal curves and specification limits), Q-Q plot, probability density, X̄-R and s control charts, I-MR control chart |
| Required sample size | The sample size needed to bring the lower 95 % confidence bound of Ppk up to the "○ Good" threshold if Ppk stays as it is. It can also plan before you start measuring |
| Control chart tests | The 8 tests for special causes in JIS Z 9020-2 (ISO 7870-2), showing the points and ranges that triggered them |
| Save | Results as an Excel file (capability, log and settings sheets), print or PDF (one page per characteristic), charts as PNG, settings as JSON |

- **Subgroups** can be consecutive groups of n, or **split by the values in a lot number or date column**. Subgroup sizes may differ; the control limits then vary with each subgroup's size
- **Rating** can use Cpk, Ppk or the lower 95 % confidence bound of Ppk, and the thresholds (default ◎ 1.67 / ○ 1.33 / △ 1.00) can be changed

### Two-sample tests and correlation

Choose two columns (or rows) to run an F-test (comparing variances), a t-test (paired, independent with equal variances, or Welch) and the correlation coefficient with a regression line. It can also draw the t and F distributions, overlaid normal distributions and a scatter plot.

![Test results](docs/screenshots/en-test.png)

### Attribute control charts and comparing proportions defective

The "Attributes" tab computes two things.

- **Attribute control charts**: choose the columns for the number of defectives (defects) and the number inspected (units) per group to draw **p, np, u and c charts**. When the number inspected differs between groups, p and u charts use limits for each group. Points are checked with the 8 tests in JIS Z 9020-2 (ISO 7870-2), and the results can be saved to Excel
- **Comparing proportions defective**: enter the number inspected and the number of defectives for each group (pasting from Excel works). It shows each group's proportion defective with its confidence interval (Clopper-Pearson). For two groups it runs the **z-test and Fisher's exact test** with a confidence interval for the difference (Newcombe's method); for three or more groups it uses the **χ² test**. No data file is needed

![p chart](docs/screenshots/en-attr.png)

![Comparing proportions defective](docs/screenshots/en-prop.png)

## Calculation definitions

- **Cp and Cpk** use the within-subgroup σ (within). For subgroup size 2 or more it is R̄/d2; for size 1 it is MR̄/d2 (d2 = 1.128)
- **Pp and Ppk** use the standard deviation s of all the data
- For a one-sided specification, Cp and Pp are not computed, and Cpk and Ppk show the value for the side with a limit (CPU or CPL)
- σ (within) **assumes the data are in measurement (production) order**. If the order has no meaning, look at Pp and Ppk

The definitions follow the AIAG SPC manual. For details, see the "Guide" tab in the tool.

## Notes on use

- **The old .xls format cannot be read.** Save the file as .xlsx in Excel first
- The tool reads cell values on each sheet. For formulas it uses the results Excel saved. Dates are kept as Excel's internal numbers (serial values)
- CSV files can be UTF-8 or Shift_JIS
- Use the results as input to your own judgment
- The English version uses the same tables and calculations as the Japanese version. The tests for special causes follow JIS Z 9020-2 (ISO 7870-2), and the control chart factors follow the AIAG SPC manual
- Row and column names in your files are read the same way in both versions. The `USL` and `LSL` rows can also be named with the Japanese words the Japanese version accepts

## Verification

The statistics are implemented without external libraries, and tests compare them with values from scipy and pandas (run by GitHub Actions on every push).

- Probabilities and quantiles of the normal, t, F and chi-square distributions, the Shapiro-Wilk test, skewness and kurtosis, F-test, the three t-tests and correlation
- Capability indices (subgroup sizes 1 to 10 × two-sided, upper and lower × both ways of computing the standard deviation)
- The control chart factor d2, recomputed by numerical integration
- Attribute control charts (center lines and control limits of p, np, u and c), confidence intervals for proportions (Clopper-Pearson and Wilson), the z-test, Fisher's exact test, Newcombe's interval for the difference, and the χ² test for k groups
- Reading Excel (every cell compared with the values openpyxl reads) and writing it (checked that openpyxl can read the file)
- The English version is checked against the Japanese version with the same inputs, to confirm every number matches (`tools/check-en.js`)

### Checks against published examples and certified values

The checks above compare with values computed separately. The tool is also checked against values with published answers (`tests/published.js`, run on every push). All sources are public material from the US National Institute of Standards and Technology (NIST).

| Calculation | Source | Result |
|---|---|---|
| Mean and standard deviation (the s used for Pp and Ppk) | 7 univariate datasets from [NIST StRD](https://www.nist.gov/itl/products-and-services/statistical-reference-datasets) (PiDigits, Mavro, Michelso, NumAcc1 to 4; up to 5,000 points) | Mean matches to 14 or more digits, standard deviation to 8 to 15 digits |
| Capability indices | Worked example in [e-Handbook 6.1.6](https://www.itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm) (USL 20, LSL 8, mean 16, standard deviation 2) | Matches Cp 1.0, Cpk 0.6667, Cpu 0.6667, Cpl 1.3333 |
| X̄-R chart factors A2, D3, D4 | Factor table in [e-Handbook 6.3.2.1](https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc321.htm) (n = 2 to 10) | 25 of 27 match. Only D4 for n = 3 and 5 differs by 0.001 (see below) |
| I-MR chart | Worked example in [e-Handbook 6.3.2.2](https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc322.htm) (flow rate, 10 batches) | Matches the moving ranges, x̄ 50.81, MR̄ 1.8778, UCL 55.8041, LCL 45.8159 |
| c chart | Worked example in [e-Handbook 6.3.3.1](https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc331.htm) (defects on 25 wafers) | Matches c̄ 16, UCL 28, LCL 4 |

- About 15 matching digits is the limit of double-precision arithmetic. The 8 to 9 digits for the standard deviation (NumAcc3 and 4) are the ceiling set by rounding when values such as 10000000.2 are read in, and the tool matches up to that ceiling. This many digits never matters for real measurements
- **The D4 difference**: the tool uses the AIAG SPC manual values, 2.574 for n = 3 and 2.114 for n = 5. The NIST table has 2.575 and 2.115. The exact values (1 + 3d3/d2) are 2.574591… and 2.114499…, so rounded to 4 digits, NIST's 2.575 is correct for n = 3 and AIAG's 2.114 for n = 5. Each table is off in the fourth digit in one place. Either value changes the upper control limit of the R chart by only 0.04 to 0.05 %, so the tool keeps the AIAG values
- The e-Handbook 6.1.6 example gives only the mean and standard deviation, so the check enters two points with mean 16 and standard deviation 2 and uses the overall indices (Pp and Ppk)

## For developers

The file layout, tests and release steps are in [docs/development.md](docs/development.md) (in Japanese).

## License

[MIT License](LICENSE)
