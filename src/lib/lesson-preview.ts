/** Pure, local-only staff/demo preview. Never use this simulation as training completion evidence. */
export type PreviewLesson = {id:string; title:string; module:string; measuredSeconds:number|null; minimumSeconds:number; mediaReady:boolean};
export type PreviewQuestion = {id:string; lessonId:string|null; cueSeconds:number|null; position:number; prompt:string; options:string[]; correctIndex:number; explanation:string};
export type PreviewStep =
  | {kind:"video";lessonId:string;from:number;to:number;duration:number;estimated:boolean}
  | {kind:"question";lessonId:string|null;question:PreviewQuestion};
export type PreviewPlan = {steps:PreviewStep[];warnings:string[]};

export function buildPreviewPlan(lessons:PreviewLesson[],questions:PreviewQuestion[]):PreviewPlan {
  const steps:PreviewStep[]=[],warnings:string[]=[];
  const ordered=[...questions].sort((a,b)=>a.position-b.position);
  for(const q of ordered) {
    if(q.lessonId!==null&&!lessons.some(l=>l.id===q.lessonId)) warnings.push("A question references a missing lesson: "+q.prompt);
  }
  for(const lesson of lessons){
    const attached=ordered.filter(q=>q.lessonId===lesson.id);
    const timed=attached.filter(q=>q.cueSeconds!==null).sort((a,b)=>a.cueSeconds!-b.cueSeconds!||a.position-b.position);
    const duration=lesson.measuredSeconds??Math.max(60,lesson.minimumSeconds,...timed.map(q=>q.cueSeconds!+1));
    const estimated=lesson.measuredSeconds===null;
    let at=0;
    for(const q of timed){
      const cue=q.cueSeconds!;
      if(cue<1||cue>=duration){
        warnings.push("Question timing is outside the video duration for "+lesson.title+": "+q.prompt);
        continue;
      }
      if(cue>at)steps.push({kind:"video",lessonId:lesson.id,from:at,to:cue,duration,estimated});
      steps.push({kind:"question",lessonId:lesson.id,question:q});
      at=cue;
    }
    if(at<duration)steps.push({kind:"video",lessonId:lesson.id,from:at,to:duration,duration,estimated});
    for(const q of attached.filter(q=>q.cueSeconds===null))steps.push({kind:"question",lessonId:lesson.id,question:q});
  }
  if(lessons.length)for(const q of ordered.filter(q=>q.lessonId===null))steps.push({kind:"question",lessonId:null,question:q});
  return {steps,warnings};
}
export type PreviewState = {index:number;elapsed:number;playing:boolean;selected:number|null;checked:boolean};
export type PreviewAction =
  | {type:"toggle"} | {type:"tick"} | {type:"checkpoint"}
  | {type:"select";answer:number} | {type:"check"} | {type:"continue"} | {type:"restart"};
export function initialPreviewState(steps:PreviewStep[]):PreviewState {
  const first=steps[0];
  return {index:0,elapsed:first?.kind==="video"?first.from:0,playing:false,selected:null,checked:false};
}
export function previewReducer(steps:PreviewStep[],state:PreviewState,action:PreviewAction):PreviewState {
  const step=steps[state.index];
  if(action.type==="restart")return initialPreviewState(steps);
  if(!step)return state;
  const advance=()=>{
    const next=steps[state.index+1];
    return {index:state.index+1,elapsed:next?.kind==="video"?next.from:0,
      playing:step.kind==="question"&&next?.kind==="video"&&step.lessonId===next.lessonId,
      selected:null,checked:false};
  };
  if(step.kind==="video"){
    if(action.type==="toggle")return {...state,playing:!state.playing};
    if(action.type==="checkpoint")return advance();
    if(action.type==="tick"&&state.playing)return state.elapsed+1>=step.to?advance():{...state,elapsed:state.elapsed+1};
  }else{
    if(action.type==="select"&&!state.checked&&action.answer>=1&&action.answer<=step.question.options.length)return {...state,selected:action.answer};
    if(action.type==="check"&&state.selected!==null&&!state.checked)return {...state,checked:true};
    if(action.type==="continue"&&state.checked)return advance();
  }
  return state;
}
export function previewTime(seconds:number):string {
  const mins=Math.floor(seconds/60);
  return mins+":"+String(seconds%60).padStart(2,"0");
}
