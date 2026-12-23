'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Finance = require('../engine.js');
const AssistantLogic = require('../assistant.js');

const ROOT = path.resolve(__dirname, '..');
const secCache = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sec_cache.json'), 'utf8'));
const EPS = 1e-6;
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;

console.log('=== Checkpoint A：12 項財管左移邊界 ＋ G1/G3/G5 簡報一致性檢核 ===');
let passed = 0;
function gate(id, desc, fn) {
  try {
    fn();
    passed++;
    console.log(`[PASS] ${id}｜${desc}`);
  } catch (e) {
    console.error(`[FAIL] ${id}｜${desc}\n   原因：${e.message}`);
    process.exitCode = 1;
  }
}

// EQ-1: double-negative blocked
gate('EQ-1', '雙虧損（負負得正）封鎖：Unity FY19 / TTWO FY24', () => {
  const uRows = Finance.annual(secCache.U.rows, 'case');
  const u19 = uRows.find(r => r.fy === 'FY19');
  assert.strictEqual(u19.earningsQuality.value, null);
  assert.strictEqual(u19.earningsQuality.state, 'loss_neg_ocf');
  const tRows = Finance.annual(secCache.TTWO.rows, 'case');
  const t24 = tRows.find(r => r.fy === 'FY24');
  assert.strictEqual(t24.earningsQuality.value, null);
  assert.strictEqual(t24.earningsQuality.state, 'loss_neg_ocf');
});

// EQ-2: loss with positive OCF
gate('EQ-2', '帳面虧損但 OCF 為正狀態分類：TTWO FY26 / Unity FY25', () => {
  const t26 = Finance.annual(secCache.TTWO.rows, 'case').find(r => r.fy === 'FY26');
  assert.strictEqual(t26.earningsQuality.value, null);
  assert.strictEqual(t26.earningsQuality.state, 'loss_pos_ocf');
  const u25 = Finance.annual(secCache.U.rows, 'case').find(r => r.fy === 'FY25');
  assert.strictEqual(u25.earningsQuality.value, null);
  assert.strictEqual(u25.earningsQuality.state, 'loss_pos_ocf');
});

// EQ-3: null must not coerce to 0
gate('EQ-3', 'null 零污染防護：CELSYS FY24 單體 ocf_m=null', () => {
  const c24s = Finance.annual(secCache.CELSYS_3663.rows, 'case').find(r => r.fy === 'FY24' && r.scope === '單體');
  assert.strictEqual(c24s.earningsQuality.value, null);
  assert.strictEqual(c24s.earningsQuality.state, 'missing');
});

// RUNWAY-1: company zero-rev runway & TTWO non-cash impairment warning + CELSYS FY25 exact values
gate('RUNWAY-1', '財報零營收支撐月數、非現金減損旗標與 CELSYS FY25（1.68 倍／7.5 個月）', () => {
  const zeroDenom = Finance.annual([{ fy: 'FY26', period_end: '2026-12-31', revenue_m: 100, op_income_m: 100, cash_m: 50, curr_liab_m: 20 }], 'case')[0];
  assert.strictEqual(zeroDenom.zeroRevRunwayMonths, null);
  const t25 = Finance.annual(secCache.TTWO.rows, 'case').find(r => r.fy === 'FY25');
  assert.strictEqual(t25.nonCashHeavy, true);
  assert(near(t25.zeroRevRunwayMonths, 1465.5 / ((5633.6 + 4391.1) / 12), 1e-4));
  const c25 = Finance.annual(secCache.CELSYS_3663.rows, 'case').find(r => r.fy === 'FY25');
  assert(near(c25.cashCoverage, 1.68, 0.01), `CELSYS FY25 cashCoverage=${c25.cashCoverage}`);
  assert(near(c25.zeroRevRunwayMonths, 7.5, 0.1), `CELSYS FY25 runway=${c25.zeroRevRunwayMonths}`);
});

// RUNWAY-2: simulation runway edges
gate('RUNWAY-2', '試算端零營收支撐月數邊界（0 現金顯示 0、0 支出不爆 Infinity）', () => {
  const base = { id: 'clip', name: 'C', cur: 'JPY', n: 100, a: 100, k: 100, buy: 6900, sub: 3000, renew: 3000, term: 12, months: 36, retain: 100, newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0 };
  const r0 = Finance.forecast({ ...base, firstCash: 0, monthly: 25000 }).runway;
  assert.strictEqual(r0.state, 'ok');
  assert.strictEqual(r0.months, 0);
  const rz = Finance.forecast({ ...base, firstCash: 50000, monthly: 0 }).runway;
  assert.strictEqual(rz.state, 'zero_burn');
  assert.strictEqual(rz.months, null);
});

