import { useEffect, useState } from "react";
import { UserPlus, Users, ShieldCheck, Settings2 } from "lucide-react";
import { supabase } from "../lib/supabase";

type TeamRow={id:string;user_id:string;role:string;status:string;branch_id:string|null;profiles?:{display_name:string|null;username?:string|null}|null};
type Permission={id?:string;church_id:string;church_member_id:string;module_key:string;action_key:string;allowed:boolean};
const roles=["admin","branch_admin","pastor","accountant","secretary","ministry_leader","staff","volunteer","member"];
const modules=[["staff","Staff & Teams"],["members","Members"],["families","Families"],["branches","Branches"],["certificates","Certificates"],["certificate_documents","Certificate documents"],["member_documents","Member documents"],["attendance","Attendance"],["services","Services"],["events","Events"],["ministries","Ministries"],["pastoral","Pastoral care"],["sunday_school","Sunday School"],["sunday_school_safety","Sunday School Safeguarding"],["welfare","Widows Support & Welfare"],["accounts","Accounting"],["expenses","Expenses"],["donations","Donations"],["budgets","Budgets"],["assets","Assets"],["inventory","Inventory"]] as const;
const actions=["view","create","edit","delete","approve","issue"] as const;

export default function TeamManagement({churchId}:{churchId:string|null}){
 const [rows,setRows]=useState<TeamRow[]>([]);
 const [permissions,setPermissions]=useState<Permission[]>([]);
 const [inviteUsername,setInviteUsername]=useState("");
 const [invitePassword,setInvitePassword]=useState("");
 const [inviteDisplayName,setInviteDisplayName]=useState("");
 const [role,setRole]=useState("secretary");
 const [show,setShow]=useState(false);
 const [expanded,setExpanded]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 const [saving,setSaving]=useState(false);
 const [callerRole,setCallerRole]=useState("member");
 const [callerUserId,setCallerUserId]=useState<string|null>(null);
 const [callerBranchId,setCallerBranchId]=useState<string|null>(null);
 const [branchOptions,setBranchOptions]=useState<Array<{id:string;name:string}>>([]);
 const [inviteBranchId,setInviteBranchId]=useState("");
 const [resettingUserId,setResettingUserId]=useState<string|null>(null);
 const [newPassword,setNewPassword]=useState("");
 const [confirmNewPassword,setConfirmNewPassword]=useState("");
 const canManage=["owner","admin","branch_admin"].includes(callerRole);
 function canResetMember(row:TeamRow){
  if(!canManage||row.user_id===callerUserId||row.role==="owner")return false;
  if(callerRole==="owner")return true;
  if(["admin","branch_admin"].includes(row.role))return false;
  if(callerRole==="admin")return true;
  return callerRole==="branch_admin"&&Boolean(callerBranchId)&&row.branch_id===callerBranchId&&!["pastor","accountant"].includes(row.role);
 }
 function canChangeMemberStatus(row:TeamRow){
  if(!canManage||row.user_id===callerUserId)return false;
  if(callerRole==="owner")return true;
  if(callerRole==="admin")return row.role!=="owner";
  return callerRole==="branch_admin"&&Boolean(callerBranchId)&&row.branch_id===callerBranchId&&!["owner","admin","branch_admin","pastor","accountant"].includes(row.role);
 }
 function canChangeMemberRole(row:TeamRow){
  if(!canManage||row.user_id===callerUserId)return false;
  if(callerRole==="owner")return true;
  if(callerRole==="admin")return !["owner","admin","branch_admin"].includes(row.role);
  return callerRole==="branch_admin"&&Boolean(callerBranchId)&&row.branch_id===callerBranchId&&!["owner","admin","branch_admin","pastor","accountant"].includes(row.role);
 }
 function roleOptionsFor(){
  if(callerRole==="owner")return roles;
  if(callerRole==="admin")return roles.filter(item=>!["admin","branch_admin"].includes(item));
  return roles.filter(item=>["secretary","ministry_leader","staff","volunteer","member"].includes(item));
 }
 async function changeRole(row:TeamRow,nextRole:string){
  if(!supabase||!churchId||!canChangeMemberRole(row)||!roleOptionsFor().includes(nextRole))return;
  const {error}=await supabase.from("church_members").update({role:nextRole}).eq("id",row.id).eq("church_id",churchId);
  if(error){setMessage("Unable to update team role: "+error.message);return;}
  setMessage("Team role updated and recorded in the church audit log.");
  await load();
 }
 async function load(){
  if(!supabase||!churchId){setRows([]);setPermissions([]);return;}
  const {data:userData}=await supabase.auth.getUser();
  if(userData.user){setCallerUserId(userData.user.id);const {data:me}=await supabase.from("church_members").select("role,branch_id").eq("church_id",churchId).eq("user_id",userData.user.id).maybeSingle();setCallerRole(me?.role??"member");setCallerBranchId(me?.branch_id??null);if(me?.role==="branch_admin"&&me.branch_id)setInviteBranchId(me.branch_id);}
  const {data:branches}=await supabase.from("church_branches").select("id,name").eq("church_id",churchId).order("name");setBranchOptions((branches??[]) as Array<{id:string;name:string}>);
  const {data,error}=await supabase.from("church_members").select("id,user_id,role,status,branch_id,profiles(display_name,username)").eq("church_id",churchId).order("created_at",{ascending:true});
  if(error){setMessage("Unable to load team: "+error.message);return;}
  const team=(data??[]) as unknown as TeamRow[];setRows(team);
  const {data:perms,error:permissionError}=await supabase.from("church_member_permissions").select("id,church_id,church_member_id,module_key,action_key,allowed").eq("church_id",churchId);
  if(permissionError)setMessage("Unable to load custom permissions: "+permissionError.message);
  else setPermissions((perms??[]) as Permission[]);
 }
 useEffect(()=>{void load();},[churchId]);
 async function add(){
  if(!supabase||!churchId||!inviteUsername.trim()||invitePassword.length<12)return;
  setSaving(true);setMessage("");
  const {data,error}=await supabase.functions.invoke("create-church-user",{body:{churchId,username:inviteUsername.trim(),password:invitePassword,displayName:inviteDisplayName.trim()||inviteUsername.trim(),role,branchId:(callerRole==="branch_admin"?callerBranchId:inviteBranchId)||null}});
  setSaving(false);
  if(error){setMessage("Unable to invite user: "+error.message);return;}
  if(data?.error){setMessage(data.error);return;}
  setInviteUsername("");setInvitePassword("");setInviteDisplayName("");setInviteBranchId("");setShow(false);setMessage(data?.message??"Invitation processed.");await load();
 }
 async function resetUserPassword(targetUserId:string){
  if(!supabase||!churchId||newPassword.length<12||newPassword!==confirmNewPassword)return;
  setSaving(true);setMessage("");
  const {data,error}=await supabase.functions.invoke("reset-church-user-password",{body:{churchId,targetUserId,newPassword}});
  setSaving(false);
  if(error){setMessage("Unable to reset password: "+error.message);return;}
  if(data?.error){setMessage(data.error);return;}
  setMessage("Password reset successfully. Share the new password with the user through a secure channel.");
  setResettingUserId(null);setNewPassword("");setConfirmNewPassword("");
 }
 async function changeStatus(id:string,status:string){
  if(!supabase)return;
  const {error}=await supabase.from("church_members").update({status}).eq("id",id);
  if(error)setMessage("Unable to update team access: "+error.message);else{setMessage("Team access updated.");await load();}
 }
 function defaultAllowed(role:string,moduleKey:string,actionKey:string){
  if(role==="owner"||role==="admin")return true;
  if(role==="branch_admin")return ["members","families","family_relationships","member_documents","staff","certificates","certificate_documents","attendance","services","events","ministries","assets","inventory"].includes(moduleKey)&&["view","create","edit","delete","approve","issue"].includes(actionKey);
  const basic=["view","create","edit"].includes(actionKey);
  const deleteAction=actionKey==="delete";
  const approveAction=actionKey==="approve";
  const issueAction=actionKey==="issue";
  if(moduleKey==="staff")return ["pastor","secretary"].includes(role)&&basic;
  if(["members","families","member_documents"].includes(moduleKey))return (["pastor","secretary","staff"].includes(role)&&basic)||(role==="pastor"&&deleteAction);
  if(["certificates","certificate_documents"].includes(moduleKey))return (["pastor","secretary"].includes(role)&&basic)||(role==="pastor"&&(approveAction||issueAction||deleteAction));
  if(["attendance","services","events","ministries"].includes(moduleKey))return (["pastor","secretary","ministry_leader","staff","volunteer"].includes(role)&&basic)||(["pastor","secretary"].includes(role)&&(deleteAction||approveAction));
  if(["accounts","finance","expenses","donations","budgets"].includes(moduleKey))return (["accountant","finance"].includes(role)&&basic)||(["accountant","finance"].includes(role)&&approveAction);
  if(["assets","inventory"].includes(moduleKey))return (["staff","accountant","finance","secretary"].includes(role)&&basic)||(["accountant","finance","pastor"].includes(role)&&(deleteAction||approveAction));
  if(moduleKey==="pastoral")return role==="pastor"&&basic;
  if(moduleKey==="sunday_school")return ["pastor","secretary","ministry_leader","staff","volunteer"].includes(role)&&basic || ["pastor","secretary"].includes(role)&&deleteAction;
  if(moduleKey==="sunday_school_safety")return ["pastor","secretary"].includes(role)&&basic || role==="pastor"&&deleteAction;
  if(moduleKey==="welfare")return ["pastor","accountant","finance"].includes(role)&&basic || ["pastor","accountant"].includes(role)&&(approveAction||deleteAction);
  return false;
 }
 function isAllowed(member:TeamRow,moduleKey:string,actionKey:string){
  const explicit=permissions.find(p=>p.church_member_id===member.id&&p.module_key===moduleKey&&p.action_key===actionKey);
  return explicit?explicit.allowed:defaultAllowed(member.role,moduleKey,actionKey);
 }
 async function setPermission(member:TeamRow,moduleKey:string,actionKey:string,allowed:boolean){
  if(!supabase||!churchId)return;
  const existing=permissions.find(p=>p.church_member_id===member.id&&p.module_key===moduleKey&&p.action_key===actionKey);
  const result=existing
   ? await supabase.from("church_member_permissions").update({allowed}).eq("id",existing.id)
   : await supabase.from("church_member_permissions").insert({church_id:churchId,church_member_id:member.id,module_key:moduleKey,action_key:actionKey,allowed});
  if(result.error){setMessage("Unable to save permission: "+result.error.message);return;}
  setPermissions(old=>existing?old.map(p=>p.id===existing.id?{...p,allowed}:p):[...old,{church_id:churchId,church_member_id:member.id,module_key:moduleKey,action_key:actionKey,allowed}]);
  setMessage("Custom permission saved.");
 }
 return <>
  <div className="page-intro"><div><h2>Users & Permissions</h2><p>Manage church team roles and individual module actions.</p></div><button className="primary-button" disabled={!churchId||!canManage} onClick={()=>setShow(true)}><UserPlus size={16}/> Invite user</button></div>
  {message&&<div className="notice">{message}</div>}
  {show&&<div className="panel form-panel"><p className="muted">Create a username and password for a user in this church. Email is not required. Share the temporary password securely.</p>{callerRole==="branch_admin"&&<div className="notice">Your access is limited to your assigned branch. You can create and manage secretary, ministry leader, staff, volunteer and member accounts in this branch only; finance, pastoral records and church-wide settings remain restricted.</div>}<div className="form-grid"><div><label>Username</label><input className="field" autoComplete="off" value={inviteUsername} onChange={e=>setInviteUsername(e.target.value)} placeholder="Unique username"/></div><div><label>Display name</label><input className="field" value={inviteDisplayName} onChange={e=>setInviteDisplayName(e.target.value)} placeholder="Full name"/></div><div className="form-full"><label>Temporary password (minimum 12 characters)</label><input className="field" type="password" autoComplete="new-password" value={invitePassword} onChange={e=>setInvitePassword(e.target.value)} placeholder="Create a strong password"/></div><div><label>Church role</label><select className="field" value={role} onChange={e=>setRole(e.target.value)}>{roles.filter(item=>callerRole==="branch_admin"?["secretary","ministry_leader","staff","volunteer","member"].includes(item):(item!=="admin"||callerRole==="owner")&&(item!=="branch_admin"||callerRole==="owner")).map(item=><option key={item} value={item}>{item.replaceAll("_"," ")}</option>)}</select></div><div><label>Church branch</label><select className="field" disabled={callerRole==="branch_admin"} value={callerRole==="branch_admin"?(callerBranchId??""):inviteBranchId} onChange={e=>setInviteBranchId(e.target.value)}><option value="">Main / default branch</option>{branchOptions.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></div></div><div className="modal-actions"><button className="secondary-button" onClick={()=>setShow(false)}>Cancel</button><button className="primary-button" disabled={saving||!inviteUsername.trim()||invitePassword.length<12} onClick={()=>void add()}>{saving?"Creating...":"Create user account"}</button></div></div>}
  <div className="panel">{rows.length?<div className="team-list">{rows.map(row=><div className="team-row-wrap" key={row.id}>
   <div className="team-row"><div className="team-avatar"><Users size={17}/></div><div className="team-main"><b>{row.profiles?.display_name||row.user_id}</b><small>{row.profiles?.username||row.user_id}{row.branch_id?" · "+(branchOptions.find(item=>item.id===row.branch_id)?.name??"Branch"):" · Main / default branch"}</small></div><select className="status-select" aria-label={"Role for "+(row.profiles?.display_name||row.user_id)} disabled={!canChangeMemberRole(row)} value={row.role} onChange={e=>void changeRole(row,e.target.value)}><option value={row.role}>{row.role.replaceAll("_"," ")}</option>{roleOptionsFor().filter(item=>item!==row.role).map(item=><option key={item} value={item}>{item.replaceAll("_"," ")}</option>)}</select><select className="status-select" aria-label={"Status for "+(row.profiles?.display_name||row.user_id)} disabled={!canChangeMemberStatus(row)} value={row.status} onChange={e=>void changeStatus(row.id,e.target.value)}><option value="invited">Invited</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="left">Left</option></select><button className="secondary-button" disabled={!canResetMember(row)} onClick={()=>setResettingUserId(resettingUserId===row.user_id?null:row.user_id)}><ShieldCheck size={15}/> Reset password</button><button className="secondary-button" disabled={!canManage||callerRole==="branch_admin"} onClick={()=>setExpanded(expanded===row.id?null:row.id)}><Settings2 size={15}/> Permissions</button></div>
   {resettingUserId===row.user_id&&<div className="permission-panel"><p className="muted">Set a new password for this account. Use at least 12 characters and share it securely.</p><div className="form-grid"><div><label>New password</label><input className="field" type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></div><div><label>Confirm new password</label><input className="field" type="password" autoComplete="new-password" value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)}/></div></div><div className="modal-actions"><button className="secondary-button" onClick={()=>{setResettingUserId(null);setNewPassword("");setConfirmNewPassword("");}}>Cancel</button><button className="primary-button" disabled={saving||newPassword.length<12||newPassword!==confirmNewPassword} onClick={()=>void resetUserPassword(row.user_id)}>{saving?"Saving...":"Reset password"}</button></div></div>}
   {expanded===row.id&&<div className="permission-panel"><p className="muted">Enable specific actions for this user. A saved override replaces the role's default for that module/action. Owners and admins retain full access.</p><div className="permission-grid"><div className="permission-head"><b>Module</b>{actions.map(action=><b key={action}>{action}</b>)}</div>{modules.map(([key,label])=><div className="permission-row" key={key}><span>{label}</span>{actions.map(action=><label key={action} className="permission-check"><input type="checkbox" checked={isAllowed(row,key,action)} disabled={row.role==="owner"||row.role==="admin"} onChange={e=>void setPermission(row,key,action,e.target.checked)}/></label>)}</div>)}</div></div>}
  </div>)}</div>:<div className="empty-state"><ShieldCheck/><b>No additional users</b><small>Create accounts first, then assign them to this church.</small></div>}</div>
 </>;
}
