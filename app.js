
(()=>{'use strict';const KEY='so-dau-tu-v1';const types={gold:'Vàng',stock:'Cổ phiếu',saving:'Tiết kiệm',cash:'Tiền mặt',bank:'Tiền mặt',ewallet:'Tiền mặt',debt:'Nợ'};const colors={gold:'#c98500',stock:'#3987e5',saving:'#199e70',cash:'#9085e9',loan:'#d95926'};let items=[];let filter='all';let editing=null;const $=s=>document.querySelector(s);const fmt=n=>document.documentElement.classList.contains('hide-balances')?'••••':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(Number(n)||0)+' ₫';function parseLocaleNumber(value,kind){let s=String(value??'').trim().replace(/\s/g,'').replace(/[^\d.,+-]/g,'');if(!s)return 0;const comma=s.lastIndexOf(','),dot=s.lastIndexOf('.'),both=comma>=0&&dot>=0,decimalAt=both?Math.max(comma,dot):comma>=0?comma:kind==='qty'?dot:-1;let normalized;if(decimalAt>=0){const left=s.slice(0,decimalAt).replace(/[^\d]/g,''),right=s.slice(decimalAt+1).replace(/[^\d]/g,'');normalized=(left||'0')+(right?'.'+right:'')}else normalized=s.replace(/[^\d]/g,'');const n=Number(normalized);return Number.isFinite(n)?Math.max(0,n):0}function parseMoney(value){return parseLocaleNumber(value,'money')}function parseQty(value){return parseLocaleNumber(value,'qty')}function formatCanonicalMoney(value){const n=Math.max(0,Number(value)||0),parts=String(n).split('.');return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(Number(parts[0]))+(parts[1]?','+parts[1]:'')}function formatMoneyInput(value){const raw=String(value??'').trim(),comma=raw.lastIndexOf(','),dot=raw.lastIndexOf('.'),decimalAt=comma>=0?comma:(comma>=0&&dot>comma?dot:-1),amount=parseMoney(raw);if(!raw)return '';const fraction=decimalAt>=0?raw.slice(decimalAt+1).replace(/\D/g,''):'';return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(Math.trunc(amount))+(fraction?','+fraction:'')}function formatQtyInput(value){const raw=String(value??'').trim();if(!raw)return '';return String(parseQty(raw)).replace('.',',')}const num=x=>Math.max(0,Number(x)||0);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');items=Array.isArray(x)?x:[]}catch{items=[]}}function save(){localStorage.setItem(KEY,JSON.stringify(items));render()}function value(x){const ledger=window.__ledgerAPI;if(x.type==='debt'&&ledger)return ledger.debtBalance(x);if(['cash','bank','ewallet','saving'].includes(x.type)&&ledger)return ledger.walletBalance(x);switch(x.type){case'gold':return num(x.price)*num(x.qty)+num(x.fee);case'stock':return num(x.price)*num(x.qty);case'saving':case'cash':case'bank':case'ewallet':case'debt':return num(x.amount);default:return 0}}function maturity(x){if(!x.startDate||!num(x.term))return null;const d=new Date(x.startDate+'T12:00:00');d.setMonth(d.getMonth()+num(x.term));return d}function dateFmt(d){return d?new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'2-digit'}).format(d):'—'}function buyDetail(item,unit){
  const buys=window.__buys?.(item)||[],day=iso=>iso?dmy(iso):'—';
  const head=fmtNum(item.qty,6)+' '+unit+' · giá bình quân '+fmt(item.price)+'/'+unit;
  if(!buys.length)return head+' · ngày mua '+day(item.buyDate);
  return head+buys.map(buy=>'\nMua '+day(buy.date)+': '+fmtNum(buy.qty,6)+' '+unit+(buy.price===null?'':' × '+fmt(buy.price))).join('');
}
function dmy(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');return m?m[3]+'/'+m[2]+'/'+m[1].slice(2):(iso||'—')}function monthText(key){const m=/^(\d{4})-(\d{2})$/.exec(key||'');return m?m[2]+'/'+m[1]:(key||'—')}function fmtNum(value,digits=1){const n=Number(value)||0,limit=Math.pow(10,-digits)/2;return (Math.abs(n)<limit?0:n).toLocaleString('vi-VN',{maximumFractionDigits:digits})}function total(t){if(t==='loan')return window.__loanAPI?.totalOutstanding()||0;const group=t==='cash'?['cash','bank','ewallet']:[t];return items.filter(x=>group.includes(x.type)).reduce((sum,item)=>sum+value(item),0)}function rowName(x){return x.name||types[x.type]}function compact(n){return new Intl.NumberFormat('vi-VN',{notation:'compact',maximumFractionDigits:1}).format(n)}
function render(){
  const ledger=window.__ledgerAPI;
  const loans=window.__loanAPI;
  const goldQty=items.filter(item=>item.type==='gold').reduce((sum,item)=>sum+num(item.qty),0);
  const assets=items.filter(item=>item.type!=='debt');
  const loanTotal=loans?.totalOutstanding()||0;
  const assetTotal=assets.reduce((sum,item)=>sum+value(item),0)+loanTotal;
  const invested=total('gold')+total('stock');
  const liquid=total('saving')+total('cash');

  $('#goldAverage').textContent=goldQty?fmt(total('gold')/goldQty):'—';
  $('#total').textContent=fmt(assetTotal);
  $('#invested').textContent=fmt(invested);
  $('#liquid').textContent=fmt(liquid);
  $('#debtTotal').textContent=fmt(total('debt'));
  $('#loanTotal').textContent=fmt(loanTotal);
  const debtTotal=total('debt');
  $('#netWorth').textContent=fmt(assetTotal-debtTotal);

  const rows=(filter==='all'?items:items.filter(item=>filter==='cash'?['cash','bank','ewallet'].includes(item.type):item.type===filter))
    .filter(item=>!item.closed&&!(item.hidden&&['cash','bank','ewallet','saving'].includes(item.type)));
  $('#thead').innerHTML='<tr><th>Khoản mục</th><th>Thông tin</th><th class="num">Giá trị ghi nhận</th><th class="num">Tỷ trọng</th><th>Thao tác</th></tr>';
  $('#tbody').innerHTML=rows.length?rows.map(item=>{
    const amount=value(item);
    const share=item.type==='debt'||!assetTotal?0:amount/assetTotal*100;
    let detail='';
    if(['cash','bank','ewallet'].includes(item.type)){
      detail='Số dư ví'+(amount<0?' · Ví đang âm':'')+' · ngày ghi nhận '+dateFmt(item.asOf?new Date(item.asOf+'T12:00:00'):null);
    }else if(item.type==='gold'){
      detail=buyDetail(item,'lượng');
    }else if(item.type==='stock'){
      detail=buyDetail(item,'CP');
    }else if(item.type==='saving'){
      detail=fmtNum(item.rate,4)+'%/năm · '+(item.term||'—')+' tháng · gửi '+dateFmt(item.startDate?new Date(item.startDate+'T12:00:00'):null)+' · đáo hạn '+dateFmt(maturity(item))+' · dự kiến nhận '+fmt(amount*(1+num(item.rate)*num(item.term)/1200));
    }else if(item.type==='debt'){
      detail=(item.note||'Khoản nợ')+(item.dueDate?' · hạn trả '+dmy(item.dueDate)+(item.dueRepeat==='monthly'?' (hằng tháng)':''):'');
    }
    const amountClass=amount<0?'wallet-negative':'';
    const savingHtml=item.type==='saving'?savingDetail(item,amount):'';
    return '<tr'+(savingHtml?' class="saving-row"':'')+'><td><div class="name-cell"><span class="asset-ic t-'+esc(item.type)+'" aria-hidden="true">'+window.__ic(['bank','ewallet'].includes(item.type)?'cash':item.type)+'</span>'+esc(rowName(item))+'</div><div class="secondary">'+types[item.type]+'</div></td><td>'+(savingHtml||esc(detail).replace(/ · (?=ngày|Ví)/g,'\n'))+'</td><td class="num '+amountClass+'">'+fmt(amount)+'</td><td class="num">'+(item.type==='debt'?'<span class="pill">Nợ phải trả</span>':'<span class="weight">'+fmtNum(share)+'%</span>')+'</td><td><span class="row-actions"><button class="btn icon-act" data-edit="'+esc(item.id)+'" aria-label="Sửa '+esc(rowName(item))+'">'+window.__ic('edit')+'</button><button class="del icon-act" data-delete="'+esc(item.id)+'" aria-label="Xóa '+esc(rowName(item))+'">'+window.__ic('trash')+'</button></span></td></tr>';
  }).join(''):'<tr><td colspan="5" class="empty">Chưa có khoản nào. Chọn “Thêm khoản” để bắt đầu.</td></tr>';

  const groups=[
    {key:'gold',label:'Vàng',color:colors.gold,value:total('gold')},
    {key:'stock',label:'Cổ phiếu',color:colors.stock,value:total('stock')},
    {key:'saving',label:'Tiết kiệm',color:colors.saving,value:total('saving')},
    {key:'cash',label:'Khả dụng',color:colors.cash,value:total('cash')},
    {key:'loan',label:'Cho vay',color:colors.loan,value:loanTotal}
  ];
  window.__renderDue?.();
  window.__hud?.investment({total:assetTotal,debt:debtTotal,groups,fmt});

  const debts=items.filter(item=>item.type==='debt');
  $('#debtBreakdown').innerHTML=debts.length?debts.map(debt=>'<div class="liability"><span>'+esc(rowName(debt))+'</span><strong>'+fmt(value(debt))+'</strong></div>').join(''):'<div class="note">Chưa ghi nhận khoản nợ nào.</div>';
}
/* Chỉ hiển thị: số dự kiến nhận và ngày đáo hạn dùng đúng công thức cũ */
function savingDetail(item,amount){
  const due=maturity(item),start=item.startDate?new Date(item.startDate+'T12:00:00'):null;
  const fact=(label,text)=>'<span class="saving-fact"><small>'+label+'</small><b>'+esc(text)+'</b></span>';
  let progress='';
  if(start&&due){
    const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000,now=day(new Date()),total=Math.max(1,day(due)-day(start)),left=day(due)-now;
    const ratio=Math.max(0,Math.min(100,(now-day(start))/total*100));
    const text=item.matured?'Đã ghi nhận đáo hạn':left>0?'Còn '+left+' ngày':left===0?'Đáo hạn hôm nay':'Đã đáo hạn '+(-left)+' ngày';
    const tone=item.matured?'':left<=0?' late':left<=30?' soon':'';
    progress='<div class="saving-progress'+tone+'"><div class="saving-bar" role="progressbar" aria-label="Thời gian đã gửi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(ratio)+'"><i style="width:'+ratio+'%"></i></div><span>'+text+'</span></div>';
  }
  return '<div class="saving-info"><div class="saving-facts">'+fact('Lãi suất',fmtNum(item.rate,4)+'%/năm')+fact('Kỳ hạn',(item.term||'—')+' tháng')+fact('Đáo hạn',dateFmt(due))+'</div>'+progress+'<div class="saving-sub"><div>Ngày gửi: <span class="num">'+dateFmt(start)+'</span></div><div>Dự kiến nhận: <span class="num">'+fmt(amount*(1+num(item.rate)*num(item.term)/1200))+'</span></div></div></div>';
}
const specs={gold:[['name','Loại vàng / tên khoản','text','Vàng nhẫn 9999'],['buyDate','Ngày mua','date',''],['price','Giá mua (₫/lượng)','number','0'],['qty','Khối lượng (lượng)','number','0'],['fee','Thuế, phí (₫)','number','0']],stock:[['name','Tên cổ phiếu / mã','text','VD: FPT'],['buyDate','Ngày mua','date',''],['price','Giá mua (₫/cổ phiếu)','number','0'],['qty','Số lượng (cổ phiếu)','number','0']],saving:[['name','Tên sổ tiết kiệm','text','VD: Tiết kiệm kỳ hạn 12 tháng'],['amount','Tiền gốc (₫)','number','0'],['rate','Lãi suất (%/năm)','number','0'],['term','Kỳ hạn (tháng)','number','12'],['startDate','Ngày gửi / bắt đầu','date','']],cash:[['amount','Số dư đầu kỳ (₫)','number','0'],['name','Tên ví','text','Ví tiền mặt'],['asOf','Ngày ghi nhận','date','']],bank:[['amount','Số dư đầu kỳ (₫)','number','0'],['name','Tên ví','text','Tài khoản ngân hàng']],ewallet:[['amount','Số dư đầu kỳ (₫)','number','0'],['name','Tên ví','text','Ví điện tử']],debt:[['amount','Số nợ (₫)','number','0'],['name','Tên khoản nợ','text','VD: Vay mua nhà'],['dueDate','Hạn trả (không bắt buộc)','date',''],['dueRepeat','Nhắc lại','select',[['','Một lần'],['monthly','Hằng tháng']]],['note','Ghi chú','text','']]};function buildFields(data={}){const moneyKeys=['price','fee','amount'];$('#fields').innerHTML=`<div class="form-grid">${specs[$('#type').value].map(([key,label,type,placeholder])=>{const numeric=type==='number',money=moneyKeys.includes(key),value=numeric?(money?formatCanonicalMoney(data[key]):(data[key]===undefined?'':String(data[key]).replace('.',','))):(data[key]??'');if(key==='amount'&&$('#type').value==='debt'&&editing)label='Dư nợ hiện tại (₫)';if(type==='select')return `<div class="field"><label for="f-${key}">${label}</label><select id="f-${key}">${placeholder.map(([option,text])=>`<option value="${option}" ${option===value?'selected':''}>${text}</option>`).join('')}</select></div>`;return `<div class="field ${key==='note'?'full':''}"><label for="f-${key}">${label}</label><input id="f-${key}" type="${numeric?'text':type}" ${numeric?'inputmode="decimal" data-number="true"':''} ${money?'data-money="true"':''} ${key==='qty'?'data-qty="true"':''} placeholder="${placeholder}" value="${esc(value)}"></div>`}).join('')}</div>`}function openForm(id=null){const item=id?items.find(x=>x.id===id):null;editing=item?.id||null;$('#modal').dataset.assetId=editing||'';$('#formTitle').textContent=editing?'Sửa khoản':'Thêm khoản';$('#type').disabled=!!editing;$('#type').value=item?.type||'gold';buildFields(item?.type==='debt'?{...item,amount:Math.max(0,value(item))}:item||{});$('#modal').classList.add('open')}function close(){$('#modal').classList.remove('open');$('#modal').dataset.assetId='';editing=null;$('#type').disabled=false}$('#addBtn').onclick=()=>openForm();$('#closeBtn').onclick=$('#cancelBtn').onclick=close;$('#type').onchange=()=>buildFields();$('#saveBtn').onclick=()=>{const type=$('#type').value,data={};for(const [key] of specs[type]){const el=$(`#f-${key}`);data[key]=el.dataset.money!==undefined?Math.round(parseMoney(el.value)):el.type==='date'?el.value:el.dataset.number!==undefined?parseQty(el.value):el.value.trim()}const previous=editing?items.find(x=>x.id===editing):null,item={...(previous||{}),id:editing||crypto.randomUUID(),type,...data};if(type==='gold'&&!data.name)item.name='Vàng';if(type==='stock'&&!data.name){toast('Vui lòng nhập tên cổ phiếu');return}if(type==='saving'&&!data.name)item.name='Sổ tiết kiệm';if(type==='cash'&&!data.name)item.name='Ví tiền mặt';if(type==='bank'||type==='ewallet')item.openingBalance=previous?.openingBalance??data.amount;if(['cash','bank','ewallet','saving'].includes(type)&&!previous)item.openingBalance=data.amount;if(type==='debt'){if(previous){const current=value(previous),opening=Number(previous.openingBalance??previous.amount)||0;item.openingBalance=data.amount===Math.round(Math.max(0,current))?opening:data.amount+(opening-current);item.amount=item.openingBalance}else item.openingBalance=data.amount;item.dueRepeat=data.dueDate?data.dueRepeat:'';item.dueDay=data.dueDate?(previous&&previous.dueDate===data.dueDate&&previous.dueDay?previous.dueDay:Number(data.dueDate.slice(8))):null}if(type==='debt'&&!data.name)item.name='Khoản nợ';if(editing)items=items.map(x=>x.id===editing?item:x);else items.push(item);save();close();toast('Đã lưu khoản mục')};$('#tabs').onclick=e=>{const b=e.target.closest('[data-type]');if(!b)return;filter=b.dataset.type;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));render()};$('#tbody').onclick=async event=>{const remove=event.target.closest('[data-delete]')?.dataset.delete;if(remove){const asset=items.find(item=>item.id===remove);if(!asset)return;const walletId='asset:'+remove,isWallet=['cash','bank','ewallet','saving'].includes(asset.type),linked=isWallet&&transactions.some(transaction=>transaction.walletId===walletId||transaction.fromWallet===walletId||transaction.toWallet===walletId);if(linked){toast('Không thể xóa ví đang có giao dịch. Hãy ẩn ví trong Cài đặt.');return}if(!await window.__ui?.confirmAction('Xóa khoản mục','Bạn có chắc muốn xóa “'+rowName(asset)+'”?'))return;items=items.filter(item=>item.id!==remove);save();toast('Đã xóa khoản mục');return}const id=event.target.closest('[data-edit]')?.dataset.edit;if(id)openForm(id)};let toastTimer;function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),1900)}$('#today').textContent=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'2-digit'}).format(new Date());load();render();
const TX_KEY='thu-chi-v1';
const incomeCats=['Lương','Thưởng','Kinh doanh/làm thêm','Lãi tiết kiệm','Cổ tức','Khác'];
const expenseCats=['Ăn uống','Tiền nhà','Nhà ở','Đi lại','Hóa đơn điện, nước, phí dịch vụ','Hóa đơn (điện, nước, net)','Góp quỹ','Mua sắm','Sức khỏe','Giáo dục','Giải trí','Quà tặng/hiếu hỉ','Trả nợ','Khác'];
function localISODate(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function weekKeyForDate(value){const d=new Date((value||localISODate())+'T12:00:00'),offset=(d.getDay()+6)%7;d.setDate(d.getDate()-offset);const thursday=new Date(d);thursday.setDate(thursday.getDate()+3);const year=thursday.getFullYear(),jan4=new Date(year,0,4),janMonday=new Date(jan4);janMonday.setDate(jan4.getDate()-((jan4.getDay()+6)%7));const week=Math.floor((d-janMonday)/604800000)+1;return year+'-W'+String(week).padStart(2,'0')}
function weekStartFromKey(key){const m=/^(\d{4})-W(\d{2})$/.exec(key),year=Number(m?.[1]||new Date().getFullYear()),week=Number(m?.[2]||1),jan4=new Date(year,0,4);jan4.setDate(jan4.getDate()-((jan4.getDay()+6)%7)+(week-1)*7);return jan4}
function weekLabel(key){const start=weekStartFromKey(key),end=new Date(start);end.setDate(start.getDate()+6);const f=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');return 'Tuần '+key.slice(-2)+' · '+f(start)+' – '+f(end)+'/'+String(end.getFullYear()).slice(-2)}
let transactions=[];let txMonth=weekKeyForDate(localISODate());let editingTx=null;
function loadTransactions(){const raw=localStorage.getItem(TX_KEY)||'[]';const backupKey='thu-chi-v1-backup-before-week-edit';if(raw!=='[]'&&!localStorage.getItem(backupKey))localStorage.setItem(backupKey,raw);try{const v=JSON.parse(raw);transactions=Array.isArray(v)?v:[]}catch{transactions=[]}}
function saveTransactions(){localStorage.setItem(TX_KEY,JSON.stringify(transactions));renderTransactions()}
function monthMove(delta){const d=weekStartFromKey(txMonth);d.setDate(d.getDate()+delta*7);txMonth=weekKeyForDate(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));renderTransactions()}function categoriesFor(type){return type==='income'?incomeCats:expenseCats}
function renderCategoryOptions(select,type,selected){const categoryAPI=window.__categoryAPI;if(categoryAPI){const kind=type==='income'?'income':'expense',records=categoryAPI.records().filter(record=>record.type===kind&&!record.hidden);select.innerHTML=records.map(record=>'<option value="'+esc(record.id)+'">'+esc(record.name)+'</option>').join('');const record=records.find(item=>item.id===selected||item.name===selected);if(record)select.value=record.id;else if(records[0])select.value=records[0].id;return}const known=categoriesFor(type),extra=transactions.filter(t=>t.type===type&&!known.includes(t.category)).map(t=>t.category).filter((v,i,a)=>v&&a.indexOf(v)===i);select.innerHTML=known.concat(extra).map(category=>'<option value="'+esc(category)+'">'+esc(category)+'</option>').join('');if(selected&&![...select.options].some(option=>option.value===selected)){const option=document.createElement('option');option.value=selected;option.textContent=selected;select.append(option)}if(selected)select.value=selected}
function transactionAccount(t){const find=id=>items.find(x=>'asset:'+x.id===id),label=id=>{const x=find(id);return x?(x.name||types[x.type]):''};if(t.type==='credit')return label('asset:'+t.debtId)||'—';if(t.type==='transfer')return [label(t.fromWallet),label(t.toWallet)].filter(Boolean).join(' → ')||'—';return label(t.walletId)||'—'}function renderTransactions(){
  const report=window.__reportPeriod;
  const range=report?.range()||{start:weekStartFromKey(txMonth).toISOString().slice(0,10),end:new Date(weekStartFromKey(txMonth).getTime()+6*86400000).toISOString().slice(0,10),label:weekLabel(txMonth),mode:'week'};
  const periodTransactions=transactions.filter(transaction=>(transaction.date||'')>=range.start&&(transaction.date||'')<=range.end);
  const cashflowAmount=(transaction,type)=>window.__loanAPI?.cashflowAmount(transaction,type)??num(transaction.amount);
  const income=periodTransactions.filter(transaction=>transaction.type==='income').reduce((sum,transaction)=>sum+cashflowAmount(transaction,'income'),0);
  const expense=periodTransactions.filter(transaction=>transaction.type==='expense').reduce((sum,transaction)=>sum+cashflowAmount(transaction,'expense'),0);
  const balance=income-expense;
  $('#incomeTotal').textContent=fmt(income); $('#expenseTotal').textContent=fmt(expense); $('#balanceTotal').textContent=fmt(balance);
  $('#balanceTotal').className='value board-hero '+(balance<0?'expense':'income'); $('#savingRate').textContent=income?fmtNum(balance/income*100)+'%':'—';
  $('#monthLabel').textContent=range.label;
  window.__hud?.cashflow({range,today:localISODate(),income,expense,transactions,periodTransactions,amountOf:cashflowAmount,nameOf:t=>window.__categoryAPI?.nameFor(t)||t.category||'Khác',fmt});
  const selectedCategory=$('#categoryFilter').value;
  const nameOf=t=>window.__categoryAPI?.nameFor(t)||t.category||'Khác';
  const idOf=t=>window.__categoryAPI?.idForTransaction(t)||t.categoryId||t.category||'';
  const allCategories=Array.from(new Map(transactions.filter(t=>t.category).map(t=>[idOf(t),{id:idOf(t),name:nameOf(t)}])).values()).sort((a,b)=>a.name.localeCompare(b.name,'vi'));
  $('#categoryFilter').innerHTML='<option value="">Tất cả danh mục</option>'+allCategories.map(category=>'<option value="'+esc(category.id)+'">'+esc(category.name)+'</option>').join(''); $('#categoryFilter').value=selectedCategory;
  const walletSelect=$('#transactionWallet'),selectedWallet=walletSelect?.value;
  if(walletSelect){const wallets=items.filter(x=>['cash','bank','ewallet','saving'].includes(x.type));walletSelect.innerHTML='<option value="">Tất cả ví</option>'+wallets.map(x=>'<option value="asset:'+esc(x.id)+'">'+esc(x.name||types[x.type])+'</option>').join('');walletSelect.value=selectedWallet||''}
  const query=($('#transactionSearch')?.value||'').trim().toLocaleLowerCase('vi'); const minimum=($('#transactionMin')?.value||'').trim()?parseMoney($('#transactionMin').value):null; const maximum=($('#transactionMax')?.value||'').trim()?parseMoney($('#transactionMax').value):null;
  const rows=periodTransactions.filter(t=>!selectedCategory||idOf(t)===selectedCategory).filter(t=>{const wallet=$('#transactionWallet')?.value||'';return !wallet||t.walletId===wallet||t.fromWallet===wallet||t.toWallet===wallet}).filter(t=>{const text=[t.note,nameOf(t),transactionAccount(t)].join(' ').toLocaleLowerCase('vi');return !query||text.includes(query)}).filter(t=>minimum===null||Math.abs(Number(t.amount)||0)>=minimum).filter(t=>maximum===null||Math.abs(Number(t.amount)||0)<=maximum).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  updateFilterBar();
  const filtering=!!(selectedCategory||query||minimum!==null||maximum!==null||$('#transactionWallet')?.value);const renderTxRow=transaction=>{let label=transaction.type==='transfer'?'Chuyển':transaction.type==='income'?'Thu':transaction.type==='expense'?'Chi':transaction.type==='credit'?'Mua trả sau':transaction.type==='adjust'?'Điều chỉnh':transaction.type==='invest'?'Đầu tư':'Mua/bán';let badgeClass=transaction.type==='expense'||transaction.type==='credit'?'out':'';if(transaction.kind==='lend'){label='🔒 Cho vay';badgeClass+=' loan-badge'}if(transaction.kind==='repay'){label='🔒 Thu hồi';badgeClass+=' loan-badge'}const locked=['lend','repay'].includes(transaction.kind),systemLocked=['adjust','invest','trade'].includes(transaction.kind);const actions=locked?'<button class="btn" data-open-loan="'+esc(transaction.loanId||'')+'">Mở khoản vay</button>':systemLocked?'<span class="small">🔒 Sổ cái</span>':'<button class="btn" data-tx-edit="'+esc(transaction.id)+'">Sửa</button> <button class="del" data-tx-delete="'+esc(transaction.id)+'" aria-label="Xóa giao dịch">×</button>';const amount=Number(transaction.amount)||0,sign=transaction.type==='credit'?'＋nợ ':transaction.type==='transfer'?'↔ ':transaction.type==='income'?'+':transaction.type==='adjust'?(amount<0?'−':'+'):transaction.type==='invest'?'−':transaction.type==='trade'?(transaction.side==='sell'?'+':'−'):'−';return '<tr><td data-label="Ngày">'+esc(dmy(transaction.date))+'</td><td data-label="Loại"><span class="type-chip '+badgeClass+'">'+label+'</span></td><td data-label="Danh mục">'+esc(nameOf(transaction))+'</td><td data-label="Tài khoản">'+esc(transactionAccount(transaction))+'</td><td data-label="Ghi chú">'+esc(transaction.note||'—')+'</td><td data-label="Số tiền" class="num">'+sign+fmt(Math.abs(amount))+'</td><td data-label="Thao tác">'+actions+'</td></tr>'};
  $('#transactionsBody').innerHTML=rows.length?groupedTransactionsHtml(rows,renderTxRow,filtering):'<tr><td colspan="7" class="empty">Kỳ này chưa có giao dịch phù hợp.</td></tr>';
}
const FILTER_IDS=['categoryFilter','transactionWallet','transactionSearch','transactionMin','transactionMax'];
function updateFilterBar(){
  const toggle=$('#filterToggle');if(!toggle)return;
  const count=FILTER_IDS.filter(id=>($('#'+id)?.value||'').trim()).length,open=!$('#transactionFilters').hidden;
  toggle.textContent='Bộ lọc'+(count?' ('+count+')':'')+(open?' ▴':' ▾');
  toggle.classList.toggle('active',count>0);toggle.setAttribute('aria-expanded',String(open));
  $('#filterClear').hidden=!count;
}
$('#filterToggle').onclick=()=>{const panel=$('#transactionFilters');panel.hidden=!panel.hidden;updateFilterBar()};
$('#filterClear').onclick=()=>{FILTER_IDS.forEach(id=>$('#'+id).value='');renderTransactions()};
function openTxDays(){return window.__openTxDays||(window.__openTxDays=new Set())}
function dayLabel(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return iso||'Không rõ ngày';const d=new Date(+m[1],+m[2]-1,+m[3]);return ['CN','T2','T3','T4','T5','T6','T7'][d.getDay()]+', '+m[3]+'/'+m[2]+'/'+m[1].slice(2)}
function groupedTransactionsHtml(rows,renderRow,expandAll){
  const days=new Map();rows.forEach(t=>{const k=t.date||'';if(!days.has(k))days.set(k,[]);days.get(k).push(t)});
  let html='<tr class="day-tools"><td colspan="7"><button class="btn" data-day-all="open">Mở tất cả</button> <button class="btn" data-day-all="close">Thu gọn</button></td></tr>';
  days.forEach((list,day)=>{
    const open=expandAll||openTxDays().has(day);let income=0,expense=0;
    list.forEach(t=>{const v=Math.abs(Number(t.amount)||0);if(t.type==='income')income+=v;else if(t.type==='expense')expense+=v});
    html+='<tr class="day-head'+(open?' open':'')+'" data-day-toggle="'+esc(day)+'" role="button" tabindex="0" aria-expanded="'+open+'"><td colspan="7"><span class="day-arrow">'+(open?'▾':'▸')+'</span> <strong>'+esc(dayLabel(day))+'</strong> <span class="day-count">· '+list.length+' giao dịch</span><span class="day-sum">'+(income?'<em class="in">+'+fmt(income)+'</em>':'')+(expense?'<em class="out">−'+fmt(expense)+'</em>':'')+'</span></td></tr>';
    if(open)html+=list.map(renderRow).join('');
  });
  return html}
$('#transactionsBody').addEventListener('click',e=>{
  const all=e.target.closest('[data-day-all]');
  if(all){if(all.dataset.dayAll==='open'){document.querySelectorAll('#transactionsBody [data-day-toggle]').forEach(r=>openTxDays().add(r.dataset.dayToggle))}else openTxDays().clear();renderTransactions();return}
  const head=e.target.closest('[data-day-toggle]');
  if(head){const k=head.dataset.dayToggle;openTxDays().has(k)?openTxDays().delete(k):openTxDays().add(k);renderTransactions()}});
$('#transactionsBody').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-day-toggle]')){e.preventDefault();e.target.click()}});
function openTransaction(t){editingTx=t?t.id:null;window.__editingTxId=editingTx;$('#transactionTitle').textContent=t?'Sửa giao dịch':'Thêm giao dịch';$('#txDate').value=t?.date||localISODate();$('#txType').value=t?.type||'expense';renderCategoryOptions($('#txCategory'),$('#txType').value,t?.categoryId||t?.category||categoriesFor($('#txType').value)[0]);$('#txAmount').value=t?.amount??'';$('#txNote').value=t?.note||'';{const p=$('#txPrincipal');if(p&&!t)p.value='';if(!t){['txLoanName','txLoanDue','txRecoverPrincipal'].forEach(id=>{const e=$('#'+id);if(e)e.value=''});const r=$('#txLoanRate');if(r)r.value='0'}}$('#txType').dispatchEvent(new Event('change'));$('#transactionModal').classList.add('open')}
function closeTransaction(){$('#transactionModal').classList.remove('open');editingTx=null;window.__editingTxId=null}

