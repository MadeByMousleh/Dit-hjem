import {readFile,writeFile,mkdir} from 'node:fs/promises';
const base='store/listing';
const c=JSON.parse(await readFile(`${base}/copy.da.json`,'utf8'));
const limits={googleTitle:30,googleShortDescription:80,appleName:30,appleSubtitle:30,applePromotionalText:170,appleKeywords:100,fullDescription:4000};
const lengths={};for(const[key,max]of Object.entries(limits)){const count=[...c[key]].length;lengths[key]={characters:count,maximum:max};if(count>max)throw Error(`${key}: ${count}/${max}`);}
const outputs={
 'store/google-play/da-DK/title.txt':c.googleTitle,
 'store/google-play/da-DK/short_description.txt':c.googleShortDescription,
 'store/google-play/da-DK/full_description.txt':c.fullDescription,
 'store/app-store/da/name.txt':c.appleName,
 'store/app-store/da/subtitle.txt':c.appleSubtitle,
 'store/app-store/da/promotional_text.txt':c.applePromotionalText,
 'store/app-store/da/keywords.txt':c.appleKeywords,
 'store/app-store/da/description.txt':c.fullDescription
};
for(const[path,text]of Object.entries(outputs)){await writeFile(path,text+'\n');const platform=path.includes('google-play')?'google-play':'app-store';const name=path.split('/').at(-1);await mkdir(`${base}/texts/${platform}`,{recursive:true});await writeFile(`${base}/texts/${platform}/${name}`,text+'\n');}
const apple=JSON.parse(await readFile('store/app-store.config.json','utf8'));
Object.assign(apple.apple.info.da,{title:c.appleName,subtitle:c.appleSubtitle,description:c.fullDescription,promoText:c.applePromotionalText,keywords:c.appleKeywords.split(',')});
await writeFile('store/app-store.config.json',JSON.stringify(apple,null,2)+'\n');
const text=`# Huslyg – tekster til butikssiden\n\nKlar til at kopiere. Dansk Google Play-side; Apple-tekstfelter findes også nederst. Ingen metadata er uploadet til butikkerne.\n\n## Appnavn (${lengths.googleTitle.characters}/30)\n\n${c.googleTitle}\n\n## Kort beskrivelse (${lengths.googleShortDescription.characters}/80)\n\n${c.googleShortDescription}\n\n## Fuld beskrivelse (${lengths.fullDescription.characters}/4000)\n\n${c.fullDescription}\n\n## Kontakt og kategori\n\n- Kategori: ${c.category}\n- Kontaktmail: ${c.contactEmail}\n- Website: ${c.website}\n- Support: ${c.supportUrl}\n- Privatlivspolitik: ${c.privacyUrl}\n- Kontosletning: ${c.deletionUrl}\n- Pris: gratis. Ingen annoncer eller køb i appen.\n- Målgruppe: voksne 18+. Dette erstatter ikke den særskilte indholdsklassificering.\n\n## Apple – tekstfelter\n\nNavn: ${c.appleName}\n\nUndertitel (${lengths.appleSubtitle.characters}/30): ${c.appleSubtitle}\n\nPromoveringstekst (${lengths.applePromotionalText.characters}/170): ${c.applePromotionalText}\n\nNøgleord (${lengths.appleKeywords.characters}/100): ${c.appleKeywords}\n\nBeskrivelse: samme fulde beskrivelse som ovenfor. Apple-billedformater er ikke indeholdt i Google Play-billedpakken.\n`;
await writeFile(`${base}/BUTIKSTEKSTER.md`,text);
await writeFile(`${base}/text-validation.json`,JSON.stringify({date:'2026-10-29',locale:'da-DK',limits:lengths,allLimitsPass:true,uploaded:false},null,2)+'\n');
console.log(JSON.stringify(lengths,null,2));
