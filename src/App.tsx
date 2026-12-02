import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity, Baby, Banknote, Bell, BookOpen, Building2, Briefcase, CalendarDays, MessageCircle, Tags,
  CheckCircle2, ChevronDown, Church, ClipboardList, FileBadge, FileText,
  FolderLock, HeartHandshake, Home, LayoutDashboard, LogOut,
  Menu, Package, Plus, Search, Settings, ShieldCheck, Users, Wallet, X
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import type { CertificateType, ModuleKey } from "./types";
import DataModule from "./components/DataModule";
import DonationsModule from "./components/DonationsModule";
import DonationTypesModule from "./components/DonationTypesModule";
import DocumentReview from "./components/DocumentReview";
import TeamManagement from "./components/TeamManagement";
import StaffManagement from "./components/StaffManagement";
import CertificatePrint from "./components/CertificatePrint";
import CertificateVerify from "./components/CertificateVerify";
import OperationsHub from "./components/OperationsHub";
import MemberDocuments from "./components/MemberDocuments";
import CertificateTemplateAssets from "./components/CertificateTemplateAssets";
import ChurchDataBackup from "./components/ChurchDataBackup";
import SupportPortal from "./components/SupportPortal";
import ChurchSupportContact from "./components/ChurchSupportContact";
import NotificationsInbox from "./components/NotificationsInbox";
import SundaySchoolModule from "./components/SundaySchoolModule";
import WidowsWelfareModule from "./components/WidowsWelfareModule";

const nav: { key: ModuleKey; label: string; icon: typeof Home; group: string }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
  { key: "churches", label: "Churches & Branches", icon: Church, group: "Administration" },
  { key: "team", label: "Users & Permissions", icon: ShieldCheck, group: "Administration" },
  { key: "staff", label: "Staff & Teams", icon: Briefcase, group: "People" },
  { key: "members", label: "Members", icon: Users, group: "People" },
  { key: "families", label: "Family Register", icon: HeartHandshake, group: "People" },
  { key: "certificates", label: "Certificates & Registers", icon: FileBadge, group: "Records" },
  { key: "documents", label: "Document Verification", icon: FolderLock, group: "Records" },
  { key: "attendance", label: "Attendance", icon: ClipboardList, group: "Ministry" },
  { key: "ministries", label: "Ministries", icon: BookOpen, group: "Ministry" },
  { key: "events", label: "Events & Calendar", icon: CalendarDays, group: "Ministry" },
  { key: "pastoral", label: "Pastoral Care", icon: HeartHandshake, group: "Ministry" },
  { key: "sunday_school", label: "Sunday School", icon: Baby, group: "Ministry" },
  { key: "finance", label: "Accounts & Expenses", icon: Wallet, group: "Finance" },
  { key: "donations", label: "Donations", icon: Banknote, group: "Finance" },
  { key: "donationTypes", label: "Donation Types", icon: Tags, group: "Finance" },
  { key: "welfare", label: "Widows Support & Welfare", icon: HeartHandshake, group: "Care" },
  { key: "assets", label: "Assets & Inventory", icon: Building2, group: "Management" },
  { key: "reports", label: "Reports & Audit", icon: Activity, group: "Management" },
  { key: "settings", label: "Settings", icon: Settings, group: "Management" },
  { key: "notifications", label: "Notifications", icon: Bell, group: "Communication" },
  { key: "support", label: "Support Inbox", icon: MessageCircle, group: "Communication" }
];

const certTypes: { value: CertificateType; label: string; prefix: string }[] = [
  { value: "marriage", label: "Marriage", prefix: "MAR" },
  { value: "birth", label: "Birth / Child Record", prefix: "BIR" },
  { value: "death", label: "Death Record", prefix: "DEA" },
  { value: "baptism", label: "Baptism", prefix: "BAP" },
  { value: "family", label: "Family Registration", prefix: "FAM" },
  { value: "membership", label: "Membership", prefix: "MEM" },
  { value: "dedication", label: "Child Dedication", prefix: "DED" },
  { value: "confirmation", label: "Confirmation", prefix: "CON" },
  { value: "ordination", label: "Ordination", prefix: "ORD" },
  { value: "transfer", label: "Church Transfer", prefix: "TRF" }
];

async function getFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json() as { error?: unknown; message?: unknown };
        if (typeof payload.error === "string" && payload.error.trim()) return payload.error;
        if (typeof payload.message === "string" && payload.message.trim()) return payload.message;
      } catch { /* Use the SDK message below when the response is not JSON. */ }
    }
  }
  if (error instanceof Error && error.message && !error.message.includes("non-2xx")) return error.message;
  return fallback;
}

