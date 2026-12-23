'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Finance = require('../engine.js');
const AssistantLogic = require('../assistant.js');

const ROOT = path.resolve(__dirname, '..');
const EPS = 1e-6;
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;

// Deterministic PRNG (Mulberry32) so tests are 100% reproducible
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261221);
const rInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

console.log('=== 1. 四大決策轉折值與反例基準驗證 ===');

// Benchmark 1: Bandicam 63 / 62
const b1 = Finance.threshold({ n: 100, a: 100, buy: 53.9, sub: 33.26, renew: 33.26, term: 12, cur: 'USD' });
assert.strictEqual(b1.need, 63);
assert.strictEqual(b1.possible, true);
assert(near(b1.prev, -1.88), `Bandicam prev expected -1.88, got ${b1.prev}`);
assert(near(b1.delta, 31.38), `Bandicam delta expected 31.38, got ${b1.delta}`);
const b1_80 = Finance.threshold({ n: 100, a: 80, buy: 53.9, sub: 33.26, renew: 33.26, term: 12, cur: 'USD' });
assert.strictEqual(b1_80.possible, false);
assert(near(b1_80.best, -68.40), `Bandicam 80 best expected -68.40, got ${b1_80.best}`);
console.log('[PASS] 基準一：Bandicam 100 人（63 人 +$31.38 vs 62 人 -$1.88；80 人改訂無解 -$68.40）');

// Benchmark 2: Repricing 66 -> 52 & avoidable variable cost counter-example
const b2 = Finance.incrementalPricing({ n: 66, oldPrice: 100, newPrice: 125, kept: 52, unitVarCost: 10 });
assert.strictEqual(b2.need, 53);
assert.strictEqual(b2.maxLoss, 13);
assert.strictEqual(b2.counterKept, 52);
assert(near(b2.counterDelta, -100), `Expected counterDelta -100, got ${b2.counterDelta}`);
assert(near(b2.baseReceipts, 6600));
assert(near(b2.newReceipts, 6500));
assert(near(b2.receiptDelta, -100));
assert(near(b2.oldVarTotal, 660));
assert(near(b2.newVarTotal, 520));
assert(near(b2.avoidedCost, 140));
assert(near(b2.oldContrib, 5940));
assert(near(b2.newContrib, 5980));
assert(near(b2.contribDelta, 40));
assert(near(b2.exactSwitchingCost, 100 / 14, 1e-9));
assert(near(b2.switchingCost, 7.15));
assert(near(b2.belowSwitchingCost, 7.14));
assert(near(b2.belowSwitchingDelta, -0.04));
assert(near(b2.atSwitchingDelta, 0.10));
assert.strictEqual(b2.needContrib, 52);
console.log('[PASS] 基準二：66→52 漲價反例（收款 -100、邊際貢獻 +40、轉折成本 7.15 [+0.10] vs 7.14 [-0.04]）');

// Benchmark 3: CELSYS dual-track extra fee 1,500 / 1,501
const clipDualBase = {
  id: 'clip', name: 'CLIP', cur: 'JPY', n: 100, a: 80, k: 80,
  buy: 6900, sub: 3000, renew: 3000, term: 12, months: 36,
  retain: 100, newcomers: 0, take: 100, share: 50, rescue: 100,
  extra: 0, firstCash: null, monthly: null
};
const b3 = Finance.forecast(clipDualBase);
assert(near(b3.load, 1500));
assert(near(b3.loadAffordable, 1500));
assert(near(b3.loadCounterDiff, -36));
const b3Over = Finance.forecast({ ...clipDualBase, extra: 1501 });
assert(near(b3Over.stats[1].end - Math.max(b3Over.stats[0].end, b3Over.stats[2].end), -36));
console.log('[PASS] 基準三：CELSYS 雙軌 36 個月加費上限（1,500 達標 vs 1,501 落後 36 日圓）');

// Benchmark 4: CELSYS pure subscription monthly spending cap 25,000 / 25,001
const clipCapBase = {
  id: 'clip', name: 'CLIP', cur: 'JPY', n: 100, a: 100, k: 100,
  buy: 6900, sub: 3000, renew: 3000, term: 12, months: 36,
  retain: 100, newcomers: 0, take: 100, share: 50, rescue: 100,
  extra: 0, firstCash: 0, monthly: 25000
};
const b4Lim = Finance.monthlyLimit(clipCapBase);
assert(near(b4Lim.admissible, 25000));
assert.strictEqual(b4Lim.when, 12);
assert(near(b4Lim.counterDeficit, 12));
const b4Ok = Finance.forecast(clipCapBase);
assert.strictEqual(b4Ok.stats[0].neg, -1);
const b4Over = Finance.forecast({ ...clipCapBase, monthly: 25001 });
assert.strictEqual(b4Over.stats[0].neg, 12);
assert(near(b4Over.paths[0][12], -12));
console.log('[PASS] 基準四：CELSYS 純訂閱 36 個月支出上限（25,000 達標 vs 25,001 第 12 月缺 12 日圓）');

