'use strict';
const getCase=()=>state.companies.find(c=>c.id==='CELSYS_3663');
const monthlySource='https://www.celsys.com/files/user/pdf/ir/monthly-report/2026/mr_2026-1120.pdf';
const sources={
 cohort:'https://docs.stripe.com/billing/subscriptions/analytics',
 sec:'https://www.sec.gov/search-filings/edgar-application-programming-interfaces'
};
function defaultHistory(){
 const co=getCase();
 return co?.trend?{data:Finance.analyse(Finance.series(co.trend)),unit:'百萬日圓',names:['工具等','訂閱','兩項合計'],label:'CELSYS 內容製作事業',real:true,trend:co.trend}:null;
}
function renderHistory(){
 if(!state.history)state.history=defaultHistory();
 $('main').innerHTML=heading('雙軌制的威力：另一項收入補回了多少？','對照去年同月，檢查買斷工具遇到促銷改期或淡季下滑時，訂閱收入是否穩穩托住底盤。',btn('historyCSV','匯出分析 CSV（供 Excel）'))+
 `<div class="plain-intro"><b>這頁幫你解決什麼？</b><p>想知道「保留買斷＋擴大訂閱是不是真的比較穩？」先看簡報 P.23 的 <b>2026 年 9 月促銷改期對照</b>，再自由檢視任一月份與匯入自家公司的雙欄月報。</p></div>`+
 `<div class="toolbar">${btn('resetHistory','CELSYS 官方月報','chip '+(state.history?.real?'on':''))}${btn('import','匯入我的月報','accent')}${btn('pasteMonth','貼上月報','chip')}${btn('sample','下載範本','plain')}<input id="upload" type="file" accept=".csv,.tsv,.txt,.xlsx" hidden></div>
 <div id="pasteBox"></div><div id="mapping"></div><div class="stack" id="analysis"></div>`;
 drawHistory();
}
const asChange=v=>finite(v)?signed(v)+'%':'—';
function drawHistory(){
 state.notes={};const h=state.history;
 if(!h){$('analysis').innerHTML=tip('尚無公開月報，可自行匯入同一幣別、同一期間的兩欄收入。');return}
 const {real,unit,label,names,data}=h,{all,pairs,rows,falls,hits,tight,missing,blanks}=data;
 const [a,b,total]=names.map(esc),u=esc(unit);
 const periodName=rows[0].date+' 至 '+rows.at(-1).date;
 const src=label+'，'+periodName+'，'+unit+(real?'。公司 2026 年 10 月月報第 4 頁，三個月移動平均（3MA）。':'。使用者本機匯入。');
 const limit='只表示已觀察的同月金額變化。無法單靠整體金額推斷客戶是否同一批、退訂原因或因果效果。';
 const qty=why('offset',hits.length+' / '+falls.length,'另一項足以補回的期數',[
 '找到 '+rows.length+' 個月份，其中 '+pairs.length+' 期和去年同月的兩個收入欄都有值。',
 names[0]+' 下降 '+falls.length+' 期。只在這些期間中，逐一比較兩項合計和去年同月。',
 '合計持平或成長 '+hits.length+' 期，未補足 '+(falls.length-hits.length)+' 期。'],limit,src);

 // Slide P.23 reconciliation card when viewing CELSYS official report
 const p23Card = real ? `<section class="card p23Card">
   <div class="line"><h2>簡報 P.23 核心對照：促銷改期衝擊 vs 訂閱底盤 <span class="src-badge real">官方月報</span></h2><button type="button" class="chip" data-act="sept">檢視 2026-09 明細 ↓</button></div>
   <div class="stats">
     ${stat('2026/09 工具等年增率', '−16.98%', '促銷從 9 月移至 10 月，買斷瞬間翻負（176 vs 212）', 'neg')}
     ${stat('2026/09 訂閱年增率', '+31.8%', '精確值 +31.76%（560 vs 425），穩托固定月薪')}
     ${stat('3MA 年化訂閱 ARR（4 年）', '3.7 倍', '2022/01 ¥1,834M → 2026/10 ¥6,846M（下圖自 2023/01 起）')}
   </div>
   <p class="micro">口徑說明：下表採月報第 4 頁之三個月移動平均（3MA）整數值；2026/09 工具等 (176−212)÷212＝−16.98%，訂閱 (560−425)÷425＝+31.76%（四捨五入為簡報之 +31.8%）。2023/05 ARR 曾短暫滑落至 ¥2,462M，主因為更換防盜刷金流。</p>
 </section>` : '';

 const note=real?'各期為近三個月平均（3MA），前後兩期共用兩個月。工具等含法人業務，不可當成純個人買斷收入。':'匯入前請自行確認兩項業務不重疊，幣別、單位與認列方式一致。';
 const choices=Object.fromEntries(pairs.map(r=>[r.date,r.date+(r.gap>0?(r.net<0?'  未補足':'  補足'):'')]));
 const statText=all.map((g,i)=>[
  dot(names[i],i),g.n?g.declines+' / '+g.n:'—',
  finite(g.sd)?why('vol'+i,fmt(g.sd,2,2),names[i]+' 年增率的波動（百分點）',[
   '每期年增率 ＝（本期金額 − 去年同期）÷ 去年同期 × 100%。分母為零不算。', '取 '+g.n+' 個有效年增率，分別減去平均，將各差額平方後加總。',
   '除以 '+(g.n-1)+' 再開根號，得到樣本標準差 '+fmt(g.sd,4)+' 個百分點。'],'波動較小只代表過去的年增率比較集中。重疊月份無法視為獨立樣本。',src):'不足 2 筆',
  fmt(g.qsd,2,2)+'（'+g.qn+' 筆）']);
 const drops=all[2].n>0?all[2].declines+' / '+all[2].n:'—';
 const head=`<div class="line"><h2>${esc(label)}</h2>${tag(real?'官方月報 · 3MA 移動平均':'本機匯入','dark')}</div>
 <p>${periodName}　·　${u}　·　${rows.length} 期</p>
 <div class="stats">
 ${stat(a+' 下降期間，'+b+' 足以補回',falls.length?qty:'無下滑期',falls.length?'另有 '+(falls.length-hits.length)+' 期未補足':pairs.length?'不適用':'需要去年同月資料')}
 ${stat('兩項合計年減期數',drops,'只計入可算年增率的月份')}
 ${stat('下滑時合計變化最小',tight?signed(tight.net):'—',tight?tight.date+' · '+u:'缺少可比較的下滑月份',tight?.net<0?'neg':'')}</div>
 <p class="micro">${note} ${real?link(monthlySource+'#page=4','查看官方月報第 4 頁'):''}</p>`;
 const problems=[missing?'期間內有 '+missing+' 個缺月，已保留空白。':'',blanks?blanks+' 期有空欄，未補零。':'',pairs.length===0?'尚無兩欄都完整的去年同月對照，需跨年度資料。':'',all.some(v=>v.n<pairs.length)?'有前期為 0 的收入，該項不計年增率，仍可比較金額。':''].filter(Boolean).join(' ');
 const body=pairs.length?block('選一個月，拆開看差額',`<div class="toolbar dates">${select('historyDate','對照月份',choices,h.pick&&choices[h.pick]?h.pick:tight?.date||pairs.at(-1).date)}
 ${tight?btn('worst','最難補回的月份','chip'):''}${real?btn('sept','2026 年 9 月（簡報 P.23）','chip'):''}</div><div id="pair"></div>`):'';
 const raw=table(['月份',a,b,total,'合計年增率','較去年增減',...(real?['當月解約率']:[])],rows.map((r,i)=>[r.date,fmt(r.a),fmt(r.b),fmt(r.total),asChange(r.rates[2]),signed(r.net),...(real?[i>=12?pct(h.trend.churn[i-12],1):'—']:[])]),'每期收入與變化','tall');
 $('analysis').innerHTML=p23Card+block('',head)+(problems?tip(problems,'warn'):'')+body+
 block('收入趨勢',`<div class="toolbar">${btn('levelChart','收入金額','chip '+(!h.yoy?'on':''))}${btn('yoyChart','同期年增率','chip '+(h.yoy?'on':''))}</div><div id="historyChart"></div>`)+
 block('合在一起後，成長率比較穩嗎？',statText.length?table(['項目','年減 / 可算期數','年增率波動','只取季底的波動'],statText,'年增率波動比較')+
 `<p>波動用年增率的樣本標準差表示，單位是百分點。數字越小，成長速度起伏越小。</p>
 ${real?tip('這組資料中，合計的波動低於工具等，但看全部月份時仍高於訂閱。只看季底時排序改變，代表樣本期間與取樣方式都很重要。','light'):''}
 <p class="micro">${limit} 合計先加金額再算成長率。</p>`:'')+
 `<details class="card"><summary>逐月原始值與對照</summary><p>${u}。破折號代表沒有可用值。${real?'解約率另取自第 2 頁，自 2024 年 1 月起。':''}</p>${raw}</details>`;
 drawHistoryPair();
}
function drawHistoryPair(){
 const h=state.history,{rows}=h.data;
 const i=rows.findIndex(r=>r.date===$('historyDate')?.value),r=rows[i];
 $('historyChart').innerHTML=chart(['a','b','total'].map((key,k)=>rows.map(r=>h.yoy?r.rates[k]:r[key])),rows.map(r=>r.date),h.names,{unit:h.yoy?'年增率 %':h.unit,highlight:i,zero:true});
 if(!r?.prev)return;
 h.pick=r.date;
 const label=r.gap>0?(r.net>=0?'已補足':'未補足'):'第一項未下降';
 const line=why('net',signed(r.net),'合計與去年同月相差多少',[
 h.names[0]+' 由 '+fmt(r.prev.a)+' 變為 '+fmt(r.a)+'，變化 '+signed(-r.gap)+'。',
 h.names[1]+' 由 '+fmt(r.prev.b)+' 變為 '+fmt(r.b)+'，變化 '+signed(r.gain)+'。',
 '合計 '+fmt(r.total)+' − '+fmt(r.prev.total)+' ＝ '+fmt(r.net)+'。'
 ],h.real?'依公司公布的整數相加，微小差額可能受截數影響。':'先核對兩項收入的範圍。',h.label+' · '+r.date+' · '+h.unit);
 const churn=h.real?h.trend.churn[i-12]:null;
 $('pair').innerHTML=table(['收入項目',r.prev.date,r.date,'增減（'+esc(h.unit)+'）','年增率'],['a','b','total'].map((key,j)=>[dot(h.names[j],j),fmt(r.prev[key]),fmt(r[key]),j===2?line:signed(r[key]-r.prev[key]),asChange(r.rates[j])]),'同月收入比較')+
 `<div class="line pairLine">${tag(label,r.net<0?'red':'')}<span>${r.gap>0?'第一項少了 '+fmt(r.gap)+'，第二項'+(r.gain<0?'也少了 ':'增加 ')+fmt(Math.abs(r.gain))+'。':''}兩項合計${r.net===0?'持平':r.net>0?'多了 '+fmt(r.net):'少了 '+fmt(-r.net)} ${esc(h.unit)}。</span></div>
 ${h.real&&r.date==='2024-02'?tip('依公布的整數，合計只從 503 變成 504。考慮截數，最合適的描述是「大致持平」。','warn'):''}
 ${finite(churn)?`<p>同月公司公告解約率 <b>${pct(churn,1)}</b>。分母是上月底付費合約數，分子是當月解約件數，可能含重複解約。不能用 100% 減它來表示某批人的年續訂率。 ${link(monthlySource+'#page=2','第 2 頁')}</p>`:''}`;
}
function historyCSV(){
 const h=state.history;if(!h)return message('請先載入資料。');
 csv('收入同月比較.csv',[['來源',h.label,h.unit,h.real?'三個月移動平均，按月報顯示值加總':'本機資料'],['月份',...h.names,'第一項年增%','第二項年增%','合計年增%','合計增減',...(h.real?['當月解約率%']:[])],...h.data.rows.map((r,i)=>[r.date,r.a,r.b,r.total,...r.rates.map(x=>finite(x)?+x.toFixed(6):null),r.net,...(h.real?[h.trend.churn[i-12]??null]:[])])]);
}
function sampleCSV(){
 const data=defaultHistory();
 csv('月報匯入範本.csv',[['月份','工具等','訂閱'],...(data?data.data.rows.map(r=>[r.date,r.a,r.b]):[])]);
}

