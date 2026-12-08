'use client';
import {useRef} from 'react';
import Link from 'next/link';
export default function CommandMenu({areas}:{areas:Record<string,string>}){
 const dialog=useRef<HTMLDialogElement>(null);
 return <><button className="menu-pill" onClick={()=>dialog.current?.showModal()} aria-haspopup="dialog">Menu <span aria-hidden="true">✦</span></button>
 <dialog ref={dialog} className="command-menu" aria-label="Menu do Enterprise OS"><header><strong>Enterprise OS</strong><form method="dialog"><button className="menu-pill">Fechar ×</button></form></header><nav aria-label="Destinos do painel">{Object.entries(areas).map(([id,name])=><Link href={'/?area='+id} key={id} onClick={()=>dialog.current?.close()}>{name}<span aria-hidden="true">↗</span></Link>)}<Link href="/headquarters" onClick={()=>dialog.current?.close()}>Headquarters <span aria-hidden="true">↗</span></Link></nav></dialog></>;
}
