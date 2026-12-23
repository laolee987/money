'use strict';
const products={
 clip:{name:'CLIP STUDIO PAINT',full:'CLIP STUDIO PAINT 日本年繳',buy:6900,sub:3000,term:12,cur:'JPY',url:'https://www.celsys.com/files/user/pdf/ir/financial-report/2026/ho_2026-1106.pdf#page=42',memo:'CELSYS 補充資料第 42 頁之日本授權例（電腦買斷 vs 訂閱年繳），未計後續付費升級。'},
 clipm:{name:'CLIP STUDIO PAINT',full:'CLIP STUDIO PAINT 日本月繳',buy:6900,sub:480,term:1,cur:'JPY',url:'https://www.celsys.com/files/user/pdf/ir/financial-report/2026/ho_2026-1106.pdf#page=42',memo:'日本單裝置月繳與買斷的收款時間差比較，適合對照逐月現金跑道。'},
 game:{name:'單機買斷遊戲（示範）',full:'買斷單機遊戲代表情境',buy:59.99,sub:14.99,term:1,cur:'USD',url:'',memo:'呼應簡報 P.4 / P.16–17：高開發成本先投入、一次性買斷 vs 月費訂閱，並常需負擔平台 30% 抽成。'},
 band:{name:'Bandicam 2027',full:'Bandicam 個人單機版（數值驗算基準）',buy:53.9,sub:33.26,term:12,cur:'USD',url:'https://www.bandicam.com/buy/',memo:'兩期收款門檻驗算基準例（100 人次年續訂 63 人追平 vs 62 人差 $1.88）。'},
 own:{name:'我的產品',full:'自訂產品',buy:null,sub:null,term:12,cur:'TWD',url:'',memo:'自行輸入同一幣別及同一客群的價格、成本與現金條件。'}
};
function fresh(id='clip'){
  const x=products[id]||products.clip;
  return {id:products[id]?id:'clip',name:x.name,cur:x.cur,n:100,a:100,k:id==='band'?63:100,buy:x.buy,sub:x.sub,renew:x.sub,term:x.term,
    months:id==='clip'?36:24,retain:100,newcomers:0,take:100,share:50,rescue:100,extra:0,
    firstCash:null,monthly:null,
    feePct:0,varSub:0,varBuy:0,cac:0,discountPct:0,
    importNote:'',custom:false};
}
let plan=fresh(),lastSim=null;
const costAttrs='min="0.01" max="10000000" step="0.01" placeholder="輸入單價"';
const unitCostAttrs='min="0" max="1000000000" step="0.01" placeholder="0"';
const intAttrs='min="0" step="1" max="1000000"';
const money=v=>currency(v,plan.cur);
const period=p=>p.term===12?'年':'月';
const when=m=>m===0?'期初':'第 '+m+' 月';
const modeNames=['A 純訂閱','B 雙軌','C 買斷'];
const aliases=['純訂閱','雙軌','買斷'];
const optionRow=()=>renderScenarioRow();
function origin(){
  const q=products[plan.id];
  return (plan.custom?'現用自訂條件。':'')+(q.url?link(q.url,'查看範例定價')+'　':'')+esc(q.memo);
}
function productFields(){
 const p=plan;
 return `<div class="fields">${field('name','產品名稱',p.name,'maxlength="58"','text')}${select('cur','幣別',languages,p.cur)}
 ${field('buy','買斷單價',p.buy,costAttrs)}${select('term','收費週期',{1:'每月',12:'每年'},p.term)}
 ${field('sub','訂閱首期單價',p.sub,costAttrs)}${field('renew','續期單價',p.renew,costAttrs)}</div>
 <p class="micro" id="origin">${origin()}</p>
 <hr><div class="line"><h3>原本會買斷的這批人</h3>${tag('情境假設','sand')}</div>
 <div class="fields">${field('n','原買斷人數',p.n,'min="1" max="1000000" step="1"')}${field('a','願意改訂的人數',p.a,intAttrs)}</div>
 <div class="choices">${btn('all','全數改訂','chip')}${btn('eighty','八成改訂','chip')}</div>`;
}
function econFields(){
 const p=plan;
 const hasAny=(p.feePct||0)>0||(p.varSub||0)>0||(p.varBuy||0)>0||(p.cac||0)>0||(p.discountPct||0)>0;
 return `<details id="econFields" ${hasAny?'open':''}><summary>增額成本、毛利與折現設定（選填，預設 0 僅比收款）</summary>
 <p class="micro">預設皆為 0 時，數字與簡報「名目收款」100% 一致。填入可避免變動成本與折現率後，系統同步比較<b>邊際貢獻與 NPV</b>，勿混入三案相同的固定薪資。</p>
 <div class="fields">
   ${field('feePct','通路抽成與金流費率 %',p.feePct??0,'min="0" max="95" step="0.1"')}
   ${field('discountPct','年化折現率 %',p.discountPct??0,'min="0" max="50" step="0.1"')}
   ${field('varSub','訂閱每戶每月變動成本',p.varSub??0,unitCostAttrs)}
   ${field('varBuy','買斷每套一次性變動成本',p.varBuy??0,unitCostAttrs)}
 </div>
 ${field('cac','第 2 月起每名新客 CAC',p.cac??0,unitCostAttrs)}
 <div class="choices">${btn('applyFee','帶入平台首年 30%（Apple/Steam）','chip','data-id="30"')}${btn('applyFee','帶入次年／Google 15%','chip','data-id="15"')}${btn('applyFee','帶入官網直售 3% 金流','chip','data-id="3"')}${btn('clearEcon','清空為 0','plain')}</div>
 </details>`;
}
const ioButtons=()=>`<div class="tools">
 <div class="choices">${btn('savePlan','下載設定檔 (.json)','plain')}${btn('readPlan','還原設定檔 (.json)','plain')}<input type="file" id="planUpload" accept=".json" hidden></div>
 <p class="micro">僅保存目前輸入的假設參數供下次還原；若需試算表格請用右上角「列印報告」或資金頁「匯出逐月 CSV」。</p>
</div>`;
function renderLab(){
 $('main').innerHTML=heading('改成訂閱，要留住多少人？','只看同一批客戶，找出第二次付款後能追平買斷收款（或邊際貢獻現值）的最低人數。')+
 `<div class="plain-intro"><b>這頁幫你解決什麼？</b><p>準備把買斷軟體改成訂閱，但不知道客戶願不願意留下？<b>手上只要有買斷價和訂閱價就能算</b>；還不知道改訂意願時，先看右下方「不同改訂接受度一覽表」，一眼看出哪種情況就算全部續訂也追不平。</p></div>`+
 renderDecisionStrip()+optionRow()+`<div class="split"><section class="card controls"><div class="line"><h2>價格與客群</h2>${srcBadge('公開定價 / 可自改','assump')}</div>${productFields()}${econFields()}${ioButtons()}</section>
 <div id="analysis" class="stack" aria-live="polite"></div></div>`+renderAnchorsPanel(['retention','adoption','cost']);
 drawLab();
}
function showError(e){ $('analysis').innerHTML=tip('<b>暫停試算</b><br>'+esc(e.message),'warn');lastSim=null;state.notes={} }
function quickNote(p,t){
 const f=v=>currency(v,p.cur);
 return [
 '原本 '+fmt(p.n)+' 人 × 買斷 '+f(p.buy)+' ＝ '+f(t.target)+'。',
 '改訂 '+fmt(p.a)+' 人 × 首期 '+f(p.sub)+' ＝ '+f(t.initial)+'。',
 t.gap>0?'距離買斷還少 '+f(t.target)+' − '+f(t.initial)+' ＝ '+f(t.gap)+'。':'首期已追平，所需續訂人數為 0。',
 ...(t.gap>0?['差額 '+f(t.gap)+' ÷ 每人續付 '+f(p.renew)+' ＝ '+fmt(t.gap/p.renew,6)+' 人。人數須為整數，向上取整為 '+fmt(t.need)+' 人。',
 t.possible?'用首批改訂人數當分母。'+fmt(t.need)+' ÷ '+fmt(p.a)+' × 100% ＝ '+pct(t.rate)+'。這是追平條件，客戶實際續訂比例仍待觀察。':'理論所需人數已超過首批訂戶，不存在可達成的續訂比例。',
 t.possible?'少一人仍差 '+f(-t.prev)+'。達標時'+(t.delta>0?'多 '+f(t.delta):'剛好追平')+'。':'最多只有 '+fmt(p.a)+' 人可以續訂，即使全數留下也差 '+f(-t.best)+'。']:[])
 ];
}
function drawLab(){
 state.notes={};
 try{
  const p=plan,t=Finance.threshold(p),u=period(p),c=t.contrib;
  if(!Number.isInteger(p.k)||p.k<0||p.k>p.a)p.k=Math.min(t.need,p.a);
  const k=p.k,total=t.at(k),diff=t.extraAt(k);
  const limit='只比較這批人的兩期名目收款，不含新客、折現、費用與升級。客戶留下的原因和未來續訂意願仍未知。';
  const source=products[p.id].full+'，'+languages[p.cur]+'。'+(p.custom||p.id==='own'?'自訂價格。':'示例價格，續期假設同價。')+'人數皆為情境。';
  const main=why('minimum',fmt(t.need)+' 人','最低續訂人數',quickNote(p,t),limit,source);
  const note=t.possible?(t.need===0?'第一期已經追平買斷收款。':'這 '+fmt(p.a)+' 人當中，至少 '+fmt(t.need)+' 人要再付一次。'):'願意改訂的只有 '+fmt(p.a)+' 人，全數續訂還差 '+money(-t.best)+'。';
  const minp=t.units<=p.n?'在每位轉訂者都續一次的前提下，首期至少要有 '+fmt(t.units)+' 人接受訂閱。':'兩次付款加起來仍低於買斷價。即使全數轉訂並續一次也追不上，可延長觀察期。';
  const point=why('difference',money(Math.abs(diff)),'目前情境與買斷的差額',[...quickNote(p,t).slice(0,2),money(t.initial)+' ＋ '+fmt(k)+' × '+money(p.renew)+' ＝ '+money(total)+'。',money(total)+' − '+money(t.target)+' ＝ '+money(diff)+'。'],limit,source);
  let less=t.possible&&t.need>0?`<div class="proof"><div><small>只留 ${fmt(t.need-1)} 人</small><b>還差 ${money(-t.prev)}</b></div><span>→</span><div><small>留 ${fmt(t.need)} 人</small><b>${t.delta>0?'多收 '+money(t.delta):'剛好追平'}</b></div></div>`:tip(minp,'light');
  const max=Math.max(t.target,t.at(p.a));
  const bar=(title,v,col)=>`<div class="bar"><span>${title}</span><i><em style="width:${Math.max(0,v)/Math.max(1,max)*100}%;background:${col}"></em></i><b>${money(v)}</b></div>`;
  const fixed=$('k');

  let contribBox='';
  if(c.active){
    const ue=Finance.unitEconomics(p);
    const cLabel=c.possibleContrib?(c.needContrib===0?'首期已追平':fmt(c.needContrib)+' 人（'+pct(c.rateContrib)+'）'):(c.needContrib===null?'續期單位淨貢獻 ≤ 0，無法追平':'兩期內無解（需 '+fmt(c.needContrib)+' 人）');
    const cSteps=[
      '買斷每套淨邊際貢獻 ＝ '+money(p.buy)+' × (1−'+c.econ.feePct+'%) − '+money(c.econ.varBuy)+' ＝ '+money(c.netBuy)+'。',
      '訂閱首期每戶淨邊際貢獻（'+c.term+' 個月變動成本）＝ '+money(c.netSubFirst)+'。',
      '訂閱續期每戶折現後淨邊際貢獻（折現因子 '+fmt(c.renewDisc,4)+'）＝ '+money(c.netSubRenew)+'。',
      '買斷總貢獻目標 '+money(c.targetContrib)+'，首期貢獻 '+money(c.initialContrib)+'，缺口 '+money(Math.max(0,c.gapContrib))+'。',
      c.needContrib!==null?'向上取整需續訂 '+fmt(c.needContrib)+' 人'+(c.needContrib>0?'（少一人仍差 '+money(-c.prevContrib)+'，達標差額 '+money(c.deltaContrib)+'）':'')+'。':'單位續期淨貢獻非正，無法靠續訂追平。'
    ];
    const cWhy=why('contribMin',cLabel,'邊際貢獻現值兩期追平門檻',cSteps,'尚未扣除共同固定支出與稅負；不含新客 CAC（CAC 自第 2 月新客起計算）。',source);
    const clvWhy=why('unitClv',money(ue.horizonClv),'單客觀察期內折現 CLV（未扣 CAC）',[
      '觀察期 '+p.months+' 個月內最多含 '+ue.horizonPeriods+' 次收款，按後續續訂率 '+p.retain+'% 預期付費 '+fmt(ue.expectedPaidPeriods,2)+' 期。',
      '逐月扣除通路抽成 '+c.econ.feePct+'% 與每戶月變動成本 '+money(c.econ.varSub)+'，並按年折現率 '+c.econ.discountPct+'% 折現加總。',
      c.econ.cac>0?'LTV ÷ CAC ＝ '+fmt(ue.clvToCac,2)+' 倍；扣 CAC 後單客淨值 '+money(ue.netClvAfterCac)+'。':'目前未填 CAC，不計算 LTV/CAC 倍數。'
    ],'CLV 僅涵蓋目前設定之觀察期內，未外推無限期。',source);
    contribBox=`<section class="card contribCard">
      <div class="line"><h2>含抽成／變動成本／折現：邊際貢獻與單位經濟學</h2>${tag('增額經濟層','dark')}</div>
      <div class="stats">
        ${stat('名目收款門檻（無成本）',fmt(t.need)+' 人','僅比兩期收款')}
        ${stat('邊際貢獻現值門檻',cWhy,'抽成 '+c.econ.feePct+'% · 折現 '+c.econ.discountPct+'%',c.possibleContrib?'':'neg')}
        ${stat('單人追平買斷需付費期數',c.singlePaybackPeriods?c.singlePaybackPeriods+' 期':'期內無法追平','含折現率計算（首期計第 1 期）')}
      </div>
      <div class="stats">
        ${stat('單客期內折現 CLV',clvWhy,p.months+' 個月預期貢獻（未扣 CAC）')}
        ${stat('單套買斷淨貢獻',money(ue.unitBuyNet),'已扣抽成與一次性成本')}
        ${stat('LTV ÷ CAC／回本月數',c.econ.cac>0?(fmt(ue.clvToCac,2)+' 倍'):'未設 CAC',c.econ.cac>0?(ue.cacPaybackMonths?'第 '+ue.cacPaybackMonths+' 月穩態回本':'期內尚未回本'):'填入 CAC 後自動檢核')}
      </div>
      <p class="micro">提示：預期性訂閱疲勞會讓新客更難獲客（CAC 上升，見簡報 P.15），直接壓縮 LTV/CAC 倍數與拉長回本期。</p>
    </section>`;
  }

  const adoptRows=[];
  const testA=Array.from(new Set([100,90,80,70,60].map(r=>Math.max(0,Math.min(p.n,Math.round(p.n*r/100)))).concat(t.units<=p.n?[t.units]:[]))).sort((x,y)=>y-x);
  for(const ca of testA){
    const ct=Finance.threshold({...p,a:ca});
    const statusTxt=ct.possible?(ct.need===0?'首期已追平':'至少留 '+fmt(ct.need)+' 人（'+pct(ct.rate)+'）'):'無解（全留仍差 '+money(-ct.best)+'）';
    adoptRows.push([
      fmt(ca)+' 人（'+pct(100*ca/p.n,0)+'）'+(ca===p.a?' <b>目前</b>':''),
      ct.possible?tag('可達','dark'):tag('追不平','red'),
      statusTxt,
      btn('setAdopt','帶入測試','chip','data-id="'+ca+'"')
    ]);
  }
  const adoptTable=`<section class="card"><div class="line"><h2>還不知道幾人願意改訂？不同改訂接受度一覽</h2>${srcBadge('模型推導值','calc')}</div>
    <p class="micro">不用先猜真實改訂率。下表直接列出：如果首期只有這麼多人願意轉成訂閱，第二次付款各自至少要留住幾人（點「帶入測試」即可套用上方試算）。</p>
    ${table(['首期改訂人數', '是否可能追平', '第二'+u+'至少須續訂', '操作'], adoptRows, '不同改訂接受度一覽')}</section>`;

  const result=`<section class="verdict ${t.possible?'':'not'}">
  <div class="line"><span class="over">${esc(p.name||'自訂產品')}　·　${u}繳　·　${languages[p.cur]} ${srcBadge('財務計算值','calc')}</span>${tag(t.possible?'條件可達':'超過可續人數',t.possible?'dark':'red')}</div>
  <div class="result">${main}<span>${t.possible?'至少需要續訂（名目收款）':'理論需要，無法達成'}</span></div>
  <p>${esc(note)} <button data-why="minimum" class="textBtn">查看算法 ↗</button></p>${less}
  </section>
  ${contribBox}
  <section class="card liveCompare"><div class="line"><h2>如果第二${u}只留下這些人</h2>${t.possible?btn('atThreshold','把續訂人數調到剛好追平','chip'):btn('maxRenew','調到全部續訂','chip')}</div>
    ${range('k','再付一次的人數',k,p.a,' 人')}
    ${bar('買斷一次',t.target,colors[2])}${bar('訂閱首期',t.initial,'#85a2c0')}${bar('兩期合計',total,colors[1])}
    <div class="line outcome"><strong>${diff===0?'收款剛好追平':(diff<0?'還差 ':'多收 ')+point}</strong><small>${p.a===0?'無可續人數':fmt(p.a-k)+' 人未續訂'} · 僅比收款</small></div>
  </section>
  ${adoptTable}
  <section class="card next"><div><b>下一步：把這組條件帶入逐月資金流，或看三案總覽</b><p>兩期追平不代表途中不會缺錢；點右側繼續檢查每個月的現金低點與其他風險。</p></div><div class="choices" style="margin:0">${btn('goOverview','決策總覽 →','outline')}${btn('toFlow','帶入目前條件，去算逐月會不會缺錢 →','accent')}</div></section>
  <details class="card"><summary>為什麼選兩期？還有哪些事不能推論？</summary><p>第二次付款是第一次看得見續訂的時點。100 人只方便換算，價格可修改。${limit}</p><p>${minp}</p><p>當每次都續訂，單人要累計付 ${1+Math.ceil(Math.max(0,Math.round(100*p.buy)-Math.round(100*p.sub))/Math.round(100*p.renew))} 次，才會追平或超過一次買斷（名目收款）。</p></details>`;
  if(fixed&&fixed===document.activeElement&&fixed.type==='range'){
    const box=document.createElement('template');box.innerHTML=result;
    document.querySelector('.liveCompare .outcome').replaceWith(box.content.querySelector('.outcome'));
    document.querySelectorAll('.liveCompare .bar')[2].replaceWith(box.content.querySelectorAll('.bar')[2]);
  }else $('analysis').innerHTML=result;
  syncRange('k');
 }catch(e){showError(e)}
}
function renderFlow(){
 const p=plan;
 $('main').innerHTML=heading('新客進來，舊客離開，資金夠嗎？','每批客戶到期才續約。同一個客群分別採三種收費方式，追蹤每個月的收支、邊際貢獻與折現 NPV。',btn('flowCSV','匯出逐月 CSV（供 Excel）'))+
 `<div class="plain-intro"><b>這頁幫你解決什麼？</b><p>「總共收的錢夠多，但改訂閱前期收太慢，會不會中間某個月先發不出薪水？」不想一次看十幾個設定，請直接點下面三個問題按鈕切入。</p></div>`+
 `<div class="focus-row" role="group" aria-label="依問題聚焦">${btn('flowFocus','檢查：總人數變多卻掩蓋舊客全流失','chip','data-id="retire"')}${btn('flowFocus','檢查：哪個月先缺錢與支出上限','chip','data-id="max"')}${btn('flowFocus','檢查：雙軌維護費最多能花多少','chip','data-id="dual"')}${btn('flowFocus','展開全部進階設定','plain','data-id="all"')}</div>`+
 renderDecisionStrip()+optionRow()+
 `<div class="split flow"><div class="card controls">
 ${select('flowExample','快速載入教學情境（取代目前輸入）',{'':'選擇示範情境','retire':'舊客全走，總人數反而更多','max':'日圓年繳的每月支出上限','dual':'雙軌維護費能花多少？（1,500 vs 1,501）'},'')}
 <div class="line"><h2>現金流條件</h2>${tag('假設可改','sand')}</div>
 <details id="productWrap" ${p.id==='own'?'open':''}><summary id="summaryName">${esc(p.name)} · ${period(p)}繳</summary>${productFields()}</details>
 <h3>同一批人的去留</h3>
 ${field('k','首次續訂人數（上限 <b id="maxK">'+fmt(p.a)+'</b> 人）',p.k,intAttrs)}
 ${range('retain','往後每次續訂比例',p.retain,100,'%')}
 <p class="micro">這個比例也適用於所有新客的續約。離開後不會自動回流。</p>
 <div class="choices">${btn('stressExit','壓力測試 · 下一次全流失、零新客','chip')}</div>
 <div class="fields">${field('newcomers','每月新客數',p.newcomers,intAttrs)}${field('take','新客改訂比例 %',p.take,'min="0" max="100" step="1"')}</div>
 <p class="micro">第 2 月起每月原本願意買斷的新客，各自從加入月起算。</p>
 <div class="line"><h3>試算月數</h3>${select('months','期間',{12:'12 個月',24:'24 個月',36:'36 個月',48:'48 個月',60:'60 個月',120:'120 個月'},p.months)}</div>
 <details id="dualFields"><summary>雙軌客群與額外費用</summary>${range('share','可轉訂者選訂閱',p.share,100,'%')}${range('rescue','拒絕轉訂者改買斷',p.rescue,100,'%')}${field('extra','每月雙軌額外支出',p.extra,'step="0.01" min="0"')}<p class="micro">其餘可轉訂者選買斷。訂閱部分沿用相同續約條件。各半是示例，這兩個比例都需要同一群客戶的選擇紀錄才能估計。</p></details>
 ${econFields()}
 <details id="cashFields" ${p.firstCash!==null?'open':''}><summary>加入期初現金與每月共同支出</summary>
 <div class="fields">${field('firstCash','期初現金',p.firstCash,'min="0" step="0.01" placeholder="未填"')}${field('monthly','共同月支出',p.monthly,'min="0" step="0.01" placeholder="未填"')}</div>
 <div class="choices">${btn('financial','匯入財報起點','chip')}${btn('noCash','清空兩欄','chip')}</div>
 <p id="importNote" class="micro">${esc(p.importNote||'兩欄留空時只看收款減雙軌加費，不推測現金水位。')}</p></details>
 ${ioButtons()}</div><div class="stack" id="analysis"></div></div>`+renderAnchorsPanel(['retention','adoption','cost']);
 drawFlow();
}

