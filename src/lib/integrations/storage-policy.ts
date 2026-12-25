/** Untrusted upload descriptors are validated before any provider request.
 * These builders are not authorization checks. Only a server-controlled,
 * durable reservation after scope/quota validation may call the provider. */
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const uuid=(v:string)=>{if(!UUID.test(v))throw new Error("Invalid storage identity.");return v.toLowerCase();};
export type AssetScope={kind:"official"}|{kind:"company";companyId:string;propertyId?:string};
export const VIDEO_MAX_BYTES=190_000_000; // Conservative application limit for basic POST (resumable support later).
export const VIDEO_MAX_SECONDS=3600;
export const DOCUMENT_MAX_BYTES=25_000_000;
const videoTypes=new Set(["video/mp4","video/quicktime","video/webm","video/x-m4v"]);
const documentExtensions:Record<string,string>={"application/pdf":"pdf","text/csv":"csv","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","text/plain":"txt"};
export function validateVideoUpload(input:{mime:string;bytes:number;maxDurationSeconds:number}){
  if(!videoTypes.has(input.mime)||!Number.isSafeInteger(input.bytes)||input.bytes<=0||input.bytes>VIDEO_MAX_BYTES||!Number.isSafeInteger(input.maxDurationSeconds)||input.maxDurationSeconds<1||input.maxDurationSeconds>VIDEO_MAX_SECONDS)throw new Error("Unsupported video type, size or duration.");
}
export function privateDocumentKey(scope:AssetScope,assetId:string,mime:string,bytes:number):string{
  if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>DOCUMENT_MAX_BYTES||!Object.hasOwn(documentExtensions,mime))throw new Error("Unsupported document type or size.");
  const prefix=scope.kind==="official"?"official":scope.propertyId?"company/"+uuid(scope.companyId)+"/property/"+uuid(scope.propertyId):"company/"+uuid(scope.companyId);
  return prefix+"/documents/"+uuid(assetId)+"."+documentExtensions[mime];
}
export function buildDirectUploadRequest(input:{reservationId:string;mime:string;bytes:number;maxDurationSeconds:number},nowMs:number){
  validateVideoUpload(input);
  if(!Number.isFinite(nowMs))throw new Error("Invalid upload request time.");
  return {maxDurationSeconds:input.maxDurationSeconds,requireSignedURLs:true,expiry:new Date(nowMs+15*60*1000).toISOString(),meta:{reservationId:uuid(input.reservationId)}};
}
export function parseDirectUploadResponse(body:unknown):{assetId:string;uploadUrl:string}{
  if(typeof body!=="object"||body===null||!("success" in body)||body.success!==true||!("result" in body)||typeof body.result!=="object"||body.result===null)throw new Error("Video upload provider unavailable.");
  const result=body.result as Record<string,unknown>;
  if(typeof result.uid!=="string"||!(/^[a-f0-9]{32}$/i.test(result.uid))||typeof result.uploadURL!=="string")throw new Error("Invalid video provider response.");
  let url:URL;try{url=new URL(result.uploadURL);}catch{throw new Error("Invalid upload destination.");}
  if(url.protocol!=="https:"||url.hostname!=="upload.videodelivery.net"||url.port||url.username||url.password||url.hash)throw new Error("Invalid upload destination.");
  return {assetId:result.uid,uploadUrl:url.toString()};
}
