import {env} from 'cloudflare:workers';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return Response.json({error:'origin_mismatch'},{status:403});
 if(!env.BUCKET)return Response.json({error:'upload_unavailable'},{status:503});
 const type=request.headers.get('content-type')?.split(';')[0]||'';
 const extensions:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','video/mp4':'mp4','video/webm':'webm'};
 if(!extensions[type])return Response.json({error:'unsupported_file_type'},{status:415});
 const bytes=await request.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>20*1024*1024)return Response.json({error:'file_too_large'},{status:413});
 const b=new Uint8Array(bytes),ascii=(start:number,end:number)=>String.fromCharCode(...b.slice(start,end));
 const valid=type==='image/jpeg'?b[0]===255&&b[1]===216:type==='image/png'?b[0]===137&&ascii(1,4)==='PNG':type==='image/webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':type==='video/webm'?b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163:ascii(4,8)==='ftyp';
 if(!valid)return Response.json({error:'unsupported_file_type'},{status:415});
 const key='asset_'+crypto.randomUUID()+'.'+extensions[type];await env.BUCKET.put('media/'+key,bytes,{httpMetadata:{contentType:type}});
 return Response.json({url:'/api/media/'+key},{status:201,headers:{'Cache-Control':'no-store'}});
}
