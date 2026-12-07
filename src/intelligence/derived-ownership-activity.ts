import type { ProviderEnvelope } from "../providers/types.js";

export interface InsiderActivitySummary {
  source:string|null;
  form4Count:number;
  latestFilingDate:string|null;
  direction:null;
  method:string;
}

export interface ChamberActivitySummary {
  recordCount:number;
  purchaseCount:number;
  saleCount:number;
  latestTransactionDate:string|null;
  latestDisclosureDate:string|null;
}

export interface GovernmentActivitySummary {
  source:string|null;
  attributionRequired:boolean;
  senate:ChamberActivitySummary;
  house:ChamberActivitySummary;
  combined:{
    recordCount:number;
    purchaseCount:number;
    saleCount:number;
    latestDisclosureDate:string|null;
  };
}

export interface OwnershipActivityAnalysis {
  insider:InsiderActivitySummary;
  government:GovernmentActivitySummary;
}

function record(value:unknown):Record<string,unknown>|null{
  return value&&typeof value==="object"&&!Array.isArray(value)
    ?value as Record<string,unknown>
    :null;
}

function dateString(value:unknown):string|null{
  if(typeof value!=="string") return null;
  const clean=value.trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return Number.isFinite(Date.parse(clean+"T00:00:00Z"))?clean:null;
}

function latestDate(values:Array<string|null>):string|null{
  const dates=values.filter((value):value is string=>value!=null);
  return dates.length?[...dates].sort().at(-1)??null:null;
}

function emptyChamber():ChamberActivitySummary{
  return {
    recordCount:0,purchaseCount:0,saleCount:0,
    latestTransactionDate:null,latestDisclosureDate:null,
  };
}

function transactionKind(value:unknown):"purchase"|"sale"|null{
  if(typeof value!=="string") return null;
  const clean=value.trim().toLowerCase();
  if(clean==="purchase"||clean==="buy"||clean==="bought") return "purchase";
  if(clean==="sale"||clean==="sell"||clean==="sold"||clean.startsWith("sale")) return "sale";
  return null;
}

function secForm4Summary(evidence:ProviderEnvelope<unknown>[]):InsiderActivitySummary{
  const filing=evidence.find(
    (item)=>item.source==="SEC EDGAR"&&item.category==="filings",
  );

  if(!filing){
    return {
      source:null,form4Count:0,latestFilingDate:null,direction:null,
      method:"Recent SEC Form 4 / Form 4-A filing count; transaction direction is not inferred from filing metadata.",
    };
  }

  const root=record(filing.data);
  const filings=record(root?.filings);
  const recent=record(filings?.recent);
  const forms=Array.isArray(recent?.form)?recent.form:[];
  const dates=Array.isArray(recent?.filingDate)?recent.filingDate:[];

  let form4Count=0;
  const form4Dates:string[]=[];

  for(let index=0;index<forms.length;index+=1){
    const form=typeof forms[index]==="string"?forms[index].trim().toUpperCase():"";
    if(form!=="4"&&form!=="4/A") continue;
    form4Count+=1;
    const date=dateString(dates[index]);
    if(date) form4Dates.push(date);
  }

  return {
    source:"SEC EDGAR",
    form4Count,
    latestFilingDate:latestDate(form4Dates),
    direction:null,
    method:"Recent SEC Form 4 / Form 4-A filing count; transaction direction is not inferred from filing metadata.",
  };
}

function congressRows(evidence:ProviderEnvelope<unknown>[]):Record<string,unknown>[]{
  const rows:Record<string,unknown>[]=[];
  for(const item of evidence){
    if(item.source!=="Bargo Congress"||item.category!=="congress-trades"||!Array.isArray(item.data)) continue;
    for(const raw of item.data){
      const row=record(raw);
      if(row) rows.push(row);
    }
  }
  return rows;
}

function summarizeChamber(
  rows:Record<string,unknown>[],
  chamber:"house"|"senate",
):ChamberActivitySummary{
  const selected=rows.filter(
    (row)=>typeof row.chamber==="string"&&row.chamber.trim().toLowerCase()===chamber,
  );

  let purchaseCount=0;
  let saleCount=0;
  for(const row of selected){
    const kind=transactionKind(row.type);
    if(kind==="purchase")purchaseCount+=1;
    if(kind==="sale")saleCount+=1;
  }

  return {
    recordCount:selected.length,
    purchaseCount,
    saleCount,
    latestTransactionDate:latestDate(selected.map((row)=>dateString(row.transactionDate))),
    latestDisclosureDate:latestDate(selected.map((row)=>dateString(row.disclosureDate))),
  };
}

export function deriveOwnershipActivity(
  evidence:ProviderEnvelope<unknown>[],
):OwnershipActivityAnalysis{
  const insider=secForm4Summary(evidence);
  const rows=congressRows(evidence);
  const senate=summarizeChamber(rows,"senate");
  const house=summarizeChamber(rows,"house");

  return {
    insider,
    government:{
      source:rows.length?"Bargo Congress":null,
      attributionRequired:rows.length>0,
      senate,
      house,
      combined:{
        recordCount:senate.recordCount+house.recordCount,
        purchaseCount:senate.purchaseCount+house.purchaseCount,
        saleCount:senate.saleCount+house.saleCount,
        latestDisclosureDate:latestDate([
          senate.latestDisclosureDate,
          house.latestDisclosureDate,
        ]),
      },
    },
  };
}