function App() {
  const [active, setActive] = useState<ModuleKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loginChurchCode, setLoginChurchCode] = useState("");
  const [loginUsername, setLoginUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login"|"support">("login");
  const [supportOwner, setSupportOwner] = useState(false);
  const [supportUsername, setSupportUsername] = useState("");
  const [supportPassword, setSupportPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [certType, setCertType] = useState<CertificateType>("marriage");
  const [certificateRefresh, setCertificateRefresh] = useState(0);
  const [churchId, setChurchId] = useState<string | null>(null);
  const [activeChurchCode, setActiveChurchCode] = useState("");
  const [churchName, setChurchName] = useState("");
  const [churchOptions,setChurchOptions] = useState<Array<{id:string;display_name:string;church_code?:string}>>([]);
  const [churchOpen, setChurchOpen] = useState(false);
  const [countryCode] = useState("PK");
  const [enabledModuleKeys, setEnabledModuleKeys] = useState<string[] | null>(null);
  const [loginSettings, setLoginSettings] = useState<Record<string, unknown>>({});
  const [demoOpen,setDemoOpen]=useState(false);
  const [demoBusy,setDemoBusy]=useState(false);
  const [demoNotice,setDemoNotice]=useState("");
  const [demoForm,setDemoForm]=useState({churchName:"",address:"",contactNumber:"",message:""});

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      const { data } = await supabase!.functions.invoke("support-portal-auth", { body: { action: "public_login_settings", churchCode: loginChurchCode } });
      if (alive && data?.settings) setLoginSettings(data.settings as Record<string, unknown>);
    }, 250);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [loginChurchCode, authOpen]);

  useEffect(() => {
    const href = String(loginSettings.faviconUrl || "/cross-favicon.svg");
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
    link.href = href;
    link.type = href.toLowerCase().includes(".svg") ? "image/svg+xml" : href.toLowerCase().includes(".webp") ? "image/webp" : href.toLowerCase().includes(".png") ? "image/png" : "image/jpeg";
  }, [loginSettings.faviconUrl]);

  useEffect(() => {
    let alive = true;
    async function loadChurchModules() {
      if (!supabase || !churchId) { setEnabledModuleKeys(null); return; }
      const [{ data: assigned }, { data: catalog }] = await Promise.all([
        supabase.from("platform_church_modules").select("module_key,is_enabled").eq("church_id", churchId),
        supabase.from("platform_module_catalog").select("module_key,is_active")
      ]);
      if (!alive) return;
      const assignedMap = new Map((assigned ?? []).map(x => [x.module_key, x.is_enabled]));
      const enabledRows = (catalog ?? []).filter(x => x.is_active && assignedMap.get(x.module_key) !== false).map(x => x.module_key);
      setEnabledModuleKeys(enabledRows);
    }
    void loadChurchModules();
    return () => { alive = false; };
  }, [churchId]);

  useEffect(() => {
    if (!supabase) { setAuthOpen(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      const session = data.session;
      setSupportOwner(session?.user.app_metadata?.platform_role === "support_owner");
      setUserEmail(session?.user.user_metadata?.username ?? session?.user.email ?? null);
      setAuthOpen(!session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupportOwner(session?.user.app_metadata?.platform_role === "support_owner");
      setUserEmail(session?.user.user_metadata?.username ?? session?.user.email ?? null);
      setAuthOpen(!session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (authMode === "support" && !supportOwner && supabase) void supabase.functions.invoke("support-portal-auth", { body: { action: "warmup" } });
  }, [authMode, supportOwner]);

  useEffect(() => {
    let alive = true;
    async function loadWorkspace() {
      if (!supabase || !userEmail) { setChurchId(null); setChurchName(""); return; }
      const { data: memberships, error: membershipError } = await supabase.from("church_members").select("church_id").eq("status", "active");
      if (!alive) return;
      if (membershipError) { setNotice("Unable to load church workspaces: " + membershipError.message); return; }
      const ids = [...new Set((memberships ?? []).map(item => item.church_id as string))];
      if (!ids.length) { setChurchId(null); setChurchName(""); setChurchOptions([]); return; }
      const { data: churches, error: churchError } = await supabase.from("churches").select("id,display_name,church_code").in("id",ids).order("display_name");
      if (!alive) return;
      if (churchError) { setNotice("Unable to load church details: " + churchError.message); return; }
      const options=(churches??[]) as Array<{id:string;display_name:string;church_code?:string}>;
      setChurchOptions(options);
      const selected=options.find(item=>item.id===churchId)??options[0];
      if (selected) { setChurchId(selected.id); setChurchName(selected.display_name); setActiveChurchCode(selected.church_code??""); }
    }
    void loadWorkspace();
    return () => { alive = false; };
  }, [userEmail]);

  const [permittedModuleKeys, setPermittedModuleKeys] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    async function loadModulePermissions() {
      if (!supabase || !churchId || !userEmail) {
        setPermittedModuleKeys(null);
        return;
      }
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        if (alive) setPermittedModuleKeys(["dashboard"]);
        return;
      }
      const { data: membership, error: membershipError } = await supabase
        .from("church_members")
        .select("role,status")
        .eq("church_id", churchId)
        .eq("user_id", authData.user.id)
        .eq("status", "active")
        .maybeSingle();
      if (!alive) return;
      if (membershipError || !membership) {
        setPermittedModuleKeys(["dashboard"]);
        return;
      }

      const role = String(membership.role);
      const moduleChecks: Record<string, string[]> = {
        churches: ["branches"],
        staff: ["staff"],
        members: ["members"],
        families: ["families"],
        certificates: ["certificates"],
        documents: ["certificate_documents", "certificates"],
        attendance: ["attendance"],
        ministries: ["ministries"],
        events: ["events"],
        pastoral: ["pastoral"],
        sunday_school: ["sunday_school"],
        welfare: ["welfare"],
        finance: ["finance", "accounts", "expenses", "budgets"],
        donations: ["donations"],
        donationTypes: ["donations"],
        assets: ["assets", "inventory"]
      };
      const permissionEntries = await Promise.all(
        Object.entries(moduleChecks).map(async ([navKey, moduleKeys]) => {
          const checks = await Promise.all(moduleKeys.map(moduleKey =>
            supabase!.rpc("can_church_action", {
              p_church_id: churchId,
              p_module_key: moduleKey,
              p_action_key: "view"
            })
          ));
          return [navKey, checks.some(result => !result.error && result.data === true)] as const;
        })
      );
      if (!alive) return;
      const allowed = new Set<string>(["dashboard", "notifications", "support"]);
      for (const [key, value] of permissionEntries) if (value) allowed.add(key);

      if (["owner", "admin", "branch_admin"].includes(role)) allowed.add("team");
      if (["owner", "admin"].includes(role)) allowed.add("settings");

      const reportModules = ["members", "families", "certificates", "attendance", "finance", "donations", "assets", "inventory", "pastoral", "events", "sunday_school", "welfare"];
      const reportChecks = await Promise.all(reportModules.map(moduleKey =>
        supabase!.rpc("can_church_action", {
          p_church_id: churchId,
          p_module_key: moduleKey,
          p_action_key: "view"
        })
      ));
      if (reportChecks.some(result => !result.error && result.data === true)) allowed.add("reports");
      setPermittedModuleKeys([...allowed]);
    }
    void loadModulePermissions();
    return () => { alive = false; };
  }, [churchId, userEmail]);

  const availableNav = useMemo(() => nav.filter(item =>
    (enabledModuleKeys === null || enabledModuleKeys.includes(item.key)) &&
    (permittedModuleKeys === null || permittedModuleKeys.includes(item.key))
  ), [enabledModuleKeys, permittedModuleKeys]);
  const availableNavKeys = useMemo(() => availableNav.map(item => item.key), [availableNav]);
  const dashboardNavKeys = useMemo(() => permittedModuleKeys === null ? [] : availableNavKeys, [permittedModuleKeys, availableNavKeys]);
  useEffect(() => {
    if (permittedModuleKeys === null) return;
    if (!availableNav.some(item => item.key === active)) {
      setActive(availableNav[0]?.key ?? "dashboard");
    }
  }, [permittedModuleKeys, enabledModuleKeys, active]);
  const activeItem = availableNav.find(item => item.key === active) ?? availableNav[0] ?? nav[0];
  const grouped = useMemo(() => availableNav.reduce<Record<string, typeof nav>>((acc, item) => {
    (acc[item.group] ??= []).push(item); return acc;
  }, {}), [availableNav]);
  const filtered = availableNav.filter(item => item.label.toLowerCase().includes(query.toLowerCase()));

  async function signIn() {
    if (authBusy) return;
    if (!loginChurchCode.trim() || !loginUsername.trim() || !password) {
      setNotice("Please enter your Church ID, username and password.");
      return;
    }
    if (!supabase) { setNotice("Authentication is not configured. Please contact the system administrator."); return; }
    setAuthBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("login-church-user", { body: { churchCode: loginChurchCode, username: loginUsername, password } });
      if (error || data?.error || !data?.session) { setNotice(data?.error ?? (error ? await getFunctionErrorMessage(error, "Unable to sign in. Check your Church ID, username and password.") : "Unable to sign in. Check your Church ID, username and password.")); return; }
      const { error: sessionError } = await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
      if (sessionError) { setNotice(sessionError.message); return; }
      setChurchId(data.churchId); setActiveChurchCode(data.churchCode??loginChurchCode); setLoginUsername(data.username); setAuthOpen(false); setPassword(""); setNotice("Signed in successfully.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    } finally { setAuthBusy(false); }
  }
  async function supportSignIn() {
    if (!supabase) { setNotice("Authentication is not configured."); return; }
    setAuthBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("support-portal-auth", { body: {
        action: "login", username: supportUsername, password: supportPassword
      }});
      if (error || data?.error || !data?.session) { setNotice(data?.error ?? (error ? await getFunctionErrorMessage(error, "Unable to access Support Portal. Please check your credentials.") : "Unable to access Support Portal. Please check your credentials.")); return; }
      const { error: sessionError } = await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
      if (sessionError) { setNotice(sessionError.message); return; }
      setSupportOwner(true); setUserEmail(data.username); setAuthOpen(false); setSupportPassword("");
      setNotice(data.message ?? "Support Owner signed in successfully.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Support Portal request failed. Please try again.");
    } finally { setAuthBusy(false); }
  }
  async function signOut() {
    await supabase?.auth.signOut(); setNotice("You have signed out.");
  }

  const verificationToken = new URLSearchParams(window.location.search).get("verify");
  if (verificationToken) return <CertificateVerify token={verificationToken}/>;
  if (supportOwner) return <SupportPortal username={userEmail ?? "Support Owner"} onSignOut={signOut} moduleCatalog={nav.map((item,index)=>({module_key:item.key,label:item.label,group_name:item.group,icon_name:"LayoutDashboard",sort_order:(index+1)*10}))}/>;

  return <div className="app-shell">
    {sidebarOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={sidebarOpen ? "sidebar open" : "sidebar"}>
      <div className="brand"><div className="brand-mark"><Church size={22}/></div><div><b>Church360</b><small>Management System</small></div><button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)}><X/></button></div>
      <button className="church-switch" onClick={() => setChurchOpen(true)}><span className="church-avatar">C</span><span><b>{churchName || "Create church workspace"}</b><small>{churchName ? "Church ID: "+(activeChurchCode||"Loading...") : "Setup your first church"}</small></span><ChevronDown size={16}/></button>
      <div className="nav-search"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a module..." /></div>
      <nav>{(query ? { Search: filtered } : grouped) && Object.entries(query ? { Search: filtered } : grouped).map(([group, items]) =>
        <section className="nav-group" key={group}><label>{group}</label>{items.map(item => {
          const Icon = item.icon; return <button key={item.key} className={active === item.key ? "nav-item active" : "nav-item"} onClick={() => { setActive(item.key); setSidebarOpen(false); }}><Icon size={18}/><span>{item.label}</span></button>;
        })}</section>
      )}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><ShieldCheck size={17}/><span>Church data protection<br/><small>Tenant isolation active</small></span></div><small>Church360 · Initial build</small></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="icon-button menu-toggle" onClick={() => setSidebarOpen(true)}><Menu/></button><div><div className="breadcrumbs">Workspace <span>/</span> {activeItem.label}</div><h1>{activeItem.label}</h1></div></div><div className="top-actions"><span className={isSupabaseConfigured ? "connection online" : "connection"}><i/> {isSupabaseConfigured ? "Supabase configured" : "Setup required"}</span><button className="icon-button" title="Notifications" onClick={()=>setActive("notifications")}><Bell/></button>{userEmail ? <button className="user-chip" onClick={signOut}><span className="user-avatar">{userEmail[0]?.toUpperCase()}</span><span>{userEmail}</span><LogOut size={15}/></button> : <button className="primary-button small" onClick={() => setAuthOpen(true)}>Sign in</button>}</div></header>

      <div className="content">
        {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice("")}><X size={15}/></button></div>}
        {active === "dashboard" ? <Dashboard onNavigate={setActive} onNew={() => setCertOpen(true)} churchName={churchName} churchId={churchId} availableNavKeys={dashboardNavKeys}/> :
          active === "certificates" ? <Certificates churchId={churchId} onNew={() => setCertOpen(true)} refresh={certificateRefresh}/> :
          active === "members" || active === "families" ? <People kind={active} churchId={churchId}/> :
          active === "team" ? <TeamManagement churchId={churchId}/> :
          active === "staff" ? <StaffManagement churchId={churchId}/> :
          active === "churches" ? <DataModule churchId={churchId} table="church_branches" permissionModule="branches" title="Church Branches & Campuses" description="Manage campuses, branch contact details and locations for this church." fields={[{name:"name",label:"Branch name"},{name:"branch_code",label:"Branch code"},{name:"address",label:"Address"},{name:"phone",label:"Phone"},{name:"is_head_office",label:"Head office",type:"boolean",defaultValue:"false"}]}/> :
          active === "documents" ? <DocumentReview churchId={churchId}/> :
          active === "attendance" ? <OperationsHub churchId={churchId} kind="attendance"/> :
          active === "ministries" ? <><DataModule churchId={churchId} table="ministries" permissionModule="ministries" title="Ministries" description="Organize ministry teams, leaders and activities." fields={[{name:"name",label:"Ministry name",required:true},{name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},{name:"description",label:"Description"},{name:"leader_member_id",label:"Ministry leader",lookup:{table:"members",labelField:"member_number"}}]}/><DataModule churchId={churchId} table="ministry_members" permissionModule="ministries" title="Ministry team members" description="Assign church members to ministry teams and record their roles." fields={[{name:"ministry_id",label:"Ministry",required:true,lookup:{table:"ministries",labelField:"name"}},{name:"member_id",label:"Member",required:true,lookup:{table:"members",labelField:"member_number"}},{name:"ministry_role",label:"Team role"},{name:"joined_at",label:"Joined date",type:"date"}]}/></> :
          active === "events" ? <DataModule churchId={churchId} table="church_events" permissionModule="events" title="Events & Calendar" description="Plan worship services, celebrations, meetings and community events." fields={[{name:"title",label:"Event title"},{name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},{name:"event_type",label:"Event type"},{name:"starts_at",label:"Starts at",type:"datetime-local"},{name:"location",label:"Location"},{name:"description",label:"Description"}]}/> :
          active === "pastoral" ? <OperationsHub churchId={churchId} kind="pastoral"/> :
          active === "sunday_school" ? <SundaySchoolModule churchId={churchId}/> :
          active === "welfare" ? <WidowsWelfareModule churchId={churchId}/> :
          active === "finance" ? <OperationsHub churchId={churchId} kind="finance"/> : active === "donations" ? <DonationsModule churchId={churchId}/> : active === "donationTypes" ? <DonationTypesModule churchId={churchId}/> :
          active === "assets" ? <OperationsHub churchId={churchId} kind="assets"/> :
          active === "reports" ? <OperationsHub churchId={churchId} kind="reports"/> :
          active === "support" ? <ChurchSupportContact churchId={churchId} fullPage/> : active === "notifications" ? <NotificationsInbox churchId={churchId}/> : <SettingsPage churchId={churchId}/>}
      </div>
    </main>

    <ChurchSupportContact churchId={churchId}/>
    {churchOpen && <Modal title="Church workspaces" onClose={() => setChurchOpen(false)}><div className="workspace-list"><h3>Your churches</h3>{churchOptions.length?churchOptions.map(item=><button key={item.id} className={item.id===churchId?"workspace-option selected":"workspace-option"} onClick={()=>{setChurchId(item.id);setChurchName(item.display_name);setChurchOpen(false);}}><Church size={18}/><span>{item.display_name}</span>{item.id===churchId&&<CheckCircle2 size={16}/>}</button>):<p className="muted">No church workspaces are assigned to this account yet.</p>}<div className="divider-line"></div><p className="muted">To register a new church, use Register Church and provide its official church email and initial administrator login.</p><div className="modal-actions"><button className="secondary-button" onClick={() => setChurchOpen(false)}>Close</button></div></div></Modal>}
    {authOpen && <div className="auth-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false);}}><div className="church360-login-page" style={{fontFamily:String(loginSettings.fontFamily||"DM Sans"),gridTemplateColumns:loginSettings.visualPosition==="hidden"?"minmax(0,1fr)":undefined,backgroundImage:loginSettings.backgroundUrl?"linear-gradient(color-mix(in srgb, "+String(loginSettings.overlayColor||"#061436")+" "+String(Number(loginSettings.overlayOpacity??72))+"%, transparent),color-mix(in srgb, "+String(loginSettings.overlayColor||"#061436")+" "+String(Number(loginSettings.overlayOpacity??72))+"%, transparent)),url("+JSON.stringify(String(loginSettings.backgroundUrl))+")":undefined,backgroundSize:String(loginSettings.backgroundFit||"cover"),backgroundPosition:"center"}}><section className={loginSettings.backgroundUrl?"auth-visual custom-login-wallpaper":"auth-visual"} aria-label="Church360 login background" style={{display:loginSettings.visualPosition==="hidden"?"none":"flex",background:"transparent",gridColumn:loginSettings.visualPosition==="right"?"2":"1"}}>{Boolean(loginSettings.backgroundUrl)&&<img className="login-wallpaper-image" src={String(loginSettings.backgroundUrl)} alt="" />}</section><section className="auth-side" style={{background:"transparent",gridColumn:loginSettings.visualPosition==="hidden"?"1":loginSettings.visualPosition==="right"?"1":"2",justifyContent:loginSettings.cardPosition==="top"?"flex-start":loginSettings.cardPosition==="bottom"?"flex-end":"center"}}><div className="auth-card" style={{fontFamily:String(loginSettings.fontFamily||"DM Sans"),fontSize:Number(loginSettings.fontSize)||13,color:String(loginSettings.textColor||"#ffffff"),borderColor:String(loginSettings.accentColor||"#e5b95f"),background:"color-mix(in srgb, "+String(loginSettings.overlayColor||"#061436")+" "+String(Number(loginSettings.overlayOpacity??92))+"%, transparent)"}}>{loginSettings.showLogo===true&&loginSettings.logoPosition==="card"&&Boolean(loginSettings.logoUrl)&&<img src={String(loginSettings.logoUrl)} alt="Church login logo" style={{display:"block",maxWidth:130,maxHeight:62,objectFit:"contain",margin:"0 auto 12px"}}/>}<h2 style={{fontSize:Number(loginSettings.headingSize)||26,textAlign:String(loginSettings.headingAlign||"center") as "left"|"center"|"right"}}>{String(loginSettings.brandTitle||"Church360")}</h2>{authMode!=="login"&&<div className="auth-tabs"><button className="auth-tab active" onClick={()=>setAuthMode("login")}>← Back to Church Login</button></div>}<div className="auth-form">{notice && <div className="notice auth-notice" role="alert"><span>{notice}</span><button type="button" onClick={() => setNotice("")}><X size={15}/></button></div>}{authMode==="login"?<>{loginSettings.showWelcome!==false&&<p className="muted" style={{textAlign:String(loginSettings.welcomeAlign||"center") as "left"|"center"|"right"}}>{String(loginSettings.welcomeText||"Sign in to your church workspace")}</p>}<label style={{textAlign:String(loginSettings.labelAlign||"left") as "left"|"center"|"right"}}>{String(loginSettings.churchIdLabel||"Church ID")}</label><input className="field" value={loginChurchCode} onChange={e=>setLoginChurchCode(e.target.value.toUpperCase())} placeholder="CH-000001"/><label style={{textAlign:String(loginSettings.labelAlign||"left") as "left"|"center"|"right"}}>{String(loginSettings.usernameLabel||"Username")}</label><input className="field" autoComplete="username" value={loginUsername} onChange={e=>setLoginUsername(e.target.value)} placeholder="Enter username or email"/><label style={{textAlign:String(loginSettings.labelAlign||"left") as "left"|"center"|"right"}}>{String(loginSettings.passwordLabel||"Password")}</label><input className="field" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password"/><div className="auth-options"><label className="auth-remember"><input type="checkbox"/> Remember Me</label><span className="auth-forgot" title="Contact your Church Administrator for password recovery">Forgot Password?</span></div><div className="modal-actions"><button className="primary-button" style={{background:String(loginSettings.accentColor||"#e5b95f"),color:"#082653"}} onClick={signIn} >{authBusy?"Please wait...":"➜  "+String(loginSettings.loginButtonText||"Sign In")}</button></div><button type="button" className="auth-support-link" onClick={()=>setAuthMode("support")}>Supporting Portal</button><button type="button" className="auth-demo-request" onClick={()=>{setDemoNotice("");setDemoOpen(true);}}>Request a Demo</button></>:<><p className="muted">Restricted access for the system Support Owner. This account is separate from every church administrator.</p><div className="auth-tabs"><span className="auth-tab active">Support Login</span></div><label>Support username</label><input className="field" autoComplete="username" value={supportUsername} onChange={e=>setSupportUsername(e.target.value)} placeholder="Support username"/><label>Password</label><input className="field" type="password" autoComplete="current-password" value={supportPassword} onChange={e=>setSupportPassword(e.target.value)} placeholder="Support password"/><div className="modal-actions"><button className="primary-button" onClick={supportSignIn} disabled={authBusy||!supportUsername.trim()||supportPassword.length<12}>{authBusy?"Please wait...":"Sign in to Supporting Portal"}</button></div></>}</div></div><div className="auth-credit" style={{textAlign:String(loginSettings.footerAlign||"center") as "left"|"center"|"right"}}>{loginSettings.showLogo===true&&loginSettings.logoPosition!=="card"&&<img src={String(loginSettings.logoUrl||"/noshaab-tech-logo.jpg?v=20261126")} alt="NOSHAAB TECH"/>}{loginSettings.showFooter!==false&&<div style={{whiteSpace:"pre-line"}}>{String(loginSettings.footerText||"Copyright © 2026 NOSHAAB TECH. All Rights Reserved.\nSoftware provided by NOSHAAB TECH\nDeveloper: AI ChatGPT\nConcept, writing and testing by Ricky Hameed")}</div>}</div></section></div></div>}
    {demoOpen&&<div role="dialog" aria-modal="true" aria-labelledby="demo-request-title" onMouseDown={e=>{if(e.target===e.currentTarget&&!demoBusy)setDemoOpen(false);}} style={{position:"fixed",inset:0,zIndex:99999,display:"grid",placeItems:"center",padding:16,boxSizing:"border-box",background:"rgba(3,14,36,.82)",backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)"}}><section style={{position:"relative",zIndex:1,width:"min(100%,620px)",maxHeight:"min(90dvh,820px)",overflowY:"auto",background:"#fff",color:"#17243a",border:"2px solid #d5ad55",borderRadius:18,boxShadow:"0 24px 80px rgba(0,0,0,.48)"}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"17px 21px",borderBottom:"1px solid #e7eaf0"}}><h3 id="demo-request-title" style={{margin:0,fontSize:17,color:"#102b5c"}}>Request a Church360 Demo</h3><button type="button" aria-label="Close" disabled={demoBusy} onClick={()=>setDemoOpen(false)} style={{border:0,background:"transparent",fontSize:24,cursor:"pointer",color:"#334155"}}>×</button></div><div style={{padding:20}}><p className="muted">Share your church details and our team will contact you to arrange a demonstration.</p><div className="form-grid">
      <div className="form-full"><label>Church name *</label><input className="field" value={demoForm.churchName} onChange={e=>setDemoForm(v=>({...v,churchName:e.target.value}))} maxLength={150} placeholder="Enter church name"/></div>
      <div className="form-full"><label>Church address *</label><textarea className="field" rows={2} value={demoForm.address} onChange={e=>setDemoForm(v=>({...v,address:e.target.value}))} maxLength={500} placeholder="Full church address"/></div>
      <div className="form-full"><label>Contact number *</label><input className="field" type="tel" value={demoForm.contactNumber} onChange={e=>setDemoForm(v=>({...v,contactNumber:e.target.value}))} maxLength={30} placeholder="+92..."/></div>
      <div className="form-full"><label>Message *</label><textarea className="field" rows={4} value={demoForm.message} onChange={e=>setDemoForm(v=>({...v,message:e.target.value}))} maxLength={2000} placeholder="Tell us what you would like to see in the demo."/></div>
    </div>{demoNotice&&<div className="notice" role="status">{demoNotice}</div>}<div className="modal-actions"><button className="secondary-button" disabled={demoBusy} onClick={()=>setDemoOpen(false)}>Cancel</button><button className="primary-button" disabled={demoBusy||!demoForm.churchName.trim()||!demoForm.address.trim()||!demoForm.contactNumber.trim()||!demoForm.message.trim()} onClick={()=>{void (async()=>{if(!supabase)return;setDemoBusy(true);setDemoNotice("");try{const {data,error}=await supabase.functions.invoke("support-portal-auth",{body:{action:"submit_demo_request",...demoForm}});if(error||data?.error)throw new Error(data?.error||error?.message||"Unable to submit demo request.");setDemoNotice("Your demo request has been sent to NOSHAAB TECH. Thank you.");setDemoForm({churchName:"",address:"",contactNumber:"",message:""});setTimeout(()=>setDemoOpen(false),1200);}catch(e){setDemoNotice(e instanceof Error?e.message:"Unable to submit demo request.");}finally{setDemoBusy(false);}})();}}>{demoBusy?"Sending...":"Send Demo Request"}</button></div></div></section></div>}
    {certOpen && <CertificateModal type={certType} setType={setCertType} churchId={churchId} countryCode={countryCode} onClose={() => setCertOpen(false)} onSave={async (payload) => { if (!supabase || !churchId) { setNotice("Sign in and create/select a church workspace before saving registrations."); return; } const { data, error } = await supabase.rpc("create_certificate_application", { p_church_id: churchId, p_certificate_type: certType, p_primary_person_name: payload.fullName, p_secondary_person_name: payload.secondName || null, p_event_date: payload.date || null, p_form_data: payload.formData, p_notes: payload.notes || null }); if (error) { setNotice(error.message); return; } const certId = data as string; const { data: authData } = await supabase.auth.getUser(); const { data: requirements } = await supabase.from("certificate_document_requirements").select("id,document_code").eq("church_id",churchId).eq("certificate_type",certType).eq("is_active",true).or("applicable_country.is.null,applicable_country.eq."+countryCode); for (const document of payload.documents.filter(item => item.file)) { const file = document.file!; const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_"); const path = churchId + "/" + certId + "/" + crypto.randomUUID() + "-" + safeName; const upload = await supabase.storage.from("church-private-documents").upload(path,file,{contentType:file.type,upsert:false}); if (upload.error) { setNotice("Registration saved, but an attachment upload failed: " + upload.error.message); return; } const requirement = requirements?.find(item => item.document_code === document.code); const saved = await supabase.from("certificate_attachments").insert({church_id:churchId,certificate_id:certId,requirement_id:requirement?.id??null,document_code:document.code,original_file_name:file.name,storage_path:path,mime_type:file.type,file_size_bytes:file.size,uploaded_by:authData.user?.id??null}); if (saved.error) { setNotice("Registration saved, but attachment metadata could not be saved: " + saved.error.message); return; } } const { data: record } = await supabase.from("certificates").select("registration_number").eq("id", certId).maybeSingle(); setCertOpen(false); setCertificateRefresh(value=>value+1); setNotice("Registration draft saved: " + (record?.registration_number ?? certId)); }}/>}
  </div>;
}

function Dashboard({ onNavigate, onNew, churchName, churchId, availableNavKeys }: { onNavigate: (key: ModuleKey) => void; onNew: () => void; churchName: string; churchId: string | null; availableNavKeys: ModuleKey[] }) {
  const [canCreateMember,setCanCreateMember]=useState(false);
  const [stats,setStats]=useState<Array<{label:string;value:string;hint:string;icon:typeof Users;target?:ModuleKey}>>([
    {label:"Registered Members",value:"—",hint:"Open member directory",icon:Users,target:"members"},
    {label:"Families",value:"—",hint:"Open family register",icon:HeartHandshake,target:"families"},
    {label:"Certificates Issued",value:"—",hint:"Open certificate register",icon:FileBadge,target:"certificates"},
    {label:"Pending Certificates",value:"—",hint:"Review applications",icon:FileText,target:"certificates"},
    {label:"Attendance This Month",value:"—",hint:"Open attendance",icon:ClipboardList,target:"attendance"},
    {label:"Donations This Month",value:"—",hint:"Open donations",icon:Banknote,target:"donations"},
    {label:"Low Stock Items",value:"—",hint:"Review inventory alerts",icon:Package,target:"assets"}
  ]);
  const [alerts,setAlerts]=useState<Array<{label:string;detail:string;count:number;target:ModuleKey}>>([]);
  useEffect(()=>{
    let alive=true;const client=supabase;
    if(!client||!churchId){setCanCreateMember(false);return ()=>{alive=false;};}
    void client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"members",p_action_key:"create"}).then(({data,error})=>{if(alive)setCanCreateMember(!error&&data===true);});
    return ()=>{alive=false;};
  },[churchId]);
  const [loading,setLoading]=useState(false);
  const [loadError,setLoadError]=useState("");
  useEffect(()=>{
    let alive=true;
    async function load(){
      if(!supabase||!churchId){setStats(old=>old.map(item=>({...item,value:"—"})));setAlerts([]);setLoading(false);setLoadError("");return;}
      setLoading(true);setLoadError("");
      const now=new Date();const monthStart=new Date(now.getFullYear(),now.getMonth(),1).toISOString();const nextMonth=new Date(now.getFullYear(),now.getMonth()+1,1).toISOString();
      const emptyCount={count:null,error:null};
      const emptyRows={data:null,error:null};
      const [members,families,certificates,pendingCertificates,attendance,donations,inventoryPermission,pastoralPermission,financePermission,eventPermission]=await Promise.all([
        availableNavKeys.includes("members")?supabase.from("members").select("id",{count:"exact",head:true}).eq("church_id",churchId):Promise.resolve(emptyCount),
        availableNavKeys.includes("families")?supabase.from("families").select("id",{count:"exact",head:true}).eq("church_id",churchId):Promise.resolve(emptyCount),
        availableNavKeys.includes("certificates")?supabase.from("certificates").select("id",{count:"exact",head:true}).eq("church_id",churchId).eq("status","issued"):Promise.resolve(emptyCount),
        availableNavKeys.includes("certificates")?supabase.from("certificates").select("id",{count:"exact",head:true}).eq("church_id",churchId).in("status",["submitted","under_review"]):Promise.resolve(emptyCount),
        availableNavKeys.includes("attendance")?supabase.from("attendance_records").select("id",{count:"exact",head:true}).eq("church_id",churchId).gte("check_in_at",monthStart).lt("check_in_at",nextMonth):Promise.resolve(emptyCount),
        availableNavKeys.includes("donations")?supabase.from("donations").select("amount,currency_code").eq("church_id",churchId).eq("status","posted").gte("donated_at",monthStart).lt("donated_at",nextMonth):Promise.resolve(emptyRows),
        supabase.rpc("can_church_action",{p_church_id:churchId,p_module_key:"inventory",p_action_key:"view"}),
        supabase.rpc("can_church_action",{p_church_id:churchId,p_module_key:"pastoral",p_action_key:"view"}),
        supabase.rpc("can_church_action",{p_church_id:churchId,p_module_key:"expenses",p_action_key:"view"}),
        supabase.rpc("can_church_action",{p_church_id:churchId,p_module_key:"events",p_action_key:"view"})
      ]);
      if(!alive)return;
      const donationTotals=new Map<string,number>();
      for(const row of donations.data??[]){const currency=String(row.currency_code??"").trim().toUpperCase();if(currency)donationTotals.set(currency,(donationTotals.get(currency)??0)+Number(row.amount??0));}
      const total=donationTotals.size?[...donationTotals.entries()].map(([currency,amount])=>{try{return new Intl.NumberFormat("en-GB",{style:"currency",currency,maximumFractionDigits:2}).format(amount);}catch{return currency+" "+new Intl.NumberFormat("en-GB",{maximumFractionDigits:2}).format(amount);}}).join(" · "):"0";
      const inventoryAllowed=inventoryPermission.data===true;
      const lowStock=inventoryAllowed?await supabase.from("inventory_low_stock").select("item_id",{count:"exact",head:true}).eq("church_id",churchId):null;
      const [dueFollowups,pendingExpenses,upcomingEvents,upcomingServices]=await Promise.all([
        pastoralPermission.data===true?supabase.from("pastoral_followups_due_report").select("id",{count:"exact",head:true}).eq("church_id",churchId):Promise.resolve(emptyCount),
        financePermission.data===true?supabase.from("expenses").select("id",{count:"exact",head:true}).eq("church_id",churchId).in("status",["draft","approved"]):Promise.resolve(emptyCount),
        eventPermission.data===true?supabase.from("church_events").select("id",{count:"exact",head:true}).eq("church_id",churchId).gte("starts_at",now.toISOString()).lt("starts_at",new Date(now.getTime()+7*86400000).toISOString()):Promise.resolve(emptyCount),
        eventPermission.data===true?supabase.from("church_services").select("id",{count:"exact",head:true}).eq("church_id",churchId).gte("starts_at",now.toISOString()).lt("starts_at",new Date(now.getTime()+7*86400000).toISOString()):Promise.resolve(emptyCount)
      ]);
      const failedMetrics=[members.error,families.error,certificates.error,pendingCertificates.error,attendance.error,donations.error,lowStock?.error,dueFollowups.error,pendingExpenses.error,upcomingEvents.error,upcomingServices.error].filter(Boolean);
      setLoadError(failedMetrics.length?"Some dashboard figures could not be loaded. Please refresh or check your access permissions.":"");
      const lowCount=lowStock?.error?null:lowStock?.count??0;
      const dueCount=dueFollowups.error?null:dueFollowups.count??0;
      const expenseCount=pendingExpenses.error?null:pendingExpenses.count??0;
      const eventCount=upcomingEvents.error||upcomingServices.error?null:(upcomingEvents.count??0)+(upcomingServices.count??0);
      setStats([
        {label:"Registered Members",value:members.error?"Unavailable":String(members.count??0),hint:"Open member directory",icon:Users,target:"members"},
        {label:"Families",value:families.error?"Unavailable":String(families.count??0),hint:"Open family register",icon:HeartHandshake,target:"families"},
        {label:"Certificates Issued",value:certificates.error?"Unavailable":String(certificates.count??0),hint:"Open certificate register",icon:FileBadge,target:"certificates"},
        {label:"Pending Certificates",value:pendingCertificates.error?"Unavailable":String(pendingCertificates.count??0),hint:"Review applications",icon:FileText,target:"certificates"},
        {label:"Attendance This Month",value:attendance.error?"Unavailable":String(attendance.count??0),hint:"Open attendance",icon:ClipboardList,target:"attendance"},
        {label:"Donations This Month",value:donations.error?"Unavailable":total,hint:"Open donations",icon:Banknote,target:"donations"},
        {label:"Low Stock Items",value:inventoryAllowed?(lowStock?.error?"Unavailable":String(lowCount??0)):"Restricted",hint:"Review inventory alerts",icon:Package,target:"assets"}
      ]);
      const nextAlerts:Array<{label:string;detail:string;count:number;target:ModuleKey}>=[];
      if(pendingCertificates.count&&availableNavKeys.includes("certificates"))nextAlerts.push({label:"Certificates awaiting review",detail:"Submitted or under-review registrations need attention.",count:pendingCertificates.count,target:"certificates"});
      if(dueCount&&availableNavKeys.includes("pastoral"))nextAlerts.push({label:"Pastoral follow-ups due",detail:"Confidential follow-ups are visible only to authorized pastoral users.",count:dueCount,target:"pastoral"});
      if(expenseCount&&availableNavKeys.includes("finance"))nextAlerts.push({label:"Expenses requiring action",detail:"Draft or approved expenses are waiting for approval or posting.",count:expenseCount,target:"finance"});
      if(lowCount&&availableNavKeys.includes("assets"))nextAlerts.push({label:"Inventory below reorder level",detail:"Review low-stock items by branch.",count:lowCount,target:"assets"});
      if(eventCount&&availableNavKeys.includes("events"))nextAlerts.push({label:"Upcoming services and events",detail:"Scheduled within the next seven days.",count:eventCount,target:"events"});
      setAlerts(nextAlerts);
      setLoading(false);
    }
    void load().catch(error=>{if(alive){setLoadError(error instanceof Error?error.message:"Dashboard data could not be loaded.");setLoading(false);}});return()=>{alive=false;};
  },[churchId,availableNavKeys]);
  return <><div className="welcome-row"><div><div className="eyebrow">CHURCH ADMINISTRATION</div><h2>{churchName ? "Welcome to " + churchName : "Welcome to your church workspace"}</h2><p>One secure place to manage people, records, ministries and resources.</p></div>{canCreateMember&&<button className="primary-button" onClick={onNew} disabled={!churchId}><Plus size={17}/> New registration</button>}</div>
    <div className="setup-banner"><div className="setup-icon"><ShieldCheck/></div><div><b>{churchId?"Church workspace connected":"Your workspace setup is next"}</b><p>{churchId?"Live summary data is being loaded from this church workspace.":"Sign in and create your first church workspace to manage records and invite authorized staff."}</p></div><span className="status-pill">{churchId?(loading?"Loading":"Connected"):"Setup pending"}</span></div>
    <div className="stat-grid">{stats.filter(s=>!s.target||availableNavKeys.includes(s.target)).map(s=>{const Icon=s.icon;return <button type="button" className="stat-card stat-card-link" key={s.label} onClick={()=>s.target&&onNavigate(s.target)}><div className="stat-top"><span>{s.label}</span><Icon size={19}/></div><strong>{s.value}</strong><small>{s.hint}</small></button>;})}</div>
    <div className="section-heading"><div><h3>Attention required</h3><p>Live operational alerts based on your access permissions.</p></div></div>
    <div className="panel dashboard-alerts">{loading?<div className="empty-state">Checking operational alerts...</div>:loadError?<div className="empty-state">Some dashboard data is unavailable. Refresh the page or contact your church administrator if this continues.</div>:alerts.length?alerts.map(alert=><button type="button" className="dashboard-alert" key={alert.label} onClick={()=>onNavigate(alert.target)}><span className="dashboard-alert-count">{alert.count}</span><span className="dashboard-alert-copy"><b>{alert.label}</b><small>{alert.detail}</small></span><span className="dashboard-alert-open">Open</span></button>):<div className="empty-state"><CheckCircle2/><b>No outstanding alerts</b><small>There are no pending operational items visible to your account.</small></div>}</div>
    <div className="section-heading"><div><h3>Quick access</h3><p>Open a core area of your church administration.</p></div></div>
    <div className="quick-grid">{[{label:"Register a member",icon:Users,key:"members" as ModuleKey,desc:"Member profiles and household links"},{label:"Family register",icon:HeartHandshake,key:"families" as ModuleKey,desc:"Households and family relationships"},{label:"Certificates",icon:FileBadge,key:"certificates" as ModuleKey,desc:"Marriage, birth, death and baptism"},{label:"Inventory & Assets",icon:Package,key:"assets" as ModuleKey,desc:"Stock levels, equipment and maintenance"},{label:"Church settings",icon:Settings,key:"settings" as ModuleKey,desc:"Branding, language and permissions"}].filter(x=>availableNavKeys.includes(x.key)).map(x=>{const Icon=x.icon;return <button className="quick-card" key={x.label} onClick={()=>onNavigate(x.key)}><span><Icon/></span><b>{x.label}</b><small>{x.desc}</small></button>;})}</div>

  </>;
}

function Certificates({ churchId, onNew, refresh }: { churchId: string | null; onNew: () => void; refresh: number }) {
  const [printId,setPrintId] = useState<string|null>(null);
  const [detailsId,setDetailsId] = useState<string|null>(null);
  const [records,setRecords] = useState<Array<Record<string,unknown>>>([]);
  const [message,setMessage] = useState("");
  const [search,setSearch] = useState("");
  const [typeFilter,setTypeFilter] = useState("all");
  const [statusFilter,setStatusFilter] = useState("all");
  const [certificateActions,setCertificateActions]=useState({view:false,create:false,edit:false,approve:false,issue:false});
  useEffect(()=>{
    let alive=true;const client=supabase;
    if(!client||!churchId){setCertificateActions({view:false,create:false,edit:false,approve:false,issue:false});return ()=>{alive=false;};}
    const actions=["view","create","edit","approve","issue"] as const;
    void Promise.all(actions.map(async action=>{
      const {data,error}=await client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"certificates",p_action_key:action});
      return [action,!error&&data===true] as const;
    })).then(results=>{if(alive)setCertificateActions(Object.fromEntries(results) as typeof certificateActions);});
    return ()=>{alive=false;};
  },[churchId]);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase || !churchId) { setRecords([]); return; }
      const {data,error} = await supabase.from("certificates").select("id,registration_number,certificate_type,primary_person_name,secondary_person_name,status,event_date,event_place,issued_at,issued_pdf_path,form_data,created_at").eq("church_id",churchId).order("created_at",{ascending:false});
      if (!alive) return;
      if (error) setMessage(error.message); else setRecords((data ?? []) as Array<Record<string,unknown>>);
    }
    void load();
    return () => { alive = false; };
  },[churchId,refresh]);
  async function advance(id:string,status:string,reason?:string){
    const requiredAction=status==="issued"?"issue":status==="approved"||status==="rejected"?"approve":"edit";
    if(!supabase||!certificateActions[requiredAction])return;
    setMessage("");
    const {error}=await supabase.rpc("transition_certificate",{p_certificate_id:id,p_target_status:status,p_reason:reason??null});
    if(error){setMessage("Unable to update certificate status: "+error.message);return;}
    setMessage("Certificate status updated to "+status.replaceAll("_"," ")+".");
    const {data,error:loadError}=await supabase.from("certificates").select("id,registration_number,certificate_type,primary_person_name,status,event_date,created_at").eq("church_id",churchId).order("created_at",{ascending:false});
    if(loadError)setMessage("Status updated, but the register could not refresh: "+loadError.message);
    else setRecords((data??[]) as Array<Record<string,unknown>>);
  }
  async function reissue(id:string){
    if(!supabase||!certificateActions.create)return;
    const reason=window.prompt("Enter the correction or reissue reason:");
    if(!reason?.trim())return;
    const {error}=await supabase.rpc("reissue_certificate",{p_certificate_id:id,p_reason:reason.trim()});
    if(error){setMessage("Unable to reissue certificate: "+error.message);return;}
    setMessage("A replacement draft has been created. Complete its document review before issuing.");
    const {data:updated,error:loadError}=await supabase.from("certificates").select("id,registration_number,certificate_type,primary_person_name,status,event_date,created_at").eq("church_id",churchId).order("created_at",{ascending:false});
    if(loadError)setMessage("Replacement created, but register refresh failed: "+loadError.message);
    else setRecords((updated??[]) as Array<Record<string,unknown>>);
  }
  const filteredRecords=records.filter(record=>{
    const type=String(record.certificate_type??"");
    const status=String(record.status??"");
    const searchable=[record.registration_number,record.primary_person_name,record.secondary_person_name,record.event_date,type,status].join(" ").toLowerCase();
    return (typeFilter==="all"||type===typeFilter)&&(statusFilter==="all"||status===statusFilter)&&searchable.includes(search.trim().toLowerCase());
  });
  return <>
    <div className="page-intro"><div><h2>Certificates & Church Registers</h2><p>Manage applications, supporting documents, approvals and certificate issuance.</p></div>{certificateActions.create&&<button className="primary-button" onClick={onNew}><Plus size={17}/> New registration</button>}</div>
    <div className="cert-grid">{certTypes.map(t => <div className="cert-card" key={t.value}><div className="cert-icon"><FileBadge/></div><div><b>{t.label}</b><small>{t.prefix}-YYYY-000001 numbering format</small></div><span className="soft-pill">Register</span></div>)}</div>
    <div className="panel"><div className="panel-heading"><div><h3>Registration register</h3><p>Draft, submitted, approved and issued church records.</p></div><span className="soft-pill">{filteredRecords.length} of {records.length} records</span></div>
      <div className="form-grid certificate-register-filters">
        <div className="form-full"><label>Search certificates</label><input className="field" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search registration number, person, date or status"/></div>
        <div><label>Certificate type</label><select className="field" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">All certificate types</option>{certTypes.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
        <div><label>Registration status</label><select className="field" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option>{["draft","submitted","under_review","approved","issued","rejected","cancelled"].map(status=><option key={status} value={status}>{status.replaceAll("_"," ")}</option>)}</select></div>
      </div>
      {message && <div className="notice">{message}</div>}
      {filteredRecords.length ? <div className="records-table"><div className="record-row record-head"><span>Registration no.</span><span>Type</span><span>Person / Family</span><span>Status</span><span>Event date</span></div>{filteredRecords.map(r=><div className="record-row" key={String(r.id)}><b>{String(r.registration_number)}</b><span>{String(r.certificate_type).replaceAll("_"," ")}</span><span>{String(r.primary_person_name)}{r.secondary_person_name? " & "+String(r.secondary_person_name):""}</span><span className="soft-pill">{String(r.status).replaceAll("_"," ")}</span><span>{String(r.event_date ?? "—")}</span><span className="row-actions">{certificateActions.view&&<button onClick={()=>setDetailsId(String(r.id))}>Details</button>}{String(r.status)==="draft"&&certificateActions.edit&&<><button onClick={()=>void advance(String(r.id),"submitted")}>Submit</button><button onClick={()=>void advance(String(r.id),"cancelled","Cancelled by church administrator")}>Cancel</button></>}{String(r.status)==="submitted"&&certificateActions.edit&&<button onClick={()=>void advance(String(r.id),"under_review")}>Start review</button>}{String(r.status)==="under_review"&&certificateActions.approve&&<><button onClick={()=>void advance(String(r.id),"approved")}>Approve</button><button onClick={()=>{const reason=window.prompt("Enter the reason for rejecting this certificate:");if(reason?.trim())void advance(String(r.id),"rejected",reason.trim());}}>Reject</button></>}{String(r.status)==="approved"&&certificateActions.issue&&<button onClick={()=>void advance(String(r.id),"issued")}>Issue</button>}{String(r.status)==="issued"&&<>{certificateActions.view&&<button onClick={()=>setPrintId(String(r.id))}>Print</button>}{certificateActions.create&&<button onClick={()=>void reissue(String(r.id))}>Correct / Reissue</button>}</>}</span></div>)}</div> : <div className="empty-state"><FileText/><b>{records.length?"No matching certificates":"No registrations yet"}</b><small>{records.length?"Try changing the search text or filters.":"Start a registration to build the church's official register."}</small></div>}
    </div>
    {detailsId&&certificateActions.view&&(()=>{const r=records.find(item=>String(item.id)===detailsId);if(!r)return null;const form=(r.form_data??{}) as Record<string,unknown>;return <Modal title="Certificate application details" onClose={()=>setDetailsId(null)}><div className="form-grid">
      <div><label>Registration number</label><b>{String(r.registration_number??"—")}</b></div><div><label>Certificate type</label><b>{String(r.certificate_type??"—").replaceAll("_"," ")}</b></div>
      <div><label>Primary person / family</label><b>{String(r.primary_person_name??"—")}</b></div><div><label>Second person</label><b>{String(r.secondary_person_name??"—")}</b></div>
      <div><label>Event date</label><b>{String(r.event_date??"—")}</b></div><div><label>Event place / venue</label><b>{String(r.event_place??form.event_place??"—")}</b></div>
      <div><label>Branch</label><b>{String(form.branch_name??form.branch_id??"Main / default branch")}</b></div><div><label>Application status</label><b>{String(r.status??"—").replaceAll("_"," ")}</b></div>
      <div><label>Submitted / created</label><b>{r.created_at?new Date(String(r.created_at)).toLocaleString("en-GB"):"—"}</b></div><div><label>Issued date</label><b>{r.issued_at?new Date(String(r.issued_at)).toLocaleString("en-GB"):"Not issued"}</b></div>
      <div><label>Father name</label><b>{String(form.father_name??"—")}</b></div><div><label>Mother name</label><b>{String(form.mother_name??"—")}</b></div>
      <div className="form-full"><label>Identity reference</label><b>{String(form.primary_identity??"—")}{form.secondary_identity?" · "+String(form.secondary_identity):""}</b></div>
      <div className="form-full"><label>Witness details</label><b>{String(form.witness_details??"—")}</b></div>
      <div className="form-full"><label>Application notes</label><p>{String(form.notes??"No notes recorded.")}</p></div>
      <div className="form-full"><label>Issued PDF archive</label><b>{r.issued_pdf_path?"Archived in private church storage":"Not archived yet"}</b></div>
    </div><div className="modal-actions"><button className="primary-button" onClick={()=>setDetailsId(null)}>Close</button></div></Modal>;})()}
    {printId&&<CertificatePrint certificateId={printId} onClose={()=>setPrintId(null)}/>}
  </>;
}
function People({ kind, churchId }: { kind: "members" | "families"; churchId: string | null }) {
  const family = kind === "families";
  const [rows,setRows] = useState<Array<Record<string,unknown>>>([]);
  const [familyOptions,setFamilyOptions] = useState<Array<{id:string;family_name:string;family_number:string}>>([]);
  const [branchOptions,setBranchOptions]=useState<Array<{id:string;name:string}>>([]);
  const [show,setShow] = useState(false);
  const [formMode,setFormMode] = useState<"family"|"member">(kind==="families"?"family":"member");
  const [editingId,setEditingId] = useState<string|null>(null);
  const [search,setSearch] = useState("");
  const [selectedMemberId,setSelectedMemberId] = useState<string|null>(null);
  const [selectedFamilyId,setSelectedFamilyId] = useState<string|null>(null);
  const [familyMembersRefresh,setFamilyMembersRefresh] = useState(0);
  const [form,setForm] = useState<Record<string,string>>({});
  const [showDocumentOptions,setShowDocumentOptions]=useState(false);
  const [pendingDocuments,setPendingDocuments]=useState<Record<string,File|null>>({});
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  const [loading,setLoading] = useState(true);
  const [peopleActions,setPeopleActions]=useState({view:false,create:false,edit:false,delete:false,documents:false,createMember:false});
  useEffect(()=>{
    let alive=true;
    const client=supabase;
    if(!client||!churchId){setPeopleActions({view:false,create:false,edit:false,delete:false,documents:false,createMember:false});return ()=>{alive=false;};}
    const moduleKey=family?"families":"members";
    const actions=["view","create","edit","delete"] as const;
    void Promise.all([
      ...actions.map(async action=>{
        const {data,error}=await client.rpc("can_church_action",{p_church_id:churchId,p_module_key:moduleKey,p_action_key:action});
        return [action,!error&&data===true] as const;
      }),
      ...(family?[client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"members",p_action_key:"create"}).then(({data,error})=>["createMember",!error&&data===true] as const)]:[
        client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"member_documents",p_action_key:"view"}).then(({data,error})=>["documents",!error&&data===true] as const),
        client.rpc("can_church_action",{p_church_id:churchId,p_module_key:"members",p_action_key:"create"}).then(({data,error})=>["createMember",!error&&data===true] as const)
      ])
    ]).then(results=>{
      if(!alive)return;
      setPeopleActions(Object.fromEntries(results) as {view:boolean;create:boolean;edit:boolean;delete:boolean;documents:boolean;createMember:boolean});
    });
    return ()=>{alive=false;};
  },[churchId,family]);
  const canCreate=peopleActions.create;
  const canCreateMember=peopleActions.createMember;
  const canEdit=peopleActions.edit;
  const canViewFamily=peopleActions.view;
  const canViewDocuments=peopleActions.documents;

  const memberFields = [
    ["first_name","First name"],["middle_name","Middle name"],["last_name","Last name"],
    ["gender","Gender"],["date_of_birth","Date of birth"],["phone","Phone"],["email","Email"],
    ["address","Address"],["identity_type","Identity type"],["identity_last4","Identity last 4 digits"],
    ["membership_status","Membership status"],["joined_on","Joined on"],["notes","Notes"]
  ] as const;
  const familyFields = [["family_name","Family name"],["phone","Phone"],["address","Address"],["notes","Notes"]] as const;

  async function load() {
    if(!supabase){setLoading(false);return;}
    setLoading(true);
    const activeChurchId=churchId;
    if(!activeChurchId){setRows([]);setFamilyOptions([]);setBranchOptions([]);setLoading(false);return;}
    const {data:familyData}=await supabase.from("families").select("id,family_name,family_number").eq("church_id",activeChurchId).order("family_name");
    const {data:branchData}=await supabase.from("church_branches").select("id,name").eq("church_id",activeChurchId).order("name");
    setBranchOptions((branchData??[]) as Array<{id:string;name:string}>);
    setFamilyOptions((familyData??[]) as Array<{id:string;family_name:string;family_number:string}>);
    const request=family
      ? supabase.from("families").select("id,family_number,family_name,phone,address,notes,branch_id,created_at").eq("church_id",activeChurchId).order("created_at",{ascending:false})
      : supabase.from("members").select("id,member_number,family_id,branch_id,first_name,middle_name,last_name,gender,date_of_birth,phone,email,address,identity_type,identity_last4,membership_status,joined_on,notes,created_at").eq("church_id",activeChurchId).order("created_at",{ascending:false});
    const {data,error}=await request;
    if(error)setMessage("Unable to load records: "+error.message);
    else setRows((data??[]) as Array<Record<string,unknown>>);
    setLoading(false);
  }
  useEffect(()=>{void load();},[family,churchId]);

  function openNew(){
    const initial:Record<string,string>={};
    (family?familyFields:memberFields).forEach(([key])=>initial[key]="");
    if(!family){initial.membership_status="active";initial.joined_on=new Date().toISOString().slice(0,10);initial.relationship="member";initial.is_primary_contact="false";}
    setFormMode(family?"family":"member");setForm(initial);setPendingDocuments({});setShowDocumentOptions(false);setEditingId(null);setShow(true);
  }
  function openNewForFamily(familyId:string){
    const initial:Record<string,string>={};
    memberFields.forEach(([key])=>initial[key]="");
    initial.membership_status="active";
    initial.joined_on=new Date().toISOString().slice(0,10);
    initial.family_id=familyId;
    initial.relationship="child";
    initial.is_primary_contact="false";
    setFormMode("member");setForm(initial);setPendingDocuments({});setShowDocumentOptions(false);setEditingId(null);setShow(true);
  }
  async function openEdit(row:Record<string,unknown>){
    const initial:Record<string,string>={};
    setFormMode(family?"family":"member");
    (family?familyFields:memberFields).forEach(([key])=>initial[key]=row[key]==null?"":String(row[key]).slice(0,key==="date_of_birth"||key==="joined_on"?10:undefined));
    if(!family){
      initial.family_id=String(row.family_id??"");initial.relationship="member";initial.is_primary_contact="false";
      if(row.family_id&&supabase){
        const {data}=await supabase.from("family_relationships").select("relationship,is_primary_contact").eq("church_id",churchId).eq("family_id",String(row.family_id)).eq("member_id",String(row.id)).maybeSingle();
        if(data){initial.relationship=String(data.relationship??"member");initial.is_primary_contact=String(data.is_primary_contact??false);}
      }
    }
    setForm(initial);setPendingDocuments({});setShowDocumentOptions(false);setEditingId(String(row.id));setShow(true);
  }
  function change(key:string,value:string){setForm(old=>({...old,[key]:value}));}
  async function save(){
    if(!supabase||!churchId)return;
    const savingFamily=formMode==="family";
    const required=savingFamily?["family_name"]:["first_name","last_name"];
    if(required.some(key=>!(form[key]??"").trim())){setMessage("Please complete all required fields.");return;}
    setSaving(true);setMessage("");
    const keys=savingFamily?[...familyFields.map(([key])=>key),"branch_id"]:[...memberFields.map(([key])=>key),"family_id","branch_id"];
    const payload:Record<string,unknown>={church_id:churchId};
    keys.forEach(key=>{
      const value=form[key]??"";
      if(value.trim())payload[key]=value.trim();
      else if(["family_id","branch_id","middle_name","date_of_birth","email","address","identity_type","identity_last4","notes"].includes(key))payload[key]=null;
    });
    const result=editingId
      ? await supabase.from(savingFamily?"families":"members").update(payload).eq("id",editingId).eq("church_id",churchId).select("id").maybeSingle()
      : await supabase.from(savingFamily?"families":"members").insert(payload).select("id").single();
    if(result.error){setSaving(false);setMessage("Unable to save record: "+result.error.message);return;}
    const savedId=editingId??String(result.data?.id??"");
    if(!savingFamily&&savedId){
      const familyId=form.family_id??"";
      if(familyId){
        const {error:clearError}=await supabase.from("family_relationships").delete().eq("church_id",churchId).eq("member_id",savedId).neq("family_id",familyId);
        if(clearError){setSaving(false);setMessage("Member saved, but previous family link could not be cleared: "+clearError.message);await load();return;}
        const {error:relationshipError}=await supabase.from("family_relationships").upsert({
          church_id:churchId,family_id:familyId,member_id:savedId,
          relationship:form.relationship||"member",is_primary_contact:form.is_primary_contact==="true"
        },{onConflict:"family_id,member_id"});
        if(relationshipError){setSaving(false);setMessage("Member saved, but family relationship could not be updated: "+relationshipError.message);await load();return;}
      } else if(editingId) {
        const {error:relationshipError}=await supabase.from("family_relationships").delete().eq("church_id",churchId).eq("member_id",savedId);
        if(relationshipError){setSaving(false);setMessage("Member saved, but old family link could not be removed: "+relationshipError.message);await load();return;}
      }
    }
    const documentTypes=savingFamily
      ? [{key:"cnic_front",label:"CNIC Front",type:"identity"},{key:"cnic_back",label:"CNIC Back",type:"identity"},{key:"government_birth",label:"Government Birth Certificate",type:"birth_record"},{key:"hospital_birth",label:"Hospital Birth Certificate / Birth Slip",type:"hospital_birth_record"},{key:"other",label:"Other Supporting Document",type:"other"}]
      : [{key:"cnic_front",label:"CNIC Front",type:"identity"},{key:"cnic_back",label:"CNIC Back",type:"identity"},{key:"government_birth",label:"Government Birth Certificate",type:"birth_record"},{key:"hospital_birth",label:"Hospital Birth Certificate / Birth Slip",type:"birth_record"},{key:"other",label:"Other Supporting Document",type:"other"}];
    const selectedDocs=documentTypes.filter(item=>pendingDocuments[item.key]);
    if(selectedDocs.length){
      const {data:userData}=await supabase.auth.getUser();
      for(const item of selectedDocs){
        const file=pendingDocuments[item.key]!;
        if(file.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(file.type)){
          setSaving(false);setMessage(item.label+": only PDF, JPG or PNG up to 10 MB is allowed.");return;
        }
        const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const path=churchId+"/"+savedId+(savingFamily?"/family-documents/":"/member-documents/")+crypto.randomUUID()+"-"+safeName;
        const {error:uploadError}=await supabase.storage.from("church-private-documents").upload(path,file,{contentType:file.type,upsert:false});
        if(uploadError){setSaving(false);setMessage(item.label+" upload failed: "+uploadError.message+" Your record has been saved; you can retry from Documents.");return;}
        const table=savingFamily?"family_documents":"member_documents";
        const {error:metadataError}=await supabase.from(table).insert({
          church_id:churchId,[savingFamily?"family_id":"member_id"]:savedId,document_type:item.type,
          file_name:file.name,storage_path:path,mime_type:file.type,file_size_bytes:file.size,created_by:userData.user?.id??null
        });
        if(metadataError){setSaving(false);setMessage(item.label+" uploaded but its record could not be saved: "+metadataError.message);return;}
      }
    }
    setSaving(false);setShow(false);setEditingId(null);setPendingDocuments({});setShowDocumentOptions(false);setMessage(savingFamily?"Family record saved.":"Member profile and family relationship saved.");if(family&&!savingFamily)setFamilyMembersRefresh(value=>value+1);await load();
  }
  async function archiveMember(row:Record<string,unknown>){
    if(!supabase||!churchId)return;
    const {error}=await supabase.from("members").update({membership_status:"inactive"}).eq("id",String(row.id)).eq("church_id",churchId);
    if(error)setMessage("Unable to archive member: "+error.message);
    else{setMessage("Member archived. The historical record has been retained.");await load();}
  }
  const visible=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(search.toLowerCase()));

  return <>
    <div className="page-intro"><div><h2>{family?"Family Registration":"Member Directory"}</h2><p>{family?"Maintain household profiles and contact details.":"Manage member identity, contact, membership and family information."}</p></div>{canCreate&&<button className="primary-button" onClick={openNew} disabled={!churchId}><Plus size={17}/>{family?"New family":"Add member"}</button>}</div>
    <div className="panel"><div className="form-grid"><div className="form-full"><label>Search register</label><input className="field" value={search} onChange={e=>setSearch(e.target.value)} placeholder={family?"Search family name, number or phone":"Search name, member number, phone or email"}/></div></div></div>
    {message&&<div className="notice">{message}</div>}
    {show&&<div className="panel form-panel"><h3>{editingId?"Edit":"New"} {formMode==="family"?"family":"member profile"}</h3><div className="form-grid">
      <div className="form-full"><label>Church branch</label><select className="field" value={form.branch_id??""} onChange={e=>change("branch_id",e.target.value)}><option value="">Main / default branch</option>{branchOptions.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
      {(formMode==="family"?familyFields:memberFields).map(([key,label])=><div key={key} className={key==="address"||key==="notes"?"form-full":""}><label>{label}{(formMode==="member"&&["first_name","last_name"].includes(key))||key==="family_name"?" *":""}</label>{key==="gender"?<select className="field" value={form[key]??""} onChange={e=>change(key,e.target.value)}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option><option value="unspecified">Prefer not to say</option></select>:key==="membership_status"?<select className="field" value={form[key]??"active"} onChange={e=>change(key,e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option><option value="transferred">Transferred</option><option value="deceased">Deceased</option></select>:<input className="field" type={["date_of_birth","joined_on"].includes(key)?"date":"text"} value={form[key]??""} onChange={e=>change(key,e.target.value)}/>}</div>)}
      {formMode==="member"&&<><div className="form-full"><label>Family household</label><select className="field" value={form.family_id??""} onChange={e=>change("family_id",e.target.value)}><option value="">No family linked</option>{familyOptions.map(item=><option key={item.id} value={item.id}>{item.family_name} ({item.family_number})</option>)}</select></div>{!!form.family_id&&<><div><label>Family relationship</label><select className="field" value={form.relationship??"member"} onChange={e=>change("relationship",e.target.value)}>{["head","spouse","child","son","daughter","parent","grandparent","sibling","guardian","dependent","member","other"].map(item=><option key={item} value={item}>{item.replaceAll("_"," ")}</option>)}</select></div><div className="form-full"><label><input type="checkbox" checked={form.is_primary_contact==="true"} onChange={e=>change("is_primary_contact",String(e.target.checked))}/> Primary family contact</label></div></>}</>}
    </div><div className="form-full" style={{marginTop:16}}>
      <button type="button" className="secondary-button" onClick={()=>setShowDocumentOptions(value=>!value)}><Plus size={16}/> Add Document</button>
      {showDocumentOptions&&<div className="panel" style={{marginTop:12}}>
        <p>Optional documents — PDF, JPG or PNG, maximum 10 MB each.</p>
        <div className="form-grid">
          {[["cnic_front","CNIC Front"],["cnic_back","CNIC Back"],["government_birth","Government Birth Certificate"],["hospital_birth","Hospital Birth Certificate / Birth Slip"],["other","Other Supporting Document"]].map(([key,label])=><div key={key}><label>{label}</label><input className="field" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>setPendingDocuments(old=>({...old,[key]:e.target.files?.[0]??null}))}/>{pendingDocuments[key]&&<small>{pendingDocuments[key]?.name}</small>}</div>)}
        </div>
      </div>}
    </div><div className="modal-actions"><button className="secondary-button" onClick={()=>setShow(false)}>Cancel</button><button className="primary-button" disabled={saving} onClick={()=>void save()}>{saving?"Saving...":editingId?"Update profile":"Save record"}</button></div></div>}
    <div className="panel">{loading?<div className="empty-state">Loading records...</div>:visible.length?<div className="records-table"><div className="record-row record-head"><span>{family?"Family":"Member"}</span><span>{family?"Family Code":"Registration no."}</span><span>Phone</span><span>{family?"Address":"Status"}</span><span>Actions</span></div>{visible.map(row=><div className="record-row" key={String(row.id)}><b>{family?String(row.family_name??""):[row.first_name,row.middle_name,row.last_name].filter(Boolean).join(" ")}</b><span>{String(family?row.family_number??"—":row.member_number??"—")}</span><span>{String(row.phone??"—")}</span><span>{String(family?row.address??"—":row.membership_status??"active")}</span><span className="record-actions">{canEdit&&<button className="icon-button" title="Edit" onClick={()=>openEdit(row)}><Settings size={15}/></button>}{family&&canViewFamily&&<button className="secondary-button" onClick={()=>setSelectedFamilyId(selectedFamilyId===String(row.id)?null:String(row.id))}>View family</button>}{!family&&<>{canViewDocuments&&<button className="secondary-button" onClick={()=>setSelectedMemberId(selectedMemberId===String(row.id)?null:String(row.id))}>Documents</button>}{canEdit&&<button className="secondary-button" onClick={()=>void archiveMember(row)} disabled={row.membership_status==="inactive"}>Archive</button>}</>}</span></div>)}</div>:<div className="empty-state"><Users/><b>{family?"No families registered":"No members registered"}</b><small>{churchId?"Add the first record to begin your register.":"Sign in and create a church workspace first."}</small></div>}</div>
    {!family&&canViewDocuments&&selectedMemberId&&churchId&&<MemberDocuments churchId={churchId} memberId={selectedMemberId}/>}
    {family&&selectedFamilyId&&churchId&&<FamilyMembersPanel churchId={churchId} familyId={selectedFamilyId} familyName={String(rows.find(row=>String(row.id)===selectedFamilyId)?.family_name??"Family")} familyCode={String(rows.find(row=>String(row.id)===selectedFamilyId)?.family_number??"—")} refresh={familyMembersRefresh} canCreateMember={canCreateMember} onAddChild={()=>openNewForFamily(selectedFamilyId)}/>}
    {family&&churchId&&<DataModule churchId={churchId} table="family_relationships" permissionModule="families" title="Family relationships" description="Connect members to households and define family roles and primary contacts." fields={[{name:"family_id",label:"Family",required:true,lookup:{table:"families",labelField:"family_name"}},{name:"member_id",label:"Member",required:true,lookup:{table:"members",labelField:"member_number"}},{name:"relationship",label:"Relationship",required:true,options:["head","spouse","child","son","daughter","parent","grandparent","sibling","guardian","dependent","member","other"].map(value=>({value,label:value.charAt(0).toUpperCase()+value.slice(1)}))},{name:"is_primary_contact",label:"Primary contact",type:"boolean",defaultValue:"false"}]}/>}
  
  </>;
}


function FamilyMembersPanel({churchId,familyId,familyName,familyCode,refresh,canCreateMember,onAddChild}:{churchId:string;familyId:string;familyName:string;familyCode:string;refresh:number;canCreateMember:boolean;onAddChild:()=>void}) {
  const [members,setMembers]=useState<Array<Record<string,unknown>>>([]);
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let alive=true;
    async function load(){
      if(!supabase){setLoading(false);return;}
      const {data,error}=await supabase.from("family_relationships")
        .select("id,relationship,is_primary_contact,member:members(id,member_number,first_name,middle_name,last_name,date_of_birth,gender,membership_status)")
        .eq("church_id",churchId).eq("family_id",familyId).order("created_at");
      if(!alive)return;
      if(error)setMessage("Unable to load family members: "+error.message);
      else setMembers((data??[]) as unknown as Array<Record<string,unknown>>);
      setLoading(false);
    }
    void load();return()=>{alive=false;};
  },[churchId,familyId,refresh]);
  const children=members.filter(item=>["child","son","daughter"].includes(String(item.relationship)));
  const familyLeaders=members.filter(item=>["head","spouse","parent","grandparent","guardian"].includes(String(item.relationship)));
  const otherMembers=members.filter(item=>!children.includes(item)&&!familyLeaders.includes(item));
  function memberCard(item:Record<string,unknown>){
    const person=(item.member??{}) as Record<string,unknown>;
    const fullName=[person.first_name,person.middle_name,person.last_name].filter(Boolean).join(" ");
    const relationship=String(item.relationship??"member").replaceAll("_"," ");
    return <article className="family-tree-node" key={String(item.id)}>
      <div className="family-tree-node-top"><span className="family-tree-avatar">{fullName.trim().charAt(0).toUpperCase()||"M"}</span><div><b>{fullName||"Unnamed member"}</b><small>{String(person.member_number??"—")}</small></div>{item.is_primary_contact===true&&<span className="family-tree-contact">Primary contact</span>}</div>
      <div className="family-tree-meta"><span>{relationship}</span><span>{String(person.gender??"—")}</span><span>{person.date_of_birth?String(person.date_of_birth):"Date of birth not set"}</span></div>
      <small className="family-tree-status">{String(person.membership_status??"active").replaceAll("_"," ")}</small>
    </article>;
  }
  return <div className="panel family-tree-panel">
    <div className="panel-heading"><div><h3>{familyName} — Family Tree</h3><p>Family Code: <b>{familyCode}</b> · {members.length} linked household members</p></div><div className="record-toolbar"><span className="soft-pill">{children.length} children</span><button className="primary-button" disabled={!canCreateMember} onClick={onAddChild}><Plus size={15}/> Add child / member</button></div></div>
    {message&&<div className="notice">{message}</div>}
    {loading?<div className="empty-state">Loading family tree...</div>:members.length?<div className="family-tree">
      {familyLeaders.length>0&&<section className="family-tree-level"><div className="family-tree-level-title">Parents & Family Contacts</div><div className="family-tree-nodes">{familyLeaders.map(memberCard)}</div></section>}
      {children.length>0&&<section className="family-tree-level family-tree-children"><div className="family-tree-level-title">Children</div><div className="family-tree-nodes">{children.map(memberCard)}</div></section>}
      {otherMembers.length>0&&<section className="family-tree-level"><div className="family-tree-level-title">Other Family Members</div><div className="family-tree-nodes">{otherMembers.map(memberCard)}</div></section>}
    </div>:<div className="empty-state"><Users/><b>No members linked yet</b><small>Register a member and select this family to add parents, children and other household relationships.</small></div>}
  </div>;
}