console.log('\n=== 2. 5,000 組門檻交叉驗證 ＋ 1,000 組增額定價反推驗證 ===');

for (let i = 0; i < 5000; i++) {
  const n = i < 50 ? i + 1 : rInt(1, 20000);
  const a = i === 0 ? 0 : rInt(0, n);
  const buy = rInt(100, 500000) / 100;
  const sub = rInt(1, 500000) / 100;
  const renew = rInt(1, 500000) / 100;
  const term = rand() < 0.5 ? 1 : 12;
  const feePct = i % 3 === 0 ? 0 : rInt(0, 35);
  const varSub = i % 3 === 0 ? 0 : rInt(0, 500) / 100;
  const varBuy = i % 3 === 0 ? 0 : rInt(0, 2000) / 100;
  const discountPct = i % 4 === 0 ? 0 : rInt(0, 20);
  const t = Finance.threshold({ n, a, buy, sub, renew, term, feePct, varSub, varBuy, discountPct });

  // Nominal exact cent boundary check
  assert(t.at(t.need) + 1e-7 >= t.target, `Case ${i}: at(need) < target`);
  if (t.need > 0) {
    assert(t.at(t.need - 1) < t.target - 1e-7, `Case ${i}: at(need-1) >= target`);
  }
  assert.strictEqual(t.possible, t.need <= a);

  // Contribution boundary check when active & feasible
  const c = t.contrib;
  if (c.needContrib !== null && c.netSubRenew > 1e-9) {
    assert(c.atK(c.needContrib) + 1e-5 >= c.targetContrib, `Case ${i}: contrib at(need) < target`);
    if (c.needContrib > 0) {
      assert(c.atK(c.needContrib - 1) < c.targetContrib - 1e-5, `Case ${i}: contrib at(need-1) >= target`);
    }
  }
}
console.log('[PASS] 5,000 組兩期收款與邊際貢獻現值門檻邊界交叉驗證通過');

for (let i = 0; i < 1000; i++) {
  const n = rInt(2, 5000);
  const oldPrice = rInt(100, 100000) / 100;
  const newPrice = rInt(100, 150000) / 100;
  const kept = rInt(0, n);
  const downKept = rand() < 0.35 ? rInt(0, n - kept) : 0;
  const unitVarCost = rInt(0, 50000) / 100;
  const downPrice = downKept > 0 ? rInt(100, 100000) / 100 : null;
  const downVarCost = downKept > 0 ? (rand() < 0.5 ? unitVarCost : rInt(0, 50000) / 100) : null;
  const res = Finance.incrementalPricing({ n, oldPrice, newPrice, kept, downKept, unitVarCost, downPrice, downVarCost });

  // Verify accounting identity: contribDelta === receiptDelta + avoidedCost
  assert(near(res.contribDelta, res.receiptDelta + res.avoidedCost, 1e-4), `Inc ${i}: identity mismatch`);
  // Verify repricing boundary
  assert(res.need * res.newPrice + 1e-6 >= res.baseReceipts);
  if (res.need > 0) assert((res.need - 1) * res.newPrice < res.baseReceipts - 1e-6);
  // Verify switching cost cent boundary
  if (!res.alreadyCovered && !res.switchingImpossible) {
    assert(res.atSwitchingDelta >= -1e-6, `Inc ${i}: atSwitchingDelta < 0`);
    assert(res.belowSwitchingDelta < 1e-6, `Inc ${i}: belowSwitchingDelta >= 0`);
  }
}
console.log('[PASS] 1,000 組增額定價、降級分流與未知成本反推轉折值驗證通過');

console.log('\n=== 3. 300 組逐月批次、現值、支出上限與敏感度驗證 ===');

