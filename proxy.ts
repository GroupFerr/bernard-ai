import {NextResponse,type NextRequest} from 'next/server';
export function proxy(req:NextRequest){
 const host=req.headers.get('host')||'';
 if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(host))return new NextResponse('Destino local obrigatório',{status:403});
 if(req.method==='POST' && req.headers.get('origin')!=='http://'+host)return new NextResponse('Origem inválida',{status:403});
 return NextResponse.next();
}
