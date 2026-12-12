/* Tab Quản lý: HUD nhịp chi tiêu, tiến độ ngân sách theo danh mục, mục tiêu tiết kiệm */
(function(){
'use strict';
const STORE='so-dau-tu-saving-goals-v1';
const GAUGE_MAX=1.6;
/* Khoản đóng một lần trong tháng: không tính tiến độ chi tiêu, chỉ hiện trạng thái đã đóng / chưa đóng */
const FIXED_NAMES=['Tiền nhà','Góp quỹ'];
const isFixed=name=>FIXED_NAMES.includes(String(name||'').trim());
const LEVELS={
  slow:{label:'An toàn',icon:'▽'},
  good:{label:'Đúng nhịp',icon:'✓'},
  fast:{label:'Nhanh hơn nhịp',icon:'▲'},
  risk:{label:'Nguy cơ vượt ngân sách',icon:'!'},
  over:{label:'Đã vượt ngân sách',icon:'✕'},
  idle:{label:'Chưa bắt đầu',icon:'…'}
};
const $=selector=>document.querySelector(selector);
const openHistory=new Set();
let ctx=null;

/* ---------- Tính toán ---------- */
function monthInfo(month,todayIso){
  const [year,mon]=month.split('-').map(Number),days=new Date(year,mon,0).getDate(),current=todayIso.slice(0,7);
  const state=month<current?'past':month>current?'future':'current';
  const passed=state==='past'?days:state==='future'?0:Number(todayIso.slice(8,10));
  const left=state==='past'?0:state==='future'?days:days-passed+1;
  return {days,passed,left,state,elapsed:passed/days};
}
/* Spending Pace Index = % ngân sách đã dùng / % thời gian đã qua (làm tròn 2 số lẻ rồi mới xếp loại) */
function paceOf(spent,limit,elapsed){
  const used=limit>0?spent/limit:0;
  const index=limit>0&&elapsed>0?Math.round(used/elapsed*100)/100:null;
  let level='idle';
  if(limit>0&&spent>limit)level='over';
  else if(index!==null)level=index<0.8?'slow':index<=1?'good':index<=1.2?'fast':'risk';
  return {used,index,level};
}
const utcDay=iso=>{const [y,m,d]=String(iso).split('-').map(Number);return Date.UTC(y,m-1,d)/86400000};
function savingPace(goal,current,todayIso){
  const total=Math.max(1,utcDay(goal.deadline)-utcDay(goal.start)+1);
  const passed=Math.max(0,Math.min(total,utcDay(todayIso)-utcDay(goal.start)+1));
  const progress=goal.target>0?Math.max(0,current)/goal.target:0,elapsed=passed/total;
  const daysLeft=utcDay(goal.deadline)-utcDay(todayIso);
  const index=elapsed>0?Math.round(progress/elapsed*100)/100:null;
  let level,label;
  if(current>=goal.target){level='good';label='Hoàn thành'}
  else if(daysLeft<0){level='over';label='Quá hạn'}
  else if(index===null){level='idle';label='Chưa bắt đầu'}
  else if(index>=1){level='good';label='Đúng tiến độ'}
  else if(index>=0.8){level='fast';label='Chậm nhẹ'}
  else{level='risk';label='Chậm tiến độ'}
  return {progress,elapsed,index,daysLeft,level,label,remaining:Math.max(0,goal.target-current)};
}

/* ---------- Định dạng ---------- */
const esc=value=>ctx.A.esc(value);
const percent=ratio=>(ratio*100).toLocaleString('vi-VN',{maximumFractionDigits:ratio>0&&ratio<0.1?1:0})+'%';
const indexText=index=>index===null?'—':index>9.99?'9,99+':index.toFixed(2).replace('.',',');
const dateText=iso=>String(iso).replace(/^\d\d(\d\d)-(\d\d)-(\d\d)$/,'$3/$2/$1');
const clamp=value=>Math.max(0,Math.min(100,value));
const chip=(level,text)=>'<span class="pace-chip lv-'+level+'"><i aria-hidden="true">'+LEVELS[level].icon+'</i>'+esc(text)+'</span>';

/* ---------- Dữ liệu ngân sách của tháng đang chọn ---------- */
function budgetSnapshot(){
  const range=ctx.range(),month=range.month,info=monthInfo(month,ctx.today()),spending=ctx.spending(month);
  const all=Object.entries(ctx.limits(month)).map(([id,limit])=>{
    const record=ctx.category(id),amount=Number(limit)||0,spent=spending[id]||0;
    return {id,record,name:record?.name||'Danh mục đã ẩn',limit:amount,spent,isDefault:ctx.isDefaultLimit(month,id),...paceOf(spent,amount,info.elapsed)};
  }).filter(row=>row.limit>0&&row.name!=='Cho vay');
  const rows=all.filter(row=>!isFixed(row.name));
  const fixed=all.filter(row=>isFixed(row.name));
  Object.entries(spending).forEach(([id,spent])=>{const name=ctx.category(id)?.name;if(isFixed(name)&&!fixed.some(row=>row.id===id))fixed.push({id,record:ctx.category(id),name,limit:0,spent,isDefault:false})});
  fixed.sort((a,b)=>FIXED_NAMES.indexOf(a.name)-FIXED_NAMES.indexOf(b.name));
  const order={over:0,risk:1,fast:2,good:3,slow:4,idle:5};
  rows.sort((a,b)=>order[a.level]-order[b.level]||b.used-a.used);
  const budgeted=new Set(rows.map(row=>row.id));
  const outside=Object.entries(spending).filter(([id])=>!budgeted.has(id)&&!isFixed(ctx.category(id)?.name))
    .map(([id,spent])=>({id,spent,name:ctx.category(id)?.name||'Khác'})).sort((a,b)=>b.spent-a.spent);
  const limit=rows.reduce((sum,row)=>sum+row.limit,0),spent=rows.reduce((sum,row)=>sum+row.spent,0);
  return {range,month,info,rows,fixed,outside,limit,spent,total:paceOf(spent,limit,info.elapsed)};
}

/* ---------- HUD ---------- */
function polar(value,radius){
  const angle=Math.PI*(1-Math.max(0,Math.min(GAUGE_MAX,value))/GAUGE_MAX);
  return [(150+radius*Math.cos(angle)).toFixed(2),(150-radius*Math.sin(angle)).toFixed(2)];
}
function arc(from,to,radius){const a=polar(from,radius),b=polar(to,radius);return 'M'+a.join(' ')+' A'+radius+' '+radius+' 0 0 1 '+b.join(' ')}
function gauge(index,level){
  const zones=[['slow',0,0.8],['good',0.8,1],['fast',1,1.2],['risk',1.2,GAUGE_MAX]];
  const active=index===null?'':index<0.8?'slow':index<=1?'good':index<=1.2?'fast':'risk';
  const segments=zones.map(([name,from,to])=>'<path class="gauge-zone z-'+name+(name===active?' active':'')+'" d="'+arc(from+0.008,to-0.008,112)+'"><title>'+LEVELS[name].label+'</title></path>').join('');
  const ticks=[0,0.8,1,1.2,GAUGE_MAX].map(value=>{const p=polar(value,134);return '<text class="gauge-tick" x="'+p[0]+'" y="'+(Number(p[1])+4)+'">'+(value?value.toFixed(1).replace('.',','):'0')+'</text>'}).join('');
  let needle='';
  if(index!==null){const tip=polar(index,100),base=polar(index,76);needle='<line class="gauge-needle" x1="'+base[0]+'" y1="'+base[1]+'" x2="'+tip[0]+'" y2="'+tip[1]+'"/><circle class="gauge-dot" cx="'+tip[0]+'" cy="'+tip[1]+'" r="5"/>'}
  return '<svg class="gauge" viewBox="0 0 300 168" role="img" aria-label="Nhịp chi tiêu '+indexText(index)+', '+LEVELS[level].label+'"><path class="gauge-inner" d="'+arc(0,GAUGE_MAX,92)+'"/>'+segments+ticks+needle+'<text class="gauge-value" x="150" y="130">'+indexText(index)+'</text><text class="gauge-caption" x="150" y="152">NHỊP CHI TIÊU</text></svg>';
}
function hudMessage(data){
  const {info,total,limit,spent}=data;
  if(!limit)return 'Đặt hạn mức cho ít nhất một danh mục để bắt đầu đo nhịp chi tiêu.';
  if(info.state==='future')return 'Tháng này chưa bắt đầu, chỉ số sẽ có từ ngày đầu tháng.';
  if(spent>limit)return 'Tổng chi đã vượt ngân sách '+ctx.vnd(spent-limit)+'.';
  if(info.state==='past')return 'Tháng đã kết thúc, còn dư '+ctx.vnd(limit-spent)+' so với ngân sách.';
  if(total.level==='slow')return 'Bạn đang chi chậm hơn tiến độ thời gian. Còn nhiều dư địa cho phần còn lại của tháng.';
  if(total.level==='good')return 'Nhịp chi khớp với tiến độ thời gian. Giữ vững nhé.';
  if(total.level==='fast')return 'Chi đang nhanh hơn thời gian trôi. Nên chậm lại vài ngày.';
  return 'Với nhịp này, ngân sách sẽ cạn trước cuối tháng. Ưu tiên cắt các khoản chưa cần thiết.';
}
function meter(label,ratio,kind){
  return '<div class="hud-meter"><div><span>'+label+'</span><strong>'+percent(ratio)+'</strong></div><div class="hud-track"><i class="'+kind+'" style="width:'+clamp(ratio*100)+'%"></i></div></div>';
}
const tile=(label,value,note)=>'<div class="hud-tile"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></div>';
function renderHud(data){
  const host=$('#paceHud');if(!host)return;
  const {info,total,limit,spent,rows}=data,remaining=limit-spent;
  const level=limit?total.level:'idle',statusText=limit?LEVELS[level].label:'Chưa có ngân sách';
  const daily=info.left&&limit?ctx.vnd(Math.max(0,remaining)/info.left):'—';
  const forecast=info.state==='current'&&limit?spent/info.elapsed:null;
  const counts=['over','risk','fast','good','slow'].map(key=>{const count=rows.filter(row=>row.level===key).length;return count?chip(key,count+' · '+LEVELS[key].label):''}).join('');
  const monthLabel='Tháng '+data.month.slice(5)+'/'+data.month.slice(0,4);
  host.className='hud lv-'+level;
  host.innerHTML='<div class="hud-gauge">'+gauge(limit?total.index:null,level)+chip(level,statusText)+'</div>'+
    '<div class="hud-body"><div class="hud-eyebrow">'+monthLabel+(info.state==='current'?' · Ngày '+info.passed+'/'+info.days:'')+'</div>'+
    '<p class="hud-message">'+hudMessage(data)+'</p>'+
    meter('Ngân sách đã dùng',total.used,'used')+meter('Thời gian đã qua',info.elapsed,'time')+
    '<div class="hud-tiles">'+
      tile(svg('wallet')+'Đã chi / ngân sách',ctx.vnd(spent),'trên '+ctx.vnd(limit))+
      tile(svg('coins')+(remaining<0?'Vượt ngân sách':'Còn lại'),ctx.vnd(Math.abs(remaining)),rows.length+' danh mục có hạn mức')+
      tile(svg('day')+'Có thể chi mỗi ngày',daily,info.left?'còn '+info.left+' ngày'+(info.state==='current'?', tính cả hôm nay':''):'tháng đã kết thúc')+
      tile(svg('trend')+'Dự báo cuối tháng',forecast===null?'—':ctx.vnd(forecast),forecast===null?'chỉ tính cho tháng hiện tại':forecast>limit?'vượt khoảng '+ctx.vnd(forecast-limit):'trong ngân sách')+
    '</div>'+(counts?'<div class="hud-counts" aria-label="Số danh mục theo trạng thái">'+counts+'</div>':'')+'</div>';
}

const SVG={food:'M5 2v7a3 3 0 0 0 6 0V2M8 2v20M19 2c-3 2-4 5-4 10h4v10',car:'M5 17H3v-5l2-6h14l2 6v5h-2M3 12h18M9 17h6M5 17a2 2 0 1 0 4 0M15 17a2 2 0 1 0 4 0',fun:'M7 7h10a5 5 0 0 1 4 10c-2 2-4-2-5-2H8c-1 0-3 4-5 2A5 5 0 0 1 7 7M7 11h4M9 9v4M16 11h.01',bag:'M5 7h14l1 14H4zM9 10V6a3 3 0 0 1 6 0v4',gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C5 9 6 2 12 9c6-7 7 0 0 0',bill:'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zM9 7h6M9 11h6M9 15h4',card:'M3 5h18v14H3zM3 10h18M7 15h3',home:'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',pig:'M19 9c4 5 0 8-1 9v3h-3v-2H10v2H7v-4C2 14 3 6 11 6h4l4-3zM16 11h.01',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',wallet:'M3 6h16v3M3 6v14h18V9H3M16 14h2',coins:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v10M15 9h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9',day:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',trend:'M3 17l6-6 4 4 8-8M15 7h6v6',edit:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6'};
const svg=key=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+SVG[key]+'"/></svg>';
/* Thứ tự quan trọng: khớp tên danh mục theo từ khóa */
const CATS=[[/trả nợ|nợ/,'card','#f97373'],[/tiền nhà|thuê nhà/,'home','#60a5fa'],[/góp quỹ|quỹ|tiết kiệm/,'pig','#34d399'],[/ăn|uống/,'food','#f59e0b'],[/đi lại|xăng|xe/,'car','#38bdf8'],[/giải trí|du lịch/,'fun','#a78bfa'],[/mua sắm/,'bag','#f472b6'],[/quà|hiếu|hỉ/,'gift','#fb7185'],[/hóa đơn|hoá đơn|điện|nước|net/,'bill','#eab308']];
function categoryIcon(row){
  const own=String(row.record?.icon||'').trim(),match=CATS.find(item=>item[0].test(row.name.toLowerCase()))||[null,'grid','#94a3b8'];
  const color=/^#[0-9a-f]{6}$/i.test(row.record?.color||'')?row.record.color:match[2];
  /* Giữ biểu tượng người dùng tự chọn; chữ cái đơn hoặc dấu chấm thì thay bằng icon */
  const custom=own&&own!=='•'&&!/^\p{L}$/u.test(own);
  return '<span class="pace-icon" style="--cat:'+color+'" aria-hidden="true">'+(custom?esc(own):svg(match[1]))+'</span>';
}
const actions=(row,what,canDelete)=>'<span class="pace-actions"><button type="button" class="btn icon-act" data-budget-edit="'+esc(row.id)+'" aria-label="Sửa '+what+' '+esc(row.name)+'">'+svg('edit')+'</button>'+(canDelete?'<button type="button" class="del icon-act" data-budget-del="'+esc(row.id)+'" data-budget-scope="'+(row.isDefault?'default':'month')+'" aria-label="Xóa '+what+' '+esc(row.name)+'">'+svg('trash')+'</button>':'')+'</span>';

/* ---------- Tiến độ theo danh mục ---------- */
function categoryCard(row,info){
  const remaining=row.limit-row.spent;
  let advice=remaining<0?'Vượt ngân sách '+ctx.vnd(-remaining):'Còn '+ctx.vnd(remaining);
  if(remaining>0&&info.state==='current')advice+=' · '+ctx.vnd(remaining/info.left)+'/ngày';
  const marker=info.state==='current'?'<b class="pace-marker" style="left:'+clamp(info.elapsed*100)+'%" title="Thời gian đã qua '+percent(info.elapsed)+'"></b>':'';
  const big=row.used>=2;
  const share=big?'Gấp '+row.used.toLocaleString('vi-VN',{maximumFractionDigits:1})+' lần':percent(row.used);
  return '<article class="pace-card lv-'+row.level+'" data-category="'+esc(row.id)+'">'+
    '<div class="pace-head">'+categoryIcon(row)+
    '<div class="pace-name"><strong>'+esc(row.name)+'</strong><small>'+ctx.vnd(row.spent)+' / '+ctx.vnd(row.limit)+(row.isDefault?' · mặc định':'')+'</small></div>'+actions(row,'hạn mức',true)+'</div>'+
    '<div class="pace-track" role="progressbar" aria-label="'+esc(row.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(clamp(row.used*100))+'"><i style="width:'+clamp(row.used*100)+'%"></i>'+marker+'</div>'+
    '<div class="pace-foot">'+chip(row.level,LEVELS[row.level].label+(row.index===null?'':' · Nhịp '+indexText(row.index)+'x'))+'<span class="pace-percent'+(big?' big':'')+'">'+share+'</span><span class="pace-advice">'+advice+'</span></div></article>';
}
function fixedCard(row){
  let level,label;
  if(row.limit>0&&row.spent>row.limit){level='over';label='Chi vượt dự kiến'}
  else if(row.limit>0&&row.spent>=row.limit){level='good';label='Đã thanh toán'}
  else if(row.spent>0&&row.limit>0){level='fast';label='Đã thanh toán một phần'}
  else if(row.spent>0){level='good';label='Đã thanh toán'}
  else{level='idle';label='Chưa thanh toán'}
  const remaining=row.limit-row.spent,detail=row.limit>0?(remaining>0&&row.spent>0?'Còn thiếu '+ctx.vnd(remaining):remaining<0?'Vượt '+ctx.vnd(-remaining):''):'Chưa đặt số tiền dự kiến';
  return '<article class="pace-card lv-'+level+'" data-category="'+esc(row.id)+'"><div class="pace-head">'+categoryIcon(row)+'<div class="pace-name"><strong>'+esc(row.name)+'</strong><small>'+ctx.vnd(row.spent)+(row.limit>0?' / '+ctx.vnd(row.limit):'')+'</small></div>'+actions(row,'số tiền dự kiến',row.limit>0)+'</div><div class="pace-foot">'+chip(level,label)+(detail?'<span class="pace-advice">'+detail+'</span>':'')+'</div></article>';
}
function renderCategories(data){
  const host=$('#budgetList');if(!host)return;
  const fixedBlock=data.fixed.length?'<div class="pace-outside"><h4>Chi phí cố định trong tháng</h4><p class="note">Đóng một lần, không tính vào nhịp chi hằng ngày</p><div class="pace-grid">'+data.fixed.map(fixedCard).join('')+'</div></div>':'';
  const cards=data.rows.length?'<div class="pace-grid">'+data.rows.map(row=>categoryCard(row,data.info)).join('')+'</div>':'<p class="note">Chưa đặt ngân sách cho tháng '+data.month.slice(5)+'/'+data.month.slice(0,4)+'. Bấm “Hạn mức tháng” để bắt đầu.</p>';
  const outside=data.outside.length?'<div class="pace-outside"><h4>Đã chi nhưng chưa đặt hạn mức</h4><div>'+data.outside.map(item=>'<button class="btn" data-budget-edit="'+esc(item.id)+'">'+esc(item.name)+' · '+ctx.vnd(item.spent)+' <span aria-hidden="true">＋</span></button>').join('')+'</div></div>':'';
  host.innerHTML=cards+fixedBlock+outside;
}

/* ---------- Mục tiêu tiết kiệm ---------- */
function cleanGoals(list){
  const iso=/^\d{4}-\d{2}-\d{2}$/;
  return (Array.isArray(list)?list:[]).filter(goal=>goal&&goal.id&&Number(goal.target)>0&&iso.test(goal.start)&&iso.test(goal.deadline))
    .map(goal=>({...goal,id:String(goal.id),name:String(goal.name||'Mục tiêu'),target:Number(goal.target),source:String(goal.source||'manual'),initial:Number(goal.initial)||0,
      entries:(Array.isArray(goal.entries)?goal.entries:[]).filter(entry=>entry&&entry.id&&Number.isFinite(Number(entry.amount))).map(entry=>({id:String(entry.id),date:String(entry.date||''),amount:Number(entry.amount)}))}));
}
function readGoals(){try{return cleanGoals(JSON.parse(localStorage.getItem(STORE)||'[]'))}catch{return []}}
function writeGoals(list){localStorage.setItem(STORE,JSON.stringify(list));renderSavings()}
function savedAmount(goal,wallets){
  if(goal.source==='manual')return goal.initial+goal.entries.reduce((sum,entry)=>sum+entry.amount,0);
  return wallets.find(wallet=>wallet.id===goal.source)?.balance||0;
}
function goalCard(goal,wallets,all){
  const current=savedAmount(goal,wallets),state=savingPace(goal,current,ctx.today()),manual=goal.source==='manual';
  const wallet=wallets.find(item=>item.id===goal.source),shared=manual?0:all.filter(item=>item.source===goal.source).length;
  const source=manual?'Tự ghi nhận':wallet?'Theo số dư ví '+wallet.name+(shared>1?' (đang dùng cho '+shared+' mục tiêu)':''):'Ví liên kết không còn, hãy sửa mục tiêu';
  let plan;
  if(!state.remaining)plan='Đã đạt mục tiêu';
  else if(state.daysLeft<0)plan='Còn thiếu '+ctx.vnd(state.remaining);
  else{
    const from=goal.start>ctx.today()?goal.start:ctx.today(),days=utcDay(goal.deadline)-utcDay(from)+1;
    plan=days>31?'Cần thêm khoảng '+ctx.vnd(state.remaining/(days/30.4375))+'/tháng':'Cần thêm '+ctx.vnd(state.remaining)+' trước hạn';
  }
  const timeLeft=state.daysLeft<0?'quá '+(-state.daysLeft)+' ngày':state.daysLeft===0?'đến hạn hôm nay':'còn '+state.daysLeft+' ngày';
  const history=manual&&goal.entries.length?'<details class="goal-history" data-history="'+esc(goal.id)+'"'+(openHistory.has(goal.id)?' open':'')+'><summary>Lịch sử góp ('+goal.entries.length+')</summary><ul>'+goal.entries.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(entry=>'<li><span>'+esc(dateText(entry.date))+' · '+(entry.amount<0?'Rút ':'Góp ')+ctx.vnd(Math.abs(entry.amount))+'</span><button class="del" data-entry-del="'+esc(goal.id)+'|'+esc(entry.id)+'" aria-label="Xóa lần ghi nhận">×</button></li>').join('')+'</ul></details>':'';
  return '<article class="saving-card lv-'+state.level+'" data-saving="'+esc(goal.id)+'">'+
    '<div class="saving-head"><div class="saving-ring" style="--p:'+clamp(state.progress*100)+'" aria-hidden="true"><span>'+percent(state.progress)+'</span></div>'+
    '<div class="saving-title"><strong>'+esc(goal.name)+'</strong><div class="saving-money"><b>'+ctx.vnd(current)+'</b> / '+ctx.vnd(goal.target)+'</div><small>'+esc(source)+'</small></div></div>'+
    '<div class="saving-meta">'+chip(state.level,state.label+(state.index===null||!state.remaining||state.daysLeft<0?'':' · '+indexText(state.index)))+'<span>Hạn '+dateText(goal.deadline)+' · '+timeLeft+'</span></div>'+
    '<div class="saving-plan">'+plan+' · thời gian đã qua '+percent(state.elapsed)+'</div>'+history+
    '<div class="saving-actions">'+(manual?'<button class="btn primary" data-goal-add="'+esc(goal.id)+'">Góp / rút</button>':'')+'<button class="btn" data-goal-edit="'+esc(goal.id)+'">Sửa</button><button class="del" data-goal-remove="'+esc(goal.id)+'" aria-label="Xóa mục tiêu '+esc(goal.name)+'">×</button></div></article>';
}
function renderSavings(){
  const host=$('#savingList');if(!host)return;
  const goals=readGoals(),wallets=ctx.wallets();
  host.innerHTML=goals.length?'<div class="saving-grid">'+goals.map(goal=>goalCard(goal,wallets,goals)).join('')+'</div>':'<p class="note">Chưa có mục tiêu tiết kiệm. Tạo mục tiêu với số tiền và hạn hoàn thành để theo dõi nhịp tích lũy.</p>';
}
async function goalForm(id){
  const goals=readGoals(),goal=goals.find(item=>item.id===id),wallets=ctx.wallets(),money=value=>Math.round(ctx.A.parseMoney(value||'0'));
  const nextYear=new Date(ctx.today()+'T12:00:00');nextYear.setFullYear(nextYear.getFullYear()+1);
  const defaultDeadline=nextYear.getFullYear()+'-'+String(nextYear.getMonth()+1).padStart(2,'0')+'-'+String(nextYear.getDate()).padStart(2,'0');
  const options=[{value:'manual',label:'Tự ghi nhận từng lần góp'}].concat(wallets.map(wallet=>({value:wallet.id,label:'Theo số dư ví: '+wallet.name})));
  await ctx.openSheet({title:goal?'Sửa mục tiêu tiết kiệm':'Mục tiêu tiết kiệm mới',fields:[
    {name:'name',label:'Tên mục tiêu',required:true,value:goal?.name||'',placeholder:'VD: Quỹ du lịch'},
    {name:'target',label:'Số tiền mục tiêu (₫)',type:'money',required:true,value:goal?ctx.A.formatCanonicalMoney(goal.target):''},
    {name:'start',label:'Ngày bắt đầu',type:'date',required:true,value:goal?.start||ctx.today()},
    {name:'deadline',label:'Hạn hoàn thành',type:'date',required:true,value:goal?.deadline||defaultDeadline},
    {name:'source',label:'Cách tính số đã tiết kiệm',type:'select',options,value:goal?(options.some(option=>option.value===goal.source)?goal.source:'manual'):'manual'},
    {name:'initial',label:'Số đã có sẵn (₫)',type:'money',value:ctx.A.formatCanonicalMoney(goal?.initial||0)}
  ],render:form=>{
    const select=form.querySelector('#sheet-source'),initial=form.querySelector('#sheet-initial').parentElement;
    const note=document.createElement('p');note.className='note';note.textContent='Mục tiêu chỉ dùng để theo dõi, không tạo giao dịch và không trừ tiền trong ví.';form.append(note);
    const sync=()=>{initial.hidden=select.value!=='manual'};select.addEventListener('change',sync);sync();
  },onSubmit:values=>{
    const name=values.name.trim(),target=money(values.target);
    if(!name){ctx.A.toast('Nhập tên mục tiêu');return false}
    if(target<=0){ctx.A.toast('Số tiền mục tiêu phải lớn hơn 0');return false}
    if(!values.start||!values.deadline||values.deadline<=values.start){ctx.A.toast('Hạn hoàn thành phải sau ngày bắt đầu');return false}
    const next={...(goal||{id:crypto.randomUUID(),entries:[]}),name,target,start:values.start,deadline:values.deadline,source:values.source,initial:money(values.initial)};
    const list=readGoals();writeGoals(goal?list.map(item=>item.id===goal.id?next:item):list.concat(next));ctx.A.toast('Đã lưu mục tiêu');
  }});
}
async function contribute(id){
  const goal=readGoals().find(item=>item.id===id);if(!goal)return;
  await ctx.openSheet({title:'Góp / rút · '+goal.name,fields:[
    {name:'action',label:'Thao tác',type:'select',options:[{value:'add',label:'Góp thêm'},{value:'withdraw',label:'Rút bớt'}]},
    {name:'amount',label:'Số tiền (₫)',type:'money',required:true},
    {name:'date',label:'Ngày',type:'date',required:true,value:ctx.today()}
  ],onSubmit:values=>{
    const amount=Math.round(ctx.A.parseMoney(values.amount||'0'));
    if(amount<=0){ctx.A.toast('Nhập số tiền lớn hơn 0');return false}
    if(values.action==='withdraw'&&amount>savedAmount(goal,[])){ctx.A.toast('Số rút lớn hơn số đã tiết kiệm');return false}
    const entry={id:crypto.randomUUID(),date:values.date,amount:values.action==='withdraw'?-amount:amount};
    writeGoals(readGoals().map(item=>item.id===id?{...item,entries:item.entries.concat(entry)}:item));ctx.A.toast('Đã ghi nhận');
  }});
}
async function savingClick(event){
  const button=event.target.closest('button');if(!button)return;
  const {goalAdd,goalEdit,goalRemove,entryDel}=button.dataset;
  if(goalAdd)return contribute(goalAdd);
  if(goalEdit)return goalForm(goalEdit);
  if(goalRemove){if(await ctx.confirm('Xóa mục tiêu','Bạn có chắc muốn xóa mục tiêu tiết kiệm này?'))writeGoals(readGoals().filter(goal=>goal.id!==goalRemove));return}
  if(entryDel){const [goalId,entryId]=entryDel.split('|');if(await ctx.confirm('Xóa lần ghi nhận','Bạn có chắc muốn xóa lần góp/rút này?'))writeGoals(readGoals().map(goal=>goal.id===goalId?{...goal,entries:goal.entries.filter(entry=>entry.id!==entryId)}:goal))}
}

/* ---------- Tổng kết năm ---------- */
let yearShown=null,yearMonth=null,yearData=null;
const pad=value=>String(value).padStart(2,'0');
const monthName=key=>'Tháng '+key.slice(5)+'/'+key.slice(0,4);
function yearSummary(list,year,amountOf,categoryOf){
  const months=Array.from({length:12},(_,i)=>({key:year+'-'+pad(i+1),income:0,expense:0,count:0})),byCategory=new Map();
  list.forEach(t=>{
    const date=String(t.date||'');
    if(!date.startsWith(year+'-')||(t.type!=='income'&&t.type!=='expense'))return;
    const month=months[Number(date.slice(5,7))-1],amount=month?amountOf(t,t.type):0;
    if(!amount)return;
    month[t.type]+=amount;month.count++;
    if(t.type==='expense'){const id=categoryOf(t);byCategory.set(id,(byCategory.get(id)||0)+amount)}
  });
  const total=key=>months.reduce((sum,month)=>sum+month[key],0),income=total('income'),expense=total('expense');
  return {year,months,income,expense,balance:income-expense,active:months.filter(month=>month.count).length,
    categories:Array.from(byCategory,([id,spent])=>({id,spent})).sort((a,b)=>b.spent-a.spent)};
}
function yearReadout(key){
  const month=yearData.months.find(item=>item.key===key);
  if(!month.count)return '<strong>'+monthName(key)+'</strong><span>Chưa có thu chi</span>';
  const balance=month.income-month.expense;
  return '<strong>'+monthName(key)+'</strong><span><i class="in" aria-hidden="true"></i>Thu '+ctx.vnd(month.income)+'</span><span><i class="out" aria-hidden="true"></i>Chi '+ctx.vnd(month.expense)+'</span><span>'+(balance<0?'Chi vượt thu ':'Còn lại ')+ctx.vnd(Math.abs(balance))+'</span>';
}
function renderYear(){
  const host=$('#yearSummary');if(!host)return;
  const list=ctx.transactions(),current=Number(ctx.today().slice(0,4));
  const years=list.filter(t=>(t.type==='income'||t.type==='expense')&&/^\d{4}-/.test(t.date||'')).map(t=>Number(t.date.slice(0,4)));
  const first=Math.min(current,...years),last=Math.max(current,...years);
  const year=Math.max(first,Math.min(last,yearShown??current));
  const data=yearData=yearSummary(list,year,ctx.amountOf,ctx.categoryOf);
  $('#yearLabel').textContent='Năm '+year;
  $('#yearPrev').disabled=year<=first;$('#yearNext').disabled=year>=last;
  if(!data.active){host.innerHTML='<p class="note">Chưa có thu chi trong năm '+year+'.</p>';return}
  const rate=data.income?data.balance/data.income:null;
  const box=(label,value,note,tone)=>'<div class="year-tile'+(tone?' '+tone:'')+'"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></div>';
  const tiles=box(window.__ic('in')+'Tổng thu',ctx.vnd(data.income),year===current?'Lũy kế năm '+year:'Cả năm')+
    box(window.__ic('out')+'Tổng chi',ctx.vnd(data.expense),data.categories.length+' danh mục')+
    box(window.__ic('cash')+(data.balance<0?'Chi vượt thu':'Còn lại'),ctx.vnd(Math.abs(data.balance)),rate===null?'chưa có thu nhập':data.balance<0?'chi nhiều hơn thu':'bằng '+percent(rate)+' thu nhập',data.balance<0?'negative':'')+
    box(window.__ic('avg')+'Chi trung bình mỗi tháng',ctx.vnd(data.expense/data.active),'Tính trên '+data.active+' tháng có phát sinh');
  const used=data.months.filter(month=>month.count),picked=data.months.some(month=>month.key===yearMonth)?yearMonth:used[used.length-1].key;
  const max=Math.max(1,...data.months.flatMap(month=>[month.income,month.expense]));
  const height=value=>value?Math.max(2,value/max*100):0;
  const columns=data.months.map(month=>'<button type="button" class="year-col'+(month.key===picked?' active':'')+'" data-year-month="'+month.key+'" aria-pressed="'+(month.key===picked)+'" aria-label="'+monthName(month.key)+': thu '+ctx.vnd(month.income)+', chi '+ctx.vnd(month.expense)+'"><span class="year-bars"><i class="in" style="height:'+height(month.income)+'%"></i><i class="out" style="height:'+height(month.expense)+'%"></i></span><small>'+Number(month.key.slice(5))+'</small></button>').join('');
  let highlights='';
  if(used.length>1){
    const most=used.slice().sort((a,b)=>b.expense-a.expense)[0],best=used.slice().sort((a,b)=>(b.income-b.expense)-(a.income-a.expense))[0];
    highlights='<ul class="year-highlights">'+(most.expense?'<li>Chi nhiều nhất: <b>'+monthName(most.key).toLowerCase()+'</b> · '+ctx.vnd(most.expense)+'</li>':'')+(best.income>best.expense?'<li>Tiết kiệm nhiều nhất: <b>'+monthName(best.key).toLowerCase()+'</b> · '+ctx.vnd(best.income-best.expense)+'</li>':'')+'</ul>';
  }
  const plain=value=>ctx.vnd(value).replace(/\s?₫/,'');
  const rows=data.months.map(month=>{const balance=month.income-month.expense;return '<tr><th scope="row">'+month.key.slice(5)+'</th>'+(month.count?'<td>'+plain(month.income)+'</td><td>'+plain(month.expense)+'</td><td'+(balance<0?' class="negative"':'')+'>'+(balance<0?'−':'')+plain(Math.abs(balance))+'</td>':'<td>—</td><td>—</td><td>—</td>')+'</tr>'}).join('');
  const top=data.categories.slice(0,5),rest=data.categories.slice(5),restSpent=rest.reduce((sum,item)=>sum+item.spent,0);
  const categoryRow=(name,spent,color)=>'<li><div><span>'+esc(name)+'</span><b>'+ctx.vnd(spent)+' · '+percent(spent/data.expense)+'</b></div><div class="year-track"><i style="width:'+clamp(spent/data.expense*100)+'%'+(color?';background:'+color:'')+'"></i></div></li>';
  const categories=top.length?'<ol class="year-categories">'+top.map(item=>categoryRow(ctx.category(item.id)?.name||'Khác',item.spent)).join('')+(rest.length?categoryRow(rest.length+' danh mục còn lại',restSpent,'var(--muted)'):'')+'</ol>':'<p class="note">Chưa có khoản chi trong năm.</p>';
  const openTable=host.querySelector('.year-details')?.open;
  host.innerHTML='<div class="year-tiles">'+tiles+'</div>'+
    '<div class="year-grid"><div><h4>So sánh 12 tháng</h4><div class="year-legend"><span><i class="in"></i>Thu</span><span><i class="out"></i>Chi</span><small>Chạm vào cột để xem số</small></div>'+
    '<div class="year-chart" role="group" aria-label="Thu và chi theo tháng, năm '+year+'">'+columns+'</div><p class="year-readout" aria-live="polite">'+yearReadout(picked)+'</p>'+highlights+
    '<details class="year-details"'+(openTable?' open':'')+'><summary>Bảng số liệu 12 tháng (₫)</summary><table class="year-table"><thead><tr><th scope="col">Tháng</th><th scope="col">Thu</th><th scope="col">Chi</th><th scope="col">Còn lại</th></tr></thead><tbody>'+rows+'</tbody></table></details></div>'+
    '<div><h4>Danh mục chi nhiều nhất</h4>'+categories+'</div></div>';
}
function pickMonth(event){
  const column=event.target.closest('[data-year-month]');if(!column||column.dataset.yearMonth===yearMonth&&event.type!=='click')return;
  yearMonth=column.dataset.yearMonth;
  $('#yearSummary').querySelectorAll('[data-year-month]').forEach(item=>{const on=item===column;item.classList.toggle('active',on);item.setAttribute('aria-pressed',String(on))});
  $('#yearSummary .year-readout').innerHTML=yearReadout(yearMonth);
}
function shiftYear(delta){yearShown=Number($('#yearLabel').textContent.slice(4))+delta;yearMonth=null;renderYear()}

/* ---------- Khung tab ---------- */
function render(){
  if(!ctx)return;
  const data=budgetSnapshot();
  $('#manageLabel').textContent=data.range.label;
  $('#budgetTitle').textContent='Tiến độ chi tiêu';
  renderHud(data);renderCategories(data);renderSavings();renderYear();
}
function mount(context){
  ctx=context;
  $('#managePrev').onclick=()=>ctx.shift(-1);
  $('#manageNext').onclick=()=>ctx.shift(1);
  $('#budgetList').onclick=event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.budgetEdit)ctx.editLimit(button.dataset.budgetEdit);
    else if(button.dataset.budgetDel)ctx.deleteLimit(button.dataset.budgetDel,button.dataset.budgetScope);
  };
  $('#savingList').onclick=savingClick;
  $('#savingList').addEventListener('toggle',event=>{const id=event.target.dataset?.history;if(id)event.target.open?openHistory.add(id):openHistory.delete(id)},true);
  $('#addSavingGoal').onclick=()=>goalForm();
  $('#yearPrev').onclick=()=>shiftYear(-1);$('#yearNext').onclick=()=>shiftYear(1);
  $('#yearSummary').addEventListener('click',pickMonth);$('#yearSummary').addEventListener('pointerover',event=>{if(event.pointerType==='mouse')pickMonth(event)});
  /* Vẽ lại khi mở tab hoặc quay lại app, để tiến độ thời gian luôn đúng ngày */
  $('[data-main-tab="manage"]').addEventListener('click',()=>ctx.refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
}
window.__manage={mount,render,monthInfo,paceOf,savingPace,yearSummary,
  exportData:readGoals,
  importData:list=>localStorage.setItem(STORE,JSON.stringify(cleanGoals(list)))};
})();
