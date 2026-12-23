/* Empirical anchors aligned to the 31-slide deck, scenario library, Risk-Exchange 2x2 Matrix (P.26),
   and three-layer Decision Overview (#overview) optimized for half-screen presentation & practical use. */
'use strict';

const EMPIRICAL_ANCHORS = {
  retention: [
    {
      id: 'silent_billing',
      title: '「沈默扣款」支出認知落差與遺忘比例',
      value: '實際 $219 vs 預期 $86（2.5 倍）｜Z 世代 55% 沈默繳費',
      source: 'C+R Research（轉引自姚柏宏 2025, p.8）；另有 79% 自動扣款、31% 一年以上未用且每人揹 3 個閒置訂閱（Wells Fargo，轉引自范羽忻 2025, p.9）',
      url: 'https://www.crresearch.com/blog/subscription-service-statistics-and-costs/',
      caveat: '靠客戶「忘記退訂」撐出來的經常性收入不是護城河，長期會引爆訂閱疲勞與退訂潮。'
    },
    {
      id: 'cancel_intent',
      title: '台灣消費者取消訂閱意願與首因',
      value: '47.1% 打算取消訂閱｜首因「使用效率太低，浪費錢」75.0%',
      source: '姚柏宏（2025）清華大學碩論 p.22（全體 65.2% 訂過 SaaS；Q7/Q18 複選原因：用量未達預期 51.3%、長期費用太高僅 19.7% 排第六）',
      url: 'https://hdl.handle.net/11296/va38wb',
      caveat: '屬問卷自述退訂意願，不等同實際流失率；關鍵在於證明「使用頻率與價值」，而非盲目降價。'
    },
    {
      id: 'retention_profit',
      title: '留存率與企業利潤槓桿（準穩態銷售）',
      value: '留存率每提高 5%，利潤可提升 25%–90%',
      source: '姚柏宏（2025）清華大學碩論 p.2, p.5',
      url: 'https://hdl.handle.net/11296/va38wb',
      caveat: '前提是客戶心甘情願留下（高體驗價值），而非被強綁或被迫滯留。'
    },
    {
      id: 'celsys_churn',
      title: 'CELSYS 月解約率實測區間',
      value: '4.3%–7.8%／月（平均約 4.9%）',
      source: 'CELSYS 2026 年 10 月月報第 2 頁',
      url: 'https://www.celsys.com/files/user/pdf/ir/monthly-report/2026/mr_2026-1120.pdf#page=2',
      caveat: '分母為上月底付費合約數、分子為當月解約件數（含重複解約），不可直接用 100% 減去換算單批客戶年續訂率。'
    }
  ],
  adoption: [
    {
      id: 'mic_buy',
      title: '台灣付費玩家購買模式佔比',
      value: '一次性買斷 19%（第 1 名）vs 訂閱制 9%（不到買斷一半）',
      source: '資策會 MIC（2024，引自呂理靖 2025, p.3）；既有買斷客群 N=987 中僅 15.1% 同時碰訂閱、85.4% 拒買高課金產品（p.67, p.79）',
      url: 'https://hdl.handle.net/11296/tjy6ft',
      caveat: '問卷對象為遊戲玩家，不可直接套用為工具軟體轉訂率；支持「評估保留買斷（雙軌）之市場需求」。'
    },
    {
      id: 'buy_sem',
      title: '買斷制生死線：每日習慣 vs 負評放大',
      value: '每日遊玩習慣 0.462 > 享受程度 0.292｜負評截斷 −0.221',
      source: '呂理靖（2025）輔仁大學碩論 SEM 結構方程模型 p.122, p.124（N=987，涉入程度正向 +0.273）',
      url: 'https://hdl.handle.net/11296/tjy6ft',
      caveat: '一次性買斷口碑翻車會被放大檢視；變成「每天必開」的日常習慣才是撐起買斷與升級的真護城河。'
    },
    {
      id: 'uniqueness_ad',
      title: '定價權來源與付費版廣告反彈',
      value: '獨特性 β = 0.530（p < 0.001，因子第一）｜付費塞廣告 4.14 / 5 分想退訂',
      source: '范羽忻（2025）亞洲大學碩論 p.39, p.66–68（N=351，34 歲以下主力客群佔 72.6%）',
      url: 'https://hdl.handle.net/11296/n25463',
      caveat: '定價權不是訂閱制給的，而是「不可取代的獨特性＋迫切需求」給的；年輕客群對干擾體驗與廣告容忍度更低。'
    },
    {
      id: 'genz_fatigue',
      title: 'Z 世代「訂閱組合瘦身」與預期性疲勞',
      value: '11/11 留核心剛需、10/11 分攤／按月輪替｜留存問題轉為獲客 CAC 問題',
      source: '黎昆汀（2026）中原大學碩論 p.38, p.44, p.48（11 位 Z 世代深度訪談）',
      url: 'https://hdl.handle.net/11296/e3btka',
      caveat: '質性訪談不可外推全市場比例，但揭示新客看到純訂閱就先繞路，會推升獲客成本（CAC）並拉長回本期。'
    }
  ],
  cost: [
    {
      id: 'store_30',
      title: 'Apple App Store 首年／Steam 標準抽成',
      value: '30%',
      apply: { feePct: 30 },
      source: 'Apple Developer 訂閱分潤規範（首年 30%）、主流遊戲平台一般抽成量級',
      url: 'https://developer.apple.com/app-store/subscriptions/',
      caveat: '屬情境模擬費率，請以貴公司實際簽署之通路合約與小型開發者計畫條件為準。'
    },
    {
      id: 'store_15',
      title: 'Apple 次年續訂／Google Play 訂閱抽成',
      value: '15%',
      apply: { feePct: 15 },
      source: 'Apple App Store（續訂滿 1 年後 15%）、Google Play 訂閱服務費率 15%',
      url: 'https://support.google.com/googleplay/android-developer/answer/112622',
      caveat: '套用後屬全期平均抽成模擬；實際跨年客戶群可能混有首年 30% 與次年 15% 比例。'
    },
    {
      id: 'direct_3',
      title: '官網直售買斷／金流處理費率參考',
      value: '3%',
      apply: { feePct: 3 },
      source: '官網信用卡／第三方金流處理費常見量級（約 2.5%–3.5%，呼應簡報 P.24 保留官網買斷維持毛利）',
      url: '',
      caveat: '未含外幣結匯、發票或跨境稅務代收成本，請以金流合約報價為準。'
    },
    {
      id: 'peer_margin',
      title: '三大企業官方財報規模對照',
      value: 'MSFT 研發年燒 $355.62 億｜CELSYS FY25 營益率 31.3%｜Adobe FY13 營益 −64.2%',
      source: 'Microsoft FY2026 10-K、CELSYS FY2025 決算短信（單體）、Adobe FY2013 10-K',
      url: '',
      caveat: '全公司營業利益率包含研發、行銷與管理固定支出，不可直接當作單一產品可避免變動成本率。'
    }
  ]
};

