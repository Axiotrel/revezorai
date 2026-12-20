// Valida o recorte anonimizado sem consultar jobs em uso ou inferir quantidades.
import fs from 'node:fs';
import assert from 'node:assert/strict';

function rows(name) {
  const file = new URL('../.ia.rules/state/requests/FT-RESILIENCIA-LOCAL/'+name+'.csv',import.meta.url);
  const [header,...data]=fs.readFileSync(file,'utf8').trimEnd().split(/\r?\n/);
  const keys=header.split(',');
  assert.equal(new Set(keys).size,keys.length);
  return data.map((line,i)=>{
    const cells=line.split(',');
    assert.equal(cells.length,keys.length,name+' linha '+(i+2));
    return Object.fromEntries(keys.map((key,j)=>[key,cells[j]]));
  });
}
function count(data,key) {
  return Object.fromEntries(Object.entries(Object.groupBy(data,row=>row[key])).map(([k,v])=>[k,v.length]));
}
const jobs=rows('execucoes'),details=rows('diagnosticos'),rejected=rows('recusas');
const status=count(jobs,'status'),tools=count(rejected,'tool'),causes=count(rejected,'cause');
assert.deepEqual(status,{COMPLETED:191,FAILED:79,CANCELLED:12,RUNNING:1});
assert.deepEqual(tools,{local_analyze:25,local_cancel:5,local_review:8,local_status:2});
assert.equal(causes.REVIEW_LENGTH,8);
assert.equal(causes.INVALID_UUID,7);
assert.equal(new Set(jobs.map(j=>j.ref)).size,jobs.length);
const below=jobs.filter(j=>j.status==='COMPLETED'&&/^[0-6]$/.test(j.score));
assert.equal(below.length,14);
const required=jobs.filter(j=>['FAILED','RUNNING'].includes(j.status)).concat(below);
assert.deepEqual(details.map(j=>j.ref).sort(),required.map(j=>j.ref).sort());
for(const detail of details) {
  const source=jobs.find(j=>j.ref===detail.ref);
  assert.equal(detail.estado_observado,source.status==='RUNNING'?'FAILED':source.status);
  assert.ok(detail.indicio.trim()&&detail.grupo);
}
for(const row of rejected) {
  assert.ok(row.cause&&Number.isFinite(Date.parse(row.at_utc)));
  if (row.cause==='HANDOFF_TURN') assert.equal(row.tool,'local_status');
}
console.log(JSON.stringify({jobs:jobs.length,status,below:below.length,details:count(details,'grupo'),
  refused:rejected.length,tools,causes}));
