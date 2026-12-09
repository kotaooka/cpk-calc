# Guide

This guide explains what each statistic and chart in the tool means, how it is calculated, how to read the charts, and how to use the results in practice.  
Working through the sections in order gives you what you need to understand the state of a process and improve it.

---

## 1. Basic statistics and the shape of the distribution

### 1.1 Mean and standard deviation
- **Mean**:  
  The central value of the whole process, used as a representative value.
- **Standard deviation**:  
  How far the data points are from the mean, expressed as a number. It shows the variation of the process.  
  The smaller the standard deviation, the more closely the data cluster around the mean.

### 1.2 Kurtosis and skewness
- **Skewness**:  
  Measures how symmetric the distribution is.  
  - |skewness| < 0.5: nearly symmetric  
  - 0.5 ≤ |skewness| < 1.0: moderately skewed  
  - |skewness| ≥ 1.0: clearly skewed
- **Kurtosis**:  
  Shows how sharp the peak is and how heavy the tails are (how readily outliers occur). For excess kurtosis, the normal distribution is 0.  
  - −0.5 to 0.5: close to normal  
  - 0.5 to 1 or −0.5 to −1: somewhat peaked or flat  
  - |kurtosis| > 1: very heavy tails or a flat peak; outliers have a large effect

These basic statistics are the starting point when you check the normality of the data with the histogram and Q-Q plot.

---

## 2. How to read the charts

### 2.1 Histogram
- **Purpose**:  
  Shows at a glance how the data are distributed, where they cluster, and whether there are outliers.
- **How to read it**:  
  - Horizontal axis: ranges of measured values  
  - Vertical axis: number of values in each range (frequency)
- **What to look for**:  
  - Where the data are concentrated  
  - Whether there are two or more peaks (bimodal)  
  - Whether a long right or left tail shows an asymmetric distribution
- **Capability histogram**:  
  The tool's histogram shows the specification limits (USL, LSL) and two normal curves drawn from the mean and σ. The solid curve uses the σ of all the data (matching Pp and Ppk); the dashed curve uses the within-subgroup σ (matching Cp and Cpk). When the two widths differ a lot, the variation between subgroups is large.

### 2.2 Q-Q plot
- **Purpose**:  
  Checks visually whether the data follow a normal distribution.
- **How to read it**:  
  The theoretical quantiles of the normal distribution are plotted against the measured quantiles. Ideally the points lie on a straight line.
- **What to look for**:  
  Points far from the line show a departure from normality (and may point to outliers).

### 2.3 Probability density
- **Purpose**:  
  Compares the normal curve with the data and shows where the mean and ±3σ lie.
- **How to read it**:  
  - Check the shape of the curve, the position of the peak, and the spread of the tails  
  - Check where the specification limits (USL, LSL) fall and how much they overlap the curve
- **What to look for**:  
  The positions of the mean and ±3σ help you assess the risk of the process.

### 2.4 X-bar chart and I chart

#### X-bar chart
- **Purpose**:  
  Plots the subgroup means in time order to monitor the center and variation of the process.
- **How to read it**:  
  - Horizontal axis: subgroup number  
  - Vertical axis: subgroup mean  
  - The control limits come from the grand mean and the within-subgroup variation (using the A2 constant).
- **What to look for**:  
  - Whether nearly all points are within the control limits  
  - Whether there are runs on one side or sudden changes

#### I chart (individuals chart)
- **Purpose**:  
  Plots each measured value as is to follow process variation as it happens.
- **How to read it**:  
  - Horizontal axis: order in which the data were taken  
  - Vertical axis: each measured value  
  - It is read together with the variation between neighboring points (the moving range, MR chart).
- **What to look for**:  
  - Whether outliers or sudden changes appear  
  - It suits real-time monitoring but is sensitive to outliers

### 2.5 R chart / MR chart
- **Purpose**:  
  Evaluates the variation within the process from the range of each subgroup or the moving range of neighboring points.
- **How to read it**:  
  - Horizontal axis: subgroup number or observation order  
  - Vertical axis: range of each subgroup or moving range
- **What to look for**:  
  If the ranges fluctuate a lot or there are sudden jumps, suspect an unstable process.

### 2.6 s chart
- **Purpose**:  
  Plots the standard deviation of each subgroup to monitor changes in process variation.
- **How to read it**:  
  - Horizontal axis: subgroup number  
  - Vertical axis: standard deviation of each subgroup
- **What to look for**:  
  Compare with the control limits to see whether the variation is constant.  
  Large changes point to where the process can be improved.