const BUSINESS_SCENARIOS = {
  celsys_scale: {
    id: 'clip',
    bizId: 'celsys_scale',
    title: 'CELSYS 雙軌穩健',
    short: 'CELSYS 雙軌',
    badge: '簡報主角｜右下象限',
    summary: '對照 CLIP STUDIO PAINT 日本年繳公開價（¥6,900 vs ¥3,000），萬人客群 60 個月長期經營、保留電腦買斷＋平板訂閱雙軌，含充足現金緩衝、10% 混合通路抽成與 5% 折現率。',
    note: '單價取自 CELSYS 2026 Q3 補充資料第 42 頁；人數、留存率、維護費與營運現金皆為真實量級模擬假設。',
    plan: {
      id: 'clip', name: 'CLIP STUDIO PAINT（雙軌模擬）', cur: 'JPY',
      n: 10000, a: 8000, k: 6800, buy: 6900, sub: 3000, renew: 3000, term: 12,
      months: 60, retain: 88, newcomers: 350, take: 70, share: 55, rescue: 95, extra: 150000,
      firstCash: 120000000, monthly: 3500000,
      feePct: 10, varSub: 20, varBuy: 100, cac: 200, discountPct: 5,
      importNote: '模擬情境：含期初 1.2 億日圓與每月固定支出 350 萬日圓（示範雙軌制高現金緩衝、60 個月 NPV 領先且零斷鏈）。',
      custom: false
    }
  },
  startup_crash: {
    id: 'clipm',
    bizId: 'startup_crash',
    title: '無緩衝硬改純訂閱（紅燈示警）',
    short: '硬改純訂閱示警',
    badge: '風險對照｜低緩衝斷鏈',
    summary: '一鍵測試：現金緩衝薄弱的新創團隊強改月繳純訂閱＋Apple/Steam 首年 30% 抽成＋Z 世代訂閱疲勞流失（首續留 55%），觀察哪個月直接斷鏈缺錢！',
    note: '模擬情境：用來 1 秒驗證簡報核心結論「沒緩衝又硬改純訂閱，前期收太慢會壓垮現金」。',
    plan: {
      id: 'clipm', name: '低緩衝軟體新創（硬改純訂閱）', cur: 'JPY',
      n: 10000, a: 6000, k: 3300, buy: 6900, sub: 480, renew: 480, term: 1,
      months: 36, retain: 78, newcomers: 220, take: 55, share: 60, rescue: 70, extra: 800000,
      firstCash: 10000000, monthly: 4500000,
      feePct: 30, varSub: 35, varBuy: 150, cac: 1200, discountPct: 8,
      importNote: '壓力模擬：期初僅 1,000 萬日圓（約 2.2 個月跑道）、承受首年 30% 抽成與月費收款延遲。',
      custom: true
    }
  },
  adobe_jcurve: {
    id: 'own',
    bizId: 'adobe_jcurve',
    title: 'Adobe 高緩衝轉型（J-Curve）',
    short: 'Adobe 轉型',
    badge: '簡報 P.8｜右上象限',
    summary: '模擬創意軟體由 $699 買斷轉向 $360/年訂閱，擁有高現金緩衝（$1.8M）撐過第 1 年深谷後，靠高留存與經常性收入實現長期反超。',
    note: '呼應 Adobe FY2013 營業利益 −64.2%、OCF −23.2% 後回升之 J-Curve 現象；單價與人數為教學模擬。',
    plan: {
      id: 'own', name: 'Adobe 式高緩衝轉型模擬', cur: 'USD',
      n: 5000, a: 3600, k: 3060, buy: 699, sub: 360, renew: 360, term: 12,
      months: 48, retain: 85, newcomers: 180, take: 85, share: 70, rescue: 60, extra: 25000,
      firstCash: 1800000, monthly: 260000,
      feePct: 5, varSub: 4, varBuy: 15, cac: 45, discountPct: 8,
      importNote: '模擬情境：展示高現金緩衝如何扛住轉型第 1 年現金下探，並於後期拉升 NPV。',
      custom: true
    }
  },
  game_launch: {
    id: 'game',
    bizId: 'game_launch',
    title: '單機買斷遊戲（高研發燒錢）',
    short: '單機買斷遊戲',
    badge: '簡報 P.4, 16｜左下象限',
    summary: '呼應簡報電子遊戲案例：前期研發月燒固定成本高、玩家偏好一次買斷（19% vs 訂閱 9%）且平台抽成 30%，對比純訂閱如何讓回收嚴重延遲。',
    note: '單機遊戲開發與定價量級模擬（$59.99 買斷 vs $14.99/月訂閱），非特定遊戲公司實際財報。',
    plan: {
      id: 'game', name: '單機買斷遊戲開發模擬', cur: 'USD',
      n: 10000, a: 5500, k: 3300, buy: 59.99, sub: 14.99, renew: 14.99, term: 1,
      months: 24, retain: 72, newcomers: 300, take: 45, share: 35, rescue: 80, extra: 18000,
      firstCash: 250000, monthly: 65000,
      feePct: 30, varSub: 1.5, varBuy: 0, cac: 12, discountPct: 8,
      importNote: '模擬情境：一次性娛樂產品留存率偏低、平台抽成 30%，貿然純訂閱會大幅延長現金回收期。',
      custom: true
    }
  }
};

