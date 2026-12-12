import { env } from 'cloudflare:workers';
import { modules } from '@/lib/hub/catalog';
import { failure, json, readBoundedBody, requireMutation, requireUser } from '@/lib/hub/server';
import { recommend } from '@/lib/hub/recommend';

export const dynamic = 'force-dynamic';

export async function GET(request:Request) {
  try {
    requireUser(request);
    const provider=env as Parameters<typeof recommend>[2];
    return json({enabled:Boolean(provider.OPENAI_API_KEY&&provider.OPENAI_MODEL)});
  } catch (error) {return failure(error);}
}

export async function POST(request:Request) {
  try {
    requireMutation(request);
    requireUser(request);
    const body=await readBoundedBody(request,2048);
    let input;
    try {input=JSON.parse(new TextDecoder().decode(body));}
    catch {return json({error:'请输入一句话描述你的需求。'},400);}
    const query=typeof input?.query==='string'?input.query.trim():'';
    if (!query || query.length>200) return json({error:'请输入 1 到 200 个字符。'},400);
    const {status,...result}=await recommend(query,modules,env as Parameters<typeof recommend>[2])
      .catch(()=>({status:502,error:'推荐请求中断，请稍后重试。'}));
    return json(result,status);
  } catch (error) {return failure(error);}
}