let pendingFile=null;
function importError(e){
 const el=$('mapError')||$('mapping');if(el)el.innerHTML=tip(esc(e.message||'無法讀取這份檔案。')+' 目前的分析仍保留。','warn');
}
async function openHistoryFile(file){
 if(!file)return;
 if($('pasteBox'))$('pasteBox').textContent='';
 const token=++state.seq;
 try{
 const book=await InputData.open(file);
 if(token!==state.seq||!$('mapping'))return;
 pendingFile={book,rows:[],sheet:0};
 $('mapping').innerHTML=block('確認欄位與單位',`<p>資料只在這個分頁分析。首列為欄名，月份用 YYYY-MM，收入用同單位非負數。公式請先貼為值。</p>
 <div class="fields">${select('sheet','工作表',book.names,0)}${field('unit','金額單位','','required maxlength="30" placeholder="例如 千元新台幣"','text')}</div>
 <div id="columns"></div><div id="mapError" role="alert"></div><div class="choices">${btn('apply','以這三欄分析','accent')}${btn('cancelImport','取消','plain')}</div>`);
 await loadSheet();
 }catch(e){if(token===state.seq)importError(e)}
}
async function loadSheet(){
 const item=pendingFile;if(!item)return;
 const i=+$('sheet').value,token=++state.seq;
 item.rows=[];$('columns').innerHTML='正在讀取資料…';$('mapError').textContent='';
 try{
 const rows=await item.book.load(i);
 if(token!==state.seq||!$('columns'))return;
 if(rows.length<2||rows[0].length<3)throw Error('請提供包含標題的三欄資料。');
 const names=rows[0].map((s,j)=>fmt(j+1)+' · '+(s.slice(0,55)||'無欄名'));
 item.rows=rows;item.sheet=i;
 const date=rows[0].findIndex(s=>/月|date|time|period/i.test(s));
 const cols=[Math.max(0,date),...rows[0].map((_,j)=>j).filter(j=>j!==Math.max(0,date))];
 $('columns').innerHTML=`<div class="fields three">${['月份','收入一','收入二'].map((l,j)=>select('col'+j,l,names,cols[j])).join('')}</div><p>擷取前 3 列預覽</p>${table(rows[0].map(n=>esc(n.slice(0,55))),rows.slice(1,4).map(r=>r.map(n=>esc(n.slice(0,55)))),'本機資料預覽')}`;
 }catch(e){if(token===state.seq&&$('columns')){$('columns').textContent='';importError(e)}}
}
function applyHistory(){
 try{
 const item=pendingFile;
 if(!item?.rows.length)throw Error('尚無可匯入的資料。');
 const unit=$('unit').value.trim();if(!unit)throw Error('請填寫兩欄收入共用的單位。');
 const map=[0,1,2].map(i=>+$('col'+i).value),series=InputData.parse(item.rows,map,item.book.offset);
 const names=map.slice(1).map((i,j)=>item.rows[0][i].slice(0,32)||'收入'+(j+1));
 if(names[0]===names[1])names.forEach((n,i)=>names[i]=(i?'乙 ':'甲 ')+n);
 const data=Finance.analyse(series);
 state.history={data,unit,names:[...names,'兩項合計'],label:'我的月報',real:false};
 pendingFile=null;renderHistory();message('已在本機完成分析，共 '+series.length+' 筆。');
 }catch(e){importError(e)}
}

