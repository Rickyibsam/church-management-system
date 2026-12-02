import { useEffect, useState } from "react";
import { Briefcase, Link2, Plus, RefreshCw, Users } from "lucide-react";
import { supabase } from "../lib/supabase";

type MemberOption = { id:string; member_number:string|null; first_name:string; middle_name:string|null; last_name:string|null; phone:string|null; email:string|null };
type BranchOption = { id:string; name:string };
type StaffRow = {
  id:string; staff_number:string|null; member_id:string|null; branch_id:string|null;
  display_name:string; designation:string|null; department:string|null;
  employment_type:string; employment_status:string; start_date:string|null; end_date:string|null;
  phone:string|null; email:string|null; notes:string|null;
  member?:MemberOption|null;
};
type StaffForm = {
  staff_number:string; member_id:string; branch_id:string; display_name:string;
  designation:string; department:string; employment_type:string; employment_status:string;
  start_date:string; end_date:string; phone:string; email:string; notes:string;
};
const emptyForm:StaffForm={staff_number:"",member_id:"",branch_id:"",display_name:"",designation:"",department:"",employment_type:"full_time",employment_status:"active",start_date:new Date().toISOString().slice(0,10),end_date:"",phone:"",email:"",notes:""};
const types=[["full_time","Full-time"],["part_time","Part-time"],["contract","Contract"],["volunteer","Volunteer"]] as const;
const statuses=[["active","Active"],["on_leave","On leave"],["suspended","Suspended"],["left","Left"],["retired","Retired"]] as const;