for (let i = 0; i < 300; i++) {
  const cur = ['USD', 'JPY', 'TWD'][i % 3];
  const term = rand() < 0.4 ? 1 : 12;
  const months = [12, 24, 36, 48, 60, 120][rInt(0, 5)];
  const n = rInt(10, 5000);
  const a = rInt(0, n);
  const k = rInt(0, a);
  const buy = cur === 'USD' ? rInt(1000, 50000) / 100 : rInt(500, 50000);
  const sub = cur === 'USD' ? rInt(100, 20000) / 100 : rInt(100, 20000);
  const renew = sub;
  const newcomers = rInt(0, 200);
  const take = rInt(0, 100);
  const retain = rInt(0, 100);
  const share = rInt(0, 100);
  const rescue = rInt(0, 100);
  const extra = cur === 'USD' ? rInt(0, 50000) / 100 : rInt(0, 50000);
  const funded = rand() < 0.7;
  const firstCash = funded ? rInt(0, 500000) : null;
  const monthly = funded ? rInt(0, 50000) : null;
  const feePct = i % 5 === 0 ? 0 : rInt(0, 30);
  const varSub = i % 5 === 0 ? 0 : rInt(0, 300) / 100;
  const varBuy = i % 5 === 0 ? 0 : rInt(0, 500) / 100;
  const cac = i % 5 === 0 ? 0 : rInt(0, 1000) / 100;
  const discountPct = i % 4 === 0 ? 0 : rInt(0, 15);

  const p = { id: 'own', name: 'Test', cur, n, a, k, buy, sub, renew, term, months, retain, newcomers, take, share, rescue, extra, firstCash, monthly, feePct, varSub, varBuy, cac, discountPct };
  const sim = Finance.forecast(p);

  // Cohort conservation
  let prevActive = 0;
  let sumRec = [0, 0, 0];
  for (const r of sim.rows) {
    assert(near(r.active, prevActive + r.joined - r.leaving, 1e-4), `Flow ${i} m=${r.m}: cohort mismatch`);
    prevActive = r.active;
    for (let j = 0; j < 3; j++) sumRec[j] += r.receipts[j];
  }
  for (let j = 0; j < 3; j++) {
    assert(near(sumRec[j], sim.stats[j].sum, Math.max(0.01, sumRec[j] * 1e-9)), `Flow ${i}: sumRec mismatch`);
    if (discountPct === 0) {
      assert(near(sim.econStats[j].npvContrib, sim.econStats[j].netContrib, Math.max(0.01, Math.abs(sim.econStats[j].netContrib) * 1e-9)), `Flow ${i}: NPV != nominal at 0%`);
    }
  }

  // Monthly spending cap boundary verification
  const lim = Finance.monthlyLimit(p);
  const atCap = Finance.forecast({ ...p, firstCash: lim.start, monthly: lim.admissible });
  assert(atCap.stats[0].low >= -1e-4, `Flow ${i}: cap failed at admissible`);
  const overCap = Finance.forecast({ ...p, firstCash: lim.start, monthly: +(lim.admissible + lim.step).toFixed(2) });
  assert(overCap.paths[0][lim.when] < -1e-6, `Flow ${i}: cap+step did not go negative at m=${lim.when}`);

  // Dual-track fee ceiling boundary verification
  if (sim.load >= 0) {
    const dualAt = Finance.forecast({ ...p, extra: sim.loadAffordable });
    const diffAt = dualAt.stats[1].sum - dualAt.loadAffordable * p.months - Math.max(dualAt.stats[0].sum, dualAt.stats[2].sum);
    assert(diffAt >= -1e-4, `Flow ${i}: dual loadAffordable failed`);
  }

  // Check dormant detection on 24m annual 0 newcomers
  if (i === 0) {
    const sens24 = Finance.sensitivity({ ...p, term: 12, months: 24, newcomers: 0, a: 100, n: 100, k: 63 });
    const retItem = sens24.items.find(x => x.key === 'retain');
    assert(retItem && retItem.dormantReason.includes('尚未到期'), 'Expected dormantReason for 24m annual zero-newcomer retain');
  }
}
console.log('[PASS] 300 組逐月批次守恆、折現 NPV、支出上限與雙軌加費邊界驗證通過');

// Explicitly verify dormant detection on Bandicam default
const bandSens = Finance.sensitivity({
  id: 'band', name: 'Bandicam 2027', cur: 'USD', n: 100, a: 100, k: 63,
  buy: 53.9, sub: 33.26, renew: 33.26, term: 12, months: 24,
  retain: 100, newcomers: 0, take: 100, share: 50, rescue: 100, extra: 0,
  firstCash: null, monthly: null, feePct: 0, varSub: 0, varBuy: 0, cac: 0, discountPct: 0
});
const bandRetain = bandSens.items.find(x => x.key === 'retain');
assert(bandRetain.dormantReason.includes('尚未到期'), 'Bandicam 24m retain must report dormant horizon!');
console.log('[PASS] 觀察期未到期偵測通過（24 個月年繳零新客 → 正確標註 retain 尚未到期，非長期不重要）');

