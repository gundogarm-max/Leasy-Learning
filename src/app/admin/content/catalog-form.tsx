"use client";
import { useActionState, startTransition, type ReactNode } from "react";
import Link from "next/link";
import { catalogAction, type Result } from "./actions";

export function CatalogForm({children,op,label,hidden={},className,reset=false}:{children?:ReactNode;op:string;label:string;hidden?:Record<string,string|number>;className?:string;reset?:boolean}) {
  const [state,dispatch,pending]=useActionState(catalogAction,{ok:false,message:""} as Result);
  return <form className={"catalog-form "+(className??"")} action={dispatch} onSubmit={event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    startTransition(()=>{dispatch(data);});
  }}>
    <input type="hidden" name="op" value={op}/>
    {Object.entries(hidden).map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}
    <fieldset disabled={pending}>{children}<button type="submit" className={reset?"soft":undefined}>{pending?"Saving…":label}</button></fieldset>
    {state.message&&<p className={state.ok?"notice":"notice error"} role={state.ok?"status":"alert"}>{state.message}{state.version&&<> <Link href={"/admin/content?version="+state.version}>Open draft</Link></>}</p>}
  </form>;
}
