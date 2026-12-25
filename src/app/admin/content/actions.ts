"use server";
import { revalidatePath } from "next/cache";
import { staffContext } from "@/lib/context";
import { z } from "zod";

export type Result = { ok: boolean; message: string; version?: string };
const uuid = z.uuid();
const title = z.string().trim().min(1).max(200);
const short = z.string().trim().max(1000);
const description = z.string().trim().max(4000);
const position = z.coerce.number().int().min(1).max(1000);
const duration = z.coerce.number().int().min(0).max(86400);
const slug = z.string().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const flag = z.string().optional().transform(v => v === "on");
const overview = {title, description, regulated:flag, jurisdictions:z.string().max(1000).transform(v=>v.split(",").map(s=>s.trim()).filter(Boolean)).refine(v=>v.length<=50)};
const lesson = {title, micro:flag, minimum:duration, trainer:flag};
const fields = z.discriminatedUnion("op",[
  z.object({op:z.literal("category"),slug,name:title.max(150)}),
  z.object({op:z.literal("create"),category:uuid,slug,locale:z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/),...overview}),
  z.object({op:z.literal("overview"),vid:uuid,...overview}),
  z.object({op:z.literal("module"),vid:uuid,position,title}),
  z.object({op:z.literal("editModule"),mid:uuid,title}),
  z.object({op:z.literal("lesson"),mid:uuid,position,...lesson}),
  z.object({op:z.literal("editLesson"),lid:uuid,...lesson}),
  z.object({op:z.literal("script"),lid:uuid,body:z.string().trim().min(1).max(100000),source:short}),
  z.object({op:z.literal("video"),lid:uuid,provider:short.min(1),transcript:z.string().max(100000),captions:short,download:short,measured:z.union([z.literal("").transform(()=>null),duration.refine(v=>v>0)]),rights:flag,captionOk:flag,transcriptOk:flag,ready:flag}),
  z.object({op:z.literal("question"),vid:uuid,qid:z.union([uuid,z.literal("")]),position,prompt:z.string().trim().min(1).max(2000),options:z.string().max(6006).transform(v=>v.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)).refine(v=>v.length>=2&&v.length<=6&&v.every(s=>s.length<=1000)&&new Set(v.map(s=>s.toLowerCase())).size===v.length),answer:z.coerce.number().int().min(1).max(6),explanation:description,placement:z.enum(["course","video-end","timed"]),lessonId:z.union([uuid,z.literal("")]),cue:z.union([z.literal("").transform(()=>null),duration.refine(v=>v>0)])}),
  z.object({op:z.literal("change"),vid:uuid,item:uuid,kind:z.enum(["module","lesson","question"]),operation:z.enum(["up","down","remove"]),confirm:flag}),
  z.object({op:z.literal("transition"),vid:uuid,state:z.enum(["review","draft","approved","published","archived"]),note:description.min(1)}),
]);
const errors:Record<string,string> = {
  catalog_version_not_draft:"This version is no longer editable. Reload to see its current status.",
  catalog_content_incomplete:"Add a lesson to every module and save a script for every lesson before submitting.",
  catalog_media_not_ready:"Complete media readiness for every lesson and meet the minimum durations.",
  catalog_invalid_question_cue:"A timed question must occur before the video's verified duration.",
  catalog_invalid_question_lesson:"Select a lesson in this version.",
  catalog_expert_review_required:"Regulated content requires the qualified reviewer workflow; approval is blocked.",
  catalog_independent_review_required:"A different staff reviewer who has never edited this version must approve it.",
  catalog_category_mismatch:"This course identifier already belongs to a different category.",
  catalog_invalid_transition:"This version has changed state. Reload and try again.",
  catalog_no_adjacent_item:"There is no item in that direction.",
  catalog_item_missing:"This item no longer exists. Reload the editor.",
  catalog_invalid_options:"Enter distinct, nonempty answer options.",
};
export async function catalogAction(_previous:Result, form:FormData):Promise<Result> {
  const {db,roles}=await staffContext("/admin/content");
  if (!roles.has("content_admin")&&!roles.has("super_admin")) return {ok:false,message:"Content administrator access is required."};
  const access=await db.rpc("catalog_staff");
  if (access.error||!access.data) return {ok:false,message:"Content access is unavailable. Verify your email and security settings."};
  const parsed=fields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return {ok:false,message:"Check required fields, answer options, lengths and number formats. Your entries have been kept."};
  const f=parsed.data;
  if ((f.op==="create"||f.op==="overview")&&f.regulated&&!f.jurisdictions.length) return {ok:false,message:"Enter applicable jurisdictions for regulated material."};
  if (f.op==="question"&&f.answer>f.options.length) return {ok:false,message:"The correct answer number must match an option."};
  if (f.op==="question"&&((f.placement!=="course"&&!f.lessonId)||(f.placement==="timed"&&!f.cue))) return {ok:false,message:"Choose a video lesson and, for a timed question, enter its cue in seconds."};
  if (f.op==="change"&&f.operation==="remove"&&!f.confirm) return {ok:false,message:"Confirm removal first."};
  let result; let message="Changes saved."; let created:string|undefined;
  switch(f.op){
    case "category": result=await db.rpc("catalog_create_category",{category_slug:f.slug,category_name:f.name}); message="Category created.";break;
    case "create": result=await db.rpc("catalog_create_draft",{category:f.category,course_slug:f.slug,version_locale:f.locale,version_title:f.title,version_description:f.description,is_regulated:f.regulated,version_jurisdictions:f.jurisdictions});created=result.data??undefined;message="Draft created. You can add scripts and questions now, and videos later.";break;
    case "overview": result=await db.rpc("catalog_update_draft",{vid:f.vid,version_title:f.title,version_description:f.description,is_regulated:f.regulated,version_jurisdictions:f.jurisdictions});break;
    case "module": result=await db.rpc("catalog_add_module",{vid:f.vid,module_position:f.position,module_title:f.title});message="Module added.";break;
    case "editModule": result=await db.rpc("catalog_edit_module",{mid:f.mid,module_title:f.title});break;
    case "lesson": result=await db.rpc("catalog_add_lesson",{mid:f.mid,lesson_position:f.position,lesson_title:f.title,is_microlearning:f.micro,duration_seconds:f.minimum,trainer_interaction:f.trainer});message="Lesson added.";break;
    case "editLesson": result=await db.rpc("catalog_edit_lesson",{lid:f.lid,lesson_title:f.title,is_microlearning:f.micro,duration_seconds:f.minimum,trainer_interaction:f.trainer});break;
    case "script": result=await db.rpc("catalog_save_script",{lid:f.lid,body:f.body,source_ref:f.source||null});message="Script saved.";break;
    case "video": result=await db.rpc("catalog_save_video",{lid:f.lid,provider_ref:f.provider,transcript_text:f.transcript||null,caption_ref:f.captions||null,download_ref:f.download||null,measured_duration:f.measured,rights_ok:f.rights,captions_ok:f.captionOk,transcript_ok:f.transcriptOk,asset_ready:f.ready});message="Video metadata saved.";break;
    case "question": result=await db.rpc("catalog_save_question",{vid:f.vid,qid:f.qid||null,question_position:f.position,question_prompt:f.prompt,question_options:f.options,answer_index:f.answer,answer_explanation:f.explanation,question_lesson:f.placement==="course"?null:f.lessonId,question_cue:f.placement==="timed"?f.cue:null});message="Question saved.";break;
    case "change": result=await db.rpc("catalog_change_item",{vid:f.vid,item_kind:f.kind,item_id:f.item,operation:f.operation});message=f.operation==="remove"?"Draft item removed.":"Order updated.";break;
    case "transition": result=await db.rpc("catalog_transition",{vid:f.vid,new_state:f.state,decision_note:f.note});message="Status updated to "+f.state+".";break;
  }
  if (result.error) return {ok:false,message:errors[result.error.message]??(result.error.code==="23505"?"That identifier or position is already in use.":result.error.code==="42501"?"You do not have permission for this change.":"Could not save. Check the fields and retry. Your entries have been kept.")};
  revalidatePath("/admin/content");
  return {ok:true,message,version:created};
}