// INDEX-1: CELSYS vs Adobe T0=100 transition index & negative base blocking
gate('INDEX-1', 'T0=100 轉型指數（CELSYS 202.5 含口徑標記 / Adobe 35.8 / 負基期封鎖）', () => {
  const cel = Finance.opIndexSeries(secCache.CELSYS_3663.rows, 'op_income_m', 'FY22', 'FY25');
  assert.deepStrictEqual(cel.points.map(p => p.index1), [100, 92.3, 146.4, 202.5]);
  assert.strictEqual(cel.points[3].scopeChanged, true);
  assert(near(cel.points[3].sameScopeYoyPct, 4.18, 0.05));
  const adb = Finance.opIndexSeries(secCache.ADBE_2013_CASE.rows, 'op_income_m', 'FY12', 'FY15');
  assert.deepStrictEqual(adb.points.map(p => p.index1), [100, 35.8, 35, 76.5]);
  const neg = Finance.opIndexSeries(secCache.U.rows, 'op_income_m');
  assert.strictEqual(neg, null);
});

// CROSS-1: non-monotonic sawtooth crossover & 300 random invariant checks
gate('CROSS-1', '非單調鋸齒波交叉月防呆 ＋ 300 組隨機模擬充要不變量', () => {
  const saw = {
    id: 'own', name: 'Saw', cur: 'USD', n: 100, a: 100, k: 100,
    buy: 60, sub: 35, renew: 38, term: 12, months: 24,
    retain: 100, newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0,
    firstCash: null, monthly: null, feePct: 0, varSub: 1, varBuy: 0, cac: 0, discountPct: 0
  };
  const simSaw = Finance.forecast(saw);
  assert.strictEqual(simSaw.crossover[0].firstCrossM, 13);
  assert.strictEqual(simSaw.crossover[0].sustainedCrossM, null);
  assert.strictEqual(simSaw.crossover[0].relapsed, true);

  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 300; i++) {
    const term = rnd() < 0.5 ? 1 : 12;
    const months = [12, 24, 36, 48][Math.floor(rnd() * 4)];
    const a = 1 + Math.floor(rnd() * 100);
    const p = {
      id: 'own', name: 'R', cur: 'USD', n: 100, a, k: Math.floor(rnd() * (a + 1)),
      buy: 20 + Math.floor(rnd() * 400), sub: 5 + Math.floor(rnd() * 100), renew: 5 + Math.floor(rnd() * 100),
      term, months, retain: Math.floor(rnd() * 101), newcomers: Math.floor(rnd() * 20),
      take: Math.floor(rnd() * 101), share: Math.floor(rnd() * 101), rescue: Math.floor(rnd() * 101),
      extra: Math.floor(rnd() * 200), firstCash: null, monthly: null,
      feePct: Math.floor(rnd() * 31), varSub: Math.floor(rnd() * 5), varBuy: Math.floor(rnd() * 10),
      cac: Math.floor(rnd() * 20), discountPct: Math.floor(rnd() * 15)
    };
    const sim = Finance.forecast(p);
    for (const mIdx of [0, 1]) {
      const hasSust = sim.crossover[mIdx].sustainedCrossM !== null;
      const endGe = sim.econStats[mIdx].npvContrib >= sim.econStats[2].npvContrib - 1e-6;
      assert.strictEqual(hasSust, endGe, `Mismatch at i=${i} mode=${mIdx}: sustained=${sim.crossover[mIdx].sustainedCrossM}, diff=${sim.econStats[mIdx].npvContrib - sim.econStats[2].npvContrib}`);
    }
  }
});

// UE-1: exact conservation between unitEconomics and forecast
gate('UE-1', '單位經濟學與 forecast() 逐月折現精確守恆（誤差 < 1e-6）', () => {
  for (const term of [1, 12]) {
    for (const retain of [0, 100]) {
      for (const discountPct of [0, 8, 15]) {
        const a = 50;
        const p = {
          id: 'own', name: 'UE', cur: 'USD', n: a, a, k: retain === 100 ? a : 0,
          buy: 120, sub: 45, renew: 39, term, months: 36, retain,
          newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0,
          firstCash: null, monthly: null, feePct: 15, varSub: 3.5, varBuy: 5, cac: 0, discountPct
        };
        const ue = Finance.unitEconomics(p);
        const sim = Finance.forecast(p);
        assert(near(a * ue.horizonClv, sim.econStats[0].npvContrib, 1e-4), `term=${term} retain=${retain} r=${discountPct}: ${a * ue.horizonClv} vs ${sim.econStats[0].npvContrib}`);
      }
    }
  }
});

// UE-2: LTV/CAC definition & zero CAC guard
gate('UE-2', 'LTV/CAC 分子未扣 CAC 恆等式與零 CAC 防呆', () => {
  const base = {
    id: 'clip', name: 'C', cur: 'JPY', n: 100, a: 100, k: 80,
    buy: 6900, sub: 3000, renew: 3000, term: 12, months: 36, retain: 80,
    newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0,
    firstCash: null, monthly: null, feePct: 15, varSub: 25, varBuy: 150, cac: 1000, discountPct: 5
  };
  const ue = Finance.unitEconomics(base);
  assert(near(ue.clvToCac - 1, ue.netClvAfterCac / base.cac, 1e-7));
  const ue0 = Finance.unitEconomics({ ...base, cac: 0 });
  assert.strictEqual(ue0.clvToCac, null);
  assert.strictEqual(ue0.cacPaybackMonths, null);
});

