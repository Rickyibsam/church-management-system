import DataModule from "./DataModule";
export default function WidowsWelfareModule({churchId}:{churchId:string|null}) {
 return <>
  <div className="page-intro"><div><h2>Widows Support & Welfare</h2><p>Confidential beneficiary assessments, approved assistance, fund contributions and accountable disbursements.</p></div></div>
  <div className="notice">Keep beneficiary case details confidential. Only authorized welfare and finance staff should access these records. Record assistance only after the church's approval process.</div>
  <DataModule churchId={churchId} table="welfare_beneficiaries" permissionModule="welfare" title="Beneficiary register" description="Register a church member by linking their Member ID, or add an external beneficiary without creating a church membership record." fields={[
   {name:"member_id",label:"Existing church member (optional)",lookup:{table:"members",labelField:"member_number"}},
   {name:"full_name",label:"Beneficiary full name",required:true},{name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"contact_number",label:"Contact number"},{name:"address",label:"Address"},{name:"dependents_count",label:"Number of dependents",type:"number"},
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
