'use client';
import {useState,type ReactNode} from 'react';
export default function Rail({children}:{children:ReactNode}){
 const [expanded,setExpanded]=useState(true);
 return <aside data-expanded={expanded}><svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}><defs><clipPath id="rail-outline" clipPathUnits="objectBoundingBox"><path d="M .06 0 H .94 Q 1 0 .995 .025 Q .865 .5 .995 .975 Q 1 1 .94 1 H .06 Q 0 1 0 .981 V .019 Q 0 0 .06 0 Z"/></clipPath></defs></svg><button className="rail-toggle" aria-label={expanded?'Recolher navegação':'Expandir navegação'} aria-expanded={expanded} aria-controls="rail-links" onClick={()=>setExpanded(!expanded)}>{expanded?'‹':'›'}</button>{children}</aside>;
}