### 2.7 Tests for special causes
Even inside the control limits, a pattern in the points can mean that a special cause is acting on the process. The tool applies the 8 tests of JIS Z 9020-2 (ISO 7870-2) to the X̄ chart and I chart. The R, MR, and s charts are checked only for points beyond the control limits (test 1).

The distance from the center line is measured in units of σ of the plotted statistic (one third of the distance to the control limit): within ±1σ is zone C, 1σ to 2σ is zone B, and 2σ to 3σ is zone A.

| Test | Pattern |
| --- | --- |
| 1 | 1 point beyond a control limit (outside zone A) |
| 2 | 9 points in a row on one side of the center line |
| 3 | 6 points in a row steadily increasing or decreasing |
| 4 | 14 points in a row alternating up and down |
| 5 | 2 of 3 points in a row in zone A or beyond (same side) |
| 6 | 4 of 5 points in a row in zone B or beyond (same side) |
| 7 | 15 points in a row in zone C (within ±1σ of the center line) |
| 8 | 8 points in a row outside zone C (either side of the center line) |

- On the chart, points that trip test 1 are red, and the point that completes any other test (the last point of the pattern) is orange. The tests that fired and the range of points are listed
- The more tests you use, the more often a false alarm occurs (a type I error). Treat a fired test as a reason to investigate the cause on the shop floor

---

## 3. Capability indices (Cp, Cpk, Pp, Ppk) and the defect rate

### 3.1 Cp and Cpk versus Pp and Ppk (a different σ)
Following the definitions of the AIAG SPC manual, the tool separates the four indices by how σ is estimated.

- **Cp / Cpk (process capability indices)**: computed with the **within-subgroup σ, σ (within)**. They reflect only the short-term variation within subgroups: the capability the process inherently has.  
  - Subgroup size 2 or more: σ (within) = R̄ / d2 (R̄ is the average subgroup range)  
  - Subgroup size 1: σ (within) = MR̄ / d2 (average moving range of two neighboring points, d2 = 1.128)  
- **Pp / Ppk (process performance indices)**: computed with the **standard deviation s of all the data**. They include mean shifts and drift between subgroups: the variation of the product actually made.
```
Cp  = (USL - LSL) / (6 × σ(within))
Cpk = min(USL - mean, mean - LSL) / (3 × σ(within))
Pp  = (USL - LSL) / (6 × s)
Ppk = min(USL - mean, mean - LSL) / (3 × s)
```
- **One-sided specification**: Cp and Pp are not defined and are shown as "―". Cpk and Ppk show the value for the side that has a limit (CPU = (USL - mean) / 3σ, CPL = (mean - LSL) / 3σ).
- **Interpretation**: when the process is in statistical control, Cpk ≈ Ppk. **If Cpk is clearly larger than Ppk, the variation between subgroups (mean shifts or drift) is large and the process is not in control.** Cpk then overstates the actual product quality, so look for the cause in the control charts (the log shows a warning when Cpk / Ppk > 1.33).
- A Cpk (Ppk) of 1.33 or more is generally regarded as a capable process.

