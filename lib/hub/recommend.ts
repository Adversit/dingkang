import type {HubModule} from './catalog';

type Provider = {OPENAI_MODEL?:string; OPENAI_API_KEY?:string; OPENAI_BASE_URL?:string};
export async function recommend(query:string, entries: readonly HubModule[], provider:Provider, send=fetch) {
  const {OPENAI_MODEL:model,OPENAI_API_KEY:key,OPENAI_BASE_URL:base='https://api.openai.com/v1'}=provider;
  if (!model || !key) return {status:503, error:'AI 推荐尚未配置，可直接按下方结果打开。'};
  const endpoint = new URL(base.replace(/\/+$/, '')+'/chat/completions');
  if (endpoint.protocol!=='https:' || endpoint.username || endpoint.password)
    return {status:503,error:'推荐服务地址不可用。'};
  const catalog=entries.filter(entry=>!entry.archived).map(({id,description})=>({id,description}));
  const response=await send(endpoint,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model,messages:[
      {role:'system', content:'按用户的任务从目录选一个合适的应用。只返回应用 ID，无匹配返回 none。目录为 '+JSON.stringify(catalog)},
      {role:'user',content:query},
    ]}),
  });
  if (!response.ok) return {status:502,error:'推荐服务暂时不可用，请稍后再试。'};
  const data=await response.json() as {choices?:Array<{message?:{content?:unknown}}>};
  const answer=data?.choices?.[0]?.message?.content;
  const moduleId=typeof answer==='string'?answer.trim():'';
  if (!catalog.some(entry=>entry.id===moduleId)) return {status:422,error:'没有合适的推荐，请换个说法。'};
  return {status:200,moduleId};
}
