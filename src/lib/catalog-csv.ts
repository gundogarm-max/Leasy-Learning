/** Read-only CSV pack validation. This module does not persist or publish content. */
export const PACK_LIMIT=1024*1024;
const MAX_ROWS=1000;
export const PACK_HEADERS={
  courses:["category_slug","course_slug","locale","title","description","regulated","jurisdictions"],
  lessons:["course_slug","locale","module_key","module_title","module_position","lesson_key","lesson_title","lesson_position","video_filename"],
  questions:["course_slug","locale","lesson_key","placement","timestamp","position","question","option_1","option_2","option_3","option_4","option_5","option_6","correct_option","feedback"],
} as const;
export type PackKind=keyof typeof PACK_HEADERS;
export type PackInput=Record<PackKind,string>;
export type PackIssue={file:PackKind;row:number;message:string};
type Row={line:number;cells:string[]};
type Course={key:string;category:string;title:string;regulated:boolean};
type Lesson={key:string;course:string;module:string;title:string;video:string};
type Question={course:string;lesson:string;placement:string;cue:number|null;prompt:string};
export type PackResult={issues:PackIssue[];courses:Course[];lessons:Lesson[];questions:Question[]};

export function parseCsv(text:string):Row[]{
  if(new TextEncoder().encode(text).length>PACK_LIMIT)throw new Error("CSV exceeds the 1 MiB preview limit.");
  const s=text.replace(/^\uFEFF/,"");
  if(s.includes("\0"))throw new Error("CSV contains an invalid null character.");
  const rows:Row[]=[];let cells:string[]=[],field="",line=1,start=1,quoted=false,closed=false;
  const finishField=()=>{cells.push(field);field="";closed=false;if(cells.length>30)throw new Error("Too many columns.");};
  const finishRow=()=>{finishField();if(cells.some(c=>c.trim()!==""))rows.push({line:start,cells});cells=[];if(rows.length>MAX_ROWS+1)throw new Error("CSV exceeds the 1,000 data-row preview limit.");};
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(quoted){
      if(c==='"'){
        if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}
      }else{field+=c;if(c==="\n")line++;}
      continue;
    }
    if(c===','){finishField();continue;}
    if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;finishRow();line++;start=line;continue;}
    if(closed)throw new Error("Unexpected character after closing quote at line "+line+".");
    if(c==='"'){if(field!=="")throw new Error("Unexpected quote at line "+line+".");quoted=true;continue;}
    field+=c;
  }
  if(quoted)throw new Error("Unclosed quoted field.");
  if(field!==""||cells.length||closed)finishRow();
  return rows;
}
const slug=(v:string)=>v.length>=1&&v.length<=80&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);
const locale=(v:string)=>/^[a-z]{2,3}(-[A-Z]{2})?$/.test(v);
const int=(v:string,max:number)=>/^[1-9]\d*$/.test(v)&&Number(v)<=max;
const length=(v:string,max:number)=>v.length>=1&&v.length<=max;
const key=(a:string,b:string)=>a+"|"+b;
export function parseCue(v:string):number|null{
  if(int(v,86400))return Number(v);
  if(!/^\d{1,3}:\d{2}(:\d{2})?$/.test(v))return null;
  const parts=v.split(":").map(Number);
  if(parts.slice(1).some(p=>p>=60))return null;
  const total=parts.reduce((sum,n)=>sum*60+n,0);
  return total>0&&total<=86400?total:null;
}
export function validateCatalogPack(input:PackInput):PackResult {
  const out:PackResult={issues:[],courses:[],lessons:[],questions:[]};
  const issue=(file:PackKind,row:number,message:string)=>{if(out.issues.length<200)out.issues.push({file,row,message});};
  const rows=(kind:PackKind)=>{
    try{
      const parsed=parseCsv(input[kind]);const header=parsed.shift();
      const expected=PACK_HEADERS[kind];
      if(!header||header.cells.length!==expected.length||header.cells.some((v,i)=>v.trim()!==expected[i])){issue(kind,1,"Use the exact template headers.");return [];}
      return parsed.filter(r=>{if(r.cells.length!==expected.length){issue(kind,r.line,"Expected "+expected.length+" columns.");return false;}return true;}).map(r=>({line:r.line,c:r.cells.map(v=>v.trim())}));
    }catch(e){issue(kind,1,e instanceof Error?e.message:"Could not parse CSV.");return [];}
  };
  const courses=new Map<string,Course>(),categories=new Map<string,string>(),lessons=new Map<string,Lesson>(),modulePositions=new Map<string,string>(),moduleMeta=new Map<string,string>(),lessonPositions=new Set<string>(),questionPositions=new Set<string>();
  for(const {line,c} of rows("courses")){
    const [category,course,lang,title,description,regulated,jurisdictions]=c,k=key(course,lang);
    if(!slug(category)||!slug(course)||!locale(lang)||!length(title,200)||description.length>4000||!["true","false"].includes(regulated)||jurisdictions.length>1000||(regulated==="true"&&!jurisdictions.split(";").some(s=>s.trim()))){issue("courses",line,"Invalid category, course, locale, title, description, regulated classification or jurisdictions.");continue;}
    if(courses.has(k)){issue("courses",line,"Duplicate course and locale.");continue;}
    if(categories.has(course)&&categories.get(course)!==category){issue("courses",line,"A course identifier must use the same category across locales.");continue;}
    categories.set(course,category);const entry={key:k,category,title,regulated:regulated==="true"};courses.set(k,entry);out.courses.push(entry);
  }
  for(const {line,c} of rows("lessons")){
    const [course,lang,module,moduleTitle,modulePos,lesson,title,lessonPos,video]=c,ck=key(course,lang),mk=key(ck,module),lk=key(ck,lesson);
    if(!courses.has(ck)){issue("lessons",line,"Course and locale are not present in courses.csv.");continue;}
    if(!slug(module)||!slug(lesson)||!length(moduleTitle,200)||!length(title,200)||!int(modulePos,1000)||!int(lessonPos,1000)||(video!==""&&(!/^[^/\\:\x00-\x1f]{1,240}\.(mp4|mov|webm|m4v)$/i.test(video)||video.startsWith(".")))){issue("lessons",line,"Invalid module, lesson, position or video filename. Leave filename blank if filming is pending.");continue;}
    const mp=key(ck,modulePos),lp=key(mk,lessonPos),mm=key(moduleTitle,modulePos);
    if(lessons.has(lk)||lessonPositions.has(lp)||(modulePositions.has(mp)&&modulePositions.get(mp)!==module)||(moduleMeta.has(mk)&&moduleMeta.get(mk)!==mm)){issue("lessons",line,"Duplicate lesson or conflicting module/lesson order.");continue;}
    modulePositions.set(mp,module);moduleMeta.set(mk,mm);lessonPositions.add(lp);
    const entry={key:lk,course:ck,module:moduleTitle,title,video};lessons.set(lk,entry);out.lessons.push(entry);
  }
  for(const {line,c} of rows("questions")){
    const [course,lang,lesson,placement,timestamp,pos,prompt,...tail]=c,ck=key(course,lang);
    const options=tail.slice(0,6),correct=tail[6],feedback=tail[7],present=options.filter(Boolean),cue=timestamp?parseCue(timestamp):null;
    if(!courses.has(ck)){issue("questions",line,"Course and locale are not present in courses.csv.");continue;}
    if(!["course","video-end","timed"].includes(placement)||(placement==="course"?(lesson!==""||timestamp!==""):(!lessons.has(key(ck,lesson))||(placement==="timed"?cue===null:timestamp!=="")))){issue("questions",line,"Invalid placement, lesson key or timestamp. Use course, video-end or timed.");continue;}
    if(!int(pos,1000)||!length(prompt,2000)||present.length<2||present.some(v=>v.length>1000)||options.slice(0,present.length).some(v=>!v)||new Set(present.map(v=>v.toLowerCase())).size!==present.length||!int(correct,present.length)||feedback.length>4000){issue("questions",line,"Invalid position, question, consecutive answer options, correct option or feedback.");continue;}
    if(questionPositions.has(key(ck,pos))){issue("questions",line,"Duplicate question position in course version.");continue;}
    questionPositions.add(key(ck,pos));out.questions.push({course:ck,lesson,placement,cue,prompt});
  }
  return out;
}
export function csvTemplate(kind:PackKind):string{return PACK_HEADERS[kind].join(",")+"\r\n";}
