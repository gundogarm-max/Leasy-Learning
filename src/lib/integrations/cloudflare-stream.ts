import "server-only";
import { buildDirectUploadRequest, parseDirectUploadResponse } from "./storage-policy";

/** Provider adapter deliberately not connected to any route yet.
 * Call only after a database reservation, quota and authorization transaction;
 * persist the returned provider ID before handing the URL to its owner.
 * Never log the upload URL, token, or provider response. */
export async function createReservedStreamUpload(input:Parameters<typeof buildDirectUploadRequest>[0]){
  const account=process.env.CLOUDFLARE_STREAM_ACCOUNT_ID;
  const token=process.env.CLOUDFLARE_STREAM_API_TOKEN;
  if(process.env.LEASY_MEDIA_UPLOADS_ENABLED!=="true"||!account||!(/^[a-f0-9]{32}$/i.test(account))||!token)throw new Error("Media uploads are not configured.");
  const body=buildDirectUploadRequest(input,Date.now());
  const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+account+"/stream/direct_upload",{
    method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw new Error("Video upload provider unavailable.");
  return parseDirectUploadResponse(await response.json());
}
