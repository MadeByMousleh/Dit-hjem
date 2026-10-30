import {readFile} from 'node:fs/promises';
import {ENERGINET_GRID_SUPPLIERS} from './energinet-tariff-catalog.mjs';
import {priceDay,priceDays,priceDate,priceLevel,chartGeometry} from '../../public/landing/prices.mjs';
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const time=at=>new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
const interval=(at,duration=900000)=>new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',hourCycle:'h23'}).format(new Date(at))+' – '+time(at+duration);
const money=value=>new Intl.NumberFormat('da-DK',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100);
const dated=at=>new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',dateStyle:'long',timeStyle:'short'}).format(new Date(at));
const setText=(html,id,text)=>html.replace(new RegExp('(<[^>]+id="'+id+'"[^>]*>)[\\s\\S]*?(</[^>]+>)'),(_,open,close)=>open+escape(text)+close);
export function pricePageSelection(query={},now=Date.now()){
 for(const key of ['priceArea','supplierId','day'])if(query[key]!==undefined&&typeof query[key]!=='string')throw Object.assign(Error('Ugyldigt prisvalg.'),{status:400});
 const area=query.priceArea??'DK1',day=query.day??'today';
 if(!['DK1','DK2'].includes(area)||!priceDays(null,null,now).some(d=>d.value===day))throw Object.assign(Error('Ugyldigt prisområde eller dag.'),{status:400});
 const supplier=ENERGINET_GRID_SUPPLIERS.find(s=>s.id===(query.supplierId??(area==='DK1'?'n1_c':'radius_c')));
 if(!supplier||supplier.area!==area)throw Object.assign(Error('Vælg et netselskab i det valgte prisområde.'),{status:400});
 return {area,day,supplier};
}
export function renderPricePage(template,{selection,payload,forecastPayload,forecastError=false,now=Date.now(),error}={}){
 let html=template;
 if(!selection)return setText(html,'price-status',error??'Priserne er midlertidigt utilgængelige. Prøv igen senere.');
 const {area,day,supplier}=selection;
 html=html.replace('data-price-page>','data-price-page data-price-day="'+escape(day)+'">');
 html=html.replace(/<option value="(DK[12])"[^>]*>/g,(_,value)=>'<option value="'+value+'"'+(value===area?' selected':'')+'>');
 html=html.replace(/(<select id="price-supplier"[^>]*>)[\s\S]*?<\/select>/,(_,open)=>open+ENERGINET_GRID_SUPPLIERS.map(s=>'<option value="'+escape(s.id)+'"'+(s.id===supplier.id?' selected':'')+'>'+escape(s.name+' · '+s.area)+'</option>').join('')+'</select>');
 html=html.replace(/(<div class="price-days"[^>]*>)[\s\S]*?<\/div>/,(_,open)=>open+priceDays(payload,forecastPayload,now).map((d,i)=>'<button type="submit" name="day" value="'+d.value+'" data-price-day="'+d.value+'" data-kind="'+d.kind+'" aria-label="'+escape(i<2?d.label:d.label+' '+d.dateLabel+', '+d.kind)+'" aria-pressed="'+String(d.value===day)+'"><span>'+escape(d.label)+'</span><span>'+escape(d.dateLabel)+'</span><small>'+d.kind+'</small></button>').join('')+'</div>');
 if(error)return setText(html,'price-status',error);
 if(payload?.supplier?.id!==supplier.id)throw Error('Prisdata matcher ikke det valgte netselskab.');
 html=setText(html,'price-forecast-status',forecastError?'Prognosen er midlertidigt utilgængelig. Offentliggjorte priser vises fortsat.':'');
 const view=priceDay(payload,forecastPayload,priceDate(day,now),now);
 if(!view)return setText(html,'price-status',day==='tomorrow'?'Morgendagens priser er endnu ikke tilgængelige. Prøv igen senere.':'Priserne for den valgte dag er endnu ikke tilgængelige. Prøv igen senere.');
 const {points,hours,summary,forecast,provisional}=view,geometry=chartGeometry(hours),approx=forecast?'Ca. ':'';
 html=html.replace('id="price-results" class="price-results" hidden','id="price-results" class="price-results"');
 html=setText(html,'price-kind',forecast?'Prognose · Ca.'+(provisional?' · Under indkøring':''):'Offentliggjorte priser');
 html=setText(html,'price-date',new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(hours[0].at)));
 html=setText(html,'price-status',supplier.name+' · '+area+' · '+(forecast?'Prognose fra '+dated(Date.parse(forecastPayload.generatedAt)):'Hentet '+dated(now))+'.');
 html=setText(html,'price-current',summary.current?approx+money(summary.current.value):'—');
 html=setText(html,'price-current-time',summary.current?interval(summary.current.at,forecast?3600000:900000):'Intet aktuelt interval på den valgte dag');
 html=setText(html,'price-average',approx+money(summary.average));html=setText(html,'price-cheapest',approx+money(summary.cheapest.value));
 html=setText(html,'price-average-note',forecast?'Gennemsnit af dagens timeprognoser':'Gennemsnit af dagens kvarterer');
 html=setText(html,'price-cheapest-label',forecast?'Billigste forventede time':'Billigste sammenhængende time');
 html=setText(html,'price-cheapest-time',interval(summary.cheapest.at,summary.cheapest.end-summary.cheapest.at));
 html=setText(html,'price-table-summary',forecast?'Se alle timeprognoser som tabel':'Se alle kvarterspriser som tabel');
 html=setText(html,'price-table-caption',forecast?'Prisprognoser på den valgte dag · dansk tid':'Elpriser på den valgte dag · dansk tid');
 html=html.replace(/(<tbody id="price-table-body">)[\s\S]*?<\/tbody>/,(_,open)=>open+points.map(p=>'<tr><td>'+escape(interval(p.at,forecast?3600000:900000))+'</td><td>'+escape(approx+money(p.value))+'</td></tr>').join('')+'</tbody>');
 html=html.replace(/<div id="price-chart"[^>]*>[\s\S]*?<\/div>/,'<div id="price-chart" class="price-chart" aria-hidden="true" style="--points:'+hours.length+';--zero:'+geometry.zero+'%">'+geometry.bars.map((g,i)=>'<span class="price-bar" data-negative="'+g.negative+'" data-level="'+priceLevel(hours[i].value)+'" data-forecast="'+forecast+'" data-at="'+hours[i].at+'" data-value="'+hours[i].value+'" style="--bar-top:'+g.top+'%;--bar-height:'+g.height+'%" title="'+escape((forecast?'Prognose · Ca. ':'')+interval(hours[i].at,3600000)+': '+money(hours[i].value)+' kr./kWh')+'"><i></i></span>').join('')+'</div>');
 html=html.replace(/<div class="price-axis"[^>]*>[\s\S]*?<\/div>/,'<div class="price-axis" aria-hidden="true">'+[0,.25,.5,.75,1].map(f=>'<span>'+escape(f===1?'24.00':time(hours[Math.floor(f*hours.length)].at))+'</span>').join('')+'</div>');
 html=html.replace(/<noscript>[\s\S]*?<\/noscript>/,'<noscript><p>Priserne nedenfor blev hentet '+escape(dated(now))+'. Genindlæs siden for at hente igen. Du kan vælge område, netselskab og dag i formularen uden JavaScript.</p></noscript>');
 return html;
}
const defaultGetPrices=async query=>{const {getEnerginetPrices}=await import('./energinet-prices-server.mjs');return getEnerginetPrices(query);};
const defaultGetForecast=async query=>{const {getGridPriceForecast}=await import('./price-forecast-server.mjs');return getGridPriceForecast(query);};
export async function publicPricePage(request,response,{getPrices=defaultGetPrices,getForecast=defaultGetForecast,now=()=>Date.now(),readTemplate=()=>readFile(new URL('../../public/elpriser.html',import.meta.url),'utf8')}={}){
 response.setHeader('Content-Type','text/html; charset=utf-8');
 let template;try{template=await readTemplate();}catch{response.setHeader('Cache-Control','no-store');return response.status(503).send('<!doctype html><html lang="da"><meta charset="utf-8"><title>Priser midlertidigt utilgængelige · Huslyg</title><h1>Priserne er midlertidigt utilgængelige</h1><p>Prøv igen senere.</p><a href="/">Til forsiden</a></html>');}
 let selection;const at=now();
 try{
  selection=pricePageSelection(request.query,at);const query={supplierId:selection.supplier.id,priceArea:selection.area};
  const [published,predicted]=await Promise.allSettled([getPrices(query),getForecast(query)]);
  if(published.status!=='fulfilled')throw published.reason;
  // Forecast failure never removes published prices or substitutes sample values.
  let forecastPayload=predicted.status==='fulfilled'?predicted.value:null,forecastError=predicted.status==='rejected';
  try{if(forecastPayload){const {forecastHours,localDate}=await import('../../public/landing/prices.mjs');forecastHours(forecastPayload,localDate(at),at);}}catch{forecastPayload=null;forecastError=true;}
  const html=renderPricePage(template,{selection,payload:published.value,forecastPayload,forecastError,now:at});
  response.setHeader('Cache-Control','public, max-age=0, s-maxage=60, must-revalidate');return response.status(200).send(html);
 }catch(error){
  response.setHeader('Cache-Control','no-store');response.setHeader('Retry-After','60');
  const status=error?.status===400?400:503,message=status===400?'Vælg et gyldigt prisområde, netselskab og dag.':'Priserne er midlertidigt utilgængelige. Prøv igen senere; der vises ingen eksempelpriser.';
  return response.status(status).send(renderPricePage(template,{selection,error:message,now:at}));
 }
}