const annualNames={revenue_m:'營收',op_income_m:'營業利益',net_income_m:'稅後損益',ocf_m:'營業現金流',cash_m:'現金等',curr_liab_m:'流動負債',def_rev_m:'遞延收入等'};
function companyOptions(){
 return Object.fromEntries(state.companies.map(c=>[c.id,(c.ticker?c.ticker+'　':'')+c.name]));
}
function renderCompany(){
 if(!state.co&&state.companies.length)state.co=state.companies[0];
 const coreBtns=[
   ['CELSYS_3663','CELSYS 雙軌（P.21–24）'],
   ['ADBE_2013_CASE','Adobe 2013 轉型（P.8, 21）'],
   ['MSFT','Microsoft FY26（P.3, 20）']
 ].filter(([id])=>state.companies.some(c=>c.id===id))
  .map(([id,lbl])=>btn('pickCompany',lbl,'chip '+(state.co?.id===id?'on':''),'data-id="'+id+'"')).join('');

 $('main').innerHTML=heading('企業財報診斷：看穿轉型真相與現金緩衝','先選簡報三大核心企業，亦可即時搜尋 SEC 美股 10-K 年報或匯入自家 CSV/XLSX 財報。',btn('annualCSV','匯出年報 CSV'))+
 `<div class="stack">${block('',`<div class="tierRow" style="margin-bottom:10px"><span class="tierLabel">簡報三大核心</span><div class="choices" style="margin:0">${coreBtns}</div></div>
 <div class="fields">${select('companyId','更多預載同業與已匯入案例',companyOptions(),state.co?.id)}
 ${offline?'<div class="micro">單機封裝版可瀏覽預載案例或匯入自家年報。啟動伺服器後可即時查詢美股 SEC 財報。</div>':`<form id="searchForm">${field('query','即時搜尋美股 SEC 10-K 代號','','placeholder="例如 AAPL、NVDA" maxlength="60"','search')}${btn('search','查詢','accent')}</form>`}</div>
 <div id="found" aria-live="polite"></div><div class="choices">${btn('annualFile','匯入其他公司年報','chip')}${btn('pasteAnnual','貼上年報','chip')}${btn('annualSample','下載年報範本','plain')}<input type="file" id="annualUpload" accept=".csv,.tsv,.txt,.xlsx" hidden></div><div id="pasteBox"></div><div id="annualMap"></div>`,'picker')}
 <div class="stack" id="annual"></div></div>`;
 drawCompany();
}
function scopeWarn(c){
 return ({financial:'屬金融、保險或不動產分類。標準營收欄可能只涵蓋部分業務，請核對原始年報。暫停通用獲利分析與資金帶入。',unknown:'產業尚未確認。可檢視財報，暫停帶入產品試算。',general:'只作通用財報閱讀，沒有證據顯示此公司銷售可比較的授權產品。',technology:'產業代碼與資訊服務相關，仍須另外確認這個產品能否買斷或訂閱。',case:'預載官方年報案例可供研究，仍須另查個別產品的授權與收款。',local:'採用你指定的營業範圍與幣別，請對照原始年報。'})[c.kind]||'尚未確認營業範圍。';
}
function detectStatementSignals(series, allowed) {
  if (!allowed || !Array.isArray(series)) return [];
  const signals = [];
  for (let i = 1; i < series.length; i++) {
    const r = series[i], prev = r.prev;
    if (!prev) continue;
    const yoyRev = r.yoy;
    const yoyOp = Finance.rate(r.op_income_m, prev.op_income_m);
    const yoyNi = Finance.rate(r.net_income_m, prev.net_income_m);
    const yoyOcf = Finance.rate(r.ocf_m, prev.ocf_m);
    const yoyDef = Finance.rate(r.def_rev_m, prev.def_rev_m);
    if (finite(yoyRev) && yoyRev > 0 && finite(r.ocf_m) && finite(prev.ocf_m) && r.ocf_m < prev.ocf_m) {
      signals.push(`${esc(r.period)}：營收年增 ${asChange(yoyRev)}，但營業現金流較前期減少。建議核對應收帳款、預收款與付款時點。`);
    }
    if (finite(yoyNi) && yoyNi <= -18 && ((finite(yoyOcf) && yoyOcf >= 5) || (finite(yoyOp) && yoyOp - yoyNi >= 20))) {
      signals.push(`${esc(r.period)}：稅後損益年減 ${fmt(Math.abs(yoyNi),1)}%，但營業現金流（${asChange(yoyOcf)}）或營業利益（${asChange(yoyOp)}）未同步惡化。可能受一次性業外損益、減損或事業處分影響，建議查核附註。`);
    }
    if (finite(yoyOp) && yoyOp <= -20 && finite(yoyDef) && yoyDef >= 15) {
      signals.push(`${esc(r.period)}：營業利益年減 ${fmt(Math.abs(yoyOp),1)}%，但遞延收入／合約負債年增 ${asChange(yoyDef)}。可能與分期認列時間差有關，須核對年報附註。`);
    }
  }
  return signals;
}
function formatMoneyM(valM, cur) {
  if (!finite(valM)) return '—';
  const sym = {JPY:'¥',USD:'$',TWD:'NT$',EUR:'€',HKD:'HK$',GBP:'£',CNY:'CN¥',KRW:'₩'}[cur] || '';
  const sign = valM < -1e-7 ? '−' : '';
  const absM = Math.abs(valM);
  if (absM >= 100) return `${sign}${sym}${fmt(absM / 100, 1)} 億`;
  return `${sign}${sym}${fmt(absM, 1)} M`;
}
function formatEarningsQuality(r, source) {
  const eq = r.earningsQuality || { value: null, state: 'missing' };
  if (eq.state === 'financial') return '不套用';
  if (eq.state === 'missing') return '—';
  if (eq.state === 'loss_pos_ocf') return why('eqState', '虧損但現金為正', '獲利含金量（OCF ÷ 稅後損益）狀態判定', ['稅後損益 ≤ 0，但營業現金流為正（常見於含大額折舊攤銷、減損或預收款）。', '分母為負時若強行相除會得到誤導性負倍數，因此改以狀態明確揭露。'], '請直接並看營業現金流絕對值與年報附註。', source);
  if (eq.state === 'loss_neg_ocf') return why('eqState', '虧損且現金流出', '獲利含金量（OCF ÷ 稅後損益）狀態判定', ['稅後損益與營業現金流皆 ≤ 0。', '若強行相除會「負負得正」偽裝成高含金量，本系統已直接封鎖此誤算。'], '應優先檢視現金跑道與虧損收斂進度。', source);
  const label = fmt(eq.value, 2, 2) + ' 倍';
  const note = eq.state === 'low_base'
    ? '稅後淨利基期極低（淨利率 < 2% 或倍數 > 10），請並看 OCF 絕對金額避免放大誤讀。'
    : (eq.state === 'profit_neg_ocf' ? '警訊：帳面獲利但營業現金流為負，應查應收帳款與營運資金。' : 'OCF 高於 1 倍通常代表帳面獲利有實質現金支撐。');
  return why('eqState', label, '獲利含金量（OCF ÷ 稅後損益）', [`營業現金流 ${fmt(r.ocf_m, 2)} ÷ 稅後損益 ${fmt(r.net_income_m, 2)} ＝ ${label}。`, note], '未剔除一次性業外與營運資本短期波動。', source);
}
function drawCompany(){
 state.notes={};
 const c=state.co;
 if(!c?.rows?.length){$('annual').innerHTML=tip('沒有可顯示的年報，請選擇另一組資料。');return}
 const typ=c.kind;
 const series=Finance.annual(c.rows, typ),r=series.at(-1),unit=c.unit_label;
 const source=c.name+' '+r.period+'　'+unit+'，'+c.source_label;
 const allowed=['case','local','technology'].includes(typ);
 const revYoy=typ==='financial'?'另查年報':finite(r.yoy)?why('annualChange',asChange(r.yoy),'營收年增率',[
   r.period+' 營收 '+fmt(r.revenue_m,3)+'，前期 '+fmt(r.prev.revenue_m,3)+'。',
   '（'+fmt(r.revenue_m,3)+' − '+fmt(r.prev.revenue_m,3)+'）÷ '+fmt(r.prev.revenue_m,3)+' × 100% ＝ '+asChange(r.yoy)+'。'],'同一報表範圍仍可能受併購影響。',source):'—';
 const margin=typ==='financial'?'不套用':finite(r.margin)?why('margin',pct(r.margin),'營業利益率',['營業利益 '+fmt(r.op_income_m,3)+' ÷ 營收 '+fmt(r.revenue_m,3)+' × 100% ＝ '+pct(r.margin)+'。'],'不能從營業利益率推定客戶意願。',source):'—';
 const ocfVal=finite(r.ocf_m)?why('ocf',formatMoneyM(r.ocf_m,c.currency),'營業活動現金流量',[r.period+' 財報揭露 '+fmt(r.ocf_m,3)+' '+unit+'。','這是本業營運實際帶入（或流出）的現金淨額。'],'無法直接視為單一產品收款或每月固定支出。',source):'—';
 const eqHTML=formatEarningsQuality(r, source);
 const coverage=finite(r.cashCoverage)&&allowed?why('coverage',fmt(r.cashCoverage,2,2)+' 倍',r.cash_label+'除以流動負債',[
   r.period+' '+r.cash_label+' '+fmt(r.cash_m,3)+'，流動負債 '+fmt(r.curr_liab_m,3)+'。',fmt(r.cash_m,3)+' ÷ '+fmt(r.curr_liab_m,3)+' ＝ '+fmt(r.cashCoverage,4)+' 倍。',
   r.prev&&finite(r.prev.cashCoverage)?'前期：'+fmt(r.prev.cashCoverage,2,2)+' 倍。':'無同口徑前期對照。'
 ],'結算日快照，未涵蓋逐月到期時程；現金可能含不可動用款項。',source):'—';
 const runwayVal=finite(r.zeroRevRunwayMonths)&&allowed?why('coRunway',fmt(r.zeroRevRunwayMonths,1)+' 個月','推估零營收現金支撐月數（Runway）',[
   `月均營業成本費用估算 ＝（營收 ${fmt(r.revenue_m,2)} − 營業利益 ${fmt(r.op_income_m,2)}）÷ 12 ＝ ${fmt((r.revenue_m-r.op_income_m)/12,2)} ${unit}／月。`,
   `現金 ${fmt(r.cash_m,2)} ÷ 月均成本費用 ＝ ${fmt(r.zeroRevRunwayMonths,2)} 個月。`,
   r.nonCashHeavy?'注意：偵測到含大額非現金減損／折舊／SBC（營業虧損與 OCF 落差 > 20% 營收），會高估實際付現支出、低估真實跑道！':'反映零進帳極端情境下之估算緩衝月數。'
 ],'分子為結算日現金，分母含折舊攤銷等非現金費用，僅供量級參考。',source):'—';

 const more=Object.entries(c.sources||{}).map(([label,url])=>link(url,label)).join('　');
 const raw=series.map(row=>[esc(row.period),esc(row.period_end),...Object.keys(annualNames).map(k=>fmt(row[k],3)),typ==='financial'?'另查年報':asChange(row.yoy),row.reason?esc(row.reason):!finite(row.yoy)?'分母為零或缺值':'同範圍']);
 const actual=!['financial','unknown','general'].includes(typ);
 const autoSignals=detectStatementSignals(series,actual);
 const chartMode=state.chart;

 let chartHTML='';
 if(chartMode==='index'){
   const cel=state.companies.find(x=>x.id==='CELSYS_3663');
   const adb=state.companies.find(x=>x.id==='ADBE_2013_CASE');
   if((c.id==='CELSYS_3663'||c.id==='ADBE_2013_CASE') && cel && adb){
     const celIdx=Finance.opIndexSeries(cel.rows,'op_income_m','FY22','FY25');
     const adbIdx=Finance.opIndexSeries(adb.rows,'op_income_m','FY12','FY15');
     const labels=['T0（基準年=100）','T+1（轉型第1年）','T+2（轉型第2年）','T+3（轉型第3年）'];
     const sCel=celIdx?celIdx.points.map(p=>p.index1):[];
     const sAdb=adbIdx?adbIdx.points.map(p=>p.index1):[];
     const dash=[];
     if(celIdx)celIdx.points.forEach((p,idx)=>{if(p.scopeChanged)dash.push([1,idx]);});
     const adbRevIdx=Finance.opIndexSeries(adb.rows,'revenue_m','FY12','FY15');
     const adbOcfIdx=Finance.opIndexSeries(adb.rows,'ocf_m','FY12','FY15');
     chartHTML=chart([sAdb,sCel],labels,['Adobe 營業利益（FY12–FY15）','CELSYS 營業利益（FY22–FY25，末年單體）'],{unit:'指數（T0=100）',zero:true,dashedSegments:dash})+
       `<div class="tip light"><b>口徑透明說明（對齊簡報 P.8 & P.21）：</b><br>
       • <b>CELSYS 雙軌</b>：100.0 → 92.3 → 146.4 → <b>202.5</b>（虛線段與空心點代表 FY25 由合併改單體口徑；若按 FY24 單體同口徑計算，FY24 單體約 194.3、FY25 單體年增 <b>+4.2%</b>）。<br>
       • <b>Adobe 2013</b>：營業利益 100.0 → <b>35.8（−64.2%）</b> → 35.0 → 76.5；同期營收 ${adbRevIdx?adbRevIdx.points.map(p=>p.index1).join(' → '):'—'}；營業現金流 ${adbOcfIdx?adbOcfIdx.points.map(p=>p.index1).join(' → '):'—'}。</div>`;
   }else{
     const rIdx=Finance.opIndexSeries(c.rows,'revenue_m');
     const oIdx=Finance.opIndexSeries(c.rows,'op_income_m');
     const cIdx=Finance.opIndexSeries(c.rows,'ocf_m');
     const validSeries=[];const validNames=[];const dash=[];
     if(rIdx){validSeries.push(rIdx.points.map(p=>p.index1));validNames.push('營收指數');}
     if(oIdx){validSeries.push(oIdx.points.map(p=>p.index1));validNames.push('營業利益指數');}
     if(cIdx){validSeries.push(cIdx.points.map(p=>p.index1));validNames.push('營業現金流指數');}
     if(validSeries.length){
       const refPts=(rIdx||oIdx||cIdx).points;
       chartHTML=chart(validSeries,refPts.map(p=>p.period),validNames,{unit:'指數（首年=100）',zero:true,dashedSegments:dash})+
         (!oIdx?'<p class="micro">註：該公司基準年度營業利益 ≤ 0，依財管原則不計算營業利益指數以免誤導。</p>':'');
     }else{
       chartHTML=tip('基準年度各項指標皆 ≤ 0 或缺值，無法計算 T0=100 指數。請切換至「營收」或「營業利益與營業現金流」。','warn');
     }
   }
 }else{
   const slice=[];
   series.forEach((v,i)=>{if(i&&v.reason)slice.push(null);slice.push(v)});
   const names=chartMode==='rev'?['營收']:['營業利益','營業現金流'];
   const arr=(chartMode==='rev'?['revenue_m']:['op_income_m','ocf_m']).map(k=>slice.map(v=>v?.[k]??null));
   chartHTML=chart(arr,slice.map(v=>v?.period||''),names,{zero:true,unit})+
     `<p class="micro">${series.slice(1).some(r=>r.reason)?'報表範圍改變或年度不連續處已斷線。':''}年報僅為年度總額，無法還原單月波動。</p>`;
 }

 const tableTags=r.origins?`<details><summary>本期各欄採用的 SEC XBRL 標籤</summary>${table(['欄位','XBRL 標籤','申報日','申報編號'],Object.entries(r.origins).map(([k,v])=>[annualNames[k],esc(v.tag),esc(v.filed),esc(v.accn)]),'欄位出處')}</details>`:'';
 const celsys23Note = c.id==='CELSYS_3663' ? tip('<b>簡報 P.22 跨表拆解（FY2023 淨利暴跌四成真相）：</b>FY2023 稅後淨利年減 <b>−40.2%</b>（¥1,048M → ¥626M），主因為移轉舊 UI/UX 事業認列約 <b>¥914M 一次性特別損失</b>；同期營業利益僅 −7.7%、預收款 +17.4%、集團合併營業現金流逆勢暴增 <b>+51.4%</b>（¥1,548M → ¥2,345M）。', 'light') : '';
 const msftRdNote = c.id==='MSFT' ? tip('<b>簡報 P.3 & P.20 微軟重點：</b>FY2026 全年研發費用 <b>$355.62 億美元</b>（月均固定燒掉近 30 億美元）；M365 企業雲端 B2B <b>+17%</b>（席次 +6%）vs 消費雲端 B2C <b>+28%</b>（訂戶 +7%，強綁 AI 台灣調漲 31%–41%、澳洲 29%–45% 引發 ACCC 起訴與致歉）。', 'light') : '';

 $('annual').innerHTML=block('',`<div class="line"><h2>${esc(c.name)} ${srcBadge('財報實際值','real')}</h2>${tag(c.category)}</div><p>${esc(r.period)} · ${esc(unit)} · 截至 ${esc(r.period_end)}</p>
 <div class="kpi5">
   ${stat('最新財年營收',formatMoneyM(r.revenue_m,c.currency),'年增率 '+revYoy)}
   ${stat('營業利益 / 淨利',formatMoneyM(r.op_income_m,c.currency)+' / '+formatMoneyM(r.net_income_m,c.currency),'營益率 '+margin)}
   ${stat('營業現金流 (OCF)',ocfVal,'含金量 '+eqHTML,r.ocf_m<0?'neg':'')}
   ${stat('現金 ÷ 流動負債',coverage,'結算日短期償債倍數')}
   ${stat('零營收現金支撐',runwayVal,r.nonCashHeavy?'含大額非現金減損提醒':'估算緩衝月數（非保證）')}
 </div>
 ${celsys23Note}${msftRdNote}
 <p>${esc(c.note_context)}</p>
 ${autoSignals.length?tip('<b>財報數字背離自動提醒：</b><ul>'+autoSignals.map(s=>'<li>'+s+'</li>').join('')+'</ul>','warn'):''}
 ${tip(scopeWarn(c),actual?'light':'warn')}<div class="choices">${c.trend?btn('toHistory','看 CELSYS 月報抗跌實證 →','accent'):''}${c.id==='MSFT'?btn('toPrice','試算微軟台灣漲價 +41.1% →','accent'):''}${allowed?btn('toCapital','帶入期初現金壓力試算','outline'):''}</div>`)+
 block('轉型趨勢與歷年財報',`<div class="toolbar">${btn('annualIndex','轉型四年營業利益指數（T0=100）','chip '+(chartMode==='index'?'on':''))}${btn('annualRev','營收金額','chip '+(chartMode==='rev'?'on':''))}${btn('annualOp','營業利益與營業現金流','chip '+(chartMode==='op'?'on':''))}</div>
 ${chartHTML}
 ${table(['期間','結算日',...Object.values(annualNames),'營收年增率','比較條件'],raw,'歷年年報資料')}
 <p class="micro">破折號「—」代表未揭露或無可用數字，<b>絕不等於 0</b>。現金口徑：${esc(r.cash_label)}。</p>${tableTags}${c.source_url?link(c.source_url,c.source_label):esc(c.source_label)}　${more}`);
}
async function searchCompany(){
 const q=$('query').value.trim(),seq=++state.seq;
 if(!q){$('found').textContent='請先輸入公司代號或英文名稱。';return}
 $('found').textContent='查詢 SEC 公司索引中…';
 try{
 const res=await fetch('/api/search?q='+encodeURIComponent(q));
 const {results}=await res.json();if(seq!==state.seq||!$('found'))return;
 $('found').innerHTML=`<div class="choices">${(results||[]).map(t=>btn('live',t.ticker+'　'+t.title,'chip','data-id="'+esc(t.ticker)+'"')).join('')||'索引查無結果。若確定代號，可試查 SEC。'}${/^[A-Za-z0-9.-]{1,15}$/.test(q)&&!results?.some(t=>t.ticker===q.toUpperCase())?btn('live','直接查 '+q,'chip','data-id="'+esc(q)+'"'):''}</div>`;
 }catch{if(seq===state.seq&&$('found'))$('found').textContent='暫時無法查詢，仍可使用預載案例。'}
}
async function loadCompany(id){
 const seq=++state.seq;$('found').textContent='從 SEC 取得 '+id+' 年報中，下方仍是上一筆資料…';
 try{
 const res=await fetch('/api/sec/'+encodeURIComponent(id)+'?live=1');
 const reply=await res.json();if(seq!==state.seq||!$('found'))return;
 if(!reply.ok)throw Error(reply.error);
 const c=reply.company;
 c.id='live-'+c.ticker;c.name+='（SEC 即時連線）';
 state.companies=state.companies.filter(x=>x.id!==c.id).concat(c);state.co=c;state.chart='rev';renderCompany();
 }catch(e){if(seq===state.seq&&$('found'))$('found').textContent=(e.message||'連線失敗')+' 已保留前一筆資料。'}
}
function annualCSV(template=false){
 const c=template?getCase():state.co;
 if(!c)return message('請先選擇一份財報。');
 const rows=template?c.rows.filter(r=>r.scope==='單體'):c.rows;
 const heads=['年度結算日','報表範圍',...Object.values(annualNames),'幣別','金額單位','現金口徑','來源'];
 csv(template?'年報匯入範本.csv':'年報資料.csv',[heads,...rows.map(r=>[r.period_end,r.scope,...Object.keys(annualNames).map(k=>r[k]),c.currency,'百萬',r.cash_label,c.source_label])]);
}

