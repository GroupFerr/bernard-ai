export default function Tower(){
 return <div className="tower-art" aria-hidden="true"><div className="footprint"/><div className="model">{[0,1,2].map(i=><div className={'tower tower-'+i} key={i}><i/><b/><em/></div>)}</div></div>;
}