// Verify realistic business scenarios run cleanly
const celsysScale = {
  id: 'clip', name: 'CLIP Scale', cur: 'JPY', n: 10000, a: 6500, k: 5000,
  buy: 6900, sub: 3000, renew: 3000, term: 12, months: 36,
  retain: 78, newcomers: 350, take: 65, share: 60, rescue: 75, extra: 1200000,
  firstCash: 80000000, monthly: 4500000, feePct: 10, varSub: 25, varBuy: 150, cac: 400, discountPct: 5
};
const csSim = Finance.forecast(celsysScale);
const csMat = Finance.decisionMatrix(celsysScale);
const csVoi = Finance.voiPriorities(celsysScale);
assert.strictEqual(csMat.cells.length, 5);
assert(csSim.econStats[0].npvContrib < csSim.econStats[0].netContrib);
assert(Array.isArray(csVoi.priority) && Array.isArray(csVoi.blocker) && Array.isArray(csVoi.lowPriority));

const adobeJ = {
  id: 'own', name: 'Adobe J-Curve', cur: 'USD', n: 5000, a: 3600, k: 3060,
  buy: 699, sub: 360, renew: 360, term: 12, months: 48,
  retain: 85, newcomers: 180, take: 85, share: 70, rescue: 60, extra: 25000,
  firstCash: 1800000, monthly: 260000, feePct: 5, varSub: 4, varBuy: 15, cac: 45, discountPct: 8
};
const ajSim = Finance.forecast(adobeJ);
assert(ajSim.econStats[0].cashLow < adobeJ.firstCash);
console.log('[PASS] 商業實務情境（CELSYS 萬人雙軌 / Adobe J-Curve）與決策矩陣／VOI 通過');

// Safety check: no JS file contains literal closing script tag
const jsFiles = ['engine.js', 'files.js', 'ui.js', 'app.js', 'reports.js', 'assistant.js', 'decision.js', 'start.js'];
for (const jf of jsFiles) {
  const txt = fs.readFileSync(path.join(ROOT, jf), 'utf8').toLowerCase();
  assert(!txt.includes('</script'), `Forbidden literal closing script tag found in ${jf}`);
}
console.log('[PASS] 離線打包安全檢查通過（所有 JS 檔無未跳脫 closing script 標籤）');

console.log('\n=== 4. 反白定位、What-If 重算與證據邊界防禦驗證 ===');
const priceNotes = {
  priceFloor: {
    title: '維持原收款的最低付費人數',
    value: '53 人',
    steps: [
      '原收款 66 × NT$100 ＝ NT$6,600。',
      '除以新價格 NT$125，向上取整為 53 人。',
      '最多可少 13 人（÷ 原客 66 人 × 100% ＝ 19.7%，此時差額 NT$25）。'
    ],
    limit: '只比較同一期間名目收款。'
  },
  switchAvoid: {
    title: '使邊際貢獻追平的單位可避免成本 c*',
    value: 'NT$7.15／人',
    steps: ['令 -100 + 14 × c = 0，解得 c = 7.142857。'],
    limit: '假設留存與離開成本相同。'
  }
};
for (const q of ['19.7%', '原客最多可少 13 人，約 19.7%。', '原客最多可少 13 人，約 19.7%']) {
  const hit = AssistantLogic.noteForQuery(q, priceNotes, ['priceFloor']);
  assert.strictEqual(hit, 'priceFloor', `Expected priceFloor for highlight "${q}", got "${hit}"`);
}
console.log('[PASS] 反白定位容錯通過（"19.7%" 及含/不含句號整句皆命中 priceFloor）');

const origPc = { id: 'counter66', n: 66, oldP: 100, newP: 125, kept: 52, downKept: 0, downPrice: 100, unitVarCost: 10, downVarCost: 10, cur: 'TWD' };
const wi110 = AssistantLogic.computeWhatIf('那如果只漲到 110 元呢？', { tab: 'price', priceCase: origPc, Fin: Finance });
assert(wi110 && wi110.kind === 'price', 'What-If must parse 110 元');
assert.strictEqual(origPc.newP, 125, 'What-If must NOT mutate original priceCase');
assert(wi110.summary.includes('60 人') && wi110.summary.includes('6 人'), `Unexpected 110 summary: ${wi110.summary}`);
console.log('[PASS] What-If 追問重算通過（66人 100→110元 精確算出 60人／最多少 6人，未污染原設定）');

assert(AssistantLogic.evidenceLimit('為什麼剛需是 8.4 分？', priceNotes).includes('沒有可核對的「剛需分數」'));
assert(AssistantLogic.evidenceLimit('雙軌成本憑什麼是 6%？', priceNotes).includes('沒有「雙軌固定佔幾 % 維護費」'));
assert(AssistantLogic.evidenceLimit('客戶是不是不爽才退訂、被迫留下的？', priceNotes).includes('無法得知客戶的真實動機'));
assert.strictEqual(AssistantLogic.stripLatex('$$\\frac{6600}{125}$$'), '(6600) ÷ (125)');
console.log('[PASS] 證據邊界攔截與 LaTeX 淨化驗證通過');

console.log('\n全部驗證通過！Exit 0.');
