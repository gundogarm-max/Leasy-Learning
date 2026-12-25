import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { staffContext } from "@/lib/context";
import { Shell, Panel } from "@/components/shell";
import type { Database } from "@/lib/database-types";
import { LessonPreview } from "@/components/lesson-preview";
import { LocalMediaStudio } from "@/components/local-media-studio";
import { ImportPreview } from "./import-preview";
import { CatalogForm, QuestionPlacement, QuestionPreview } from "./catalog-form";
type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
const states=["draft","review","approved","published","archived"];
const path="/admin/content";
const labels:Record<string,string>={draft:"Draft",review:"In review",approved:"Approved",published:"Published",archived:"Archived"};
const status=(state:string)=> <span className={"catalog-status status-"+state}>{labels[state]??state}</span>;
const nextPosition=(rows:{position:number}[])=>Math.max(0,...rows.map(r=>r.position))+1;
function Check({name,label,value=false}:{name:string;label:string;value?:boolean}){return <label className="catalog-check"><input type="checkbox" name={name} defaultChecked={value}/>{label}</label>}
function Overview({v}:{v?:Row<"course_versions">}){return <>
  <label>Course title<input name="title" required maxLength={200} defaultValue={v?.title}/></label>
  <label>Description<textarea name="description" rows={3} maxLength={4000} defaultValue={v?.description??""}/></label>
  <Check name="regulated" label="Regulated or compliance content" value={v?.regulated}/>
  <label>Jurisdictions (comma separated)<input name="jurisdictions" defaultValue={v?.jurisdictions.join(", ")} placeholder="US, CA" maxLength={1000}/></label>
</>}
function LessonFields({l}:{l?:Row<"lessons">}){return <>
  <label>Lesson title<input required name="title" maxLength={200} defaultValue={l?.title}/></label>
  <Check name="micro" label="Short-form lesson" value={l?.microlearning??true}/>
  <label>Minimum duration in seconds<input name="minimum" type="number" min={0} max={86400} required defaultValue={l?.minimum_duration_seconds??0}/></label>
  <Check name="trainer" label="Requires trainer interaction" value={l?.requires_trainer_interaction}/>
</>}
function ItemControls({vid,id,kind,index,length}:{vid:string;id:string;kind:string;index:number;length:number}){
  const hidden={vid,item:id,kind};
  return <div className="catalog-controls">
    {index>0&&<CatalogForm op="change" label="Move up" hidden={{...hidden,operation:"up"}} reset/>}
    {index<length-1&&<CatalogForm op="change" label="Move down" hidden={{...hidden,operation:"down"}} reset/>}
    <details><summary>Remove</summary><CatalogForm op="change" label="Remove draft item" hidden={{...hidden,operation:"remove"}}><p className="field-help">Removal also deletes any attached draft scripts, video metadata or questions.</p><Check name="confirm" label="Confirm removal"/></CatalogForm></details>
  </div>;
}
function QuestionFields({q,lessons}:{q?:Row<"catalog_questions">;lessons:Row<"lessons">[]}){
  return <>
    <label>Question<textarea name="prompt" required maxLength={2000} rows={2} defaultValue={q?.prompt}/></label>
    <label>Answer options (one per line)<textarea name="options" required rows={4} defaultValue={q?.options.join("\n")} placeholder={"First option\nSecond option"}/></label>
    <label>Correct answer number<input type="number" name="answer" min={1} max={6} required defaultValue={q?.correct_index??1}/></label>
    <label>Feedback after answering<textarea name="explanation" rows={2} maxLength={4000} defaultValue={q?.explanation??""}/></label>
    <QuestionPlacement initial={q?.lesson_id?(q.cue_seconds?"timed":"video-end"):"course"} lessonId={q?.lesson_id??""} cue={q?.cue_seconds??null} lessons={lessons}/>
  </>;
}
export default async function ContentPage({searchParams}:{searchParams:Promise<{version?:string;state?:string;preview?:string}>}){
  const {db,roles}=await staffContext(path);
  if(!roles.has("content_admin")&&!roles.has("super_admin")) redirect("/access-denied");
  const params=await searchParams;
  const links=[{href:"/platform",label:"Overview"},...(roles.has("super_admin")?[{href:"/platform/companies",label:"Companies"},{href:"/platform/staff",label:"Staff access"}]:[]),{href:path,label:"Content workspace"}];
  const frame=(children:React.ReactNode,title="Content workspace")=><Shell scope="Platform" title={title} links={links} current={path} variant="admin">{children}</Shell>;
  const access=await db.rpc("catalog_staff");
  if(access.error) return frame(<p className="notice error" role="alert">The content service is unavailable. Try again later.</p>);
  if(!access.data) redirect("/access-denied");
  if(!params.version){
    const selected=states.includes(params.state??"")?params.state:"";
    let query=db.from("course_versions").select("*").order("created_at",{ascending:false}).limit(200);
    if(selected)query=query.eq("state",selected);
    const [versions,categories,courses]=await Promise.all([query,db.from("course_categories").select("*").order("name"),db.from("courses").select("*").limit(1000)]);
    if(versions.error||categories.error||courses.error)return frame(<p role="alert" className="notice error">Could not load the catalog. Refresh and retry.</p>);
    return frame(<div className="catalog-layout">
      <div className="catalog-intro"><h2>Build your training library</h2><p>Start with a draft. Add lessons, scripts and optional questions. Attach videos whenever they are ready.</p></div>
      <nav className="catalog-filters" aria-label="Filter by status">{["",...states].map(s=><Link key={s} href={s?path+"?state="+s:path} aria-current={selected===s?"page":undefined}>{s?labels[s]:"All"}</Link>)}</nav>
      <Panel title="Prepare a training video"><details className="catalog-section"><summary>Record or choose a local video</summary><LocalMediaStudio/></details></Panel><Panel title="Spreadsheet intake"><details className="catalog-section"><summary>Download templates and validate CSV files</summary><ImportPreview/></details></Panel><Panel title="Course versions">{!versions.data.length?<p className="muted">No course versions match this filter.</p>:<div className="catalog-list">{versions.data.map(v=><Link key={v.id} className="catalog-course" href={path+"?version="+v.id}><div><strong>{v.title}</strong><small>{courses.data.find(c=>c.id===v.course_id)?.slug??"Course"} · {v.locale} · v{v.version_number}</small></div>{status(v.state)}</Link>)}</div>}{versions.data.length===200&&<p>Showing the latest 200 versions in this filter.</p>}</Panel>
      <Panel title="Create a category"><CatalogForm op="category" label="Create category"><label>Category name<input name="name" required maxLength={150}/></label><label>Identifier<input name="slug" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="leasing-sales"/></label></CatalogForm></Panel>
      <Panel title="Create a course draft">{!categories.data.length?<p>Create a category first.</p>:<CatalogForm op="create" label="Create draft"><label>Category<select name="category" required>{categories.data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Course identifier<input name="slug" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="leasing-basics"/><span className="field-help">Use the same identifier and category for a new version of an existing course.</span></label><label>Language / locale<input name="locale" defaultValue="en-US" required pattern="[a-z]{2,3}(-[A-Z]{2})?"/></label><Overview/></CatalogForm>}</Panel>
    </div>);
  }
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(params.version))notFound();
  const vid=params.version;
  const [version,modules,questions,events]=await Promise.all([
    db.from("course_versions").select("*").eq("id",vid).maybeSingle(),db.from("course_modules").select("*").eq("version_id",vid).order("position"),
    db.from("catalog_questions").select("*").eq("version_id",vid).order("position"),db.from("catalog_review_events").select("*").eq("version_id",vid).order("created_at",{ascending:false}).limit(100)]);
  if(version.error||modules.error||questions.error||events.error)return frame(<p className="notice error" role="alert">Could not load the course. Refresh and retry.</p>);
  if(!version.data)notFound();
  const v=version.data,draft=v.state==="draft";
  const moduleIds=modules.data.map(m=>m.id);
  const lessonResult=moduleIds.length?await db.from("lessons").select("*").in("module_id",moduleIds).order("position"):{data:[],error:null};
  if(lessonResult.error||!lessonResult.data)return frame(<p className="notice error" role="alert">Could not load the lessons.</p>);
  const lessons=lessonResult.data,lessonIds=lessons.map(l=>l.id);
  const [scripts,media]=lessonIds.length?await Promise.all([db.from("course_scripts").select("*").in("lesson_id",lessonIds),db.from("video_assets").select("*").in("lesson_id",lessonIds)]):[{data:[],error:null},{data:[],error:null}];
  if(scripts.error||media.error||!scripts.data||!media.data)return frame(<p className="notice error" role="alert">Could not load lesson materials.</p>);
  const scriptRows=scripts.data,videoRows=media.data;
  if(params.preview==="1"){
    const previewLessons=modules.data.flatMap(m=>lessons.filter(l=>l.module_id===m.id).map(l=>{
      const asset=videoRows.find(a=>a.lesson_id===l.id);
      return {id:l.id,title:l.title,module:m.title,measuredSeconds:asset?.measured_duration_seconds??null,minimumSeconds:l.minimum_duration_seconds,mediaReady:asset?.ready??false};
    }));
    const previewQuestions=questions.data.map(q=>({id:q.id,lessonId:q.lesson_id,cueSeconds:q.cue_seconds,position:q.position,prompt:q.prompt,options:q.options,correctIndex:q.correct_index,explanation:q.explanation}));
    return frame(<><Link href={path+"?version="+vid}>← Return to editor</Link><LessonPreview key={vid} title={v.title} lessons={previewLessons} questions={previewQuestions}/></>,"Course preview");
  }
  const transitions:Record<string,string[]>={draft:["review"],review:["draft","approved"],approved:["published"],published:["archived"]};
  return frame(<div className="catalog-layout">
    <div className="catalog-preview-links"><Link href={path}>← All course versions</Link><Link className="button" href={path+"?version="+vid+"&preview=1"}>Preview learner experience</Link></div><div className="catalog-intro"><div className="catalog-heading"><h2>{v.title}</h2>{status(v.state)}</div><p>{v.locale} · Version {v.version_number} · {lessons.length} lessons · {questions.data.length} questions</p><p>{draft?"Draft content is private and editable; videos and questions are optional during authoring.":"This version is locked. Review its content or use an available lifecycle action."}</p></div>
    <div className="catalog-progress"><span>{scriptRows.length}/{lessons.length} scripts</span><span>{videoRows.filter(a=>a.ready).length}/{lessons.length} videos marked ready</span><span>{questions.data.length} optional questions</span></div>
    <Panel title="Course details">{draft?<CatalogForm op="overview" label="Save details" hidden={{vid}}><Overview v={v}/></CatalogForm>:<><p>{v.description||"No description."}</p><p>{v.regulated?"Regulated content":"General training"} {v.jurisdictions.join(", ")}</p></>}</Panel>
    <Panel title="Modules and lessons">{modules.data.map((m,mi)=>{const moduleLessons=lessons.filter(l=>l.module_id===m.id);return <details className="catalog-section" key={m.id}><summary>{mi+1}. {m.title} <span className="muted">({moduleLessons.length} lessons)</span></summary>
      {draft&&<><CatalogForm op="editModule" label="Save module name" hidden={{mid:m.id}}><label>Module name<input name="title" required defaultValue={m.title} maxLength={200}/></label></CatalogForm><ItemControls vid={vid} id={m.id} kind="module" index={mi} length={modules.data.length}/></>}
      {moduleLessons.map((l,li)=>{const s=scriptRows.find(r=>r.lesson_id===l.id),a=videoRows.find(r=>r.lesson_id===l.id);return <details className="catalog-section catalog-lesson" key={l.id}><summary>{li+1}. {l.title} <span className="muted">{a?.ready?"Video ready":s?"Script saved":"Needs script"}</span></summary>
        {draft?<><CatalogForm op="editLesson" label="Save lesson details" hidden={{lid:l.id}}><LessonFields l={l}/></CatalogForm><ItemControls vid={vid} id={l.id} kind="lesson" index={li} length={moduleLessons.length}/>
        <CatalogForm op="script" label="Save script" hidden={{lid:l.id}}><label>Lesson script<textarea name="body" rows={5} required maxLength={100000} defaultValue={s?.script_text??""}/></label><label>Internal source reference<input name="source" defaultValue={s?.source_reference??""} maxLength={1000}/></label></CatalogForm>
        <details className="catalog-section"><summary>Video metadata {a?.ready?"(ready)":"(optional for draft)"}</summary><CatalogForm op="video" label="Save video metadata" hidden={{lid:l.id}}><p className="field-help">Use non-secret asset identifiers, not credentials or signed links. Uploads and playback come later.</p><label>Video asset identifier<input name="provider" required defaultValue={a?.provider_reference??""} maxLength={1000}/></label><label>Measured duration in seconds<input type="number" name="measured" min={1} max={86400} defaultValue={a?.measured_duration_seconds??""}/></label><label>Transcript<textarea name="transcript" rows={3} defaultValue={a?.transcript??""} maxLength={100000}/></label><label>Captions reference<input name="captions" defaultValue={a?.captions_reference??""}/></label><label>Download reference<input name="download" defaultValue={a?.download_reference??""}/></label><Check name="rights" label="Rights confirmed" value={a?.rights_confirmed}/><Check name="captionOk" label="Captions verified" value={a?.captions_verified}/><Check name="transcriptOk" label="Transcript verified" value={a?.transcript_verified}/><Check name="ready" label="Mark video ready" value={a?.ready}/></CatalogForm></details></>:<><p>Minimum duration: {l.minimum_duration_seconds}s · {l.microlearning?"Short-form":"Standard lesson"}{l.requires_trainer_interaction?" · Trainer interaction required":""}</p><h3>Script</h3><p className="catalog-script">{s?.script_text??"No script saved."}</p><p>Video: {a?.ready?"Marked ready": "Not ready"}</p></>}
      </details>})}
      {draft&&nextPosition(moduleLessons)<=1000&&<details className="catalog-section"><summary>Add a lesson</summary><CatalogForm op="lesson" label="Add lesson" hidden={{mid:m.id,position:nextPosition(moduleLessons)}}><LessonFields/></CatalogForm></details>}
    </details>})}
    {draft&&nextPosition(modules.data)<=1000&&<CatalogForm op="module" label="Add module" hidden={{vid,position:nextPosition(modules.data)}}><label>New module name<input name="title" required maxLength={200}/></label></CatalogForm>}</Panel>
    <Panel title="Optional knowledge checks"><p className="muted">Add questions only where they help learning. Choose a video pause, end of video, or end of course. A course may have no questions.</p>
      {questions.data.map((q,i)=><details className="catalog-section" key={q.id}><summary>{i+1}. {q.prompt} <span className="muted">{q.lesson_id?(q.cue_seconds?"At "+q.cue_seconds+"s":"Video end"):"Course end"}</span></summary>
      {draft?<><CatalogForm op="question" label="Save question" hidden={{vid,qid:q.id,position:q.position}}><QuestionFields q={q} lessons={lessons}/></CatalogForm><ItemControls vid={vid} id={q.id} kind="question" index={i} length={questions.data.length}/></>:<><p>{q.lesson_id?lessons.find(l=>l.id===q.lesson_id)?.title:"Course end"}</p><ol>{q.options.map((o,j)=><li key={j}>{o}{j+1===q.correct_index?" (correct)":""}</li>)}</ol><p>{q.explanation}</p></>}<QuestionPreview key={q.prompt+q.options.join("|")+q.correct_index+q.explanation} prompt={q.prompt} options={q.options} correct={q.correct_index} explanation={q.explanation}/></details>)}
      {draft&&nextPosition(questions.data)<=1000&&<details className="catalog-section"><summary>Add a question</summary><CatalogForm op="question" label="Add question" hidden={{vid,qid:"",position:nextPosition(questions.data)}}><QuestionFields lessons={lessons}/></CatalogForm></details>}
    </Panel>
    <Panel title="Review and publication">{v.regulated&&<p className="notice">Regulated approval is blocked until qualified reviewer controls are implemented.</p>}{draft&&<p>Every module needs a lesson and every lesson a script before review. Videos must be ready before approval. Questions are optional.</p>}
    {(transitions[v.state]??[]).map(to=><CatalogForm key={to} op="transition" label={to==="draft"?"Request changes":to==="review"?"Submit for review":to==="approved"?"Approve":to==="published"?"Publish catalog version":"Archive version"} hidden={{vid,state:to}}><label>Decision note<textarea name="note" required rows={2} maxLength={4000}/></label></CatalogForm>)}
    <h3>Review history</h3>{events.data.length? <ul className="records">{events.data.map(e=><li key={e.id}><strong>{labels[e.from_state]} → {labels[e.to_state]}</strong><span>{e.note} · {new Date(e.created_at).toISOString().slice(0,10)}</span></li>)}</ul>:<p className="muted">No review decisions yet.</p>}
    </Panel>
  </div>,v.title);
}
