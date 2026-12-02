const allowed=new Set(['beige','camel','cemento','crudo','marfil','menta','mostaza','tomate','vison','suela']);
export async function onRequestGet({request,env}){
 const u=new URL(request.url), color=u.searchParams.get('color');
 if(u.searchParams.get('code')!=='1409'||!allowed.has(color))return new Response('No disponible',{status:404});
 try{
 const raw=await env.STOCK_KV.get('catalogo');const product=JSON.parse(raw||'{}').products?.find(p=>String(p.code).trim()==='1409');
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const names=product?.colorImages?.length?product.colorImages.map(c=>c.name):product?.colors||[];
 if(!names.some(n=>[color+' pu','pu '+color].includes(norm(n))))return new Response('Sin stock',{status:404});
 const key='pilot-v1/1409/'+color+'.webp';
 let obj=env.COLOR_IMAGES?await env.COLOR_IMAGES.get(key):null;
 if(obj)return new Response(obj.body,{headers:{'content-type':'image/webp','cache-control':'no-store'}});
 const asset=await env.ASSETS.fetch(new Request(new URL('/color-pilot/'+color+'.webp',u.origin)));
 if(!asset.ok)return new Response('No disponible',{status:404});
 const bytes=await asset.arrayBuffer();
 if(env.COLOR_IMAGES)await env.COLOR_IMAGES.put(key,bytes,{httpMetadata:{contentType:'image/webp'}});
 return new Response(bytes,{headers:{'content-type':'image/webp','cache-control':'no-store'}});
 }catch(e){return new Response('Vista previa no disponible',{status:503});}
}
