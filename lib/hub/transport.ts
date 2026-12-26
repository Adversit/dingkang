export type StoredState={values:Record<string,string>;revision:number;updatedAt?:string|null};
type Write={values:Record<string,string>;expectedRevision:number};

// Keep parsing inside the deadline. Callers apply the result after checking the account.
export async function hubRequest<T>(url:string,options:RequestInit,read:(response:Response)=>Promise<T>,ms=20_000):Promise<T>{
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  const deadline=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>{
      const pending=options.method==='PUT'||options.method==='POST';
      reject(new Error(pending?'等待保存回执超时，请重新连接核对云端结果。':'连接超时，请重新连接或重试。'));
      controller.abort();
    },ms);
  });
  try{
    const response=fetch(url,{...options,signal:controller.signal}).then(read);
    return await Promise.race([response,deadline]);
  }catch(cause){
    if(cause instanceof SyntaxError)throw Error('云端响应不完整，请重新连接核对。');
    if(cause instanceof TypeError)throw Error('连接中断，请重新连接核对云端结果。');
    throw cause;
  }finally{clearTimeout(timer!);}
}

async function checkResponse(response:Response){
  if(response.ok)return;
  if(response.status===401||response.status===403)throw Error('账号已变化，请重新连接。');
  if(response.status===409)throw Error('另一处更新了这份数据，请重新连接后再试。');
  const data=await response.json().catch(()=>null) as {error?:string|{message?:string};message?:string}|null;
  throw Error(typeof data?.error==='string'?data.error:data?.error?.message||data?.message||'操作暂时没有完成，请重试。');
}

export async function readStateResponse(response:Response,write?:Write):Promise<StoredState>{
  await checkResponse(response);
  const state=await response.json() as StoredState;
  if(!Number.isSafeInteger(state?.revision)||state.revision<0||!state.values||typeof state.values!=='object'||
      Array.isArray(state.values)||Object.values(state.values).some(value=>typeof value!=='string')){
    throw Error('存档回执不完整，请重新连接核对。');
  }
  if(write&&(state.revision!==write.expectedRevision+1||Object.keys(state.values).length!==Object.keys(write.values).length||
      Object.keys(write.values).some(key=>state.values[key]!==write.values[key]))){
    throw Error('保存回执与提交内容不符，请重新连接核对。');
  }
  return state;
}

export async function readBackupResponse(response:Response):Promise<Blob>{
  await checkResponse(response);
  const blob=await response.blob();
  const data=JSON.parse(await blob.text());
  if(data?.format!=='dingkang-hub-state-backup'||data.version!==1||!Array.isArray(data.modules)){
    throw Error('未收到完整的云端备份，请重试导出。');
  }
  return blob;
}
