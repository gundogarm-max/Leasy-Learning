/** Local-only preparation. Provider readiness and recording permission are independent. */
export const LOCAL_CAPTURE_SECONDS=600;
export const LOCAL_CAPTURE_BYTES=100_000_000;
const TYPES:Record<string,string>={"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov","video/x-m4v":"m4v"};
export function videoExtension(mime:string):string|null {
  const type=mime.split(";")[0].trim().toLowerCase();
  return Object.hasOwn(TYPES,type)?TYPES[type]:null;
}
export function validateLocalVideo(mime:string,bytes:number):string|null {
  if(!videoExtension(mime))return "Choose an MP4, WebM, MOV or M4V video.";
  if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>LOCAL_CAPTURE_BYTES)return "Choose a nonempty video no larger than 100 MB.";
  return null;
}
export function chosenRecordingMime(supported:(mime:string)=>boolean):string|undefined {
  return ["video/webm;codecs=vp8,opus","video/webm","video/mp4"].find(supported);
}
export function mediaErrorMessage(error:unknown):string {
  const name=typeof error==="object"&&error!==null&&"name" in error?String(error.name):"";
  if(name==="NotAllowedError"||name==="AbortError")return "Permission was not granted or recording was cancelled. No video was saved. Try again or choose a video file.";
  if(name==="NotFoundError"||name==="NotReadableError")return "The camera, microphone or screen is unavailable. Check your device or choose a video file.";
  return "Recording could not start or finish. Try again or choose a video file.";
}
export function recordingTime(seconds:number):string {
  return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}