function drawFlow(){
 state.notes={};lastSim=null;
 try{
 const {simPlan:p,cashIncomplete}=Finance.normalizePlanForSim(plan);
 const sim=Finance.forecast(p),{funded,paths,netPaths,stats,econStats,rows,load,loadAffordable,loadStep,loadCounterDiff,contribLoad,contribLoadAffordable,contribLoadCounterDiff,econ,runway,crossover}=sim;
 lastSim=sim;
 const cur=languages[p.cur],binding=products[p.id].full+' ／ '+cur+' ／ 使用者情境';
 const top=sim.leaders.map(i=>aliases[i]).join('、');
 const activePaths=econ.hasVarCosts?netPaths:paths;
 const deficit=econStats.map((s,i)=>((econ.hasVarCosts?s.cashNegM:stats[i].neg)>0)?aliases[i]:null).filter(Boolean);
 const headingTxt=funded?(econ.hasVarCosts?'月底現金餘額（已扣可避免變動成本）':'月底現金餘額'):(econ.hasVarCosts?'累計淨邊際貢獻（未扣共同支出）':'累計收款扣雙軌加費');
 const limit='月底彙總，未含借貸、投資、稅、退款與升級。人數可為期望值。';
 const note=cashIncomplete?'期初現金與共同月支出目前只填了一欄，已暫停現金水位檢核；補齊兩欄即可判斷哪個月會缺錢。':(funded?(deficit.length?deficit.join('、')+' 曾出現負值，須補足缺口。':'各方案月底均未出現負值。'+(stats.some(s=>s.zero>=0)?'至少一案曾為零，仍需確認日內資金。':'')):'尚未帶入現金與共同支出，無法判斷會不會缺錢。');
 const runwayTxt=runway.state==='ok'?fmt(runway.months,1)+' 個月':(runway.state==='zero_burn'?'無固定耗損':'未填現金');
 const crossA=crossover[0];
 const crossTxt=crossA.sustainedCrossM!==null?(crossA.relapsed?'第 '+crossA.sustainedCrossM+' 月穩態追平（第 '+crossA.firstCrossM+' 月首觸）':'第 '+crossA.sustainedCrossM+' 月起持續超越'):(crossA.firstCrossM!==null?'期末未追平（第 '+crossA.firstCrossM+' 月短暫觸及）':'期內未超越買斷');
 const loadNum=why('ceiling',load<0?'零加費仍落後':money(loadAffordable),'雙軌每月可負擔加費（名目收款）',[
   '雙軌未扣加費的總收款 '+money(stats[1].sum)+'。','兩個單一方案較高者 '+money(Math.max(stats[0].sum,stats[2].sum))+'。',
   '兩者相減再除以 '+p.months+' 個月 ＝ '+fmt(load,6)+'／月。依刻度 '+money(loadStep)+' 向下取整為 '+money(loadAffordable)+'。',
   load>=0?'反例：若每月多花 '+money(loadStep)+'（共 '+money(loadAffordable+loadStep)+'／月），全期將落後較高之單一方案 '+money(-loadCounterDiff)+'。':'即使不加費仍落後 '+money(-load*p.months)+'。',
   '目前每月加費 '+money(p.extra)+'。'], '此門檻只考慮期末，途中資金仍可能不足。',binding);
 const onMonth=state.probe==null?Math.min(1+p.term,p.months):Math.max(1,Math.min(state.probe,p.months));
 const opened=$('ledger')?.open;
 const detail=stats.map((s,i)=>{
   const es=econStats[i];
   const endVal=econ.hasVarCosts?es.cashEnd:s.end;
   const lowVal=econ.hasVarCosts?es.cashLow:s.low;
   const lowM=econ.hasVarCosts?es.cashLowM:s.lowM;
   const negM=econ.hasVarCosts?es.cashNegM:s.neg;
   const needVal=econ.hasVarCosts?es.cashNeed:s.need;
   const zeroM=econ.hasVarCosts?es.cashZeroM:s.zero;
   const pathInfo=[
     '累計名目收款 '+money(s.sum)+'。',
     econ.hasVarCosts?'累計可避免變動成本 '+money(es.varCostSum)+'。':'可避免變動成本未設定（0）。',
     '共同月支出 '+(funded?money(p.monthly):'未帶入')+'，'+(i===1?'每月另扣 '+money(p.extra)+'。':'無雙軌加費。'),
     '未折現淨邊際貢獻 '+money(es.netContrib)+'；折現 NPV '+money(es.npvContrib)+'（年折現率 '+econ.discountPct+'%）。'
   ];
   if(funded)pathInfo.push('包含期初的最低餘額為 '+money(lowVal)+'，首次出現在'+when(lowM)+'。至少須補 '+money(needVal)+' 才能避免負值。');
   return `<div class="flowStat"><span>${dot(modeNames[i],i)}</span><b>${why('total'+i,money(endVal),modeNames[i]+'期末',pathInfo,limit,binding)}</b>
   <small>${funded?'含期初最低 '+money(lowVal)+' · '+when(lowM):'累計收款 '+money(s.sum)}</small>
   ${econ.active?`<small>淨貢獻 ${money(es.netContrib)}｜NPV ${money(es.npvContrib)}</small>`:''}
   <small class="${negM>0?'dangerText':''}">${funded?(negM>0?when(negM)+' 起缺錢，補 '+money(needVal):zeroM>0?when(zeroM)+' 首次用完，無赤字':'全期月底現金為正'):i===1?'累計加費 '+money(p.extra*p.months):'無額外加費'}</small></div>`;
 }).join('');

 const dualCounterTxt = load<0
   ? '不收加費也會落後 '+money(-load*p.months)+'。請確認有多少人真的只願意買斷。'
   : '反例：若每月加費提高至 <b>'+money(loadAffordable+loadStep)+'</b>，'+p.months+' 個月合計將落後較高之單一方案 <b>'+money(-loadCounterDiff)+'</b>。';

 const contribDualHTML = econ.hasVarCosts
   ? `<p class="micro">含可避免變動成本後，雙軌每月可負擔加費上限為 <b>${contribLoad<0?'零加費仍落後':money(contribLoadAffordable)}</b>${contribLoad>=0?'（再多 '+money(loadStep)+' 則全期落後 '+money(-contribLoadCounterDiff)+'）':''}。</p>`
   : '';

 $('analysis').innerHTML=block('',`<div class="line"><h2>${headingTxt}</h2>${tag(cur+' · '+p.months+' 個月'+(econ.active?' · 含成本/折現':''))}</div>
 <div class="readout">${esc(p.name)} · 零營收跑道 <b>${runwayTxt}</b> · 純訂閱對買斷：<b>${crossTxt}</b>${econ.active?'　｜　NPV 領先 <b>'+sim.npvLeaders.map(i=>aliases[i]).join('、')+'</b>':''}</div><p>${note}</p>
 <div class="flowStats">${detail}</div><div id="chartArea">${chart(activePaths,activePaths[0].map((_,i)=>i===0?'期初':'第 '+i+' 月'),modeNames,{unit:cur,zero:true,highlight:onMonth})}</div>
 ${range('probe','逐月查看',onMonth,p.months,' 月',1)}<div id="probeInfo"></div>`,'flowResult')+
 searchLater(p,funded,sim)+capitalLimitPanel(p)+
 block('現在值得檢查什麼？（含反例）',`<div class="line"><span>雙軌每月最高可加費（名目收款）</span><b>${loadNum}</b></div>
 <p>${dualCounterTxt}</p>${contribDualHTML}
 <p>${p.months<=p.term?'期間尚未含首次續訂，改動續訂率不會改變本期結果。':p.months<=2*p.term&&p.newcomers===0?'首批第二次續訂尚未發生。延長期間才能看見後續流失。':'先固定新客數，再調整續訂比例，看看新客是否蓋過舊客流失。'}</p>
 ${p.importNote?tip(esc(p.importNote),'warn'):''}
 ${p.months>p.term*2?tip('首批 '+fmt(p.a)+' 人開始訂閱，第 '+(1+p.term)+' 月留下 '+fmt(p.k)+' 人，到第 '+(1+2*p.term)+' 月剩 '+fmt(p.k*p.retain/100)+' 人。同期全部有效客戶為 '+fmt(rows[2*p.term].active)+' 人，包含後來的新客。','light'):''}
 <p class="micro">${limit} 若擔心負評，分別調低改訂與續訂比例試算。沒有行為證據時，不能把差額歸因於負評。</p>`)+
 `<details id="ledger" class="card" ${opened?'open':''}><summary>逐月明細與三案公式</summary>
 <p>純訂閱首購與續訂按各批次到期日收款。第 1 月加入的年繳客在第 13 月首次續訂。雙軌另保留買斷選擇，買斷每位只收一次。共同固定支出每個月扣除。</p>
 <p>目前雙軌條件為可轉訂者的 ${p.share}% 訂閱，其餘買斷。拒絕轉訂者中 ${p.rescue}% 仍會買斷。每月另付 ${money(p.extra)}。這些都是情境選擇。</p>
 <p class="micro">金額單位為${cur}。前五欄人數描述 A 案。最後三欄為${headingTxt}。</p>
 ${table(['月份','新訂','到期','續訂','流失','有效','A','B','C'],rows.map(r=>[r.m,...[r.joined,r.eligible,r.back,r.leaving,r.active,...(econ.hasVarCosts?r.netClosing:r.closing)].map(v=>fmt(v))]),'逐月資金','tall')}</details>`;
 drawProbe(onMonth);syncRange('probe');
 }catch(e){showError(e)}
}
function drawProbe(m){
 if(!lastSim)return;
 state.probe=m;const r=lastSim.rows[m-1],p=plan,hasV=lastSim.econ.hasVarCosts;
 const amount=why('selectedMonth',money(r.receipts[0]),'第 '+m+' 月純訂閱收款',[
 '本月新訂 '+fmt(r.joined)+' 人 × '+money(p.sub)+'，另有 '+fmt(r.back)+' 人續約 × '+money(p.renew)+'。',
 '本月到期 '+fmt(r.eligible)+' 人，其中 '+fmt(r.leaving)+' 人流失。上月有效人數加本月新訂、減流失，剩 '+fmt(r.active)+' 人。',
 '本月可避免變動成本 '+money(r.varCosts[0])+'，淨邊際貢獻 '+money(r.incContrib[0])+'。',
 '雙軌本月買斷 '+fmt(r.bBuy)+' 人，另有純訂閱收款的 '+p.share+'%。'
 ],'情境人數容許小數，計算用未四捨五入的數值。','逐月模擬 · '+languages[p.cur]);
 const balPath=hasV?lastSim.netPaths[0]:lastSim.paths[0];
 const balVal=hasV?r.netClosing[0]:r.closing[0];
 const balance=lastSim.funded?why('selectedBalance',money(balVal),'第 '+m+' 月純訂閱月底現金',[
   (m===1?'期初現金 ':'上月底現金 ')+money(balPath[m-1])+'，加本月收款 '+money(r.receipts[0])+(hasV?'，扣變動成本 '+money(r.varCosts[0]):'')+'，扣共同支出 '+money(p.monthly)+'。',
   '本月底餘額 '+money(balVal)+'。'+(balVal<0?'這是尚未補足的資金缺口。':balVal===0?'剛好用完，沒有餘裕。':'本月底還有餘額。')
 ],'逐月底檢查，不含日內資金需求。負值是尚未籌資的試算結果。','純訂閱 · '+languages[p.cur]):'';
 $('probeInfo').innerHTML=`<div class="tip light">第 ${m} 月，A 案新增 <b>${fmt(r.joined)}</b> 人，${fmt(r.eligible)} 人到期，${fmt(r.back)} 人續約，${fmt(r.leaving)} 人流失，月底共 ${fmt(r.active)} 人有效。當月收款 ${amount}${hasV?'（淨貢獻 '+money(r.incContrib[0])+'）':''}。${balance?'月底現金 '+balance+'。':''}</div>`;
 const svg=$('chartArea').querySelector('line');
 if(svg)for(const key of ['x1','x2'])svg.setAttribute(key,92+(790-28-92)*m/p.months);
}
function exportFlow(){
 if(!lastSim)return message('請先完成有效的試算。');
 const heads=['月份','潛在買斷','A新客','A到期','A續訂','A流失','A有效','B買斷','A收款','B收款','C收款','A變動成本','B變動成本','C變動成本','A淨邊際貢獻','B淨邊際貢獻','C淨邊際貢獻','折現因子','A名目期末','B名目期末','C名目期末'];
 const inputs=Object.entries(plan).map(([k,v])=>[k,v]);
 csv('逐月決策試算.csv',[[plan.name,languages[plan.cur],lastSim.funded?'月底現金':'累計收款扣雙軌加費','情境非預測'],...inputs,heads,...lastSim.rows.map(r=>[r.m,r.leads,r.joined,r.eligible,r.back,r.leaving,r.active,r.bBuy,...r.receipts,...r.varCosts,...r.incContrib,r.df,...r.closing].map(v=>+v.toFixed(6)))]);
}

