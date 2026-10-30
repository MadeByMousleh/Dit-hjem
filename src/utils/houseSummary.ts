// BBR codes for heating (byg056) and outer walls (byg032), in plain Danish.
export const bbrHeating:Record<string,string>={'1':'Fjernvarme','2':'Centralvarme','3':'Ovn','5':'Varmepumpe','6':'Centralvarme','7':'Elvarme','8':'Gasradiator','9':'Ingen varmeinstallation'};
export const bbrWalls:Record<string,string>={'1':'Mursten','2':'Letbeton','3':'Fibercement','4':'Bindingsværk','5':'Træ','6':'Betonelementer','8':'Metal','10':'Fibercement uden asbest','11':'Plast','12':'Glas','80':'Ingen','90':'Andet materiale'};

type BbrProperty={sections:{title:string;records:{fields:{key:string;value:string}[]}[]}[]};
// The house sentence straight from a BBR lookup, only when the address has exactly one dwelling and one building.
export function summaryFromBbr(property:BbrProperty|null|undefined,now=new Date()){
 const find=(section:string,prefix:string)=>{const records=property?.sections.find(s=>s.title===section)?.records;if(records?.length!==1)return undefined;return records[0]?.fields.find(f=>f.key.toLowerCase().startsWith(prefix))?.value;};
 const num=(text:string|undefined)=>{const n=Number(text);return text!==undefined&&Number.isFinite(n)?n:undefined;};
 const unit=(p:string)=>find('Din bolig / enhed',p),building=(p:string)=>find('Bygningen',p);
 return {summary:houseSummary({walls:bbrWalls[building('byg032')??''],area:num(unit('enh027')??building('byg039')),year:num(building('byg026')),heating:bbrHeating[building('byg056')??''],rebuilt:num(building('byg027')),now}),heating:bbrHeating[building('byg056')??'']};
}

// One friendly sentence about the house, built only from BBR facts we have. Unknown facts are left out.
const materialWord: Record<string, string> = {
  Mursten: 'murstenshus', Letbeton: 'hus i letbeton', Træ: 'træhus', Bindingsværk: 'bindingsværkshus',
  Betonelementer: 'hus i betonelementer', Fibercement: 'hus i fibercement', 'Fibercement uden asbest': 'hus i fibercement',
};
const heatingWord: Record<string, string> = {
  Fjernvarme: 'fjernvarme', Centralvarme: 'centralvarme', Varmepumpe: 'varmepumpe', Elvarme: 'elvarme', Ovn: 'ovn', Gasradiator: 'gasradiatorer',
};

export function houseSummary({ walls, area, year, heating, rebuilt, now = new Date() }: { walls?: string; area?: number; year?: number; heating?: string; rebuilt?: number; now?: Date }): string | undefined {
  const kind = (walls && materialWord[walls]) || 'hus';
  const validYear = year && year > 1500 && year <= now.getFullYear() ? year : undefined;
  const parts: string[] = [];
  if (area && area > 0) parts.push(`på ${area.toLocaleString('da-DK')} m²`);
  if (validYear) parts.push(`fra ${validYear}`);
  if (!parts.length && kind === 'hus') return undefined;
  let text = `Et ${kind}${parts.length ? ' ' + parts.join(' ') : ''}.`;
  const more: string[] = [];
  if (validYear) more.push(`er ${now.getFullYear() - validYear} år gammelt`);
  if (heating && heatingWord[heating]) more.push(`har ${heatingWord[heating]}`);
  if (more.length) text += ` Det ${more.join(' og ')}.`;
  if (rebuilt && validYear && rebuilt > validYear && rebuilt <= now.getFullYear()) text += ` Ombygget i ${rebuilt}.`;
  return text;
}
