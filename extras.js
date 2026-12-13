(function(){
const A=window.__sodautu;if(!A)return;
const K={cats:'thu-chi-categories-v1',budgets:'thu-chi-budgets-v1',goals:'so-dau-tu-goals-v1',targets:'so-dau-tu-targets-v1',snaps:'so-dau-tu-snapshots-v1',trades:'so-dau-tu-trades-v1',categoryMeta:'thu-chi-category-meta-v1',pin:'so-dau-tu-pin-v1',dark:'so-dau-tu-dark-v1',hide:'so-dau-tu-hide-balances-v1'};
const read=(k,d)=>{try{const x=JSON.parse(localStorage.getItem(k));return x??d}catch{return d}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
backupBeforeLoanMigration();
function backupBeforeUxMigration(){const key='backup-before-mobile-experience';if(localStorage.getItem(key))return;const snapshot={};for(let index=0;index<localStorage.length;index++){const storageKey=localStorage.key(index);snapshot[storageKey]=localStorage.getItem(storageKey)}localStorage.setItem(key,JSON.stringify(snapshot))}
backupBeforeUxMigration();
function backupBeforeReportMigration(){
  const key='backup-before-report-periods';
  if(localStorage.getItem(key))return;
  const snapshot={};
  for(let index=0;index<localStorage.length;index++){
    const storageKey=localStorage.key(index);
    snapshot[storageKey]=localStorage.getItem(storageKey);
  }
  localStorage.setItem(key,JSON.stringify(snapshot));
}
backupBeforeReportMigration();
let cat=read(K.cats,{income:['Lương','Thưởng','Kinh doanh/làm thêm','Lãi tiết kiệm','Cổ tức','Khác'],expense:['Ăn uống','Tiền nhà','Nhà ở','Đi lại','Hóa đơn điện, nước, phí dịch vụ','Hóa đơn (điện, nước, net)','Góp quỹ','Mua sắm','Sức khỏe','Giáo dục','Giải trí','Quà tặng/hiếu hỉ','Trả nợ','Khác']});let categoriesChanged=false;const oldLoanCategory='Hóa đơn điện, nước, phí dịch vụ',loanCategory='Cho vay',oldLoanIndex=cat.expense.indexOf(oldLoanCategory);if(oldLoanIndex>=0){cat.expense.splice(oldLoanIndex,1);if(!cat.expense.includes(loanCategory))cat.expense.splice(oldLoanIndex,0,loanCategory);categoriesChanged=true}const expenseDefaults=['Tiền nhà','Cho vay','Góp quỹ'];expenseDefaults.forEach(c=>{if(!cat.expense.includes(c)){cat.expense.push(c);categoriesChanged=true}});const loanRepaymentIncome='Nhận hoàn trả tiền cho vay',mergedRecoveryIdx=cat.income.indexOf(loanRepaymentIncome);if(mergedRecoveryIdx>=0){cat.income.splice(mergedRecoveryIdx,1);categoriesChanged=true}if(!cat.income.includes('Thu hồi nợ')){cat.income.push('Thu hồi nợ');categoriesChanged=true}['income','expense'].forEach(type=>{const list=cat[type],at=list.indexOf('Khác');if(at>=0&&at!==list.length-1){list.splice(at,1);list.push('Khác');categoriesChanged=true}});if(categoriesChanged)write(K.cats,cat);
let categoryMeta=read(K.categoryMeta,{}),budgets=read(K.budgets,{}),goals=read(K.goals,[]),targets=read(K.targets,{}),snaps=read(K.snaps,[]),trades=read(K.trades,[]);
const LOAN_KEY='so-dau-tu-loans-v1';
let loans=read(LOAN_KEY,[]);
if(!Array.isArray(loans))loans=[];
const CATEGORY_KEY='thu-chi-category-records-v1';
let categoryRecords=read(CATEGORY_KEY,[]);if(!Array.isArray(categoryRecords))categoryRecords=[];
const categorySlug=(type,name)=>type+'-'+String(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const categoryMap=new Map(categoryRecords.map(record=>[record.id,record]));
const categoryByName=(type,name)=>categoryRecords.find(record=>record.type===type&&record.name===name);
function ensureCategory(type,name){let record=categoryByName(type,name);if(!record){const id=categorySlug(type,name);record=categoryMap.get(id)||{id,name,type,icon:categoryMeta[name]?.icon||'',color:categoryMeta[name]?.color||'',hidden:false};record.name=name;record.type=type;record.hidden=!!record.hidden;categoryMap.set(id,record);categoryRecords=Array.from(categoryMap.values())}return record}
function categoryType(transaction){return transaction.type==='income'?'income':'expense'}
function migrateReportCategories(){
  if(localStorage.getItem('so-dau-tu-report-categories-v1')==='done')return;
  const transactions=A.getTransactions();
  ['income','expense'].forEach(type=>cat[type].forEach(name=>ensureCategory(type,name==='Nhà ở'?'Tiền nhà':name)));
  const mergedBudget={};
  Object.entries(budgets).forEach(([month,limits])=>{
    const next={};
    Object.entries(limits||{}).forEach(([key,amount])=>{const oldRecord=categoryRecords.find(record=>record.id===key),name=oldRecord?.name||key,target=name==='Nhà ở'?'Tiền nhà':name,record=ensureCategory('expense',target);next[record.id]=(Number(next[record.id])||0)+(Number(amount)||0)});
    mergedBudget[month]=next;
  });
  const mergedDefaults={};
  const oldDefaults=read('thu-chi-default-budgets-v1',{});
  Object.entries(oldDefaults).forEach(([key,amount])=>{const oldRecord=categoryRecords.find(record=>record.id===key),name=oldRecord?.name||key,record=ensureCategory('expense',name==='Nhà ở'?'Tiền nhà':name);mergedDefaults[record.id]=(Number(mergedDefaults[record.id])||0)+(Number(amount)||0)});
  transactions.forEach(transaction=>{
    if(!transaction.category)return;
    const type=categoryType(transaction),oldRecord=categoryRecords.find(record=>record.id===transaction.categoryId),name=oldRecord?.name||transaction.category,target=name==='Nhà ở'?'Tiền nhà':name;
    const record=ensureCategory(type,target);transaction.categoryId=record.id;transaction.category=record.name;
  });
  ['income','expense'].forEach(type=>{cat[type]=Array.from(new Set((cat[type]||[]).map(name=>name==='Nhà ở'?'Tiền nhà':name)))});
  const legacyHousing=categoryRecords.find(record=>record.type==='expense'&&record.name==='Nhà ở');
  const rentCategory=categoryRecords.find(record=>record.type==='expense'&&record.name==='Tiền nhà');
  if(legacyHousing){legacyHousing.hidden=true;if(rentCategory){rentCategory.icon=rentCategory.icon||legacyHousing.icon||categoryMeta['Nhà ở']?.icon||'';rentCategory.color=rentCategory.color||legacyHousing.color||categoryMeta['Nhà ở']?.color||''}} 
  write(K.cats,cat);write(K.budgets,mergedBudget);write('thu-chi-default-budgets-v1',mergedDefaults);write(CATEGORY_KEY,categoryRecords);A.setTransactions(transactions);
  localStorage.setItem('so-dau-tu-report-categories-v1','done');
}
migrateReportCategories();
/* Gộp "Nhận hoàn trả tiền cho vay" vào "Thu hồi nợ", đảm bảo có danh mục Cho vay / Thu hồi nợ và để "Khác" luôn nằm cuối */
function mergeRecoveryCategories(){
  const before=categoryRecords.length,oldName='Nhận hoàn trả tiền cho vay',newName='Thu hồi nợ';
  const target=ensureCategory('income',newName);ensureCategory('expense','Cho vay');
  let dirty=categoryRecords.length!==before;
  const old=categoryRecords.find(record=>record.type==='income'&&record.name===oldName);
  if(old){
    target.icon=target.icon||old.icon||'';target.color=target.color||old.color||'';
    categoryMap.delete(old.id);categoryRecords=Array.from(categoryMap.values());dirty=true;
  }
  if(localStorage.getItem('so-dau-tu-merge-recovery-cat-v1')!=='done'){
    const list=A.getTransactions();let changed=false;
    list.forEach(transaction=>{if(transaction.type==='income'&&(transaction.category===oldName||(old&&transaction.categoryId===old.id))){transaction.category=newName;transaction.categoryId=target.id;changed=true}});
    if(changed)A.setTransactions(list);
    localStorage.setItem('so-dau-tu-merge-recovery-cat-v1','done');
  }
  const ordered=categoryRecords.filter(record=>record.name!=='Khác').concat(categoryRecords.filter(record=>record.name==='Khác'));
  if(ordered.some((record,index)=>record!==categoryRecords[index])){categoryRecords=ordered;categoryMap.clear();ordered.forEach(record=>categoryMap.set(record.id,record));dirty=true}
  if(dirty)write(CATEGORY_KEY,categoryRecords);
}
mergeRecoveryCategories();
if(oldLoanIndex>=0&&categoryMeta[oldLoanCategory]){if(!categoryMeta[loanCategory])categoryMeta[loanCategory]=categoryMeta[oldLoanCategory];delete categoryMeta[oldLoanCategory];write(K.categoryMeta,categoryMeta)}
const $=selector=>document.querySelector(selector);
const today=()=>{const date=new Date();return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')};
const period=()=>A.getMonth?A.getMonth():A.getWeek?A.getWeek(today()):today();
const vnd=amount=>document.documentElement.classList.contains('hide-balances')?'••••':A.fmt(amount);
const types={gold:'Vàng',stock:'Cổ phiếu',saving:'Tiết kiệm',cash:'Tiền mặt',bank:'Ngân hàng',ewallet:'Ví điện tử',debt:'Nợ'};
const reportStorageKey='so-dau-tu-report-period-v1';
const dateKey=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
const initialReport=read(reportStorageKey,null);
let reportState=initialReport&&['week','month'].includes(initialReport.mode)&&/^\d{4}-\d{2}-\d{2}$/.test(initialReport.anchor)?initialReport:{mode:'month',anchor:today().slice(0,7)+'-01'};
function startOfWeek(date){const start=new Date(date.getFullYear(),date.getMonth(),date.getDate());start.setDate(start.getDate()-((start.getDay()+6)%7));return start}
function reportRange(){const anchor=new Date(reportState.anchor+'T12:00:00');if(reportState.mode==='month'){const start=new Date(anchor.getFullYear(),anchor.getMonth(),1),end=new Date(anchor.getFullYear(),anchor.getMonth()+1,0);return {start:dateKey(start),end:dateKey(end),mode:'month',month:dateKey(start).slice(0,7),label:'Tháng '+String(start.getMonth()+1).padStart(2,'0')+'/'+start.getFullYear()}}const start=startOfWeek(anchor),end=new Date(start);end.setDate(end.getDate()+6);const key=A.getWeek(dateKey(start)),week=Number(key.slice(-2)),format=date=>String(date.getDate()).padStart(2,'0')+'/'+String(date.getMonth()+1).padStart(2,'0');return {start:dateKey(start),end:dateKey(end),mode:'week',month:dateKey(start).slice(0,7),label:'Tuần '+week+' · '+format(start)+' – '+format(end)}}
function saveReport(){localStorage.setItem(reportStorageKey,JSON.stringify(reportState))}
function shiftReport(delta){const date=new Date(reportState.anchor+'T12:00:00');if(reportState.mode==='week')date.setDate(date.getDate()+delta*7);else{date.setDate(1);date.setMonth(date.getMonth()+delta)}reportState.anchor=dateKey(date);saveReport();renderAll()}
/* Giữ nguyên ngày neo khi đổi Tuần/Tháng; nếu kỳ đang xem chứa hôm nay thì chuyển sang kỳ chứa hôm nay */
function setReportMode(mode){if(!['week','month'].includes(mode))return;const range=reportRange(),now=today(),anchor=now>=range.start&&now<=range.end?now:reportState.anchor;reportState={mode,anchor};saveReport();renderAll()}
function reportToday(){const date=new Date();reportState={mode:reportState.mode,anchor:reportState.mode==='week'?dateKey(startOfWeek(date)):dateKey(new Date(date.getFullYear(),date.getMonth(),1))};saveReport();renderAll()}
window.__reportPeriod={range:reportRange,get:()=>({...reportState}),previous:()=>shiftReport(-1),next:()=>shiftReport(1),today:reportToday,setMode:setReportMode,month:()=>reportRange().month};
function displayCategory(transaction){return categoryRecords.find(record=>record.id===transaction.categoryId)?.name||transaction.category||'Khác'}
window.__categoryAPI={nameFor:displayCategory,idForTransaction:transaction=>categoryRecords.find(record=>record.id===transaction.categoryId)?.id||ensureCategory(categoryType(transaction),transaction.category||'Khác').id,records:()=>categoryRecords.slice()};
function openSheet({title,fields=[],submit='Lưu',cancel='Hủy',onSubmit,render}){
  return new Promise(resolve=>{
    const modal=$('#uiModal'),body=$('#uiModalBody'),actions=$('#uiModalActions');
    $('#uiModalTitle').textContent=title;body.innerHTML='';actions.innerHTML='';
    const form=document.createElement('form');form.className='sheet-form';form.id='sheet-form';
    fields.forEach(field=>{
      const wrapper=document.createElement('div');wrapper.className='field '+(field.full?'full':'');
      const id='sheet-'+field.name;const label=document.createElement('label');label.htmlFor=id;label.textContent=field.label;wrapper.append(label);
      let input;
      if(field.type==='select'){
        input=document.createElement('select');
        (field.options||[]).forEach(option=>{const node=document.createElement('option');node.value=option.value;node.textContent=option.label;input.append(node)});
      }else if(field.type==='textarea')input=document.createElement('textarea');
      else{input=document.createElement('input');input.type=field.type||'text';if(field.type==='money'||field.type==='number'){input.type='text';input.inputMode='decimal';}}
      input.id=id;input.name=field.name;input.value=field.value??(field.type==='select'?field.options?.[0]?.value:'')??'';if(field.placeholder)input.placeholder=field.placeholder;
      if(field.type==='money')input.dataset.money='true';if(field.type==='number')input.dataset.number='true';if(field.required)input.required=true;
      wrapper.append(input);form.append(wrapper);
    });
    if(render)render(form);
    const cancelButton=document.createElement('button');cancelButton.type='button';cancelButton.className='btn';cancelButton.textContent=cancel;
    const submitButton=document.createElement('button');submitButton.type='submit';submitButton.setAttribute('form','sheet-form');submitButton.className='btn primary';submitButton.textContent=submit;
    actions.append(cancelButton,submitButton);modal.classList.add('open');modal.setAttribute('aria-hidden','false');
    const close=value=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true');body.innerHTML='';resolve(value)};
    $('#uiModalClose').onclick=()=>close(null);cancelButton.onclick=()=>close(null);
    modal.onclick=event=>{if(event.target===modal)close(null)};
    form.onsubmit=async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(form).entries());if(onSubmit){const result=await onSubmit(values);if(result===false)return}close(values)};
    body.append(form);form.querySelector('input,select,textarea')?.focus();
  });
}
async function confirmSheet(title,message,confirmLabel='Xóa'){
  let accepted=false;
  await openSheet({title,submit:confirmLabel,onSubmit:()=>{accepted=true},render:body=>{const text=document.createElement('p');text.className='note';text.textContent=message;body.append(text)}});
  return accepted;
}
window.__ui={openSheet,confirmAction:confirmSheet,toast:A.toast};
function formatMoneyField(value){return A.formatCanonicalMoney(Math.round(A.parseMoney(value||'0')))}

const monthPeriod=()=>reportRange().month;
const tx=()=>A.getTransactions(), assets=()=>A.getItems(), saveTx=x=>A.setTransactions(x), saveAssets=x=>A.setItems(x);
function val(x){if(x.type==='gold')return A.num(x.price)*A.num(x.qty)+A.num(x.fee);if(x.type==='stock')return A.num(x.price)*A.num(x.qty);if(x.type==='debt'&&window.__ledgerAPI)return window.__ledgerAPI.debtBalance(x);if(WALLET_TYPES.includes(x.type)&&window.__ledgerAPI)return window.__ledgerAPI.walletBalance(x);return A.num(x.amount)}
const LEDGER_KEY='so-dau-tu-ledger-v1';
const WALLET_TYPES=['cash','bank','ewallet','saving'];
const money=value=>Math.round(A.parseMoney(value));
const signedMoney=value=>String(value??'').trim().startsWith('-')?-money(String(value).trim().slice(1)):money(value);
const storedMoney=value=>{const number=Number(value);return Number.isFinite(number)?Math.round(number):0};
function walletIdFor(item){return 'asset:'+item.id}
function walletTypeName(type){return ({cash:'Tiền mặt',bank:'Ngân hàng',ewallet:'Ví điện tử',saving:'Sổ tiết kiệm'})[type]||'Ví'}
function walletForId(id){return assets().find(item=>walletIdFor(item)===id&&WALLET_TYPES.includes(item.type))}
function transactionDeltas(t){
  const deltas={};
  const add=(id,amount)=>{if(id)deltas[id]=(deltas[id]||0)+amount};
  const amount=t.kind==='adjust'?storedMoney(t.amount):money(t.amount);
  if(t.kind==='adjust')add(t.walletId,amount);
  else if(t.kind==='invest')add(t.walletId,-amount);
  else if(t.kind==='trade')add(t.walletId,t.side==='sell'?amount:-amount);
  else if(t.type==='income')add(t.walletId,amount);
  else if(t.type==='expense')add(t.walletId,-amount);
  else if(t.type==='transfer'){
    add(t.fromWallet,-amount);
    add(t.toWallet,amount);
  }
  return deltas;
}
function walletBalance(wallet, list=tx()){
  let balance=storedMoney(wallet.openingBalance??wallet.amount);
  list.forEach(t=>{balance+=transactionDeltas(t)[walletIdFor(wallet)]||0});
  return balance;
}
function debtBalance(debt, list=tx()){
  const paid=list.filter(t=>t.type==='expense'&&t.category==='Trả nợ'&&t.debtId===debt.id)
    .reduce((sum,t)=>sum+money(t.principal??t.amount),0);
  const bought=list.filter(t=>t.type==='credit'&&t.debtId===debt.id).reduce((sum,t)=>sum+money(t.amount),0);
  return storedMoney(debt.openingBalance??debt.amount)-paid+bought;
}
function allWallets(includeHidden=false){
  return assets().filter(item=>WALLET_TYPES.includes(item.type)&&(!item.hidden||includeHidden))
    .map(item=>({id:walletIdFor(item),name:item.name||walletTypeName(item.type),assetId:item.id,type:item.type,balance:walletBalance(item)}));
}
function saveLedger(items=assets()){A.setItems(items)}
function migrateLedger(){
  if(localStorage.getItem(LEDGER_KEY)==='ready')return;
  const backupKey='backup-before-ledger-balance';
  if(!localStorage.getItem(backupKey)){
    const snapshot={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      snapshot[key]=localStorage.getItem(key);
    }
    localStorage.setItem(backupKey,JSON.stringify(snapshot));
  }
  const list=assets(),ledgerTx=tx();
  list.forEach(item=>{
    if(WALLET_TYPES.includes(item.type)&&item.openingBalance===undefined){
      const impacts=ledgerTx.reduce((sum,t)=>sum+(transactionDeltas(t)[walletIdFor(item)]||0),0);
      item.openingBalance=money(item.amount)-impacts;
    }
    if(item.type==='debt'&&item.openingBalance===undefined){
      const paid=ledgerTx.filter(t=>t.type==='expense'&&t.category==='Trả nợ'&&t.debtId===item.id)
        .reduce((sum,t)=>sum+money(t.principal??t.amount),0);
      item.openingBalance=money(item.amount)+paid;
    }
  });
  const known=new Set(list.filter(item=>WALLET_TYPES.includes(item.type)).map(walletIdFor));
  const orphanIds=new Set();
  ledgerTx.forEach(t=>{
    ['walletId','fromWallet','toWallet'].forEach(key=>{
      if(t[key]&&!known.has(t[key]))orphanIds.add(t[key]);
    });
  });
  if(orphanIds.size){
    const orphan={id:crypto.randomUUID(),name:'Ví chưa xác định',type:'cash',openingBalance:0,amount:0};
    list.push(orphan);
    const orphanId=walletIdFor(orphan);
    ledgerTx.forEach(t=>['walletId','fromWallet','toWallet'].forEach(key=>{
      if(t[key]&&!known.has(t[key]))t[key]=orphanId;
    }));
    saveTx(ledgerTx);
    localStorage.setItem('so-dau-tu-ledger-orphans',String(orphanIds.size));
  }
  if(!list.some(item=>WALLET_TYPES.includes(item.type))){
    list.push({id:crypto.randomUUID(),name:'Ví tiền mặt',type:'cash',openingBalance:0,amount:0});
  }
  A.setItems(list);
  localStorage.setItem(LEDGER_KEY,'ready');
}
/* Ví mặc định cho thu/chi: ưu tiên ví Tiền mặt; chưa có ví nào thì tự tạo "Tiền mặt" */
function defaultCashWallet(create=false){
  const list=allWallets().filter(wallet=>['cash','bank','ewallet'].includes(wallet.type));
  const found=list.find(wallet=>wallet.type==='cash')||list[0];
  if(found||!create)return found||null;
  const item={id:crypto.randomUUID(),name:'Tiền mặt',type:'cash',amount:0,openingBalance:0};
  A.updateItems(items=>items.concat(item));
  return {id:walletIdFor(item),name:item.name,assetId:item.id,type:'cash',balance:0};
}
/* Thu/chi cũ chưa gắn ví: gắn vào ví Tiền mặt, bù số dư đầu kỳ để số dư hiện tại không đổi */
function autoAttachCashWallet(){
  const flag='so-dau-tu-auto-cash-wallet-v1';
  if(localStorage.getItem(flag)==='done')return;
  const list=tx(),loose=list.filter(t=>(t.type==='income'||t.type==='expense')&&!t.walletId&&!t.kind);
  if(loose.length){
    const wallet=defaultCashWallet(true);if(!wallet)return;
    const backupKey='backup-before-auto-cash-wallet';
    if(!localStorage.getItem(backupKey)){const snapshot={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);snapshot[key]=localStorage.getItem(key)}localStorage.setItem(backupKey,JSON.stringify(snapshot))}
    const walletItem=assets().find(item=>walletIdFor(item)===wallet.id),balanceBefore=walletBalance(walletItem,list);
    const attached=list.map(t=>loose.includes(t)?{...t,walletId:wallet.id}:t),balanceAfter=walletBalance(walletItem,attached);
    const opening=storedMoney(walletItem.openingBalance??walletItem.amount)+(balanceBefore-balanceAfter);
    saveTx(attached);
    A.updateItems(items=>items.map(item=>item.id===walletItem.id?{...item,openingBalance:opening}:item));
  }
  localStorage.setItem(flag,'done');
}
/* Giao dịch còn ngày kiểu tuần (2026-W45) từ bản cũ: không hiện trong xem theo tháng nhưng vẫn tính vào số dư. Phát hiện bản trùng và cho chọn cách xử lý. */
function auditWeekDates(){
  const weekRe=/^(\d{4})-W(\d{2})$/,isoRe=/^\d{4}-\d{2}-\d{2}$/;
  const list=tx(),weekTx=list.filter(t=>weekRe.test(String(t.date||'')));
  if(!weekTx.length||sessionStorage.getItem('so-dau-tu-week-audit-skip'))return;
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const mondayOf=key=>{const m=weekRe.exec(key),jan4=new Date(Number(m[1]),0,4);jan4.setDate(jan4.getDate()-((jan4.getDay()+6)%7)+(Number(m[2])-1)*7);return jan4};
  const rows=weekTx.map(t=>{const start=mondayOf(t.date),end=new Date(start);end.setDate(start.getDate()+6);const from=iso(start),lo=new Date(start),hi=new Date(end);lo.setDate(lo.getDate()-7);hi.setDate(hi.getDate()+7);const loIso=iso(lo),hiIso=iso(hi);
    const twin=list.find(x=>x!==t&&isoRe.test(String(x.date||''))&&x.date>=loIso&&x.date<=hiIso&&x.type===t.type&&money(x.amount)===money(t.amount)&&(x.category||'')===(t.category||''));
    return {t,from,twin}});
  let formRef;
  openSheet({title:'Giao dịch ngày kiểu tuần ('+rows.length+')',submit:'Áp dụng',cancel:'Để sau',
    render:form=>{formRef=form;const note=document.createElement('p');note.className='note';note.textContent='Các giao dịch này còn ngày kiểu tuần nên không hiện trong xem theo tháng. Giao dịch có bản cùng loại, số tiền, danh mục trong khoảng tuần đó (±1 tuần) được gợi ý xóa; còn lại gợi ý đổi sang thứ Hai của tuần. Số dư ví và dư nợ được giữ nguyên.';form.append(note);
      rows.forEach(({t,from,twin})=>{const label=document.createElement('label');label.className='wallet-setting';const box=document.createElement('input');box.type='checkbox';box.checked=true;box.dataset.id=t.id;const text=document.createElement('span');text.textContent=t.date+' · '+(t.type==='income'?'Thu':'Chi')+' '+vnd(money(t.amount))+' · '+(t.category||'')+(t.note?' · '+t.note:'')+' → '+(twin?'xóa (trùng với giao dịch ngày '+A.dmy(twin.date)+')':'đổi ngày thành '+A.dmy(from));label.append(box,text);form.append(label)})},
    onSubmit:()=>{
      const picked=new Set([...formRef.querySelectorAll('input[type=checkbox]:checked')].map(box=>box.dataset.id));
      const backupKey='backup-before-week-audit';if(!localStorage.getItem(backupKey)){const snapshot={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);snapshot[key]=localStorage.getItem(key)}localStorage.setItem(backupKey,JSON.stringify(snapshot))}
      const byId=new Map(rows.map(row=>[row.t.id,row])),current=tx();
      const next=current.filter(t=>!(picked.has(t.id)&&byId.get(t.id)?.twin)).map(t=>picked.has(t.id)&&byId.get(t.id)&&!byId.get(t.id).twin?{...t,date:byId.get(t.id).from}:t);
      const items=assets(),tracked=items.filter(item=>WALLET_TYPES.includes(item.type)||item.type==='debt');
      const measure=(item,list)=>item.type==='debt'?debtBalance(item,list):walletBalance(item,list);
      const diff=new Map(tracked.map(item=>[item.id,measure(item,current)-measure(item,next)]));
      A.updateItems(all=>all.map(item=>diff.get(item.id)?{...item,openingBalance:storedMoney(item.openingBalance??item.amount)+diff.get(item.id)}:item));
      saveTx(next);renderAll();A.toast('Đã xử lý '+picked.size+' giao dịch ngày kiểu tuần');
    }}).then(result=>{if(!result)sessionStorage.setItem('so-dau-tu-week-audit-skip','1')});
}
function walletSelect(id,selected,label){
  const wallets=allWallets(),blank=id==='txWallet'?'Chọn tài khoản thu/chi':'Chọn tài khoản nhận';
  return '<div class="field tx-wallet"><label for="'+id+'">'+label+'</label><select id="'+id+'"><option value="">'+blank+'</option>'+wallets.map(wallet=>'<option value="'+A.esc(wallet.id)+'" '+(wallet.id===selected?'selected':'')+'>'+A.esc(wallet.name)+' · '+vnd(wallet.balance)+'</option>').join('')+'</select></div>';
}
function applyTx(){/* Balances are derived from the transaction ledger. */}
function moveInvestmentPanels(){let home=$('#investmentExtras');if(!home){home=document.createElement('div');home.id='investmentExtras';home.className='investment-extra-grid';$('#investmentView').append(home)}if(home.dataset.moved==='1')return;const trade=$('#goldTradeList')?.closest('.advanced-panel'),snapshot=$('#snapshotChart')?.closest('.advanced-panel'),goal=$('#goalList')?.closest('.advanced-panel'),target=$('#targetList')?.closest('.advanced-panel');if(goal&&target){const targetHead=target.querySelector('.panel-head'),targetList=$('#targetList'),wrap=document.createElement('div');wrap.className='target-embedded';if(targetHead)wrap.append(targetHead);wrap.append(targetList);goal.append(wrap);target.remove()}goal?.classList.add('wide');[trade,snapshot,goal].filter(Boolean).forEach(panel=>home.append(panel));home.dataset.moved='1';$('#advancedFinance')?.remove()}function injectCashflowPanels(){const c=$('#cashflowView');if(!c||$('#advancedFinance'))return;c.insertAdjacentHTML('beforeend','<section class=\"advanced-panel\" id=\"walletPanel\" hidden></section><div class=\"advanced-grid\" id=\"advancedFinance\"><section class=\"advanced-panel\"><div class=\"panel-head\"><h3>Mục tiêu tài chính</h3><button class=\"btn\" id=\"addGoal\">＋ Mục tiêu</button></div><div id=\"goalList\"></div></section><section class=\"advanced-panel\"><div class=\"panel-head\"><h3>Mục tiêu phân bổ</h3><button class=\"btn\" id=\"setTargets\">Chỉnh tỷ trọng</button></div><div id=\"targetList\"></div></section><section class=\"advanced-panel wide\"><div class=\"panel-head\"><h3>Lịch sử mua/bán</h3><button class=\"btn\" id=\"newTrade\">＋ Ghi mua/bán</button></div><div class=\"history-pair\"><div class=\"history-type\"><h4>Vàng</h4><div class=\"table-wrap\"><table><thead><tr><th>Ngày</th><th>Khoản vàng</th><th>Loại</th><th class=\"num\">Khối lượng</th><th class=\"num\">Giá/lượng</th><th class=\"num\">Tổng tiền</th><th class=\"num\">Lãi/lỗ</th></tr></thead><tbody id=\"goldTradeList\"></tbody></table></div></div><div class=\"history-type\"><h4>Cổ phiếu</h4><div class=\"table-wrap\"><table><thead><tr><th>Ngày</th><th>Mã / tên</th><th>Loại</th><th class=\"num\">Số lượng</th><th class=\"num\">Giá/CP</th><th class=\"num\">Tổng tiền</th><th class=\"num\">Lãi/lỗ</th></tr></thead><tbody id=\"stockTradeList\"></tbody></table></div></div></div></section><section class=\"advanced-panel wide\"><div class=\"panel-head\"><h3>Tăng trưởng tổng tài sản</h3><button class=\"btn\" id=\"snapshotNow\">Chốt số tháng này</button></div><div id=\"snapshotChart\" class=\"chart-box\"></div></section></div>');
moveInvestmentPanels();$('#setBudget').onclick=setBudget;$('#copyPreviousBudget').onclick=copyPreviousBudget;$('#addGoal').onclick=addGoal;$('#setTargets').onclick=setTargets;$('#newTrade').onclick=tradeForm;$('#snapshotNow').onclick=saveSnapshot;
}
function txForMonth(key){return tx().filter(t=>(t.date||'').slice(0,7)===key)}function effectiveBudgets(month){return {...defaultBudgets,...(budgets[month]||{})}}
function spendingForMonth(month){const spending={};txForMonth(month).filter(transaction=>(transaction.type==='expense'||transaction.type==='credit')&&transaction.category!=='Cho vay').forEach(transaction=>{const id=window.__categoryAPI.idForTransaction(transaction),amount=transaction.type==='credit'?money(transaction.amount):cashflowAmount(transaction,'expense');if(amount)spending[id]=(spending[id]||0)+amount});return spending}
let defaultBudgets=read('thu-chi-default-budgets-v1',{});
function renderBudgets(){window.__manage.render()}
async function editBudgetLimit(id){
  const month=manageRange().month,record=categoryRecords.find(item=>item.id===id),current=effectiveBudgets(month)[id];
  const result=await openSheet({title:'Hạn mức tháng '+A.monthText(month)+' · '+(record?.name||'Danh mục'),fields:[{name:'limit',label:'Số tiền (₫)',type:'money',required:true,value:current?A.formatCanonicalMoney(current):''}]});
  if(!result)return;const limit=money(result.limit);if(limit<=0){A.toast('Hạn mức phải lớn hơn 0');return}
  budgets[month]=budgets[month]||{};budgets[month][id]=limit;write(K.budgets,budgets);renderBudgets();
}
async function deleteBudgetLimit(id,scope){
  const month=manageRange().month;
  if(!await confirmSheet('Xóa hạn mức',scope==='default'?'Đây là hạn mức mặc định, xóa sẽ áp dụng cho mọi tháng. Tiếp tục?':'Bạn có chắc muốn xóa hạn mức này?'))return;
  if(scope==='default'){delete defaultBudgets[id];write('thu-chi-default-budgets-v1',defaultBudgets)}
  else{delete budgets[month]?.[id];write(K.budgets,budgets)}renderBudgets();
}
/* Tab Quản lý chỉ xem theo tháng, tách riêng khỏi kỳ Tuần/Tháng của Thu chi (null = tháng hiện tại) */
let manageMonth=null;
function manageRange(){const key=manageMonth||today().slice(0,7),[year,month]=key.split('-').map(Number);return {start:key+'-01',end:dateKey(new Date(year,month,0)),month:key,label:'Tháng '+key.slice(5)+'/'+year}}
function shiftManageMonth(delta){const [year,month]=manageRange().month.split('-').map(Number),key=dateKey(new Date(year,month-1+delta,1)).slice(0,7);manageMonth=key===today().slice(0,7)?null:key;renderAll()}
function mountManage(){window.__manage.mount({transactions:tx,amountOf:cashflowAmount,categoryOf:transaction=>window.__categoryAPI.idForTransaction(transaction),A,vnd,today,range:manageRange,shift:shiftManageMonth,spending:spendingForMonth,limits:effectiveBudgets,isDefaultLimit:(month,id)=>budgets[month]?.[id]===undefined,category:id=>categoryRecords.find(record=>record.id===id),wallets:()=>allWallets(true),openSheet,confirm:confirmSheet,editLimit:editBudgetLimit,deleteLimit:deleteBudgetLimit,refresh:renderAll})}
async function chooseBudgetCategory(){
  const candidates=categoryRecords.filter(record=>record.type==='expense'&&!record.hidden&&record.name!=='Cho vay');
  const options=candidates.map(record=>({value:record.id,label:record.name}));
  const result=await openSheet({title:'Chọn danh mục',fields:[{name:'category',label:'Danh mục',type:'select',options}]});
  return result?candidates.find(record=>record.id===result.category):null;
}
async function setBudget(){
  const category=await chooseBudgetCategory();if(!category)return;
  const result=await openSheet({title:'Hạn mức tháng '+A.monthText(manageRange().month),fields:[{name:'limit',label:'Số tiền (₫)',type:'money',required:true}]});
  if(!result)return;const limit=money(result.limit);if(limit<=0)return;
  const month=manageRange().month;budgets[month]=budgets[month]||{};budgets[month][category.id]=limit;write(K.budgets,budgets);renderBudgets();
}
async function setDefaultBudget(){
  const category=await chooseBudgetCategory();if(!category)return;
  const result=await openSheet({title:'Ngân sách mặc định',fields:[{name:'limit',label:'Số tiền mỗi tháng (₫)',type:'money',required:true}]});
  if(!result)return;const limit=money(result.limit);if(limit<=0)return;
  defaultBudgets[category.id]=limit;write('thu-chi-default-budgets-v1',defaultBudgets);renderBudgets();
}
async function copyPreviousBudget(){
  const month=manageRange().month,date=new Date(month+'-01T12:00:00');date.setMonth(date.getMonth()-1);
  const previous=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
  if(!budgets[previous]||!Object.keys(budgets[previous]).length){A.toast('Tháng trước chưa có hạn mức riêng để sao chép');return}
  if(!await confirmSheet('Sao chép ngân sách','Sao chép hạn mức riêng từ tháng '+A.monthText(previous)+' sang tháng '+A.monthText(month)+'?','Sao chép'))return;
  budgets[month]={...budgets[previous]};write(K.budgets,budgets);renderBudgets();
}
function chartExpenses(){const range=manageRange(),spending={};tx().filter(transaction=>(transaction.type==='expense'||transaction.type==='credit')&&(transaction.date||'')>=range.start&&(transaction.date||'')<=range.end).forEach(transaction=>{const amount=transaction.type==='credit'?money(transaction.amount):cashflowAmount(transaction,'expense'),id=window.__categoryAPI.idForTransaction(transaction);if(amount)spending[id]=(spending[id]||0)+amount});const entries=Object.entries(spending).sort((a,b)=>b[1]-a[1]),total=entries.reduce((sum,item)=>sum+item[1],0),palette=['#1c694b','#c3913d','#6285a1','#a66b86','#72a598','#db775c','#9692bd','#a5aa55','#c37f49'],colors=entries.map((entry,index)=>{const record=categoryRecords.find(item=>item.id===entry[0]);return /^#[0-9a-f]{6}$/i.test(record?.color||'')?record.color:palette[index%palette.length]});let angle=0;const slices=entries.map((entry,index)=>{const end=angle+(total?entry[1]/total*100:0),slice=colors[index]+' '+angle+'% '+end+'%';angle=end;return slice});$('#donutChart').innerHTML=total?'<div class="donut" style="background:conic-gradient('+slices.join(',')+')"></div><div class="legend">'+entries.map((entry,index)=>{const record=categoryRecords.find(item=>item.id===entry[0]);return '<span><i class="dot" style="background:'+colors[index]+'"></i>'+A.esc((record?.icon||'')+' '+(record?.name||'Khác'))+' · '+vnd(entry[1])+' · '+A.fmtNum(entry[1]/total*100)+'%</span>'}).join('')+'</div>':'<p class="note">Chưa có khoản chi trong kỳ này.</p>'}
function renderBars(){const month=manageRange().month,parts=month.split('-').map(Number),end=new Date(parts[0],parts[1]-1,1),months=[];for(let offset=5;offset>=0;offset--){const date=new Date(end.getFullYear(),end.getMonth()-offset,1),key=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0'),list=txForMonth(key);months.push({label:String(date.getMonth()+1).padStart(2,'0')+'/'+String(date.getFullYear()).slice(-2),income:list.filter(t=>t.type==='income').reduce((sum,t)=>sum+cashflowAmount(t,'income'),0),expense:list.filter(t=>t.type==='expense').reduce((sum,t)=>sum+cashflowAmount(t,'expense'),0)})}if(months.every(item=>item.income===0&&item.expense===0)){$('#barChart').innerHTML='<p class=\"note\">Chưa có giao dịch thu chi trong sáu tháng kết thúc ở tháng '+A.monthText(manageRange().month)+'.</p>';return}const max=Math.max(1,...months.flatMap(item=>[item.income,item.expense]));$('#barChart').innerHTML=months.map(item=>'<div class="bar-month"><div class="bar" title="Thu '+vnd(item.income)+'" style="height:'+(item.income?Math.max(2,item.income/max*100):0)+'%"></div><div class="bar out" title="Chi '+vnd(item.expense)+'" style="height:'+(item.expense?Math.max(2,item.expense/max*100):0)+'%"></div><span class="bar-label">'+item.label+'</span></div>').join('')}
function renderCumulative(){const range=manageRange(),list=tx().filter(t=>(t.date||'')>=range.start&&(t.date||'')<=range.end&&(t.type==='income'||t.type==='expense')).sort((a,b)=>(a.date||'').localeCompare(b.date||''));if(!list.length){$('#cumulativeChart').innerHTML='<p class="note">Chưa có thu chi trong kỳ này.</p>';return}let running=0;const points=[];list.forEach((transaction,index)=>{const amount=cashflowAmount(transaction,transaction.type);running+=(transaction.type==='income'?1:-1)*amount;points.push({x:index/Math.max(1,list.length-1)*100,y:running})});const low=Math.min(0,...points.map(point=>point.y)),high=Math.max(1,...points.map(point=>point.y)),polyline=points.map(point=>(point.x*4)+','+(180-(point.y-low)/(high-low)*160)).join(' ');$('#cumulativeChart').innerHTML='<p class="chart-end">Cuối kỳ: <b>'+A.esc(vnd(running))+'</b></p><svg viewBox="0 0 400 200" width="100%" height="200"><polyline points="'+polyline+'" fill="none" stroke="#1c694b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'}
function renderHealth(){const currentMonth=today().slice(0,7),monthDate=new Date(currentMonth+'-01T12:00:00');monthDate.setMonth(monthDate.getMonth()-1);const completed=[];for(let offset=0;offset<6;offset++){const date=new Date(monthDate.getFullYear(),monthDate.getMonth()-offset,1),key=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');completed.push(key)}const expenseTotals=completed.map(month=>txForMonth(month).filter(t=>t.type==='expense').reduce((sum,t)=>sum+cashflowAmount(t,'expense'),0)),averageExpense=expenseTotals.length?expenseTotals.reduce((sum,value)=>sum+value,0)/expenseTotals.length:0;const available=allWallets(true).filter(wallet=>wallet.type!=='saving').reduce((sum,wallet)=>sum+wallet.balance,0),savings=allWallets(true).filter(wallet=>wallet.type==='saving').reduce((sum,wallet)=>sum+wallet.balance,0),allAssets=assets(),totalAssets=allAssets.filter(item=>item.type!=='debt').reduce((sum,item)=>sum+val(item),0)+loanTotalOutstanding(),debt=allAssets.filter(item=>item.type==='debt').reduce((sum,item)=>sum+debtBalance(item),0),lastThree=completed.slice(0,3).reverse().map(month=>{const list=txForMonth(month),income=list.filter(t=>t.type==='income').reduce((sum,t)=>sum+cashflowAmount(t,'income'),0),expense=list.filter(t=>t.type==='expense').reduce((sum,t)=>sum+cashflowAmount(t,'expense'),0);return income?(income-expense)/income*100:null}).filter(value=>value!==null),savingAverage=lastThree.length?lastThree.reduce((sum,value)=>sum+value,0)/lastThree.length:null,range=manageRange(),periodTx=tx().filter(t=>(t.date||'')>=range.start&&(t.date||'')<=range.end),invested=periodTx.filter(t=>t.kind==='invest').reduce((sum,t)=>sum+money(t.amount),0),income=periodTx.filter(t=>t.type==='income').reduce((sum,t)=>sum+cashflowAmount(t,'income'),0);$('#healthMetrics').innerHTML='<div class="metric"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/></svg>Quỹ dự phòng</span><strong>'+(averageExpense?A.fmtNum((available+savings)/averageExpense)+' tháng':'—')+'</strong><small>Số tháng đủ chi, theo mức chi trung bình</small></div><div class="metric"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM3 10h18"/></svg>Tỷ lệ nợ</span><strong>'+(totalAssets?A.fmtNum(debt/totalAssets*100)+'%':'—')+'</strong><small>Nợ so với tổng tài sản</small></div><div class="metric"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M6 20v-6M12 20V9M18 20V4"/></svg>Tỷ lệ tiết kiệm</span><strong>'+(savingAverage===null?'—':A.fmtNum(savingAverage)+'%')+'</strong><small>Trung bình 3 tháng gần nhất</small></div><div class="metric"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg>Tỷ lệ đầu tư</span><strong>'+(income?A.fmtNum(invested/income*100)+'%':'—')+'</strong><small>So với thu nhập trong kỳ</small></div>'}
function renderGoals(){const it=assets(),total=it.filter(x=>x.type!=='debt').reduce((s,x)=>s+val(x),0)+loanTotalOutstanding();$('#goalList').innerHTML=goals.length?goals.map((g,i)=>{const cur=g.asset==='all'?total:g.asset==='cash'?it.filter(x=>['cash','bank','ewallet'].includes(x.type)).reduce((s,x)=>s+val(x),0)+loanTotalOutstanding():it.filter(x=>x.type===g.asset).reduce((s,x)=>s+val(x),0),p=g.target?Math.min(100,cur/g.target*100):0;return '<div class=\"goal-row\"><div class=\"budget-head\"><span>'+A.esc(g.name)+' <button class=\"del icon-act\" data-goal-del=\"'+i+'\" aria-label=\"Xóa mục tiêu\">'+window.__ic('trash')+'</button></span><span>'+vnd(cur)+' / '+vnd(g.target)+'</span></div><div class=\"budget-track\"><div class=\"budget-fill\" style=\"width:'+p+'%\"></div></div></div>'}).join(''):'<p class=\"note\">Thêm mục tiêu để theo dõi tiến độ tài chính.</p>';$('#goalList').onclick=async e=>{const i=e.target.closest('[data-goal-del]')?.dataset.goalDel;if(i!==undefined){if(!await confirmSheet('Xóa mục tiêu','Bạn có chắc muốn xóa mục tiêu này?'))return;goals.splice(Number(i),1);write(K.goals,goals);renderGoals()}}}
async function addGoal(){
  const result=await openSheet({title:'Mục tiêu tài chính',fields:[
    {name:'name',label:'Tên mục tiêu',required:true},
    {name:'target',label:'Số tiền mục tiêu (₫)',type:'money',required:true},
    {name:'asset',label:'Nhóm tài sản',type:'select',options:[{value:'all',label:'Toàn bộ tài sản'},{value:'cash',label:'Khả dụng và cho vay'},{value:'gold',label:'Vàng'},{value:'stock',label:'Cổ phiếu'},{value:'saving',label:'Tiết kiệm'}]}
  ]});
  if(!result)return;const target=money(result.target);if(target<=0)return;
  goals.push({name:result.name.trim(),target,asset:result.asset});write(K.goals,goals);renderGoals();
}
function renderTargets(){
  const entries=assets().filter(item=>item.type!=='debt');
  const total=entries.reduce((sum,item)=>sum+val(item),0)+loanTotalOutstanding();
  const actualValue=type=>type==='cash'
    ?entries.filter(item=>['cash','bank','ewallet'].includes(item.type)).reduce((sum,item)=>sum+val(item),0)+loanTotalOutstanding()
    :entries.filter(item=>item.type===type).reduce((sum,item)=>sum+val(item),0);
  $('#targetList').innerHTML=['gold','stock','saving','cash'].map(type=>{
    const actual=total?actualValue(type)/total*100:0;
    const wanted=Number(targets[type]||0);
    const gap=actual-wanted,planned=Object.values(targets).some(value=>Number(value)>0),tone=!planned||!total?'':Math.abs(gap)<0.05?'ok':gap>0?'over':'under';
    const word={over:'▲ vượt',under:'▼ thiếu',ok:'✓ đúng'}[tone]||'';
    const note={over:'+'+A.fmtNum(Math.abs(gap))+'%',under:'−'+A.fmtNum(Math.abs(gap))+'%',ok:'✓ Đúng mục tiêu'}[tone]||'';
    return '<div class="metric target-row"><span><b>'+types[type]+'</b><small>Mục tiêu '+A.fmtNum(wanted,2)+'%</small></span><strong>'+A.fmtNum(actual)+'%'+(note?'<em class="gap-'+tone+'">'+note+'</em>':'')+'</strong></div>';
  }).join('');
}
async function setTargets(){
  const fields=['gold','stock','saving','cash'].map(type=>({name:type,label:types[type]+' mục tiêu (%)',type:'number',value:targets[type]||0}));
  const result=await openSheet({title:'Mục tiêu phân bổ',fields});if(!result)return;
  fields.forEach(field=>{const value=Number(A.parseQty(result[field.name]));targets[field.name]=Math.max(0,Math.min(100,value))});
  write(K.targets,targets);renderTargets();
}
function transactionImpact(t,deltas,sign){if(!t)return;Object.entries(transactionDeltas(t)).forEach(([id,amount])=>deltas[id]=(deltas[id]||0)+amount*sign);if(t.type==='expense'&&t.category==='Trả nợ'&&t.debtId)deltas['debt:'+t.debtId]=(deltas['debt:'+t.debtId]||0)-money(t.principal??t.amount)*sign}
function applyTxChange(){/* Balances are derived from the ledger. */}
/* ---------- Sắp đến hạn: sổ đáo hạn, cho vay đến hạn, nợ đến hạn trả ---------- */
const DUE_WINDOW=30;
const isoOfDate=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
function dayGap(iso){const utc=value=>{const [y,m,d]=value.split('-').map(Number);return Date.UTC(y,m-1,d)};return Math.round((utc(iso)-utc(today()))/86400000)}
/* Kỳ tháng sau, giữ ngày gốc: 31/01 → 28/02 → 31/03 */
function nextMonthlyDue(iso,dueDay){const [y,m,d]=iso.split('-').map(Number),last=new Date(y,m+1,0).getDate();return isoOfDate(new Date(y,m,Math.min(dueDay||d,last)))}
function dueEntries(){
  const list=[];
  assets().forEach(item=>{
    if(item.type==='saving'&&!item.matured&&!item.closed&&item.startDate&&Number(item.term)>0){
      const date=new Date(item.startDate+'T12:00:00');date.setMonth(date.getMonth()+Number(item.term));
      const amount=walletBalance(item);if(amount>0)list.push({kind:'saving',id:item.id,date:isoOfDate(date),title:item.name||'Sổ tiết kiệm',tag:'Sổ đáo hạn',money:'gốc',amount});
    }else if(item.type==='debt'&&!item.closed&&item.dueDate){
      const amount=debtBalance(item);if(amount>0)list.push({kind:'debt',id:item.id,date:item.dueDate,title:item.name||'Khoản nợ',tag:item.dueRepeat==='monthly'?'Trả nợ hằng tháng':'Trả nợ',money:'dư nợ',amount});
    }
  });
  loans.forEach(loan=>{const amount=loanOutstanding(loan);if(loan.status==='dang_vay'&&loan.dueDate&&amount>0)list.push({kind:'loan',id:loan.id,date:loan.dueDate,title:loan.name,tag:'Thu hồi cho vay',money:'còn nợ',amount})});
  return list.map(entry=>({...entry,days:dayGap(entry.date)})).filter(entry=>entry.days<=DUE_WINDOW).sort((a,b)=>a.days-b.days);
}
function renderDue(){
  const panel=$('#duePanel'),host=$('#dueList');if(!panel||!host)return;
  const list=dueEntries(),late=list.filter(entry=>entry.days<0).length;
  panel.hidden=!list.length;
  $('#dueSummary').textContent=list.length?list.length+' khoản trong '+DUE_WINDOW+' ngày'+(late?' · '+late+' quá hạn':''):'';
  const actions={saving:'Ghi nhận đáo hạn',loan:'Thu hồi',debt:'Đã trả'};
  host.innerHTML=list.map(entry=>{
    const days=Math.abs(entry.days),when=entry.days<0?(entry.kind==='saving'?'Đã đáo hạn '+days+' ngày':'Quá hạn '+days+' ngày'):entry.days===0?'Hôm nay':'Còn '+days+' ngày';
    const tone=entry.days<0?' due-late':entry.days<=7?' due-soon':'';
    return '<div class="due-row'+tone+'"><div class="due-main"><strong>'+A.esc(entry.title)+'</strong><small>'+entry.tag+' · '+A.dmy(entry.date)+' · '+entry.money+' <b class="num">'+vnd(entry.amount)+'</b></small></div><span class="due-when">'+when+'</span><button class="btn" data-due="'+entry.kind+'" data-due-id="'+A.esc(entry.id)+'">'+actions[entry.kind]+'</button></div>';
  }).join('');
}
async function recordMaturity(id){
  const item=assets().find(row=>row.id===id),wallets=allWallets().filter(wallet=>wallet.assetId!==id);if(!item||!wallets.length)return;const result=await openSheet({title:'Ghi nhận đáo hạn · '+item.name,fields:[{name:'walletId',label:'Ví nhận gốc',type:'select',options:wallets.map(wallet=>({value:wallet.id,label:wallet.name}))},{name:'interest',label:'Lãi thực nhận (₫)',type:'money',value:'0'}]});if(!result)return;const target=wallets.find(wallet=>wallet.id===result.walletId);if(!target)return;const principal=walletBalance(item),interest=money(result.interest),entries=tx().concat({id:crypto.randomUUID(),date:today(),type:'transfer',amount:principal,fromWallet:walletIdFor(item),toWallet:target.id,category:'Chuyển tiền',note:'Đáo hạn: '+(item.name||'Sổ tiết kiệm')},{id:crypto.randomUUID(),date:today(),type:'income',amount:interest,category:'Lãi tiết kiệm',note:'Lãi đáo hạn: '+(item.name||'Sổ tiết kiệm'),walletId:target.id});item.matured=true;saveAssets(assets());saveTx(entries);renderAll();A.toast('Đã ghi nhận đáo hạn')
}
async function markDebtPaid(id){
  const item=assets().find(row=>row.id===id);if(!item?.dueDate)return;
  const monthly=item.dueRepeat==='monthly',day=item.dueDay||Number(item.dueDate.slice(8)),next=monthly?nextMonthlyDue(item.dueDate,day):'';
  const message=(monthly?'Chuyển hạn của “'+item.name+'” sang '+A.dmy(next)+'?':'Bỏ ngày đến hạn của “'+item.name+'”?')+' Nút này không trừ tiền: hãy ghi khoản trả ở Thu chi để giảm dư nợ.';
  if(!await confirmSheet('Đã trả kỳ này',message,monthly?'Chuyển hạn':'Bỏ hạn'))return;
  A.setItems(assets().map(row=>row.id===id?{...row,dueDate:next,dueRepeat:monthly?'monthly':'',dueDay:monthly?day:null}:row));renderAll();
}
function initDue(){
  window.__renderDue=renderDue;
  $('#dueList').onclick=event=>{const button=event.target.closest('[data-due]');if(!button)return;const {due,dueId}=button.dataset;if(due==='saving')recordMaturity(dueId);else if(due==='loan')repayLoan(dueId);else markDebtPaid(dueId)};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderDue()});
  renderDue();
}
function saveSnapshot(){const sum=assets().filter(x=>x.type!=='debt').reduce((s,x)=>s+val(x),0)+loanTotalOutstanding(),m=today().slice(0,7);snaps=snaps.filter(x=>x.month!==m);snaps.push({month:m,value:sum});write(K.snaps,snaps);renderSnapshots();A.toast('Đã lưu ảnh chụp tài sản tháng này')}
let snapshotPick=null;
const snapshotMonth=key=>key.slice(5)+'/'+key.slice(2,4);
function snapshotChange(data,index){
  if(index<1)return '<span class="snap-delta">Chưa có mốc trước</span>';
  const previous=data[index-1],change=data[index].value-previous.value,tone=change>0?'up':change<0?'down':'';
  const share=previous.value>0?' ('+A.fmtNum(Math.abs(change)/previous.value*100)+'%)':'';
  return '<span class="snap-delta '+tone+'">'+(change>0?'▲ +':change<0?'▼ −':'● ')+vnd(Math.abs(change))+share+' so với '+snapshotMonth(previous.month)+'</span>';
}
function renderSnapshots(){
  const host=$('#snapshotChart'),data=snaps.slice().sort((a,b)=>a.month.localeCompare(b.month));
  if(!data.length){host.innerHTML='<p class="note">Ảnh chụp sẽ tự tạo khi danh mục được lưu.</p>';return}
  const last=data.length-1,picked=data.findIndex(x=>x.month===snapshotPick),active=picked<0?last:picked;
  const max=Math.max(...data.map(x=>x.value)),min=Math.min(...data.map(x=>x.value)),range=max-min||1,step=last?372/last:372;
  const points=data.map((x,i)=>({x:last?14+i*step:200,y:max===min?90:150-(x.value-min)/range*130}));
  const every=Math.max(1,Math.ceil(data.length/6));
  const readout=i=>'<span>Tháng '+snapshotMonth(data[i].month)+'</span><strong class="num">'+vnd(data[i].value)+'</strong>'+snapshotChange(data,i);
  host.innerHTML='<div class="snap-summary"><small>Hiện tại</small><strong class="num">'+vnd(data[last].value)+'</strong>'+snapshotChange(data,last)+'</div>'+
    '<svg class="snap-svg" viewBox="0 0 400 184" width="100%" role="group" aria-label="Tổng tài sản theo tháng">'+
    '<line class="snap-guide" x1="'+points[active].x+'" x2="'+points[active].x+'" y1="8" y2="160"/>'+
    '<polyline points="'+points.map(p=>p.x+','+p.y).join(' ')+'" fill="none" stroke="#1c694b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+
    points.map((p,i)=>'<circle class="snap-dot'+(i===active?' active':'')+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(i===active?7:4.5)+'"/>').join('')+
    data.map((x,i)=>(last-i)%every?'':'<text x="'+points[i].x+'" y="178" text-anchor="'+(!last?'middle':i===0?'start':i===last?'end':'middle')+'" fill="currentColor" font-size="11">'+snapshotMonth(x.month)+'</text>').join('')+
    points.map((p,i)=>{const width=last?step:400;return '<rect class="snap-hit" data-snap="'+i+'" x="'+(p.x-width/2)+'" y="0" width="'+width+'" height="184" fill="transparent" tabindex="0" role="button" aria-label="Tháng '+snapshotMonth(data[i].month)+': '+vnd(data[i].value)+'"/>'}).join('')+
    '</svg><div class="snap-readout" aria-live="polite">'+readout(active)+'</div><p class="small">Chạm vào biểu đồ để xem từng tháng.</p>';
  const pick=event=>{
    const hit=event.target.closest('[data-snap]');if(!hit)return;
    const i=Number(hit.dataset.snap);snapshotPick=data[i].month;
    host.querySelectorAll('.snap-dot').forEach((dot,at)=>{dot.classList.toggle('active',at===i);dot.setAttribute('r',at===i?7:4.5)});
    const guide=host.querySelector('.snap-guide');guide.setAttribute('x1',points[i].x);guide.setAttribute('x2',points[i].x);
    host.querySelector('.snap-readout').innerHTML=readout(i);
  };
  host.onclick=pick;host.onfocusin=pick;host.onpointerover=event=>{if(event.pointerType==='mouse')pick(event)};
}
async function manageCategories(){
  const typeResult=await openSheet({title:'Danh mục',fields:[{name:'type',label:'Loại danh mục',type:'select',options:[{value:'expense',label:'Chi'},{value:'income',label:'Thu'}]}]});
  if(!typeResult)return;const kind=typeResult.type;
  const records=categoryRecords.filter(record=>record.type===kind&&!record.hidden);
  const result=await openSheet({title:'Quản lý danh mục',fields:[
    {name:'action',label:'Thao tác',type:'select',options:[{value:'add',label:'Thêm danh mục'},{value:'rename',label:'Đổi tên'},{value:'hide',label:'Ẩn danh mục'}]},
    {name:'category',label:'Danh mục hiện có',type:'select',options:records.map(record=>({value:record.id,label:record.name}))},
    {name:'name',label:'Tên mới (khi thêm hoặc đổi tên)'},
    {name:'icon',label:'Biểu tượng',value:'•'},
    {name:'color',label:'Màu HEX',value:'#1c694b'}
  ]});
  if(!result)return;
  if(result.action==='add'){
    const name=result.name.trim();if(!name)return;
    if(records.some(record=>record.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi'))){A.toast('Danh mục đã tồn tại');return}
    const color=/^#[0-9a-f]{6}$/i.test(result.color)?result.color:'#1c694b';
    const record={id:categorySlug(kind,name),name,type:kind,icon:result.icon||'•',color,hidden:false};
    categoryRecords.push(record);categoryMap.set(record.id,record);cat[kind].push(name);
  }else{
    const record=categoryRecords.find(item=>item.id===result.category);if(!record)return;
    if(result.action==='hide')record.hidden=true;
    else if(result.name.trim()){
      const oldName=record.name;record.name=result.name.trim();
      cat[kind]=cat[kind].map(value=>value===oldName?record.name:value);
      tx().forEach(transaction=>{if(transaction.categoryId===record.id)transaction.category=record.name});
    }
  }
  write(CATEGORY_KEY,categoryRecords);write(K.cats,cat);A.setTransactions(tx());renderAll();
}
async function tradeForm(){
  const tradable=assets().filter(item=>(item.type==='gold'||item.type==='stock')&&!item.closed);
  if(!tradable.length){A.toast('Thêm vàng hoặc cổ phiếu trước');return}
  const wallets=allWallets();if(!wallets.length){A.toast('Chưa có ví để chọn');return}
  const result=await openSheet({title:'Ghi mua/bán',fields:[
    {name:'date',label:'Ngày giao dịch',type:'date',value:today(),required:true},
    {name:'assetId',label:'Khoản đầu tư',type:'select',options:tradable.map(item=>({value:item.id,label:item.name+' · '+types[item.type]}))},
    {name:'side',label:'Loại giao dịch',type:'select',options:[{value:'buy',label:'Mua'},{value:'sell',label:'Bán'}]},
    {name:'qty',label:'Khối lượng / số cổ phiếu',type:'number',required:true},
    {name:'price',label:'Giá mỗi đơn vị (₫)',type:'money',required:true},
    {name:'walletId',label:'Ví tiền',type:'select',options:wallets.map(wallet=>({value:wallet.id,label:wallet.name+' · '+vnd(wallet.balance)}))}
  ]});if(!result)return;
  const position=assets().find(item=>item.id===result.assetId),wallet=allWallets().find(item=>item.id===result.walletId);
  const qty=A.parseQty(result.qty),price=money(result.price);if(!position||!wallet||qty<=0||price<=0)return;
  const date=result.date||today();if(date>today()){A.toast('Ngày giao dịch không được sau hôm nay');return}
  if(result.side==='sell'&&qty>A.num(position.qty)){A.toast('Số lượng bán vượt quá số đang nắm giữ');return}
  const amount=Math.round(qty*price);
  if(result.side==='buy'&&localStorage.getItem('so-dau-tu-block-overdraft')==='1'&&wallet.balance<amount){A.toast('Số dư ví không đủ cho giao dịch mua');return}
  const list=assets(),item=list.find(entry=>entry.id===position.id);let realized=0,allocatedFee=0;
  if(result.side==='sell'){
    const heldQty=A.num(item.qty),feeBefore=A.num(item.fee);allocatedFee=heldQty?feeBefore*qty/heldQty:0;
    realized=(price-A.num(item.price))*qty-allocatedFee;item.qty=Math.max(0,heldQty-qty);item.fee=Math.max(0,feeBefore-allocatedFee);
    if(item.qty<=1e-9){item.qty=0;item.fee=0;item.closed=true}
  }else{const oldQty=A.num(item.qty),newQty=oldQty+qty;item.price=(A.num(item.price)*oldQty+price*qty)/newQty;item.qty=newQty;item.closed=false}
  saveAssets(list);
  saveTx(tx().concat({id:crypto.randomUUID(),date,type:'trade',kind:'trade',side:result.side,amount,walletId:wallet.id,assetId:item.id,note:(result.side==='buy'?'Mua tài sản: ':'Bán tài sản: ')+item.name}));
  trades.push({id:crypto.randomUUID(),assetId:item.id,assetType:item.type,date,asset:item.name,type:result.side,qty,price,amount:qty*price,realized,fee:allocatedFee,wallet:wallet.name});write(K.trades,trades);renderAll();
}
function tradeAssetType(t){if(t.assetType==='gold'||t.assetType==='stock')return t.assetType;const item=assets().find(x=>x.id===t.assetId)||assets().find(x=>x.name===t.asset);return item?.type==='stock'?'stock':'gold'}
function ensureInitialTrades(){let changed=false;assets().filter(x=>(x.type==='gold'||x.type==='stock')&&!x.closed&&A.num(x.qty)>0).forEach(x=>{const linked=trades.some(t=>t.assetId===x.id||(!t.assetId&&t.asset===x.name));if(!linked){trades.push({id:crypto.randomUUID(),assetId:x.id,assetType:x.type,asset:x.name||types[x.type],type:'buy',qty:A.num(x.qty),price:A.num(x.price),amount:val(x),realized:0,date:x.buyDate||today(),baseline:true});changed=true}});if(changed)write(K.trades,trades)}
function syncBaselineTrade(item){const base=trades.find(t=>t.baseline&&t.assetId===item.id);if(!base||trades.some(t=>t.assetId===item.id&&!t.baseline))return;base.asset=item.name||types[item.type];base.assetType=item.type;base.date=item.buyDate||base.date;base.qty=A.num(item.qty);base.price=A.num(item.price);base.amount=val(item);write(K.trades,trades)}
/* Dòng "ban đầu" hiển thị tên và ngày mua theo tài sản hiện tại; dữ liệu lưu trong lịch sử không bị sửa */
function tradeView(t){
  const item=assets().find(x=>x.id===t.assetId);
  return {name:item?.name||t.asset||'',date:t.baseline&&item?(item.buyDate||''):(t.date||'')};
}
/* Từng lần mua của một tài sản, để hiện đúng ngày ở Danh mục tài sản */
window.__buys=item=>{
  const own=trades.filter(t=>t.assetId===item.id),sum=side=>own.filter(t=>t.type===side).reduce((s,t)=>s+A.num(t.qty),0);
  const list=own.filter(t=>t.type==='buy').map(t=>({date:tradeView(t).date,qty:A.num(t.qty),price:A.num(t.price)}));
  /* Phần nắm giữ từ trước, chưa có dòng mua riêng trong lịch sử */
  const rest=A.num(item.qty)+sum('sell')-sum('buy');
  if(list.length&&rest>1e-9)list.push({date:item.buyDate||'',qty:rest,price:null});
  return list.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
};
/* Sửa ngày của một lần mua/bán đã ghi: chỉ đổi ngày, giữ nguyên khối lượng, giá và số dư */
async function editTradeDate(id){
  const trade=trades.find(t=>t.id===id);if(!trade)return;
  const old=tradeView(trade).date;
  const result=await openSheet({title:'Sửa ngày giao dịch',fields:[{name:'date',label:'Ngày giao dịch',type:'date',value:old,required:true}]});
  const date=result?.date;if(!date)return;
  if(date>today()){A.toast('Ngày giao dịch không được sau hôm nay');return}
  if(trade.baseline){const list=assets(),item=list.find(x=>x.id===trade.assetId);if(item){item.buyDate=date;saveAssets(list)}}
  else{
    const ledger=tx(),entry=ledger.find(x=>x.type==='trade'&&x.assetId===trade.assetId&&x.date===trade.date&&x.side===trade.type&&x.amount===Math.round(trade.qty*trade.price));
    if(entry){entry.date=date;saveTx(ledger)}
  }
  trade.date=date;write(K.trades,trades);renderAll();A.toast('Đã sửa ngày');
}
document.addEventListener('click',event=>{const id=event.target.closest('[data-trade-date]')?.dataset.tradeDate;if(id)editTradeDate(id)});
function renderTradeRows(id,type){
  const list=trades.filter(t=>tradeAssetType(t)===type).map(t=>({t,view:tradeView(t)})).sort((a,b)=>(b.view.date||'').localeCompare(a.view.date||''));
  const unit=type==='gold'?'lượng':'CP';
  $('#'+id).innerHTML=list.length?list.map(({t,view})=>{
    const sell=t.type==='sell';
    return '<tr class="trade-row"><td class="t-date">'+A.esc(A.dmy(view.date))+' <button type="button" class="btn icon-act" data-trade-date="'+A.esc(t.id)+'" aria-label="Sửa ngày giao dịch">'+window.__ic('edit')+'</button></td><td class="t-name">'+A.esc(view.name)+'</td><td class="t-type"><span class="trade-badge '+(sell?'sell':'buy')+'">'+(sell?'Bán':'Mua')+(t.baseline?' · ban đầu':'')+'</span></td><td class="num t-qty">'+A.fmtNum(t.qty,6)+'<span class="unit"> '+unit+'</span></td><td class="num t-price">'+vnd(t.price)+'</td><td class="num t-total">'+vnd(t.amount??(A.num(t.qty)*A.num(t.price)))+'</td><td class="num t-pl'+(sell?(t.realized<0?' loss':' gain'):' none')+'">'+(sell?vnd(t.realized):'—')+'</td></tr>';
  }).join(''):'<tr class="trade-empty"><td colspan="7" class="empty">Chưa có lịch sử '+(type==='gold'?'mua vàng':'mua cổ phiếu')+'.</td></tr>';
}
function renderTrades(){
  ensureInitialTrades();renderTradeRows('goldTradeList','gold');renderTradeRows('stockTradeList','stock');
}
function syncCurrentSnapshot(){const m=today().slice(0,7),sum=assets().filter(x=>x.type!=='debt').reduce((s,x)=>s+val(x),0)+loanTotalOutstanding(),idx=snaps.findIndex(x=>x.month===m);if(idx>=0&&snaps[idx].value===sum)return;if(idx>=0)snaps[idx]={month:m,value:sum};else snaps.push({month:m,value:sum});write(K.snaps,snaps)}
function renderAll(){A.renderInvestment();renderWallets();renderLoanPanel();const f=$('#categoryFilter'),previous=f?.value;const visible=categoryRecords.filter(record=>!record.hidden),all=new Map(tx().filter(item=>item.category).map(item=>{const record=categoryRecords.find(category=>category.id===item.categoryId)||ensureCategory(categoryType(item),item.category);return [record.id,record]}));if(f){f.innerHTML='<option value="">Tất cả danh mục</option>'+Array.from(all.values()).sort((a,b)=>a.name.localeCompare(b.name,'vi')).map(record=>'<option value="'+A.esc(record.id)+'">'+A.esc(record.name)+'</option>').join('');f.value=previous||''}if(!$('#periodWeek').dataset.bound){$('#periodWeek').onclick=()=>setReportMode('week');$('#periodMonth').onclick=()=>setReportMode('month');$('#prevMonth').onclick=()=>shiftReport(-1);$('#nextMonth').onclick=()=>shiftReport(1);$('#periodWeek').dataset.bound='1'}const range=reportRange();$('#periodWeek').classList.toggle('primary',range.mode==='week');$('#periodMonth').classList.toggle('primary',range.mode==='month');$('#donutTitle').textContent='Chi tiêu theo danh mục · '+manageRange().label;$('#cumulativeTitle').textContent='Số dư cộng dồn · '+manageRange().label;const jobs=[()=>A.renderTransactions(),renderWalletFlow,renderBudgets,chartExpenses,renderBars,renderCumulative,renderHealth,renderGoals,renderTargets,renderDue,renderTrades,()=>{syncCurrentSnapshot();renderSnapshots()},renderSections];jobs.forEach(fn=>{try{fn()}catch(error){console.error('Sổ đầu tư: không thể cập nhật một khối giao diện',error)}})}
function csvCell(x){return '\"'+String(x??'').replace(/\"/g,'\"\"')+'\"'}
function downloadCsv(name,rows){const csv='\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=u;a.download=name+'-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportCsv(){downloadCsv('so-dau-tu',[['THU CHI'],['date','type','amount','category','wallet','note'],...tx().map(t=>[t.date,t.type,t.amount,t.category,t.walletId||t.fromWallet||'',t.note]),[],['DANH MUC DAU TU'],['type','name','quantity','purchase_price','amount','date'],...assets().map(x=>[x.type,x.name,x.qty,x.price,x.amount,x.buyDate||x.startDate||x.asOf])])}function toggleDark(){document.documentElement.classList.toggle('dark');localStorage.setItem(K.dark,document.documentElement.classList.contains('dark')?'1':'0')}
function toggleBalances(){document.documentElement.classList.toggle('hide-balances');localStorage.setItem(K.hide,document.documentElement.classList.contains('hide-balances')?'1':'0')}
async function pinHash(p){if(!globalThis.crypto?.subtle)return 'plain:'+p;const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(p));return 'sha256:'+Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function pinOverlay(){
  if(!localStorage.getItem(K.pin)||document.querySelector('.pin-screen'))return;
  const overlay=document.createElement('div');overlay.className='pin-screen';
  overlay.innerHTML='<div class="pin-box"><h2>Sổ đầu tư đang khóa</h2><p>Nhập mã PIN từ 4 đến 6 số để mở ứng dụng.</p><input id="pinEntry" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" autocomplete="current-password"><p class="small">PIN chỉ che màn hình, không mã hóa dữ liệu.</p><button class="btn primary" id="pinUnlock">Mở khóa</button></div>';
  document.body.append(overlay);document.querySelector('.shell').style.filter='blur(8px)';
  $('#pinUnlock').onclick=async()=>{const value=$('#pinEntry').value,saved=localStorage.getItem(K.pin),hash=await pinHash(value);if(saved===hash||saved==='plain:'+value||saved===value){overlay.remove();document.querySelector('.shell').style.filter=''}else A.toast('PIN chưa đúng')};
}
async function setupPin(){
  const current=localStorage.getItem(K.pin);
  const fields=[];if(current)fields.push({name:'current',label:'PIN hiện tại',type:'password'});
  fields.push({name:'pin',label:'PIN mới (4–6 chữ số, để trống để tắt)',type:'password'});
  fields.push({name:'confirm',label:'Nhập lại PIN mới',type:'password'});
  const result=await openSheet({title:'Khóa màn hình',fields,render:form=>{form.insertAdjacentHTML('beforeend','<p class="note">Tự khóa lại khi quay về ứng dụng sau ít nhất 1 phút ở nền. PIN chỉ che màn hình, không mã hóa dữ liệu.</p>')}});if(!result)return;
  if(current){const hash=await pinHash(result.current);if(current!==hash&&current!=='plain:'+result.current&&current!==result.current){A.toast('PIN hiện tại chưa đúng');return}}
  if(!result.pin){localStorage.removeItem(K.pin);A.toast('Đã tắt khóa màn hình');return}
  if(!/^\d{4,6}$/.test(result.pin)||result.pin!==result.confirm){A.toast('PIN cần gồm 4–6 chữ số trùng nhau');return}
  localStorage.setItem(K.pin,await pinHash(result.pin));A.toast('Đã lưu PIN màn hình');
}
function refreshWallets(){const cash=allWallets().filter(w=>w.type!=='saving'),editing=tx().find(t=>t.id===window.__editingTxId);['#txWallet','#txToWallet'].forEach(sel=>{const el=$(sel);if(!el)return;const source=sel==='#txWallet',old=el.value,editingId=source?(editing?.walletId||editing?.fromWallet||''):(editing?.toWallet||''),selected=old||editingId,blank=source?'Chọn tài khoản tiền mặt':'Chọn tài khoản nhận tiền mặt',list=(source||$('#txType')?.value!=='transfer'?cash:cash.filter(w=>w.id!==($('#txWallet')?.value||''))).slice(),legacy=selected?assets().find(x=>x.type==='saving'&&'asset:'+x.id===selected):null;if(legacy)list.push({id:selected,name:(legacy.name||types.saving)+' · giao dịch cũ',balance:A.num(legacy.amount),legacy:true});el.innerHTML='<option value="">'+blank+'</option>'+list.map(w=>'<option value="'+A.esc(w.id)+'" '+(w.legacy?'disabled ':'')+'>'+A.esc(w.name)+' · '+vnd(w.balance)+'</option>').join('');el.value=list.some(w=>w.id===selected)?selected:'';if(!source&&$('#txType')?.value==='transfer'&&!el.value){const only=list.filter(w=>!w.legacy);if(only.length===1)el.value=only[0].id}})}function initTransactionExtras(){const type=$('#txType');if(!type||type.dataset.extrasInitialized==='1')return;type.dataset.extrasInitialized='1';if(!type.querySelector('option[value="transfer"]'))type.insertAdjacentHTML('beforeend','<option value="transfer">Chuyển</option>');if(!type.querySelector('option[value="credit"]'))type.insertAdjacentHTML('beforeend','<option value="credit">Mua trả sau</option>');if(!$('#txWallet')){$('#txNote').parentElement.insertAdjacentHTML('afterend',walletSelect('txWallet','','Ví nguồn / nhận')+walletSelect('txToWallet','','Ví nhận')+'<div class="field tx-wallet" id="debtFields" hidden><label for="txDebt">Khoản nợ được trả</label><select id="txDebt"></select><label for="txPrincipal">Phần gốc trả (₫)</label><input id="txPrincipal" type="text" inputmode="decimal" data-number="true" data-money="true" placeholder="Mặc định bằng toàn bộ khoản chi"></div>'+'<div class="field tx-wallet" id="creditFields" hidden><label for="txCreditDebt">Khoản nợ được ghi tăng</label><select id="txCreditDebt"></select><p class="note">Mua trước trả sau: số tiền cộng thêm vào dư nợ, không trừ ví nào.</p></div>'+'<div class="field tx-wallet" id="loanFields" hidden><label for="txLoanName">Tên người vay</label><input id="txLoanName" type="text" maxlength="80" placeholder="Ai vay khoản này?"><label for="txLoanDue">Hạn trả</label><input id="txLoanDue" type="date"><label for="txLoanRate">Lãi suất (%/năm)</label><input id="txLoanRate" type="text" inputmode="decimal" value="0"><p class="note">Khoản này sẽ tự thêm vào Khoản cho vay ở tab Đầu tư.</p></div>'+'<div class="field tx-wallet" id="recoverFields" hidden><label for="txLoanPick">Khoản cho vay được thu hồi</label><select id="txLoanPick"></select><label for="txRecoverPrincipal">Phần gốc thu (₫)</label><input id="txRecoverPrincipal" type="text" inputmode="decimal" data-number="true" data-money="true" placeholder="Mặc định: thu gốc tối đa dư nợ, còn lại là lãi"></div>')}const source=$('#txWallet'),dest=$('#txToWallet');refreshWallets();source.addEventListener('change',()=>refreshWallets());function updateForm(){refreshWallets();const transfer=type.value==='transfer',credit=type.value==='credit';source.hidden=false;source.parentElement.hidden=credit||!(transfer||allWallets().filter(wallet=>wallet.type!=='saving').length>1);dest.parentElement.hidden=!transfer;source.parentElement.classList.toggle('full',!transfer);const sourceLabel=source.parentElement.querySelector('label');if(sourceLabel)sourceLabel.textContent=transfer?'Tài khoản chuyển đi':type.value==='income'?'Tài khoản nhận tiền':'Tài khoản trừ tiền';const c=$('#txCategory');if(transfer){c.innerHTML='<option>Chuyển tiền</option>';c.disabled=true}else{c.disabled=false;const typeName=type.value==='income'?'income':'expense',records=categoryRecords.filter(record=>record.type===typeName&&!record.hidden),selectedId=c.value||window.__editingTxId&&tx().find(item=>item.id===window.__editingTxId)?.categoryId||'',legacy=tx().filter(item=>item.type===type.value&&item.category&&!records.some(record=>record.name===item.category)).map(item=>({id:categorySlug(typeName,item.category),name:item.category})),list=records.concat(legacy).sort((a,b)=>(a.name==='Khác')-(b.name==='Khác'));c.innerHTML=list.map(record=>'<option value="'+A.esc(record.id)+'">'+A.esc(record.name)+'</option>').join('');if(list.some(record=>record.id===selectedId))c.value=selectedId;else if(list[0])c.value=list[0].id}const debtOn=type.value==='expense'&&c.selectedOptions[0]?.textContent==='Trả nợ';$('#debtFields').hidden=!debtOn;
{const catName=c.selectedOptions[0]?.textContent,editingNow=!!window.__editingTxId;
$('#creditFields').hidden=!credit;
$('#txCreditDebt').innerHTML=assets().filter(x=>x.type==='debt').map(x=>'<option value="'+A.esc(x.id)+'">'+A.esc(x.name||'Khoản nợ')+' · dư nợ '+vnd(debtBalance(x))+'</option>').join('')||'<option value="">Chưa có khoản nợ — thêm ở Đầu tư › Nợ</option>';
$('#loanFields').hidden=!(type.value==='expense'&&catName==='Cho vay'&&!editingNow);
const pending=loans.filter(loan=>loan.status!=='xoa_no'&&loanOutstanding(loan)>0);
$('#recoverFields').hidden=!(type.value==='income'&&catName==='Thu hồi nợ'&&!editingNow);
const pick=$('#txLoanPick'),keep=pick.value;pick.innerHTML=pending.map(loan=>'<option value="'+A.esc(loan.id)+'">'+A.esc(loan.name)+' · còn '+vnd(loanOutstanding(loan))+'</option>').join('')||'<option value="">Chưa có khoản cho vay còn nợ</option>';if(keep&&pending.some(loan=>loan.id===keep))pick.value=keep;if(!credit&&!source.value){const auto=defaultCashWallet(true);if(auto){refreshWallets();source.value=auto.id}}if(transfer)refreshWallets();}$('#txDebt').innerHTML=assets().filter(x=>x.type==='debt').map(x=>'<option value="'+A.esc(x.id)+'">'+A.esc(x.name||'Khoản nợ')+' · còn '+vnd(window.__ledgerAPI?window.__ledgerAPI.debtBalance(x):x.amount)+'</option>').join('')||'<option value="">Chưa có khoản nợ</option>'}type.onchange=updateForm;$('#txCategory').onchange=updateForm;updateForm();
$('#saveTransaction').onclick=()=>{const amount=Math.round(A.parseMoney($('#txAmount').value)),tType=type.value,date=$('#txDate').value;if(!amount||!date){A.toast('Nhập ngày và số tiền lớn hơn 0');return}const id=window.__editingTxId||null,arr=tx(),old=id?arr.find(x=>x.id===id):null;if(id&&!old){A.toast('Không tìm thấy giao dịch đang sửa. Đóng form và mở lại để tránh tạo bản trùng.');return}if(tType==='credit'){const debtRef=$('#txCreditDebt').value;if(!debtRef){A.toast('Chọn khoản nợ để ghi tăng');return}const categoryRecord=categoryRecords.find(record=>record.id===$('#txCategory').value),creditEntry={id:id||crypto.randomUUID(),date,type:'credit',kind:'credit',amount,category:categoryRecord?.name||$('#txCategory').selectedOptions[0]?.textContent||'Khác',categoryId:$('#txCategory').value,note:$('#txNote').value.trim(),walletId:'',debtId:debtRef};A.setWeek(A.getWeek(date));saveTx(old?arr.map(x=>x.id===id?creditEntry:x):arr.concat(creditEntry));$('#transactionModal').classList.remove('open');window.__editingTxId=null;renderAll();A.toast('Đã ghi tăng dư nợ');return}if(!source.value&&tType!=='transfer'){const auto=defaultCashWallet(true);if(auto){refreshWallets();source.value=auto.id}}if(!source.value){A.toast(tType==='transfer'?'Chọn tài khoản chuyển đi':'Chọn tài khoản thu/chi');return}if(tType==='transfer'&&(!dest.value||dest.value===source.value)){A.toast(allWallets().filter(w=>w.type!=='saving').length<2?'Cần có ít nhất 2 ví để chuyển tiền. Thêm ví ở Đầu tư › Thêm khoản › Tiền mặt.':!dest.value?'Chọn ví nhận tiền':'Chọn hai tài khoản khác nhau');return}const linked=allWallets().find(w=>w.id===source.value);let available=linked?.balance||0;if(old){if(old.type==='income'&&old.walletId===source.value)available-=A.num(old.amount);if(old.type==='expense'&&old.walletId===source.value)available+=A.num(old.amount);if(old.type==='transfer'){if(old.fromWallet===source.value)available+=A.num(old.amount);if(old.toWallet===source.value)available-=A.num(old.amount)}}if(localStorage.getItem('so-dau-tu-block-overdraft')==='1'&&(tType==='expense'||tType==='transfer')&&amount>available){A.toast('Số dư tài khoản không đủ cho giao dịch này');return}const catText=$('#txCategory').selectedOptions[0]?.textContent;
if(!old&&tType==='expense'&&catText==='Cho vay'){const borrower=$('#txLoanName').value.trim();if(!borrower){A.toast('Nhập tên người vay');return}const loan={id:crypto.randomUUID(),name:borrower,principal:amount,loanDate:date,sourceWallet:source.value,dueDate:$('#txLoanDue').value,rate:A.parseQty($('#txLoanRate').value||'0'),note:$('#txNote').value.trim(),status:'dang_vay',repayments:[]},lend={id:crypto.randomUUID(),date,type:'expense',kind:'lend',amount,category:'Cho vay',categoryId:$('#txCategory').value,note:loan.note||('Cho vay: '+borrower),walletId:source.value,loanId:loan.id};A.setWeek(A.getWeek(date));$('#transactionModal').classList.remove('open');window.__editingTxId=null;saveLoanState(loans.concat(loan),arr.concat(lend));A.toast('Đã lưu và thêm vào Khoản cho vay');return}
if(!old&&tType==='income'&&catText==='Thu hồi nợ'){const loanId=$('#txLoanPick').value,loan=loans.find(item=>item.id===loanId);if(!loan){A.toast('Chọn khoản cho vay được thu hồi (hoặc tạo khoản cho vay trước)');return}const outstanding=loanOutstanding(loan),raw=$('#txRecoverPrincipal').value.trim(),principal=raw?Math.min(amount,money(raw)):Math.min(amount,outstanding);if(principal>outstanding){A.toast('Gốc thu hồi vượt quá dư nợ còn lại ('+vnd(outstanding)+')');return}const repayment={id:crypto.randomUUID(),date,principal,interest:amount-principal,receiveWallet:source.value,note:$('#txNote').value.trim()},updated={...loan,repayments:(loan.repayments||[]).concat(repayment)},repayEntry={id:repayment.id,date,type:'income',kind:'repay',amount,principalCollected:principal,category:'Thu hồi nợ',categoryId:$('#txCategory').value,note:repayment.note||('Thu hồi: '+loan.name),walletId:source.value,loanId,repaymentId:repayment.id};A.setWeek(A.getWeek(date));$('#transactionModal').classList.remove('open');window.__editingTxId=null;saveLoanState(loans.map(item=>item.id===loanId?updated:item),arr.concat(repayEntry));A.toast('Đã lưu và cập nhật Khoản cho vay');return}
const principalRaw=$('#txPrincipal').value,principal=Math.min(amount,principalRaw.trim()?money(principalRaw):amount),debtId=$('#txDebt').value;const entry={id:id||crypto.randomUUID(),loanMigrationHandled:old?.loanMigrationHandled,date,type:tType,amount,category:tType==='transfer'?'Chuyển tiền':(categoryRecords.find(record=>record.id===$('#txCategory').value)?.name||$('#txCategory').selectedOptions[0]?.textContent||'Khác'),categoryId:tType==='transfer'?'':$('#txCategory').value,note:$('#txNote').value.trim(),walletId:source.value,fromWallet:tType==='transfer'?source.value:'',toWallet:tType==='transfer'?dest.value:'',debtId:tType==='expense'&&$('#txCategory').selectedOptions[0]?.textContent==='Trả nợ'?debtId:'',principal:tType==='expense'&&$('#txCategory').selectedOptions[0]?.textContent==='Trả nợ'?principal:0};const next=old?arr.map(x=>x.id===id?entry:x):arr.concat(entry);applyTxChange(old,entry);A.setWeek(A.getWeek(entry.date));saveTx(next);$('#transactionModal').classList.remove('open');window.__editingTxId=null;renderAll();A.toast('Đã lưu giao dịch')};$('#transactionsBody').addEventListener('click',event=>{const loanId=event.target.closest('[data-open-loan]')?.dataset.openLoan;if(loanId)window.__loanAPI?.openLoan(loanId)});$('#transactionsBody').onclick=async event=>{
  const del=event.target.closest('[data-tx-delete]')?.dataset.txDelete,edit=event.target.closest('[data-tx-edit]')?.dataset.txEdit;
  if(del){const old=tx().find(item=>item.id===del);if(!old)return;if(['adjust','invest','trade','lend','repay'].includes(old.kind)){A.toast('Thay đổi giao dịch này từ khoản liên quan.');return}if(!await confirmSheet('Xóa giao dịch','Bạn có chắc muốn xóa giao dịch này?'))return;saveTx(tx().filter(item=>item.id!==del));renderAll();recordDeleteUndo('Đã xóa giao dịch',old,()=>{saveTx(tx().concat(old));renderAll()});return}
  if(edit){const old=tx().find(item=>item.id===edit);if(!old)return;if(['adjust','invest','trade','lend','repay'].includes(old.kind)){A.toast('Thay đổi giao dịch này từ khoản liên quan.');return}window.__editingTxId=old.id;$('#transactionTitle').textContent='Sửa giao dịch';$('#txDate').value=old.date;type.value=old.type;$('#txAmount').value=old.amount;$('#txNote').value=old.note||'';refreshWallets();type.dispatchEvent(new Event('change'));$('#txWallet').value=old.walletId||old.fromWallet||'';$('#txToWallet').value=old.toWallet||'';if(old.category&&old.type!=='transfer'){const categoryId=old.categoryId||window.__categoryAPI.idForTransaction(old);$('#txCategory').value=categoryId;$('#txCategory').dispatchEvent(new Event('change'))}$('#txDebt').value=old.debtId||'';if(old.type==='credit')$('#txCreditDebt').value=old.debtId||'';$('#txPrincipal').value=old.principal||'';$('#transactionModal').classList.add('open')}
};
}document.addEventListener('focusout',e=>{const el=e.target;if(!(el instanceof HTMLInputElement))return;if(el.dataset.money!==undefined&&el.value.trim())el.value=A.formatMoneyInput(el.value);else if(el.dataset.number!==undefined&&el.value.trim())el.value=A.formatQtyInput(el.value)});const originalInvestmentSave=$('#saveBtn').onclick;
const fieldsObserver=new MutationObserver(()=>injectFundingSource());fieldsObserver.observe($('#fields'),{childList:true,subtree:true});
function injectFundingSource(){const fields=$('#fields'),type=$('#type')?.value,modal=$('#modal');if(!fields)return;const id=modal?.dataset.assetId||null;if(['gold','stock','saving'].includes(type)&&!id&&!fields.querySelector('#assetFundingWallet')){const options=allWallets().map(wallet=>'<option value="'+A.esc(wallet.id)+'">'+A.esc(wallet.name)+' · '+vnd(wallet.balance)+'</option>').join('');fields.insertAdjacentHTML('beforeend','<div class="field full"><label for="assetFundingWallet">Nguồn tiền</label><select id="assetFundingWallet"><option value="">Tài sản có sẵn (không trừ ví)</option>'+options+'</select></div>')}}
$('#saveBtn').onclick=async()=>{const id=$('#modal').dataset.assetId||null,funding=$('#assetFundingWallet')?.value||'',old=id?assets().find(item=>item.id===id):null,desiredInput=$('#f-amount'),desired=desiredInput?A.parseMoney(desiredInput.value):null,oldBalance=old&&WALLET_TYPES.includes(old.type)?walletBalance(old):null;if(oldBalance!==null&&desired!==null&&desired!==oldBalance&&!await confirmSheet('Điều chỉnh số dư','Số dư hiện tại là '+vnd(oldBalance)+'. Tạo giao dịch điều chỉnh?','Tạo điều chỉnh'))return;if(!id&&funding&&localStorage.getItem('so-dau-tu-block-overdraft')==='1'){const type=$('#type').value,price=money($('#f-price')?.value||'0'),qty=A.parseQty($('#f-qty')?.value||'0'),fee=money($('#f-fee')?.value||'0'),amount=Math.round(type==='gold'?price*qty+fee:type==='stock'?price*qty:money($('#f-amount')?.value||'0')),wallet=allWallets().find(item=>item.id===funding);if(wallet&&amount>wallet.balance){A.toast('Số dư ví không đủ cho khoản đầu tư này');return}}const before=assets().map(item=>item.id);originalInvestmentSave();if($('#modal').classList.contains('open'))return;let after=assets(),found=id?after.find(item=>item.id===id):after.find(item=>!before.includes(item.id));if(!found)return;if(oldBalance!==null&&desired!==null&&desired!==oldBalance){after=after.map(item=>item.id===found.id?{...item,amount:old.amount,openingBalance:old.openingBalance}:item);A.setItems(after);saveTx(tx().concat({id:crypto.randomUUID(),date:today(),type:'adjust',kind:'adjust',amount:desired-oldBalance,walletId:walletIdFor(found),note:'Điều chỉnh số dư'}))}if(!id&&funding){const amount=Math.round(found.type==='gold'?money(found.price)*A.num(found.qty)+money(found.fee):found.type==='stock'?money(found.price)*A.num(found.qty):money(found.amount));if(amount)saveTx(tx().concat({id:crypto.randomUUID(),date:found.buyDate||found.startDate||today(),type:'invest',kind:'invest',amount,walletId:funding,assetId:found.id,note:'Đầu tư: '+(found.name||types[found.type])}))}if(found.type==='gold'||found.type==='stock')syncBaselineTrade(found);renderAll()};document.addEventListener('click',e=>{if(e.target.closest('[data-delete]'))setTimeout(renderAll,0)});function exportFullJson(){const backup={app:'so-dau-tu',version:2,exportedAt:new Date().toISOString(),investment:assets(),transactions:tx(),transactionBackup:read('thu-chi-v1-backup-before-week-edit',[]),categories:cat,categoryMeta:categoryMeta,budgets:budgets,goals:goals,targets:targets,snapshots:snaps,trades:trades,loans:loans,categoryRecords:categoryRecords,defaultBudgets:defaultBudgets,savingGoals:window.__manage.exportData(),reportPeriod:reportState,theme:localStorage.getItem('so-dau-tu-theme')||'auto'};const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='so-dau-tu-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);A.toast('Đã sao lưu đầy đủ dữ liệu')}
function importFullJson(){
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Chọn file sao lưu JSON');input.onchange=()=>{
    const file=input.files?.[0];if(!file){input.remove();return}const reader=new FileReader();
    reader.onerror=()=>{input.remove();A.toast('Safari không đọc được file JSON đã chọn')};
    reader.onload=async()=>{try{const data=JSON.parse(String(reader.result||''));if(!data||!Array.isArray(data.investment)||!Array.isArray(data.transactions))throw Error('format');if(!await confirmSheet('Khôi phục dữ liệu','Dữ liệu hiện có sẽ được thay thế. Tiếp tục?','Khôi phục'))return;A.setItems(data.investment);A.setTransactions(data.transactions);cat=data.categories||cat;categoryMeta=data.categoryMeta||{};budgets=data.budgets||{};goals=data.goals||[];targets=data.targets||{};snaps=data.snapshots||[];trades=data.trades||[];if(Array.isArray(data.loans)){loans=data.loans;write(LOAN_KEY,loans)}if(Array.isArray(data.categoryRecords)){categoryRecords=data.categoryRecords;categoryMap.clear();categoryRecords.forEach(record=>categoryMap.set(record.id,record));write(CATEGORY_KEY,categoryRecords)}if(data.defaultBudgets){defaultBudgets=data.defaultBudgets;write('thu-chi-default-budgets-v1',defaultBudgets)}if(Array.isArray(data.savingGoals))window.__manage.importData(data.savingGoals);if(data.reportPeriod){reportState=data.reportPeriod;saveReport()}if(data.theme)localStorage.setItem('so-dau-tu-theme',data.theme);write(K.cats,cat);write(K.categoryMeta,categoryMeta);write(K.budgets,budgets);write(K.goals,goals);write(K.targets,targets);write(K.snaps,snaps);write(K.trades,trades);localStorage.removeItem('so-dau-tu-report-categories-v1');migrateReportCategories();renderAll();A.toast('Đã khôi phục dữ liệu')}catch{A.toast('File JSON không đúng định dạng sao lưu')}finally{input.remove()}};
    reader.readAsText(file,'UTF-8')
  };document.body.append(input);input.click()
}
function backupBeforeLoanMigration(){
  const key='backup-before-loans-and-repayments';
  if(localStorage.getItem(key))return;
  const snapshot={};
  for(let index=0;index<localStorage.length;index++){
    const name=localStorage.key(index);
    snapshot[name]=localStorage.getItem(name);
  }
  localStorage.setItem(key,JSON.stringify(snapshot));
}

function loanPrincipalCollected(loan){
  return (loan.repayments||[]).reduce((sum,repayment)=>sum+money(repayment.principal),0);
}

function loanOutstanding(loan){
  if(loan.status==='xoa_no')return 0;
  return Math.max(0,money(loan.principal)-loanPrincipalCollected(loan));
}

function loanTotalOutstanding(){
  return loans.reduce((sum,loan)=>sum+loanOutstanding(loan),0);
}

function refreshLoanStatus(loan){
  if(loan.status!=='xoa_no')loan.status=loanOutstanding(loan)===0?'da_thu_hoi':'dang_vay';
  return loan;
}

function saveLoanState(nextLoans,nextTransactions=tx()){
  loans=nextLoans.map(refreshLoanStatus);
  write(LOAN_KEY,loans);
  saveTx(nextTransactions);
  renderAll();
  renderLoanPanel();
}

function loanCashflowSwitch(){
  return localStorage.getItem('so-dau-tu-count-lend-repay')!=='0';
}

function cashflowAmount(transaction,type){
  if(transaction.type!==type)return 0;
  if(loanCashflowSwitch())return money(transaction.amount);
  if(transaction.kind==='lend')return 0;
  if(transaction.kind==='repay'){
    return Math.max(0,money(transaction.amount)-money(transaction.principalCollected));
  }
  return money(transaction.amount);
}

function loanDateDays(date){
  if(!date)return null;
  const due=new Date(date+'T23:59:59');
  const now=new Date();
  now.setHours(0,0,0,0);
  return Math.ceil((due-now)/86400000);
}

/* Thu gọn/mở rộng các khu vực phụ trên điện thoại. Chỉ là tùy chọn hiển thị; máy tính luôn mở hết. */
const SECTION_KEY='so-dau-tu-ui-sections-v1';
const sectionPanels=()=>[
  {key:'debts',title:'Giá vàng & khoản nợ',panel:$('#debtBreakdown')?.closest('.panel'),info:()=>{const count=assets().filter(x=>x.type==='debt').length;return count?count+' khoản nợ':'Chưa có nợ'}},
  {key:'loans',title:'Khoản cho vay',panel:$('#loanPanel'),info:()=>{const open=loans.filter(loan=>loanOutstanding(loan)>0);return open.length?'Còn thu '+vnd(loanTotalOutstanding()):'Không còn nợ phải thu'}},
  {key:'trades',title:'Lịch sử mua/bán',panel:$('#goldTradeList')?.closest('.advanced-panel'),info:()=>trades.length+' lần ghi'},
  {key:'growth',title:'Tăng trưởng tổng tài sản',panel:$('#snapshotChart')?.closest('.advanced-panel'),info:()=>snaps.length+' tháng'},
  {key:'goals',title:'Mục tiêu & phân bổ',panel:$('#goalList')?.closest('.advanced-panel'),info:()=>goals.length?goals.length+' mục tiêu':'Tỷ trọng tài sản'}
];
function setSection(panel,open){panel.classList.toggle('folded',!open);panel.querySelector(':scope>.fold-toggle')?.setAttribute('aria-expanded',String(open))}
function initSections(){
  const saved=read(SECTION_KEY,{});
  sectionPanels().forEach(({key,title,panel})=>{
    if(!panel||panel.dataset.fold)return;panel.dataset.fold=key;panel.classList.add('foldable');
    const button=document.createElement('button');button.type='button';button.className='fold-toggle';
    button.innerHTML='<span class="fold-title">'+A.esc(title)+'</span><span class="fold-info"></span><span class="fold-arrow" aria-hidden="true">▾</span>';
    panel.prepend(button);setSection(panel,saved[key]===true);
    button.onclick=()=>{const open=panel.classList.contains('folded');setSection(panel,open);write(SECTION_KEY,{...read(SECTION_KEY,{}),[key]:open})};
  });
}
function renderSections(){sectionPanels().forEach(({panel,info})=>{const node=panel?.querySelector(':scope>.fold-toggle .fold-info');if(node)node.textContent=info()})}
function injectLoanPanel(){
  const home=$('#investmentExtras');
  if(!home||$('#loanPanel'))return;
  home.insertAdjacentHTML('afterbegin',
    '<section class="advanced-panel wide loan-panel" id="loanPanel">'+
      '<div class="panel-head"><div><h3>Khoản cho vay</h3><p class="small">Khoản phải thu của bạn, tính trong tổng tài sản.</p></div>'+
      '<button class="btn primary" id="addLoan">＋ Cho vay</button></div>'+ 
      '<div class="table-wrap loan-table-wrap"><table class="loan-table"><thead><tr><th>Người vay</th><th class="num">Gốc</th><th class="num">Đã thu gốc</th><th class="num">Còn nợ</th><th>Hạn trả</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody id="loanRows"></tbody></table></div>'+
    '</section>'
  );
  $('#addLoan').onclick=createLoan;
  $('#loanRows').onclick=handleLoanAction;
}

function renderLoanPanel(){
  const body=$('#loanRows');
  if(!body)return;
  body.innerHTML=loans.length?loans.map(loan=>{
    const collected=loanPrincipalCollected(loan);
    const outstanding=loanOutstanding(loan);
    const days=loanDateDays(loan.dueDate);
    const dueClass=days===null?'':days<0?'loan-overdue':days<=7?'loan-due-soon':'';
    const status=loan.status==='xoa_no'?'Đã xóa nợ':loan.status==='da_thu_hoi'?'Đã thu hồi':'Đang vay';
    const repayments=(loan.repayments||[]).map(repayment=>
      '<li><span>'+A.esc(A.dmy(repayment.date))+' · Gốc '+vnd(repayment.principal)+' · Lãi '+vnd(repayment.interest)+' · '+A.esc(walletName(repayment.receiveWallet))+'</span>'+ 
      '<span><button class="btn icon-act" data-repayment-edit="'+A.esc(loan.id)+'|'+A.esc(repayment.id)+'" aria-label="Sửa lần thu hồi">'+window.__ic('edit')+'</button> <button class="btn icon-act danger" data-repayment-delete="'+A.esc(loan.id)+'|'+A.esc(repayment.id)+'" aria-label="Xóa lần thu hồi">'+window.__ic('trash')+'</button></span></li>'
    ).join('');
    const details=repayments?'<details class="loan-repayments"><summary>Các lần thu hồi ('+(loan.repayments||[]).length+')</summary><ul>'+repayments+'</ul></details>':'';
    const actions='<button class="btn" data-loan-repay="'+A.esc(loan.id)+'" '+(outstanding===0?'disabled':'')+'>Thu hồi</button> '+
      '<button class="btn" data-loan-writeoff="'+A.esc(loan.id)+'" '+(outstanding===0||loan.status==='xoa_no'?'disabled':'')+'>Xóa nợ</button> '+
      '<button class="btn icon-act" data-loan-edit="'+A.esc(loan.id)+'" aria-label="Sửa khoản cho vay">'+window.__ic('edit')+'</button> '+
      '<button class="btn danger loan-remove" data-loan-delete="'+A.esc(loan.id)+'" aria-label="Xóa khoản cho vay">'+window.__ic('trash')+'</button>';
    const progress=Number(loan.principal)>0?Math.max(0,Math.min(100,collected/Number(loan.principal)*100)):0;
    return '<tr class="'+dueClass+'"><td data-label="Người vay"><strong>'+A.esc(loan.name)+'</strong><span class="loan-progress"><i style="width:'+progress+'%"></i></span><small>Đã thu '+A.fmtNum(progress)+'% gốc</small>'+details+'</td><td data-label="Gốc" class="num">'+vnd(loan.principal)+'</td><td data-label="Đã thu gốc" class="num">'+vnd(collected)+'</td><td data-label="Còn nợ" class="num">'+vnd(outstanding)+'</td><td data-label="Hạn trả">'+A.esc(A.dmy(loan.dueDate))+'</td><td data-label="Trạng thái">'+status+'</td><td data-label="Thao tác"><div class="loan-actions">'+actions+'</div></td></tr>';
  }).join(''):'<tr><td colspan="7" class="empty">Chưa có khoản cho vay nào.</td></tr>';
}

function walletName(id){
  const wallet=allWallets(true).find(item=>item.id===id);
  return wallet?.name||'Ví chưa xác định';
}

async function chooseLoanWallet(label,currentId=''){
  const wallets=allWallets();if(!wallets.length){A.toast('Tạo ví trước khi ghi nhận khoản vay.');return null}
  const result=await openSheet({title:label,fields:[{name:'walletId',label:'Ví',type:'select',value:currentId||wallets[0].id,options:wallets.map(wallet=>({value:wallet.id,label:wallet.name+' · '+vnd(wallet.balance)}))}]});
  return result?wallets.find(wallet=>wallet.id===result.walletId)||null:null;
}
async function createLoan(){
  const wallets=allWallets();if(!wallets.length){A.toast('Tạo ví trước khi ghi nhận khoản vay.');return}
  const result=await openSheet({title:'Cho vay',fields:[{name:'name',label:'Tên người vay',required:true},{name:'principal',label:'Gốc (₫)',type:'money',required:true},{name:'sourceWallet',label:'Ví nguồn',type:'select',options:wallets.map(wallet=>({value:wallet.id,label:wallet.name+' · '+vnd(wallet.balance)}))},{name:'loanDate',label:'Ngày cho vay',type:'date',value:today()},{name:'dueDate',label:'Hạn trả',type:'date'},{name:'rate',label:'Lãi suất (%/năm)',type:'number',value:'0'},{name:'note',label:'Ghi chú'}]});if(!result)return;
  const principal=money(result.principal),wallet=wallets.find(item=>item.id===result.sourceWallet);if(!wallet||principal<=0)return;
  if(localStorage.getItem('so-dau-tu-block-overdraft')==='1'&&principal>wallet.balance){A.toast('Số dư ví không đủ cho khoản cho vay này.');return}
  const loan={id:crypto.randomUUID(),name:result.name.trim(),principal,loanDate:result.loanDate,sourceWallet:wallet.id,dueDate:result.dueDate,rate:A.parseQty(result.rate||'0'),note:result.note.trim(),status:'dang_vay',repayments:[]};
  const entry={id:crypto.randomUUID(),date:loan.loanDate,type:'expense',kind:'lend',amount:principal,category:'Cho vay',note:loan.note||('Cho vay: '+loan.name),walletId:wallet.id,loanId:loan.id};saveLoanState(loans.concat(loan),tx().concat(entry));
}
async function editLoan(id){
  const loan=loans.find(item=>item.id===id);if(!loan||loan.status==='xoa_no')return;const wallets=allWallets();
  const result=await openSheet({title:'Sửa khoản cho vay',fields:[{name:'name',label:'Tên người vay',value:loan.name,required:true},{name:'principal',label:'Gốc (₫)',type:'money',value:A.formatCanonicalMoney(loan.principal)},{name:'sourceWallet',label:'Ví nguồn',type:'select',value:loan.sourceWallet,options:wallets.map(wallet=>({value:wallet.id,label:wallet.name}))},{name:'loanDate',label:'Ngày cho vay',type:'date',value:loan.loanDate||today()},{name:'dueDate',label:'Hạn trả',type:'date',value:loan.dueDate||''},{name:'rate',label:'Lãi suất (%/năm)',type:'number',value:String(loan.rate||0)},{name:'note',label:'Ghi chú',value:loan.note||''}]});if(!result)return;
  const principal=money(result.principal),linked=tx().filter(transaction=>transaction.kind==='lend'&&transaction.loanId===id),other=linked.slice(1).reduce((sum,transaction)=>sum+money(transaction.amount),0);
  if(principal<Math.max(loanPrincipalCollected(loan),other)){A.toast('Gốc mới không thể thấp hơn số đã thu.');return}
  const updated={...loan,name:result.name.trim()||loan.name,principal,sourceWallet:result.sourceWallet,loanDate:result.loanDate,dueDate:result.dueDate,rate:A.parseQty(result.rate||'0'),note:result.note.trim()};let changed=false;
  const transactions=tx().map(transaction=>{if(transaction.kind!=='lend'||transaction.loanId!==id||changed)return transaction;changed=true;return {...transaction,date:updated.loanDate,amount:principal-other,walletId:updated.sourceWallet,note:updated.note||('Cho vay: '+updated.name)}});
  saveLoanState(loans.map(item=>item.id===id?updated:item),transactions);
}
async function repayLoan(id){
  const loan=loans.find(item=>item.id===id);if(!loan||loan.status==='xoa_no')return;const outstanding=loanOutstanding(loan),wallets=allWallets();
  const result=await openSheet({title:'Thu hồi · '+loan.name,fields:[{name:'principal',label:'Gốc thu (tối đa '+vnd(outstanding)+' ₫)',type:'money',required:true},{name:'interest',label:'Lãi thu (₫)',type:'money',value:'0'},{name:'walletId',label:'Ví nhận',type:'select',options:wallets.map(wallet=>({value:wallet.id,label:wallet.name}))},{name:'date',label:'Ngày thu hồi',type:'date',value:today()},{name:'note',label:'Ghi chú'}]});if(!result)return;
  const principal=money(result.principal),interest=money(result.interest);if(principal>outstanding){A.toast('Gốc thu hồi vượt quá dư nợ còn lại.');return}const repayment={id:crypto.randomUUID(),date:result.date,principal,interest,receiveWallet:result.walletId,note:result.note.trim()},updated={...loan,repayments:(loan.repayments||[]).concat(repayment)},entry={id:repayment.id,date:repayment.date,type:'income',kind:'repay',amount:principal+interest,principalCollected:principal,category:'Thu hồi nợ',note:repayment.note||('Thu hồi: '+loan.name),walletId:repayment.receiveWallet,loanId:id,repaymentId:repayment.id};saveLoanState(loans.map(item=>item.id===id?updated:item),tx().concat(entry));
}
async function editRepayment(loanId,repaymentId){
  const loan=loans.find(item=>item.id===loanId),repayment=loan?.repayments?.find(item=>item.id===repaymentId);if(!loan||!repayment)return;
  const other=loanPrincipalCollected(loan)-money(repayment.principal),wallets=allWallets();
  const result=await openSheet({title:'Sửa lần thu hồi',fields:[{name:'principal',label:'Gốc thu (tối đa '+vnd(money(loan.principal)-other)+' ₫)',type:'money',value:A.formatCanonicalMoney(repayment.principal)},{name:'interest',label:'Lãi thu (₫)',type:'money',value:A.formatCanonicalMoney(repayment.interest)},{name:'walletId',label:'Ví nhận',type:'select',value:repayment.receiveWallet,options:wallets.map(wallet=>({value:wallet.id,label:wallet.name}))},{name:'date',label:'Ngày thu hồi',type:'date',value:repayment.date},{name:'note',label:'Ghi chú',value:repayment.note||''}]});if(!result)return;
  const principal=money(result.principal),interest=money(result.interest);if(principal>money(loan.principal)-other){A.toast('Tổng gốc thu hồi vượt quá số tiền cho vay.');return}
  const updated={...repayment,date:result.date,principal,interest,receiveWallet:result.walletId,note:result.note.trim()},updatedLoan={...loan,repayments:loan.repayments.map(item=>item.id===repaymentId?updated:item)};
  const transactions=tx().map(transaction=>transaction.kind==='repay'&&transaction.repaymentId===repaymentId?{...transaction,date:updated.date,amount:principal+interest,principalCollected:principal,walletId:updated.receiveWallet,note:updated.note||('Thu hồi: '+loan.name)}:transaction);saveLoanState(loans.map(item=>item.id===loanId?updatedLoan:item),transactions);
}
async function deleteRepayment(loanId,repaymentId){const loan=loans.find(item=>item.id===loanId);if(!loan||!await confirmSheet('Xóa lần thu hồi','Ví và dư nợ sẽ được tính lại.'))return;const updated={...loan,repayments:loan.repayments.filter(item=>item.id!==repaymentId)},transactions=tx().filter(transaction=>transaction.kind!=='repay'||transaction.repaymentId!==repaymentId);saveLoanState(loans.map(item=>item.id===loanId?updated:item),transactions)}
async function writeOffLoan(id){const loan=loans.find(item=>item.id===id),outstanding=loan?loanOutstanding(loan):0;if(!loan||outstanding<=0)return;if(!await confirmSheet('Xóa nợ','Xóa phần còn lại '+vnd(outstanding)+' khỏi tổng tài sản?','Xóa nợ'))return;saveLoanState(loans.map(item=>item.id===id?{...item,status:'xoa_no'}:item))}
async function deleteLoan(id){const loan=loans.find(item=>item.id===id);if(!loan||!await confirmSheet('Xóa khoản cho vay','Xóa khoản cho vay và các giao dịch liên kết của '+loan.name+'?'))return;saveLoanState(loans.filter(item=>item.id!==id),tx().filter(transaction=>transaction.loanId!==id))}
function focusLoan(id){
  const panel=$('#loanPanel');
  if(!panel)return;
  document.querySelector('[data-main-tab="investment"]')?.click();
  setSection(panel,true);
  panel.scrollIntoView({behavior:'smooth',block:'start'});
  const row=Array.from(panel.querySelectorAll('[data-loan-edit]')).find(button=>button.dataset.loanEdit===id)?.closest('tr');
  row?.classList.add('loan-highlight');
  setTimeout(()=>row?.classList.remove('loan-highlight'),1800);
}

function handleLoanAction(event){
  const target=event.target;
  const edit=target.closest('[data-loan-edit]')?.dataset.loanEdit;
  const repay=target.closest('[data-loan-repay]')?.dataset.loanRepay;
  const writeOff=target.closest('[data-loan-writeoff]')?.dataset.loanWriteoff;
  const remove=target.closest('[data-loan-delete]')?.dataset.loanDelete;
  const repaymentEdit=target.closest('[data-repayment-edit]')?.dataset.repaymentEdit;
  const repaymentDelete=target.closest('[data-repayment-delete]')?.dataset.repaymentDelete;
  if(edit)editLoan(edit);
  else if(repay)repayLoan(repay);
  else if(writeOff)writeOffLoan(writeOff);
  else if(remove)deleteLoan(remove);
  else if(repaymentEdit){const [loanId,repaymentId]=repaymentEdit.split('|');editRepayment(loanId,repaymentId);}
  else if(repaymentDelete){const [loanId,repaymentId]=repaymentDelete.split('|');deleteRepayment(loanId,repaymentId);}
}

function legacyLoanTransactions(){
  const oldCategories=['Cho vay','Hóa đơn điện, nước, phí dịch vụ'];
  return tx().filter(transaction=>!transaction.loanMigrationHandled&&!transaction.kind&&(
    (transaction.type==='expense'&&oldCategories.includes(transaction.category))||
    (transaction.type==='income'&&['Nhận hoàn trả tiền cho vay','Thu hồi nợ'].includes(transaction.category))
  )).sort((left,right)=>(left.date||'').localeCompare(right.date||''));
}

function runLoanMigration(){
  const pending=legacyLoanTransactions();
  if(!pending.length)return;
  const overlay=document.createElement('div');
  overlay.className='modal open loan-migration-modal';
  overlay.innerHTML='<div class="dialog loan-migration-dialog"><div class="panel-head"><div><h2>Kiểm tra giao dịch cho vay cũ</h2><p class="note">App không tự đoán. Chọn xử lý cho từng giao dịch; có thể bỏ qua và quyết định lần sau.</p></div></div><div class="loan-migration-list">'+pending.map(transaction=>{
    const isLend=transaction.type==='expense';
    const loanOptions=loans.map(loan=>'<option value="'+A.esc(loan.id)+'">'+A.esc(loan.name)+' · còn '+vnd(loanOutstanding(loan))+'</option>').join('');
    return '<article class="loan-migration-item" data-migration-item="'+A.esc(transaction.id)+'"><strong>'+A.esc(A.dmy(transaction.date))+' · '+A.esc(transaction.category)+' · '+vnd(transaction.amount)+'</strong><p>'+A.esc(transaction.note||'')+' · '+A.esc(walletName(transaction.walletId))+'</p><label>Cách xử lý<select data-migration-choice><option value="skip">Chọn sau</option><option value="new">Chuyển thành khoản cho vay mới</option><option value="existing">Gắn vào khoản cho vay có sẵn</option><option value="keep">Giữ nguyên là '+(isLend?'chi':'thu')+' thường</option></select></label><label class="migration-new" hidden>Tên người vay<input data-borrower type="text"></label><label class="migration-date" hidden>Ngày cho vay<input data-loan-date type="date" value="'+A.esc(transaction.date||today())+'"></label><label class="migration-existing" hidden>Khoản vay<select data-loan-select><option value="">Chọn khoản vay</option>'+loanOptions+'</select></label>'+(!isLend?'<label class="migration-principal" hidden>Phần gốc thu hồi (nhập rõ, không tự đoán)<input data-collected-principal type="text" inputmode="decimal"></label>':'')+'</article>';
  }).join('')+'</div><div class="form-actions"><button class="btn" data-migration-skip>Bỏ qua lần này</button><button class="btn primary" data-migration-save>Lưu lựa chọn</button></div></div>';
  document.body.append(overlay);
  overlay.addEventListener('change',event=>{
    const select=event.target.closest('[data-migration-choice]');
    if(!select)return;
    const item=select.closest('[data-migration-item]');
    const choice=select.value;
    item.querySelector('.migration-new').hidden=choice!=='new';
    item.querySelector('.migration-date').hidden=choice!=='new';
    item.querySelector('.migration-existing').hidden=choice!=='existing';
    const principal=item.querySelector('.migration-principal');
    if(principal)principal.hidden=choice==='skip'||choice==='keep';
  });
  overlay.querySelector('[data-migration-skip]').onclick=()=>overlay.remove();
  overlay.querySelector('[data-migration-save]').onclick=()=>{
    const updatedLoans=loans.map(loan=>({...loan,repayments:[...(loan.repayments||[])]}));
    const updatedTransactions=tx().map(transaction=>({...transaction}));
    for(const item of overlay.querySelectorAll('[data-migration-item]')){
      const id=item.dataset.migrationItem;
      const transaction=updatedTransactions.find(entry=>entry.id===id);
      const choice=item.querySelector('[data-migration-choice]').value;
      if(!transaction||choice==='skip')continue;
      if(choice==='keep'){transaction.loanMigrationHandled=true;continue;}
      const isLend=transaction.type==='expense';
      let loan=null;
      if(choice==='new'){
        const name=item.querySelector('[data-borrower]').value.trim();
        if(!name){A.toast('Nhập tên người vay cho giao dịch đã chọn.');return;}
        loan={id:crypto.randomUUID(),name,principal:isLend?money(transaction.amount):0,loanDate:item.querySelector('[data-loan-date]').value||transaction.date,sourceWallet:isLend?transaction.walletId:'',dueDate:'',rate:0,note:'Chuyển từ giao dịch cũ',status:'dang_vay',repayments:[]};
        if(!isLend){
          const principalInput=item.querySelector('[data-collected-principal]');
          const principalText=principalInput?.value.trim()||'';
          if(!principalText){A.toast('Nhập phần gốc thu hồi để phân loại giao dịch cũ.');return;}
          const collected=money(principalText);
          if(collected>money(transaction.amount)){A.toast('Gốc thu hồi không thể lớn hơn tổng tiền thu.');return;}
          loan.principal=collected;
        }
        updatedLoans.push(loan);
      }else{
        const loanId=item.querySelector('[data-loan-select]').value;
        loan=updatedLoans.find(entry=>entry.id===loanId);
        if(!loan||loan.status==='xoa_no'){A.toast('Chọn khoản cho vay đang còn hiệu lực.');return;}
      }
      if(isLend){
        if(choice==='existing'){
          loan.principal=money(loan.principal)+money(transaction.amount);
          if(!loan.loanDate||transaction.date<loan.loanDate)loan.loanDate=transaction.date;
        }
        transaction.kind='lend';
        transaction.loanId=loan.id;
      }else{
        const principalInput=item.querySelector('[data-collected-principal]');
        const principalText=principalInput?.value.trim()||'';
        if(!principalText){A.toast('Nhập phần gốc thu hồi để phân loại giao dịch cũ.');return;}
        const collected=money(principalText);
        if(choice==='new')loan.principal=collected;
        if(collected>loanOutstanding(loan)){A.toast('Gốc thu hồi vượt quá dư nợ khoản vay đã chọn.');return;}
        const repayment={id:transaction.id,date:transaction.date,principal:collected,interest:money(transaction.amount)-collected,receiveWallet:transaction.walletId,note:transaction.note||''};
        loan.repayments=(loan.repayments||[]).concat(repayment);
        transaction.kind='repay';
        transaction.loanId=loan.id;
        transaction.repaymentId=repayment.id;
        transaction.principalCollected=collected;
        transaction.category='Thu hồi nợ';
      }
      transaction.loanMigrationHandled=true;
      refreshLoanStatus(loan);
    }
    loans=updatedLoans;
    write(LOAN_KEY,loans);
    write(A.transactionKey,JSON.stringify(updatedTransactions));
    A.setTransactions(updatedTransactions);
    overlay.remove();
    renderAll();
    if(!legacyLoanTransactions().length)localStorage.setItem('so-dau-tu-loan-migration-v1','done');
  };
}

function injectWalletFlow(){
  if($('#walletFlow'))return;
  const anchor=$('#cashflowView');if(!anchor)return;
  anchor.insertAdjacentHTML('afterbegin','<section class="board" id="walletFlow" aria-label="Dòng tiền ví"><div class="board-main"><div class="hud-eyebrow">Dòng tiền ví · từ trước đến nay</div><span class="board-label">Tổng số dư các ví</span><div class="value board-hero" id="wfTotal">0 ₫</div><div class="board-flow"><div class="flow-line"><div><span class="flow-name">Tổng thu</span><div class="value" id="wfIncome">0 ₫</div></div><div class="hud-track"><i class="in" id="wfIncomeBar" style="width:0"></i></div></div><div class="flow-line"><div><span class="flow-name">Tổng chi</span><div class="value" id="wfExpense">0 ₫</div></div><div class="hud-track"><i class="out" id="wfExpenseBar" style="width:0"></i></div></div></div><div class="hud-tiles" id="wfTiles"></div></div><div class="board-side"><h3 style="margin-top:0">Theo từng ví</h3><ul class="board-top" id="wfList"></ul><p class="board-empty" style="margin:10px 0 0">Thanh: tỷ lệ tiền vào trên tổng vào và ra của ví. Không phụ thuộc tuần hay tháng đang xem.</p></div></section>');
  $('#wfList').onclick=async event=>{
    const actualId=event.target.closest('[data-wf-actual]')?.dataset.wfActual,openingId=event.target.closest('[data-wf-opening]')?.dataset.wfOpening,id=actualId||openingId;
    if(!id)return;
    const item=assets().find(entry=>entry.id===id);if(!item)return;
    const opening=storedMoney(item.openingBalance??item.amount),balance=walletBalance(item),movement=balance-opening;
    const field=value=>(value<0?'-':'')+A.formatCanonicalMoney(Math.abs(value));
    if(actualId){
      const result=await openSheet({title:'Khớp số dư thực tế · '+(item.name||'Ví'),fields:[{name:'actual',label:'Số dư thực tế hiện nay (₫). App tự chỉnh số dư đầu kỳ cho khớp, không tạo giao dịch.',type:'money',value:field(balance),required:true}]});
      if(!result)return;
      const actual=signedMoney(result.actual),next=actual-movement;
      A.updateItems(items=>items.map(entry=>entry.id===id?{...entry,openingBalance:next}:entry));renderAll();A.toast('Đã khớp số dư: '+vnd(actual));
    }else{
      const result=await openSheet({title:'Số dư đầu kỳ · '+(item.name||'Ví'),fields:[{name:'opening',label:'Số dư đầu kỳ (₫). Số dư hiện tại = đầu kỳ + biến động giao dịch ('+(movement<0?'−':'+')+vnd(Math.abs(movement))+').',type:'money',value:field(opening),required:true}]});
      if(!result)return;
      const next=signedMoney(result.opening);
      A.updateItems(items=>items.map(entry=>entry.id===id?{...entry,openingBalance:next}:entry));renderAll();A.toast('Số dư hiện tại: '+vnd(next+movement));
    }
  };
}
function renderWalletFlow(){
  const host=$('#walletFlow');if(!host)return;
  const all=allWallets(true),savingIds=new Set(all.filter(wallet=>wallet.type==='saving').map(wallet=>wallet.id)),wallets=allWallets().filter(wallet=>wallet.type!=='saving'),ids=new Set(wallets.map(wallet=>wallet.id)),list=tx();
  const rows=wallets.map(wallet=>{let inflow=0,outflow=0;list.forEach(t=>{const delta=transactionDeltas(t)[wallet.id]||0;if(delta>0)inflow+=delta;else if(delta<0)outflow-=delta});const asset=assets().find(item=>item.id===wallet.assetId);return {...wallet,inflow,outflow,opening:asset?storedMoney(asset.openingBalance??asset.amount):0}}).sort((a,b)=>b.balance-a.balance);
  /* Mọi con số đều lấy từ đúng các ví đang hiển thị: số dư đầu kỳ + thu − chi + khác = số dư hiện tại */
  let income=0,expense=0,other=0,looseCount=0,looseIn=0,looseOut=0;
  list.forEach(t=>{
    const mine=Object.entries(transactionDeltas(t)).filter(([id])=>ids.has(id)).reduce((sum,[,delta])=>sum+delta,0),touches=Object.keys(transactionDeltas(t)).some(id=>ids.has(id));
    if(t.type==='income'||t.type==='expense'){
      if(!touches){if(!savingIds.has(t.walletId)){looseCount++;if(t.type==='income')looseIn+=cashflowAmount(t,'income');else looseOut+=cashflowAmount(t,'expense')}return}
      const moved=Math.abs(mine),part=Math.min(cashflowAmount(t,t.type),moved);
      if(t.type==='income'){income+=part;other+=moved-part}else{expense+=part;other-=moved-part}
      return;
    }
    other+=mine;
  });
  const balance=rows.reduce((sum,row)=>sum+row.balance,0),opening=rows.reduce((sum,row)=>sum+row.opening,0),max=Math.max(income,expense,1),net=income-expense;
  $('#wfTotal').textContent=vnd(balance);$('#wfIncome').textContent=vnd(income);$('#wfExpense').textContent=vnd(expense);
  $('#wfIncomeBar').style.width=Math.min(100,income/max*100)+'%';$('#wfExpenseBar').style.width=Math.min(100,expense/max*100)+'%';
  const signedText=value=>(value<0?'−':value>0?'+':'')+vnd(Math.abs(value));
  const tile=(label,value,note)=>'<div class="hud-tile"><span>'+label+'</span><strong class="value">'+value+'</strong><small>'+note+'</small></div>';
  $('#wfTiles').innerHTML=tile('Số dư đầu kỳ',vnd(opening),'Sửa được ở từng ví bên dưới')+tile('Thu trừ chi',signedText(net),net<0?'Chi nhiều hơn thu':'Thu nhiều hơn chi')+tile('Biến động khác',signedText(other),'Chuyển sang sổ tiết kiệm, đầu tư, điều chỉnh số dư')+(looseCount?tile('Chưa gắn ví',String(looseCount)+' giao dịch','Thu '+vnd(looseIn)+' · Chi '+vnd(looseOut)+' — không tính vào số dư'):'');
  $('#wfList').innerHTML=rows.length?rows.map(row=>{const total=row.inflow+row.outflow,share=total?row.inflow/total*100:0;return '<li><div><span>'+A.esc(row.name)+'<small> · '+walletTypeName(row.type)+'</small></span><b class="value">'+vnd(row.balance)+'</b></div><div class="hud-track"><i style="width:'+share+'%"></i></div><small>Vào +'+vnd(row.inflow)+' · Ra −'+vnd(row.outflow)+' (gồm cả chuyển, đầu tư, điều chỉnh)</small><div class="mini-actions" style="margin-top:7px"><button class="btn" data-wf-actual="'+A.esc(row.assetId)+'">Khớp số dư thực tế</button><button class="btn" data-wf-opening="'+A.esc(row.assetId)+'">Sửa số dư đầu kỳ</button></div></li>'}).join(''):'<li class="board-empty">Chưa có ví.</li>';
}
function renderWallets(){
  const host=$('#walletPanel');if(!host)return;
  const wallets=allWallets(true).map(wallet=>({...wallet,item:assets().find(item=>item.id===wallet.assetId)}));
  host.innerHTML='<h3>Ví</h3><div class="wallet-setting"><label><input type="checkbox" id="blockOverdraft" '+(localStorage.getItem('so-dau-tu-block-overdraft')==='1'?'checked':'')+'> Chặn chi vượt số dư</label></div><button class="btn" id="addWallet">＋ Thêm ví</button>'+(wallets.length?wallets.map(wallet=>'<div class="wallet-row"><div><strong>'+A.esc(wallet.name)+'</strong><small>'+walletTypeName(wallet.type)+(wallet.item?.hidden?' · Đã ẩn':'')+'</small></div><strong class="'+(wallet.balance<0?'wallet-negative':'')+'">'+vnd(wallet.balance)+(wallet.balance<0?' · Ví đang âm':'')+'</strong><div class="wallet-actions"><button class="btn" data-wallet-edit="'+wallet.assetId+'">Sửa</button><button class="btn" data-wallet-check="'+wallet.assetId+'">Kiểm tra khớp số dư</button><button class="btn" data-wallet-hide="'+wallet.assetId+'">'+(wallet.item?.hidden?'Hiện':'Ẩn')+'</button></div></div>').join(''):'<p class="note">Chưa có ví.</p>');
  $('#blockOverdraft').onchange=event=>localStorage.setItem('so-dau-tu-block-overdraft',event.target.checked?'1':'0');
  $('#addWallet').onclick=async()=>{const result=await openSheet({title:'Thêm ví',fields:[{name:'name',label:'Tên ví',required:true},{name:'type',label:'Loại ví',type:'select',options:[{value:'cash',label:'Tiền mặt'},{value:'bank',label:'Ngân hàng'},{value:'ewallet',label:'Ví điện tử'},{value:'saving',label:'Sổ tiết kiệm'}]},{name:'balance',label:'Số dư đầu kỳ (₫)',type:'money',value:'0'}]});if(!result)return;const amount=money(result.balance);A.updateItems(list=>list.concat({id:crypto.randomUUID(),name:result.name.trim(),type:result.type,amount,openingBalance:amount}));renderAll()};
  host.onclick=async event=>{
    const edit=event.target.closest('[data-wallet-edit]')?.dataset.walletEdit,hide=event.target.closest('[data-wallet-hide]')?.dataset.walletHide,check=event.target.closest('[data-wallet-check]')?.dataset.walletCheck;
    if(edit){const wallet=assets().find(item=>item.id===edit);if(!wallet)return;const result=await openSheet({title:'Sửa ví',fields:[{name:'name',label:'Tên ví',value:wallet.name},{name:'type',label:'Loại ví',type:'select',value:wallet.type,options:[{value:'cash',label:'Tiền mặt'},{value:'bank',label:'Ngân hàng'},{value:'ewallet',label:'Ví điện tử'},{value:'saving',label:'Sổ tiết kiệm'}]}]});if(!result)return;A.updateItems(list=>list.map(item=>item.id===edit?{...item,name:result.name.trim()||item.name,type:result.type}:item));renderAll();return}
    if(hide){A.updateItems(list=>list.map(item=>item.id===hide?{...item,hidden:!item.hidden}:item));renderAll();return}
    if(check){const wallet=assets().find(item=>item.id===check);if(!wallet)return;const actual=await openSheet({title:'Kiểm tra khớp số dư · '+wallet.name,fields:[{name:'balance',label:'Số dư thực tế (₫)',type:'money',value:A.formatCanonicalMoney(walletBalance(wallet))}]});if(!actual)return;const delta=signedMoney(actual.balance)-walletBalance(wallet);if(!delta){A.toast('Số dư đã khớp');return}if(!await confirmSheet('Điều chỉnh số dư','Chênh lệch '+vnd(delta)+'. Tạo giao dịch điều chỉnh?','Tạo điều chỉnh'))return;saveTx(tx().concat({id:crypto.randomUUID(),date:today(),type:'adjust',kind:'adjust',amount:delta,walletId:walletIdFor(wallet),note:'Điều chỉnh số dư'}));renderAll()}
  };
}
function applyTheme(){const mode=localStorage.getItem('so-dau-tu-theme')||(localStorage.getItem(K.dark)==='1'?'dark':'auto');const dark=mode==='dark'||(mode==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark)}
function renderSettings(){const content=$('#settingsContent'),walletPanel=$('#walletPanel');if(!content)return;content.innerHTML='<section class="settings-card"><h3>Dữ liệu</h3><div class="settings-actions"><button class="btn" id="settingsExportJson">Xuất JSON</button><button class="btn" id="settingsImportJson">Nhập JSON</button><button class="btn" id="settingsExportCsv">Xuất CSV</button></div></section><section class="settings-card"><h3>Danh mục và ví</h3><div class="settings-actions"><button class="btn" id="settingsCategories">Danh mục</button><button class="btn" id="settingsWallets">Ví</button></div><div id="settingsWalletHost"></div></section><section class="settings-card"><h3>Giao diện và riêng tư</h3><label class="field"><span>Chế độ màu</span><select id="themeMode"><option value="auto">Tự động theo máy</option><option value="light">Sáng</option><option value="dark">Tối</option></select></label><label class="settings-check"><input type="checkbox" id="settingsHideBalances"> Ẩn số dư</label><button class="btn" id="settingsPin">Khóa màn hình (PIN)</button><p class="note">Khóa màn hình chỉ che màn hình, không mã hóa dữ liệu.</p></section><section class="settings-card"><h3>Cách tính</h3><label class="settings-check"><input type="checkbox" id="settingsLoanFlows"> Tính cả cho vay/thu hồi gốc vào tổng thu chi</label><button class="btn" id="settingsDefaultBudget">Ngân sách mặc định</button></section>';if(walletPanel)$('#settingsWalletHost').append(walletPanel);$('#themeMode').value=localStorage.getItem('so-dau-tu-theme')||'auto';$('#settingsHideBalances').checked=localStorage.getItem(K.hide)==='1';$('#settingsLoanFlows').checked=loanCashflowSwitch();$('#settingsExportJson').onclick=exportFullJson;$('#settingsImportJson').onclick=importFullJson;$('#settingsExportCsv').onclick=exportCsv;$('#settingsCategories').onclick=manageCategories;$('#settingsWallets').onclick=()=>{walletPanel.hidden=!walletPanel.hidden;renderWallets()};$('#settingsPin').onclick=setupPin;$('#settingsDefaultBudget').onclick=setDefaultBudget;$('#themeMode').onchange=event=>{localStorage.setItem('so-dau-tu-theme',event.target.value);applyTheme()};$('#settingsHideBalances').onchange=event=>{const hidden=event.target.checked;localStorage.setItem(K.hide,hidden?'1':'0');document.documentElement.classList.toggle('hide-balances',hidden);renderAll()};$('#settingsLoanFlows').onchange=event=>{localStorage.setItem('so-dau-tu-count-lend-repay',event.target.checked?'1':'0');renderAll()}}
const VIEWS=['investment','cashflow','manage'];let previousView='investment';function openSettings(){previousView=document.querySelector('[data-main-tab].active')?.dataset.mainTab||'investment';VIEWS.forEach(view=>$('#'+view+'View').hidden=true);$('#settingsScreen').hidden=false;renderSettings();window.scrollTo({top:0,behavior:'smooth'})}function closeSettings(){$('#settingsScreen').hidden=true;VIEWS.forEach(view=>$('#'+view+'View').hidden=view!==previousView)}
/* Giao diện mới cho form Thêm giao dịch (mobile-first). Chỉ thêm lớp hiển thị: các ô gốc (#txType, #txDate, #txAmount, #txCategory...) và hàm lưu giữ nguyên. */
function enhanceTransactionForm(){
  const modal=$('#transactionModal'),dialog=modal?.querySelector('.dialog'),grid=dialog?.querySelector('.form-grid');
  if(!grid||grid.dataset.enhanced)return;grid.dataset.enhanced='1';
  const type=$('#txType'),amount=$('#txAmount'),date=$('#txDate'),category=$('#txCategory'),note=$('#txNote'),save=$('#saveTransaction');
  const fieldOf=el=>el.closest('.field');
  const typeField=fieldOf(type),amountField=fieldOf(amount),dateField=fieldOf(date),catField=fieldOf(category),noteField=fieldOf(note);
  dialog.classList.add('tx-sheet');typeField.classList.add('tx-hidden');
  const pad=n=>String(n).padStart(2,'0'),isoOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const dmy2=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||'')?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(2,4):'';
  const group=digits=>digits.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  const ICONS={'Ăn uống':'🍜','Mua sắm':'🛍️','Đi lại':'🛵','Tiền nhà':'🏠','Hóa đơn (điện, nước, net)':'🧾','Góp quỹ':'🤝','Sức khỏe':'💊','Giáo dục':'📚','Giải trí':'🎬','Quà tặng/hiếu hỉ':'🎁','Trả nợ':'💳','Cho vay':'🤲','Lương':'💼','Thưởng':'🎉','Kinh doanh/làm thêm':'🧑‍💻','Lãi tiết kiệm':'📈','Cổ tức':'💰','Thu hồi nợ':'🔁','Khác':'⋯','Chuyển tiền':'↔️'};
  const iconOf=name=>ICONS[name]||'🏷️';

  /* 1. Thanh chọn loại giao dịch thay cho ô Loại */
  const LABELS={expense:'Chi',income:'Thu',transfer:'Chuyển',credit:'Mua trả sau'};
  const seg=document.createElement('div');seg.className='tx-seg';seg.setAttribute('role','tablist');
  seg.innerHTML=[...type.options].map(option=>'<button type="button" role="tab" data-v="'+option.value+'">'+(LABELS[option.value]||option.textContent)+'</button>').join('');
  grid.prepend(seg);
  seg.onclick=event=>{const button=event.target.closest('button[data-v]');if(!button)return;type.value=button.dataset.v;type.dispatchEvent(new Event('change'))};

  /* 2. Ô số tiền lớn + định dạng khi gõ */
  amountField.querySelector('label').textContent='Số tiền';
  amount.inputMode='numeric';amount.autocomplete='off';
  const wrap=document.createElement('div');wrap.className='tx-amount-wrap';amount.before(wrap);wrap.append(amount);
  const unit=document.createElement('span');unit.textContent='₫';wrap.append(unit);
  const chips=document.createElement('div');chips.className='tx-chips';
  chips.innerHTML=[20000,50000,100000,200000].map(value=>'<button type="button" data-amt="'+value+'">'+value/1000+'k</button>').join('');
  amountField.after(chips);
  chips.onclick=event=>{const button=event.target.closest('[data-amt]');if(!button)return;amount.value=group(button.dataset.amt);amount.dispatchEvent(new Event('input',{bubbles:true}));amount.focus({preventScroll:true})};
  amount.addEventListener('input',()=>{
    const caret=amount.selectionStart??amount.value.length,before=amount.value.slice(0,caret).replace(/\D/g,'').length,digits=amount.value.replace(/\D/g,'');
    amount.value=digits?group(String(Number(digits))):'';
    let position=0,seen=0;while(position<amount.value.length&&seen<before){if(/\d/.test(amount.value[position]))seen++;position++}
    try{amount.setSelectionRange(position,position)}catch{}
    refresh();
  });

  /* 3. Ngày hiển thị dd/mm/yy, mở lịch gốc khi chạm; chọn nhanh Hôm nay / Hôm qua */
  dateField.querySelector('label').textContent='Ngày';
  const dateBox=document.createElement('div');dateBox.className='tx-date';
  dateBox.innerHTML='<div class="tx-face"><span class="tx-date-text"></span><span aria-hidden="true">📅</span></div>';
  date.before(dateBox);dateBox.append(date);
  const dateText=dateBox.querySelector('.tx-date-text');
  const days=document.createElement('div');days.className='tx-days';
  days.innerHTML='<button type="button" data-day="0"></button><button type="button" data-day="1"></button>';
  grid.append(days);
  days.onclick=event=>{const button=event.target.closest('[data-day]');if(!button)return;const d=new Date();d.setDate(d.getDate()-Number(button.dataset.day));date.value=isoOf(d);date.dispatchEvent(new Event('input',{bubbles:true}));date.dispatchEvent(new Event('change',{bubbles:true}))};
  date.addEventListener('input',()=>refresh());date.addEventListener('change',()=>refresh());

  /* 4. Danh mục có biểu tượng: bấm ô để mở bảng chọn, ô <select> gốc vẫn giữ nguyên giá trị */
  catField.querySelector('label').textContent='Danh mục';
  const tile=document.createElement('button');tile.type='button';tile.className='tx-cat-btn';
  tile.innerHTML='<span class="ico"></span><span class="nm"></span><span aria-hidden="true">▾</span>';
  category.after(tile);category.classList.add('tx-hidden');
  tile.onclick=()=>{
    if(category.disabled)return;
    const overlay=document.createElement('div');overlay.className='modal open tx-cat-modal';
    overlay.innerHTML='<div class="dialog bottom-sheet tx-cat-sheet"><div class="panel-head"><h2>Chọn danh mục</h2><button class="icon-btn" type="button" aria-label="Đóng">×</button></div><div class="tx-cat-grid">'+[...category.options].map(option=>'<button type="button" class="tx-cat-item'+(option.value===category.value?' active':'')+'" data-v="'+A.esc(option.value)+'"><span class="ico">'+iconOf(option.textContent)+'</span><span>'+A.esc(option.textContent)+'</span></button>').join('')+'</div></div>';
    document.body.append(overlay);
    overlay.onclick=event=>{
      if(event.target===overlay||event.target.closest('.icon-btn')){overlay.remove();return}
      const item=event.target.closest('[data-v]');if(!item)return;
      category.value=item.dataset.v;category.dispatchEvent(new Event('change'));overlay.remove();
    };
  };
  category.addEventListener('change',()=>refresh());

  /* 5. Thứ tự hiển thị và trạng thái nút Lưu */
  const order=new Map([[seg,0],[amountField,1],[chips,2],[dateField,3],[catField,4],[days,5],[noteField,6]]);
  [...grid.children].forEach(el=>{el.style.order=order.has(el)?order.get(el):10});
  [amountField,chips,days,noteField,seg].forEach(el=>el.classList.add('tx-full'));
  function refresh(){
    const t=type.value;dialog.dataset.tx=t;
    seg.querySelectorAll('button').forEach(button=>{const on=button.dataset.v===t;button.classList.toggle('active',on);button.setAttribute('aria-selected',on?'true':'false')});
    const digits=amount.value.replace(/\D/g,'');if(amount.value&&amount.value!==group(String(Number(digits||0)))&&!/[.,]\d{1,2}$/.test(amount.value))amount.value=digits?group(String(Number(digits))):'';
    const value=A.parseMoney(amount.value)||0;
    chips.querySelectorAll('button').forEach(button=>button.classList.toggle('active',Number(button.dataset.amt)===value));
    save.disabled=!(value>0);
    dateText.textContent=dmy2(date.value)||'Chọn ngày';
    const today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);
    [[0,today,'Hôm nay'],[1,yesterday,'Hôm qua']].forEach(([n,d,label])=>{const button=days.querySelector('[data-day="'+n+'"]');button.textContent=label+' · '+dmy2(isoOf(d));button.classList.toggle('active',date.value===isoOf(d))});
    const option=category.selectedOptions[0],name=t==='transfer'?'Chuyển tiền':(option?.textContent||'Chọn danh mục');
    tile.querySelector('.ico').textContent=iconOf(name);tile.querySelector('.nm').textContent=name;tile.disabled=category.disabled||t==='transfer';
  }
  type.addEventListener('change',()=>refresh());
  new MutationObserver(()=>{if(modal.classList.contains('open'))refresh()}).observe(modal,{attributes:true,attributeFilter:['class']});
  refresh();
}
function installQuickEntry(){const quick=$('#quickAdd');if(quick)quick.onclick=()=>$('#addTransaction').click();$('#openSettings').onclick=openSettings;$('#closeSettings').onclick=closeSettings;$('#hideBalancesQuick').onclick=()=>{const hidden=!document.documentElement.classList.contains('hide-balances');document.documentElement.classList.toggle('hide-balances',hidden);localStorage.setItem(K.hide,hidden?'1':'0');renderAll()};}
function recordDeleteUndo(message,record,undo){const host=$('#toast');host.innerHTML='';const text=document.createElement('span');text.textContent=message;const button=document.createElement('button');button.className='toast-undo';button.textContent='Hoàn tác';button.onclick=()=>{undo();host.classList.remove('show')};host.append(text,button);host.classList.add('show');clearTimeout(window.__toastTimer);window.__toastTimer=setTimeout(()=>host.classList.remove('show'),5000)}
function installBackgroundLock(){let hiddenAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();return}if(hiddenAt&&Date.now()-hiddenAt>=60000&&localStorage.getItem(K.pin))pinOverlay();hiddenAt=0});const media=matchMedia('(prefers-color-scheme: dark)');media.addEventListener?.('change',()=>{if((localStorage.getItem('so-dau-tu-theme')||'auto')==='auto')applyTheme()})}

function init(){backupBeforeLoanMigration();if(!cat.income.includes('Thu hồi nợ')){cat.income.push('Thu hồi nợ');write(K.cats,cat)}window.__ledgerAPI={walletBalance,debtBalance};window.__loanAPI={totalOutstanding:loanTotalOutstanding,cashflowAmount,openLoan:focusLoan};migrateLedger();autoAttachCashWallet();if(localStorage.getItem('so-dau-tu-ledger-orphans')){A.toast('Đã chuyển giao dịch không tìm thấy ví vào Ví chưa xác định; các giao dịch được giữ lại.');localStorage.removeItem('so-dau-tu-ledger-orphans')}injectCashflowPanels();injectWalletFlow();mountManage();injectLoanPanel();initSections();renderLoanPanel();runLoanMigration();setTimeout(auditWeekDates,700);applyTheme();if(localStorage.getItem(K.hide)==='1')document.documentElement.classList.add('hide-balances');initTransactionExtras();enhanceTransactionForm();installQuickEntry();renderAll();renderSettings();installBackgroundLock();pinOverlay();if('serviceWorker' in navigator&&location.protocol!=='file:'){navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='UPDATE_AVAILABLE')A.toast('Có bản mới, tải lại trang để cập nhật')});navigator.serviceWorker.register('./sw.js').catch(()=>{})}maybeSnapshot();initDue()}
function maybeSnapshot(){if(!snaps.some(x=>x.month===today().slice(0,7)))saveSnapshot()}
init();
})();
