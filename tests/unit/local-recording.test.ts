import { describe, expect, it } from "vitest";
import { chosenRecordingMime, videoExtension, validateLocalVideo, LOCAL_CAPTURE_BYTES, mediaErrorMessage, recordingTime } from "../../src/lib/local-recording";
describe("local recording boundaries",()=>{
  it("normalizes allowed container MIME types and rejects unrelated content",()=>{
    expect(videoExtension("video/webm;codecs=vp8,opus")).toBe("webm");
    expect(videoExtension("VIDEO/MP4")).toBe("mp4");
    expect(videoExtension("text/html")).toBeNull();
    expect(videoExtension("constructor")).toBeNull();
  });
  it("rejects empty and oversized files",()=>{
    expect(validateLocalVideo("video/mp4",1)).toBeNull();
    expect(validateLocalVideo("video/mp4",0)).toMatch(/nonempty/);
    expect(validateLocalVideo("video/mp4",LOCAL_CAPTURE_BYTES+1)).toMatch(/100 MB/);
    expect(validateLocalVideo("text/plain",100)).toMatch(/MP4/);
  });
  it("uses a supported recording container without forcing a codec",()=>{
    expect(chosenRecordingMime(m=>m==="video/mp4")).toBe("video/mp4");
    expect(chosenRecordingMime(m=>m==="video/webm")).toBe("video/webm");
    expect(chosenRecordingMime(()=>false)).toBeUndefined();
  });
  it("returns actionable permission and recording error messages",()=>{
    const denied=new Error();denied.name="NotAllowedError";
    expect(mediaErrorMessage(denied)).toContain("Permission was not granted");
    expect(mediaErrorMessage(new Error())).toContain("choose a video file");
    expect(recordingTime(90)).toBe("1:30");
  });
});
