export type Case = {id:string; title:string; input:string; evidence:string; required:string[]; forbidden:string[]; baseline:string; candidate:string};
export type Weights = {coverage:number; factual:number; format:number};
export type Result = {score:number; dimensions:Weights; issues:string[]; missing:string[]; unsupported:string[]};
export const defaultWeights:Weights = {coverage:50,factual:35,format:15};
export function validateWeights(value:unknown):Weights {
  if(!value || typeof value !== 'object') throw new Error('评分权重必须为对象');
  const w=value as Weights;
  if(Object.keys(w).length!==3 || !['coverage','factual','format'].every(k=>Number.isInteger(w[k as keyof Weights])&&w[k as keyof Weights]>=0) || w.coverage+w.factual+w.format!==100) throw new Error('三个权重必须为非负整数且合计 100');
  return {coverage:w.coverage,factual:w.factual,format:w.format};
}
export function evaluate(c:Case, output:string, weights:Weights=defaultWeights):Result {
  const w=validateWeights(weights); const text=output.trim();
  const missing=c.required.filter(k=>!text.includes(k));
  const unsupported=c.forbidden.filter(k=>text.includes(k));
  const dimensions={coverage:text? (c.required.length?100*(1-missing.length/c.required.length):100):0,factual:text?(unsupported.length?0:100):0,format:text&&text.includes('风险：')&&text.includes('建议：')?100:0};
  const issues=[...(!text?['空输出']:[]),...(missing.length?['关键信息遗漏']:[]),...(unsupported.length?['禁止声明命中']:[]),...(dimensions.format===0?['格式不符合要求']:[])];
  return {score:Math.round((dimensions.coverage*w.coverage+dimensions.factual*w.factual+dimensions.format*w.format)/100*10)/10,dimensions,issues,missing,unsupported};
}
export function gsb(a:number,b:number):'Good'|'Same'|'Bad' {return b>a?'Good':b<a?'Bad':'Same';}
export function runBatch(cases:Case[], weights:Weights=defaultWeights){
  const w=validateWeights(weights);
  const items=cases.map(c=>{const baseline=evaluate(c,c.baseline,w), candidate=evaluate(c,c.candidate,w); return {caseId:c.id,title:c.title,baseline,candidate,comparison:gsb(baseline.score,candidate.score),note:'',manual:''};});
  const avg=(k:'baseline'|'candidate')=>items.length?Math.round(items.reduce((s,r)=>s+r[k].score,0)/items.length*10)/10:0;
  return {weights:w,items,summary:{total:items.length,baseline:avg('baseline'),candidate:avg('candidate'),good:items.filter(r=>r.comparison==='Good').length,same:items.filter(r=>r.comparison==='Same').length,bad:items.filter(r=>r.comparison==='Bad').length,badcases:items.filter(r=>r.candidate.issues.length).length}};
}