const PRICE_SCENARIOS = {
  m365_tw: {
    id: 'm365_tw',
    label: '微軟 M365 台灣個人版漲價（+41.1%）',
    cur: 'TWD',
    n: 1000, oldP: 2190, newP: 3090, kept: 720, downKept: 180, downPrice: 2190,
    unitVarCost: 480, downVarCost: 160,
    note: '呼應簡報 P.20：台灣 M365 強綁 Copilot 調漲 31%–41%（以個人版年費 NT$2,190 → NT$3,090 [+41.1%] 為例），並加入原價 Classic 方案降級分流與 AI 推論邊際成本模擬（人數與成本為教學假設，非微軟揭露數據）。'
  },
  m365_reprice: {
    id: 'm365_reprice',
    label: 'M365 澳洲爭議＋Classic 降級分流',
    cur: 'USD',
    n: 10000, oldP: 99, newP: 129, kept: 7200, downKept: 1800, downPrice: 99,
    unitVarCost: 18, downVarCost: 6,
    note: '呼應簡報 P.20：澳洲地區強綁 AI 調漲 29%–45%，2025/10 遭 ACCC 起訴未清楚揭露無 AI 方案，2025/11 公開致歉。本模擬顯示含 Classic 降級分流與 AI 推論成本下之增額貢獻變化（非微軟內部真實人數）。'
  },
  counter66: {
    id: 'counter66',
    label: '66 人漲價反例（驗證成本翻盤 c* = 7.15）',
    cur: 'TWD',
    n: 66, oldP: 100, newP: 125, kept: 52, downKept: 0, downPrice: 100,
    unitVarCost: 10, downVarCost: 10,
    note: '收款少 100 元（6,600→6,500），但因 14 位離開客戶不再產生每人 10 元可避免成本（省下 140 元），邊際貢獻反增 +40 元。反推單位成本轉折值為 7.15 元（7.14 元仍少 0.04 元）。'
  },
  basic100: {
    id: 'basic100',
    label: '100 人基礎示例',
    cur: 'TWD',
    n: 100, oldP: 100, newP: 125, kept: 80, downKept: 0, downPrice: 100,
    unitVarCost: 0, downVarCost: 0,
    note: '純比較名目收款（可避免變動成本設為 0），100→125 元時最多可流失 20 人仍維持 10,000 元收款。'
  }
};

function applyBusinessScenario(bizId, targetTab) {
  const sc = BUSINESS_SCENARIOS[bizId];
  if (!sc) return;
  plan = { ...sc.plan };
  state.activeScenario = bizId;
  state.probe = null;
  if (targetTab) go(targetTab);
  else renderTab();
  message('已載入「' + sc.title + '」。');
}

function applyBenchmarkCase(caseId) {
  state.activeScenario = '';
  if (caseId === 'band63') {
    plan = fresh('band');
    state.probe = null;
    go('lab');
    message('已載入基準一：Bandicam 100 人兩期門檻（63 人 vs 62 人反例）。');
  } else if (caseId === 'price66') {
    state.priceCase = { ...PRICE_SCENARIOS.counter66 };
    go('price');
    message('已載入基準二：66 人漲價與可避免變動成本反例。');
  } else if (caseId === 'dual1500') {
    plan = { ...fresh('clip'), a: 80, k: 80, share: 50, rescue: 100, months: 36, extra: 0 };
    state.probe = 25;
    go('flow');
    if ($('dualFields')) $('dualFields').open = true;
    message('已載入基準三：CELSYS 雙軌 36 個月加費上限（1,500 vs 1,501 日圓）。');
  } else if (caseId === 'cap25000') {
    plan = { ...fresh('clip'), months: 36, retain: 100, firstCash: 0, monthly: 25000, importNote: '驗收基準四：期初現金 0、月支出 25,000 日圓。可點「測試每月多花 ¥1」驗證第 12 月缺 12 日圓。' };
    state.probe = 12;
    go('flow');
    if ($('cashFields')) $('cashFields').open = true;
    message('已載入基準四：CELSYS 純訂閱月支出上限（25,000 vs 25,001 日圓）。');
  }
}

function applyAnchorFee(feePct) {
  const pctVal = Number(feePct);
  if (!Number.isFinite(pctVal)) return;
  plan.feePct = pctVal;
  if (state.tab === 'lab') {
    if ($('econFields')) $('econFields').open = true;
    drawLab();
  } else if (state.tab === 'flow') {
    if ($('econFields')) $('econFields').open = true;
    drawFlow();
  } else if (state.tab === 'overview') {
    updateOverviewOut();
  } else {
    renderTab();
  }
  message('已帶入通路抽成 ' + pctVal + '%（模擬假設，請核對實際合約）。');
}

