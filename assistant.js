/* Multi-turn Financial Assistant, DOM highlight context locator, and deterministic What-If recalculator.
   Math stays strictly in Finance.*; Gemini explains concepts & interprets exact program outputs. */
'use strict';

const AssistantLogic = (() => {
  const unknownText = '單憑目前價格或財報數字，無法得知客戶的真實動機與未來實際續訂率。請查同一批到期客戶的實際續約、降級、退款與客服紀錄；現在可以先拉動畫面的改訂／續訂滑桿測試最壞情況。';

  function evidenceLimit(q, notes = {}) {
    const s = String(q || '').trim();
    if (!s) return '';
    if (/(?:剛需|刚需)\s*分數|不可替代分|(?:^|[^\d.])8\.4\s*分/.test(s) || (/^8\.4$/.test(s) && !Object.values(notes).some(n => n.value === '8.4'))) {
      return '沒有可核對的「剛需分數」或「不可替代度」公式。營業利益率、遞延收入與客戶必須使用某產品是不同概念；本網站不採用缺乏依據的評分，請改看可重算的續訂門檻、現金跑道與現金水位。';
    }
    if (/雙軌|双轨|維護|维护/.test(s) && /(?:憑什麼|凭什么|寫死|写死|固定)/.test(s) && /[%％]/.test(s)) {
      return '沒有「雙軌固定佔幾 % 維護費」這種通用常數。請到「現金跑道與轉型」查看雙軌每月最多可多花多少（固定金額上限），再和公司內部實際維護工時與客服預算比較。';
    }
    if (/滿意|满意|反感|負評|负评|不爽|被迫|不得不|真的會|實際會|真實續|實際續訂率|會有幾人|忠誠|忠诚|願意留下/.test(s)) {
      return unknownText;
    }
    if (/為什麼|为什么|依據|根据|哪來|從哪/.test(s) && /(?:^|\D)100\s*(人|位|個|个|名)/.test(s) && /首批|原本|假設|假设|一開始|客群|選用|採用|設定/.test(s)) {
      return '這裡的 100 人只是方便把「人數」跟「百分比」直接對照的示範基數，並不代表任何公司的真實客戶數。你可以直接改成自己的客群人數。';
    }
    return '';
  }

  function slideConceptAnswer(q) {
    const s = String(q || '').trim();
    if (/剛需|定價權|獨特性|β/.test(s) && !/分數|8\.4/.test(s)) {
      return '依簡報 P.18 引用范羽忻（2025, N=351）實證：**「獨特性」（β = 0.530, p < 0.001）** 是所有影響繼續訂閱意願因子中的第一名。定價權不是訂閱制給的，而是「**不可取代的獨特性 ＋ 迫切剛需**」給的——當消費者覺得非用不可，對價格漲幅就沒那麼敏感；反過來說，若缺乏剛需卻強綁漲價或塞廣告（4.14/5 分想退訂），就會引爆退訂潮。';
    }
    if (/雙軌|平台|抽成|15%|30%/.test(s) && !/憑什麼|寫死|固定/.test(s)) {
      return '依簡報 P.24，行動端訂閱須付通路抽成（**Apple 首年 30%／次年 15%、Google Play 15%**），而官網直售買斷通常只需負擔金流手續費（約 **3%**）。因此雙軌制的財務取捨是：**保留電腦官網買斷以維持高毛利並服務拒訂用戶，同時用行動端訂閱穩托底盤**，但必須控管每月雙版維護費不超過畫面算出的上限。';
    }
    if (/沈默|沉默|219|86|55%|殭屍|忘記退訂/.test(s)) {
      return '依簡報 P.9–10，C+R Research（轉引自姚柏宏 2025, p.8）發現消費者實際月訂閱支出為 **美金 $219**，超出原先預期 **$86 達 2.5 倍**，Z 世代中有 **55%** 處於遺忘卻持續繳費的「沈默扣款」狀態；但這並不是護城河，長期會引爆訂閱疲勞與退訂。';
    }
    return '';
  }

  function extractNums(v) {
    return (String(v ?? '').replaceAll(',', '').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
  }

  function noteForQuery(rawQuery, notes = {}, nearbyKeys = []) {
    const q = String(rawQuery || '').trim().toLowerCase();
    const keys = Object.keys(notes || {});
    if (!keys.length) return '';
    if (!q) return (nearbyKeys || []).find(k => Object.hasOwn(notes, k)) || keys[0];

    const nearbySet = new Set((nearbyKeys || []).filter(k => Object.hasOwn(notes, k)));
    const exact = keys.filter(k => q === String(notes[k].value).toLowerCase() || q === String(notes[k].title).toLowerCase());
    if (exact.length === 1) return exact[0];
    const exactNear = exact.filter(k => nearbySet.has(k));
    if (exactNear.length === 1) return exactNear[0];

    const asked = extractNums(q);
    const hasOnlyHardBlock = asked.length === 0 && !!evidenceLimit(q, notes);
    if (hasOnlyHardBlock) return '';

    const routes = [
      [/現金支撐|跑道|runway/, ['ovCash', 'coRunway']],
      [/含金量|ocf\s*\/\s*淨利/, ['eqState', 'ocf']],
      [/clv|終身價值|ltv|cac|回本期/, ['unitClv', 'ovKeep']],
      [/邊際貢獻.*門檻|含成本.*門檻|折現.*門檻/, ['contribMin']],
      [/可避免|轉折成本|c\*|7\.15|7\.14|省下.*成本/, ['switchAvoid']],
      [/npv|淨現值|折現|實賺/, ['ovWinner', 'ovNpv0', 'ovNpv1', 'ovNpv2']],
      [/月底現金|月底餘額|這個月缺|上月底/, ['selectedBalance']],
      [/固定支出.*上限|每月.*最多.*花|支出上限|25,?000|25,?001/, ['monthlyCap', 'ovSw4']],
      [/雙軌.*加費|雙軌.*維護|1,?500|1,?501/, ['ceiling', 'ovSw3']],
      [/後續|往後|續訂率|續訂比例|續約比例/, ['later', 'ovSw2']],
      [/當月|本月|到期/, ['selectedMonth']],
      [/漲價|調價|最多可少|原客.*少|留.*人.*%|流失.*%|19\.7/, ['priceFloor']],
      [/差額|多收|還差/, ['difference']],
      [/最低|門檻|幾人|几人|人數|怎麼算|續訂|續約/, ['minimum', 'priceFloor', 'ovKeep', 'ovSw1']],
      [/補回|下降|補足|抵銷/, ['offset']],
      [/去年|同月|增減/, ['net']],
      [/現金及存款|流動負債|現金倍數/, ['coverage']],
      [/利益率/, ['margin']],
      [/現金流/, ['ocf']],
      [/年增/, ['annualChange']]
    ];

    let bestKey = '';
    let bestScore = 0;

    for (const k of keys) {
      const n = notes[k];
      let score = 0;
      if (nearbySet.has(k)) score += 28;
      const titleLow = String(n.title || '').toLowerCase();
      const valLow = String(n.value || '').toLowerCase();
      if (titleLow && (q.includes(titleLow) || titleLow.includes(q))) score += 22;
      if (valLow && q.includes(valLow)) score += 22;

      for (const [re, targetKeys] of routes) {
        if (re.test(q) && targetKeys.includes(k)) {
          score += 26;
          break;
        }
      }

      if (asked.length) {
        const seenNums = extractNums([n.value, n.title, ...(n.steps || [])].join(' '));
        let hit = 0;
        for (const a of asked) {
          if (seenNums.some(sn => Math.abs(sn - a) <= (a >= 100 ? 0.5 : 0.06))) {
            hit++;
          }
        }
        if (hit > 0) {
          score += 20 * (hit / asked.length) + hit * 5;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestKey = k;
      }
    }

    return bestScore >= 20 ? bestKey : '';
  }

  function cnToInt(str) {
    const map = { '一': 1, '兩': 2, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    if (/^\d+$/.test(str)) return Number(str);
    return map[str] ?? null;
  }

  function stripLatex(raw) {
    let s = String(raw || '');
    s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) => inner.trim());
    s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => inner.trim());
    s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => inner.trim());
    s = s.replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\approx/g, '≈')
      .replace(/\\ge/g, '≥').replace(/\\le/g, '≤').replace(/\\neq/g, '≠');
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1) ÷ ($2)');
    return s;
  }

  function computeWhatIf(question, opts) {
    const q = String(question || '').trim();
    const { tab, plan, priceCase, Fin } = opts || {};
    if (!q || !Fin) return null;

    const round2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
    const fNum = (v, d = 2) => Number(v).toLocaleString('zh-TW', { maximumFractionDigits: d });

    // --- Price repricing what-if (works on #price or when explicitly asking about price hike) ---
    const isPriceContext = tab === 'price' || /漲價|漲到|漲至|只漲/.test(q);
    if (isPriceContext && priceCase) {
      const pc = {
        n: priceCase.n,
        oldPrice: priceCase.oldP,
        newPrice: priceCase.newP,
        kept: priceCase.kept,
        downKept: priceCase.downKept || 0,
        downPrice: priceCase.downPrice ?? priceCase.oldP,
        unitVarCost: priceCase.unitVarCost || 0,
        downVarCost: priceCase.downVarCost ?? priceCase.unitVarCost ?? 0,
        cur: priceCase.cur || 'TWD'
      };
      const curLabel = pc.cur;
      let nextPc = null;
      let changeTitle = '';

      const mNewPrice = q.match(/(?:只?漲到|只?漲至|調到|調至|價格改成|新價(?:改成|為|是)?|新單價(?:改成|為|是)?)\s*(?:NT\$|\$|¥|€)?\s*([\d,]+(?:\.\d{1,2})?)/);
      const mMoreLoss = q.match(/(?:再多走|多流失|再流失|多跑掉)\s*(\d+|一|兩|二|三|四|五)\s*(?:人|位|個)/);
      const mTotalLoss = !mMoreLoss && q.match(/(?:流失|少掉|走了)\s*(\d+)\s*(?:人|位|個)/);
      const mOnlyKeep = q.match(/(?:只留|剩下|只剩|留住|留下)\s*(\d+)\s*(?:人|位|個)/);
      const mCost = q.match(/(?:變動成本|可避免成本|省下成本|每人成本)\s*(?:改成|為|是|降到|升到|調到|設為)?\s*(?:NT\$|\$|¥)?\s*(\d+(?:\.\d{1,2})?)/);

      if (mNewPrice) {
        const np = Number(mNewPrice[1].replaceAll(',', ''));
        if (Number.isFinite(np) && np > 0) {
          nextPc = { ...pc, newPrice: np };
          changeTitle = `若新價格改為 ${fNum(np)} ${curLabel}（原基準 ${fNum(pc.newPrice)}）`;
        }
      } else if (mMoreLoss) {
        const delta = cnToInt(mMoreLoss[1]);
        if (delta !== null && delta > 0) {
          const nextKept = Math.max(0, pc.kept - delta);
          nextPc = { ...pc, kept: nextKept };
          changeTitle = `若再多流失 ${delta} 人（留存 ${pc.kept} → ${nextKept} 人）`;
        }
      } else if (mOnlyKeep) {
        const nk = Number(mOnlyKeep[1]);
        if (Number.isInteger(nk) && nk >= 0 && nk + pc.downKept <= pc.n) {
          nextPc = { ...pc, kept: nk };
          changeTitle = `若維持新價留存改為 ${nk} 人（原基準 ${pc.kept} 人）`;
        }
      } else if (mTotalLoss) {
        const loss = Number(mTotalLoss[1]);
        const nk = Math.max(0, pc.n - pc.downKept - loss);
        nextPc = { ...pc, kept: nk };
        changeTitle = `若總流失 ${loss} 人（維持新價留存 ${nk} 人）`;
      } else if (mCost) {
        const nc = Number(mCost[1]);
        if (Number.isFinite(nc) && nc >= 0) {
          nextPc = { ...pc, unitVarCost: nc, downVarCost: pc.downKept > 0 ? pc.downVarCost : nc };
          changeTitle = `若每人可避免變動成本改為 ${fNum(nc)} ${curLabel}（原基準 ${fNum(pc.unitVarCost)}）`;
        }
      }

      if (nextPc) {
        try {
          const baseR = Fin.incrementalPricing(pc);
          const nextR = Fin.incrementalPricing(nextPc);
          const baseLossPct = round2(baseR.maxLoss / baseR.n * 100);
          const nextLossPct = round2(nextR.maxLoss / nextR.n * 100);
          return {
            kind: 'price',
            title: changeTitle,
            baseInput: pc,
            newInput: nextPc,
            rows: [
              ['新單價', `${fNum(baseR.newPrice)} ${curLabel}`, `${fNum(nextR.newPrice)} ${curLabel}`],
              ['維持原收款最低留存', `${baseR.need} 人`, `${nextR.need} 人`],
              ['最多可流失人數（比例）', `${baseR.maxLoss} 人（${fNum(baseLossPct)}%）`, `${nextR.maxLoss} 人（${fNum(nextLossPct)}%）`],
              ['目前留存收款變化', `${fNum(baseR.receiptDelta)} ${curLabel}`, `${fNum(nextR.receiptDelta)} ${curLabel}`],
              ['邊際貢獻變化', `${fNum(baseR.contribDelta)} ${curLabel}`, `${fNum(nextR.contribDelta)} ${curLabel}`],
              ['反推轉折成本 c*', baseR.switchingCost === null ? '—' : `${fNum(baseR.switchingCost)} ${curLabel}`, nextR.switchingCost === null ? '—' : `${fNum(nextR.switchingCost)} ${curLabel}`]
            ],
            summary: `原設定 ${fNum(baseR.newPrice)} ${curLabel} 時，至少留 ${baseR.need} 人（最多少 ${baseR.maxLoss} 人，約 ${fNum(baseLossPct)}%）；改為新假設後，至少需留 ${nextR.need} 人（最多少 ${nextR.maxLoss} 人，約 ${fNum(nextLossPct)}%），收款變化 ${fNum(nextR.receiptDelta)}、邊際貢獻變化 ${fNum(nextR.contribDelta)} ${curLabel}。`,
            applyPatch: {
              type: 'price',
              data: {
                n: nextPc.n, oldP: nextPc.oldPrice, newP: nextPc.newPrice, kept: nextPc.kept,
                downKept: nextPc.downKept, downPrice: nextPc.downPrice,
                unitVarCost: nextPc.unitVarCost, downVarCost: nextPc.downVarCost, cur: nextPc.cur
              }
            }
          };
        } catch {
          return null;
        }
      }
    }

    // --- Lab / Flow / Overview what-if ---
    if (plan && ['lab', 'flow', 'overview'].includes(tab)) {
      let nextPlan = null;
      let changeTitle = '';
      const mAdoptPct = q.match(/(?:八成|80%|80％).*改訂|改訂.*(?:八成|80%|80％)/) ? 80
        : (q.match(/(?:改訂|轉訂).*?(\d{1,3})\s*[%％]/)?.[1] || q.match(/(\d{1,3})\s*[%％]\s*(?:的人)?(?:願意)?(?:改訂|轉訂)/)?.[1]);
      const mAdoptN = q.match(/(?:只有|如果|若|改成)\s*(\d+)\s*(?:人|位)\s*(?:願意)?(?:改訂|轉訂)/);
      const mRetain = q.match(/(?:後續|往後)?(?:續訂率|留存率|續約率)\s*(?:改成|降到|升到|為|是|只有)?\s*(\d{1,3})\s*[%％]/);
      const mMonths = q.match(/(?:看|延長到|拉長到|觀察|改成)\s*(12|24|36|48|60|120)\s*(?:個月|月)/);
      const mFee = q.match(/(?:抽成|費率|金流費?)\s*(?:改成|為|是|調到)?\s*(\d{1,2})\s*[%％]/);
      const mExtra = q.match(/(?:雙軌|維護費|加費)[^\d]{0,8}(\d+(?:\.\d{1,2})?)/);

      if (mAdoptN) {
        const na = Number(mAdoptN[1]);
        if (Number.isInteger(na) && na >= 0 && na <= plan.n) {
          nextPlan = { ...plan, a: na, k: Math.min(na, plan.k) };
          changeTitle = `若首批願意改訂改為 ${na} 人（原基準 ${plan.a} 人）`;
        }
      } else if (mAdoptPct) {
        const pctVal = Number(mAdoptPct);
        if (pctVal >= 0 && pctVal <= 100) {
          const na = Math.floor(plan.n * pctVal / 100);
          nextPlan = { ...plan, a: na, k: Math.min(na, plan.k) };
          changeTitle = `若首批願意改訂比例為 ${pctVal}%（${na} 人，原基準 ${plan.a} 人）`;
        }
      } else if (mRetain) {
        const nr = Number(mRetain[1]);
        if (nr >= 0 && nr <= 100) {
          nextPlan = { ...plan, retain: nr };
          changeTitle = `若往後每次續訂比例改為 ${nr}%（原基準 ${plan.retain}%）`;
        }
      } else if (mMonths) {
        const nm = Number(mMonths[1]);
        nextPlan = { ...plan, months: nm };
        changeTitle = `若觀察期改為 ${nm} 個月（原基準 ${plan.months} 個月）`;
      } else if (mFee) {
        const nf = Number(mFee[1]);
        if (nf >= 0 && nf <= 95) {
          nextPlan = { ...plan, feePct: nf };
          changeTitle = `若通路抽成與金流費改為 ${nf}%（原基準 ${plan.feePct || 0}%）`;
        }
      } else if (mExtra) {
        const ne = Number(mExtra[1]);
        if (Number.isFinite(ne) && ne >= 0) {
          nextPlan = { ...plan, extra: ne };
          changeTitle = `若雙軌每月額外支出改為 ${fNum(ne)} ${plan.cur}（原基準 ${fNum(plan.extra)}）`;
        }
      }

      if (nextPlan) {
        try {
          const baseS = Fin.forecast(plan);
          const nextS = Fin.forecast(nextPlan);
          const curLabel = plan.cur;
          const bt = baseS.trial, nt = nextS.trial;
          const noteDormant = (mRetain && Math.abs(baseS.econStats[0].netContrib - nextS.econStats[0].netContrib) < 1e-6)
            ? `（注意：在 ${nextPlan.months} 個月內尚未觸發受此比例影響的續約批次，所以本期數字不變，並非長期不重要。）` : '';
          return {
            kind: 'plan',
            title: changeTitle,
            rows: [
              ['兩期名目門檻', bt.possible ? `${bt.need} 人（可達）` : `無解（全續仍差 ${fNum(-bt.best)}）`, nt.possible ? `${nt.need} 人（可達）` : `無解（全續仍差 ${fNum(-nt.best)}）`],
              ['純訂閱全期淨貢獻', `${fNum(baseS.econStats[0].netContrib)} ${curLabel}`, `${fNum(nextS.econStats[0].netContrib)} ${curLabel}`],
              ['雙軌全期淨貢獻', `${fNum(baseS.econStats[1].netContrib)} ${curLabel}`, `${fNum(nextS.econStats[1].netContrib)} ${curLabel}`],
              ['買斷全期淨貢獻', `${fNum(baseS.econStats[2].netContrib)} ${curLabel}`, `${fNum(nextS.econStats[2].netContrib)} ${curLabel}`],
              ['雙軌月加費上限（名目）', baseS.load < 0 ? '零加費仍落後' : `${fNum(baseS.loadAffordable)} ${curLabel}`, nextS.load < 0 ? '零加費仍落後' : `${fNum(nextS.loadAffordable)} ${curLabel}`]
            ],
            summary: `${changeTitle}：兩期門檻${nt.possible ? `需續訂 ${nt.need} 人` : `無解（全續仍差 ${fNum(-nt.best)} ${curLabel}）`}；純訂閱淨貢獻 ${fNum(nextS.econStats[0].netContrib)}、雙軌 ${fNum(nextS.econStats[1].netContrib)}、買斷 ${fNum(nextS.econStats[2].netContrib)} ${curLabel}。${noteDormant}`,
            applyPatch: { type: 'plan', data: nextPlan }
          };
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  return { evidenceLimit, slideConceptAnswer, noteForQuery, extractNums, stripLatex, computeWhatIf };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AssistantLogic;
}

// --- Browser UI & Multi-Turn Assistant Controller ---
const aiState = {
  open: false,
  messages: [], // { role: 'user'|'model'|'formula'|'whatif'|'system'|'notice', ... }
  apiKey: '',
  serverHasKey: false,
  rememberKey: false,
  quote: null, // { text, sectionTitle, nearbyKeys }
  lastContextSig: '',
  busy: false
};

// Keep dialog #drawer purely for capitalPreview() ("財報起點") in reports.js
function openDrawer(title, body) {
  $('selected').hidden = true;
  $('dtitle').textContent = title;
  $('detail').innerHTML = body;
  if (!$('drawer').open) $('drawer').showModal();
  $('drawer').scrollTop = 0;
}
function closeDrawer() {
  if ($('drawer').open) $('drawer').close();
}
if (typeof document !== 'undefined' && $('drawer')) {
  $('drawer').addEventListener('close', () => {
    if (!$('drawer').open) $('detail').replaceChildren();
  });
}

function safeStoreGet(store, key) {
  try { return store.getItem(key) || ''; } catch { return ''; }
}
function safeStoreSet(store, key, val) {
  try { if (val) store.setItem(key, val); else store.removeItem(key); } catch {}
}
function safeStoreDel(store, key) {
  try { store.removeItem(key); } catch {}
}

function renderInlineMd(raw) {
  return String(raw || '').split(/(`[^`\n]+`)/g).map(part => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return `<code>${esc(part.slice(1, -1))}</code>`;
    }
    return esc(part).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  }).join('');
}

function renderSafeMarkdown(mdText) {
  const cleaned = AssistantLogic.stripLatex(mdText);
  const lines = String(cleaned || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let listType = null, para = [];
  const flushP = () => { if (para.length) { out.push(`<p>${para.join('<br>')}</p>`); para = []; } };
  const closeL = () => { if (listType) { out.push(`</${listType}>`); listType = null; } };
  for (const line of lines) {
    const t = line.trim();
    if (!t) { flushP(); closeL(); continue; }
    if (/^(-{3,}|\*{3,})$/.test(t)) { flushP(); closeL(); out.push('<hr>'); continue; }
    const h = t.match(/^(#{1,4})\s+(.+)$/);
    if (h) { flushP(); closeL(); out.push(`<h4>${renderInlineMd(h[2])}</h4>`); continue; }
    const bq = t.match(/^>\s?(.*)$/);
    if (bq) { flushP(); closeL(); out.push(`<blockquote>${renderInlineMd(bq[1])}</blockquote>`); continue; }
    const ul = line.match(/^\s*[-*•]\s+(.+)$/);
    if (ul) { flushP(); if (listType !== 'ul') { closeL(); out.push('<ul>'); listType = 'ul'; } out.push(`<li>${renderInlineMd(ul[1])}</li>`); continue; }
    const ol = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (ol) { flushP(); if (listType !== 'ol') { closeL(); out.push('<ol>'); listType = 'ol'; } out.push(`<li>${renderInlineMd(ol[1])}</li>`); continue; }
    closeL();
    para.push(renderInlineMd(t));
  }
  flushP(); closeL();
  return out.join('');
}

function currentContextSig() {
  if (state.tab === 'price') {
    const pc = typeof getPriceCase === 'function' ? getPriceCase() : {};
    return `漲價與流失｜${pc.n}人 ${pc.oldP}→${pc.newP} ${pc.cur || ''}`;
  }
  if (state.tab === 'company') return `企業財報｜${state.co?.name || '未選'}`;
  if (state.tab === 'history') return `收入穩定性｜${state.history?.label || '未載入'}`;
  if (['lab', 'flow', 'overview'].includes(state.tab)) {
    return `${pages[state.tab]}｜${plan.name}（${plan.months}月 ${plan.cur}）`;
  }
  return pages[state.tab] || '收費決策研究室';
}

function buildPageContext(quote = null, whatIf = null) {
  const ctx = {
    page: state.tab,
    pageTitle: pages[state.tab] || '',
    quote: quote ? { text: quote.text, section: quote.sectionTitle || '' } : null,
    whatIf: whatIf ? { title: whatIf.title, summary: whatIf.summary, rows: whatIf.rows } : null
  };

  if (['lab', 'flow', 'overview'].includes(state.tab) && typeof plan === 'object') {
    ctx.inputs = {
      name: plan.name, cur: plan.cur, n: plan.n, a: plan.a, k: plan.k,
      buy: plan.buy, sub: plan.sub, renew: plan.renew, term: plan.term,
      months: plan.months, retain: plan.retain, newcomers: plan.newcomers,
      take: plan.take, share: plan.share, rescue: plan.rescue, extra: plan.extra,
      firstCash: plan.firstCash, monthly: plan.monthly,
      feePct: plan.feePct || 0, varSub: plan.varSub || 0, varBuy: plan.varBuy || 0,
      cac: plan.cac || 0, discountPct: plan.discountPct || 0
    };
    try {
      const sim = Finance.forecast(plan);
      const lim = Finance.monthlyLimit(plan);
      ctx.computed = {
        thresholdNeed: sim.trial.need,
        thresholdPossible: sim.trial.possible,
        thresholdRatePct: sim.trial.rate !== null ? +sim.trial.rate.toFixed(2) : null,
        thresholdPrevGap: sim.trial.prev,
        thresholdDelta: sim.trial.delta,
        dualLoadAffordable: sim.load < 0 ? null : sim.loadAffordable,
        dualLoadNegative: sim.load < 0,
        monthlyCapAdmissible: lim.admissible,
        monthlyCapWhen: lim.when,
        econStats: sim.econStats.map((s, i) => ({
          mode: ['純訂閱', '雙軌', '買斷'][i],
          grossSum: s.grossSum,
          netContrib: s.netContrib,
          npvContrib: s.npvContrib,
          cashLow: s.cashLow,
          cashLowM: s.cashLowM,
          cashNegM: s.cashNegM
        }))
      };
    } catch {}
  }

  if (state.tab === 'price' && typeof getPriceCase === 'function') {
    const pc = getPriceCase();
    ctx.priceCase = pc;
    try {
      ctx.computed = Finance.incrementalPricing({
        n: pc.n, oldPrice: pc.oldP, newPrice: pc.newP, kept: pc.kept,
        downKept: pc.downKept || 0, downPrice: pc.downPrice,
        unitVarCost: pc.unitVarCost || 0, downVarCost: pc.downVarCost
      });
    } catch {}
  }

  if (state.tab === 'history' && state.history?.data) {
    const h = state.history;
    ctx.history = {
      label: h.label, unit: h.unit, names: h.names,
      periods: h.data.rows.length,
      yoyPairs: h.data.pairs.length,
      falls: h.data.falls.length,
      hits: h.data.hits.length,
      tightest: h.data.tight ? { date: h.data.tight.date, net: h.data.tight.net, gap: h.data.tight.gap, gain: h.data.tight.gain } : null
    };
  }

  if (state.tab === 'company' && state.co?.rows?.length) {
    const c = state.co;
    ctx.company = {
      name: c.name, ticker: c.ticker, kind: c.kind,
      currency: c.currency, unit: c.unit_label,
      source: c.source_label, note: c.note_context,
      rows: Finance.annual(c.rows).slice(-5).map(r => ({
        period: r.period, end: r.period_end,
        rev: r.revenue_m, op: r.op_income_m, ni: r.net_income_m,
        ocf: r.ocf_m, cash: r.cash_m, currLiab: r.curr_liab_m,
        defRev: r.def_rev_m, yoyPct: r.yoy !== null ? +r.yoy.toFixed(2) : null,
        opMarginPct: r.margin !== null ? +r.margin.toFixed(2) : null
      }))
    };
  }

  // Include compact summary of visible note entries
  const noteList = Object.entries(state.notes || {}).slice(0, 8).map(([k, n]) => ({
    key: k, title: n.title, value: n.value, limit: n.limit
  }));
  if (noteList.length) ctx.visibleMetrics = noteList;
  return ctx;
}

function quickPromptsForTab() {
  const map = {
    overview: [
      '為什麼迫切剛需才有定價權？',
      '雙軌制跟平台抽成 15% 成本怎麼取捨？',
      '如果觀察期延長到 48 個月呢？'
    ],
    price: [
      '如果只漲到 2,500 元呢？',
      '再多走一人會怎樣？',
      '怎麼知道客人留下是不是被迫的？'
    ],
    lab: [
      '我還不知道幾人願改訂怎麼辦？',
      '如果只有八成改訂呢？',
      '收款追平等於有賺錢嗎？'
    ],
    flow: [
      '為什麼總人數增加還可能舊客全流失？',
      '如果抽成變成 30% 會怎樣？',
      '哪個月最容易缺錢？'
    ],
    history: [
      '這頁的補回期數能證明因果嗎？',
      '沈默扣款是什麼意思？',
      '工具等收入能當作純買斷嗎？'
    ],
    company: [
      '這家公司財報有什麼異常背離？',
      '能從總營收推論單一產品退訂率嗎？',
      '欄位顯示「—」是不是代表 0？'
    ],
    methods: [
      '沒有完整資料怎麼開始用這個網站？',
      '為什麼迫切剛需才有定價權？'
    ]
  };
  return map[state.tab] || map.overview;
}

function updateAiHeaderAndChips() {
  if (!$('aiPanel')) return;
  $('aiPageBadge').textContent = pages[state.tab] || '';
  const hasKey = !!aiState.apiKey || !!aiState.serverHasKey;
  $('aiModeBadge').textContent = offline
    ? '本機公式與重算引擎就緒'
    : (aiState.apiKey
      ? `已連 Gemini（${aiState.rememberKey ? '記住於本機裝置' : '僅本次分頁有效'}）`
      : (aiState.serverHasKey ? '已連伺服器 Gemini 助教' : '本機確定性公式引擎就緒（可選填 Gemini 金鑰）'));
  $('aiModeBadge').className = 'ai-mode-badge ' + (hasKey && !offline ? 'online' : 'offline');

  const keys = Object.keys(state.notes || {});
  $('aiLocalTopics').innerHTML = keys.length
    ? `<span class="micro" style="margin-right:4px">點看算法：</span>` + keys.map(k =>
      `<button type="button" class="chip ai-topic-chip" data-ai-note="${esc(k)}">${esc(state.notes[k].title)}</button>`
    ).join('')
    : '';

  $('aiQuickPrompts').innerHTML = quickPromptsForTab()
    .map(p => `<button type="button" class="chip ai-q-chip" data-ai-quick="${esc(p)}">${esc(p)}</button>`).join('');

  if (aiState.quote) {
    $('aiQuoteChip').hidden = false;
    $('aiQuoteText').textContent = `引用：「${aiState.quote.text.slice(0, 42)}${aiState.quote.text.length > 42 ? '…' : ''}」`;
  } else {
    $('aiQuoteChip').hidden = true;
    $('aiQuoteText').textContent = '';
  }

  if ($('aiPayloadPreview')?.open) {
    $('aiPayloadJson').textContent = JSON.stringify(buildPageContext(aiState.quote), null, 2);
  }
}

function renderAiMessages() {
  const box = $('aiMessages');
  if (!box) return;
  if (!aiState.messages.length) {
    box.innerHTML = `<div class="ai-empty">
      <b>怎麼問都行</b>
      <p class="micro">1. 點畫面上<b>有底線的數字</b>，立刻看本機算式與限制（免金鑰）。<br>
      2. <b>反白任意文字或百分比</b>，浮出「問助教解讀」直接抓出脈絡。<br>
      3. 試問「<b>如果只漲到 110 元呢？</b>」，程式會精確重算並留著原基準對照。</p>
    </div>`;
    return;
  }
  box.innerHTML = aiState.messages.map((m, idx) => {
    if (m.role === 'system') {
      return `<div class="ai-divider">${esc(m.text)}</div>`;
    }
    if (m.role === 'user') {
      return `<div class="ai-msg user">${m.quote ? `<div class="ai-msg-quote">引用：${esc(m.quote)}</div>` : ''}<div>${esc(m.text)}</div></div>`;
    }
    if (m.role === 'formula') {
      const n = m.note;
      return `<div class="ai-msg card-msg">
        <div class="line"><span class="tag dark">本機公式核對</span><span class="micro">${esc(n.title)}</span></div>
        <div class="ai-num">${esc(n.value)}</div>
        <ol class="ai-steps">${(n.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${n.limit ? tip(esc(n.limit), 'warn') : ''}
        <p class="micro">依據：${esc(n.source || '依本頁輸入計算')}</p>
      </div>`;
    }
    if (m.role === 'whatif') {
      const w = m.whatIf;
      return `<div class="ai-msg card-msg whatif-msg">
        <div class="line"><span class="tag sand">程式重算對照</span><span class="micro">未改動原畫面</span></div>
        <div class="ai-whatif-title">${esc(w.title)}</div>
        ${table(['指標', '原設定基準', '新假設重算'], w.rows.map(r => r.map(esc)), 'What-If 重算對照')}
        <p class="micro">${esc(w.summary)}</p>
        ${w.applyPatch ? `<div class="choices"><button type="button" class="chip" data-ai-apply="${idx}">套用此假設到畫面</button></div>` : ''}
      </div>`;
    }
    if (m.role === 'notice') {
      return `<div class="ai-msg notice-msg">${renderSafeMarkdown(m.text)}</div>`;
    }
    return `<div class="ai-msg model">
      <div class="ai-model-body">${renderSafeMarkdown(m.text)}</div>
      ${m.model ? `<div class="micro ai-meta">Gemini · ${esc(m.model)}（依本頁真實數字與規則解讀）</div>` : ''}
    </div>`;
  }).join('');
  box.scrollTop = box.scrollHeight;
}

function appendMessage(msg) {
  aiState.messages.push(msg);
  if (aiState.messages.length > 40) aiState.messages.shift();
  renderAiMessages();
}

function ensureContextDivider() {
  const sig = currentContextSig();
  if (aiState.messages.length && aiState.lastContextSig && aiState.lastContextSig !== sig) {
    appendMessage({ role: 'system', text: '已切換畫面條件至：' + sig });
  }
  aiState.lastContextSig = sig;
}

function openAiPanel() {
  $('selected').hidden = true;
  aiState.open = true;
  $('aiPanel').hidden = false;
  $('aiBackdrop').hidden = false;
  updateAiHeaderAndChips();
  renderAiMessages();
}
function closeAiPanel() {
  aiState.open = false;
  $('aiPanel').hidden = true;
  $('aiBackdrop').hidden = true;
}

function sectionGuideFor(quote) {
  const title = quote?.sectionTitle || pages[state.tab] || '目前畫面';
  const guideMap = {
    overview: '「決策總覽」用來同時比較純訂閱、雙軌、買斷的邊際貢獻、NPV 與資金風險，幫你決定下一步最該查哪筆未知資料。',
    lab: '「續訂門檻」回答：如果原本會買斷的這批人改訂，第二次付款至少要留幾人才能追平買斷收款。',
    flow: '「逐月資金試算」逐月追蹤收款與支出，避免「總收款夠但中間某個月先沒錢」的盲點。',
    price: '「漲價與流失」先算出漲價後最多能少幾人仍維持原收款，再檢查可避免變動成本是否讓結論翻盤。',
    history: '「收入穩定性」檢查過去第一項收入下滑的月份，訂閱增加有沒有補上缺口；這是歷史觀察，不代表未來因果。',
    company: '「企業財報」展示公開年報的年度變化與背離提醒；顯示「—」代表未揭露，不是 0。',
    methods: '「模型規格與驗收」列出計算依據、資料來源、驗證基準與尚未測量的研究邊界。'
  };
  return `反白區位：<b>${esc(title)}</b>。${guideMap[state.tab] || ''}`;
}

function showHelp(key = '', selectionInfo = null) {
  if (typeof selectionInfo === 'string') {
    selectionInfo = { text: selectionInfo, sectionTitle: pages[state.tab] || '', nearbyKeys: [] };
  }
  openAiPanel();
  ensureContextDivider();

  if (key && Object.hasOwn(state.notes, key)) {
    const last = aiState.messages.at(-1);
    if (!(last && last.role === 'formula' && last.noteKey === key)) {
      appendMessage({ role: 'formula', noteKey: key, note: state.notes[key] });
    }
    return;
  }

  if (selectionInfo?.text) {
    aiState.quote = selectionInfo;
    updateAiHeaderAndChips();
    const matchedKey = AssistantLogic.noteForQuery(selectionInfo.text, state.notes, selectionInfo.nearbyKeys || []);
    const boundary = AssistantLogic.evidenceLimit(selectionInfo.text, state.notes);
    if (matchedKey && Object.hasOwn(state.notes, matchedKey)) {
      appendMessage({ role: 'formula', noteKey: matchedKey, note: state.notes[matchedKey] });
    } else if (boundary) {
      appendMessage({ role: 'notice', text: boundary });
    }
    if ((aiState.apiKey || aiState.serverHasKey) && !offline) {
      submitAiQuestion(`請用白話解釋我反白的這段內容在目前畫面代表什麼意思、為什麼值得看，以及能不能據此直接下決定：「${selectionInfo.text}」`);
    } else if (!matchedKey && !boundary) {
      const concept = AssistantLogic.slideConceptAnswer(selectionInfo.text);
      if (concept) {
        appendMessage({ role: 'model', text: concept });
      } else {
        appendMessage({
          role: 'notice',
          text: `${sectionGuideFor(selectionInfo)}\n\n你可以直接點選上方「點看算法」晶片核對精確公式，或在上方「API 金鑰設定」貼入 Gemini 金鑰開啟自由對話。`
        });
      }
    }
  }
}

async function submitAiQuestion(forcedQuestion = null) {
  if (aiState.busy) return;
  const inputEl = $('aiInput');
  const q = (forcedQuestion !== null ? forcedQuestion : inputEl.value).trim();
  if (!q) { inputEl?.focus(); return; }

  ensureContextDivider();
  const usedQuote = aiState.quote;
  aiState.quote = null;
  if (forcedQuestion === null && inputEl) inputEl.value = '';
  updateAiHeaderAndChips();

  appendMessage({ role: 'user', text: q, quote: usedQuote?.text || '' });

  // Always run deterministic What-If recalculation first
  const whatIf = AssistantLogic.computeWhatIf(q, {
    tab: state.tab,
    plan,
    priceCase: typeof getPriceCase === 'function' ? getPriceCase() : null,
    Fin: Finance
  });
  if (whatIf) {
    appendMessage({ role: 'whatif', whatIf });
  }

  // Build history for Gemini BEFORE appending new assistant reply
  const chatHistory = aiState.messages
    .filter(m => m.role === 'user' || m.role === 'model')
    .slice(0, -1) // exclude current user message just pushed
    .slice(-8)
    .map(m => ({ role: m.role, text: m.text }));

  const boundary = AssistantLogic.evidenceLimit(q, state.notes);
  const concept = AssistantLogic.slideConceptAnswer(q);
  const matchedKey = !whatIf ? AssistantLogic.noteForQuery(q, state.notes, usedQuote?.nearbyKeys || []) : '';

  if ((!aiState.apiKey && !aiState.serverHasKey) || offline) {
    if (!whatIf) {
      if (boundary) {
        appendMessage({ role: 'notice', text: boundary });
      } else if (concept) {
        appendMessage({ role: 'model', text: concept });
      } else if (matchedKey && Object.hasOwn(state.notes, matchedKey)) {
        appendMessage({ role: 'formula', noteKey: matchedKey, note: state.notes[matchedKey] });
      } else {
        appendMessage({
          role: 'notice',
          text: `${sectionGuideFor(usedQuote)}\n\n你可以先點上方「點看算法」晶片、試問「如果只漲到 2,500 元呢？」觸發本機精確重算，或展開「API 金鑰設定」填入 Gemini 金鑰進行自由對談。`
        });
      }
    }
    return;
  }

  if (!(window.isSecureContext || ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname))) {
    appendMessage({ role: 'notice', text: '請在 HTTPS 或本機伺服器環境下使用 Gemini API。' });
    return;
  }

  aiState.busy = true;
  $('aiSend').disabled = true;
  $('aiSend').textContent = '回覆中…';
  try {
    const context = buildPageContext(usedQuote, whatIf);
    const res = await fetch('/api/ai_verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: aiState.apiKey,
        question: q,
        context,
        history: chatHistory
      })
    });
    const data = await res.json();
    if (!data.ok) throw Error(data.error || '無法取得回覆');
    appendMessage({ role: 'model', text: data.answer, model: data.model || '' });
  } catch (e) {
    appendMessage({
      role: 'notice',
      text: `無法取得 Gemini 回覆（${esc(e.message)}）。本機試算與公式解說仍可正常使用。`
    });
  } finally {
    aiState.busy = false;
    $('aiSend').disabled = false;
    $('aiSend').textContent = '送出';
  }
}

function applyWhatIfPatch(idx) {
  const m = aiState.messages[idx];
  if (!m?.whatIf?.applyPatch) return;
  const { type, data } = m.whatIf.applyPatch;
  if (type === 'price') {
    state.priceCase = { ...(typeof getPriceCase === 'function' ? getPriceCase() : {}), ...data, id: 'whatif' };
    if (state.tab !== 'price') go('price'); else renderPrice();
    message('已將追問試算的新假設套用到「漲價與流失」畫面。');
  } else if (type === 'plan') {
    plan = { ...data, custom: true };
    if (!['lab', 'flow', 'overview'].includes(state.tab)) go('lab'); else renderTab();
    message('已將追問試算的新假設套用到目前畫面。');
  }
}

function findSelectionContext(sel) {
  const node = sel.anchorNode?.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
  const card = node?.closest?.('.verdict, .card, .flowStat, .stat, .anchorItem, .voiItem, tr, .decisionStrip');
  const titleEl = card?.querySelector?.('h2, h3, .over, th, span');
  const sectionTitle = (titleEl?.textContent || pages[state.tab] || '').trim().slice(0, 60);
  const nearbyKeys = card
    ? Array.from(card.querySelectorAll('[data-why]')).map(el => el.dataset.why).filter(k => Object.hasOwn(state.notes || {}, k))
    : [];
  const ownWhy = node?.closest?.('[data-why]')?.dataset?.why;
  if (ownWhy && Object.hasOwn(state.notes || {}, ownWhy) && !nearbyKeys.includes(ownWhy)) {
    nearbyKeys.unshift(ownWhy);
  }
  return {
    text: sel.toString().replace(/\s+/g, ' ').trim().slice(0, 260),
    sectionTitle,
    nearbyKeys: Array.from(new Set(nearbyKeys))
  };
}

let pendingSelection = null;
function updateSelection() {
  const sel = window.getSelection(), btnSel = $('selected');
  if (!btnSel || !sel || !sel.rangeCount || sel.isCollapsed || !$('main').contains(sel.anchorNode) || !$('main').contains(sel.focusNode)) {
    if (btnSel) btnSel.hidden = true;
    return;
  }
  const anchorEl = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
  if (anchorEl?.closest?.('input, textarea, select, button, summary')) {
    btnSel.hidden = true;
    return;
  }
  const info = findSelectionContext(sel);
  if (!info.text) { btnSel.hidden = true; return; }
  pendingSelection = info;
  state.selected = info.text;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  btnSel.hidden = false;
  btnSel.style.top = Math.max(8, Math.min(innerHeight - 52, rect.top > 62 ? rect.top - 50 : rect.bottom + 8)) + 'px';
  btnSel.style.left = Math.max(8, Math.min(innerWidth - btnSel.offsetWidth - 12, rect.left)) + 'px';
}

function initAssistantPanel() {
  if (!$('aiPanel')) return;
  // Restore API key (sessionStorage by default; localStorage only if user opted in)
  const localK = safeStoreGet(localStorage, 'money_lab_gemini_key');
  const sessK = safeStoreGet(sessionStorage, 'money_lab_gemini_key');
  if (localK) {
    aiState.apiKey = localK;
    aiState.rememberKey = true;
    $('aiRememberKey').checked = true;
  } else if (sessK) {
    aiState.apiKey = sessK;
    aiState.rememberKey = false;
    $('aiRememberKey').checked = false;
  }
  if (aiState.apiKey) $('aiKeyInput').value = aiState.apiKey;
  if (offline) $('aiToggleKey').hidden = true;

  $('aiClose').addEventListener('click', closeAiPanel);
  $('aiBackdrop').addEventListener('click', closeAiPanel);
  $('aiClearChat').addEventListener('click', () => {
    aiState.messages = [];
    aiState.quote = null;
    updateAiHeaderAndChips();
    renderAiMessages();
  });
  $('aiToggleKey').addEventListener('click', () => {
    const p = $('aiKeyPanel');
    p.hidden = !p.hidden;
    $('aiToggleKey').textContent = p.hidden ? 'API 金鑰設定 ▾' : '收合設定 ▴';
  });
  $('aiToggleKeyVis').addEventListener('click', () => {
    const inp = $('aiKeyInput');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    $('aiToggleKeyVis').textContent = show ? '隱藏' : '顯示';
  });
  $('aiSaveKey').addEventListener('click', () => {
    const val = $('aiKeyInput').value.trim();
    if (!val) return message('請先貼上 Gemini API 金鑰。');
    aiState.apiKey = val;
    aiState.rememberKey = !!$('aiRememberKey').checked;
    if (aiState.rememberKey) {
      safeStoreSet(localStorage, 'money_lab_gemini_key', val);
      safeStoreDel(sessionStorage, 'money_lab_gemini_key');
    } else {
      safeStoreDel(localStorage, 'money_lab_gemini_key');
      safeStoreSet(sessionStorage, 'money_lab_gemini_key', val);
    }
    $('aiKeyPanel').hidden = true;
    $('aiToggleKey').textContent = 'API 金鑰設定 ▾';
    updateAiHeaderAndChips();
    message('已套用金鑰，本次對話可連續追問。');
  });
  $('aiClearKey').addEventListener('click', () => {
    aiState.apiKey = '';
    aiState.rememberKey = false;
    $('aiKeyInput').value = '';
    $('aiKeyInput').type = 'password';
    $('aiRememberKey').checked = false;
    safeStoreDel(localStorage, 'money_lab_gemini_key');
    safeStoreDel(sessionStorage, 'money_lab_gemini_key');
    updateAiHeaderAndChips();
    message('已解除 Gemini API 金鑰，已切換回本機公式解說。');
  });
  $('aiClearQuote').addEventListener('click', () => {
    aiState.quote = null;
    updateAiHeaderAndChips();
  });
  $('aiPayloadPreview').addEventListener('toggle', () => {
    if ($('aiPayloadPreview').open) {
      $('aiPayloadJson').textContent = JSON.stringify(buildPageContext(aiState.quote), null, 2);
    }
  });
  $('aiSend').addEventListener('click', () => submitAiQuestion());
  $('aiInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submitAiQuestion();
    }
  });
  $('aiPanel').addEventListener('click', e => {
    const tBtn = e.target.closest('[data-ai-note]');
    if (tBtn) { showHelp(tBtn.dataset.aiNote); return; }
    const qBtn = e.target.closest('[data-ai-quick]');
    if (qBtn) { submitAiQuestion(qBtn.dataset.aiQuick); return; }
    const aBtn = e.target.closest('[data-ai-apply]');
    if (aBtn) { applyWhatIfPatch(Number(aBtn.dataset.aiApply)); }
  });

  document.addEventListener('selectionchange', () => {
    clearTimeout(updateSelection.t);
    updateSelection.t = setTimeout(updateSelection, 140);
  });
  $('selected').addEventListener('pointerdown', e => e.preventDefault());
  $('selected').addEventListener('click', () => showHelp('', pendingSelection));
  window.addEventListener('scroll', () => { $('selected').hidden = true; }, { passive: true });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && aiState.open) closeAiPanel();
  });
}

if (typeof document !== 'undefined') {
  initAssistantPanel();
}