function SettingsPage({churchId}:{churchId:string|null}) {
  const [form,setForm]=useState<Record<string,string>>({legal_name:"",display_name:"",country_code:"PK",currency_code:"PKR",timezone:"Asia/Karachi",address:"",phone:"",email:"",website:"",header_text:"",footer_text:"",logo_path:""});
  const [message,setMessage]=useState("");
  const [logo,setLogo]=useState<File|null>(null);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    let alive=true;
    async function load(){
      if(!supabase||!churchId)return;
      const {data,error}=await supabase.from("churches").select("legal_name,display_name,country_code,currency_code,timezone,address,phone,email,website,header_text,footer_text,logo_path").eq("id",churchId).maybeSingle();
      if(error){setMessage(error.message);return;}
      if(alive&&data)setForm(old=>({...old,...Object.fromEntries(Object.entries(data).map(([k,v])=>[k,String(v??"")]))}));
    }
    void load();return()=>{alive=false;};
  },[churchId]);
  function change(key:string,value:string){setForm(old=>({...old,[key]:value}));}
  async function save(){
    if(!supabase||!churchId)return;
    setSaving(true);setMessage("");
    let logoPath=form.logo_path;
    if(logo){
      const path=churchId+"/logo-"+crypto.randomUUID()+"."+logo.name.split(".").pop();
      const {error:uploadError}=await supabase.storage.from("church-branding").upload(path,logo,{contentType:logo.type,upsert:false});
      if(uploadError){setSaving(false);setMessage(uploadError.message);return;}
      logoPath=path;
    }
    const {error}=await supabase.from("churches").update({
      legal_name:form.legal_name,display_name:form.display_name,country_code:form.country_code.toUpperCase(),
      currency_code:form.currency_code.toUpperCase(),timezone:form.timezone,address:form.address,
      phone:form.phone,email:form.email,website:form.website,header_text:form.header_text,
      footer_text:form.footer_text,logo_path:logoPath,updated_at:new Date().toISOString()
    }).eq("id",churchId);
    setSaving(false);
    if(error){setMessage(error.message);return;}
    setForm(old=>({...old,logo_path:logoPath}));setLogo(null);setMessage("Church profile and certificate branding saved.");
  }
  const logoUrl=logo?URL.createObjectURL(logo):form.logo_path&&supabase?supabase.storage.from("church-branding").getPublicUrl(form.logo_path).data.publicUrl:"";
  return <>
    <div className="page-intro"><div><h2>Church Profile & Branding</h2><p>These details will be used on church records and certificate templates.</p></div><button className="primary-button" disabled={!churchId||saving} onClick={()=>void save()}>{saving?"Saving...":"Save settings"}</button></div>
    {!churchId&&<div className="notice">Sign in and create a church workspace before configuring settings.</div>}
    {message&&<div className="notice">{message}</div>}
    <div className="settings-form-grid">
      <div className="panel settings-panel"><h3>Church identity</h3><div className="form-grid">
        <div><label>Legal / registered name</label><input className="field" value={form.legal_name} onChange={e=>change("legal_name",e.target.value)}/></div>
        <div><label>Display name</label><input className="field" value={form.display_name} onChange={e=>change("display_name",e.target.value)}/></div>
        <div><label>Country code</label><input className="field" maxLength={2} value={form.country_code} onChange={e=>change("country_code",e.target.value)}/></div>
        <div><label>Currency code</label><input className="field" maxLength={3} value={form.currency_code} onChange={e=>change("currency_code",e.target.value)}/></div>
        <div className="form-full"><label>Time zone</label><input className="field" value={form.timezone} onChange={e=>change("timezone",e.target.value)} placeholder="Asia/Karachi"/></div>
        <div className="form-full"><label>Address</label><textarea className="field" rows={2} value={form.address} onChange={e=>change("address",e.target.value)}/></div>
        <div><label>Phone</label><input className="field" value={form.phone} onChange={e=>change("phone",e.target.value)}/></div>
        <div><label>Email</label><input className="field" type="email" value={form.email} onChange={e=>change("email",e.target.value)}/></div>
        <div className="form-full"><label>Website</label><input className="field" value={form.website} onChange={e=>change("website",e.target.value)}/></div>
      </div></div>
      <div className="panel settings-panel"><h3>Certificate logo, header & footer</h3>
        <label>Church logo (PNG, JPG or WebP)</label><input className="field" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setLogo(e.target.files?.[0]??null)}/>
        {logoUrl&&<div className="logo-preview"><img src={logoUrl} alt="Church logo preview"/></div>}
        <label>Certificate header text</label><textarea className="field" rows={3} value={form.header_text} onChange={e=>change("header_text",e.target.value)} placeholder="Church name, denomination, address..."/>
        <label>Certificate footer text</label><textarea className="field" rows={3} value={form.footer_text} onChange={e=>change("footer_text",e.target.value)} placeholder="Contact details, website, registration note..."/>
        <p className="helper">Logo is stored in the public branding bucket. Identity documents and personal attachments remain in private storage.</p>
      </div>
    </div>
    <div className="settings-panel-stack">
      <DataModule churchId={churchId} table="certificate_document_requirements" permissionModule="certificates" title="Certificate document requirements" description="Configure required supporting documents by certificate type and country. Leave country blank for a general requirement." fields={[
        {name:"certificate_type",label:"Certificate type",required:true,options:certTypes.map(item=>({value:item.value,label:item.label}))},{name:"document_code",label:"Document code",required:true},{name:"document_label",label:"Document label",required:true},{name:"description",label:"Description"},{name:"applicable_country",label:"Country code (optional)"},{name:"is_required",label:"Required",type:"boolean",defaultValue:"true"},{name:"max_file_size_bytes",label:"Maximum file size in bytes",type:"number"},{name:"sort_order",label:"Display order",type:"number"},{name:"is_active",label:"Active",type:"boolean",defaultValue:"true"}
      ]}/>
      <DataModule churchId={churchId} table="certificate_templates" permissionModule="certificates" title="Certificate templates" description="Configure certificate type, language, page layout, church text, pastor details and uploaded asset paths." fields={[
        {name:"certificate_type",label:"Certificate type",required:true,options:certTypes.map(item=>({value:item.value,label:item.label}))},{name:"name",label:"Template name",required:true},{name:"language_code",label:"Language code",defaultValue:"en",options:[{value:"en",label:"English"}]},{name:"page_size",label:"Page size",defaultValue:"A4",options:[{value:"A4",label:"A4"},{value:"Letter",label:"Letter"}]},{name:"orientation",label:"Orientation",defaultValue:"landscape",options:[{value:"landscape",label:"Landscape"},{value:"portrait",label:"Portrait"}]},{name:"header_text",label:"Header text"},{name:"footer_text",label:"Footer text"},{name:"pastor_name",label:"Pastor name"},{name:"logo_path",label:"Logo storage path"},{name:"background_path",label:"Background storage path"},{name:"pastor_signature_path",label:"Pastor signature storage path"},{name:"seal_path",label:"Church seal storage path"},{name:"is_default",label:"Default template",type:"boolean",defaultValue:"false"},{name:"is_active",label:"Active",type:"boolean",defaultValue:"true"}
      ]}/>
    </div>
    <CertificateTemplateAssets churchId={churchId}/>
    <ChurchDataBackup churchId={churchId}/>
    <div className="settings-grid">{[{title:"Certificate templates",desc:"Template layouts, signatures, seals, paper size and QR verification"},{title:"Document requirements",desc:"Required documents by certificate and jurisdiction"},{title:"Users & permissions",desc:"Roles, module access and action-level permissions"},{title:"Language & localization",desc:"English application interface, country, currency and time zone"},{title:"Security & audit",desc:"Access history, data retention and backups"},{title:"Branches & campuses",desc:"Manage multiple church locations"}].map(x=><div className="setting-card" key={x.title}><Settings size={18}/><b>{x.title}</b><small>{x.desc}</small></div>)}</div>
  </>;
}
function CertificateModal({ type, setType, churchId, countryCode, onClose, onSave }: { type: CertificateType; setType: (v: CertificateType) => void; churchId: string | null; countryCode: string; onClose: () => void; onSave: (payload: { fullName: string; secondName: string; date: string; eventPlace:string; familyId:string; branchId:string; notes: string; formData:Record<string,string>; documents: Array<{code:string;file:File|null}> }) => Promise<void> }) {
  const [fullName,setFullName] = useState("");
  const [secondName,setSecondName] = useState("");
  const [date,setDate] = useState("");
  const [eventPlace,setEventPlace] = useState("");
  const [familyId,setFamilyId] = useState("");
  const [branchId,setBranchId] = useState("");
  const [branchOptions,setBranchOptions] = useState<Array<{id:string;name:string}>>([]);
  const [familyOptions,setFamilyOptions] = useState<Array<{id:string;family_name:string;family_number:string}>>([]);
  const [primaryIdentity,setPrimaryIdentity] = useState("");
  const [secondaryIdentity,setSecondaryIdentity] = useState("");
  const [fatherName,setFatherName] = useState("");
  const [motherName,setMotherName] = useState("");
  const [witnessDetails,setWitnessDetails] = useState("");
  const [notes,setNotes] = useState("");
  const [documents,setDocuments] = useState<Record<string,File|null>>({});
  const [configuredRequirements,setConfiguredRequirements] = useState<Array<{code:string;label:string;required:boolean;acceptedMimeTypes?:string[];maxFileSizeBytes?:number}>>([]);
  const [documentError,setDocumentError]=useState("");
  useEffect(()=>{
    let alive=true;
    async function loadBranches(){
      if(!supabase||!churchId){setBranchOptions([]);return;}
      const {data}=await supabase.from("church_branches").select("id,name").eq("church_id",churchId).order("name");
      if(alive){const items=(data??[]) as Array<{id:string;name:string}>;setBranchOptions(items);if(!items.some(item=>item.id===branchId))setBranchId(items[0]?.id??"");}
    }
    void loadBranches();return()=>{alive=false;};
  },[churchId]);
  useEffect(()=>{
    let alive=true;
    async function loadFamilies(){
      if(type!=="family"||!supabase||!churchId){setFamilyOptions([]);return;}
      const {data}=await supabase.from("families").select("id,family_name,family_number").eq("church_id",churchId).order("family_name");
      if(alive)setFamilyOptions((data??[]) as Array<{id:string;family_name:string;family_number:string}>);
    }
    void loadFamilies();return()=>{alive=false;};
  },[type,churchId]);
  const requirements: Record<CertificateType,Array<{code:string;label:string;required:boolean;acceptedMimeTypes?:string[];maxFileSizeBytes?:number}>> = {
    marriage:[{code:"bride_cnic",label:"Bride CNIC copy",required:true},{code:"groom_cnic",label:"Groom CNIC copy",required:true},{code:"witness_1_id",label:"Witness 1 identity copy",required:true},{code:"witness_2_id",label:"Witness 2 identity copy",required:true},{code:"marriage_application",label:"Marriage application / supporting record",required:true}],
    birth:[{code:"father_id",label:"Father identity document",required:true},{code:"mother_id",label:"Mother identity document",required:true},{code:"birth_evidence",label:"Hospital slip / available birth evidence",required:true}],
    death:[{code:"deceased_id",label:"Deceased identity document (if available)",required:false},{code:"applicant_id",label:"Applicant identity document",required:true},{code:"death_evidence",label:"Hospital / death / burial evidence",required:true}],
    baptism:[{code:"member_record",label:"Member identity or church member record",required:true},{code:"guardian_consent",label:"Parent / guardian consent where applicable",required:false}],
    family:[{code:"family_head_id",label:"Family head identity document",required:true},{code:"spouse_id",label:"Spouse identity document",required:false},{code:"children_bform",label:"Children B-Forms / identity evidence",required:false}],
    membership:[{code:"identity",label:"Identity document (if available)",required:false},{code:"application",label:"Membership application",required:true}],
    dedication:[{code:"birth_evidence",label:"Child birth evidence",required:false},{code:"guardian_consent",label:"Parent / guardian identity and consent",required:true}],
    confirmation:[{code:"member_record",label:"Member record",required:true},{code:"class_record",label:"Confirmation class / pastoral record",required:false}],
    ordination:[{code:"candidate_identity",label:"Candidate identity",required:true},{code:"authorization",label:"Training and church authorization records",required:true}],
    transfer:[{code:"member_record",label:"Member identity or church record",required:true},{code:"receiving_church",label:"Receiving church details",required:true}]
  };
  useEffect(() => {
    let alive = true;
    async function loadRequirements() {
      if (!supabase || !churchId) { setConfiguredRequirements([]); return; }
      const { data, error } = await supabase.from("certificate_document_requirements")
        .select("document_code,document_label,is_required,accepted_mime_types,max_file_size_bytes")
        .eq("church_id",churchId).eq("certificate_type",type).eq("is_active",true)
        .or("applicable_country.is.null,applicable_country.eq."+countryCode)
        .order("sort_order",{ascending:true});
      if (!alive) return;
      if (error) { setConfiguredRequirements([]); return; }
      setConfiguredRequirements((data??[]).map(item=>({code:item.document_code,label:item.document_label,required:item.is_required,acceptedMimeTypes:item.accepted_mime_types as string[]|undefined,maxFileSizeBytes:Number(item.max_file_size_bytes??0)||undefined})));
    }
    void loadRequirements();
    return () => { alive = false; };
  },[churchId,type,countryCode]);
  const docs = configuredRequirements.length ? configuredRequirements : requirements[type];
  const missing = docs.filter(item=>item.required&&!documents[item.code]);
  return <Modal title="New certificate registration" onClose={onClose}>
    <div className="form-grid">
      <div className="form-full"><label>Certificate type</label><select className="field" value={type} onChange={e=>{setType(e.target.value as CertificateType);setDocuments({});setDocumentError("");if(e.target.value!=="family")setFamilyId("");}}>{certTypes.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
      <div><label>Primary person / family name</label><input className="field" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Full legal name"/></div>
      <div><label>{type==="marriage"?"Second party name":"Second person (if applicable)"}</label><input className="field" value={secondName} onChange={e=>setSecondName(e.target.value)} placeholder="Full name"/></div>
      <div><label>{type==="marriage"?"Marriage date":"Event / record date"}</label><input className="field" type="date" value={date} onChange={e=>setDate(e.target.value)}/></div>
      <div><label>Church branch</label><select className="field" value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">Select branch</option>{branchOptions.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div><label>Event place / venue</label><input className="field" value={eventPlace} onChange={e=>setEventPlace(e.target.value)} placeholder="City, church or venue"/></div>{type==="family"&&<div><label>Link registered family</label><select className="field" value={familyId} onChange={e=>setFamilyId(e.target.value)}><option value="">Select family (optional)</option>{familyOptions.map(item=><option key={item.id} value={item.id}>{item.family_name} · {item.family_number}</option>)}</select></div>}<div><label>{type==="marriage"?"Bride CNIC / identity no.":type==="birth"?"Child B-Form / identity no.":type==="death"?"Deceased identity no.":"Primary person identity no."}</label><input className="field" value={primaryIdentity} onChange={e=>setPrimaryIdentity(e.target.value)}/></div>{type==="marriage"&&<div><label>Groom CNIC / identity no.</label><input className="field" value={secondaryIdentity} onChange={e=>setSecondaryIdentity(e.target.value)}/></div>}{["birth","death","dedication"].includes(type)&&<><div><label>Father name</label><input className="field" value={fatherName} onChange={e=>setFatherName(e.target.value)}/></div><div><label>Mother name</label><input className="field" value={motherName} onChange={e=>setMotherName(e.target.value)}/></div></>}{type==="marriage"&&<div className="form-full"><label>Witness names and details</label><textarea className="field" rows={2} value={witnessDetails} onChange={e=>setWitnessDetails(e.target.value)}/></div>}
      <div className="form-full"><label>Required and supporting documents</label><div className="document-upload-list">{docs.map(item=><div className="document-upload-row" key={item.code}><div><b>{item.label}</b><small>{item.required?"Required":"Optional"}</small></div><input type="file" accept={item.acceptedMimeTypes?.join(",")||".pdf,.jpg,.jpeg,.png"} onChange={e=>{const file=e.target.files?.[0]??null;const max=item.maxFileSizeBytes??10*1024*1024;if(file&&file.size>max){setDocumentError(item.label+" exceeds the allowed file size.");e.target.value="";return;}if(file&&item.acceptedMimeTypes?.length&&!item.acceptedMimeTypes.includes(file.type)){setDocumentError(item.label+" has an unsupported file type.");e.target.value="";return;}setDocumentError("");setDocuments(old=>({...old,[item.code]:file}));}}/></div>)}</div><small className="helper">Upload a separate accepted file for each document. Documents are kept in private church storage.</small>{documentError&&<div className="validation-note">{documentError}</div>}</div>
      <div className="form-full"><label>Notes</label><textarea className="field" rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Additional details"/></div>
    </div>
    <div className="legal-note"><ShieldCheck size={16}/> Church-issued records are separate from government civil certificates. Requirements must be checked for the applicable country and jurisdiction.</div>
    {missing.length>0&&<div className="validation-note">Missing required documents: {missing.map(item=>item.label).join(", ")}</div>}
    <div className="modal-actions"><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" onClick={()=>void onSave({fullName,secondName,date,eventPlace,familyId,branchId,notes,formData:{family_id:familyId,event_place:eventPlace,branch_id:branchId,primary_identity:primaryIdentity,secondary_identity:secondaryIdentity,father_name:fatherName,mother_name:motherName,witness_details:witnessDetails},documents:docs.map(item=>({code:item.code,file:documents[item.code]??null}))})} disabled={!fullName.trim()||!churchId||!date||missing.length>0}>Save draft</button></div>
  </Modal>;
}
function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" style={{zIndex:3000}} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div className="modal"><div className="modal-header"><h3>{title}</h3><button className="icon-button" onClick={onClose}><X/></button></div><div className="modal-body">{children}</div></div></div>;
}

export default App;