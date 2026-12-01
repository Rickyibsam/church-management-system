import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import DataModule from "./DataModule";

type FundBalance={currency:string;contributions:number;disbursements:number;balance:number};
export default function WidowsWelfareModule({churchId}:{churchId:string|null}) {
 const [balances,setBalances]=useState<FundBalance[]>([]);
 const [pending,setPending]=useState(0);
 const [notice,setNotice]=useState("");
 useEffect(()=>{let alive=true;async function load(){
  if(!supabase||!churchId){setBalances([]);setPending(0);return;}
  const [{data:transactions,error:txError},{count,error:assistanceError}]=await Promise.all([
   supabase.from("welfare_fund_transactions").select("transaction_type,amount,currency_code").eq("church_id",churchId),
   supabase.from("welfare_assistance").select("id",{count:"exact",head:true}).eq("church_id",churchId).in("status",["submitted","under_review"])
  ]);
  if(!alive)return;
  if(txError||assistanceError){setNotice("Unable to load welfare summary: "+(txError?.message??assistanceError?.message));return;}
  const totals=new Map<string,FundBalance>();
  for(const row of transactions??[]){
   const currency=String(row.currency_code||"PKR");
   const item=totals.get(currency)??{currency,contributions:0,disbursements:0,balance:0};
   const amount=Number(row.amount)||0;
   if(row.transaction_type==="contribution")item.contributions+=amount;
   else if(row.transaction_type==="disbursement")item.disbursements+=amount;
   else if(row.transaction_type==="adjustment")item.balance+=amount;
   totals.set(currency,item);
  }
  for(const item of totals.values())item.balance+=item.contributions-item.disbursements;
  setBalances([...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency)));setPending(count??0);
 }void load();return()=>{alive=false;};},[churchId]);
 return <>
  <div className="page-intro"><div><h2>Widows Support & Welfare</h2><p>Confidential beneficiary assessments, approved assistance, fund contributions and accountable disbursements.</p></div></div>
  {notice&&<div className="notice">{notice}</div>}
  <div className="stat-grid"><div className="stat-card"><div className="stat-top"><span>Pending applications</span></div><strong>{pending}</strong><small>Submitted or under review</small></div></div>
  <div className="panel"><div className="panel-heading"><div><h3>Welfare fund position</h3><p>Contributions less recorded disbursements, shown separately by currency.</p></div></div>
   {balances.length?<div className="records-table"><div className="record-row record-head"><span>Currency</span><span>Contributions</span><span>Disbursements</span><span>Balance</span></div>{balances.map(item=><div className="record-row" key={item.currency}><b>{item.currency}</b><span>{item.contributions.toLocaleString("en-PK",{maximumFractionDigits:2})}</span><span>{item.disbursements.toLocaleString("en-PK",{maximumFractionDigits:2})}</span><b>{item.balance.toLocaleString("en-PK",{maximumFractionDigits:2})}</b></div>)}</div>:<div className="empty-state">No fund transactions have been recorded yet.</div>}
  </div>
  <div className="notice">Keep beneficiary case details confidential. Only authorized welfare and finance staff should access these records. Record assistance only after the church's approval process.</div>
  <DataModule churchId={churchId} table="welfare_beneficiaries" permissionModule="welfare" title="Beneficiary register" description="Register a church member by linking their Member ID, or add an external beneficiary without creating a church membership record." fields={[
   {name:"member_id",label:"Existing church member (optional)",lookup:{table:"welfare_member_lookup",labelField:"member_number"}},
   {name:"full_name",label:"Beneficiary full name",required:true},{name:"beneficiary_type",label:"Beneficiary category",options:["widow","orphan","other_dependent"].map(x=>({value:x,label:x.replaceAll("_"," ")}))},
   {name:"deceased_spouse_name",label:"Deceased spouse name"},{name:"date_of_widowhood",label:"Date of widowhood",type:"date"},
   {name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"contact_number",label:"Contact number"},{name:"address",label:"Address"},{name:"dependents_count",label:"Number of dependents",type:"number"},
   {name:"income_band",label:"Household income assessment",options:["no_income","low","irregular","stable","unknown"].map(x=>({value:x,label:x.replaceAll("_"," ")}))},
   {name:"housing_status",label:"Housing situation",options:["own_home","rented","living_with_family","shelter","other","unknown"].map(x=>({value:x,label:x.replaceAll("_"," ")}))},
   {name:"eligibility_status",label:"Eligibility review",options:["pending","under_review","eligible","ineligible","suspended"].map(x=>({value:x,label:x}))},
   {name:"assessment_notes",label:"Assessment summary"},{name:"confidential_notes",label:"Confidential case notes"},{name:"is_active",label:"Active",type:"boolean",defaultValue:"true"}
  ]}/>
  <DataModule churchId={churchId} table="welfare_assistance" permissionModule="welfare" title="Assistance applications & payments" description="Track monthly, emergency, medical, food, rent, utility and other approved support." fields={[
   {name:"beneficiary_id",label:"Beneficiary",required:true,lookup:{table:"welfare_beneficiaries",labelField:"full_name"}},
   {name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"assistance_type",label:"Assistance type",required:true,options:["monthly","emergency","medical","food","rent","utilities","education","other"].map(x=>({value:x,label:x}))},
   {name:"amount",label:"Amount",type:"number",required:true},{name:"currency_code",label:"Currency code"},
   {name:"requested_on",label:"Request date",type:"date"},{name:"period_start",label:"Support period start",type:"date"},{name:"period_end",label:"Support period end",type:"date"},
   {name:"status",label:"Approval / payment status",options:["submitted","under_review","approved","rejected","paid","cancelled"].map(x=>({value:x,label:x}))},
   {name:"payment_method",label:"Payment method"},{name:"payment_reference",label:"Payment reference"},{name:"decision_notes",label:"Decision notes"}
  ]}/>
  <DataModule churchId={churchId} table="welfare_fund_transactions" permissionModule="welfare" title="Welfare fund ledger" description="Record designated contributions, disbursements and documented adjustments." fields={[
   {name:"transaction_type",label:"Transaction type",required:true,options:["contribution","disbursement","adjustment"].map(x=>({value:x,label:x}))},
   {name:"amount",label:"Amount",type:"number",required:true},{name:"currency_code",label:"Currency code"},
   {name:"transaction_date",label:"Transaction date",type:"date"},{name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"donor_name",label:"Contributor name"},{name:"beneficiary_id",label:"Beneficiary (if relevant)",lookup:{table:"welfare_beneficiaries",labelField:"full_name"}},
   {name:"assistance_id",label:"Assistance record (if relevant)",lookup:{table:"welfare_assistance",labelField:"id"}},
   {name:"payment_method",label:"Payment method"},{name:"reference_number",label:"Receipt / payment reference"},{name:"notes",label:"Notes"}
  ]}/>
  <div className="panel"><h3>Financial governance</h3><p>Maintain separate approval and payment authorization. Do not mark assistance as paid until payment evidence is recorded. Reconcile the welfare ledger with the church accounting system during finance review.</p></div>
 </>;
}
