import { useEffect, useState } from "react";
import { ShieldCheck, LockKeyhole, LogIn, UserPlus, Eye, EyeOff } from "lucide-react";
import { supabase } from "../lib/supabase";
import SupportPortal from "./SupportPortal";

type ModuleItem={module_key:string;label:string;group_name:string;icon_name:string;sort_order:number};
type PortalSession={access_token:string;refresh_token:string};

export default function PlatformAdminPortal(){
 const [mode,setMode]=useState<"checking"|"login"|"register"|"authenticated">("checking");
 const [username,setUsername]=useState("");
 const [password,setPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [setupKey,setSetupKey]=useState("");
 const [showPassword,setShowPassword]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [moduleCatalog,setModuleCatalog]=useState<ModuleItem[]>([]);

 async function invoke(action:string,body:Record<string,unknown>={}){
  if(!supabase)throw new Error("The database connection is not configured.");
  const {data,error}=await supabase.functions.invoke("platform-admin-auth",{body:{action,...body}});
  if(error)throw new Error(error.message||"Platform Admin request failed.");
  if(data?.error)throw new Error(data.error);
  return data;
 }

 useEffect(()=>{
  let alive=true;
  async function initialize(){
   if(!supabase){setNotice("Platform Admin authentication is not configured.");setMode("login");return;}
   try{
    const {data:sessionData}=await supabase.auth.getSession();
    const session=sessionData.session;
    if(session?.user.app_metadata?.platform_role==="platform_super_admin"){
     setUsername(String(session.user.user_metadata?.username??"Platform Super Admin"));
     setMode("authenticated");
     return;
    }
    if(session)await supabase.auth.signOut();
    const status=await invoke("bootstrap_status");
    if(alive)setMode(status.registered?"login":"register");
   }catch(e){if(alive){setNotice(e instanceof Error?e.message:"Unable to check Platform Admin setup.");setMode("login");}}
  }
  void initialize();
  return()=>{alive=false;};
 },[]);

 useEffect(()=>{
  if(mode!=="authenticated"||!supabase)return;
  let alive=true;
  supabase.from("platform_module_catalog").select("module_key,label,group_name,icon_name,sort_order").eq("is_active",true).order("sort_order")
   .then(({data})=>{if(alive)setModuleCatalog((data??[]) as ModuleItem[]);});
  return()=>{alive=false;};
 },[mode]);

 async function acceptSession(session:PortalSession,accountName:string){
  if(!supabase)throw new Error("The database connection is not configured.");
  const {error}=await supabase.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token});
  if(error)throw new Error(error.message);
  setUsername(accountName);
  setPassword("");setConfirmPassword("");setSetupKey("");setNotice("");
  setMode("authenticated");
 }

 async function signIn(){
  if(busy)return;
  if(!username.trim()||!password){setNotice("Enter your Platform Super Admin username and password.");return;}
  setBusy(true);setNotice("");
  try{const data=await invoke("login",{username:username.trim(),password});await acceptSession(data.session, data.username??username.trim());}
  catch(e){setNotice(e instanceof Error?e.message:"Unable to sign in.");}
  finally{setBusy(false);}
 }

 async function register(){
  if(busy)return;
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/.test(username.trim())){setNotice("Username must be 3–30 characters and use letters, numbers, dots, underscores or hyphens.");return;}
  if(password.length<12||password.length>128){setNotice("Password must be between 12 and 128 characters.");return;}
  if(password!==confirmPassword){setNotice("The passwords do not match.");return;}
  if(!setupKey.trim()){setNotice("Enter the one-time Platform Super Admin bootstrap key.");return;}
  setBusy(true);setNotice("");
  try{
   const data=await invoke("register",{username:username.trim(),password,setupKey:setupKey.trim()});
   if(data.session)await acceptSession(data.session,data.username??username.trim());
   else{setMode("login");setNotice(data.message??"Platform Super Admin created. Sign in now.");}
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to register Platform Super Admin.");}
  finally{setBusy(false);}
 }

 async function signOut(){
  if(supabase)await supabase.auth.signOut();
  setPassword("");setSetupKey("");setMode("login");setNotice("");
 }

 if(mode==="authenticated")return <SupportPortal username={username} onSignOut={()=>void signOut()} moduleCatalog={moduleCatalog} authFunction="platform-admin-auth" portalTitle="Platform Super Admin" identityLabel="Platform Super Admin"/>;

 return <div style={{minHeight:"100dvh",display:"grid",placeItems:"center",padding:20,boxSizing:"border-box",background:"radial-gradient(circle at 18% 15%,#183d79 0,#0b2256 42%,#061436 100%)",color:"#fff",fontFamily:"DM Sans,Arial,sans-serif"}}>
  <section style={{width:"min(100%,460px)",padding:30,borderRadius:20,border:"1px solid rgba(245,199,88,.55)",background:"rgba(7,22,53,.88)",boxShadow:"0 24px 70px rgba(0,0,0,.38)",backdropFilter:"blur(16px)"}}>
   <div style={{width:54,height:54,display:"grid",placeItems:"center",margin:"0 auto 16px",borderRadius:16,background:"linear-gradient(135deg,#ffe49e,#d49b2a)",color:"#092452"}}><ShieldCheck size={28}/></div>
   <div style={{textAlign:"center"}}>
    <div style={{fontSize:10,fontWeight:800,letterSpacing:2,color:"#f5c758"}}>NOSHAAB TECH · RESTRICTED ACCESS</div>
    <h1 style={{fontSize:25,margin:"9px 0 6px",color:"#fff"}}>Platform Super Admin</h1>
    <p style={{fontSize:12,lineHeight:1.6,color:"#bdcbe1",margin:"0 0 22px"}}>{mode==="checking"?"Checking secure administrator setup…":mode==="register"?"Create the one-time platform administrator account. Registration locks permanently after the first account is created.":"Sign in to the cross-church administration console."}</p>
   </div>
   {notice&&<div role="alert" style={{padding:11,borderRadius:9,background:"rgba(220,80,80,.14)",border:"1px solid rgba(248,113,113,.45)",color:"#ffd4d4",fontSize:12,marginBottom:14}}>{notice}</div>}
   {mode==="checking"?<div style={{textAlign:"center",padding:20,color:"#d9e3f3",fontSize:12}}>Loading secure setup…</div>:<>
    <label style={{display:"block",fontSize:11,fontWeight:700,margin:"12px 0 6px",color:"#e7edf7"}}>Platform username</label>
    <input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" placeholder="Enter administrator username" style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #48658f",background:"#102d5c",color:"#fff",outline:"none"}}/>
    {mode==="register"&&<>
     <label style={{display:"block",fontSize:11,fontWeight:700,margin:"12px 0 6px",color:"#e7edf7"}}>One-time bootstrap key</label>
     <input type="password" value={setupKey} onChange={e=>setSetupKey(e.target.value)} autoComplete="off" placeholder="Enter secure bootstrap key" style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #48658f",background:"#102d5c",color:"#fff",outline:"none"}}/>
    </>}
    <label style={{display:"block",fontSize:11,fontWeight:700,margin:"12px 0 6px",color:"#e7edf7"}}>Password</label>
    <div style={{display:"flex",gap:8}}>
     <input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==="register"?"new-password":"current-password"} placeholder={mode==="register"?"Create a strong password":"Enter password"} style={{flex:1,minWidth:0,boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #48658f",background:"#102d5c",color:"#fff",outline:"none"}}/>
     <button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(v=>!v)} style={{width:44,borderRadius:9,border:"1px solid #48658f",background:"#102d5c",color:"#f5c758"}}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button>
    </div>
    {mode==="register"&&<>
     <label style={{display:"block",fontSize:11,fontWeight:700,margin:"12px 0 6px",color:"#e7edf7"}}>Confirm password</label>
     <input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Re-enter password" style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #48658f",background:"#102d5c",color:"#fff",outline:"none"}}/>
     <p style={{fontSize:10,color:"#aebdd3",lineHeight:1.5}}>Minimum 12 characters. This account is independent of every church user and the Support Owner.</p>
    </>}
    <button type="button" disabled={busy} onClick={()=>void(mode==="register"?register():signIn())} style={{width:"100%",marginTop:18,padding:13,border:0,borderRadius:9,background:"linear-gradient(135deg,#ffe49e,#d49b2a)",color:"#092452",fontWeight:800,cursor:"pointer",opacity:busy?.7:1}}>{busy?"Please wait…":mode==="register"?<><UserPlus size={15} style={{verticalAlign:"middle",marginRight:7}}/>Create Platform Super Admin</>:<><LogIn size={15} style={{verticalAlign:"middle",marginRight:7}}/>Sign in securely</>}</button>
   </>}
   <p style={{fontSize:10,color:"#879bb9",lineHeight:1.5,textAlign:"center",margin:"18px 0 0"}}>This private portal is not linked from the public Church360 login screen.</p>
  </section>
 </div>;
}
