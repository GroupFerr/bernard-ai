import PilotMonitor from '../pilot-monitor';
import Link from 'next/link';
import {readHeadquarters} from '../../lib/hq';
import Directory from './directory';
export const dynamic='force-dynamic';
export default async function Headquarters() {
  const data=await readHeadquarters();
  return <main className="hq"><Link href="/?area=rex">← Rex Command</Link><header><h1>Headquarters</h1></header><Directory {...data}/><PilotMonitor/></main>;
}