### 3.2 Assumptions and cautions
- **σ (within) assumes the data are in measurement (production) order.** Subgroups are formed from the beginning in groups of the subgroup size, and a leftover partial subgroup at the end is not used for σ (within). For data whose order has no meaning (for example, a random collection of samples), Cp/Cpk have no meaning; use Pp/Ppk instead.
- With few subgroups, the estimate of σ (within) is unstable. About 25 subgroups (about 25 moving ranges for individuals) is typical for a capability study, and the log shows a warning when there are fewer.
- **Confidence intervals are shown for Pp and Ppk** (Pp: chi-square distribution; Ppk: Bissell's approximation; both assume s is the sample standard deviation of n values). σ (within) from R̄/d2 has different degrees of freedom, so no confidence intervals are shown for Cp/Cpk.
- If you choose "Population (n)" for the overall standard deviation, the denominator of s is n instead of n − 1 (this affects only Pp/Ppk).

### 3.3 Defect rate formulas
- **Two-sided specification with Cp = Cpk = 1 (mean at the center of the specification)**  
  For a normal distribution, about 99.73 % of the data fall within ±3σ of the mean, so the defect rate is 
  `defect rate = 2 × (1 - Φ(3)) ≈ 0.27 %`  
  Φ(3) is the cumulative probability of the standard normal distribution up to 3 (≈ 0.99865).

- **One-sided specification with CPU (CPL) = 1**
  - **CPU formula (upper limit only)**  
  `CPU = (USL - mean) / (3 × σ)`  
  - The defect rate is then  
  `defect rate = 1 - Φ(3) ≈ 0.135 %`  

### 3.4 Expected nonconforming (ppm) and observed out-of-spec values
- **Expected nonconforming**: assuming the data follow a normal distribution, the share outside the specification is computed from the mean and σ in parts per million (ppm), with the percentage alongside (1 % = 10,000 ppm; % to 3 significant digits).  
  `upper = 1 - Φ((USL - mean) / σ)`, `lower = Φ((LSL - mean) / σ)`  
  The value using σ (within) (within, matching Cpk) and the value using the σ of all the data (overall, matching Ppk) are shown side by side. The overall value is closer to the defects you will actually see
- **Out of spec (observed)**: the number of values in the data that actually fall outside the specification, and their share (ppm and %)
- For non-normal data, the expected nonconforming rate can be far off. Check the Shapiro-Wilk p-value and the Q-Q plot

### 3.5 Rating thresholds
- In the analysis options you can choose the value used for rating (Cpk, Ppk, or the lower 95 % confidence bound of Ppk) and the thresholds for ◎, ○, and △. The defaults are ◎ 1.67, ○ 1.33, and △ 1.00
- With little data, the estimates of Cpk and Ppk vary a lot. Rating by the lower 95 % confidence bound of Ppk avoids overestimating capability because of a small sample (with n = 30 and Ppk = 1.33, the lower bound is about 0.97)


### 3.6 Required sample size
- The estimate of Ppk varies more with less data. The tool works backward to show how many values are needed for the lower 95 % confidence bound of Ppk (Bissell's approximation) to reach the threshold
- In the results, assuming the current Ppk continues, the tool shows the number needed for the "○ Good" threshold (1.33 by default). If the current Ppk is at or below the threshold, more data will not bring the lower bound up to it
- Before you start measuring, use "Required sample size" to plan from the expected Ppk and the value to demonstrate. To demonstrate 1.33 with a 95 % confidence interval, you need about 51 values if the expected Ppk is 1.67, 20 if it is 2.00, and 166 if it is 1.50
- Cp and Cpk use σ (within) (R̄ / d2), whose degrees of freedom are handled differently, so this calculation is for Ppk

---

## 4. Subgroup size and the A2 constant

### 4.1 What the A2 constant does
- The **A2 constant** sets the control limits of the X-bar chart from the average subgroup range.  
  The control limits are:
  `control limits = grand mean ± (A2 × average subgroup range)`  
### 4.2 Subgroup size and A2

| Subgroup size | A2  |
| ------------- | ------- |
| 2             | 1.88    |
| 3             | 1.023   |
| 4             | 0.729   |
| 5             | 0.577   |
| 6             | 0.483   |
| 7             | 0.419   |
| 8             | 0.373   |
| 9             | 0.337   |
| 10            | 0.308   |

### 4.3 Notes
- **Small subgroups (for example, size 2 to 3)**:  
  The variation within each group has a large effect, so A2 is larger and the control limits are wider.
- **Large subgroups (for example, size 5 or more)**:  
  Subgroup means are more stable, so A2 is smaller and the control limits are narrower.
- **In practice**:  
  Choosing a suitable subgroup size is important both to avoid false alarms and to catch real process changes.

### 4.4 Subgroups from the values in a column
- If you choose a lot number or date column in "Subgroups", data with the same value form one subgroup (in order of first appearance)
- When subgroup sizes differ, σ (within) is the average of R / d2(n) over the subgroups, and the control limits are calculated from each subgroup's size (they look like steps on the chart). When the sizes are equal, the results are the same as the usual R̄ / d2 and the A2, D3, D4, B3, B4 calculations
- Only subgroups of size 2 to 10, which have constants in the table, are used. Subgroups of size 1 or 11 and above are left out of σ (within) and the control charts, and their number is shown in the log (they are still included in Pp and Ppk)

---

## 5. t-test / F-test

### About the t-test

The **t-test** decides whether a difference in means between two groups is just chance or a real difference (a change in or a problem with the process).  
In quality control it is used, for example, for the change in measurements before and after a process change, or to compare the means of two production lines.

- **Paired t-test**  
Used to compare data measured on the same items (for example, measurements of the same process before and after an improvement).  
The values form pairs, and the test checks whether the differences within pairs are statistically significant against the null hypothesis that the difference is 0.

- **Independent t-test**  
Compares the means of different groups, for example the mean dimension of parts made on two machines.  
The independent t-test assumes equal variances (spread) in the groups. If the variances cannot be considered equal, use the test that does not assume equal variances (Welch's t-test).

- **Significance level and what a test means**  
Before testing, set a significance level (commonly 0.05). It is the risk you accept of concluding there is a difference when the null hypothesis is actually true.  
- **Null hypothesis (H₀)**: for example, "the two means are equal" or "the variances are equal".  
- **Alternative hypothesis (H₁)**: the opposite claim, such as "the means actually differ" or "the variances differ".  
The t-test computes a t value and its p-value; if the p-value is below the significance level, the null hypothesis is rejected and the difference is judged statistically significant.

- **Difference in means versus difference in variances**  
The t-test mainly evaluates the difference in means, that is, whether the center of the process has moved. Variances (spread) are compared with the F-test, which you can evaluate separately to check the stability of the process.

### About the F-test

The **F-test** checks whether two groups differ in variance, that is, whether their spread differs.  
In quality control a stable process needs small variation within the process. For example, large variation within a line suggests that the process needs improvement.

- **Null hypothesis (H₀)**: the two variances are equal  
- **Alternative hypothesis (H₁)**: the variances differ significantly  
The F-test compares the ratio of the two variances with the F distribution to decide whether the null hypothesis can be rejected. A very large or very small ratio is regarded as a significant difference in spread.

**Choosing a test**  
- **Type of data**  
Use the paired t-test for paired data (before and after on the same items) and the independent t-test to compare different groups.  
- **Check the variances**  
For an independent t-test, first use the F-test to check whether the variances are equal; if they are, use the standard t-test, otherwise Welch's t-test.  
- **Set the significance level**  
0.05 (5 %) is commonly used. A p-value below it means the observed difference cannot be explained by chance alone.

Using these test results to decide whether to improve a process and how to set specification controls is very important in quality control.

---

## 6. Correlation coefficient / coefficient of determination

### 6.1 Correlation coefficient
  - Expresses the strength and direction (positive or negative) of the relationship between two numeric variables.  
  - **Range:** -1 to +1  
    - **Near +1:** as one increases, the other also increases (positive correlation)  
    - **Near -1:** as one increases, the other decreases (negative correlation)  
    - **Near 0:** no clear linear relationship

### 6.2 Coefficient of determination
  - In regression, shows how much of the variation in the data is explained by the explanatory variable.  
  - **Usually:** the square of the correlation coefficient (r²)  
  - **Range:** 0 to 1  
    - **Near 0:** the model explains almost none of the variation  
    - **Near 1:** the model explains almost all of the variation

---

## 7. Attribute control charts (p, np, u, c)

The Attributes tab draws control charts for **counted data**, such as the number of defectives or defects. The data have one row per group (lot, day, etc.) with the number of defectives (defects) and the number inspected (number of units).

| Chart | Plotted value | Center line | Control limits |
|---|---|---|---|
| p (proportion defective) | pᵢ = defectives ÷ number inspected nᵢ | p̄ = Σ defectives ÷ Σ nᵢ | p̄ ± 3√(p̄(1 − p̄) / nᵢ) |
| np (number of defectives) | defectives | n·p̄ | n·p̄ ± 3√(n·p̄(1 − p̄)) |
| u (defects per unit) | uᵢ = defects ÷ number of units nᵢ | ū = Σ defects ÷ Σ nᵢ | ū ± 3√(ū / nᵢ) |
| c (number of defects) | defects | c̄ = mean number of defects | c̄ ± 3√c̄ |

- The number of defectives is taken to follow a **binomial distribution** and the number of defects a **Poisson distribution**; the control limits are 3 times their standard deviation
- On the p and u charts the number inspected (number of units) may differ between groups, and the control limits change from group to group (wider for groups with fewer items inspected). Use the np and c charts when the number inspected (the inspected amount) is constant
- A negative lower control limit is set to 0. In those groups, a drop in defectives (an improvement) cannot show up as a point beyond the limit
- The tests for special causes are the same 8 tests of JIS Z 9020-2 as for variables charts, with the zones based on σ before the limits are cut off. When the average number of defectives (n·p̄, or the average number of defects) is below 5, the distribution is skewed and tests that assume a normal distribution fit poorly, so the tool shows a warning

## 8. Comparing proportions defective (tests for proportions)

From the number inspected and number of defectives in each group, the tool tests whether the proportions defective differ. Use it to compare before and after a change, or between suppliers or lines.

### 8.1 Confidence interval for each group

Computed with the **Clopper-Pearson method** (exact method). It uses the binomial distribution directly, so the coverage stays at or above the confidence level even with 0 defectives or a small number inspected. For x defectives out of n and confidence level 1 − α, the lower limit is B⁻¹(α/2; x, n − x + 1) and the upper limit is B⁻¹(1 − α/2; x + 1, n − x) (B⁻¹ is the quantile of the beta distribution).

### 8.2 Comparing two groups

- **z-test (normal approximation)**: using the pooled proportion p̄ = (x₁ + x₂) / (n₁ + n₂), z = (p₁ − p₂) / √(p̄(1 − p̄)(1/n₁ + 1/n₂)) is evaluated against the standard normal distribution (two-sided). This is the textbook test for the difference between two proportions defective. z² equals the χ² value of the χ² test for the 2×2 table (without continuity correction)
- **Fisher's exact test**: computes the p-value from the hypergeometric distribution with the row and column totals fixed, without approximation (two-sided: sums the probabilities of all tables no more likely than the observed one)
- **Test used for the result**: if all expected counts in the 2×2 table are 5 or more, the z-test decides; if any cell is below 5, Fisher's exact test decides. The other is shown for reference
- **Confidence interval for the difference**: computed with Newcombe's method (combining the Wilson score intervals of the two groups). It is more accurate than the simple normal approximation (p₁ − p₂ ± z·SE) when the proportion is near 0 or the number inspected is small

### 8.3 Comparing three or more groups

A **χ² test** on the 2 × k contingency table (no continuity correction, k − 1 degrees of freedom) checks whether the proportion defective is the same in all groups. A significant result only tells you that some group differs. If you then compare groups two at a time, keep in mind that the more comparisons you make, the easier it is to mistake a chance difference for a real one. Expected counts below 5 make the approximation poor, so the tool shows a warning.

## 9. Detecting and handling outliers in measurement data

Outliers in measurement data may reflect a chance error in the process, a measuring instrument problem, or a real change in the process. Handle them with the following points in mind.

- **Detecting outliers**:  
- Use visual methods such as the histogram, Q-Q plot, and box plot to find values far from the rest.  
- Identify outliers objectively with statistical methods such as Grubbs' test, Dixon's test, Chauvenet's criterion, or the IQR (interquartile range).

- **Handling them**:  
- Do not remove them automatically. First check the measurement conditions and the state of the process for those values.  
- Remove or correct a value only when calibration of the instrument, a review of the procedure, or resampling shows it was a measurement error.  
- If an outlier shows a problem with the process itself, do not simply remove it; record it as a sign that the process needs improvement and include it in the evaluation.

- **Caution**:  
Removing or correcting outliers has a large effect on capability indices such as Cpk and Ppk, so combine statistical tests with checks on the shop floor and proceed carefully. Where appropriate, consider re-evaluating with robust statistics (median, MAD, etc.).

---

## 10. Practical notes and summary

- **Check normality**  
Cp/Cpk/Pp/Ppk assume the data are normally distributed, so check normality carefully with the histogram, Q-Q plot, and probability density.

- **Collect enough data**  
With few data, the statistics are unstable, so it is important to have enough data. Small samples can lead to wrong decisions.

- **Balance between centering and spread**  
Cpk evaluates not only the center (mean) of the process but also its spread (standard deviation). If the mean is off the center of the specification or the spread is large, the need for improvement grows.

- **Evaluate test results as a whole**  
Do not rely on a single t-test or F-test result; evaluate it together with the charts and other statistics. Even if a test is significant, whether to change the process should be decided with the situation on the shop floor in mind.

- **Use the control charts together**  
Using the X-bar, I, R/MR, and s charts together lets you detect problems early and find what to improve, from both the center and the spread of the process.

- **Compare Cpk and Ppk**:  
When the process is in control in the short term, Cpk and Ppk nearly agree. With process instability or a center shift, Ppk tends to be lower than Cpk and reflects long-term product quality more accurately.

- **Handle outliers carefully**:  
Detecting and handling outliers gives important clues for capability evaluation and process improvement. Combine statistical tests with checks on the shop floor and judge carefully.


### Summary
- **Master the basics**:  
Understanding basic statistics such as the mean, standard deviation, kurtosis, and skewness, and using them to grasp the distribution and normality of the data, is the foundation of quality control.

- **See the process in charts**:  
Use the histogram, Q-Q plot, probability density, and control charts to evaluate real process data visually and find the state of the process and potential problems early.

- **Support decisions with tests**:  
Use the t-test and F-test to check whether differences in means or variances between groups are statistically significant.  
- Use the paired t-test to compare the same items before and after, and the independent t-test to compare different groups, and always check the assumptions (such as equal variances) first.  
- Set a suitable significance level (usually 0.05) and examine the null hypothesis with the p-value to show the case for process improvement in numbers.

- **Judge the whole picture**:  
Rather than judging each test result or chart on its own, interpret the trends, spread, and unusual points in the process data as a whole, and use them to decide on practical improvements and better quality.