export default function StaffManagement({churchId}:{churchId:string|null}) {
  const [rows,setRows]=useState<StaffRow[]>([]);
  const [members,setMembers]=useState<MemberOption[]>([]);
  const [branches,setBranches]=useState<BranchOption[]>([]);
  const [form,setForm]=useState<StaffForm>(emptyForm);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [showForm,setShowForm]=useState(false);
  const [search,setSearch]=useState("");
  const [departmentFilter,setDepartmentFilter]=useState("all");
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [permissions,setPermissions]=useState({view:false,create:false,edit:false,delete:false});

  async function load() {
    if(!supabase||!churchId){setRows([]);setMembers([]);setBranches([]);setLoading(false);return;}
    setLoading(true);
    const client=supabase;
    const actions=["view","create","edit","delete"] as const;
    const checks=await Promise.all(actions.map(async action=>{
      const {data,error}=await client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"staff",p_action_key:action});
      return [action,!error&&data===true] as const;
    }));
    setPermissions(Object.fromEntries(checks) as typeof permissions);
    const [staffResult,memberResult,branchResult]=await Promise.all([
      client.from("church_staff").select("id,staff_number,member_id,branch_id,display_name,designation,department,employment_type,employment_status,start_date,end_date,phone,email,notes,member:members(id,member_number,first_name,middle_name,last_name,phone,email)").eq("church_id",churchId).order("display_name"),
      client.from("members").select("id,member_number,first_name,middle_name,last_name,phone,email").eq("church_id",churchId).eq("membership_status","active").order("first_name"),
      client.from("church_branches").select("id,name").eq("church_id",churchId).order("name")
    ]);
    if(staffResult.error)setMessage("Unable to load staff records: "+staffResult.error.message);
    else setRows((staffResult.data??[]) as unknown as StaffRow[]);
    if(memberResult.error)setMessage("Unable to load member choices: "+memberResult.error.message);
    else setMembers((memberResult.data??[]) as MemberOption[]);
    if(branchResult.error)setMessage("Unable to load church branches: "+branchResult.error.message);
    else setBranches((branchResult.data??[]) as BranchOption[]);
    setLoading(false);
  }
  useEffect(()=>{void load();},[churchId]);

  function openNew(){
    setForm(emptyForm);setEditingId(null);setShowForm(true);setMessage("");
  }
  function openEdit(row:StaffRow){
    setForm({
      staff_number:row.staff_number??"",member_id:row.member_id??"",branch_id:row.branch_id??"",
      display_name:row.display_name,designation:row.designation??"",department:row.department??"",
      employment_type:row.employment_type,employment_status:row.employment_status,
      start_date:row.start_date??"",end_date:row.end_date??"",phone:row.phone??"",email:row.email??"",notes:row.notes??""
    });
    setEditingId(row.id);setShowForm(true);setMessage("");
  }
  function change(key:keyof StaffForm,value:string){
    setForm(old=>({...old,[key]:value}));
  }
  function selectMember(memberId:string){
    const member=members.find(item=>item.id===memberId);
    setForm(old=>({...old,member_id:memberId,display_name:member?[member.first_name,member.middle_name,member.last_name].filter(Boolean).join(" "):old.display_name,phone:member?.phone??old.phone,email:member?.email??old.email}));
  }
  async function save(){
    if(!supabase||!churchId)return;
    if(!form.display_name.trim()||!form.designation.trim()){
      setMessage("Please enter the employee name and designation.");return;
    }
    setSaving(true);setMessage("");
    const payload={
      church_id:churchId,staff_number:form.staff_number.trim()||null,member_id:form.member_id||null,
      branch_id:form.branch_id||null,display_name:form.display_name.trim(),designation:form.designation.trim(),
      department:form.department.trim()||null,employment_type:form.employment_type,
      employment_status:form.employment_status,start_date:form.start_date||null,end_date:form.end_date||null,
      phone:form.phone.trim()||null,email:form.email.trim()||null,notes:form.notes.trim()||null
    };
    const result=editingId
      ? await supabase.from("church_staff").update(payload).eq("id",editingId).eq("church_id",churchId).select("id").maybeSingle()
      : await supabase.from("church_staff").insert(payload).select("id").single();
    setSaving(false);
    if(result.error){setMessage("Unable to save staff record: "+result.error.message);return;}
    setShowForm(false);setEditingId(null);setMessage(editingId?"Staff profile updated.":"Staff profile created.");await load();
  }
  const departments=[...new Set(rows.map(row=>row.department).filter((value):value is string=>Boolean(value)))].sort();
  const visible=rows.filter(row=>(departmentFilter==="all"||row.department===departmentFilter)&&[row.display_name,row.staff_number,row.designation,row.department,row.phone,row.email].some(value=>String(value??"").toLowerCase().includes(search.toLowerCase())));
  const activeCount=rows.filter(row=>row.employment_status==="active").length;

  return <>
    <div className="page-intro">
      <div><h2>Staff & Teams</h2><p>Maintain church employees, pastors, ministry staff and volunteers. Link existing church members without creating duplicate member records.</p></div>
      <button className="primary-button" disabled={!churchId||!permissions.create} onClick={openNew}><Plus size={16}/> Add staff member</button>
    </div>
    {message&&<div className="notice"><span>{message}</span><button onClick={()=>setMessage("")}>×</button></div>}
    <div className="stats-grid">
      <div className="stat-card"><span>Total staff</span><b>{rows.length}</b></div>
      <div className="stat-card"><span>Active</span><b>{activeCount}</b></div>
      <div className="stat-card"><span>Departments</span><b>{departments.length}</b></div>
    </div>
    {showForm&&<div className="panel form-panel">
      <div className="panel-heading"><div><h3>{editingId?"Edit staff profile":"New staff profile"}</h3><p>Employment information is kept separately from church membership and login accounts.</p></div></div>
      <div className="form-grid">
        <div><label>Staff ID (optional)</label><input className="field" value={form.staff_number} onChange={e=>change("staff_number",e.target.value)} placeholder="e.g. STF-001"/></div>
        <div><label>Existing church member (optional)</label><select className="field" value={form.member_id} onChange={e=>selectMember(e.target.value)}><option value="">Not registered as a member</option>{members.map(member=><option key={member.id} value={member.id}>{[member.first_name,member.middle_name,member.last_name].filter(Boolean).join(" ")} · {member.member_number??"No member number"}</option>)}</select><small className="helper">Select an existing member to link the records. No new Member record is created here.</small></div>
        <div className="form-full"><label>Employee / staff name *</label><input className="field" value={form.display_name} onChange={e=>change("display_name",e.target.value)} placeholder="Full name"/></div>
        <div><label>Designation *</label><input className="field" value={form.designation} onChange={e=>change("designation",e.target.value)} placeholder="Pastor, Administrator, Accountant..."/></div>
        <div><label>Department / Team</label><input className="field" value={form.department} onChange={e=>change("department",e.target.value)} placeholder="Pastoral, Finance, Worship..."/></div>
        <div><label>Church branch</label><select className="field" value={form.branch_id} onChange={e=>change("branch_id",e.target.value)}><option value="">Main / default branch</option>{branches.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div><label>Employment type</label><select className="field" value={form.employment_type} onChange={e=>change("employment_type",e.target.value)}>{types.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
        <div><label>Employment status</label><select className="field" value={form.employment_status} onChange={e=>change("employment_status",e.target.value)}>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
        <div><label>Start date</label><input className="field" type="date" value={form.start_date} onChange={e=>change("start_date",e.target.value)}/></div>
        <div><label>End date</label><input className="field" type="date" value={form.end_date} onChange={e=>change("end_date",e.target.value)}/></div>
        <div><label>Phone</label><input className="field" value={form.phone} onChange={e=>change("phone",e.target.value)} placeholder="Contact number"/></div>
        <div><label>Email (optional)</label><input className="field" type="email" value={form.email} onChange={e=>change("email",e.target.value)} placeholder="Staff contact email"/></div>
        <div className="form-full"><label>Notes</label><textarea className="field" rows={3} value={form.notes} onChange={e=>change("notes",e.target.value)} placeholder="Employment notes"/></div>
      </div>
      <div className="modal-actions"><button className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving||!permissions.create&&!editingId||!permissions.edit&&Boolean(editingId)} onClick={()=>void save()}>{saving?"Saving...":editingId?"Update staff profile":"Save staff profile"}</button></div>
    </div>}
    <div className="panel">
      <div className="record-toolbar"><div className="form-full"><label>Search staff</label><input className="field" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, staff ID, designation, department or phone"/></div><div><label>Department</label><select className="field" value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)}><option value="all">All departments</option>{departments.map(value=><option key={value} value={value}>{value}</option>)}</select></div><button className="icon-button" title="Refresh staff records" onClick={()=>void load()}><RefreshCw size={16}/></button></div>
      {loading?<div className="empty-state">Loading staff records...</div>:visible.length?<div className="records-table">
        <div className="record-row record-head"><span>Employee</span><span>Staff ID</span><span>Designation / Team</span><span>Branch</span><span>Status</span><span>Actions</span></div>
        {visible.map(row=><div className="record-row" key={row.id}>
          <div><b>{row.display_name}</b><small>{row.member_id?<><Link2 size={12}/> Linked member · {row.member?.member_number??"Member record"}</>:<span>Staff-only record</span>}</small></div>
          <span>{row.staff_number??"—"}</span><span>{row.designation}{row.department?" · "+row.department:""}</span>
          <span>{branches.find(item=>item.id===row.branch_id)?.name??"Main / default"}</span>
          <span>{row.employment_status.replaceAll("_"," ")}</span>
          <span className="record-actions">{permissions.edit&&<button className="secondary-button" onClick={()=>openEdit(row)}>Edit</button>}</span>
        </div>)}
      </div>:<div className="empty-state"><Users/><b>No staff records yet</b><small>{churchId?"Add your first employee, pastor or volunteer.":"Sign in and select a church workspace first."}</small></div>}
    </div>
    <div className="legal-note"><Briefcase size={16}/> Staff profiles are separate from user login accounts. Creating an employee record does not create a username or password.</div>
  </>;
}
