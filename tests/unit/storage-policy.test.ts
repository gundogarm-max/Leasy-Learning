import {describe,expect,it} from "vitest";
import {buildDirectUploadRequest,parseDirectUploadResponse,privateDocumentKey,validateVideoUpload,VIDEO_MAX_BYTES} from "../../src/lib/integrations/storage-policy";
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",company="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",property="cccccccc-cccc-4ccc-8ccc-cccccccccccc";
describe("media upload boundaries",()=>{
  it("creates private, expiring Stream reservations with opaque metadata",()=>{
    const now=Date.UTC(2026,11,24,12);
    const body=buildDirectUploadRequest({reservationId:id,mime:"video/mp4",bytes:1024,maxDurationSeconds:90},now);
    expect(body).toEqual({maxDurationSeconds:90,requireSignedURLs:true,expiry:"2026-12-24T12:15:00.000Z",meta:{reservationId:id}});
  });
  it("rejects oversized, invalid type and invalid duration uploads",()=>{
    for(const input of [{mime:"video/mp4",bytes:VIDEO_MAX_BYTES+1,maxDurationSeconds:90},{mime:"text/html",bytes:1,maxDurationSeconds:90},{mime:"video/mp4",bytes:100,maxDurationSeconds:0}]){
      expect(()=>validateVideoUpload(input)).toThrow("Unsupported");
    }
  });
  it("restricts document keys to a server-derived owner scope and opaque ID",()=>{
    expect(privateDocumentKey({kind:"official"},id,"application/pdf",100)).toBe("official/documents/"+id+".pdf");
    expect(privateDocumentKey({kind:"company",companyId:company,propertyId:property},id,"application/pdf",100)).toBe("company/"+company+"/property/"+property+"/documents/"+id+".pdf");
    expect(()=>privateDocumentKey({kind:"company",companyId:"../other"},id,"application/pdf",10)).toThrow("Invalid storage identity");
    expect(()=>privateDocumentKey({kind:"official"},id,"text/html",10)).toThrow("Unsupported");
  });
  it("accepts only the expected secure upload destination and valid provider identifier",()=>{
    const uid="a".repeat(32);
    expect(parseDirectUploadResponse({success:true,result:{uid,uploadURL:"https://upload.videodelivery.net/"+uid}})).toEqual({assetId:uid,uploadUrl:"https://upload.videodelivery.net/"+uid});
    for(const url of ["http://upload.videodelivery.net/a","https://upload.videodelivery.net.evil.test/a","https://user@upload.videodelivery.net/a","https://upload.videodelivery.net:444/a"]){
      expect(()=>parseDirectUploadResponse({success:true,result:{uid,uploadURL:url}})).toThrow("Invalid upload destination");
    }
    expect(()=>parseDirectUploadResponse({success:false,result:{}})).toThrow("unavailable");
  });
});
