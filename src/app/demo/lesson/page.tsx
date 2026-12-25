import Link from "next/link";
import { Brand } from "@/components/shell";
import { LessonPreview } from "@/components/lesson-preview";
import type { PreviewLesson, PreviewQuestion } from "@/lib/lesson-preview";

export const metadata={title:"Lesson experience demo | Leasy Learning",robots:{index:false,follow:false}};
// Intentionally public, entirely fictional product UI demonstration. No database or learner session.
const lessons:PreviewLesson[]=[
  {id:"welcome",title:"Creating a Great First Impression",module:"Leasing essentials",measuredSeconds:null,minimumSeconds:60,mediaReady:false},
  {id:"listen",title:"Practice active listening",module:"Leasing essentials",measuredSeconds:null,minimumSeconds:45,mediaReady:false},
  {id:"follow-up",title:"Closing the conversation",module:"Leasing essentials",measuredSeconds:null,minimumSeconds:35,mediaReady:false},
];
const questions:PreviewQuestion[]=[
  {id:"greeting",lessonId:"welcome",cueSeconds:30,position:1,prompt:"What should you do when a prospective resident enters the leasing office?",options:["Wait for them to approach you","Welcome them warmly and offer assistance","Immediately discuss pricing"],correctIndex:2,explanation:"A warm welcome helps establish trust and makes the conversation more comfortable."},
  {id:"greeting-end",lessonId:"welcome",cueSeconds:null,position:2,prompt:"What helps a visitor feel heard?",options:["Ask an open-ended question","Interrupt with the next topic"],correctIndex:1,explanation:"An open-ended question gives the visitor room to explain what matters to them."},
  {id:"course-end",lessonId:null,cueSeconds:null,position:3,prompt:"What is a helpful way to close a conversation?",options:["Summarize the next step together","End the conversation without a next step"],correctIndex:1,explanation:"Clear next steps help everyone understand what happens next."},
];
export default function LessonDemo(){
  return <><a className="skip" href="#main">Skip to content</a><header className="landing-header"><div className="landing-width landing-nav"><Brand/><Link href="/">Back to Leasy Learning</Link></div></header><main className="landing-width lp-demo-main" id="main"><p className="lp-demo-label">Sample course · fictional content</p><LessonPreview title="Leasing essentials" lessons={lessons} questions={questions}/></main></>;
}