function getPriceCase(){
  if(!state.priceCase)state.priceCase={...PRICE_SCENARIOS.m365_tw};
  return state.priceCase;
}
function renderPrice(){
 const pc=getPriceCase();
 const fromCoBanner=state.priceFromCompany
   ? tip(`<b>資料範圍提醒：</b>你是從「${esc(state.priceFromCompany)}」跳轉過來。下方數值為定價試算情境，<b>並非該公司單一地區完整財報數據</b>（公開年報未揭露單一方案退訂人數），請按實際價格與人數調整。`,'warn')
   : '';
 $('main').innerHTML=heading('價格改變後，收款與邊際貢獻如何翻盤？','嚴格區分「收款、可避免變動成本與邊際貢獻」。遇未知成本時，直接反推改變結論的臨界金額。')+
 `<div class="plain-intro"><b>這頁幫你解決什麼？</b><p>想漲價（像微軟強綁 Copilot 調漲 31%–41%）卻怕客人跑光？<b>只要填「原客數、原價、新價」就能算出最多能少幾人</b>；如果知道走一個客人能省多少雲端／AI 推論費，填進去就能看會不會「收款少了、實賺反而變多」。</p></div>`+
 fromCoBanner+renderDecisionStrip()+
 `<div class="toolbar">${btn('pricePreset','微軟 M365 台灣漲價 +41.1%（簡報 P.20）','chip '+(pc.id==='m365_tw'?'on':''),'data-id="m365_tw"')}${btn('pricePreset','M365 澳洲爭議＋降級分流','chip '+(pc.id==='m365_reprice'?'on':''),'data-id="m365_reprice"')}${btn('pricePreset','66 人漲價反例（驗證 c* = 7.15）','chip '+(pc.id==='counter66'?'on':''),'data-id="counter66"')}${btn('pricePreset','100 人基礎示例','chip '+(pc.id==='basic100'?'on':''),'data-id="basic100"')}${btn('syncPriceFromPlan','帶入目前產品價格','plain')}</div>
 <div class="split"><section class="card controls"><h2>同一收費期間</h2><p class="micro">${esc(pc.note||'請換成實際價格與可避免變動成本。')}</p>
 ${field('oldN','原本付費人數',pc.n,'min="1" max="1000000" step="1"')}
 <div class="fields">${field('oldP','原單價',pc.oldP,costAttrs)}${field('newP','新單價',pc.newP,costAttrs)}</div>
 ${select('priceCur','幣別',languages,pc.cur)}
 ${range('leftN','維持新價留存人數',pc.kept,pc.n,' 人')}
 <hr><h3>可避免變動成本（增額現金流關鍵）</h3>
 ${field('unitVarCost','每人可避免變動成本（離開即省下）',pc.unitVarCost??0,unitCostAttrs)}
 <p class="micro">例如金流抽成、雲端推論費或客服邊際成本。<b>切勿</b>填入無論留存與否都要付的固定薪資。</p>
 <details id="downFields" ${pc.downKept>0?'open':''}><summary>進階：轉為低價／原價方案（降級分流）</summary>
   ${field('downKept','降級留存人數',pc.downKept??0,intAttrs)}
   <div class="fields">${field('downPrice','降級方案單價',pc.downPrice??pc.oldP,costAttrs)}${field('downVarCost','降級每戶變動成本',pc.downVarCost??pc.unitVarCost??0,unitCostAttrs)}</div>
   <p class="micro">例如澳洲爭議中部分客戶改選不含 Copilot 之 Classic 原價方案。總流失人數 ＝ 原客 − 維持新價 − 降級人數。</p>
 </details>
 </section><div class="stack" id="analysis"></div></div>`+renderAnchorsPanel(['adoption','cost']);
 drawPrice();syncRange('leftN');
}
function drawPrice(){
 state.notes={};
 try{
  const n=num('oldN'),before=num('oldP'),after=num('newP'),kept=num('leftN');
  const unitVar=num('unitVarCost')??0;
  const downKept=num('downKept')??0;
  const downPrice=num('downPrice');
  const downVar=num('downVarCost');
  const curCode=$('priceCur').value;
  $('leftN').max=n;syncRange('leftN');
  const res=Finance.incrementalPricing({
    n,oldPrice:before,newPrice:after,kept,unitVarCost:unitVar,
    downKept,downPrice,downVarCost:downVar,cur:curCode
  });
  state.priceCase={...getPriceCase(),n,oldP:before,newP:after,kept,cur:curCode,unitVarCost:unitVar,downKept,downPrice:downPrice??before,downVarCost:downVar??unitVar};
  const pay=v=>currency(v,curCode);
  const maxLossPct=100*res.maxLoss/res.n;
  const val=why('priceFloor',fmt(res.need)+' 人','維持原收款的最低付費人數',[
    '原收款 '+fmt(res.n)+' × '+pay(res.oldPrice)+' ＝ '+pay(res.baseReceipts)+'。',
    '除以新價格 '+pay(res.newPrice)+'，向上取整為 '+fmt(res.need)+' 人。',
    res.maxLoss>=0?'最多可少 '+fmt(res.maxLoss)+' 人（÷ 原客 '+fmt(res.n)+' 人 × 100% ＝ '+pct(maxLossPct)+'，此時差額 '+pay(res.needDelta)+'）。':'即使原客都留下，還需增加 '+fmt(-res.maxLoss)+' 人。',
    res.need>0?'反例：若只留 '+fmt(res.counterKept)+' 人（多流失 1 人），收款為 '+pay(res.counterReceipts)+'，差額 '+pay(res.counterDelta)+'。':'—'
  ],'只比較同一期間名目收款，尚未計入可避免變動成本與降級分流。這是維持收款的上限，不是客戶實際流失預測。');

  const swAvoidTxt=res.alreadyCovered?'無需節省成本（收款已達標）'
    :res.switchingImpossible?'無完全離開者（無法靠省變動成本補回）'
    :pay(res.switchingCost)+'／人';
  const swAvoidWhy=why('switchAvoid',swAvoidTxt,'使邊際貢獻追平的單位可避免成本 c*',[
    '收款變化 ＝ '+pay(res.receiptDelta)+'；完全離開人數 ＝ '+fmt(res.departed)+' 人。',
    res.alreadyCovered?'收款未減少，邊際貢獻必然不低於原方案。'
      :res.switchingImpossible?'所有客戶仍留存或降級，若成本相同則無離開節省空間。'
      :'令 '+pay(res.receiptDelta)+' ＋ '+fmt(res.departed)+' × c ＝ 0，解得 c ＝ '+fmt(-res.receiptDelta,2)+' ÷ '+fmt(res.departed)+' ＝ '+fmt(res.exactSwitchingCost,6)+'。',
    ...(!res.alreadyCovered&&!res.switchingImpossible?[
      '以分為單位（0.01）向上取整為 '+pay(res.switchingCost)+'。',
      '反例驗證：單位成本為 '+pay(res.belowSwitchingCost)+' 時，邊際貢獻仍為 '+signed(res.belowSwitchingDelta)+'；達到 '+pay(res.switchingCost)+' 時變為 '+signed(res.atSwitchingDelta)+'。'
    ]:[])
  ],res.uniformAssumed?'假設留存與離開客戶之單位可避免變動成本相同。':'注意：目前降級與主方案單位變動成本不同，本轉折值僅為統一成本假設之參考。','增額現金流量反推 · '+languages[curCode]);

  const contribNote=res.contribDelta>0&&res.receiptDelta<0
    ? tip('<b>結論翻盤！</b> 名目收款雖然減少 '+pay(-res.receiptDelta)+'，但離開客戶省下可避免變動成本 '+pay(res.avoidedCost)+'，使<b>邊際貢獻反而增加 '+pay(res.contribDelta)+'</b>。這證明「收款減少 ≠ 獲利變差」。','light')
    : (res.downKept>0?tip('含降級分流：維持新價 '+fmt(res.kept)+' 人、降級 '+fmt(res.downKept)+' 人、完全離開 '+fmt(res.departed)+' 人。','light'):'');

  const proofBar=res.maxLoss>=0&&res.need>0
    ? `<div class="proof"><div><small>只留 ${fmt(res.counterKept)} 人（流失 ${fmt(res.n-res.counterKept)} 人）</small><b>收款差 ${pay(res.counterDelta)}</b></div><span>→</span><div><small>留 ${fmt(res.need)} 人（流失 ${fmt(res.maxLoss)} 人）</small><b>${res.needDelta>0?'多收 '+pay(res.needDelta):'剛好追平'}</b></div></div>`
    : '';

  const candPrices=Array.from(new Set([
    Math.round(before*1.10*100)/100,
    Math.round(before*1.15*100)/100,
    after,
    Math.round(before*1.25*100)/100,
    Math.round(before*1.40*100)/100
  ].filter(v=>v>0))).sort((x,y)=>x-y);
  const candRows=candPrices.map(cp=>{
    const cr=Finance.incrementalPricing({n,oldPrice:before,newPrice:cp,kept:Math.min(n,kept),unitVarCost:unitVar});
    const isNow=Math.abs(cp-after)<1e-6;
    return [
      pay(cp)+(isNow?' <b>目前</b>':''),
      signed((cp-before)/before*100,1)+'%',
      cr.maxLoss>=0?fmt(cr.need)+' 人（最多少 '+fmt(cr.maxLoss)+' 人，'+pct(100*cr.maxLoss/n,1)+'）':'原客全留仍不足',
      cr.needContrib===null?(cr.oldUnitMargin<=0?'原毛利≤0（少人虧更少）':'新毛利≤0，無法追平'):(cr.oldUnitMargin<=0?'原毛利≤0（留越少虧越少）':(cr.maxLossContrib>=0?fmt(cr.needContrib)+' 人（最多少 '+fmt(cr.maxLossContrib)+' 人）':'原客全留仍不足')),
      isNow?tag('檢視中','dark'):btn('tryNewPrice','切換比較','chip','data-id="'+cp+'"')
    ];
  });

  $('analysis').innerHTML=`<section class="verdict">
    <span class="over">純比較名目收款：維持原收款至少需要 ${srcBadge('財務計算值','calc')}</span>
    <div class="result">${val}</div>
    <p>${res.maxLoss>=0?'原客最多可少 '+fmt(res.maxLoss)+' 人（約 '+pct(maxLossPct)+'）。':'光靠原客不夠，還需 '+fmt(-res.maxLoss)+' 名新客。'} <button class="textBtn" data-why="priceFloor">查看算法 ↗</button></p>${proofBar}</section>
    ${block('不同候選新價格並排比較（保留原價基準 '+pay(before)+'）',
      `<p class="micro">不用自己一個一個改數字重看。也可以直接對右下角「智慧助教」打字問「如果只漲到 2,500 元呢？」</p>
      ${table(['候選新價','漲跌幅','維持收款最低留存','維持邊際貢獻最低留存（成本 '+pay(unitVar)+'）','操作'],candRows,'多售價比較表')}`)}
    ${block('增額現金流拆解：收款 vs 可避免變動成本 vs 邊際貢獻',
      `<div class="stats">
        ${stat('名目收款變化',signed(res.receiptDelta),pay(res.baseReceipts)+' → '+pay(res.newReceipts),res.receiptDelta<0?'neg':'')}
        ${stat('省下可避免變動成本',pay(res.avoidedCost),pay(res.oldVarTotal)+' → '+pay(res.newVarTotal))}
        ${stat('邊際貢獻變化',signed(res.contribDelta),pay(res.oldContrib)+' → '+pay(res.newContrib),res.contribDelta<0?'neg':'')}
      </div>
      ${contribNote}
      ${table(['項目','原方案','新方案（含降級）','變化'],[
        ['付費客戶數',fmt(res.n)+' 人',fmt(res.kept)+' 新價'+(res.downKept?' ＋ '+fmt(res.downKept)+' 降級':''),signed(-res.departed)+' 離開'],
        ['名目收款',pay(res.baseReceipts),pay(res.newReceipts),signed(res.receiptDelta)],
        ['可避免變動成本',pay(res.oldVarTotal),pay(res.newVarTotal),signed(-res.avoidedCost)],
        ['邊際貢獻（未扣共同固定支出）',pay(res.oldContrib),pay(res.newContrib),'<b>'+signed(res.contribDelta)+'</b>']
      ],'增額邊際貢獻拆解')}
      <p class="micro">共同固定支出（如辦公租金、常態薪資）在比較方案差額時互相抵銷，但判斷企業會不會缺錢時仍須計入逐月支出。</p>`)}
    ${block('未知成本反推：轉折單位可避免成本 c*',
      `<div class="line pairLine"><span>每人可避免成本至少達</span><span class="bigAnswer">${swAvoidWhy}</span></div>
      ${!res.alreadyCovered&&!res.switchingImpossible
        ? `<p>精確理論值為 <b>${fmt(res.exactSwitchingCost,6)}</b>（＝ ${fmt(-res.receiptDelta,2)} ÷ ${fmt(res.departed)}）。若以 0.01 為最小計價單位：<b>${pay(res.belowSwitchingCost)}</b> 時邊際貢獻仍差 <b>${pay(-res.belowSwitchingDelta)}</b>；達 <b>${pay(res.switchingCost)}</b> 時邊際貢獻轉正 <b>+${pay(res.atSwitchingDelta)}</b>。</p>`
        : '<p>目前情境下收款未減少或無離開人數，不需反推節省門檻。</p>'}
      <p class="micro">此功能回答：「在不知道實際成本時，到底值得花力氣去查哪個數字？」若實際可避免成本遠低於 c*，單看收款結論就夠穩健。</p>`)}`;
 }catch(e){showError(e)}
}

