const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ').replace(/^PU | PU$/g,'');
const fail=(s,status)=>new Response(s,{status,headers:{'cache-control':'no-store','content-type':'text/plain; charset=utf-8'}});
const reply=(body,type,source)=>new Response(body,{headers:{'content-type':type,'cache-control':'no-store','x-gc-source':source}});
const valid=u=>u.origin==='https://pedidosgoodcompany.com.ar'&&u.pathname.startsWith('/assets/uploads/')&&!u.username&&!u.password;
export async function onRequestGet({request,env}){
 const q=new URL(request.url).searchParams,code=q.get('code'),color=norm(q.get('color')),image=q.get('image');
 let data;try{data=JSON.parse(await env.STOCK_KV.get('catalogo')||'{}')}catch(e){console.error(e);return fail('No se pudo leer el catálogo STOCK_KV',503)}
 const p=(data.products||[]).find(p=>String(p.code)===code&&p.image===image&&!/IMPORTAD/i.test((p.line||'')+' '+(p.motivo||''))&&!/\bJENBACH\b/i.test([p.category,p.description,p.code,p.line].join(' '))&&(p.colors||[]).some(c=>norm(typeof c==='string'?c:c.name)===color));
 if(!p)return fail('Artículo o color no disponible',404);
 let u;try{u=new URL(p.image)}catch{return fail('URL de fotografía inválida',400)}
 if(!valid(u))return fail('Origen no admitido',403);
 let key;try{
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u.href))),b=>b.toString(16).padStart(2,'0')).join('');key='demo-source-v1/'+hash;
 const cached=await env.COLOR_IMAGES?.get(key);
 if(cached&&Date.now()-new Date(cached.uploaded).getTime()<3600000&&/^image\/(jpeg|png|webp)(;|$)/i.test(cached.httpMetadata?.contentType||''))return reply(cached.body,cached.httpMetadata.contentType,'r2');
 }catch(e){console.error('R2 lectura:',e)}
 let r;try{
 for(let i=0;i<4;i++){
 r=await fetch(u.href,{redirect:'manual',headers:{Accept:'image/webp,image/png,image/jpeg,image/*;q=0.8',Referer:'https://pedidosgoodcompany.com.ar/'}});
 if(![301,302,303,307,308].includes(r.status))break;
 const location=r.headers.get('location');if(!location)return fail('Ventas ADMIN: redirección sin destino',502);
 u=new URL(location,u);if(!valid(u))return fail('Ventas ADMIN: redirección a origen no admitido',502);
 }
 }catch(e){console.error('Descarga original:',e);return fail('Ventas ADMIN: fallo de conexión al descargar fotografía',502)}
 if(!r.ok)return fail('Ventas ADMIN: HTTP '+r.status+' al descargar fotografía',502);
 let bytes;try{bytes=await r.arrayBuffer()}catch(e){console.error(e);return fail('Ventas ADMIN: error al leer fotografía',502)}
 if(bytes.byteLength>12*1024*1024)return fail('Foto demasiado grande',413);
 const b=new Uint8Array(bytes);const type=b[0]===255&&b[1]===216&&b[2]===255?'image/jpeg':b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71?'image/png':b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'?'image/webp':null;
 if(!type)return fail('Ventas ADMIN: respuesta no es una imagen JPG, PNG o WEBP',502);
 try{if(key)await env.COLOR_IMAGES?.put(key,bytes,{httpMetadata:{contentType:type}})}catch(e){console.error('R2 escritura:',e)}
 return reply(bytes,type,'origin');
}
