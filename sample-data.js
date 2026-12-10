/* ==========================================================================
   ATELIER BIOSTATISTICA — Built-in Curated Clinical Sample Datasets
   Works offline (even double-clicking index.html) and on GitHub Pages!
   ========================================================================== */

const SampleDatasets = (() => {
  // Deterministic PRNG for reproducible clinical cohorts
  function mulberry32(seed) {
    return function() {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randNorm(rng, mu = 0, sigma = 1) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mu + sigma * z;
  }

  // 1. Comprehensive Oncology & Cardiovascular Clinical Cohort (N = 180)
  // Covers: 2-group, 3-group ANOVA, Pre/Mid/Post Repeated Measures, Survival (KM + Cox), ROC Diagnostic, 2x2 Contingency
  function generateMasterClinicalCohort() {
    const rng = mulberry32(20261210);
    const rows = [];
    const arms = ['Placebo', 'Standard_TKI', 'Novel_Targeted'];
    const stages = ['Stage I-II', 'Stage III-IV'];
    const sexes = ['Female', 'Male'];

    for (let i = 1; i <= 180; i++) {
      const arm = arms[i % 3];
      const sex = rng() < 0.52 ? 'Female' : 'Male';
      const age = Math.round(Math.min(86, Math.max(36, randNorm(rng, 63.5, 9.8))));
      const smoking = rng() < (sex === 'Male' ? 0.58 : 0.26) ? 'Smoker' : 'Never_Smoker';
      const stage = rng() < (smoking === 'Smoker' ? 0.44 : 0.25) ? 'Stage III-IV' : 'Stage I-II';

      const bmi = Number(Math.max(17.5, randNorm(rng, 24.3, 3.4)).toFixed(1));
      // Right-skewed biomarker (e.g. ALK_mRNA_RSEM)
      const alkLog = randNorm(rng, arm === 'Novel_Targeted' ? 2.6 : 2.1, 0.85);
      const alkRsem = Number(Math.max(0.2, Math.exp(alkLog) - 1).toFixed(2));
      const alkGroup = alkRsem >= 4.41 ? 'High_ALK' : 'Low_ALK';

      // Repeated-measures systolic blood pressure / tumor burden score (Baseline -> Week 4 -> Week 12)
      const baseScore = Number(randNorm(rng, 142, 13.5).toFixed(1));
      const drop4 = arm === 'Novel_Targeted' ? 12.5 : (arm === 'Standard_TKI' ? 7.2 : 1.4);
      const drop12 = arm === 'Novel_Targeted' ? 21.0 : (arm === 'Standard_TKI' ? 12.8 : 2.1);
      const week4Score = Number((baseScore - drop4 + randNorm(rng, 0, 5.2)).toFixed(1));
      const week12Score = Number((baseScore - drop12 + randNorm(rng, 0, 6.0)).toFixed(1));

      // Diagnostic biomarker score & True Disease Progression status (for ROC & 2x2)
      const trueProgression = (stage === 'Stage III-IV' ? 0.62 : 0.24) + (arm === 'Novel_Targeted' ? -0.15 : 0.05) > rng() ? 1 : 0;
      const serumMarker = Number(Math.max(1.0, randNorm(rng, trueProgression ? 68 : 41, 14.5)).toFixed(1));

      // Survival Time (Months) & Event (1=Deceased, 0=Living)
      const logHazard =
        (stage === 'Stage III-IV' ? 0.88 : 0) +
        (alkGroup === 'High_ALK' ? -0.46 : 0) +
        (arm === 'Novel_Targeted' ? -0.52 : (arm === 'Standard_TKI' ? -0.22 : 0)) +
        0.012 * (age - 63);
      const rate = 0.016 * Math.exp(logHazard);
      const trueSurv = -Math.log(Math.max(1e-6, rng())) / rate;
      const censorTime = 18 + rng() * 78;
      const osMonths = Number(Math.min(trueSurv, censorTime).toFixed(2));
      const osEvent = trueSurv <= censorTime ? 1 : 0;

      // Introduce 3 realistic missing values so user can see missing-value profiling in action
      rows.push({
        Patient_ID: `PT-${String(i).padStart(3, '0')}`,
        Treatment_Arm: arm,
        Sex: sex,
        Age: age,
        Smoking_Status: smoking,
        Tumor_Stage: stage,
        BMI: (i === 17 || i === 89) ? '' : bmi,
        ALK_mRNA_RSEM: alkRsem,
        ALK_Expression_Group: alkGroup,
        Baseline_BP: baseScore,
        Week4_BP: week4Score,
        Week12_BP: (i === 142) ? '' : week12Score,
        Serum_Biomarker: serumMarker,
        Disease_Progression: trueProgression,
        OS_Months: osMonths,
        OS_Event: osEvent
      });
    }
    return rows;
  }

  // 2. Non-Normal Skewed Cytokine & Small-Sample Pilot Study (N = 36) — Triggers Non-Parametric Recommendations!
  function generateSkewedCytokineCohort() {
    const rng = mulberry32(998877);
    const rows = [];
    const groups = ['Control', 'Mild_Sepsis', 'Severe_Sepsis'];
    for (let i = 1; i <= 36; i++) {
      const g = groups[i % 3];
      const scale = g === 'Severe_Sepsis' ? 3.4 : (g === 'Mild_Sepsis' ? 2.2 : 1.1);
      const il6Pre = Number((Math.exp(randNorm(rng, scale, 0.92))).toFixed(2));
      const il6Post = Number((il6Pre * Math.exp(randNorm(rng, -0.35, 0.45))).toFixed(2));
      const crp = Number((il6Pre * 0.8 + Math.exp(randNorm(rng, 1.5, 0.7))).toFixed(2));
      const icuAdmit = (g === 'Severe_Sepsis' ? 0.82 : (g === 'Mild_Sepsis' ? 0.35 : 0.08)) > rng() ? 'Yes' : 'No';
      rows.push({
        Subject_ID: `ICU-${String(i).padStart(2, '0')}`,
        Severity_Group: g,
        Binary_Cohort: g === 'Control' ? 'Control' : 'Sepsis',
        IL6_Pre_pg_mL: il6Pre,
        IL6_Post_pg_mL: il6Post,
        CRP_mg_L: crp,
        SOFA_Score: Math.min(18, Math.max(0, Math.round(scale * 3.1 + randNorm(rng, 0, 1.8)))),
        ICU_Admission: icuAdmit
      });
    }
    return rows;
  }

  const catalog = {
    clinical_master: {
      name: '臨床腫瘤與心血管綜合世代 (N = 180, 全模組示範)',
      description: '含三組治療分組、前後測/重複測量血壓、ALK mRNA、ROC 診斷標記與整體存活 (OS_Months / OS_Event)',
      getRows: generateMasterClinicalCohort
    },
    skewed_cytokine: {
      name: '敗血症細胞激素小樣本偏態資料 (N = 36, 無母數檢定示範)',
      description: '右偏態 IL-6 / CRP 與小樣本細格，自動觸發 Mann-Whitney、Kruskal-Wallis、Spearman 與 Fisher 精確檢定建議',
      getRows: generateSkewedCytokineCohort
    }
  };

  return { catalog };
})();
