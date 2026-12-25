"use client";
import { useState } from "react";
import { PACK_LIMIT, csvTemplate, validateCatalogPack, type PackKind, type PackInput, type PackResult } from "@/lib/catalog-csv";

const kinds:PackKind[]=["courses","lessons","questions"];
function downloadTemplate(kind:PackKind){
  const url=URL.createObjectURL(new Blob([csvTemplate(kind)],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=kind+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ImportPreview(){
  const [files,setFiles]=useState<Partial<Record<PackKind,File>>>({});
  const [result,setResult]=useState<PackResult|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const ready=kinds.every(k=>Boolean(files[k]));
  async function inspect(){
    setBusy(true);setResult(null);setMessage("");
    try{
      const inputs={} as PackInput;
      for(const kind of kinds){
        const f=files[kind];if(!f)throw new Error("Choose all three CSV files.");
        if(f.size>PACK_LIMIT)throw new Error(kind+".csv exceeds 1 MiB.");
        inputs[kind]=await f.text();
      }
      setResult(validateCatalogPack(inputs));
    }catch(e){setMessage(e instanceof Error?e.message:"Could not read the CSV files.");}
    finally{setBusy(false);}
  }
  return <div className="catalog-import">
    <p>Prepare courses, lessons and optional questions in Excel or Google Sheets, then export each tab as a CSV file. This check runs locally in your browser and does not create drafts, upload files or publish anything.</p>
    <p className="field-help">Use the provided headers. Video filenames may be blank. If no questions are needed, upload a questions CSV containing just its header.</p>
    <div className="catalog-import-files">{kinds.map(k=><section key={k}><div><strong>{k[0].toUpperCase()+k.slice(1)}</strong><button type="button" className="soft" onClick={()=>downloadTemplate(k)}>Download template</button></div><label>{k}.csv<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>{setFiles(previous=>({...previous,[k]:e.target.files?.[0]}));setResult(null);setMessage("");}}/></label></section>)}</div>
    <button type="button" disabled={!ready||busy} onClick={inspect}>{busy?"Checking…":"Validate CSV files"}</button>
    {message&&<p className="notice error" role="alert">{message}</p>}
    {result&&<div className="catalog-import-result" aria-live="polite">
      <p className={result.issues.length?"notice error":"notice"}>{result.issues.length?"Validation found issues. Correct the indicated rows and try again.":"Validation passed. No changes have been saved; database import is not enabled yet."}</p>
      <div className="catalog-progress"><span>{result.courses.length} valid course versions</span><span>{result.lessons.length} valid lessons</span><span>{result.questions.length} valid questions</span><span>{result.lessons.filter(l=>!l.video).length} without video filenames</span></div>
      {result.issues.length>0?<ul className="records">{result.issues.map((e,i)=><li key={i}><strong>{e.file}.csv · row {e.row}</strong><span>{e.message}</span></li>)}</ul>:<ul className="records">{result.courses.slice(0,30).map(c=><li key={c.key}><strong>{c.title}</strong><span>{c.key} · {result.lessons.filter(l=>l.course===c.key).length} lessons · {result.questions.filter(q=>q.course===c.key).length} questions</span></li>)}</ul>}
    </div>}
  </div>;
}
