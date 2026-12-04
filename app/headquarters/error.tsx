'use client';
import Link from 'next/link';
export default function HeadquartersError({reset}:{reset:()=>void}) {
  return <main className="hq"><h1>Sede indisponível</h1><p role="alert">Falha ao consultar a sede. A situação operacional precisa ser atualizada.</p><button onClick={reset}>Tentar novamente</button> <Link href="/?area=rex">Rex Command</Link></main>;
}
