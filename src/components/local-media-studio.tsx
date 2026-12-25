"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Monitor, Upload, Square, Download, Trash2 } from "lucide-react";
import { LOCAL_CAPTURE_BYTES, LOCAL_CAPTURE_SECONDS, chosenRecordingMime, mediaErrorMessage, recordingTime, validateLocalVideo, videoExtension } from "@/lib/local-recording";

type Phase="idle"|"requesting"|"recording"|"stopping"|"preview";
type Mode="screen"|"camera";
type Capture={recorder:MediaRecorder;streams:MediaStream[];timer:ReturnType<typeof setInterval>|null;chunks:Blob[];bytes:number;started:number;discard:boolean;generation:number};
function stopTracks(streams:MediaStream[]){for(const stream of streams)for(const track of stream.getTracks())track.stop();}
function releaseCapture(capture:Capture|null){
  if(!capture)return;
  if(capture.timer!==null)clearInterval(capture.timer);
  capture.timer=null;
  stopTracks(capture.streams);
}

export function LocalMediaStudio(){
  const [phase,setPhase]=useState<Phase>("idle");
  const [mic,setMic]=useState(false);
  const [mode,setMode]=useState<Mode>("screen");
  const [confirmed,setConfirmed]=useState(false);
  const [seconds,setSeconds]=useState(0);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [draft,setDraft]=useState<{url:string;name:string;bytes:number}|null>(null);
  const active=useRef<Capture|null>(null);
  const generation=useRef(0);
  const pending=useRef(false);
  const pendingStreams=useRef<MediaStream[]>([]);
  const currentUrl=useRef<string|null>(null);
  const liveVideo=useRef<HTMLVideoElement>(null);
  const input=useRef<HTMLInputElement>(null);

  useEffect(()=>{
    return ()=>{
      generation.current++;
      pending.current=false;
      stopTracks(pendingStreams.current);pendingStreams.current=[];
      const capture=active.current;active.current=null;
      if(capture){
        capture.discard=true;
        capture.recorder.ondataavailable=null;capture.recorder.onstop=null;capture.recorder.onerror=null;
        if(capture.recorder.state!=="inactive"){try{capture.recorder.stop();}catch{/* already stopping */}}
        releaseCapture(capture);
      }
      if(currentUrl.current){URL.revokeObjectURL(currentUrl.current);currentUrl.current=null;}
    };
  },[]);

  function removeDraft(){
    if(currentUrl.current){URL.revokeObjectURL(currentUrl.current);currentUrl.current=null;}
    setDraft(null);
  }
  function preparePreview(blob:Blob,name:string){
    const issue=validateLocalVideo(blob.type,blob.size);
    if(issue){setError(issue);setPhase("idle");return;}
    removeDraft();
    const url=URL.createObjectURL(blob);currentUrl.current=url;
    setDraft({url,name,bytes:blob.size});setPhase("preview");
    setNotice("Local video ready. Preview, download or discard it. Nothing has been uploaded.");
  }
  function cancelRequest(){
    generation.current++;pending.current=false;
    stopTracks(pendingStreams.current);pendingStreams.current=[];
    setPhase("idle");setError("");setNotice("Recording request cancelled. Any later permission result will be discarded.");
  }
  function finish(discard=false){
    const capture=active.current;
    if(!capture)return;
    capture.discard=discard||capture.discard;
    setPhase("stopping");
    if(capture.timer!==null){clearInterval(capture.timer);capture.timer=null;}
    if(capture.recorder.state!=="inactive"){
      try{capture.recorder.stop();}catch{capture.discard=true;releaseCapture(capture);active.current=null;setError("Recording could not be saved.");setPhase("idle");}
    }
    stopTracks(capture.streams);
  }

  async function begin(source:Mode){
    if(!confirmed||pending.current||active.current||phase!=="idle")return;
    setError("");setNotice("");setMode(source);setSeconds(0);
    if(!window.isSecureContext||typeof MediaRecorder==="undefined"||!navigator.mediaDevices||(source==="screen"&&typeof navigator.mediaDevices.getDisplayMedia!=="function")||(source==="camera"&&typeof navigator.mediaDevices.getUserMedia!=="function")){
      setError("Recording is not supported on this browser. Choose a video file instead.");return;
    }
    const token=++generation.current;
    pending.current=true;pendingStreams.current=[];setPhase("requesting");
    const streams:MediaStream[]=[];
    // Check the generation immediately after each native permission has resolved.
    function accept(stream:MediaStream){
      streams.push(stream);
      if(token!==generation.current){stopTracks(streams);return false;}
      pendingStreams.current=[...streams];return true;
    }
    try{
      const primary=source==="screen"?await navigator.mediaDevices.getDisplayMedia({video:true,audio:false}):await navigator.mediaDevices.getUserMedia({video:true,audio:mic});
      if(!accept(primary))return;
      if(source==="screen"&&mic){
        const audio=await navigator.mediaDevices.getUserMedia({video:false,audio:true});
        if(!accept(audio))return;
      }
      const primaryVideo=primary.getVideoTracks().find(t=>t.readyState==="live");
      if(!primaryVideo)throw new Error("No live video source.");
      const combined=new MediaStream(streams.flatMap(s=>s.getTracks()).filter(t=>t.readyState==="live"));
      const mime=chosenRecordingMime(t=>MediaRecorder.isTypeSupported(t));
      const recorder=new MediaRecorder(combined,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:1_500_000});
      const capture:Capture={recorder,streams,timer:null,chunks:[],bytes:0,started:Date.now(),discard:false,generation:token};
      active.current=capture;pendingStreams.current=[];pending.current=false;
      recorder.ondataavailable=event=>{
        if(generation.current!==token||capture.discard||!event.data.size)return;
        if(capture.bytes+event.data.size>LOCAL_CAPTURE_BYTES){
          capture.discard=true;setError("Recording exceeded the 100 MB local limit and was discarded. Try a shorter clip.");finish(true);return;
        }
        capture.chunks.push(event.data);capture.bytes+=event.data.size;
      };
      recorder.onerror=()=>{
        capture.discard=true;
        if(generation.current===token){setError("Recording failed. No video was saved.");finish(true);}
      };
      recorder.onstop=()=>{
        releaseCapture(capture);if(active.current===capture){active.current=null;if(liveVideo.current)liveVideo.current.srcObject=null;}
        if(generation.current!==token)return;
        if(capture.discard){setPhase("idle");setNotice("Recording discarded.");return;}
        const blob=new Blob(capture.chunks,{type:recorder.mimeType||capture.chunks[0]?.type||""});
        const extension=videoExtension(blob.type);
        if(!extension||blob.size===0){setPhase("idle");setError("No playable video was captured. Try again or choose a video.");return;}
        preparePreview(blob,"leasy-"+source+"-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+extension);
      };
      primaryVideo.addEventListener("ended",()=>{if(active.current===capture)finish();},{once:true});
      recorder.start(1000);
      capture.timer=setInterval(()=>{
        if(generation.current!==token||active.current!==capture)return;
        const elapsed=Math.floor((Date.now()-capture.started)/1000);
        setSeconds(Math.min(elapsed,LOCAL_CAPTURE_SECONDS));
        if(elapsed>=LOCAL_CAPTURE_SECONDS){setNotice("The 10 minute preview limit was reached.");finish();}
      },250);
      setPhase("recording");
      if(liveVideo.current)liveVideo.current.srcObject=combined;
    }catch(e){
      stopTracks(streams);
      if(generation.current!==token)return;
      pending.current=false;pendingStreams.current=[];
      if(active.current){active.current.discard=true;active.current.recorder.onstop=null;releaseCapture(active.current);active.current=null;}
      if(liveVideo.current)liveVideo.current.srcObject=null;
      setError(mediaErrorMessage(e));setPhase("idle");
    }
  }
  function chooseFile(file:File|undefined){
    if(!file||phase!=="idle")return;
    setError("");setNotice("");
    const issue=validateLocalVideo(file.type,file.size);
    if(issue){setError(issue);return;}
    preparePreview(file,file.name);
  }
  function discard(){
    removeDraft();setPhase("idle");setNotice("Local preview discarded.");setError("");
    if(input.current)input.current.value="";
  }
  return <div className="media-studio">
    <p className="media-studio-note">Local preview only. Recording and selected files stay in this browser until you download or discard them. Cloud upload and company sharing are not enabled.</p>
    {phase==="idle"&&<>
      <div className="media-studio-options">
        <button type="button" className="soft media-source" disabled={!confirmed} onClick={()=>void begin("screen")}><Monitor size={24} aria-hidden/><span><strong>Record screen</strong><small>Demonstrate a workflow</small></span></button>
        <button type="button" className="soft media-source" disabled={!confirmed} onClick={()=>void begin("camera")}><Camera size={24} aria-hidden/><span><strong>Record camera</strong><small>Film onsite instructions</small></span></button>
        <label className="media-source media-file"><Upload size={24} aria-hidden/><span><strong>Choose video file</strong><small>MP4, WebM, MOV or M4V · up to 100 MB</small></span><input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v" onChange={e=>{chooseFile(e.target.files?.[0]);e.target.value="";}}/></label>
      </div>
      <label className="media-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I have permission to record and will avoid resident data, passwords and confidential information.</label>
      <label className="media-check"><input type="checkbox" checked={mic} onChange={e=>setMic(e.target.checked)}/> Include microphone audio (optional)</label>
      <p className="field-help">Recording is limited to 10 minutes or 100 MB per local draft. Screen capture may not be available on every mobile browser; choose a video file instead.</p>
    </>}
    {phase==="requesting"&&<div className="media-state"><h3>Waiting for permission</h3><p>Choose the {mode==="screen"?"screen or window":"camera"} in your browser. Nothing has started until permission is granted.</p><button type="button" className="soft" onClick={cancelRequest}>Cancel request</button></div>}
    {(phase==="recording"||phase==="stopping")&&<div className="media-state"><p className="media-live" role="status"><span aria-hidden/> {phase==="recording"?"Recording active":"Finishing recording"} · {recordingTime(seconds)}</p><div className="media-controls"><button type="button" disabled={phase!=="recording"} onClick={()=>finish()}><Square size={18} aria-hidden/> Stop recording</button><button type="button" className="soft" disabled={phase!=="recording"} onClick={()=>finish(true)}><Trash2 size={18} aria-hidden/> Discard recording</button></div><p className="field-help">Your browser may also show an active camera, microphone or screen-sharing indicator.</p></div>}
    {/* Keep the live element mounted until the active stream is released; always muted. */}
    <video ref={liveVideo} className="media-local-player" hidden={phase!=="recording"} autoPlay muted playsInline aria-label="Live recording preview"/>
    {phase==="preview"&&draft&&<div className="media-state"><h3>Review local video</h3><video className="media-local-player" src={draft.url} controls playsInline preload="metadata" aria-label="Local video preview" onError={()=>setError("This file cannot be previewed in this browser. You may still download or discard it.")}/><p className="media-filename">{draft.name} · {(draft.bytes/1_000_000).toFixed(2)} MB</p><div className="media-controls"><a className="button" href={draft.url} download={draft.name}><Download size={18} aria-hidden/> Download video</a><button type="button" className="soft" onClick={discard}><Trash2 size={18} aria-hidden/> Discard preview</button></div></div>}
    {error&&<p className="notice error" role="alert">{error}</p>}
    {notice&&<p className="notice" role="status">{notice}</p>}
  </div>;
}
