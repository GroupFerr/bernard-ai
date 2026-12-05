'use client';
import {useEffect,useRef,useState} from 'react';
import type {Application,Container} from 'pixi.js';
import type {Person} from '../../lib/hq';
import {floors} from '../../lib/hq-floors';
export default function Scene({floor,people,onFloor,onPerson}:{floor:number;people:Person[];onFloor:(n:number)=>void;onPerson:(s:string)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const [engine,setEngine]=useState<{app:Application; world:Container; pixi:typeof import('pixi.js')}|null>(null);
  const [error,setError]=useState(false),[zoom,setZoom]=useState(1),[offset,pan]=useState(0);
  const actions=useRef({onFloor,onPerson});
  useEffect(()=>{actions.current={onFloor,onPerson}},[onFloor,onPerson]);
  useEffect(()=>{
    let closed=false, active:Application|undefined;
    async function mount(){
      const pixi=await import('pixi.js');
      if(closed)return;
      const app=new pixi.Application();
      await app.init({width:640,height:276,background:0x080d16,antialias:false,autoStart:false,preference:'webgl',resolution:1});
      if(closed||!host.current){app.destroy(true,{children:true,context:true});return;}
      active=app;host.current.appendChild(app.canvas);
      const world=new pixi.Container();app.stage.addChild(world);setEngine({app,world,pixi});
    }
    mount().catch(()=>{if(!closed)setError(true)});
    return ()=>{closed=true;active?.destroy(true,{children:true,context:true})};
  },[]);
  useEffect(()=>{
    if(!engine)return;
    const {app,world,pixi}=engine;
    function block(parent:Container,x:number,y:number,w:number,h:number,color:number){
      const shape=new pixi.Graphics().rect(x,y,w,h).fill(color);parent.addChild(shape);return shape;
    }
    for(let n=0;n<floors.length;n++){
      const band=block(world,8,243-n*5,74,5,n===floor?0xf3d995:n%2?0x426082:0x273e59);
      band.eventMode='static';band.cursor='pointer';band.on('pointertap',()=>actions.current.onFloor(n));
    }
    const room=new pixi.Container();world.addChild(room);room.position.set(115+offset,48);room.scale.set(zoom);
    block(room,0,0,380,155,0x243a50);block(room,8,10,364,135,0x132438);
    for(let x=12;x<360;x+=20)for(let y=14;y<140;y+=20)block(room,x,y,18,18,0x192e43);
    // Back wall, skyline and window mullions use the same integer pixel grid as the stations.
    block(room,8,4,364,40,0x23334c);
    for(let x=16;x<327;x+=52){
      block(room,x,8,48,30,0x718699);block(room,x+2,10,44,26,0x315982);
      for(let j=0;j<6;j++){
        const height=5+(j*7+x+floor)%14;
        block(room,x+3+j*7,36-height,6,height,0x172b41);
        block(room,x+4+j*7,34-height+3,2,2,0xd8be80);
      }
      block(room,x+23,9,3,28,0x192a3d);
    }
    block(room,8,40,364,3,0xc3a86c);
    for(const x of [16,344]){
      block(room,x,104,14,6,0x142032);block(room,x+2,99,10,8,0xa57e57);
      block(room,x+6,85,2,15,0x806b46);block(room,x+1,88,7,7,0x437362);
      block(room,x+6,82,7,9,0x638e70);block(room,x+9,88,6,6,0x376a5d);
    }
    block(room,280,112,43,12,0x304459);block(room,281,109,41,4,0x738292);
    block(room,284,124,4,5,0x152438);block(room,316,124,4,5,0x152438);
    if(!people.length){
      block(room,95,80,106,16,0x674d38);block(room,93,76,110,10,0xb19162);
      for(const x of [101,131,161]){block(room,x,67,18,7,0x456079);block(room,x,92,18,8,0x34495f);}
    }
    const desks=people.length;
    for(let i=0;i<desks;i++){
      const station=new pixi.Container();room.addChild(station);station.position.set(32+(i%4)*80,52+Math.floor(i/4)*46);
      block(station,0,10,54,16,0xa87c36);block(station,9,0,28,13,0x0b1620);block(station,12,2,22,8,0x91c9ef);block(station,18,28,17,10,0x47627c);
      block(station,25,16,12,4,0x667a8d);block(station,19,18,9,10,0xb89d77);
      block(station,19,16,9,4,0x403b3d);block(station,17,27,13,8,0x47698d);
      block(station,18,35,4,4,0x192635);block(station,25,35,4,4,0x192635);
      station.eventMode='static';station.cursor='pointer';station.on('pointertap',()=>actions.current.onPerson(people[i].id));
    }
    app.render();
    return ()=>{if(world.destroyed)return;for(const child of world.removeChildren())child.destroy({children:true,context:true})};
  },[engine,floor,people,offset,zoom]);
  return <><div className="hq-scene" aria-hidden="true" ref={host}/>{error&&<p role="status">Vista gráfica indisponível. Use o seletor de nível e o diretório.</p>}
    <div className="hq-tools"><button onClick={()=>setZoom(z=>Math.min(1.4,z+.2))}>Ampliar</button><button onClick={()=>setZoom(z=>Math.max(.6,z-.2))}>Reduzir</button><button onClick={()=>pan(x=>Math.max(-24,x-12))}>Esquerda</button><button onClick={()=>pan(x=>Math.min(40,x+12))}>Direita</button><button onClick={()=>{pan(0);setZoom(1)}}>Centralizar</button></div></>;
}