$('#addTransaction').onclick=()=>openTransaction();$('#closeTransaction').onclick=$('#cancelTransaction').onclick=closeTransaction;
$('#categoryFilter').onchange=renderTransactions;$('#prevMonth').onclick=()=>monthMove(-1);$('#nextMonth').onclick=()=>monthMove(1);['transactionWallet','transactionSearch','transactionMin','transactionMax'].forEach(id=>{const el=$('#'+id);if(el){el.addEventListener('input',renderTransactions);el.addEventListener('change',renderTransactions)}});
document.querySelectorAll('[data-main-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-main-tab]').forEach(x=>x.classList.toggle('active',x===b));['investment','cashflow','manage'].forEach(view=>$('#'+view+'View').hidden=view!==b.dataset.mainTab)});
loadTransactions();renderTransactions();window.__sodautu={dmy,monthText,fmtNum,getItems:()=>items,setItems:v=>{items=v;save()},updateItems:fn=>{items=fn(items);save()},getTransactions:()=>transactions,setTransactions:v=>{transactions=v;saveTransactions()},renderTransactions,getMonth:()=>txMonth,setWeek:key=>{txMonth=key},getWeek:weekKeyForDate,renderInvestment:render,openAssetEditor:openForm,toast,fmt,num,esc,parseMoney,parseQty,formatCanonicalMoney,formatMoneyInput,formatQtyInput,investmentKey:KEY,transactionKey:TX_KEY};})();
