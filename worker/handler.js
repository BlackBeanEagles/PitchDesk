// Build embeds the shared engine and frontend into one dependency-free Worker.
export default {
  async fetch(request) {
    const path=new URL(request.url).pathname;
    const response=(value,status=200,type='application/json')=>new Response(type==='application/json'?JSON.stringify(value):value,{status,headers:{'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'"}});
    try{
      if(path==='/'&&request.method==='GET')return response(APP_HTML,200,'text/html');
      if(path==='/assets/financial-district.webp'&&request.method==='GET')return new Response(Uint8Array.from(atob(HERO_WEBP),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
      if(path==='/api/status'&&request.method==='GET')return response({local:false,ollama:false,models:[],message:'Hosted preview uses rules. Run locally for Ollama.'});
      if(path==='/api/research'&&request.method==='POST'){
        const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return response({error:'Cross-origin request rejected.'},403);
        const bytes=await request.arrayBuffer();if(bytes.byteLength>5000000)return response({error:'Dataset exceeds 5 MB.'},413);
        const body=JSON.parse(new TextDecoder().decode(bytes));
        if(body.stream){
          const encoder=new TextEncoder();
          const stream=new ReadableStream({async start(controller){
            const emit=value=>controller.enqueue(encoder.encode(JSON.stringify(value)+'\n'));
            try{emit({type:'result',data:await analyse(body,undefined,event=>emit({type:'progress',...event}))});}catch(e){emit({type:'error',error:e.message});}finally{controller.close();}
          }});
          return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
        }
        return response(await analyse(body));
      }
      return response({error:'Not found'},404);
    }catch(e){return response({error:e.message||'Research failed.'},400);}
  }
};
