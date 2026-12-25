"use client";
import { useActionState, useState, startTransition, type ReactNode } from "react";
import Link from "next/link";
import { catalogAction, type Result } from "./actions";

export function CatalogForm({children,op,label,hidden={},className,reset=false}:{children?:ReactNode;op:string;label:string;hidden?:Record<string,string|number>;className?:string;reset?:boolean}) {
  const [state,dispatch,pending]=useActionState(catalogAction,{ok:false,message:""} as Result);
  return <form className={"catalog-form "+(className??"")} action={dispatch} onSubmit={event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    startTransition(()=>{dispatch(data);});
  }}>
    <input type="hidden" name="op" value={op}/>
    {Object.entries(hidden).map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}
    <fieldset disabled={pending}>{children}<button type="submit" className={reset?"soft":undefined}>{pending?"Saving…":label}</button></fieldset>
    {state.message&&<p className={state.ok?"notice":"notice error"} role={state.ok?"status":"alert"}>{state.message}{state.version&&<> <Link href={"/admin/content?version="+state.version}>Open draft</Link></>}</p>}
  </form>;
}

export function QuestionPlacement({initial,lessonId,cue,lessons}:{initial:string;lessonId:string;cue:number|null;lessons:{id:string;title:string}[]}){
  const [placement,setPlacement]=useState(initial);
  const [lesson,setLesson]=useState(lessonId);
  const [seconds,setSeconds]=useState(cue?.toString()??"");
  return <>
    <label>When to show<select name="placement" value={placement} onChange={e=>setPlacement(e.target.value)}><option value="course">End of course</option><option value="video-end">End of a video</option><option value="timed">During a video</option></select></label>
    {placement==="course"?<input type="hidden" name="lessonId" value=""/>:<label>Video lesson<select name="lessonId" value={lesson} onChange={e=>setLesson(e.target.value)} required><option value="">Choose a lesson</option>{lessons.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>}
    {placement==="timed"?<label>Pause at second<input type="number" name="cue" min={1} max={86400} required value={seconds} onChange={e=>setSeconds(e.target.value)}/><span className="field-help">For example, 90 means 1 minute 30 seconds. Set this before or after filming.</span></label>:<input type="hidden" name="cue" value=""/>}
  </>;
}
export function QuestionPreview({prompt,options,correct,explanation}:{prompt:string;options:string[];correct:number;explanation:string}){
  const [selected,setSelected]=useState<number|null>(null);
  const [checked,setChecked]=useState(false);
  return <div className="question-preview">
    <p className="field-help">Learner-style preview · no answers are recorded</p>
    <h3>{prompt}</h3>
    <div className="preview-options">{options.map((option,index)=><button className="soft preview-option" type="button" aria-pressed={selected===index+1} key={index} disabled={checked} onClick={()=>setSelected(index+1)}>{option}</button>)}</div>
    {!checked?<button type="button" disabled={selected===null} onClick={()=>setChecked(true)}>Check answer</button>:<><p role="status" className="notice">{selected===correct?"Correct.":"Not quite. Correct answer: "+options[correct-1]}{explanation&&" "+explanation}</p><button type="button" className="soft" onClick={()=>{setChecked(false);setSelected(null);}}>Try again</button></>}
  </div>;
}
