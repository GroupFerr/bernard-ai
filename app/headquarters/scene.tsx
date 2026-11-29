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
    const desks=people.length;
    for(let i=0;i<desks;i++){
      const station=new pixi.Container();room.addChild(station);station.position.set(24+(i%4)*82,34+Math.floor(i/4)*50);
      block(station,0,10,54,16,0xa87c36);block(station,9,0,28,13,0x0b1620);block(station,12,2,22,8,0x91c9ef);block(station,18,28,17,10,0x47627c);
      station.eventMode='static';station.cursor='pointer';station.on('pointertap',()=>actions.current.onPerson(people[i].id));
    }
    app.render();
    return ()=>{if(world.destroyed)return;for(const child of world.removeChildren())child.destroy({children:true,context:true})};
  },[engine,floor,people,offset,zoom]);
  return <><div className="hq-scene" aria-hidden="true" ref={host}/>{error&&<p role="status">Vista gráfica indisponível. Use o seletor de nível e o diretório.</p>}
    <div className="hq-tools"><button onClick={()=>setZoom(z=>Math.min(1.4,z+.2))}>Ampliar</button><button onClick={()=>setZoom(z=>Math.max(.6,z-.2))}>Reduzir</button><button onClick={()=>pan(x=>Math.max(-24,x-12))}>Esquerda</button><button onClick={()=>pan(x=>Math.min(40,x+12))}>Direita</button><button onClick={()=>{pan(0);setZoom(1)}}>Centralizar</button></div></>;
}
