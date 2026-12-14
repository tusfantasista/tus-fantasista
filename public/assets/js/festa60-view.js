(()=>{
  const byId=id=>document.getElementById(id);
  const query=byId('query'),payment=byId('payment'),plan=byId('plan'),order=byId('order');
  const body=document.querySelector('tbody');
  let rows;
  const text=(row,index)=>row.cells[index].textContent;
  const normalize=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase();
  function filter(){
    let count=0;
    const sorted=rows.slice();
    if(order.selectedIndex===1)sorted.reverse();
    if(order.selectedIndex===2)sorted.sort((a,b)=>text(a,0).localeCompare(text(b,0),'ja'));
    for(const row of sorted){
      row.hidden=!normalize(text(row,0)).includes(normalize(query.value))||
        (!!payment.value&&payment.value!==text(row,3))|| (!!plan.value&&plan.value!==text(row,1));
      row.style.display=row.hidden?'none':'';
      if(!row.hidden)count++;
    }
    body.replaceChildren(...sorted);
    byId('count').textContent=count+'件 / 有効な申込 '+rows.length+'件';
  }
  function load(source){
    rows=Array.from(source.querySelectorAll('tbody tr'));
    for(const [control,index] of [[payment,3],[plan,1]]){
      const previous=control.value;
      const options=new Set(rows.map(r=>text(r,index)));
      if(previous)options.add(previous);
      control.replaceChildren(new Option('すべて',''),...Array.from(options,x=>new Option(x,x)));
      control.value=previous;
    }
    filter();
  }
  let busy=false;
  async function refresh(){
    if(busy)return;
    busy=true;
    try{
      const res=await fetch(location.pathname,{cache:'no-store',redirect:'error'});
      if(!res.ok)throw Error();
      const page=new DOMParser().parseFromString(await res.text(),'text/html');
      const dashboard=page.getElementById('dashboard');
      if(!dashboard||!page.querySelector('tbody'))throw Error();
      byId('dashboard').replaceWith(dashboard);
      load(page);
    }catch{
      byId('dashboard').querySelector('.admin-updated').textContent='更新できません。再読み込みしてログインを確認してください。';
    }finally{busy=false}
  }
  load(document);
  for(const control of [query,payment,plan,order])control.addEventListener('input',filter);
  byId('refresh').addEventListener('click',refresh);
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();
