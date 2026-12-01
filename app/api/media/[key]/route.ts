import {env} from 'cloudflare:workers';
export async function GET(_request:Request,context:{params:Promise<{key:string}>}){
 const {key}=await context.params;if(!/^asset_[a-zA-Z0-9-]+\.(jpg|png|webp|avif|mp4|webm)$/.test(key))return new Response('Not found',{status:404});
 const object=await env.BUCKET?.get('media/'+key);if(!object)return new Response('Not found',{status:404});
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set('ETag',object.httpEtag);headers.set('Cache-Control','public, max-age=31536000, immutable');headers.set('X-Content-Type-Options','nosniff');
 return new Response(object.body,{headers});
}