function searchLater(p,funded,sim){
 const {lo,hi,matched,viable,viableContrib,points}=Finance.switching(p);
 const hasV=sim?.econ?.hasVarCosts;
 const goal='純訂閱全期收款追平買斷'+(funded?'，且各月底現金都不為負':'');
 const same=Math.abs(hi.difference-lo.difference)<0.0000001;
 const value=viable===null?'無法達成':same?'不受此比例影響':viable===0?'0% 也能達成':viable+'%';
 const detail=[0,viable!==null&&viable>0?viable-1:null,viable,p.retain,100].filter(finite);
 const rows=Array.from(new Set(detail)).sort((a,b)=>a-b).map(i=>points[i]);
 const how=['目標為'+goal+'。','保留首批首次續訂人數 '+fmt(p.k)+' 人，固定價格、新客、支出與觀察期。逐一試算 0% 至 100% 的每個整數。'];
 for(const r of rows)how.push('續訂 '+r.retain+'% 時，與買斷收款相差 '+money(r.difference)+(funded?'，需補資金 '+money(r.deficit):'')+'。');
 const whyText=viable===null?(matched===null?'即使後續全數續訂，純訂閱期末收款仍少 '+money(-hi.difference)+'。可再檢查單價、首期接受人數或觀察期。':'期末收款可以追平，但即使後續全數續訂，第 '+hi.negative+' 月仍會出現缺口。至少須另補 '+money(hi.deficit)+'。'):same?'目前期間沒有會受這個比例影響的到期客戶。請延長期間或檢查首批及新客條件。':viable===0?'在其他條件固定時，即使後續無人續訂，也已達到這個期間的目標。':'續訂比例至少要到 '+viable+'%，下調一個百分點就無法同時符合目前條件。';
 const answer=why('later',value,'後續續訂比例的最低條件',how,'最小刻度為一個百分點，只在本頁假設下有效。沒有估計顧客實際願意續訂的機率。',p.months+' 個月 · '+languages[p.cur]+' · 情境試算');
 return block('後續要留住多少人，才夠？',`<p>目標為${goal}。</p><div class="bigAnswer">${answer}</div><p>${whyText}</p>
 ${hasV?`<p class="micro">若改以<b>淨邊際貢獻（已扣可避免變動成本）</b>比較：最低後續續訂率為 <b>${viableContrib===null?'無法達成':viableContrib+'%'}</b>。</p>`:''}
 <details><summary>檢查臨界值附近的結果</summary>${table(['後續續訂比例','純訂閱減買斷',...(hasV?['淨貢獻差額']:[]),...(funded?['需補資金']:[]),'達標'],rows.map(r=>[r.retain+'%'+(p.retain===r.retain?'（目前）':''),money(r.difference),...(hasV?[money(r.contribDiff)]:[]),...(funded?[money(r.deficit)]:[]),r.pass?'是':'否']),'後續續約敏感度')}
 <p class="micro">固定首批第一次續訂 ${fmt(p.k)} 人。其餘每次續約比例從 0% 到 100% 各試一次，以一個百分點為單位，找第一個可達成的條件。</p></details>`);
}

