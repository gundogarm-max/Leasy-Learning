"use client";

import { useEffect, useMemo, useReducer } from "react";
import { Play, Pause, CheckCircle2, ArrowRight, RotateCcw, Film } from "lucide-react";
import { buildPreviewPlan, initialPreviewState, previewReducer, previewTime, type PreviewLesson, type PreviewQuestion } from "@/lib/lesson-preview";

export function LessonPreview({title,lessons,questions}:{title:string;lessons:PreviewLesson[];questions:PreviewQuestion[]}){
  const plan=useMemo(()=>buildPreviewPlan(lessons,questions),[lessons,questions]);
  const [state,dispatch]=useReducer((s:ReturnType<typeof initialPreviewState>,a:Parameters<typeof previewReducer>[2])=>previewReducer(plan.steps,s,a),plan.steps,initialPreviewState);
  const step=plan.steps[state.index];
  useEffect(()=>{
    if(!state.playing)return;
    const timer=window.setInterval(()=>dispatch({type:"tick"}),1000);
    return ()=>window.clearInterval(timer);
  },[state.playing]);
  const lesson=step?.lessonId?lessons.find(l=>l.id===step.lessonId):undefined;
  const lessonNumber=lesson?lessons.findIndex(l=>l.id===lesson.id)+1:0;
  const done=plan.steps.length>0&&!step;
  const completed=lessons.filter(l=>!plan.steps.slice(state.index).some(s=>s.lessonId===l.id)).length;
  const currentQuestion=step?.kind==="question"?step.question:null;
  const questionGroup=currentQuestion?plan.steps.filter(s=>s.kind==="question"&&s.lessonId===currentQuestion.lessonId&&s.question.cueSeconds===currentQuestion.cueSeconds):[];
  const questionNumber=currentQuestion?questionGroup.findIndex(s=>s.kind==="question"&&s.question.id===currentQuestion.id)+1:0;

  return <div className="lesson-preview">
    <div className="lp-top"><div><p className="lp-mode"><Film size={16} aria-hidden/> Lesson preview · simulation</p><h1>{title}</h1></div><button className="soft" type="button" onClick={()=>dispatch({type:"restart"})}><RotateCcw size={16} aria-hidden/> Restart</button></div>
    <p className="lp-note">No actual video is played and no learner progress is saved. Use the simulated player to check lesson flow and question timing.</p>
    {plan.warnings.length>0&&<div className="notice error" role="alert"><strong>Check these draft questions before publishing:</strong><ul>{plan.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></div>}
    {!lessons.length?<div className="lp-surface"><h2>No lessons yet</h2><p>Add a lesson in the content editor to preview it.</p></div>:<div className="lp-grid">
      <section className="lp-stage" aria-label="Lesson preview stage">
        {step?.kind==="video"&&lesson&&<div className="lp-surface">
          <div className="lp-stage-title"><div><p>{lesson.module}</p><h2>{lesson.title}</h2></div><span>Lesson {lessonNumber} of {lessons.length}</span></div>
          <div className="lp-player">
            <div className="lp-player-center"><button type="button" className="lp-play" aria-label={state.playing?"Pause simulated video":"Play simulated video"} onClick={()=>dispatch({type:"toggle"})}>{state.playing?<Pause size={30} aria-hidden/>:<Play size={30} aria-hidden/>}</button><strong>{lesson.title}</strong><span>{lesson.mediaReady?"Video metadata available":"Video coming soon"}</span></div>
            <div className="lp-player-controls"><progress value={state.elapsed} max={step.duration} aria-label="Simulated video progress"/><div><span>{previewTime(state.elapsed)} / {previewTime(step.duration)}{step.estimated?" (estimated)":""}</span><span>Preview only</span></div></div>
          </div>
          <div className="lp-next"><div><strong>{step.to<step.duration?"Next: knowledge check":"Next: end of lesson"}</strong><p>{step.to<step.duration?"At "+previewTime(step.to):"At "+previewTime(step.duration)}</p></div><button type="button" className="soft" onClick={()=>dispatch({type:"checkpoint"})}>Preview next checkpoint <ArrowRight size={17} aria-hidden/></button></div>
        </div>}
        {currentQuestion&&<div className="lp-surface lp-check" key={currentQuestion.id}>
          <div className="lp-stage-title"><div><p>{currentQuestion.lessonId===null?"Course knowledge check":currentQuestion.cueSeconds===null?"End of lesson":"Video paused at "+previewTime(currentQuestion.cueSeconds)}</p><h2>Quick knowledge check</h2></div><span>{questionNumber} of {questionGroup.length}</span></div>
          <h3>{currentQuestion.prompt}</h3>
          <fieldset disabled={state.checked}><legend className="sr-only">Choose an answer</legend>{currentQuestion.options.map((option,i)=><label key={i} className={"lp-option"+(state.selected===i+1?" lp-selected":"")}><input type="radio" name={"preview-answer-"+currentQuestion.id} checked={state.selected===i+1} onChange={()=>dispatch({type:"select",answer:i+1})}/><span>{option}</span></label>)}</fieldset>
          {state.checked?<><div className="lp-feedback" role="status"><strong>{state.selected===currentQuestion.correctIndex?"Correct!":"Not quite."}</strong>{state.selected!==currentQuestion.correctIndex&&<p>Correct answer: {currentQuestion.options[currentQuestion.correctIndex-1]}</p>}{currentQuestion.explanation&&<p>{currentQuestion.explanation}</p>}</div><button type="button" onClick={()=>dispatch({type:"continue"})}>Continue <ArrowRight size={18} aria-hidden/></button></>:<button type="button" disabled={state.selected===null} onClick={()=>dispatch({type:"check"})}>Check answer</button>}
        </div>}
        {done&&<div className="lp-surface lp-finish"><CheckCircle2 size={44} aria-hidden/><h2>Preview complete</h2><p>You’ve reached the end of the course flow. This is not a training completion record.</p><button type="button" onClick={()=>dispatch({type:"restart"})}>Preview again</button></div>}
      </section>
      <aside className="lp-outline" aria-label="Course outline"><h2>Course outline</h2><p>{completed} of {lessons.length} lessons previewed</p><progress value={completed} max={lessons.length} aria-label="Preview lesson progress"/><ol>{lessons.map((l,i)=>{const complete=!plan.steps.slice(state.index).some(s=>s.lessonId===l.id);return <li key={l.id} aria-current={lesson?.id===l.id?"step":undefined}><span className="lp-outline-marker">{complete?<CheckCircle2 size={20} aria-label="Previewed"/>:i+1}</span><div><strong>{l.title}</strong><small>{l.module}</small></div></li>})}</ol>{questions.some(q=>q.lessonId===null)&&<p className="lp-endcheck">Course knowledge check</p>}</aside>
    </div>}
  </div>;
}