function handleMatrixClick(caseId) {
  if (caseId === 'msft_b2c') {
    state.priceFromCompany = 'Microsoft M365 台灣／澳洲個人版';
    state.priceCase = { ...PRICE_SCENARIOS.m365_tw };
    go('price');
    message('已帶入微軟 M365 台灣個人版調漲 +41.1% 試算（呼應簡報 P.20）。');
  } else if (caseId === 'msft_b2b') {
    const co = state.companies.find(c => c.id === 'MSFT');
    if (co) { state.co = co; state.chart = 'rev'; }
    go('company');
    message('已開啟微軟 FY2026 財報（研發年燒 $355.62 億、B2B +17%）。');
  } else if (caseId === 'adobe') {
    const co = state.companies.find(c => c.id === 'ADBE_2013_CASE');
    if (co) { state.co = co; state.chart = 'index'; }
    go('company');
    message('已開啟 Adobe 2013 轉型財報與 T0=100 指數對照（呼應簡報 P.8 & P.21）。');
  } else if (caseId === 'celsys') {
    const co = state.companies.find(c => c.id === 'CELSYS_3663');
    if (co) { state.co = co; state.chart = 'index'; }
    go('company');
    message('已開啟 CELSYS 雙軌財報與 T0=100 指數對照（呼應簡報 P.21–24）。');
  } else if (caseId === 'game') {
    applyBusinessScenario('game_launch', 'overview');
    window.scrollTo(0, 0);
  } else if (caseId === 'bmw') {
    openDrawer('反例解析：BMW 硬體預裝、訂閱解鎖（簡報 P.19）',
      `<blockquote>「過於企業價值導向思考而忽略了自我品牌之價值定位與<b>相對剝奪了車主預期之基本購車權利</b>……更導致車主強烈反彈之反效果，最終不得不終止部分訂閱功能。」<br><small>—— 姚柏宏（2025, p.13–14）</small></blockquote>
      <p><b>財務管理啟示：</b>座椅加熱等硬體消費者已付過買斷車價，再改訂閱鎖功能會破壞品牌信任與定價權。跨過定價權紅線即使帳上現金緩衝厚實（左上象限），仍可能迫使企業退回買斷或面臨監管風險。</p>
      <div class="choices">${btn('close', '返回決策總覽', 'accent')}</div>`);
  } else if (caseId === 'dayuan') {
    openDrawer('反例解析：大苑子「月繳 499 換 10 杯」（簡報 P.19）',
      `<blockquote>「誤將會員制解讀為訂閱制，提出『<b>偽訂閱制</b>』……導致過度消費與閒置訂閱資源積累（未消耗完之杯數將不斷累積，且這非生活必需品）之消費負擔。」<br><small>—— 姚柏宏（2025, p.13–14）</small></blockquote>
      <p><b>財務管理啟示：</b>非高頻剛需產品硬推月繳會累積消費者閒置罪惡感（對應 P.11 退訂首因「使用效率太低，浪費錢 75%」），反而加速退訂流失。</p>
      <div class="choices">${btn('close', '返回決策總覽', 'accent')}</div>`);
  }
}

function renderAnchorsPanel(groups = ['retention', 'adoption', 'cost']) {
  const labels = { retention: '續訂、沈默扣款與退訂首因', adoption: '買斷需求、定價權與訂閱疲勞', cost: '雙平台抽成與三大企業財報' };
  const body = groups.map(g => {
    const items = EMPIRICAL_ANCHORS[g] || [];
    return `<div class="anchorGroup"><h4>${labels[g]}</h4>${items.map(it =>
      `<div class="anchorItem">
        <div class="line"><b>${esc(it.title)}</b><span class="tag sand">${esc(it.value)}</span></div>
        <p class="micro">${esc(it.source)}${it.url ? ' ' + link(it.url, '來源') : ''}</p>
        <p class="micro caveat">${esc(it.caveat)}</p>
        ${it.apply ? `<div class="choices">${btn('applyFee', '套用 ' + it.apply.feePct + '% 試算', 'chip', 'data-id="' + it.apply.feePct + '"')}</div>` : ''}
      </div>`
    ).join('')}</div>`;
  }).join('');
  return `<details class="anchorBox"><summary>簡報實證參考區間與來源（輔助判斷輸入，非寫死常數）</summary>${body}</details>`;
}

function renderDecisionStrip() {
  try {
    const { simPlan, cashIncomplete } = Finance.normalizePlanForSim(plan);
    const sim = Finance.forecast(simPlan);
    const topContrib = sim.npvLeaders.map(i => aliases[i]).join('、');
    const negList = sim.econStats.map((s, i) => (sim.funded && s.cashNegM > 0) ? aliases[i] : null).filter(Boolean);
    const cashTxt = cashIncomplete
      ? '待補齊現金／支出欄'
      : (sim.funded
        ? (negList.length ? `<span class="dangerText">${esc(negList.join('、'))} 途中缺錢</span>` : '各案月底皆安全')
        : '未填現金與支出');
    return `<div class="decisionStrip" role="region" aria-label="跨頁決策摘要">
      <div class="stripMeta">
        <span class="tag dark">${esc(plan.name)} · ${plan.months} 月 · 抽成 ${sim.econ.feePct}%</span>
        <span>NPV 實拿領先：<b>${esc(topContrib)}</b></span>
        <span>資金：${cashTxt}</span>
      </div>
      <div class="stripActions">
        <button type="button" class="chip" data-act="goOverview">決策總覽 →</button>
        <button type="button" class="chip" data-act="goCompany">三大企業財報</button>
      </div>
    </div>`;
  } catch {
    return '';
  }
}

function renderScenarioRow() {
  const bizBtns = Object.values(BUSINESS_SCENARIOS)
    .map(sc => btn('loadBiz', sc.short, state.activeScenario === sc.bizId ? 'chip on' : 'chip', `data-id="${sc.bizId}"`)).join('');
  const teachBtns = Object.entries({ clip: 'CELSYS 年繳（純基準）', clipm: 'CELSYS 月繳', game: '買斷單機遊戲', band: 'Bandicam 驗算例', own: '自訂產品' })
    .map(([k, v]) => btn('preset', v, (!state.activeScenario && k === plan.id) ? 'chip on' : 'chip', `data-id="${k}" aria-pressed="${!state.activeScenario && k === plan.id}"`)).join('');
  return `<div class="scenarioTier">
    <div class="tierRow"><span class="tierLabel">簡報核心情境</span><div class="switch">${bizBtns}</div></div>
    <div class="tierRow"><span class="tierLabel">精簡基礎範例</span><div class="switch">${teachBtns}</div></div>
  </div>`;
}

