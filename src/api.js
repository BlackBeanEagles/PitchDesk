import {validateDataset,normaliseEvents,baselineResearch,ollamaResearch,portfolioFor,DEFAULT_LIMITS,DISCLAIMER} from './engine.js';
export async function analyse(body,generate) {
  const dataset=validateDataset(body.dataset),events=normaliseEvents(body.events,dataset);
  const mode=body.mode==='ollama'?'ollama':'rules';
  if(mode==='ollama'&&!generate)throw new Error('Ollama runs only in the local app. Open http://127.0.0.1:4173 or select Rules sandbox.');
  const companyId=body.companyId??dataset.companies[0].id;
  const selected=mode==='ollama'?await ollamaResearch(dataset,companyId,events,body.model,generate):baselineResearch(dataset,companyId,events);
  // Unresearched holdings use the declared rules baseline, never masquerade as model outputs.
  const research=dataset.companies.map(c=>c.id===companyId?selected:baselineResearch(dataset,c.id,events));
  return {selected,research,portfolio:portfolioFor(dataset,research,body.limits??DEFAULT_LIMITS,body.shockBps??100),cutoff:dataset.cutoff,excluded:dataset.excluded,disclaimer:DISCLAIMER};
}
