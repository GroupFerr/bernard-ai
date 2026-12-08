'use client';
import {useEffect,useRef} from 'react';

// Original folded-metal sculpture. Project the surface once and animate only its composite layer.
function renderSculpture(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 const faces:{points:number[][];depth:number;color:string}[]=[];
 const point=(u:number,v:number)=>{
   const r=1+.38*Math.cos(3*u),w=.19*Math.cos(v),a=u*2;
   const x=(r+w)*Math.cos(a),y=(r+w)*Math.sin(a),z=.54*Math.sin(3*u)+.19*Math.sin(v);
   const yy=y*.68-z*.73,zz=y*.73+z*.68;
   return [x*.94-yy*.34,x*.34+yy*.94,zz];
 };
 const tau=Math.PI*2;
 for(let i=0;i<230;i++)for(let j=0;j<32;j++){
   const u=i*tau/230,v=j*tau/32;
   const p=[point(u,v),point(u+tau/230,v),point(u+tau/230,v+tau/32),point(u,v+tau/32)];
   const a=p[1].map((x,k)=>x-p[0][k]),b=p[3].map((x,k)=>x-p[0][k]);
   const nx=a[1]*b[2]-a[2]*b[1],ny=a[2]*b[0]-a[0]*b[2],nz=a[0]*b[1]-a[1]*b[0],len=Math.hypot(nx,ny,nz);
   const light=(nx*.25-ny*.75+nz*.61)/len;
   const rim=Math.pow(1-Math.abs(nz/len),3);
   const reflection=Math.exp(-Math.pow((light-.42)/.14,2))+.7*Math.exp(-Math.pow((light+.60)/.09,2));
   const tone=Math.min(1,.08+.34*Math.max(light,0)+reflection*.65+.24*rim);
   const gold=Math.sin(v+.55*u)>.24;
   const rgb=(gold?[255,210,114]:[135,179,242]).map((n,k)=>Math.round([13,22,37][k]+tone*(n-[13,22,37][k])));
   faces.push({points:p,depth:p.reduce((s,q)=>s+q[2],0),color:'rgb('+rgb.join(',')+')'});
 }
 for(const face of faces.sort((a,b)=>a.depth-b.depth)){
   ctx.beginPath();face.points.forEach(([x,y],i)=>{if(i)ctx.lineTo(370+x*214,310+y*214);else ctx.moveTo(370+x*214,310+y*214);});
   ctx.closePath();ctx.fillStyle=ctx.strokeStyle=face.color;ctx.lineWidth=.65;ctx.fill();ctx.stroke();
 }
}
export default function Tower(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{if(ref.current)renderSculpture(ref.current);},[]);
 return <div className="sculpture" aria-hidden="true"><span className="glass-signature">Bernardo</span><canvas ref={ref} width={740} height={620}/></div>;
}