function renderRiskMatrix2x2() {
  return `<section class="card matrix2x2Card" aria-label="風險交換 2x2 決策矩陣">
    <div class="line">
      <div>
        <h2>結論：不是生死題，是「風險交換」2×2 矩陣 <span class="src-badge assump">對齊簡報 P.26</span></h2>
        <p class="micro">點選任一案例，直接開啟該企業真實財報、漲價試算或對應壓力模擬（落點為概念示意，實際決策請搭配上方確定性數字）。</p>
      </div>
      <div class="hypoPills">
        <span class="tag dark">假設一：不改純訂閱會死嗎？ <b>不會</b></span>
        <span class="tag red">假設二：自動扣款就穩嗎？ <b>不一定</b></span>
      </div>
    </div>
    <div class="rmGridWrap">
      <div class="rmYAxis"><span>↑ 高現金緩衝</span><span>低現金緩衝 ↓</span></div>
      <div class="rmGrid">
        <div class="rmQuad qTL">
          <div class="rmHead">左上｜低剛需 × 高緩衝</div>
          <b>「漲價與方案揭露引發爭議」</b>
          <div class="rmItems">
            <button type="button" class="rmPin warn" data-act="matrixCase" data-id="msft_b2c">微軟 B2C（個人版）→</button>
            <button type="button" class="rmPin warn" data-act="matrixCase" data-id="bmw">BMW（硬體鎖訂閱）↗</button>
          </div>
        </div>
        <div class="rmQuad qTR">
          <div class="rmHead">右上｜高剛需 × 高緩衝</div>
          <b>「純訂閱可扛陣痛，仍須留意流失與監管」</b>
          <div class="rmItems">
            <button type="button" class="rmPin" data-act="matrixCase" data-id="msft_b2b">微軟 B2B（FY26 財報）→</button>
            <button type="button" class="rmPin" data-act="matrixCase" data-id="adobe">Adobe（2013 轉型指數）→</button>
          </div>
        </div>
        <div class="rmQuad qBL">
          <div class="rmHead">左下｜低剛需 × 中低緩衝</div>
          <b>「買斷＋擴充守入口，慎防偽訂閱」</b>
          <div class="rmItems">
            <button type="button" class="rmPin" data-act="matrixCase" data-id="game">買斷單機遊戲（載入試算）→</button>
            <button type="button" class="rmPin warn" data-act="matrixCase" data-id="dayuan">大苑子（偽訂閱爭議）↗</button>
          </div>
        </div>
        <div class="rmQuad qBR">
          <div class="rmHead">右下｜高剛需 × 中低緩衝（本組推薦觀察區）</div>
          <b>「買斷＋訂閱雙軌（須權衡維護與互噬成本）」</b>
          <div class="rmItems">
            <button type="button" class="rmPin hero" data-act="matrixCase" data-id="celsys">CELSYS (CSP) 財報與指數 →</button>
          </div>
        </div>
      </div>
      <div class="rmSpacer"></div>
      <div class="rmXAxis"><span>← 低剛需／低頻使用</span><span>產品不可取代性／每日使用頻率</span><span>高剛需／每日必開 →</span></div>
    </div>
  </section>`;
}

function renderOverview() {
  state.notes = {};
  const p = plan;
  const bizBtns = Object.values(BUSINESS_SCENARIOS)
    .map(sc => `<button type="button" class="ovScBtn ${state.activeScenario === sc.bizId ? 'on' : ''}" data-act="loadBiz" data-id="${sc.bizId}">${esc(sc.short)}</button>`).join('');
  const feeBtns = [
    [0, '0% 無抽成'],
    [3, '官網 3%'],
    [15, '次年/Google 15%'],
    [30, '平台首年 30%']
  ].map(([v, lbl]) => `<button type="button" class="chip ovFeeBtn ${Math.abs((p.feePct || 0) - v) < 1e-6 ? 'on' : ''}" data-act="applyFeeQuick" data-id="${v}">${lbl}</button>`).join('');

  $('main').innerHTML = `
    <div id="overviewShell" class="ovShell">
      <div class="ovHero">
        <div>
          <h1>軟體公司不改純訂閱制，真的會慢慢死掉嗎？</h1>
          <p class="ovSub">用 <b>3 個白話生存問題</b> 檢驗買斷、雙軌與純訂閱，免背財金術語即可算出跑道、抽成實賺與留存底線。</p>
        </div>
        <div class="ovScRow" role="group" aria-label="一鍵切換簡報核心情境">${bizBtns}</div>
      </div>
      <div id="overviewOut" class="ovOut" aria-live="polite"></div>
      <details class="card ovQuickEdit">
        <summary>帶入我的軟體產品試算（買斷價、訂閱價、現金、月支出、通路抽成）</summary>
        <div class="ovInputGrid">
          ${field('ov_name', '產品名稱', p.name, 'maxlength="58"', 'text')}
          ${select('ov_cur', '幣別', languages, p.cur)}
          ${field('ov_buy', '買斷單價', p.buy, costAttrs)}
          ${field('ov_sub', '訂閱單價', p.sub, costAttrs)}
          ${select('ov_term', '週期', { 1: '月繳', 12: '年繳' }, p.term)}
          ${field('ov_n', '原買斷人數', p.n, 'min="1" max="1000000" step="1"')}
          ${field('ov_a', '願意改訂人數', p.a, `min="0" max="${p.n}" step="1"`)}
          ${field('ov_firstCash', '期初現金', p.firstCash, 'min="0" step="0.01" placeholder="選填"')}
          ${field('ov_monthly', '每月固定支出', p.monthly, 'min="0" step="0.01" placeholder="選填"')}
          ${field('ov_discountPct', '年折現率 %', p.discountPct ?? 0, 'min="0" max="50" step="0.1"')}
        </div>
        <div class="line" style="margin-top:10px">
          <div class="choices" style="margin:0"><span class="micro">通路抽成快選：</span>${feeBtns}</div>
          <div class="choices" style="margin:0">${btn('goFlow', '展開逐月現金曲線 →', 'outline')}${btn('goLab', '調整留存與 CAC →', 'chip')}</div>
        </div>
      </details>
    </div>
    <div id="overviewLower" class="stack" style="margin-top:16px"></div>`;
  updateOverviewOut();
}