async function openAnnual(file){
 if(!file)return;
 if($('pasteBox'))$('pasteBox').textContent='';
 const seq=++state.seq;
 try{
 const book=await InputData.open(file);
 if(seq!==state.seq||!$('annualMap'))return;
 pendingFile={book};
 $('annualMap').innerHTML=`<hr><h3>讀取年度財報</h3><p>請使用年報範本欄名，金額用百萬，結算日填 YYYY-MM-DD，幣別填 USD、JPY、TWD 等代號。請先將公式貼為值。</p>
 <div class="fields">${field('localName','公司或產品名稱','','maxlength="54" required','text')}${select('annualSheet','工作表',book.names,0)}</div>
 ${select('localKind','這份報表的業務範圍',{unknown:'尚未確認',general:'一般企業，未確認收費模式',financial:'金融、保險或不動產',local:'已核對買斷與訂閱的適用範圍'},'unknown')}
 <div class="choices">${btn('annualApply','讀取年報','accent')}${btn('annualCancel','取消','plain')}</div><div role="alert" id="annualError"></div>`;
 }catch(e){if(seq===state.seq&&$('annualMap'))$('annualMap').textContent=e.message}
}
async function applyAnnual(){
 const seq=++state.seq;
 try{
 const name=$('localName').value.trim(),book=pendingFile.book,kind=$('localKind').value;
 if(!name)throw Error('請先填公司或產品名稱。');
 const {currency:cur,rows}=InputData.annual(await book.load(+$('annualSheet').value),book.offset);
 if(seq!==state.seq||!$('annualMap'))return;
 if(!Object.hasOwn(languages,cur)||cur==='OTHER')throw Error('請使用支援的幣別代碼 '+Object.keys(languages).slice(0,-1).join('、')+'。');
 const co={id:'local-'+seq,name,category:'匯入年報',ticker:'本機',kind,currency:cur,rows,unit_label:'百萬'+languages[cur],source_label:'使用者本機匯入',note_context:'已依結算日排序。請核對各列均為完整年度資料。換幣、短會計年度或範圍改變時請分開分析。'};
 state.companies.push(co);state.co=co;pendingFile=null;renderCompany();message('已加入本次使用的公司清單。');
 }catch(e){if(seq===state.seq&&$('annualError'))$('annualError').textContent=e.message}
}
function capitalPreview(){
 const c=state.co;
 if(!c?.rows?.length)return message('請先到企業財報選擇公司。');
 const r=Finance.annual(c.rows, c.kind).at(-1);
 const cash=r.cash_m*1e6,cur=c.currency,ok=['case','local','technology'].includes(c.kind);
 const issues=[!ok?'業務範圍尚未確認或不適用。':'',plan.cur!==cur?'幣別不符。請先選用相同幣別的產品與單價。':'',(!finite(r.cash_m)||cash<0||cash>1e12||!finite(r.monthly)||r.monthly>1e12)?'缺少營收、營業利益或資金，或超出可試算範圍。':''].filter(Boolean);
 const body=`<h2>${esc(c.name)} · ${esc(r.period)}</h2>
 <p>目前產品為 ${esc(plan.name)}（${esc(plan.cur)}），財報幣別為 ${esc(cur)}。</p>
 ${tip(esc(scopeWarn(c)),ok?'light':'warn')}
 <h3>期初資金參考</h3><p>${finite(r.cash_m)?currency(cash,cur):'資料不足'}。${esc(r.cash_label)}，須先扣除不可動用金額。</p>
 <h3>月均成本費用參考</h3><p>（營收 ${fmt(r.revenue_m,3)} − 營業利益 ${fmt(r.op_income_m,3)}）× 100 萬 ÷ 12 ＝ ${currency(r.monthly,cur)}。包含折舊等非現金費用，無法還原實際月支出。</p>
 ${tip('整家公司與單項產品的規模可能差很多。只有在收支涵蓋相同範圍時才可合併試算。帶入後請按實際可用資金與現金支出修正。','warn')}
 ${issues.length?'<p>'+esc(issues.join(' '))+'</p>':`<label class="check"><input type="checkbox" id="sameScope">我已核對收款和支出範圍，只作壓力試算</label>${btn('capitalApply','將兩項參考值帶入試算','accent','disabled id="capitalButton"')}`}
 <div class="choices">${btn('goCompany','選擇財報','plain')}${btn('editFlow','編輯產品資料','plain')}</div>`;
 openDrawer('財報起點',body);
}
function applyCapital(){
 if(!$('sameScope')?.checked)return;
 const c=state.co,r=Finance.annual(c.rows, c.kind).at(-1);
 plan.firstCash=+(r.cash_m*1e6).toFixed(2);plan.monthly=+r.monthly.toFixed(2);
 plan.importNote=c.name+' '+r.period+' 壓力情境。'+r.cash_label+'，月均成本費用按營收減營業利益再除以 12，非實際現金支出。';
 closeDrawer();if(state.tab==='flow')renderFlow();else go('flow');
}
function renderMethods(){
 state.notes={};
 $('main').innerHTML=heading('財務模型公式、研究邊界與完整文獻','本頁整理平台採用之確定性財務管理公式、四大臨界驗算基準與期末報告 31 頁簡報全數參考來源。')+
 `<div class="stack">
 ${block('一、核心財務管理公式（零黑箱、可現場重算）',table(['指標／分析模型','核心公式與邏輯','解決什麼實務問題'],[
  ['零營收現金支撐月數（Runway）','期初現金 ÷ 每月共同固定支出（財報端採 現金 ÷ ((營收−營業利益)÷12)）','判斷轉型收款變慢時，公司撐不撐得過 J-Curve 低谷'],
  ['增額邊際貢獻與 NPV','各月（收款 − 抽成 − 變動成本 − CAC − 雙軌加費）× (1+r)^(-(m-1)/12)','去除共同固定成本干擾，評估真實時間價值淨報酬'],
  ['穩態交叉回收月（Crossover）','累計折現差額 D(m) 於觀察期末仍 ≥ 0 時，最後一次落後之下一月','避免年繳鋸齒波「短暫觸及後又回落」的假回收誤判'],
  ['單客 CLV 與 CAC 回本期','逐月存活率 × 當期淨貢獻折現加總（CLV 未扣 CAC），並求累計 ≥ CAC 之穩態月','量化預期性訂閱疲勞推升 CAC 後對回收期的衝擊'],
  ['獲利含金量（OCF ÷ 淨利）','僅在稅後淨利 > 0 時計算倍數；虧損期間改顯示明確狀態標籤','避免雙虧損「負負得正」假象，看穿一次性特別損失'],
  ['轉折單位可避免成本 c*','令 收款變化 ＋ 完全離開人數 × c ＝ 0，向上取整至最小計價單位','不知道內部成本時，先算出要省多少才讓漲價划算']
 ],'核心財務公式表'))}

 ${block('二、現場驗算基準（四大臨界轉折值與反例）',`<p class="micro">點選下方任一按鈕即可現場重算，核對剛好達標與差 1 人／1 計價單位之反例：</p>
 <div class="choices">${btn('benchCase','基準一：Bandicam 63 / 62 人','chip','data-id="band63"')}${btn('benchCase','基準二：66→52 成本反例 c*=7.15','chip','data-id="price66"')}${btn('benchCase','基準三：雙軌 1,500 / 1,501 日圓','chip','data-id="dual1500"')}${btn('benchCase','基準四：支出上限 25,000 / 25,001 日圓','chip','data-id="cap25000"')}</div>
 ${table(['驗收目標','剛好達標','差 1 單位反例','實務邊界提醒'],[
  ['Bandicam 兩期追平買斷','次年續訂 63 人（+$31.38）','62 人仍差 $1.88','未計新客、稅費與客戶真實意願'],
  ['漲價 66→52 人與成本翻盤','c* = NT$7.15/人（貢獻 +0.10）','c = NT$7.14/人（貢獻 −0.04）','須查證離開客戶是否真能省下該變動成本'],
  ['CELSYS 雙軌 36 月加費上限','每月 ¥1,500','每月 ¥1,501（三年落後 ¥36）','雙軌分流比例屬情境假設'],
  ['CELSYS 純訂閱月支出上限','每月 ¥25,000','每月 ¥25,001（第 12 月缺 ¥12）','未涵蓋日內現金波動與安全準備金']
 ],'四大臨界驗算基準')}`)}

 ${block('三、研究限制與證據邊界（對齊簡報 P.28）',`<ul>
  <li><b>樣本與推論限制：</b>四篇台灣碩士論文集中於 B2C 消費端（范羽忻 72.6% 為 34 歲以下、黎昆汀為 11 位 Z 世代質性訪談、呂理靖 N=987 為既有買斷玩家），且問卷「退訂意願」不等同實際流失率。</li>
  <li><b>企業個案範圍：</b>CELSYS FY25 改採單體財報（吸収合併 &DC3），Adobe 含遞延認列時間差；全球總營收無法直接拆分單一地區或單一產品之滿意度與續訂動機。</li>
  <li><b>缺值原則：</b>財報或匯入檔顯示「—」代表未揭露或無可用資料，<b>絕不當作 0 計算</b>。</li>
 </ul>`)}

 ${block('四、參考文獻（一）：台灣碩士論文（對齊簡報 P.29）',`<ul class="refs">
  <li><b>呂理靖（2025）</b>。影響玩家買斷制遊戲之購買決策因素研究。〔碩士論文，輔仁大學〕臺灣博碩士論文知識加值系統。${link('https://hdl.handle.net/11296/tjy6ft','永久連結')}　<small>[引用於 P4, P16, P17, P28]</small></li>
  <li><b>姚柏宏（2025）</b>。自適應性智慧化訂閱制商模與服務平台建構研究－訂閱制 2.0+i。〔碩士論文，國立清華大學〕臺灣博碩士論文知識加值系統。${link('https://hdl.handle.net/11296/va38wb','永久連結')}　<small>[引用於 P7, P9, P10, P11, P12, P19, P28]</small></li>
  <li><b>范羽忻（2025）</b>。探討消費者繼續訂閱商品的意願－以訂閱疲勞為調節變數。〔碩士論文，亞洲大學〕臺灣博碩士論文知識加值系統。${link('https://hdl.handle.net/11296/n25463','永久連結')}　<small>[引用於 P7, P10, P12, P13, P18, P28]</small></li>
  <li><b>黎昆汀（2026）</b>。訂閱疲勞：對 Z 世代消費者行為和感知價值轉變的理解。〔碩士論文，中原大學〕臺灣博碩士論文知識加值系統。${link('https://hdl.handle.net/11296/e3btka','永久連結')}　<small>[引用於 P8, P12, P14, P15, P28]</small></li>
 </ul>`)}

 ${block('五、參考文獻（二）：官方財報、監管與市調來源（對齊簡報 P.31）',`<ul class="refs">
  <li><b>Adobe Inc. FY2013 Form 10-K</b>（含 CS6 持續銷售說明）— ${link('https://www.sec.gov/Archives/edgar/data/796343/000079634314000004/adbe10kfy13.htm','Adobe FY2013 年報')} <small>[P8, P21, P26, P28]</small></li>
  <li><b>Microsoft Corp. FY2026 Annual Report / Form 10-K</b> — ${link('https://www.microsoft.com/investor/reports/ar26/','微軟 FY2026 年報')} <small>[P3, P20, P26]</small></li>
  <li><b>澳洲 ACCC 起訴微軟公告（2025/10/27）</b> — ${link('https://www.accc.gov.au/media-release/microsoft-in-court-for-allegedly-misleading-millions-of-australians-over-microsoft-365-subscriptions','ACCC 官方公告')} <small>[P6, P20]</small></li>
  <li><b>微軟澳洲公開致歉聲明（2025/11/04）</b> — ${link('https://news.microsoft.com/source/asia/2025/11/06/an-apology-to-our-microsoft-365-subscribers-in-australia/','Microsoft Source Asia')} <small>[P6, P20]</small></li>
  <li><b>CELSYS 官方決算短信與補充資料</b> — ${link('https://www.celsys.com/files/user/pdf/ir/financial-report/2023/ho_2023-0210.pdf','FY22 補充')} · ${link('https://www.celsys.com/files/user/pdf/ir/financial-report/2024/ta_2024-0209.pdf','FY23 說明')} · ${link('https://www.celsys.com/files/user/pdf/ir/financial-report/2026/ta_2026-0213.pdf','FY25 短信')} · ${link('https://www.celsys.com/files/user/pdf/ir/financial-report/2026/ho_2026-1106.pdf#page=42','2026 Q3')} · ${link(monthlySource+'#page=4','月報第 4 頁')} <small>[P21–P24, P27]</small></li>
  <li><b>資策會 MIC（2024/07）台灣數位遊戲消費者調查</b> — ${link('https://mic.iii.org.tw/news.aspx?id=683','資策會 MIC 官網')} <small>[P16]</small></li>
  <li><b>C+R Research 訂閱支出認知調查（$219 vs $86）</b> — ${link('https://www.crresearch.com/blog/subscription-service-statistics-and-costs/','C+R Research 官網')} <small>[P9, P10]</small></li>
  <li><b>雙平台訂閱分潤費率（Apple 30%/15%、Google 15%）</b> — ${link('https://developer.apple.com/app-store/subscriptions/','Apple Developer')} · ${link('https://support.google.com/googleplay/android-developer/answer/112622','Google Play Console')} <small>[P24]</small></li>
  <li><b>企業反例</b>：大苑子（2019 月繳 499）與 BMW 澳洲（2022 訂閱／2023 取消）— 見姚柏宏（2025, p.13–14）與公開媒體報導 <small>[P19, P26]</small></li>
 </ul>
 <p class="micro">註：本平台可即時透過 ${link(sources.sec,'SEC EDGAR API')} 取得美股上市公司標準化年報；資料與匯入檔案僅保留於本次瀏覽器分頁記憶體，可自行下載 JSON 設定檔或匯出 CSV。</p>`)}
 </div>`;
}

function pasteData(annual){
 state.seq++;pendingFile=null;
 $(annual?'annualMap':'mapping').textContent='';
 const hint=annual?'年度結算日,報表範圍,營收,營業利益,現金等,幣別,金額單位\n2024-12-31,合併,100,18,25,TWD,百萬':'月份,收入甲,收入乙\n2024-01,100,30\n2025-01,80,45';
 $('pasteBox').innerHTML=block(annual?'貼上年度資料':'貼上月報資料',`<p>可從 Excel 複製含欄名的儲存格，或用逗號分隔。${annual?'請使用範本欄名及百萬為單位。':'對照月份請用 YYYY-MM。'}</p><label for="pasteText" class="field"><span>貼上資料</span><textarea id="pasteText" rows="5" maxlength="240000" placeholder="${esc(hint)}"></textarea></label><div class="choices">${btn('pasteGo','預覽欄位','accent')}${btn('pasteClose','取消','plain')}</div>`);
 $('pasteText').focus();
}
function pasteGo(){
 const s=$('pasteText').value.trim();if(!s)return message('請先貼上包含欄名的資料。');
 const file=new File([s],'貼上的資料.csv',{type:'text/csv'});
 if(state.tab==='history')openHistoryFile(file);else openAnnual(file);
}
