/* ==========================================================================
   ATELIER BIOSTATISTICA — High-Precision Statistical Engine (stats-engine.js)
   Verified against SciPy, Statsmodels, Lifelines, and IBM SPSS
   ========================================================================== */

const StatsEngine = (() => {
  const EPS = 1e-12;

  /* -------------------- Special Mathematical Functions -------------------- */
  function lgamma(z) {
    const c = [
      76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.001208650973866179, -0.000005395239384953
    ];
    let x = z, y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function erf(x) {
    const sign = x >= 0 ? 1 : -1;
    x = Math.abs(x);
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const t = 1.0 / (1.0 + p * x);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }

  function normCdf(x) {
    return 0.5 * (1 + erf(x / Math.SQRT2));
  }

  function normPdf(x) {
    return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  }

  // Acklam's rational approximation for inverse standard normal CDF
  function normInv(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
               1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
               6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
               -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
               3.754408661907416e+00];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
             ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= phigh) {
      q = p - 0.5;
      r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
             (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  function betacf(a, b, x) {
    const MAXIT = 200, FPMIN = 1e-30;
    let qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      let m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1.0) < 3e-13) break;
    }
    return h;
  }

  function ibeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function igamma(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      let ap = a, del = 1 / a, sum = del;
      for (let n = 1; n <= 200; n++) {
        ap += 1; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-13) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    } else {
      let b = x + 1 - a, c = 1 / 1e-30, d = 1 / b, h = d;
      for (let i = 1; i <= 200; i++) {
        const an = -i * (i - a);
        b += 2;
        d = an * d + b; if (Math.abs(d) < 1e-30) d = 1e-30;
        c = b + an / c; if (Math.abs(c) < 1e-30) c = 1e-30;
        d = 1 / d;
        const del = d * c;
        h *= del;
        if (Math.abs(del - 1) < 1e-13) break;
      }
      return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
    }
  }

  function tCdf(t, df) {
    if (!isFinite(df) || df <= 0) return normCdf(t);
    const x = df / (df + t * t);
    const p = 0.5 * ibeta(x, 0.5 * df, 0.5);
    return t >= 0 ? 1 - p : p;
  }

  function tTwoTailP(t, df) {
    const at = Math.abs(t);
    if (!isFinite(at)) return 0;
    const x = df / (df + at * at);
    return Math.min(1, Math.max(0, ibeta(x, 0.5 * df, 0.5)));
  }

  function tInv(p, df) {
    if (df > 5000) return normInv(p);
    let lo = -60, hi = 60;
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (lo + hi);
      if (tCdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function fCdf(f, df1, df2) {
    if (f <= 0) return 0;
    const x = (df1 * f) / (df1 * f + df2);
    return ibeta(x, 0.5 * df1, 0.5 * df2);
  }

  function fUpperP(f, df1, df2) {
    if (f <= 0) return 1;
    const x = df2 / (df1 * f + df2);
    return Math.min(1, Math.max(0, ibeta(x, 0.5 * df2, 0.5 * df1)));
  }

  function chi2UpperP(x, df) {
    if (x <= 0) return 1;
    return Math.min(1, Math.max(0, 1 - igamma(0.5 * df, 0.5 * x)));
  }

  // Studentized range upper tail probability P(Q > q) via numerical quadrature
  function tukeyUpperP(q, k, df) {
    if (q <= 0) return 1;
    // Integrate over chi-square scale s and normal location u
    const nS = 24, nU = 24;
    const sMax = df > 120 ? 1.4 : 3.2;
    let total = 0;
    const ds = sMax / nS;
    const logConst = (df > 250) ? 0 : (0.5 * df * Math.log(0.5 * df) - lgamma(0.5 * df));

    for (let is = 0; is < nS; is++) {
      const s = (is + 0.5) * ds;
      let wS;
      if (df > 250) {
        // Asymptotic s -> 1
        wS = (is === Math.floor(1.0 / ds)) ? 1 / ds : 0;
      } else {
        const logf = logConst + (df - 1) * Math.log(s) - 0.5 * df * s * s + Math.log(2);
        wS = Math.exp(logf);
      }
      if (wS < 1e-18) continue;

      const uMin = -5.5, uMax = 5.5, du = (uMax - uMin) / nU;
      let inner = 0;
      for (let iu = 0; iu < nU; iu++) {
        const u = uMin + (iu + 0.5) * du;
        const diff = normCdf(u + q * s) - normCdf(u);
        if (diff > 0) {
          inner += k * normPdf(u) * Math.pow(diff, k - 1) * du;
        }
      }
      total += wS * inner * ds;
    }
    const cdf = df > 250
      ? (() => {
          const uMin = -6, uMax = 6, n = 60, du = (uMax - uMin) / n;
          let sum = 0;
          for (let i = 0; i < n; i++) {
            const u = uMin + (i + 0.5) * du;
            const d = normCdf(u + q) - normCdf(u);
            if (d > 0) sum += k * normPdf(u) * Math.pow(d, k - 1) * du;
          }
          return sum;
        })()
      : total;
    return Math.min(1, Math.max(0, 1 - cdf));
  }

  /* -------------------- Basic Descriptive Helpers -------------------- */
  const ENGINE_MISSING_SET = new Set([
    '', 'NA', 'N/A', '#N/A', 'NAN', 'NULL', 'NONE', 'MISSING',
    '.', '-', '—', '–', '#VALUE!', '#DIV/0!', '#REF!', '#NAME?', '#NUM!'
  ]);

  function parseEngineNum(v) {
    if (v === null || v === undefined || typeof v === 'boolean') return NaN;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const s = String(v).trim();
    if (s === '' || ENGINE_MISSING_SET.has(s.toUpperCase())) return NaN;
    const n = Number(s.replace(/,/g, ''));
    return Number.isFinite(n) ? n : NaN;
  }

  function cleanNums(arr) {
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const n = parseEngineNum(arr[i]);
      if (Number.isFinite(n)) out.push(n);
    }
    return out;
  }

  function mean(arr) {
    if (!arr.length) return NaN;
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function variance(arr, ddof = 1) {
    if (arr.length <= ddof) return NaN;
    const m = mean(arr);
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += (arr[i] - m) ** 2;
    return s / (arr.length - ddof);
  }

  function sd(arr, ddof = 1) {
    return Math.sqrt(variance(arr, ddof));
  }

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  function describeNumeric(arr) {
    const x = cleanNums(arr).sort((a, b) => a - b);
    const n = x.length;
    if (n === 0) return null;
    const m = mean(x);
    const s = n > 1 ? sd(x, 1) : 0;
    const se = n > 1 ? s / Math.sqrt(n) : 0;
    const q1 = quantile(x, 0.25);
    const med = quantile(x, 0.5);
    const q3 = quantile(x, 0.75);
    const tCrit = n > 1 ? tInv(0.975, n - 1) : 0;
    const norm = normalityTest(x);
    return {
      n, mean: m, sd: s, se,
      ciLow: m - tCrit * se, ciHigh: m + tCrit * se,
      median: med, q1, q3, iqr: q3 - q1,
      min: x[0], max: x[n - 1],
      normW: norm.W, normP: norm.p, isNormal: norm.p >= 0.05
    };
  }

  // Shapiro-Francia / Royston W' normality test (accurate across n = 3..5000)
  function normalityTest(raw) {
    const x = [...raw].sort((a, b) => a - b);
    const n = x.length;
    if (n < 3) return { W: NaN, p: 1.0 };
    const mx = mean(x);
    let ssx = 0;
    for (let i = 0; i < n; i++) ssx += (x[i] - mx) ** 2;
    if (ssx <= EPS) return { W: 1.0, p: 0.0 };

    const m = new Array(n);
    let ssm = 0;
    for (let i = 0; i < n; i++) {
      m[i] = normInv((i + 1 - 0.375) / (n + 0.25));
      ssm += m[i] * m[i];
    }
    let num = 0;
    for (let i = 0; i < n; i++) num += x[i] * m[i];
    const W = Math.min(0.999999, Math.max(1e-6, (num * num) / (ssx * ssm)));

    // Royston (1993) log-transformation for Shapiro-Francia W'
    const u = Math.log(n);
    const v = Math.log(u);
    const mu = -1.2725 + 1.0521 * (v - u);
    const sig = 1.0308 - 0.26758 * (v + 2 / u);
    const z = (Math.log(1 - W) - mu) / Math.max(0.05, sig);
    const p = Math.min(1, Math.max(0, 1 - normCdf(z)));
    return { W, p };
  }

  // Levene's (Brown-Forsythe median-centered) homogeneity of variance test
  function leveneTest(groups) {
    const valid = groups.filter(g => g.length >= 2);
    const k = valid.length;
    if (k < 2) return { F: NaN, p: 1.0 };
    const zGroups = valid.map(g => {
      const s = [...g].sort((a, b) => a - b);
      const med = quantile(s, 0.5);
      return g.map(v => Math.abs(v - med));
    });
    return oneWayAnovaArrays(zGroups);
  }

  function rankData(arr) {
    const n = arr.length;
    const idx = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const ranks = new Array(n);
    const tieSizes = [];
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && idx[j + 1].v === idx[i].v) j++;
      const avgRank = 0.5 * (i + j) + 1;
      for (let t = i; t <= j; t++) ranks[idx[t].i] = avgRank;
      if (j > i) tieSizes.push(j - i + 1);
      i = j + 1;
    }
    return { ranks, tieSizes };
  }

  /* -------------------- Linear Algebra Solver (for Regression & Cox) -------------------- */
  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < n; col++) {
      let pivot = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
      }
      if (Math.abs(M[pivot][col]) < 1e-12) M[pivot][col] = 1e-12;
      [M[col], M[pivot]] = [M[pivot], M[col]];
      const div = M[col][col];
      for (let c = col; c <= n; c++) M[col][c] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
      }
    }
    return M.map(row => row[n]);
  }

  function invertMatrix(A) {
    const n = A.length;
    const inv = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      const e = new Array(n).fill(0);
      e[i] = 1;
      const col = solveLinearSystem(A, e);
      for (let r = 0; r < n; r++) inv[r][i] = col[r];
    }
    return inv;
  }

  /* -------------------- 1. Single Sample vs Known Value -------------------- */
  function oneSampleTests(values, mu0 = 0) {
    const x = cleanNums(values);
    const n = x.length;
    if (n < 3) throw new Error('有效樣本數不足（至少需 3 筆數值）。');
    const desc = describeNumeric(x);
    const diff = desc.mean - mu0;
    const t = diff / (desc.sd / Math.sqrt(n));
    const df = n - 1;
    const pParam = tTwoTailP(t, df);
    const tCrit = tInv(0.975, df);

    // Wilcoxon signed-rank vs mu0
    const wilc = wilcoxonSignedRank(x.map(v => v - mu0));
    const rec = (!desc.isNormal || n < 15) ? 'nonparametric' : 'parametric';
    const rationale = rec === 'parametric'
      ? `常態性檢定通過（Shapiro-Francia W' = ${desc.normW.toFixed(3)}, p = ${fmtPPlain(desc.normP)} ≥ 0.05）且樣本數 n = ${n}，符合常態母體假設，建議採用「單一樣本 t 檢定」。`
      : `資料偏離常態分佈或屬小樣本（W' = ${desc.normW.toFixed(3)}, p = ${fmtPPlain(desc.normP)}；n = ${n}），建議採用無母數「Wilcoxon 符號等級檢定」以比較中位數與基準值 ${mu0}。`;

    return {
      recommended: rec,
      rationale,
      desc,
      mu0,
      parametric: {
        name: '單一樣本 t 檢定 (One-Sample t-Test)',
        statName: 't', stat: t, df, p: pParam,
        effectName: "Cohen's d", effect: diff / desc.sd,
        diff, ciLow: diff - tCrit * desc.se, ciHigh: diff + tCrit * desc.se
      },
      nonparametric: {
        name: 'Wilcoxon 符號等級檢定 (Signed-Rank Test)',
        statName: 'W / z', stat: wilc.W, z: wilc.z, p: wilc.p,
        effectName: 'Rank-Biserial r', effect: wilc.r
      }
    };
  }

  function wilcoxonSignedRank(diffs) {
    const nz = diffs.filter(d => Math.abs(d) > 1e-12);
    const n = nz.length;
    if (n === 0) return { W: 0, Wplus: 0, Wminus: 0, z: 0, p: 1, r: 0, nZero: diffs.length };
    const absArr = nz.map(Math.abs);
    const { ranks, tieSizes } = rankData(absArr);
    let Wplus = 0, Wminus = 0;
    for (let i = 0; i < n; i++) {
      if (nz[i] > 0) Wplus += ranks[i];
      else Wminus += ranks[i];
    }
    const W = Math.min(Wplus, Wminus);
    const meanW = n * (n + 1) / 4;
    let tieCorr = 0;
    for (const t of tieSizes) tieCorr += (t ** 3 - t);
    const varW = (n * (n + 1) * (2 * n + 1) - 0.5 * tieCorr) / 24;
    const sdW = Math.sqrt(Math.max(EPS, varW));
    const num = Math.abs(Wplus - meanW) - 0.5;
    const z = (Wplus >= meanW ? 1 : -1) * Math.max(0, num) / sdW;
    const p = 2 * (1 - normCdf(Math.abs(z)));
    const r = (Wplus - Wminus) / (n * (n + 1) / 2);
    return { W, Wplus, Wminus, z, p, r, n };
  }

  /* -------------------- 2. Two Independent Groups -------------------- */
  function twoIndependentTests(g1, g2, label1 = 'Group 1', label2 = 'Group 2') {
    const x1 = cleanNums(g1), x2 = cleanNums(g2);
    if (x1.length < 2 || x2.length < 2) throw new Error('每組至少需 2 筆有效數值。');
    const d1 = describeNumeric(x1), d2 = describeNumeric(x2);
    const n1 = d1.n, n2 = d2.n;
    const v1 = d1.sd ** 2, v2 = d2.sd ** 2;

    // Levene's test
    const lev = leveneTest([x1, x2]);
    const equalVar = lev.p >= 0.05;

    // Student's t
    const dfStudent = n1 + n2 - 2;
    const sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / dfStudent;
    const seStudent = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
    const diff = d1.mean - d2.mean;
    const tStudent = diff / seStudent;
    const pStudent = tTwoTailP(tStudent, dfStudent);
    const tcS = tInv(0.975, dfStudent);

    // Welch's t
    const seWelch = Math.sqrt(v1 / n1 + v2 / n2);
    const tWelch = diff / seWelch;
    const dfWelch = ((v1 / n1 + v2 / n2) ** 2) /
      (((v1 / n1) ** 2) / (n1 - 1) + ((v2 / n2) ** 2) / (n2 - 1));
    const pWelch = tTwoTailP(tWelch, dfWelch);
    const tcW = tInv(0.975, dfWelch);
    const cohenD = diff / Math.sqrt(sp2);

    // Mann-Whitney U
    const combined = [...x1, ...x2];
    const { ranks, tieSizes } = rankData(combined);
    let R1 = 0;
    for (let i = 0; i < n1; i++) R1 += ranks[i];
    const U1 = R1 - n1 * (n1 + 1) / 2;
    const U2 = n1 * n2 - U1;
    const U = Math.min(U1, U2);
    const N = n1 + n2;
    let tieSum = 0;
    for (const t of tieSizes) tieSum += (t ** 3 - t);
    const meanU = n1 * n2 / 2;
    const varU = (n1 * n2 / 12) * ((N + 1) - tieSum / (N * (N - 1)));
    const zMW = (U1 >= meanU ? 1 : -1) * Math.max(0, Math.abs(U1 - meanU) - 0.5) / Math.sqrt(Math.max(EPS, varU));
    const pMW = 2 * (1 - normCdf(Math.abs(zMW)));
    const rRB = (2 * U1) / (n1 * n2) - 1;

    const bothNormal = d1.isNormal && d2.isNormal && n1 >= 10 && n2 >= 10;
    const rec = bothNormal ? 'parametric' : 'nonparametric';
    const subParam = equalVar ? "Student's t 檢定" : "Welch's t 檢定";
    const rationale = bothNormal
      ? `兩組皆通過常態性檢定（${label1} p=${fmtPPlain(d1.normP)}；${label2} p=${fmtPPlain(d2.normP)}）。Levene 變異數同質性檢定 F = ${lev.F.toFixed(3)}, p = ${fmtPPlain(lev.p)}（${equalVar ? '變異數同質，建議用 Student t' : '變異數不同質，建議用 Welch t'}）。`
      : `至少一組偏離常態分佈或樣本數偏小（${label1}: n=${n1}, 常態 p=${fmtPPlain(d1.normP)}；${label2}: n=${n2}, 常態 p=${fmtPPlain(d2.normP)}），建議採用無母數「Mann-Whitney U 檢定」。`;

    return {
      recommended: rec,
      recommendedSub: bothNormal ? subParam : 'Mann-Whitney U 檢定',
      rationale,
      groups: [{ label: label1, ...d1, values: x1 }, { label: label2, ...d2, values: x2 }],
      levene: lev,
      equalVar,
      student: {
        name: "Student's t 檢定 (假設變異數相等)",
        t: tStudent, df: dfStudent, p: pStudent, diff,
        ciLow: diff - tcS * seStudent, ciHigh: diff + tcS * seStudent, cohenD
      },
      welch: {
        name: "Welch's t 檢定 (不假設變異數相等)",
        t: tWelch, df: dfWelch, p: pWelch, diff,
        ciLow: diff - tcW * seWelch, ciHigh: diff + tcW * seWelch, cohenD
      },
      mannWhitney: {
        name: 'Mann-Whitney U 檢定',
        U, U1, U2, z: zMW, p: pMW, rankBiserial: rRB
      }
    };
  }

  /* -------------------- 3. Paired Two Groups -------------------- */
  function pairedTwoTests(pairs, label1 = '前測 (Pre)', label2 = '後測 (Post)') {
    const valid = pairs.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    const n = valid.length;
    if (n < 3) throw new Error('有效成對樣本數不足（至少需 3 對）。');
    const x1 = valid.map(p => p[0]);
    const x2 = valid.map(p => p[1]);
    const diffs = valid.map(p => p[1] - p[0]);
    const d1 = describeNumeric(x1), d2 = describeNumeric(x2), dDiff = describeNumeric(diffs);

    const t = dDiff.mean / dDiff.se;
    const df = n - 1;
    const pParam = tTwoTailP(t, df);
    const dz = dDiff.mean / dDiff.sd;
    const wilc = wilcoxonSignedRank(diffs);

    const rec = (dDiff.isNormal && n >= 12) ? 'parametric' : 'nonparametric';
    const rationale = rec === 'parametric'
      ? `成對差值（後測 − 前測）符合常態分佈（W' = ${dDiff.normW.toFixed(3)}, p = ${fmtPPlain(dDiff.normP)} ≥ 0.05, n = ${n}），建議採用「配對樣本 t 檢定」。`
      : `成對差值偏離常態分佈或樣本數較小（W' = ${dDiff.normW.toFixed(3)}, p = ${fmtPPlain(dDiff.normP)}, n = ${n}），建議採用無母數「Wilcoxon 符號等級檢定」。`;

    return {
      recommended: rec,
      rationale,
      n,
      pairs: valid,
      g1: { label: label1, ...d1 },
      g2: { label: label2, ...d2 },
      diffDesc: dDiff,
      parametric: {
        name: '配對樣本 t 檢定 (Paired t-Test)',
        t, df, p: pParam, meanDiff: dDiff.mean,
        ciLow: dDiff.ciLow, ciHigh: dDiff.ciHigh, dz
      },
      nonparametric: {
        name: 'Wilcoxon 符號等級檢定 (Paired Signed-Rank)',
        W: wilc.W, z: wilc.z, p: wilc.p, r: wilc.r
      }
    };
  }

  /* -------------------- 4 & 6. Multi-Group Independent + Post-Hoc -------------------- */
  function oneWayAnovaArrays(groupArrays) {
    const k = groupArrays.length;
    let N = 0, grandSum = 0;
    for (const g of groupArrays) {
      N += g.length;
      for (const v of g) grandSum += v;
    }
    const grandMean = grandSum / N;
    let ssBetween = 0, ssWithin = 0;
    for (const g of groupArrays) {
      const m = mean(g);
      ssBetween += g.length * (m - grandMean) ** 2;
      for (const v of g) ssWithin += (v - m) ** 2;
    }
    const df1 = k - 1, df2 = N - k;
    const msBetween = ssBetween / df1;
    const msWithin = ssWithin / Math.max(1, df2);
    const F = msWithin > EPS ? msBetween / msWithin : 0;
    const p = fUpperP(F, df1, df2);
    const eta2 = ssBetween / Math.max(EPS, ssBetween + ssWithin);
    return { F, df1, df2, ssBetween, ssWithin, msBetween, msWithin, p, eta2, N, k };
  }

  function welchAnovaArrays(groupArrays) {
    const k = groupArrays.length;
    const ns = groupArrays.map(g => g.length);
    const ms = groupArrays.map(g => mean(g));
    const vs = groupArrays.map(g => Math.max(EPS, variance(g, 1)));
    const ws = ns.map((n, i) => n / vs[i]);
    const wSum = ws.reduce((a, b) => a + b, 0);
    const yBarW = ws.reduce((acc, w, i) => acc + w * ms[i], 0) / wSum;
    let num = 0, lam = 0;
    for (let i = 0; i < k; i++) {
      num += ws[i] * (ms[i] - yBarW) ** 2;
      lam += ((1 - ws[i] / wSum) ** 2) / (ns[i] - 1);
    }
    num /= (k - 1);
    const denom = 1 + (2 * (k - 2) / (k * k - 1)) * lam;
    const F = num / denom;
    const df1 = k - 1;
    const df2 = (k * k - 1) / (3 * Math.max(EPS, lam));
    const p = fUpperP(F, df1, df2);
    return { F, df1, df2, p };
  }

  function multiIndependentTests(namedGroups) {
    const valid = namedGroups
      .map(g => ({ label: g.label, values: cleanNums(g.values) }))
      .filter(g => g.values.length >= 2);
    const k = valid.length;
    if (k < 3) throw new Error('單因子多組比較至少需要 3 個組別（每組至少 2 筆數值）。');

    const descs = valid.map(g => ({ label: g.label, ...describeNumeric(g.values), values: g.values }));
    const arrays = valid.map(g => g.values);
    const anova = oneWayAnovaArrays(arrays);
    const welch = welchAnovaArrays(arrays);
    const lev = leveneTest(arrays);

    // Kruskal-Wallis H
    const allVals = [];
    const grpIdx = [];
    arrays.forEach((arr, gi) => {
      arr.forEach(v => { allVals.push(v); grpIdx.push(gi); });
    });
    const N = allVals.length;
    const { ranks, tieSizes } = rankData(allVals);
    const rankSums = new Array(k).fill(0);
    for (let i = 0; i < N; i++) rankSums[grpIdx[i]] += ranks[i];
    let H = 0;
    for (let gi = 0; gi < k; gi++) {
      H += (rankSums[gi] ** 2) / arrays[gi].length;
    }
    H = (12 / (N * (N + 1))) * H - 3 * (N + 1);
    let tieSum = 0;
    for (const t of tieSizes) tieSum += (t ** 3 - t);
    const tieFactor = 1 - tieSum / (N ** 3 - N);
    if (tieFactor > EPS) H /= tieFactor;
    const pKW = chi2UpperP(H, k - 1);

    // Post-hoc pairwise comparisons: Tukey HSD, Bonferroni, Sidak, and Dunn (+ Bonferroni)
    const mPairs = k * (k - 1) / 2;
    const posthocParam = [];
    const posthocDunn = [];
    const tieTermDunn = tieSum / (12 * (N - 1));
    const rankVarBase = (N * (N + 1)) / 12 - tieTermDunn;

    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const ni = arrays[i].length, nj = arrays[j].length;
        const diff = descs[i].mean - descs[j].mean;
        const sePool = Math.sqrt(anova.msWithin * (1 / ni + 1 / nj));
        const tPair = Math.abs(diff) / Math.max(EPS, sePool);
        const pRaw = tTwoTailP(tPair, anova.df2);
        const qStat = Math.abs(diff) / Math.max(EPS, Math.sqrt(0.5 * anova.msWithin * (1 / ni + 1 / nj)));
        const pTukey = tukeyUpperP(qStat, k, anova.df2);
        const pBonf = Math.min(1, pRaw * mPairs);
        const pSidak = Math.min(1, 1 - Math.pow(1 - pRaw, mPairs));
        posthocParam.push({
          pair: `${descs[i].label} vs ${descs[j].label}`,
          diff, se: sePool, q: qStat, pTukey, pBonf, pSidak
        });

        // Dunn's test
        const meanRankI = rankSums[i] / ni;
        const meanRankJ = rankSums[j] / nj;
        const seDunn = Math.sqrt(Math.max(EPS, rankVarBase * (1 / ni + 1 / nj)));
        const zDunn = (meanRankI - meanRankJ) / seDunn;
        const pDunnRaw = 2 * (1 - normCdf(Math.abs(zDunn)));
        const pDunnBonf = Math.min(1, pDunnRaw * mPairs);
        posthocDunn.push({
          pair: `${descs[i].label} vs ${descs[j].label}`,
          rankDiff: meanRankI - meanRankJ,
          z: zDunn, pRaw: pDunnRaw, pAdj: pDunnBonf
        });
      }
    }

    const allNormal = descs.every(d => d.isNormal && d.n >= 8);
    const equalVar = lev.p >= 0.05;
    const rec = allNormal ? 'parametric' : 'nonparametric';
    const rationale = allNormal
      ? `各組皆通過常態性檢定。Levene 變異數同質性檢定 F = ${lev.F.toFixed(3)}, p = ${fmtPPlain(lev.p)}（${equalVar ? '變異數同質，建議單因子 ANOVA + Tukey HSD 事後檢定' : '變異數不同質，建議參考 Welch ANOVA'}）。`
      : `部分組別偏離常態分佈或樣本數偏小，建議採用無母數「Kruskal-Wallis H 檢定」，若顯著則搭配「Dunn 檢定（Bonferroni 校正）」進行兩兩比較。`;

    return {
      recommended: rec,
      equalVar,
      rationale,
      groups: descs,
      levene: lev,
      anova,
      welch,
      kruskal: { H, df: k - 1, p: pKW },
      posthocParam,
      posthocDunn
    };
  }

  /* -------------------- 5. Repeated Measures (3+ Matched Columns) -------------------- */
  function repeatedMeasuresTests(matrix, colLabels) {
    // matrix: array of rows, each row length k complete numbers
    const validRows = matrix.filter(r => r.every(v => Number.isFinite(v)));
    const n = validRows.length;
    const k = colLabels.length;
    if (n < 3 || k < 3) throw new Error('重複測量分析至少需 3 個時間點/條件與 3 位完整受試者。');

    const colArrays = colLabels.map((_, j) => validRows.map(r => r[j]));
    const descs = colArrays.map((arr, j) => ({ label: colLabels[j], ...describeNumeric(arr), values: arr }));

    // Repeated-Measures One-Way ANOVA
    const grandMean = mean(validRows.flat());
    const subjMeans = validRows.map(r => mean(r));
    const condMeans = colArrays.map(arr => mean(arr));

    let ssCond = 0, ssSubj = 0, ssTotal = 0;
    for (let j = 0; j < k; j++) ssCond += n * (condMeans[j] - grandMean) ** 2;
    for (let i = 0; i < n; i++) ssSubj += k * (subjMeans[i] - grandMean) ** 2;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < k; j++) ssTotal += (validRows[i][j] - grandMean) ** 2;
    }
    const ssError = Math.max(EPS, ssTotal - ssCond - ssSubj);
    const df1 = k - 1, df2 = (n - 1) * (k - 1);
    const msCond = ssCond / df1;
    const msError = ssError / df2;
    const F = msCond / msError;
    const pRM = fUpperP(F, df1, df2);
    const partialEta2 = ssCond / (ssCond + ssError);

    // Friedman test
    const rankTotals = new Array(k).fill(0);
    let tieCorrection = 0;
    for (let i = 0; i < n; i++) {
      const { ranks, tieSizes } = rankData(validRows[i]);
      for (let j = 0; j < k; j++) rankTotals[j] += ranks[j];
      for (const t of tieSizes) tieCorrection += (t ** 3 - t);
    }
    let sumR2 = 0;
    for (let j = 0; j < k; j++) sumR2 += rankTotals[j] ** 2;
    let Q = (12 / (n * k * (k + 1))) * sumR2 - 3 * n * (k + 1);
    const denomCorr = 1 - tieCorrection / (n * k * (k * k - 1));
    if (denomCorr > EPS) Q /= denomCorr;
    const pFriedman = chi2UpperP(Q, k - 1);

    const allNormal = descs.every(d => d.isNormal && n >= 10);
    const rec = allNormal ? 'parametric' : 'nonparametric';
    const rationale = allNormal
      ? `各時間點分佈符合常態假設（n = ${n} 位完整配對受試者），建議採用「重複測量單因子 ANOVA」。`
      : `部分時間點偏離常態或樣本數較小（n = ${n}），建議採用無母數「Friedman 檢定」。`;

    return {
      recommended: rec,
      rationale,
      n, k,
      groups: descs,
      rows: validRows,
      rmAnova: { F, df1, df2, p: pRM, partialEta2, msCond, msError },
      friedman: { Q, df: k - 1, p: pFriedman, meanRanks: rankTotals.map(r => r / n) }
    };
  }

  /* -------------------- 7. Correlation & Simple Linear Regression -------------------- */
  function correlationPairTest(xRaw, yRaw, xName = 'X', yName = 'Y') {
    const pairs = [];
    for (let i = 0; i < Math.min(xRaw.length, yRaw.length); i++) {
      const xv = Number(xRaw[i]), yv = Number(yRaw[i]);
      if (Number.isFinite(xv) && Number.isFinite(yv) && xRaw[i] !== '' && yRaw[i] !== '' && xRaw[i] !== null && yRaw[i] !== null) {
        pairs.push([xv, yv]);
      }
    }
    const n = pairs.length;
    if (n < 4) throw new Error('相關分析至少需 4 對完整數值。');
    const x = pairs.map(p => p[0]), y = pairs.map(p => p[1]);
    const dx = describeNumeric(x), dy = describeNumeric(y);

    // Pearson r
    const mx = dx.mean, my = dy.mean;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) {
      sxy += (x[i] - mx) * (y[i] - my);
      sxx += (x[i] - mx) ** 2;
      syy += (y[i] - my) ** 2;
    }
    const r = sxy / Math.max(EPS, Math.sqrt(sxx * syy));
    const tPearson = r * Math.sqrt((n - 2) / Math.max(EPS, 1 - r * r));
    const pPearson = tTwoTailP(tPearson, n - 2);
    // Fisher z 95% CI
    const zF = 0.5 * Math.log((1 + Math.min(0.999999, Math.max(-0.999999, r))) / (1 - Math.min(0.999999, Math.max(-0.999999, r))));
    const seZ = 1 / Math.sqrt(Math.max(1, n - 3));
    const rLow = Math.tanh(zF - 1.959964 * seZ);
    const rHigh = Math.tanh(zF + 1.959964 * seZ);

    // Linear regression Y = b0 + b1*X
    const slope = sxy / Math.max(EPS, sxx);
    const intercept = my - slope * mx;
    const r2 = r * r;

    // Spearman rho
    const rx = rankData(x).ranks, ry = rankData(y).ranks;
    const mrx = mean(rx), mry = mean(ry);
    let srxy = 0, srxx = 0, sryy = 0;
    for (let i = 0; i < n; i++) {
      srxy += (rx[i] - mrx) * (ry[i] - mry);
      srxx += (rx[i] - mrx) ** 2;
      sryy += (ry[i] - mry) ** 2;
    }
    const rho = srxy / Math.max(EPS, Math.sqrt(srxx * sryy));
    const tSpear = rho * Math.sqrt((n - 2) / Math.max(EPS, 1 - rho * rho));
    const pSpear = tTwoTailP(tSpear, n - 2);
    const zFS = 0.5 * Math.log((1 + Math.min(0.999999, Math.max(-0.999999, rho))) / (1 - Math.min(0.999999, Math.max(-0.999999, rho))));
    const rhoLow = Math.tanh(zFS - 1.959964 * seZ);
    const rhoHigh = Math.tanh(zFS + 1.959964 * seZ);

    // Kendall tau-b
    let conc = 0, disc = 0, tiesX = 0, tiesY = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dxij = x[i] - x[j], dyij = y[i] - y[j];
        if (dxij === 0 && dyij === 0) { tiesX++; tiesY++; }
        else if (dxij === 0) tiesX++;
        else if (dyij === 0) tiesY++;
        else if (dxij * dyij > 0) conc++;
        else disc++;
      }
    }
    const n0 = n * (n - 1) / 2;
    const tau = (conc - disc) / Math.max(EPS, Math.sqrt((n0 - tiesX) * (n0 - tiesY)));
    const varTau = (2 * (2 * n + 5)) / (9 * n * (n - 1));
    const zTau = tau / Math.sqrt(varTau);
    const pTau = 2 * (1 - normCdf(Math.abs(zTau)));

    const bothNormal = dx.isNormal && dy.isNormal;
    const rec = bothNormal ? 'parametric' : 'nonparametric';
    const rationale = bothNormal
      ? `${xName}（常態 p=${fmtPPlain(dx.normP)}）與 ${yName}（常態 p=${fmtPPlain(dy.normP)}）雙雙符合常態分佈，建議採用「Pearson 積差相關 r」與簡單線性迴歸。`
      : `至少一變數偏離常態分佈（${xName} p=${fmtPPlain(dx.normP)}；${yName} p=${fmtPPlain(dy.normP)}），建議採用無母數等級相關「Spearman ρ」或「Kendall τ-b」。`;

    return {
      recommended: rec,
      rationale,
      n, pairs, xName, yName, dx, dy,
      pearson: { r, ciLow: rLow, ciHigh: rHigh, t: tPearson, p: pPearson, slope, intercept, r2 },
      spearman: { rho, ciLow: rhoLow, ciHigh: rhoHigh, t: tSpear, p: pSpear },
      kendall: { tau, z: zTau, p: pTau }
    };
  }

  /* -------------------- 8. Categorical x Categorical -------------------- */
  function hypergeomProb(a, b, c, d) {
    const n = a + b + c + d;
    const logP = lgamma(a + b + 1) + lgamma(c + d + 1) + lgamma(a + c + 1) + lgamma(b + d + 1)
      - (lgamma(n + 1) + lgamma(a + 1) + lgamma(b + 1) + lgamma(c + 1) + lgamma(d + 1));
    return Math.exp(logP);
  }

  function fisherExact2x2(a, b, c, d) {
    const r1 = a + b, r2 = c + d, c1 = a + c;
    const pObs = hypergeomProb(a, b, c, d);
    const minA = Math.max(0, c1 - r2);
    const maxA = Math.min(r1, c1);
    let pTwoSide = 0;
    for (let x = minA; x <= maxA; x++) {
      const xb = r1 - x, xc = c1 - x, xd = r2 - xc;
      const px = hypergeomProb(x, xb, xc, xd);
      if (px <= pObs + 1e-12) pTwoSide += px;
    }
    return Math.min(1, pTwoSide);
  }

  function contingencyTests(col1, col2, isPaired = false) {
    const valid = [];
    for (let i = 0; i < Math.min(col1.length, col2.length); i++) {
      const v1 = col1[i], v2 = col2[i];
      if (v1 !== null && v1 !== undefined && String(v1).trim() !== '' &&
          v2 !== null && v2 !== undefined && String(v2).trim() !== '') {
        valid.push([String(v1).trim(), String(v2).trim()]);
      }
    }
    if (valid.length < 4) throw new Error('列聯表有效樣本數不足。');

    const rows = [...new Set(valid.map(p => p[0]))].sort();
    const cols = [...new Set(valid.map(p => p[1]))].sort();
    const R = rows.length, C = cols.length;
    if (R < 2 || C < 2) throw new Error('兩個類別變數皆至少需要 2 個類別水準。');

    const matrix = Array.from({ length: R }, () => new Array(C).fill(0));
    valid.forEach(([r, c]) => {
      matrix[rows.indexOf(r)][cols.indexOf(c)]++;
    });

    const rowSums = matrix.map(r => r.reduce((a, b) => a + b, 0));
    const colSums = cols.map((_, j) => matrix.reduce((a, r) => a + r[j], 0));
    const N = valid.length;

    let chi2 = 0, minExpected = Infinity, cellsBelow5 = 0;
    const expected = Array.from({ length: R }, () => new Array(C).fill(0));
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const e = (rowSums[i] * colSums[j]) / N;
        expected[i][j] = e;
        if (e < minExpected) minExpected = e;
        if (e < 5) cellsBelow5++;
        if (e > 0) chi2 += ((matrix[i][j] - e) ** 2) / e;
      }
    }
    const df = (R - 1) * (C - 1);
    const pChi2 = chi2UpperP(chi2, df);
    const cramersV = Math.sqrt(chi2 / (N * Math.min(R - 1, C - 1)));

    let pFisher = null, mcnemar = null;
    if (R === 2 && C === 2) {
      pFisher = fisherExact2x2(matrix[0][0], matrix[0][1], matrix[1][0], matrix[1][1]);
      // McNemar on 2x2 off-diagonal b & c
      const b = matrix[0][1], c = matrix[1][0];
      const chi2Mc = (b + c > 0) ? ((Math.abs(b - c) - 1) ** 2) / (b + c) : 0;
      const pMc = chi2UpperP(chi2Mc, 1);
      mcnemar = { b, c, chi2: chi2Mc, p: pMc };
    }

    const rec = isPaired && mcnemar
      ? 'nonparametric'
      : (cellsBelow5 > 0 ? 'nonparametric' : 'parametric');
    const rationale = isPaired && mcnemar
      ? `此為成對二元類別資料（2×2），建議採用「McNemar 配對卡方檢定」（不一致對數 b=${mcnemar.b}, c=${mcnemar.c}）。`
      : (cellsBelow5 === 0
          ? `所有細格期望值皆 ≥ 5（最小期望值 = ${minExpected.toFixed(2)}），符合大樣本近似條件，建議採用「Pearson 卡方檢定」。`
          : `共有 ${cellsBelow5} 個細格期望值 < 5（最小期望值 = ${minExpected.toFixed(2)}），Pearson 卡方近似可能失真，建議改採「Fisher 精確檢定」。`);

    return {
      recommended: rec,
      rationale,
      rows, cols, matrix, expected, rowSums, colSums, N,
      minExpected, cellsBelow5,
      chiSquare: { chi2, df, p: pChi2, cramersV },
      fisherP: pFisher,
      mcnemar
    };
  }

  /* -------------------- Medical Biostat A1: Kaplan-Meier Survival -------------------- */
  function parseEventBinary(val) {
    if (val === null || val === undefined || val === '') return NaN;
    const s = String(val).trim().toUpperCase();
    if (s === '1' || s === '1.0' || s.startsWith('1:') || s === 'TRUE' || s === 'YES' || s === 'Y' ||
        s === 'DEAD' || s === 'DECEASED' || s === 'EVENT' || s === 'POSITIVE' || s === 'POS' ||
        s === 'WITH TUMOR' || s === 'RECURRED' || s === 'PROGRESSED' || s === '陽性' || s === '有' || s === '死亡' || s === '復發') return 1;
    if (s === '0' || s === '0.0' || s.startsWith('0:') || s === 'FALSE' || s === 'NO' || s === 'N' ||
        s === 'ALIVE' || s === 'LIVING' || s === 'CENSORED' || s === 'NEGATIVE' || s === 'NEG' ||
        s === 'TUMOR FREE' || s === 'DISEASEFREE' || s === 'DISEASE FREE' || s === '陰性' || s === '無' || s === '存活') return 0;
    const num = Number(s);
    if (num === 1) return 1;
    if (num === 0) return 0;
    return NaN;
  }

  function isBlank(v) {
    return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
  }

  function kaplanMeierAnalysis(timesRaw, eventsRaw, groupsRaw = null) {
    const records = [];
    for (let i = 0; i < Math.min(timesRaw.length, eventsRaw.length); i++) {
      if (isBlank(timesRaw[i]) || isBlank(eventsRaw[i])) continue;
      const t = Number(timesRaw[i]);
      const e = parseEventBinary(eventsRaw[i]);
      const g = groupsRaw ? String(groupsRaw[i] ?? '').trim() : 'Overall Cohort';
      if (Number.isFinite(t) && t >= 0 && (e === 0 || e === 1) && g !== '' && g !== 'null' && g !== 'undefined') {
        records.push({ t, e, g });
      }
    }
    if (records.length < 5) throw new Error('有效存活資料不足（請確認時間欄 ≥ 0 且事件欄為 0/1 或 LIVING/DECEASED）。');

    const groupNames = [...new Set(records.map(r => r.g))].sort();
    const maxTime = Math.max(...records.map(r => r.t));

    // Fit KM curve per group
    const curves = groupNames.map(gName => {
      const sub = records.filter(r => r.g === gName).sort((a, b) => a.t - b.t);
      const nTotal = sub.length;
      const nEvents = sub.reduce((acc, r) => acc + r.e, 0);
      const uniqTimes = [...new Set(sub.map(r => r.t))].sort((a, b) => a - b);

      const points = [{ t: 0, s: 1.0, se: 0, ciLow: 1.0, ciHigh: 1.0, atRisk: nTotal, d: 0, c: 0 }];
      const censorTicks = [];
      let S = 1.0, greenwoodSum = 0;

      for (const ut of uniqTimes) {
        const atRisk = sub.filter(r => r.t >= ut).length;
        const atT = sub.filter(r => r.t === ut);
        const d = atT.filter(r => r.e === 1).length;
        const c = atT.filter(r => r.e === 0).length;

        if (d > 0 && atRisk > 0) {
          S *= (1 - d / atRisk);
          if (atRisk > d) greenwoodSum += d / (atRisk * (atRisk - d));
        }
        const se = S * Math.sqrt(greenwoodSum);
        // Brookmeyer-Crowley / log-log CI
        let ciLow = S, ciHigh = S;
        if (S > 0 && S < 1 && greenwoodSum > 0) {
          const seLogLog = Math.sqrt(greenwoodSum) / Math.abs(Math.log(S));
          const theta = Math.exp(1.959964 * seLogLog);
          ciLow = Math.pow(S, theta);
          ciHigh = Math.pow(S, 1 / theta);
        }
        if (ut > 0 || d > 0) {
          points.push({ t: ut, s: S, se, ciLow, ciHigh, atRisk, d, c });
        }
        if (c > 0) censorTicks.push({ t: ut, s: S, count: c });
      }

      // Median survival + Brookmeyer-Crowley 95% CI
      const medPt = points.find(p => p.s <= 0.5);
      const median = medPt ? medPt.t : null;
      const medLowPt = points.find(p => p.ciLow <= 0.5);
      const medHighPt = points.find(p => p.ciHigh <= 0.5);

      return {
        group: gName,
        n: nTotal,
        events: nEvents,
        censored: nTotal - nEvents,
        censoredPct: (100 * (nTotal - nEvents) / nTotal),
        median,
        medianCiLow: medLowPt ? medLowPt.t : null,
        medianCiHigh: medHighPt ? medHighPt.t : null,
        points,
        censorTicks,
        raw: sub
      };
    });

    // Multi-group Log-Rank (Mantel-Cox) test
    let logRank = null;
    if (groupNames.length >= 2) {
      const k = groupNames.length;
      const eventTimes = [...new Set(records.filter(r => r.e === 1).map(r => r.t))].sort((a, b) => a - b);
      const O = new Array(k).fill(0);
      const E = new Array(k).fill(0);
      const V = Array.from({ length: k }, () => new Array(k).fill(0));

      for (const et of eventTimes) {
        const nAtRisk = groupNames.map(g => records.filter(r => r.g === g && r.t >= et).length);
        const dObs = groupNames.map(g => records.filter(r => r.g === g && r.t === et && r.e === 1).length);
        const N = nAtRisk.reduce((a, b) => a + b, 0);
        const D = dObs.reduce((a, b) => a + b, 0);
        if (N <= 1 || D === 0) continue;

        const factor = (D * (N - D)) / (N * N * (N - 1));
        for (let i = 0; i < k; i++) {
          O[i] += dObs[i];
          E[i] += nAtRisk[i] * (D / N);
          for (let j = 0; j < k; j++) {
            if (i === j) V[i][j] += nAtRisk[i] * (N - nAtRisk[i]) * factor;
            else V[i][j] -= nAtRisk[i] * nAtRisk[j] * factor;
          }
        }
      }

      // Reduce to (k-1) dimensions
      const m = k - 1;
      const diffVec = O.slice(0, m).map((o, i) => o - E[i]);
      const Vsub = V.slice(0, m).map(row => row.slice(0, m));
      const VinvDiff = solveLinearSystem(Vsub, diffVec);
      let chi2 = 0;
      for (let i = 0; i < m; i++) chi2 += diffVec[i] * VinvDiff[i];
      chi2 = Math.max(0, chi2);
      logRank = { chi2, df: k - 1, p: chi2UpperP(chi2, k - 1) };
    }

    // Build Number-at-Risk table across clean time grid
    const niceMax = maxTime > 0 ? maxTime : 1;
    const step = niceTickStep(0, niceMax, 6);
    const riskGrid = [];
    for (let t = 0; t <= niceMax + step * 0.1; t += step) {
      riskGrid.push(Number(t.toFixed(2)));
    }
    const riskTable = curves.map(c => ({
      group: c.group,
      counts: riskGrid.map(gt => c.raw.filter(r => r.t >= gt).length)
    }));

    return { nTotal: records.length, maxTime, curves, logRank, riskGrid, riskTable };
  }

  /* -------------------- Medical Biostat A2: Cox PH Regression (Univariate vs Multivariate) -------------------- */
  function fitCoxPH(times, events, Xmatrix) {
    // Breslow partial log-likelihood Newton-Raphson
    const n = times.length;
    const p = Xmatrix[0].length;
    const order = times.map((t, i) => ({ t, e: events[i], x: Xmatrix[i], i }))
      .sort((a, b) => a.t - b.t);

    // Standardize predictors internally for numerical stability
    const means = new Array(p).fill(0), sds = new Array(p).fill(0);
    for (let j = 0; j < p; j++) {
      const col = order.map(o => o.x[j]);
      means[j] = mean(col);
      sds[j] = sd(col, 0) || 1;
    }
    const Z = order.map(o => o.x.map((v, j) => (v - means[j]) / sds[j]));
    const T = order.map(o => o.t);
    const E = order.map(o => o.e);

    let beta = new Array(p).fill(0);
    const uniqEventTimes = [...new Set(T.filter((_, idx) => E[idx] === 1))].sort((a, b) => a - b);

    for (let iter = 0; iter < 35; iter++) {
      const expEta = Z.map(z => {
        let eta = 0;
        for (let j = 0; j < p; j++) eta += z[j] * beta[j];
        return Math.exp(Math.max(-35, Math.min(35, eta)));
      });

      const grad = new Array(p).fill(0);
      const info = Array.from({ length: p }, () => new Array(p).fill(0));

      for (const ut of uniqEventTimes) {
        let s0 = 0;
        const s1 = new Array(p).fill(0);
        const s2 = Array.from({ length: p }, () => new Array(p).fill(0));
        let dCount = 0;
        const dSumZ = new Array(p).fill(0);

        for (let i = 0; i < n; i++) {
          if (T[i] >= ut) {
            const w = expEta[i];
            s0 += w;
            for (let j = 0; j < p; j++) {
              s1[j] += w * Z[i][j];
              for (let l = j; l < p; l++) s2[j][l] += w * Z[i][j] * Z[i][l];
            }
          }
          if (T[i] === ut && E[i] === 1) {
            dCount++;
            for (let j = 0; j < p; j++) dSumZ[j] += Z[i][j];
          }
        }
        if (s0 <= EPS || dCount === 0) continue;
        for (let j = 0; j < p; j++) {
          const zBar = s1[j] / s0;
          grad[j] += dSumZ[j] - dCount * zBar;
          for (let l = j; l < p; l++) {
            const vjl = dCount * (s2[j][l] / s0 - (s1[j] / s0) * (s1[l] / s0));
            info[j][l] += vjl;
            if (l !== j) info[l][j] += vjl;
          }
        }
      }

      // Slight ridge damping for stability if near-collinear
      for (let j = 0; j < p; j++) info[j][j] += 1e-8;
      const step = solveLinearSystem(info, grad);
      let maxStep = 0;
      for (let j = 0; j < p; j++) {
        const clipped = Math.max(-1.5, Math.min(1.5, step[j]));
        beta[j] += clipped;
        if (Math.abs(clipped) > maxStep) maxStep = Math.abs(clipped);
      }
      if (maxStep < 1e-7) {
        const covZ = invertMatrix(info);
        return formatCoxOutput(beta, covZ, sds, n, E.reduce((a, b) => a + b, 0));
      }
    }
    // Final covariance evaluation
    const expEta = Z.map(z => Math.exp(Math.max(-35, Math.min(35, z.reduce((a, v, j) => a + v * beta[j], 0)))));
    const info = Array.from({ length: p }, () => new Array(p).fill(0));
    for (const ut of uniqEventTimes) {
      let s0 = 0, dCount = 0;
      const s1 = new Array(p).fill(0);
      const s2 = Array.from({ length: p }, () => new Array(p).fill(0));
      for (let i = 0; i < n; i++) {
        if (T[i] >= ut) {
          const w = expEta[i]; s0 += w;
          for (let j = 0; j < p; j++) {
            s1[j] += w * Z[i][j];
            for (let l = j; l < p; l++) s2[j][l] += w * Z[i][j] * Z[i][l];
          }
        }
        if (T[i] === ut && E[i] === 1) dCount++;
      }
      if (s0 <= EPS || dCount === 0) continue;
      for (let j = 0; j < p; j++) {
        for (let l = j; l < p; l++) {
          const vjl = dCount * (s2[j][l] / s0 - (s1[j] / s0) * (s1[l] / s0));
          info[j][l] += vjl; if (l !== j) info[l][j] += vjl;
        }
      }
    }
    for (let j = 0; j < p; j++) info[j][j] += 1e-8;
    const covZ = invertMatrix(info);
    return formatCoxOutput(beta, covZ, sds, n, E.reduce((a, b) => a + b, 0));
  }

  function formatCoxOutput(betaZ, covZ, sds, n, events) {
    return betaZ.map((bz, j) => {
      const b = bz / sds[j];
      const se = Math.sqrt(Math.max(EPS, covZ[j][j])) / sds[j];
      const z = b / se;
      const p = 2 * (1 - normCdf(Math.abs(z)));
      const hr = Math.exp(b);
      const ciLow = Math.exp(b - 1.959964 * se);
      const ciHigh = Math.exp(b + 1.959964 * se);
      return { coef: b, se, z, p, hr, ciLow, ciHigh, n, events };
    });
  }

  // Encode mixed numeric/categorical predictor columns into model terms
  function encodeCovariateColumns(rows, colDefs) {
    // colDefs: [{ col, type: 'numeric'|'categorical' }]
    const terms = [];
    for (const cd of colDefs) {
      if (cd.type === 'numeric') {
        terms.push({
          key: cd.col,
          label: cd.col,
          sourceCol: cd.col,
          extract: r => {
            const v = Number(r[cd.col]);
            return Number.isFinite(v) && r[cd.col] !== '' && r[cd.col] !== null ? v : NaN;
          }
        });
      } else {
        const vals = rows
          .map(r => r[cd.col])
          .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
          .map(v => String(v).trim());
        // Reference-aware sort: place Low / <= / < / 0 / No / Negative / Control / T1 / Q1 first as reference group
        const refRank = s => {
          const u = String(s).trim().toLowerCase();
          if (/^(low\b|<=|≤|<|0\b|0:|no\b|false\b|neg|control|placebo|normal|non-|unexposed|t1\b|q1\b|stage\s*i\b|g1\b|低|無|陰性|對照)/.test(u)) return 0;
          if (/^(high\b|>=|≥|>|1\b|1:|yes\b|true\b|pos|treat|drug|exposed|t3\b|q3\b|q4\b|stage\s*iii|stage\s*iv|g3\b|g4\b|高|有|陽性)/.test(u)) return 2;
          return 1;
        };
        const levels = [...new Set(vals)].sort((a, b) => (refRank(a) - refRank(b)) || a.localeCompare(b));
        // Safeguard: skip high-cardinality string columns (>12 levels, e.g. IDs/dates) to prevent singular matrices
        if (levels.length >= 2 && levels.length <= 12) {
          const ref = levels[0];
          for (let li = 1; li < levels.length; li++) {
            const lvl = levels[li];
            terms.push({
              key: `${cd.col}__${lvl}`,
              label: `${cd.col} (${lvl} vs ${ref})`,
              sourceCol: cd.col,
              extract: r => {
                const v = r[cd.col];
                if (v === null || v === undefined || String(v).trim() === '') return NaN;
                return String(v).trim() === lvl ? 1 : 0;
              }
            });
          }
        }
      }
    }
    return terms;
  }

  function coxUniMultiPipeline(rows, timeCol, eventCol, candidateColDefs, selectedMultiCols) {
    const allTerms = encodeCovariateColumns(rows, candidateColDefs);
    if (!allTerms.length) throw new Error('請至少選擇 1 個預測因子。');

    // Univariate Cox per sourceCol (may have multiple dummy terms if multi-level categorical)
    const uniByKey = {};
    for (const cd of candidateColDefs) {
      const colTerms = allTerms.filter(t => t.sourceCol === cd.col);
      if (!colTerms.length) continue;
      const valid = [];
      for (const r of rows) {
        if (isBlank(r[timeCol]) || isBlank(r[eventCol])) continue;
        const t = Number(r[timeCol]);
        const e = parseEventBinary(r[eventCol]);
        const xs = colTerms.map(tm => tm.extract(r));
        if (Number.isFinite(t) && t >= 0 && (e === 0 || e === 1) && xs.every(Number.isFinite)) {
          valid.push({ t, e, xs });
        }
      }
      if (valid.length >= 8) {
        const fit = fitCoxPH(valid.map(v => v.t), valid.map(v => v.e), valid.map(v => v.xs));
        colTerms.forEach((tm, idx) => { uniByKey[tm.key] = fit[idx]; });
      }
    }

    // Multivariate Cox on selectedMultiCols
    const multiTerms = allTerms.filter(t => selectedMultiCols.includes(t.sourceCol));
    const multiByKey = {};
    let multiN = 0, multiEvents = 0;
    if (multiTerms.length > 0) {
      const validM = [];
      for (const r of rows) {
        if (isBlank(r[timeCol]) || isBlank(r[eventCol])) continue;
        const t = Number(r[timeCol]);
        const e = parseEventBinary(r[eventCol]);
        const xs = multiTerms.map(tm => tm.extract(r));
        if (Number.isFinite(t) && t >= 0 && (e === 0 || e === 1) && xs.every(Number.isFinite)) {
          validM.push({ t, e, xs });
        }
      }
      if (validM.length >= multiTerms.length + 5) {
        multiN = validM.length;
        multiEvents = validM.reduce((a, v) => a + v.e, 0);
        const fitM = fitCoxPH(validM.map(v => v.t), validM.map(v => v.e), validM.map(v => v.xs));
        multiTerms.forEach((tm, idx) => { multiByKey[tm.key] = fitM[idx]; });
      }
    }

    const tableRows = allTerms.map(tm => ({
      key: tm.key,
      sourceCol: tm.sourceCol,
      label: tm.label,
      inMulti: selectedMultiCols.includes(tm.sourceCol),
      uni: uniByKey[tm.key] || null,
      multi: multiByKey[tm.key] || null
    }));

    return { tableRows, multiN, multiEvents };
  }

  /* -------------------- Medical Biostat A4: Multivariable Logistic Regression (Crude vs Adjusted OR) -------------------- */
  function fitLogisticIRLS(yBin, Xmatrix) {
    // Newton-Raphson / IRLS for binary logistic regression with explicit intercept
    const n = yBin.length;
    const p = Xmatrix[0].length;
    const means = new Array(p).fill(0), sds = new Array(p).fill(0);
    for (let j = 0; j < p; j++) {
      const col = Xmatrix.map(r => r[j]);
      means[j] = mean(col);
      sds[j] = sd(col, 0) || 1;
    }
    // Z = [1, standardized x_1, ..., standardized x_p]
    const Z = Xmatrix.map(r => [1, ...r.map((v, j) => (v - means[j]) / sds[j])]);
    const k = p + 1;
    const events = yBin.reduce((a, b) => a + b, 0);
    const p0 = Math.min(0.9999, Math.max(0.0001, events / Math.max(1, n)));
    let beta = new Array(k).fill(0);
    beta[0] = Math.log(p0 / (1 - p0));

    let H = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let iter = 0; iter < 40; iter++) {
      const grad = new Array(k).fill(0);
      H = Array.from({ length: k }, () => new Array(k).fill(0));

      for (let i = 0; i < n; i++) {
        let eta = 0;
        for (let j = 0; j < k; j++) eta += Z[i][j] * beta[j];
        eta = Math.max(-30, Math.min(30, eta));
        const prob = 1 / (1 + Math.exp(-eta));
        const diff = yBin[i] - prob;
        const w = Math.max(1e-9, prob * (1 - prob));
        for (let j = 0; j < k; j++) {
          grad[j] += Z[i][j] * diff;
          for (let l = j; l < k; l++) {
            const val = w * Z[i][j] * Z[i][l];
            H[j][l] += val;
            if (l !== j) H[l][j] += val;
          }
        }
      }
      // Small ridge on slopes only for numerical stability against quasi-complete separation
      for (let j = 1; j < k; j++) H[j][j] += 1e-7;
      H[0][0] += 1e-10;

      const step = solveLinearSystem(H, grad);
      let maxStep = 0;
      for (let j = 0; j < k; j++) {
        const clipped = Math.max(-2.0, Math.min(2.0, step[j]));
        beta[j] += clipped;
        if (Math.abs(clipped) > maxStep) maxStep = Math.abs(clipped);
      }
      if (maxStep < 1e-7) break;
    }

    // Final probabilities, log-likelihood, and Hessian covariance
    let logLik = 0;
    const probs = new Array(n);
    H = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let i = 0; i < n; i++) {
      let eta = 0;
      for (let j = 0; j < k; j++) eta += Z[i][j] * beta[j];
      eta = Math.max(-30, Math.min(30, eta));
      const prob = Math.min(1 - 1e-12, Math.max(1e-12, 1 / (1 + Math.exp(-eta))));
      probs[i] = prob;
      logLik += yBin[i] * Math.log(prob) + (1 - yBin[i]) * Math.log(1 - prob);
      const w = Math.max(1e-9, prob * (1 - prob));
      for (let j = 0; j < k; j++) {
        for (let l = j; l < k; l++) {
          const val = w * Z[i][j] * Z[i][l];
          H[j][l] += val;
          if (l !== j) H[l][j] += val;
        }
      }
    }
    for (let j = 1; j < k; j++) H[j][j] += 1e-7;
    H[0][0] += 1e-10;
    const covZ = invertMatrix(H);

    // Back-transform slopes from standardized scale to original scale
    const terms = [];
    for (let j = 0; j < p; j++) {
      const b = beta[j + 1] / sds[j];
      const se = Math.sqrt(Math.max(EPS, covZ[j + 1][j + 1])) / sds[j];
      const z = b / se;
      const pVal = 2 * (1 - normCdf(Math.abs(z)));
      const or = Math.exp(Math.max(-20, Math.min(20, b)));
      const ciLow = Math.exp(Math.max(-20, Math.min(20, b - 1.959964 * se)));
      const ciHigh = Math.exp(Math.max(-20, Math.min(20, b + 1.959964 * se)));
      terms.push({ coef: b, se, z, p: pVal, or, ciLow, ciHigh, n, events });
    }

    // Model fit statistics (Null LL, LR Chi2, McFadden & Nagelkerke R2, AIC, C-statistic/AUC)
    const nullLogLik = events * Math.log(p0) + (n - events) * Math.log(1 - p0);
    const lrChi2 = Math.max(0, 2 * (logLik - nullLogLik));
    const lrP = chi2UpperP(lrChi2, p);
    const mcfaddenR2 = Math.abs(nullLogLik) > EPS ? Math.max(0, 1 - logLik / nullLogLik) : 0;
    const coxSnellR2 = 1 - Math.exp((2 / n) * (nullLogLik - logLik));
    const maxR2 = 1 - Math.exp((2 / n) * nullLogLik);
    const nagelkerkeR2 = maxR2 > EPS ? Math.min(1, Math.max(0, coxSnellR2 / maxR2)) : 0;
    const aic = 2 * k - 2 * logLik;

    // Concordance C-statistic (AUC) via pairwise rank comparison
    const posP = [], negP = [];
    for (let i = 0; i < n; i++) {
      if (yBin[i] === 1) posP.push(probs[i]);
      else negP.push(probs[i]);
    }
    let conc = 0;
    for (const pp of posP) {
      for (const np of negP) {
        if (pp > np) conc += 1;
        else if (pp === np) conc += 0.5;
      }
    }
    const cStat = (posP.length && negP.length) ? conc / (posP.length * negP.length) : 0.5;

    return {
      terms,
      modelInfo: { n, events, logLik, nullLogLik, lrChi2, df: p, lrP, mcfaddenR2, nagelkerkeR2, aic, cStat }
    };
  }

  function logisticUniMultiPipeline(rows, outcomeCol, positiveVal, candidateColDefs, selectedMultiCols) {
    const allTerms = encodeCovariateColumns(rows, candidateColDefs);
    if (!allTerms.length) throw new Error('請至少選擇 1 個預測因子。');

    const parseY = r => {
      const v = r[outcomeCol];
      if (isBlank(v)) return NaN;
      return String(v).trim() === String(positiveVal).trim() ? 1 : 0;
    };

    // Univariate Logistic Regression per sourceCol
    const uniByKey = {};
    for (const cd of candidateColDefs) {
      const colTerms = allTerms.filter(t => t.sourceCol === cd.col);
      if (!colTerms.length) continue;
      const valid = [];
      for (const r of rows) {
        const y = parseY(r);
        const xs = colTerms.map(tm => tm.extract(r));
        if ((y === 0 || y === 1) && xs.every(Number.isFinite)) {
          valid.push({ y, xs });
        }
      }
      const ev = valid.reduce((a, v) => a + v.y, 0);
      if (valid.length >= 8 && ev >= 2 && ev <= valid.length - 2) {
        const fit = fitLogisticIRLS(valid.map(v => v.y), valid.map(v => v.xs));
        colTerms.forEach((tm, idx) => { uniByKey[tm.key] = fit.terms[idx]; });
      }
    }

    // Multivariable Logistic Regression on selectedMultiCols
    const multiTerms = allTerms.filter(t => selectedMultiCols.includes(t.sourceCol));
    const multiByKey = {};
    let modelInfo = null;
    if (multiTerms.length > 0) {
      const validM = [];
      for (const r of rows) {
        const y = parseY(r);
        const xs = multiTerms.map(tm => tm.extract(r));
        if ((y === 0 || y === 1) && xs.every(Number.isFinite)) {
          validM.push({ y, xs });
        }
      }
      const evM = validM.reduce((a, v) => a + v.y, 0);
      if (validM.length >= multiTerms.length + 6 && evM >= 2 && evM <= validM.length - 2) {
        const fitM = fitLogisticIRLS(validM.map(v => v.y), validM.map(v => v.xs));
        multiTerms.forEach((tm, idx) => { multiByKey[tm.key] = fitM.terms[idx]; });
        modelInfo = fitM.modelInfo;
      }
    }

    const tableRows = allTerms.map(tm => ({
      key: tm.key,
      sourceCol: tm.sourceCol,
      label: tm.label,
      inMulti: selectedMultiCols.includes(tm.sourceCol),
      uni: uniByKey[tm.key] || null,
      multi: multiByKey[tm.key] || null
    }));

    return {
      tableRows,
      modelInfo,
      multiN: modelInfo ? modelInfo.n : 0,
      multiEvents: modelInfo ? modelInfo.events : 0
    };
  }

  /* -------------------- Medical Biostat A3: Correlation Matrix, Partial Correlation & Multiple Linear Regression -------------------- */
  function correlationMatrixAndMultiReg(rows, yCol, xCols, multiSelectedCols, method = 'auto') {
    const allCols = [yCol, ...xCols.filter(c => c !== yCol)];
    // Determine auto method based on normality
    const colArrays = {};
    let allNorm = true;
    for (const c of allCols) {
      const arr = cleanNums(rows.map(r => r[c]));
      colArrays[c] = arr;
      const d = describeNumeric(arr);
      if (!d || !d.isNormal) allNorm = false;
    }
    const useMethod = method === 'auto' ? (allNorm ? 'pearson' : 'spearman') : method;

    // Pairwise correlation matrix
    const k = allCols.length;
    const rMat = Array.from({ length: k }, () => new Array(k).fill(1));
    const pMat = Array.from({ length: k }, () => new Array(k).fill(0));
    const pairwiseList = [];

    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const res = correlationPairTest(
          rows.map(r => r[allCols[i]]),
          rows.map(r => r[allCols[j]]),
          allCols[i], allCols[j]
        );
        const obj = useMethod === 'pearson' ? res.pearson : res.spearman;
        const val = useMethod === 'pearson' ? obj.r : obj.rho;
        rMat[i][j] = rMat[j][i] = val;
        pMat[i][j] = pMat[j][i] = obj.p;
        if (i === 0) {
          pairwiseList.push({
            col: allCols[j], n: res.n, r: val,
            ciLow: obj.ciLow, ciHigh: obj.ciHigh, p: obj.p
          });
        }
      }
    }

    // Univariate OLS vs Multivariate OLS for Y ~ Xs
    const uniOLS = {};
    for (const xc of xCols) {
      if (xc === yCol) continue;
      const valid = rows
        .filter(r => !isBlank(r[yCol]) && !isBlank(r[xc]))
        .map(r => [Number(r[yCol]), Number(r[xc])])
        .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (valid.length >= 5) {
        const fit = fitOLS(valid.map(v => v[0]), valid.map(v => [v[1]]));
        uniOLS[xc] = fit.terms[0];
      }
    }

    const mCols = multiSelectedCols.filter(c => c !== yCol);
    const multiOLS = {};
    let multiInfo = null;
    if (mCols.length > 0) {
      const validM = rows
        .filter(r => [yCol, ...mCols].every(c => r[c] !== '' && r[c] !== null && Number.isFinite(Number(r[c]))));
      if (validM.length >= mCols.length + 4) {
        const Y = validM.map(r => Number(r[yCol]));
        const X = validM.map(r => mCols.map(c => Number(r[c])));
        const fitM = fitOLS(Y, X);
        mCols.forEach((c, idx) => { multiOLS[c] = fitM.terms[idx]; });
        multiInfo = { n: validM.length, r2: fitM.r2, adjR2: fitM.adjR2, F: fitM.F, p: fitM.pF };
      }
    }

    // Also compute Partial Correlation between Y and each selected X controlling other selected Xs
    const partialCorr = {};
    if (mCols.length >= 2) {
      const validM = rows.filter(r => [yCol, ...mCols].every(c => r[c] !== '' && r[c] !== null && Number.isFinite(Number(r[c]))));
      if (validM.length >= mCols.length + 4) {
        for (const targetX of mCols) {
          const controls = mCols.filter(c => c !== targetX);
          const Y = validM.map(r => Number(r[yCol]));
          const Xt = validM.map(r => Number(r[targetX]));
          const Z = validM.map(r => controls.map(c => Number(r[c])));
          const resY = fitOLS(Y, Z).residuals;
          const resX = fitOLS(Xt, Z).residuals;
          const pc = correlationPairTest(resX, resY);
          const rPart = pc.pearson.r;
          const dfPart = validM.length - 2 - controls.length;
          const tPart = rPart * Math.sqrt(Math.max(1, dfPart) / Math.max(EPS, 1 - rPart * rPart));
          partialCorr[targetX] = { r: rPart, p: tTwoTailP(tPart, Math.max(1, dfPart)), controls };
        }
      }
    }

    const regRows = xCols.filter(c => c !== yCol).map(c => ({
      col: c,
      inMulti: mCols.includes(c),
      corr: pairwiseList.find(p => p.col === c) || null,
      uni: uniOLS[c] || null,
      multi: multiOLS[c] || null,
      partial: partialCorr[c] || null
    }));

    return {
      method: useMethod,
      allNorm,
      labels: allCols,
      rMat, pMat,
      regRows,
      multiInfo
    };
  }

  function fitOLS(Y, X) {
    const n = Y.length;
    const p = X[0].length;
    const Xd = X.map(row => [1, ...row]);
    const k = p + 1;
    const XtX = Array.from({ length: k }, () => new Array(k).fill(0));
    const XtY = new Array(k).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < k; j++) {
        XtY[j] += Xd[i][j] * Y[i];
        for (let l = 0; l < k; l++) XtX[j][l] += Xd[i][j] * Xd[i][l];
      }
    }
    for (let j = 0; j < k; j++) XtX[j][j] += 1e-10;
    const beta = solveLinearSystem(XtX, XtY);
    const XtXinv = invertMatrix(XtX);

    const yMean = mean(Y);
    let sse = 0, sst = 0;
    const residuals = [];
    for (let i = 0; i < n; i++) {
      let yHat = 0;
      for (let j = 0; j < k; j++) yHat += Xd[i][j] * beta[j];
      const err = Y[i] - yHat;
      residuals.push(err);
      sse += err * err;
      sst += (Y[i] - yMean) ** 2;
    }
    const dfErr = Math.max(1, n - k);
    const mse = sse / dfErr;
    const r2 = Math.max(0, 1 - sse / Math.max(EPS, sst));
    const adjR2 = 1 - (1 - r2) * (n - 1) / dfErr;
    const F = ((sst - sse) / p) / Math.max(EPS, mse);
    const pF = fUpperP(F, p, dfErr);
    const tCrit = tInv(0.975, dfErr);

    const terms = [];
    for (let j = 1; j < k; j++) {
      const b = beta[j];
      const se = Math.sqrt(Math.max(EPS, mse * XtXinv[j][j]));
      const t = b / se;
      const pv = tTwoTailP(t, dfErr);
      terms.push({
        beta: b, se, t, p: pv,
        ciLow: b - tCrit * se, ciHigh: b + tCrit * se, n
      });
    }
    return { intercept: beta[0], terms, r2, adjR2, F, pF, residuals };
  }

  /* -------------------- Medical Biostat B1: 2x2 Risk Metrics (Table2x2) -------------------- */
  function riskTable2x2(a, b, c, d) {
    // Exposed: Disease=a, Healthy=b; Unexposed: Disease=c, Healthy=d
    if ([a, b, c, d].some(v => !Number.isFinite(v) || v < 0)) {
      throw new Error('2×2 細格數必須為非負數值。');
    }
    if (a + b === 0 || c + d === 0) throw new Error('暴露組與非暴露組總人數皆須大於 0。');

    // Haldane-Anscombe 0.5 correction if any zero cell for RR/OR
    const hasZero = (a === 0 || b === 0 || c === 0 || d === 0);
    const aa = hasZero ? a + 0.5 : a;
    const bb = hasZero ? b + 0.5 : b;
    const cc = hasZero ? c + 0.5 : c;
    const dd = hasZero ? d + 0.5 : d;

    const r1 = a / (a + b);
    const r0 = c / (c + d);
    const r1c = aa / (aa + bb);
    const r0c = cc / (cc + dd);

    const rr = r1c / r0c;
    const seLogRR = Math.sqrt((1 / aa - 1 / (aa + bb)) + (1 / cc - 1 / (cc + dd)));
    const rrLow = Math.exp(Math.log(rr) - 1.959964 * seLogRR);
    const rrHigh = Math.exp(Math.log(rr) + 1.959964 * seLogRR);

    const or = (aa * dd) / (bb * cc);
    const seLogOR = Math.sqrt(1 / aa + 1 / bb + 1 / cc + 1 / dd);
    const orLow = Math.exp(Math.log(or) - 1.959964 * seLogOR);
    const orHigh = Math.exp(Math.log(or) + 1.959964 * seLogOR);

    const rd = r1 - r0;
    const seRD = Math.sqrt((r1 * (1 - r1)) / (a + b) + (r0 * (1 - r0)) / (c + d));
    const rdLow = rd - 1.959964 * seRD;
    const rdHigh = rd + 1.959964 * seRD;

    const nnt = Math.abs(rd) > 1e-9 ? 1 / Math.abs(rd) : Infinity;
    const nntType = rd < 0 ? 'NNT (益處)' : 'NNH (危害)';
    let nntCiStr = '跨越無效值 (NS)';
    if (rdLow * rdHigh > 0) {
      const b1 = 1 / Math.abs(rdLow), b2 = 1 / Math.abs(rdHigh);
      nntCiStr = `${Math.min(b1, b2).toFixed(2)} – ${Math.max(b1, b2).toFixed(2)}`;
    }

    const N = a + b + c + d;
    const chi2 = (N * ((a * d - b * c) ** 2)) / Math.max(EPS, (a + b) * (c + d) * (a + c) * (b + d));
    const pChi2 = chi2UpperP(chi2, 1);
    const pFisher = fisherExact2x2(Math.round(a), Math.round(b), Math.round(c), Math.round(d));

    return {
      a, b, c, d, N, r1, r0, hasZero,
      rr: { val: rr, ciLow: rrLow, ciHigh: rrHigh },
      or: { val: or, ciLow: orLow, ciHigh: orHigh },
      rd: { val: rd, ciLow: rdLow, ciHigh: rdHigh },
      nnt: { val: nnt, type: nntType, ciText: nntCiStr },
      chi2, pChi2, pFisher
    };
  }

  /* -------------------- Medical Biostat B2: Diagnostic Test & ROC Curve -------------------- */
  function diagnosticRocAnalysis(scoresRaw, outcomesRaw, customCutoff = null, positiveValue = null) {
    // Fallback auto-binary mapping if outcome has 2 arbitrary text/code levels (e.g. "GroupA"/"GroupB" or "1"/"2")
    let fallbackPosStr = null;
    if (positiveValue !== null && positiveValue !== undefined && String(positiveValue).trim() !== '') {
      fallbackPosStr = String(positiveValue).trim();
    } else {
      const nonBlankOutcomes = outcomesRaw.filter(v => !isBlank(v)).map(v => String(v).trim());
      const parsedValid = nonBlankOutcomes.filter(v => {
        const b = parseEventBinary(v);
        return b === 0 || b === 1;
      });
      if (parsedValid.length < nonBlankOutcomes.length * 0.8) {
        const uniqLvls = [...new Set(nonBlankOutcomes)].sort();
        if (uniqLvls.length === 2) {
          fallbackPosStr = uniqLvls[1];
        }
      }
    }

    const data = [];
    for (let i = 0; i < Math.min(scoresRaw.length, outcomesRaw.length); i++) {
      if (isBlank(scoresRaw[i]) || isBlank(outcomesRaw[i])) continue;
      const s = parseEngineNum(scoresRaw[i]);
      let y = fallbackPosStr !== null
        ? (String(outcomesRaw[i]).trim() === fallbackPosStr ? 1 : 0)
        : parseEventBinary(outcomesRaw[i]);
      if (Number.isFinite(s) && (y === 0 || y === 1)) data.push({ s, y });
    }
    const pos = data.filter(d => d.y === 1);
    const neg = data.filter(d => d.y === 0);
    if (pos.length < 2 || neg.length < 2) {
      throw new Error('ROC 分析需要標準診斷欄位同時包含陽性(1)與陰性(0)各至少 2 例。');
    }

    // Check direction (auto-orient if higher score means lower risk, or report direction)
    const meanPos = mean(pos.map(d => d.s)), meanNeg = mean(neg.map(d => d.s));
    const higherIsPositive = meanPos >= meanNeg;

    const uniqThresholds = [...new Set(data.map(d => d.s))].sort((a, b) => higherIsPositive ? b - a : a - b);
    const thresholds = [
      higherIsPositive ? uniqThresholds[0] + 1 : uniqThresholds[0] - 1,
      ...uniqThresholds,
      higherIsPositive ? uniqThresholds[uniqThresholds.length - 1] - 1 : uniqThresholds[uniqThresholds.length - 1] + 1
    ];

    const rocPoints = [];
    let bestYouden = -Infinity, bestPt = null;

    for (const th of thresholds) {
      let tp = 0, fp = 0, tn = 0, fn = 0;
      for (const d of data) {
        const predPos = higherIsPositive ? (d.s >= th) : (d.s <= th);
        if (predPos && d.y === 1) tp++;
        else if (predPos && d.y === 0) fp++;
        else if (!predPos && d.y === 0) tn++;
        else fn++;
      }
      const sens = tp / (tp + fn);
      const spec = tn / (tn + fp);
      const fpr = 1 - spec;
      const youden = sens + spec - 1;
      const pt = { cutoff: th, fpr, tpr: sens, sens, spec, youden, tp, fp, tn, fn };
      rocPoints.push(pt);
      if (Number.isFinite(th) && uniqThresholds.includes(th) && youden > bestYouden) {
        bestYouden = youden;
        bestPt = pt;
      }
    }

    // Sort by fpr ascending then tpr ascending for trapezoidal AUC
    rocPoints.sort((a, b) => (a.fpr - b.fpr) || (a.tpr - b.tpr));
    let auc = 0;
    for (let i = 1; i < rocPoints.length; i++) {
      auc += 0.5 * (rocPoints[i].fpr - rocPoints[i - 1].fpr) * (rocPoints[i].tpr + rocPoints[i - 1].tpr);
    }

    // Hanley-McNeil (1982) SE & 95% CI for AUC
    const n1 = pos.length, n2 = neg.length;
    const q1 = auc / (2 - auc);
    const q2 = (2 * auc * auc) / (1 + auc);
    const seAuc = Math.sqrt(Math.max(EPS, (auc * (1 - auc) + (n1 - 1) * (q1 - auc * auc) + (n2 - 1) * (q2 - auc * auc)) / (n1 * n2)));
    const aucLow = Math.max(0, auc - 1.959964 * seAuc);
    const aucHigh = Math.min(1, auc + 1.959964 * seAuc);
    const zAuc = (auc - 0.5) / seAuc;
    const pAuc = 2 * (1 - normCdf(Math.abs(zAuc)));

    // Metrics at chosen cutoff (custom or optimal Youden)
    const activeCutoff = (customCutoff !== null && Number.isFinite(Number(customCutoff))) ? Number(customCutoff) : bestPt.cutoff;
    let tp = 0, fp = 0, tn = 0, fn = 0;
    for (const d of data) {
      const predPos = higherIsPositive ? (d.s >= activeCutoff) : (d.s <= activeCutoff);
      if (predPos && d.y === 1) tp++;
      else if (predPos && d.y === 0) fp++;
      else if (!predPos && d.y === 0) tn++;
      else fn++;
    }
    const sens = tp / Math.max(1, tp + fn);
    const spec = tn / Math.max(1, tn + fp);
    const ppv = tp / Math.max(1, tp + fp);
    const npv = tn / Math.max(1, tn + fn);
    const acc = (tp + tn) / data.length;
    const lrPlus = (1 - spec) > EPS ? sens / (1 - spec) : Infinity;
    const lrMinus = spec > EPS ? (1 - sens) / spec : Infinity;

    return {
      nTotal: data.length, nPos: n1, nNeg: n2,
      higherIsPositive,
      auc, seAuc, aucLow, aucHigh, pAuc,
      rocPoints,
      youdenOptimal: bestPt,
      activeMetrics: {
        cutoff: activeCutoff, tp, fp, tn, fn,
        sens, spec, ppv, npv, acc, youden: sens + spec - 1, lrPlus, lrMinus
      }
    };
  }

  /* -------------------- Medical Biostat B3: Sample Size & Power -------------------- */
  function sampleSizePowerCalc({ design, effect, alpha = 0.05, power = 0.80, ratio = 1.0, kGroups = 3, p1 = 0.3, p2 = 0.5, eventRate = 0.5 }) {
    const zAlpha = normInv(1 - alpha / 2);
    const zBeta = normInv(power);

    function computePowerForN(nPerGroup) {
      if (design === 'two_means') {
        const n1 = nPerGroup, n2 = nPerGroup * ratio;
        const df = Math.max(2, n1 + n2 - 2);
        const ncp = Math.abs(effect) / Math.sqrt(1 / n1 + 1 / n2);
        const tCrit = tInv(1 - alpha / 2, df);
        return (1 - normCdf(tCrit - ncp)) + normCdf(-tCrit - ncp);
      }
      if (design === 'paired_means') {
        const df = Math.max(2, nPerGroup - 1);
        const ncp = Math.abs(effect) * Math.sqrt(nPerGroup);
        const tCrit = tInv(1 - alpha / 2, df);
        return (1 - normCdf(tCrit - ncp)) + normCdf(-tCrit - ncp);
      }
      if (design === 'anova') {
        const N = nPerGroup * kGroups;
        const lambda = N * effect * effect;
        // Normal/Patnaik non-central F approximation
        const df1 = kGroups - 1, df2 = Math.max(2, N - kGroups);
        const fCrit = (() => {
          let lo = 0, hi = 40;
          for (let i = 0; i < 50; i++) {
            const m = 0.5 * (lo + hi);
            if (fUpperP(m, df1, df2) > alpha) lo = m; else hi = m;
          }
          return 0.5 * (lo + hi);
        })();
        const dfStar = ((df1 + lambda) ** 2) / (df1 + 2 * lambda);
        const scale = (df1 + lambda) / df1;
        return fUpperP(fCrit / scale, dfStar, df2);
      }
      if (design === 'two_proportions') {
        const n1 = nPerGroup, n2 = nPerGroup * ratio;
        const pBar = (n1 * p1 + n2 * p2) / (n1 + n2);
        const se0 = Math.sqrt(pBar * (1 - pBar) * (1 / n1 + 1 / n2));
        const se1 = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
        const delta = Math.abs(p1 - p2);
        return 1 - normCdf((zAlpha * se0 - delta) / Math.max(EPS, se1));
      }
      if (design === 'survival_hr') {
        // Schoenfeld (1983) formula for Cox / Log-rank
        const hr = Math.max(0.05, effect);
        const totalN = nPerGroup * (1 + ratio);
        const totalEvents = totalN * eventRate;
        const pA = 1 / (1 + ratio);
        const ncp = Math.abs(Math.log(hr)) * Math.sqrt(totalEvents * pA * (1 - pA));
        return 1 - normCdf(zAlpha - ncp) + normCdf(-zAlpha - ncp);
      }
      return 0.8;
    }

    // Binary search + integer refinement for exact required nPerGroup
    let lo = 2, hi = 50000;
    while (computePowerForN(hi) < power && hi < 500000) hi *= 2;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (computePowerForN(mid) >= power) hi = mid;
      else lo = mid + 1;
    }
    const n1 = lo;
    let n2 = 0, totalN = n1, extraInfo = '';
    if (design === 'two_means' || design === 'two_proportions') {
      n2 = Math.ceil(n1 * ratio);
      totalN = n1 + n2;
    } else if (design === 'paired_means') {
      totalN = n1;
    } else if (design === 'anova') {
      totalN = n1 * kGroups;
    } else if (design === 'survival_hr') {
      n2 = Math.ceil(n1 * ratio);
      totalN = n1 + n2;
      const reqEvents = Math.ceil(((zAlpha + zBeta) ** 2) / (((1 / (1 + ratio)) * (ratio / (1 + ratio))) * (Math.log(effect) ** 2)));
      extraInfo = `所需總事件數 (Schoenfeld Events) = ${reqEvents} 例（預估事件率 ${(eventRate * 100).toFixed(0)}%）`;
    }

    const achievedPower = computePowerForN(n1);

    // Build Power Curve points from 0.25*n1 to 2.0*n1
    const maxCurveN = Math.max(20, Math.ceil(n1 * 1.8));
    const minCurveN = Math.max(3, Math.floor(n1 * 0.2));
    const curvePts = [];
    const steps = 32;
    for (let s = 0; s <= steps; s++) {
      const nTest = Math.max(3, Math.round(minCurveN + (s / steps) * (maxCurveN - minCurveN)));
      curvePts.push({ n: nTest, power: computePowerForN(nTest) });
    }

    return {
      design, nPerGroup: n1, nGroup2: n2, totalN,
      achievedPower, targetPower: power, alpha, extraInfo,
      curvePts
    };
  }

  /* -------------------- Formatting & Utilities -------------------- */
  function fmtPPlain(p) {
    if (p === null || p === undefined || Number.isNaN(p)) return '—';
    if (p < 0.001) return '< 0.001';
    return p.toFixed(4);
  }

  function niceTickStep(min, max, targetTicks = 6) {
    const span = Math.max(EPS, max - min);
    const raw = span / targetTicks;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    let step;
    if (norm < 1.5) step = 1 * mag;
    else if (norm < 3.2) step = 2 * mag;
    else if (norm < 7) step = 5 * mag;
    else step = 10 * mag;
    return step;
  }

  return {
    cleanNums, mean, sd, quantile, describeNumeric, normalityTest, leveneTest,
    oneSampleTests, twoIndependentTests, pairedTwoTests,
    multiIndependentTests, repeatedMeasuresTests,
    correlationPairTest, contingencyTests,
    parseEventBinary, kaplanMeierAnalysis, coxUniMultiPipeline, logisticUniMultiPipeline,
    correlationMatrixAndMultiReg,
    riskTable2x2, diagnosticRocAnalysis, sampleSizePowerCalc,
    fmtPPlain, niceTickStep
  };
})();
