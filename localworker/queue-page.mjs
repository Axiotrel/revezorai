export const QUEUE_PAGE = `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fila de execução · RevezorAÍ</title>
<style>/*monitor-nav*/:root{color-scheme:dark}body{font:1rem/1.5 system-ui;background:#101723;color:#eef3fa;margin:2rem auto;padding:0 1rem;max-width:65rem}
a{color:#92caff}li,article{padding:1rem;border-bottom:1px solid #50617a;overflow-wrap:anywhere}button{padding:.4rem;margin-right:.4rem}p{margin:.3rem 0}small{display:block}</style>
<main><header><strong>RevezorAÍ</strong><!--monitor-nav--></header><h1>Fila de execução</h1>
<h2>Worker</h2><article id="active">Consultando…</article>
<h2>Aguardando execução</h2><p>As setas movem um pedido entre conversas. A ordem de cada conversa e as dependências precisam ser preservadas.</p>
<p id="feedback" role="status"></p><ol id="waiting"></ol></main>
<script>
const el=id=>document.getElementById(id);
const link=route=>route+location.search;
let updating=false;
function renderJob(node,job){
  const a=document.createElement('a');a.href=link('/job/'+job.id);a.textContent=job.task;node.append(a);
  for(const label of ['Chat do Supervisor · '+job.chat,'Projeto · '+job.project,'Repositório · '+job.repository,
    'Job · '+job.id+' · '+job.status]){
    const text=document.createElement('small');text.textContent=label;node.append(text);
  }
}
async function refresh(){
  const response=await fetch(link('/api/queue'));if(!response.ok)throw Error(await response.text());
  const queue=await response.json();el('active').replaceChildren();el('waiting').replaceChildren();
  if(queue.active)renderJob(el('active'),queue.active);else el('active').textContent='Disponível';
  if(!queue.waiting.length)el('waiting').textContent='Nenhuma solicitação pendente.';
  queue.waiting.forEach((job,i)=>{
    const item=document.createElement('li');renderJob(item,job);
    for(const delta of [-1,1]){
      const neighbor=queue.waiting[i+delta];const button=document.createElement('button');
      button.textContent=delta<0?'Antecipar':'Postergar';
      button.disabled=!neighbor || neighbor.chat===job.chat ||
        (delta<0?job.after.includes(neighbor.id):neighbor.after.includes(job.id));
      button.title=button.disabled?'Limite da fila, ordem do chat ou dependência.':'Trocar com o pedido adjacente';
      button.onclick=async()=>{
        if(updating)return;updating=true;
        try{const url=new URL(link('/api/queue/swap'),location.href);url.searchParams.set('job',job.id);url.searchParams.set('neighbor',neighbor.id);
          const result=await fetch(url,{method:'POST'});if(!result.ok)throw Error(await result.text());
          el('feedback').textContent='Prioridade atualizada.';await refresh();
        }catch(error){el('feedback').textContent=error.message}finally{updating=false}
      };item.append(button);
    }el('waiting').append(item);
  });
}
async function observe(){if(updating)return;updating=true;try{await refresh()}catch(error){el('feedback').textContent=error.message}finally{updating=false}}
observe();setInterval(observe,5000);
</script></html>`;
