import { useEffect, useState } from "react";
import { Baby, CalendarDays, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import DataModule from "./DataModule";

export default function SundaySchoolModule({churchId}:{churchId:string|null}) {
 const [linkedCount,setLinkedCount]=useState(0);
 const [externalCount,setExternalCount]=useState(0);
 const [notice,setNotice]=useState("");
 const [canViewSafety,setCanViewSafety]=useState(false);
 useEffect(()=>{let alive=true;async function load(){
  if(!supabase||!churchId)return;
  const [{data:students,error:studentsError},{data:safetyAccess}]=await Promise.all([
   supabase.from("sunday_school_students").select("id,member_id").eq("church_id",churchId).eq("enrollment_status","active"),
   supabase.rpc("can_church_action",{p_church_id:churchId,p_module_key:"sunday_school_safety",p_action_key:"view"})
  ]);
  if(!alive)return;
  if(studentsError){setNotice("Unable to load Sunday School data: "+studentsError.message);return;}
  setCanViewSafety(safetyAccess===true);
  const rows=students??[];setLinkedCount(rows.filter(x=>x.member_id).length);setExternalCount(rows.filter(x=>!x.member_id).length);
 }void load();return()=>{alive=false;};},[churchId]);
 return <>
  <div className="page-intro"><div><h2>Sunday School</h2><p>Manage children, classes, teachers, sessions, guardian consent and safe attendance.</p></div></div>
  <div className="stat-grid"><div className="stat-card"><div className="stat-top"><span>Family-linked children</span><Users size={19}/></div><strong>{linkedCount}</strong><small>Connected to existing Member records</small></div><div className="stat-card"><div className="stat-top"><span>External children</span><Baby size={19}/></div><strong>{externalCount}</strong><small>Registered directly in Sunday School</small></div></div>
  {notice&&<div className="notice">{notice}</div>}
  <div className="panel"><div className="panel-heading"><div><h3>Student registration</h3><p>Choose an existing church member to link their child record. Leave the link empty for a child outside Family Registration.</p></div></div>
   <div className="notice">For linked children, select the existing Member ID. The database will copy the child's name, date of birth and gender from the Member Register. Do not create a duplicate member record. Guardian consent and authorized pickup details must still be completed.</div>
  </div>
  <DataModule churchId={churchId} table="sunday_school_students" permissionModule="sunday_school" title="Student register" description="Link existing family children or register external children without adding them to the church family register." fields={[
   {name:"member_id",label:"Existing church member (optional)",lookup:{table:"sunday_school_family_children",labelField:"member_number"}},
   {name:"first_name",label:"Child first name (external child only)"},{name:"last_name",label:"Last name"},
   {name:"branch_id",label:"Church branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"class_id",label:"Sunday School class",lookup:{table:"sunday_school_classes",labelField:"name"}},
   {name:"date_of_birth",label:"Date of birth",type:"date"},{name:"gender",label:"Gender",options:["male","female","other","unspecified"].map(x=>({value:x,label:x}))},
   {name:"enrollment_status",label:"Enrollment status",options:["active","inactive","transferred"].map(x=>({value:x,label:x}))}
  ]}/>
  {canViewSafety&&<DataModule churchId={churchId} table="sunday_school_student_safety" permissionModule="sunday_school_safety" title="Guardian consent & safeguarding" description="Restricted access: guardian details, emergency contacts, health notes, consent and authorized pickup. Visible only to users granted safeguarding permission." fields={[
   {name:"student_id",label:"Student",required:true,lookup:{table:"sunday_school_students",labelField:"first_name"}},
   {name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"guardian_name",label:"Parent / guardian name",required:true},{name:"guardian_phone",label:"Guardian phone",required:true},{name:"guardian_relationship",label:"Relationship to child"},
   {name:"emergency_contact",label:"Emergency contact"},{name:"allergies_or_medical_notes",label:"Allergies / medical notes"},
   {name:"consent_status",label:"Guardian consent",options:["pending","granted","declined"].map(x=>({value:x,label:x}))},
   {name:"photo_permission",label:"Photo permission",type:"boolean",defaultValue:"false"},
   {name:"pickup_authorized_people",label:"Authorized pickup people (comma-separated)"},{name:"safety_notes",label:"Safeguarding notes"}
  ]}/>}
  <DataModule churchId={churchId} table="sunday_school_classes" permissionModule="sunday_school" title="Classes & teachers" description="Set age groups, rooms and assigned teachers." fields={[
   {name:"name",label:"Class name",required:true},{name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"age_min",label:"Minimum age",type:"number"},{name:"age_max",label:"Maximum age",type:"number"},
   {name:"teacher_member_id",label:"Teacher (church member)",lookup:{table:"members",labelField:"member_number"}},
   {name:"room",label:"Room"},{name:"is_active",label:"Active",type:"boolean",defaultValue:"true"}
  ]}/>
  <DataModule churchId={churchId} table="sunday_school_sessions" permissionModule="sunday_school" title="Lessons & sessions" description="Schedule lessons and record the teacher and session notes." fields={[
   {name:"class_id",label:"Class",required:true,lookup:{table:"sunday_school_classes",labelField:"name"}},
   {name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"session_date",label:"Session date",required:true,type:"date"},{name:"starts_at",label:"Start time",type:"text"},{name:"ends_at",label:"End time",type:"text"},
   {name:"lesson_title",label:"Lesson title"},{name:"teacher_member_id",label:"Teacher",lookup:{table:"members",labelField:"member_number"}},{name:"notes",label:"Lesson notes"}
  ]}/>
  <DataModule churchId={churchId} table="sunday_school_attendance" permissionModule="sunday_school" title="Attendance & safe collection" description="Record presence, late arrivals, check-in and authorized collection." fields={[
   {name:"branch_id",label:"Branch",lookup:{table:"church_branches",labelField:"name"}},
   {name:"session_id",label:"Session",required:true,lookup:{table:"sunday_school_sessions",labelField:"session_date"}},
   {name:"student_id",label:"Student",required:true,lookup:{table:"sunday_school_students",labelField:"first_name"}},
   {name:"attendance_status",label:"Attendance status",options:["present","absent","late","excused"].map(x=>({value:x,label:x}))},
   {name:"check_in_at",label:"Check-in time",type:"datetime-local"},{name:"checked_out_at",label:"Check-out time",type:"datetime-local"},
   {name:"collected_by",label:"Collected by (authorized adult)"},{name:"notes",label:"Notes"}
  ]}/>
  <div className="panel"><div className="panel-heading"><div><h3>Safeguarding checklist</h3><p>Before a child participates, confirm guardian consent, emergency contact and approved pickup arrangements. Restrict medical notes and child records to authorized staff.</p></div><CalendarDays size={20}/></div></div>
 </>;
}
