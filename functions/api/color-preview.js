const allowed=new Set(['BEIGE','CAMEL','CEMENTO','CRUDO','MARFIL','MENTA','MOSTAZA','TOMATE','VISON','SUELA']);
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ').replace(/^PU | PU$/g,'');
const source='https://pedidosgoodcompany.com.ar/assets/uploads/product_J4YqvAHxWUeT1Ri2dSL8.jpg';
const fail=(message,status)=>new Response(message,{status,headers:{'cache-control':'no-store','content-type':'text/plain; charset=utf-8'}});
export async function onRequestGet({request,env}){
 const u=new URL(request.url),color=norm(u.searchParams.get('color'));
 if(u.searchParams.get('code')!=='1409'||!allowed.has(color))return fail('Color fuera del piloto',404);
 try{
  if(!env.STOCK_KV)return fail('Falta STOCK_KV',503);
  const raw=await env.STOCK_KV.get('catalogo');
  if(!raw)return fail('Catálogo no publicado',503);
  const data=JSON.parse(raw);
  if(!Array.isArray(data.products))return fail('Formato de catálogo inesperado',503);
  const products=data.products.filter(p=>String(p.code).trim()==='1409');
  if(!products.length)return fail('Artículo 1409 no encontrado',404);
  const product=products.find(p=>Array.isArray(p.colors)&&p.colors.some(n=>norm(typeof n==='string'?n:n?.name)===color));
  if(!product)return fail('Sin stock para '+color,404);
  if(product.image!==source)return fail('La foto principal cambió; piloto no aplicable',409);
  if(!env.COLOR_IMAGES)return fail('Falta binding COLOR_IMAGES',503);
  const key='pilot-v2/1409/'+color.toLowerCase()+'.webp';
  const headers={'content-type':'image/webp','cache-control':'no-store'};
  const obj=await env.COLOR_IMAGES.get(key);
  if(obj)return new Response(obj.body,{headers:{...headers,'x-gc-preview':'r2-hit'}});
  const asset=await env.ASSETS.fetch(new Request(new URL('/color-pilot/'+color.toLowerCase()+'.webp',u.origin)));
  if(!asset.ok||!(asset.headers.get('content-type')||'').startsWith('image/'))return fail('Archivo piloto no disponible',503);
  const bytes=await asset.arrayBuffer();
  await env.COLOR_IMAGES.put(key,bytes,{httpMetadata:{contentType:'image/webp'}});
  return new Response(bytes,{headers:{...headers,'x-gc-preview':'r2-created'}});
 }catch(e){console.error('GC preview',e);return fail('Error interno de vista previa',503);}
}