// OV-1: single-field cash transient safety
gate('OV-1', '首頁單欄資金暫態不崩潰且不偷補 0', () => {
  const r = Finance.normalizePlanForSim({ id: 'clip', cur: 'JPY', n: 100, a: 80, k: 60, firstCash: 10000, monthly: null });
  assert.strictEqual(r.cashIncomplete, true);
  assert.strictEqual(r.simPlan.firstCash, null);
  assert.strictEqual(r.simPlan.monthly, null);
});

// OV-2: clamping n >= a >= k
gate('OV-2', '調降原人數 n 自動維持 0 <= k <= a <= n', () => {
  const r = Finance.normalizePlanForSim({ id: 'band', cur: 'USD', n: 50, a: 100, k: 63, firstCash: null, monthly: null });
  assert.strictEqual(r.simPlan.n, 50);
  assert.strictEqual(r.simPlan.a, 50);
  assert.strictEqual(r.simPlan.k, 50);
});

// VOI-1: variable cost deficit triggers funding blocker
gate('VOI-1', '變動成本造成赤字時 Blocker 不漏報', () => {
  const p = {
    id: 'own', name: 'V', cur: 'USD', n: 100, a: 100, k: 100,
    buy: 100, sub: 60, renew: 60, term: 12, months: 24, retain: 100,
    newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0,
    firstCash: 1000, monthly: 500, feePct: 0, varSub: 10, varBuy: 0, cac: 0, discountPct: 0
  };
  const voi = Finance.voiPriorities(p);
  assert(voi.blocker.some(b => b.item.includes('過渡期營運資金')), 'Expected funding blocker under variable costs');
});

// G1: forbidden residual strings absent from UI
gate('G1', '零殘留與正確組員檢查（無第二組／答辯／尚未施測／demo.html／EVPI）', () => {
  const files = ['index.html', 'ui.js', 'app.js', 'decision.js', 'reports.js', 'start.js'];
  const banned = ['財務管理 第二組', '老師可能提出', '答辯', '尚未施測', '寫死 6%', 'demo.html', 'verify_vv.js', 'EVALUATION_12_CRITERIA', 'EVPI', '8.4 分'];
  for (const f of files) {
    const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const w of banned) {
      assert(!txt.includes(w), `${f} contains banned text: "${w}"`);
    }
  }
  const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['陳緯鴻', '吳金洋', '陳彥廷', '翁睿宏', '李緯宸']) {
    assert(idxHtml.includes(m), `index.html missing team member: ${m}`);
  }
  const asst = fs.readFileSync(path.join(ROOT, 'assistant.js'), 'utf8');
  assert(!asst.includes("'剛需分數為什麼不是 8.4 分？'"), 'assistant.js still has 8.4 quick prompt!');
  assert(!asst.includes("'雙軌維護費憑什麼不能寫死 6%？'"), 'assistant.js still has 6% quick prompt!');
});

// G3: Slide facts & 4 thesis URLs present
gate('G3', '31 頁簡報核心數據與四篇台灣碩論永久連結齊全', () => {
  const dec = fs.readFileSync(path.join(ROOT, 'decision.js'), 'utf8');
  const rep = fs.readFileSync(path.join(ROOT, 'reports.js'), 'utf8');
  for (const u of ['tjy6ft', 'va38wb', 'n25463', 'e3btka']) {
    assert(rep.includes(`https://hdl.handle.net/11296/${u}`), `reports.js missing thesis link ${u}`);
  }
  for (const s of ['風險交換', '2×2 矩陣', '219', '86', '55%', '47.1%', '75.0%', '19.7%', '0.530', '4.14', '2,190', '3,090', '30%', '15%']) {
    assert((dec + rep).includes(s), `Missing slide fact: ${s}`);
  }
  assert(rep.includes('−16.98%') && rep.includes('+31.8%') && rep.includes('3.7 倍'), 'Missing P.23 reconciliation facts');
});

// G5: assistant no false-positive blocking + comma-number what-if
gate('G5', '助教零誤殺簡報核心提問 ＋ 千位數漲價 What-If 重算', () => {
  assert.strictEqual(AssistantLogic.evidenceLimit('為什麼迫切剛需才有定價權？', {}), '');
  assert.strictEqual(AssistantLogic.evidenceLimit('雙軌制跟平台抽成 15% 成本怎麼取捨？', {}), '');
  assert(AssistantLogic.slideConceptAnswer('為什麼迫切剛需才有定價權？').includes('0.530'));
  assert(AssistantLogic.slideConceptAnswer('雙軌制跟平台抽成 15% 成本怎麼取捨？').includes('15%'));
  const wi = AssistantLogic.computeWhatIf('如果只漲到 2,500 元呢？', {
    tab: 'price',
    priceCase: { n: 1000, oldP: 2190, newP: 3090, kept: 720, downKept: 180, downPrice: 2190, unitVarCost: 480, downVarCost: 160, cur: 'TWD' },
    Fin: Finance
  });
  assert(wi && wi.summary.includes('876 人'), `Expected 876 人 for 2,500, got: ${wi?.summary}`);
});

console.log(`\n共通過 ${passed} 項檢核關卡！`);