function capitalLimitPanel(p){
 const m=Finance.monthlyLimit(p),hyp=p.firstCash===null;
 const basis=hyp?'暫以期初 0 試算上限，尚未填入實際現金。':'依目前期初現金 '+money(m.start)+' 計算。';
 const cap=why('monthlyCap',money(m.admissible),'純訂閱每月固定支出上限',[
  basis,'每個月底都計算（期初現金 ＋ 當時累計收款）÷ 已過月數。',
  '最小值首次出現在第 '+m.when+' 月。（'+money(m.start)+' ＋ '+money(m.receipts)+'）÷ '+m.when+' ＝ '+fmt(m.cap,6)+'。',
  '依本頁比較刻度 '+money(m.step)+' 向下取整，可負擔 '+money(m.admissible)+'／月。',
  '反例：若每月多花 '+money(m.step)+'（'+money(m.admissible+m.step)+'／月），第 '+m.when+' 月將出現缺口 '+money(m.counterDeficit)+'。'
 ],'只保證在這組收款及期初現金假設下，各月底餘額不低於零。未涵蓋日內周轉、變動支出和安全準備金。',languages[p.cur]+' · 純訂閱方案');
 const netNote=m.hasVarCosts?`<p class="micro">已扣可避免變動成本後之月支出上限為 <b>${money(m.netAdmissible)}</b>（第 ${m.netWhen} 月受限；多 ${money(m.step)} 即缺 ${money(m.netCounterDeficit)}）。</p>`:'';
 return block('每月固定支出最多能有多少？（含反例）',`<div class="line pairLine"><b>純訂閱方案</b><span class="bigAnswer">${cap}</span></div>
 <p>${basis} 最早限制支出的是第 ${m.when} 月。<b>反例：</b>若每月支出調為 ${money(m.admissible+m.step)}，第 ${m.when} 月將缺 <b>${money(m.counterDeficit)}</b>。</p>${netNote}
 ${m.admissible+m.step<=1e12?`<div class="choices">${btn('setCap','套用支出上限（驗證剛好不缺錢）','chip')}${btn('overCap','測試每月多花 '+money(m.step)+'（看哪個月先缺錢）','chip')}</div><p class="micro">按鈕會將${hyp?'期初現金 0 和':''}測試支出填入三案。按右邊那顆可立刻驗證多花一個計價單位後，會在第幾個月出現缺口。</p>`:''}`);
}
function setCap(over){
 const m=Finance.monthlyLimit(plan);
 const initial=plan.firstCash;
 plan.firstCash=m.start;plan.monthly=+(m.admissible+(over?m.step:0)).toFixed(2);
 plan.importNote=(initial===null?'期初現金設為 0。':'沿用目前的期初現金。')+'每月共同支出採本次純訂閱試算上限'+(over?'再加 '+money(m.step):'')+'，只供檢驗。';
 state.probe=m.when;renderTab();$('cashFields').open=true;
 $('analysis').scrollIntoView({block:'start'});message('已更新支出，查看現金低點與首次缺口。');
}
