import { describe, expect, it } from "vitest";
import { buildPreviewPlan, initialPreviewState, previewReducer, type PreviewLesson, type PreviewQuestion } from "../../src/lib/lesson-preview";
const lesson=(id:string,measuredSeconds:number|null=60):PreviewLesson=>({id,title:id,module:"Module",measuredSeconds,minimumSeconds:0,mediaReady:false});
const question=(id:string,lessonId:string|null,cueSeconds:number|null,position:number):PreviewQuestion=>({id,lessonId,cueSeconds,position,prompt:id,options:["Yes","No"],correctIndex:1,explanation:"Feedback"});
describe("lesson preview plan",()=>{
  it("allows a complete course with zero questions",()=>{
    const {steps}=buildPreviewPlan([lesson("a"),lesson("b")],[]);
    expect(steps.map(s=>[s.kind,s.lessonId])).toEqual([["video","a"],["video","b"]]);
    let state=initialPreviewState(steps);
    state=previewReducer(steps,state,{type:"checkpoint"});
    expect(state.index).toBe(1);
    expect(state.playing).toBe(false);
    state=previewReducer(steps,state,{type:"checkpoint"});
    expect(state.index).toBe(2);
  });
  it("orders timed, lesson-end and course-end checks, including simultaneous cues",()=>{
    const {steps}=buildPreviewPlan([lesson("a"),lesson("b")],[question("end",null,null,1),question("later","a",40,2),question("same-two","a",20,4),question("same-one","a",20,3),question("lesson-end","a",null,5)]);
    expect(steps.map(s=>s.kind==="video"?s.lessonId+":"+s.from+"-"+s.to:s.question.id)).toEqual(["a:0-20","same-one","same-two","a:20-40","later","a:40-60","lesson-end","b:0-60","end"]);
  });
  it("marks unfilmed duration estimated and flags invalid measured cues",()=>{
    const inferred=buildPreviewPlan([lesson("unfilmed",null)],[question("late","unfilmed",90,1)]);
    expect(inferred.steps[0]).toMatchObject({kind:"video",to:90,duration:91,estimated:true});
    const invalid=buildPreviewPlan([lesson("recorded")],[question("bad","recorded",60,1),question("orphan","missing",15,2)]);
    expect(invalid.warnings).toHaveLength(2);
    expect(invalid.steps).toHaveLength(1);
  });
  it("pauses at a cue, requires a selection and feedback, then resumes at that cue",()=>{
    const {steps}=buildPreviewPlan([lesson("a")],[question("pause","a",2,1)]);
    let s=initialPreviewState(steps);
    s=previewReducer(steps,s,{type:"tick"});
    expect(s.elapsed).toBe(0);
    s=previewReducer(steps,s,{type:"toggle"});
    s=previewReducer(steps,s,{type:"tick"});
    expect(s.elapsed).toBe(1);
    s=previewReducer(steps,s,{type:"tick"});
    expect(s).toMatchObject({index:1,playing:false,selected:null});
    const blocked=previewReducer(steps,s,{type:"continue"});
    expect(blocked).toBe(s);
    s=previewReducer(steps,s,{type:"select",answer:2});
    s=previewReducer(steps,s,{type:"check"});
    expect(s.checked).toBe(true);
    s=previewReducer(steps,s,{type:"continue"});
    expect(s).toMatchObject({index:2,playing:true,elapsed:2,selected:null});
    s=previewReducer(steps,s,{type:"restart"});
    expect(s).toEqual(initialPreviewState(steps));
  });
  it("does not create a course-end quiz if a draft has no lessons",()=>{
    expect(buildPreviewPlan([],[question("end",null,null,1)]).steps).toEqual([]);
  });
});