function updateOverviewOut() {
  const outEl = $('overviewOut');
  const lowerEl = $('overviewLower');
  if (!outEl || !lowerEl) return;
  state.notes = {};

  const { simPlan: p, cashIncomplete } = Finance.normalizePlanForSim(plan);
  let sim, sw, lim, sens, mat, voi, ue;
  try {
    sim = Finance.forecast(p);
    sw = Finance.switching(p);
    lim = Finance.monthlyLimit(p);
    sens = Finance.sensitivity(p);
    mat = Finance.decisionMatrix(p);
    voi = Finance.voiPriorities(p);
    ue = Finance.unitEconomics(p);
  } catch (e) {
    outEl.innerHTML = tip('<b>輸入數值有誤，暫停重算</b>：' + esc(e.message) + '（請確認價格為正數，或按右上角「重設本頁」）。', 'warn');
    lowerEl.innerHTML = '';
    return;
  }

  const cur = languages[p.cur];
  const srcBinding = p.name + ' · ' + p.months + ' 個月 · ' + cur;
  const funded = sim.funded;
  const hasVar = sim.econ.hasVarCosts;
  const hasEcon = sim.econ.active;
  const feeBtnsCompact = [
    [0, '0%'], [3, '官網 3%'], [15, '次年 15%'], [30, '首年 30%']
  ].map(([v, lbl]) => `<button type="button" class="chip miniFee ${Math.abs((p.feePct || 0) - v) < 1e-6 ? 'on' : ''}" data-act="applyFeeQuick" data-id="${v}">${lbl}</button>`).join('');

  // Verdict Card 1: Cash Runway & Solvency
  const subStats = sim.econStats[0];
  const dualStats = sim.econStats[1];
  const anyNeg = funded && sim.econStats.some(s => s.cashNegM > 0);
  const subNeg = funded && subStats.cashNegM > 0;
  const c1Tone = cashIncomplete ? 'amber' : (!funded ? 'amber' : (subNeg ? 'red' : (anyNeg ? 'amber' : 'green')));
  const c1Badge = cashIncomplete ? '待補齊另一欄' : (!funded ? '未填現金' : (subNeg ? '🔴 斷鏈風險' : (anyNeg ? '🟡 部分缺錢' : '🟢 資金安全')));
  const runwayVal = sim.runway.state === 'ok' ? fmt(sim.runway.months, 1) + ' 個月' : (sim.runway.state === 'zero_burn' ? '無耗損' : '—');
  const c1Headline = cashIncomplete
    ? '請補齊兩欄'
    : (!funded
      ? '先填現金與月支出'
      : (subNeg
        ? `第 ${subStats.cashNegM} 月斷鏈`
        : `跑道 ${runwayVal}`));
  const c1Why = why('ovCash', c1Headline, '會不會半路沒錢發薪水？（現金跑道與缺口）', [
    funded ? `期初現金 ${money(p.firstCash)} ÷ 每月共同固定支出 ${money(p.monthly)} ＝ 零營收支撐 ${runwayVal}。` : '尚未填寫期初現金與共同月支出。',
    funded ? `純訂閱最低現金為 ${money(subStats.cashLow)}（${when(subStats.cashLowM)}）` + (subNeg ? `，至少需補 ${money(subStats.cashNeed)}。` : '，全期月底現金為正。') : `若以期初 0 試算，純訂閱每月最多只能支出 ${money(lim.admissible)}（第 ${lim.when} 月受限）。`,
    `雙軌最低現金為 ${funded ? money(dualStats.cashLow) + '（' + when(dualStats.cashLowM) + '）' : '未檢核'}。`
  ], '月底彙總，未計日內應付帳期、借貸與稅負。', srcBinding);
  const c1Sub = cashIncomplete
    ? '目前只填了單欄現金條件；已暫停斷鏈判定以免誤導，補齊兩欄即可即時檢核。'
    : (!funded
      ? `期初若為 0，純訂閱月支出上限 ${money(lim.admissible)}（第 ${lim.when} 月受限）。`
      : (subNeg
        ? `純訂閱最低 ${money(subStats.cashLow)}（缺 ${money(subStats.cashNeed)}）；雙軌${dualStats.cashNegM > 0 ? '第 ' + dualStats.cashNegM + ' 月也缺' : '則全程安全'}。`
        : `純訂閱最低 ${money(subStats.cashLow)}（${when(subStats.cashLowM)}），全期不缺錢。`));

  // Verdict Card 2: NPV Winner after platform fees
  const bestIdx = sim.npvLeaders[0];
  const winnerLabel = sim.npvLeaders.map(i => aliases[i]).join('、');
  const bestStats = sim.econStats[bestIdx];
  const crossA = sim.crossover[0];
  const crossB = sim.crossover[1];
  const crossDesc = bestIdx === 1 && crossB.sustainedCrossM !== null
    ? `雙軌第 ${crossB.sustainedCrossM} 月穩態超越買斷`
    : (crossA.sustainedCrossM !== null
      ? (crossA.relapsed ? `純訂閱第 ${crossA.sustainedCrossM} 月穩態追平買斷` : `純訂閱第 ${crossA.sustainedCrossM} 月起超越買斷`)
      : (crossA.firstCrossM !== null ? `期末未追平買斷（第 ${crossA.firstCrossM} 月短暫觸及）` : `${p.months} 月內純訂閱未超越買斷`));
  const c2Tone = bestIdx === 1 ? 'green' : (bestIdx === 2 ? 'amber' : 'green');
  const c2Why = why('ovWinner', winnerLabel + ' 最高', '扣抽成與折現後，哪一案實賺最多？', [
    `A 純訂閱 NPV：${money(sim.econStats[0].npvContrib)}（被抽成與變動成本扣掉 ${money(sim.econStats[0].varCostSum)}）。`,
    `B 雙軌 NPV：${money(sim.econStats[1].npvContrib)}（含雙軌月維護費合計 ${money(sim.econStats[1].extraSum)}）。`,
    `C 買斷 NPV：${money(sim.econStats[2].npvContrib)}（變動成本合計 ${money(sim.econStats[2].varCostSum)}）。`,
    `雙軌每月最多可多花 ${sim.contribLoad < 0 ? '零加費仍落後' : money(sim.contribLoadAffordable)} 維護費（含變動成本基準）。`
  ], '折現後邊際貢獻未扣三案共同固定支出與稅負。', srcBinding);
  const c2Sub = `實拿 NPV ${compact(bestStats.npvContrib)} ${p.cur}｜${crossDesc}。`;

  // Verdict Card 3: Minimum retention threshold & CLV/CAC
  const tr = sim.trial;
  const c3Ok = hasEcon ? tr.contrib.possibleContrib : tr.possible;
  const c3Need = hasEcon ? tr.contrib.needContrib : tr.need;
  const c3Rate = hasEcon ? tr.contrib.rateContrib : tr.rate;
  const stayP = ue.singleStayPaybackPeriods;
  const c3Headline = c3Ok ? (c3Need === 0 ? '首期已追平' : `留 ${pct(c3Rate, 1)}`) : (stayP !== null ? `第 ${stayP} 期追平` : '兩期追不平');
  const c3Tone = c3Ok ? ((c3Rate !== null && c3Rate > 80) ? 'amber' : 'green') : (stayP !== null ? 'amber' : 'red');
  const c3Pill = c3Ok ? '條件可達' : (stayP !== null ? `需長期留存` : '無法追平');
  const c3Why = why('ovKeep', c3Headline, '客人至少要留多少比例才追平買斷？', [
    `目前首批 ${fmt(p.n)} 人中有 ${fmt(p.a)} 人願意改訂。`,
    hasEcon ? `含抽成 ${sim.econ.feePct}% 與折現 ${sim.econ.discountPct}%：兩期最低需留 ${c3Need === null ? '無解' : fmt(c3Need) + ' 人'}。` : `名目兩期最低需留 ${fmt(tr.need)} 人（少 1 人仍差 ${tr.need > 0 ? money(-tr.prev) : '0'}）。`,
    stayP !== null ? `單一不流失訂戶約需連續付費 ${stayP} 期（含折現）才能追平一次買斷。` : '目前單期淨貢獻結構難以追平買斷。',
    `單一新訂戶 ${p.months} 個月期內預期折現 CLV ＝ ${money(ue.horizonClv)}` + (sim.econ.cac > 0 ? `；LTV ÷ CAC ＝ ${fmt(ue.clvToCac, 2)} 倍。` : '（未設定 CAC）。')
  ], '這是收款追平門檻，不代表客戶實際願意續訂的機率。', srcBinding);
  const c3Sub = c3Ok
    ? (c3Need === 0 ? `改訂首期即超越買斷。` : `至少 ${fmt(c3Need)} 人續訂｜期內單客 CLV ${compact(ue.horizonClv)} ${p.cur}${sim.econ.cac > 0 ? `（${fmt(ue.clvToCac, 1)}x CAC）` : ''}。`)
    : (stayP !== null
      ? `兩期收款尚低於買斷；單客連續付 ${stayP} 期追平｜CLV ${compact(ue.horizonClv)} ${p.cur}${sim.econ.cac > 0 ? `（${fmt(ue.clvToCac, 1)}x CAC）` : ''}。`
      : `即使全數續訂，兩期仍追不上買斷（須拉長期間或降低抽成）。`);

  outEl.innerHTML = `
    <div class="ovFeeBar">
      <span class="micro"><b>目前檢視：</b>${esc(p.name)}（${p.months} 月 · ${esc(p.cur)}）</span>
      <div class="ovFeeBtns"><span class="micro">通路抽成：</span>${feeBtnsCompact}</div>
    </div>
    <div class="verdictTriad">
      <article class="vCard ${c1Tone}">
        <div class="vTop"><span>① 會不會沒錢發薪水？</span><em class="vPill">${c1Badge}</em></div>
        <div class="vMain">${c1Why}</div>
        <p>${esc(c1Sub)}</p>
      </article>
      <article class="vCard ${c2Tone}">
        <div class="vTop"><span>② 扣抽成後誰實賺最多？</span><em class="vPill">${sim.econ.feePct}% 抽成</em></div>
        <div class="vMain">${c2Why}</div>
        <p>${esc(c2Sub)}</p>
      </article>
      <article class="vCard ${c3Tone}">
        <div class="vTop"><span>③ 至少要留幾 % 才不虧？</span><em class="vPill">${c3Pill}</em></div>
        <div class="vMain">${c3Why}</div>
        <p>${esc(c3Sub)}</p>
      </article>
    </div>`;

  // Lower Layer 2 (P.25 & P.26 2x2 Matrix) + Layer 3 (collapsible deep-dive finance tables)
  const scoreRows = [0, 1, 2].map(i => {
    const es = sim.econStats[i];
    const leadN = sim.npvLeaders.includes(i);
    const status = funded
      ? (es.cashNegM > 0 ? tag(`第 ${es.cashNegM} 月缺錢`, 'red') : tag(leadN ? '領先且安全' : '資金安全', 'dark'))
      : tag(leadN ? 'NPV 領先' : '未填現金', 'sand');
    return [
      dot(modeNames[i], i),
      money(es.grossSum),
      money(es.varCostSum + es.extraSum),
      `<b>${money(es.npvContrib)}</b>${leadN ? ' ★' : ''}`,
      funded ? `${money(es.cashLow)}（${when(es.cashLowM)}）` : '未填',
      status
    ];
  });

  const swTwo = tr.possible ? (tr.need === 0 ? '首期追平' : `${fmt(tr.need)} 人（${pct(tr.rate)}）`) : `兩期無解（需 ${fmt(tr.need)} 人）`;
  const swTwoCounter = tr.possible ? (tr.need > 0 ? `留 ${fmt(tr.need - 1)} 人差 ${money(-tr.prev)}` : '—') : `全續仍差 ${money(-tr.best)}`;
  const swRetainTxt = sw.viable === null ? '無解' : sw.viable + '%';
  const swRetainCounter = sw.viable !== null && sw.viable > 0 ? `${sw.viable - 1}% 差 ${money(sw.points[sw.viable - 1].difference)}` : (sw.viable === 0 ? '0% 亦達標' : `100% 差 ${money(sw.hi.difference)}`);
  const swDualTxt = sim.load < 0 ? '零加費仍落後' : money(sim.loadAffordable) + '/月';
  const swDualCounter = sim.load < 0 ? `落後 ${money(-sim.load * p.months)}` : `加 ${money(sim.loadStep)} 落後 ${money(-sim.loadCounterDiff)}`;
  const swCapTxt = `${money(lim.admissible)}/月（第 ${lim.when} 月）`;
  const swCapCounter = `加 ${money(lim.step)} 第 ${lim.when} 月缺 ${money(lim.counterDeficit)}`;

  // 5x5 Phase matrix (fix tie warning!)
  const curWP = Math.round(100 * p.a / p.n);
  const curRP = p.retain;
  const nearIdx = (arr, v) => arr.reduce((best, x, idx) => Math.abs(x - v) < Math.abs(arr[best] - v) ? idx : best, 0);
  const rNear = nearIdx(mat.willingRates, curWP), cNear = nearIdx(mat.retainRates, curRP);
  const matrixHTML = `<div class="scroll"><table class="phaseGrid" aria-label="改訂率與續訂率決策矩陣">
    <thead><tr><th scope="col">改訂 \\ 續訂*</th>${mat.retainRates.map(rp => `<th scope="col">${rp}%</th>`).join('')}</tr></thead>
    <tbody>${mat.cells.map((row, ri) => `<tr><th scope="row">${mat.willingRates[ri]}%<small class="blk">${fmt(row[0].cellA)}人</small></th>${row.map((cell, ci) => {
      const isTie = cell.leaders.length > 1;
      const cls = ['pCell', isTie ? 'leadTie' : 'lead' + cell.leaderIdx, (ri === rNear && ci === cNear) ? 'curCell' : ''].join(' ');
      const short = isTie ? '平手' : ['純訂閱', '雙軌', '買斷'][cell.leaderIdx];
      const warn = cell.leaders.some(idx => (idx === 0 && cell.deficitA) || (idx === 1 && cell.deficitB) || (idx === 2 && cell.deficitC));
      return `<td class="${cls}" title="${esc(`改訂 ${cell.willingPct}%，續訂 ${cell.retainPct}%：領先 ${short}，A−C 淨貢獻 ${money(cell.aMinusC)}`)}"><b>${short}${warn ? ' !' : ''}</b><small>${compact(cell.aMinusC)}</small></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;

  const sensRows = sens.items.map(it => [
    `<b>${esc(it.label)}</b><br><small>${esc(it.basis)}</small>`,
    `${fmt(it.lowVal)} ～ ${fmt(it.highVal)} ${esc(it.unit)}`,
    `${money(it.lowRes.aMinusC)}<br><small>${esc(it.lowRes.leaderLabel)}</small>`,
    `${money(it.highRes.aMinusC)}<br><small>${esc(it.highRes.leaderLabel)}</small>`,
    it.dormantReason ? tag('觀察期未觸發', 'sand') : (it.flipsDecision ? tag('會翻盤', 'red') : tag('未翻盤', 'dark'))
  ]);

  const checkItems = [...voi.blocker, ...voi.priority].map(x =>
    `<div class="voiItem ${voi.blocker.includes(x) ? 'blk' : 'pri'}"><div class="line"><b>${esc(x.item)}</b><span class="tag ${voi.blocker.includes(x) ? 'red' : 'sand'}">找：${esc(x.targetWho)}</span></div><p class="micro"><b>臨界條件：</b>${esc(x.thresholdNote)}</p><p class="micro"><b>建議行動：</b>${esc(x.reason)}</p></div>`
  ).join('') || '<p class="micro">目前測試區間內尚無單因子翻盤，仍建議先以單一產品或單一區域試行並設定停損門檻。</p>';

  lowerEl.innerHTML = `
    ${renderRiskMatrix2x2()}
    <details class="card deepPanel">
      <summary>展開完整財管記分板（名目收款／變動成本／NPV／最低現金水位）</summary>
      ${table(['方案', '名目總收款', '抽成＋變動＋維護費', '折現後 NPV', '最低現金水位', '狀態'], scoreRows, '三方案完整財務記分板')}
      <p class="micro">折現率 ${sim.econ.discountPct}%、通路抽成 ${sim.econ.feePct}%；共同固定支出在方案差額比較時互相抵銷，但已計入「最低現金水位」。單客期內預期 CLV：<b>${money(ue.horizonClv)}</b>${sim.econ.cac > 0 ? `｜CAC：${money(sim.econ.cac)}｜LTV/CAC：${fmt(ue.clvToCac, 2)} 倍` : ''}。</p>
    </details>
    <details class="card deepPanel">
      <summary>展開四大決策轉折值與「差 1 單位」反例驗算表</summary>
      ${table(['比較目標', '剛好達標界線', '差 1 單位反例', '意義'], [
        ['兩期追平買斷（名目收款）', swTwo, swTwoCounter, '最低續訂底線'],
        ['全期純訂閱追平買斷' + (funded ? '且不缺錢' : ''), swRetainTxt, swRetainCounter, '固定其他參數'],
        ['雙軌月維護加費上限（名目）', swDualTxt, swDualCounter, '決定雙軌划不划算'],
        ['純訂閱各月底現金 ≥ 0', swCapTxt, swCapCounter, lim.start === 0 && !funded ? '暫以期初 0 試算' : '依目前期初現金']
      ], '四大轉折值與反例')}
      <div class="choices">${btn('benchCase', '載入 Bandicam 63/62', 'chip', 'data-id="band63"')}${btn('benchCase', '載入 66→52 成本反例', 'chip', 'data-id="price66"')}${btn('benchCase', '載入雙軌 1,500/1,501', 'chip', 'data-id="dual1500"')}${btn('benchCase', '載入支出上限 25,000/25,001', 'chip', 'data-id="cap25000"')}</div>
    </details>
    <details class="card deepPanel">
      <summary>展開 5×5 雙變數決策相圖與敏感度壓力測試</summary>
      <p class="micro">虛線框為目前設定最接近區間；<b>!</b> 代表該領先（或平手）方案途中出現現金缺口。</p>
      ${matrixHTML}
      <h3>單因子敏感度檢驗</h3>
      ${table(['假設與範圍', '測試區間', '下界 (A−C)', '上界 (A−C)', '是否翻盤'], sensRows, '單因子敏感度')}
    </details>
    <details class="card deepPanel">
      <summary>展開「回公司最該先查哪幾筆帳？」實務查證清單</summary>
      ${checkItems}
    </details>`;
}
