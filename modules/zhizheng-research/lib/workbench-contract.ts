import {z} from 'zod';
import {PaperSchema, StateSchema, type Project, type SourceFile} from './domain';

const id=z.string().min(1);
const revision=z.number().int().positive();
const summary=z.object({id,title:z.string(),revision,updated_at:z.string()});
const project=z.object({id,state:StateSchema,revision,updatedAt:z.string()});
const file:z.ZodType<SourceFile>=z.object({
  id,project_id:id,name:z.string(),hash:id,kind:id,size:z.number().int().nonnegative(),
  pages:z.number().int().positive().nullable(),status:id,created_at:z.string(),
});

export type ProjectItem=z.infer<typeof summary>;
export function projectItem({id,state,revision,updatedAt}:Project):ProjectItem {
  return {id,title:state.title,revision,updated_at:updatedAt};
}

// Validate what the workbench consumes. The server keeps the history and usage records.
export const responses={
  list:z.object({projects:z.array(summary)}),
  details:(expected:string)=>z.object({project,files:z.array(file)})
    .refine(data=>data.project.id===expected && data.files.every(f=>f.project_id===expected)),
  created:(expected:string)=>z.object({project}).refine(data=>data.project.id===expected),
  saved:(previous:number)=>z.object({revision:z.literal(previous+1),updatedAt:id}),
  upload:(expected:string)=>z.object({file,duplicate:z.boolean().optional()})
    .refine(data=>data.file.project_id===expected&&data.file.kind==='pdf'),
  search:z.object({papers:z.array(PaperSchema)}),
  model:z.discriminatedUnion('configured',[
    z.object({configured:z.literal(false)}),
    z.object({configured:z.literal(true),model:id}),
  ]),
  answer:z.object({text:z.string().refine(answer=>answer.trim().length>0)}),
};
export type ModelState=z.infer<typeof responses.model>|{configured:false;unavailable:true};

export async function request<S extends z.ZodType>(schema:S,url:string,options?:RequestInit):Promise<z.output<S>> {
  const res=await fetch(url,options);
  const body:unknown=await res.json().catch(()=>null);
  if (!res.ok) {
    const failure=z.object({error:z.string().min(1)}).safeParse(body);
    throw Object.assign(new Error(failure.success?failure.data.error:'请求失败，请稍后重试。'),{status:res.status});
  }
  const parsed=schema.safeParse(body);
  if (!parsed.success) throw new Error('返回的资料不完整，请保留当前内容并重新连接。');
  return parsed.data;
}
