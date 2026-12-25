'use client';

import {createContext, useContext, useState, type ReactNode} from 'react';
import type {Lens} from '@/lib/astra/instrument';

export type Trial={lens?:Lens;night:boolean;record:number;complete:boolean};
type Session={trial:Trial;update:(patch:Partial<Trial>)=>void;generation:number};
const fresh:Trial={night:false,record:0,complete:false};
const Context=createContext<Session|null>(null);

/** The gallery can unmount while a module is open. Keep public choices on the page, never in a link or storage. */
export default function PreviewSession({owner,children}:{owner?:string;children:ReactNode}) {
  const [session,setSession]=useState({owner,trial:fresh,generation:0});
  // Changing identity resets only the preview. A keyed wrapper here would also remount the active iframe.
  if (session.owner!==owner) setSession({owner,trial:fresh,generation:session.generation+1});
  function update(patch:Partial<Trial>) {
    setSession(current=>current.generation===session.generation
      ?{...current,trial:{...current.trial,...patch}}:current);
  }
  return <Context.Provider value={{trial:session.trial,update,generation:session.generation}}>{children}</Context.Provider>;
}

export const usePreviewSession=()=>useContext(Context)!;
