const zone='Europe/Copenhagen';
const localParts=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export const localDate=at=>localParts.format(new Date(at)).slice(0,10);
export function nextDate(day){return new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10);}
export function midnight(day){
 const target=Date.parse(day+'T00:00:00Z');let at=target;
 for(let i=0;i<3;i++)at+=target-Date.parse(localParts.format(new Date(at)).replace(' ','T')+'Z');
 return at;
}
export function dayPrices(payload,day){
 if(!Array.isArray(payload?.points))throw Error('Ugyldigt prissvar.');
 const start=midnight(day),end=midnight(nextDate(day));
 const rows=payload.points.map(p=>({at:Date.parse(p.startsAt),value:p.totalOrePerKwh}));
 if(rows.some(p=>!Number.isFinite(p.at)||typeof p.value!=='number'||!Number.isFinite(p.value)))throw Error('Ugyldige prisdata.');
 const points=rows.filter(p=>p.at>=start&&p.at<end).sort((a,b)=>a.at-b.at);
 if(!points.length)return [];
 // Public current prices use quarter-hour intervals. Do not fill gaps or invent prices.
 if(points.length!==(end-start)/900000||points.some((p,i)=>p.at!==start+i*900000))throw Error('Dagens priser er ufuldstændige. Prøv igen senere.');
 return points;
}
export function hourlyPrices(points){
 if(points.length%4)throw Error('En hel time kræver fire kvarterspriser.');
 const hours=[];
 for(let i=0;i<points.length;i+=4){
  const group=points.slice(i,i+4),at=group[0].at;
  if(at%3600000!==0||group.some((p,j)=>p.at!==at+j*900000||!Number.isFinite(p.value)))throw Error('Timens kvarterspriser er ufuldstændige.');
  hours.push({at,value:group.reduce((sum,p)=>sum+p.value,0)/4});
 }
 return hours;
}
// Public website uses the app's default total-price limits (kr./kWh).
export const priceLevel=ore=>ore<0?'negative':ore<150?'low':ore<200?'medium':'high';
export function priceDate(day,now=Date.now()){
 const today=localDate(now);return day==='today'?today:day==='tomorrow'?nextDate(today):day;
}
export function forecastHours(payload,day,now=Date.now()){
 if(!payload)return [];
 const generated=Date.parse(payload.generatedAt);
 if(payload.source?.id!=='elpriser-v1'||!Number.isFinite(generated)||generated>now+300000||now-generated>6*3600000||!Array.isArray(payload.points)||payload.points.length>200)throw Error('Prognosen er ugyldig eller for gammel.');
 const rows=payload.points.map(p=>({at:Date.parse(p.startsAt),value:p.totalOrePerKwh,forecast:p.forecast,interval:p.intervalMinutes,provisional:p.forecastProvisional===true}));
 if(rows.some(p=>!Number.isFinite(p.at)||!Number.isFinite(p.value)||p.forecast!==true||p.interval!==60||p.at%3600000!==0))throw Error('Ugyldige prognosetal.');
 const start=midnight(day),end=midnight(nextDate(day)),hours=rows.filter(p=>p.at>=start&&p.at<end).sort((a,b)=>a.at-b.at);
 if(!hours.length)return [];
 if(hours.length!==(end-start)/3600000||hours.some((p,i)=>p.at!==start+i*3600000))throw Error('Prognosedagen er ufuldstændig.');
 return hours;
}
export function priceDay(payload,forecast,day,now=Date.now()){
 const points=dayPrices(payload,day);
 if(points.length)return {points,hours:hourlyPrices(points),summary:summarize(points,now),forecast:false,provisional:false};
 const hours=forecastHours(forecast,day,now);if(!hours.length)return null;
 const cheapest=hours.reduce((a,b)=>b.value<a.value?b:a);
 return {points:hours,hours,forecast:true,provisional:hours.some(p=>p.provisional),summary:{current:hours.find(p=>p.at<=now&&now<p.at+3600000)??null,average:hours.reduce((sum,p)=>sum+p.value,0)/hours.length,cheapest:{...cheapest,end:cheapest.at+3600000}}};
}
export function priceDays(payload,forecast,now=Date.now()){
 const days=[];let date=localDate(now);
 for(let i=0;i<7;i++,date=nextDate(date)){
  let view;try{view=payload?priceDay(payload,forecast,date,now):null;}catch{/* Mark missing/incomplete dates without inventing prices. */}
  days.push({date,value:i===0?'today':i===1?'tomorrow':date,label:i===0?'I dag':i===1?'I morgen':new Intl.DateTimeFormat('da-DK',{timeZone:zone,weekday:'short'}).format(new Date(midnight(date)+12*3600000)),dateLabel:new Intl.DateTimeFormat('da-DK',{timeZone:zone,day:'numeric',month:'short'}).format(new Date(midnight(date)+12*3600000)),kind:view?.forecast?'Prognose':view?'Offentliggjort':'Afventer'});
 }
 return days;
}
export function summarize(points,now=Date.now()){
 if(!points.length)return null;
 let cheapest=null;
 for(let i=0;i+3<points.length;i++){
  const window=points.slice(i,i+4);
  if(window.some((p,j)=>p.at!==window[0].at+j*900000))continue;
  const value=window.reduce((sum,p)=>sum+p.value,0)/4;
  if(!cheapest||value<cheapest.value)cheapest={at:window[0].at,end:window[3].at+900000,value};
 }
 return {current:points.find(p=>p.at<=now&&now<p.at+900000)??null,average:points.reduce((sum,p)=>sum+p.value,0)/points.length,cheapest};
}
export function chartGeometry(points){
 const values=points.map(p=>p.value),min=Math.min(0,...values),max=Math.max(0,...values),span=max-min||1;
 return {zero:max/span*100,bars:values.map(v=>({top:(max-Math.max(0,v))/span*100,height:Math.abs(v)/span*100,negative:v<0}))};
}
function priceChartInteraction(doc,chart){
 const tooltip=doc.querySelector('#price-tooltip');
 let selected=-1,touchStart;
 chart.removeAttribute('aria-hidden');chart.tabIndex=0;chart.setAttribute('role','group');
 chart.setAttribute('aria-label','Elpriser pr. time. Brug piletasterne til at vælge en søjle.');
 chart.setAttribute('aria-describedby','price-chart-help');
 function clear(){
  chart.querySelector('.is-selected')?.classList.remove('is-selected');chart.classList.remove('has-selection');
  selected=-1;tooltip.hidden=true;chart.setAttribute('aria-describedby','price-chart-help');
 }
 function show(index){
  const bars=chart.querySelectorAll('.price-bar'),bar=bars[index];if(!bar)return;
  if(selected===index&&!tooltip.hidden)return;
  chart.querySelector('.is-selected')?.classList.remove('is-selected');selected=index;
  bar.classList.add('is-selected');chart.classList.add('has-selection');
  const at=Number(bar.dataset.at),value=Number(bar.dataset.value);
  const date=new Intl.DateTimeFormat('da-DK',{timeZone:zone,day:'numeric',month:'long'}).format(new Date(at));
  const time=new Intl.DateTimeFormat('da-DK',{timeZone:zone,hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',hourCycle:'h23'});
  const end=new Intl.DateTimeFormat('da-DK',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at+3600000));
  tooltip.querySelector('[data-tooltip-date]').textContent=date;
  tooltip.querySelector('[data-tooltip-time]').textContent=time.format(new Date(at))+' – '+end;
  tooltip.querySelector('[data-tooltip-price]').textContent=new Intl.NumberFormat('da-DK',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100);
  tooltip.querySelector('[data-tooltip-kind]').textContent=bar.dataset.forecast==='true'?'Prognose · Ca.':'Offentliggjort timepris';
  tooltip.hidden=false;chart.setAttribute('aria-describedby','price-chart-help price-tooltip');
  const wrap=tooltip.parentElement,wrapRect=wrap.getBoundingClientRect(),rect=bar.getBoundingClientRect();
  const center=rect.left-wrapRect.left+rect.width/2;
  const left=Math.max(0,Math.min(wrap.clientWidth-tooltip.offsetWidth,center-tooltip.offsetWidth/2));
  tooltip.style.left=left+'px';tooltip.style.top=Math.max(0,chart.offsetTop+chart.clientHeight*parseFloat(bar.style.getPropertyValue('--bar-top'))/100-tooltip.offsetHeight-12)+'px';
  tooltip.style.setProperty('--tooltip-arrow',Math.max(12,Math.min(tooltip.offsetWidth-12,center-left))+'px');
 }
 function indexAt(x){
  const rect=chart.getBoundingClientRect(),count=chart.querySelectorAll('.price-bar').length;
  return Math.max(0,Math.min(count-1,Math.floor((x-rect.left)/rect.width*count)));
 }
 chart.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')show(indexAt(e.clientX));});
 chart.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clear();});
 chart.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchStart={x:e.clientX,y:e.clientY};});
 chart.addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&touchStart&&Math.hypot(e.clientX-touchStart.x,e.clientY-touchStart.y)<10)show(indexAt(e.clientX));touchStart=null;});
 chart.addEventListener('pointercancel',()=>{touchStart=null;});
 chart.addEventListener('keydown',e=>{
  const count=chart.querySelectorAll('.price-bar').length;if(!count)return;
  if(e.key==='Escape'){clear();return;}
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();show(e.key==='Home'?0:e.key==='End'?count-1:Math.max(0,Math.min(count-1,selected<0?0:selected+(e.key==='ArrowRight'?1:-1))));
 });
 chart.addEventListener('blur',clear);
 doc.addEventListener('pointerdown',e=>{if(!chart.contains(e.target))clear();});
 doc.defaultView.addEventListener('resize',clear);
 return clear;
}
export async function startPricePage(doc=document){
 const root=doc.querySelector('[data-price-page]');if(!root)return;
 const area=root.querySelector('#price-area'),supplier=root.querySelector('#price-supplier'),status=root.querySelector('#price-status'),results=root.querySelector('#price-results'),retry=root.querySelector('#price-retry'),navigation=root.querySelector('.price-days');
 let selectedDay=root.dataset.priceDay??'today',suppliers=[],controller,revision=0,loadedDate='',lastFetch=0,cache,forecastPending=false,forecastFailed=false;
 const clearSelection=priceChartInteraction(doc,root.querySelector('#price-chart'));
 const money=v=>new Intl.NumberFormat('da-DK',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v/100);
 const time=at=>new Intl.DateTimeFormat('da-DK',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
 const dated=at=>new Intl.DateTimeFormat('da-DK',{timeZone:zone,day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(at));
 const interval=(at,duration=900000)=>new Intl.DateTimeFormat('da-DK',{timeZone:zone,hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',hourCycle:'h23'}).format(new Date(at))+' – '+time(at+duration);
 const setText=(selector,text)=>{root.querySelector(selector).textContent=text;};
 const request=async(url,signal)=>{const response=await fetch(url,{signal,credentials:'omit',headers:{Accept:'application/json'}});if(!response.ok)throw Error('Prisdata er midlertidigt utilgængelige. Prøv igen senere.');return response.json();};
 function populate(){const previous=supplier.value,choices=suppliers.filter(s=>s.area===area.value);supplier.replaceChildren(...choices.map(s=>{const o=doc.createElement('option');o.value=s.id;o.textContent=s.name;return o;}));const preferred=choices.some(s=>s.id===previous)?previous:area.value==='DK1'?'n1_c':'radius_c';if(choices.some(s=>s.id===preferred))supplier.value=preferred;}
 function renderDays(){
  const days=priceDays(cache?.payload,cache?.forecast);
  if(!days.some(d=>d.value===selectedDay))selectedDay='today';
  const buttons=[...navigation.querySelectorAll('button[data-price-day]')];
  if(buttons.length!==7||buttons.some((b,i)=>b.dataset.priceDay!==days[i].value))navigation.replaceChildren(...days.map(d=>{const b=doc.createElement('button');b.type='submit';b.name='day';b.value=d.value;b.dataset.priceDay=d.value;b.append(doc.createElement('span'),doc.createElement('span'),doc.createElement('small'));return b;}));
  [...navigation.children].forEach((button,i)=>{const day=days[i];button.setAttribute('aria-pressed',String(selectedDay===day.value));button.setAttribute('aria-label',i<2?day.label:day.label+' '+day.dateLabel+', '+day.kind);button.dataset.kind=day.kind;button.children[0].textContent=day.label;button.children[1].textContent=day.dateLabel;button.children[2].textContent=day.kind;});
 }
 function render(){
  clearSelection();renderDays();root.dataset.priceDay=selectedDay;retry.hidden=true;
  setText('#price-forecast-status',forecastPending?'Henter prognoser…':forecastFailed?'Prognosen er midlertidigt utilgængelig. Offentliggjorte priser vises fortsat.':'');
  if(!cache)return;
  try{
   const now=Date.now(),day=priceDate(selectedDay,now),view=priceDay(cache.payload,cache.forecast,day,now);
   if(!view){results.hidden=true;status.textContent=forecastPending?'Henter prognosen for den valgte dag…':'Priserne for den valgte dag er endnu ikke tilgængelige. Prøv igen senere.';retry.hidden=forecastPending;return;}
   const {hours,points,summary,forecast,provisional}=view,approx=forecast?'Ca. ':'';
   const chosen=suppliers.find(s=>s.id===supplier.value);
   setText('#price-date',new Intl.DateTimeFormat('da-DK',{timeZone:zone,weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(hours[0].at)));
   setText('#price-kind',forecast?'Prognose · Ca.'+(provisional?' · Under indkøring':''):'Offentliggjorte priser');
   root.querySelector('#price-kind').dataset.forecast=String(forecast);
   setText('#price-current',summary.current?approx+money(summary.current.value):'—');setText('#price-current-time',summary.current?interval(summary.current.at,forecast?3600000:900000):'Intet aktuelt interval på den valgte dag');
   setText('#price-average',approx+money(summary.average));setText('#price-cheapest',approx+money(summary.cheapest.value));setText('#price-cheapest-label',forecast?'Billigste forventede time':'Billigste sammenhængende time');
   setText('#price-average-note',forecast?'Gennemsnit af dagens timeprognoser':'Gennemsnit af dagens kvarterer');
   setText('#price-cheapest-time',interval(summary.cheapest.at,summary.cheapest.end-summary.cheapest.at));
   const geometry=chartGeometry(hours),chart=root.querySelector('#price-chart');chart.style.setProperty('--points',hours.length);chart.style.setProperty('--zero',geometry.zero+'%');
   chart.replaceChildren(...hours.map((p,i)=>{const bar=doc.createElement('span'),fill=doc.createElement('i'),g=geometry.bars[i];bar.className='price-bar';bar.dataset.negative=String(g.negative);bar.dataset.level=priceLevel(p.value);bar.dataset.forecast=String(forecast);bar.dataset.at=p.at;bar.dataset.value=p.value;bar.style.setProperty('--bar-top',g.top+'%');bar.style.setProperty('--bar-height',g.height+'%');bar.append(fill);return bar;}));
   root.querySelector('.price-axis').replaceChildren(...[0,.25,.5,.75,1].map(f=>{const label=doc.createElement('span');label.textContent=f===1?'24.00':time(hours[Math.floor(f*hours.length)].at);return label;}));
   setText('#price-table-summary',forecast?'Se alle timeprognoser som tabel':'Se alle kvarterspriser som tabel');setText('#price-table-caption',forecast?'Prisprognoser på den valgte dag · dansk tid':'Elpriser på den valgte dag · dansk tid');
   root.querySelector('#price-table-body').replaceChildren(...points.map(p=>{const row=doc.createElement('tr');for(const text of [interval(p.at,forecast?3600000:900000),approx+money(p.value)]){const cell=doc.createElement('td');cell.textContent=text;row.append(cell);}return row;}));
   status.textContent=chosen.name+' · '+chosen.area+' · '+(forecast?'Prognose fra '+dated(Date.parse(cache.forecast.generatedAt)):'Hentet '+dated(lastFetch))+'.';results.hidden=false;
  }catch(error){results.hidden=true;status.textContent=error.message;retry.hidden=false;}
 }
 async function load(){
  const currentRevision=++revision;controller?.abort();controller=new AbortController();const abort=controller;
  const timeout=setTimeout(()=>abort.abort(),30000);clearSelection();retry.hidden=true;root.setAttribute('aria-busy','true');root.dataset.forecastState='loading';forecastPending=true;forecastFailed=false;
  if(!cache)status.textContent='Henter offentliggjorte priser og prognoser…';
  try{
   if(!suppliers.length){const body=await request('/api/grid/lookup?operation=suppliers',abort.signal);if(!Array.isArray(body.suppliers)||!body.suppliers.length||body.suppliers.some(s=>typeof s.id!=='string'||typeof s.name!=='string'||!['DK1','DK2'].includes(s.area)))throw Error('Listen over netselskaber kunne ikke hentes.');suppliers=body.suppliers;populate();}
   const chosen=suppliers.find(s=>s.id===supplier.value&&s.area===area.value);if(!chosen)throw Error('Vælg et netselskab for at se priser.');
   const query={supplierId:chosen.id,priceArea:chosen.area};
   const forecastRequest=request('/api/grid/lookup?'+new URLSearchParams({operation:'forecast',...query}),abort.signal).then(body=>{forecastHours(body,localDate(Date.now()));return {body};}).catch(()=>({failed:true}));
   const payload=await request('/api/grid/lookup?'+new URLSearchParams({operation:'prices',...query}),abort.signal);if(currentRevision!==revision)return;
   if(payload.supplier?.id!==chosen.id)throw Error('Prisdata matcher ikke det valgte netselskab.');
   loadedDate=localDate(Date.now());lastFetch=Date.now();cache={payload,forecast:null};render();
   const prediction=await forecastRequest;if(currentRevision!==revision)return;
   forecastPending=false;forecastFailed=prediction.failed===true;cache.forecast=prediction.body??null;root.dataset.forecastState=forecastFailed?'failed':'ready';render();
  }catch(error){if(currentRevision!==revision)return;abort.abort();cache=null;forecastPending=false;forecastFailed=true;results.hidden=true;status.textContent=error.name==='AbortError'?'Det tog for lang tid at hente priserne. Prøv igen.':error.message;retry.hidden=false;root.dataset.forecastState='failed';}
  finally{clearTimeout(timeout);if(currentRevision===revision)root.setAttribute('aria-busy','false');}
 }
 function changeSupplier(){cache=null;results.hidden=true;load();}
 area.addEventListener('change',()=>{populate();changeSupplier();});supplier.addEventListener('change',changeSupplier);retry.addEventListener('click',()=>load());
 navigation.addEventListener('click',event=>{const button=event.target.closest('button[data-price-day]');if(!button)return;event.preventDefault();selectedDay=button.dataset.priceDay;render();});
 const refresh=()=>{if(!doc.hidden&&(localDate(Date.now())!==loadedDate||Date.now()-lastFetch>=300000))load();};
 const timer=setInterval(refresh,300000);doc.addEventListener('visibilitychange',refresh);window.addEventListener('pagehide',()=>{clearInterval(timer);controller?.abort();},{once:true});
 await load();
}
if(typeof document!=='undefined')startPricePage();
