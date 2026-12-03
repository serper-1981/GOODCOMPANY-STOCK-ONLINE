const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ').replace(/^PU | PU$/g,'');
const fail=(s,status)=>new Response(s,{status,headers:{'cache-control':'no-store','content-type':'text/plain; charset=utf-8'}});
export async function onRequestGet({request,env}){
 try{
 const q=new URL(request.url).searchParams,code=q.get('code'),color=norm(q.get('color')),image=q.get('image');
 const data=JSON.parse(await env.STOCK_KV.get('catalogo')||'{}');
 const p=(data.products||[]).find(p=>String(p.code)===code&&p.image===image&&!/IMPORTAD/i.test((p.line||'')+' '+(p.motivo||''))&&!/\bJENBACH\b/i.test([p.category,p.description,p.code,p.line].join(' '))&&(p.colors||[]).some(c=>norm(typeof c==='string'?c:c.name)===color));
 if(!p)return fail('Artículo o color no disponible',404);
 const u=new URL(p.image);if(u.origin!=='https://pedidosgoodcompany.com.ar'||!u.pathname.startsWith('/assets/uploads/')||u.username||u.password)return fail('Origen no admitido',403);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u.href))),b=>b.toString(16).padStart(2,'0')).join('');const key='demo-source-v1/'+hash;
 const cached=await env.COLOR_IMAGES?.get(key);if(cached&&Date.now()-cached.uploaded.getTime()<3600000)return new Response(cached.body,{headers:{'content-type':cached.httpMetadata.contentType,'cache-control':'no-store'}});
 const r=await fetch(u.href,{redirect:'error'});const type=r.headers.get('content-type')||'';if(!r.ok||!/^image\/(jpeg|png|webp)(;|$)/i.test(type))return fail('Foto original no disponible',502);
 const bytes=await r.arrayBuffer();if(bytes.byteLength>12*1024*1024)return fail('Foto demasiado grande',413);
 try{await env.COLOR_IMAGES?.put(key,bytes,{httpMetadata:{contentType:type}})}catch(e){console.error(e)}
 return new Response(bytes,{headers:{'content-type':type,'cache-control':'no-store'}});
 }catch(e){console.error(e);return fail('Error al obtener fotografía',503)}
}
