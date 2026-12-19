import {isHubStateModule} from './state-modules';
import {validateStateValues} from './state-contract';
import {convertLegacyGameImport} from './legacy-import';

export type BackupEntry = {moduleId:string;values:Record<string,string>};
export type BackupPreview = BackupEntry & {mergedValues:Record<string,string>;expectedRevision:number};
type StoredState = {values:Record<string,string>;revision:number};
const isObject = (value:unknown):value is Record<string,unknown> => !!value && typeof value==='object' && !Array.isArray(value);

export function validateBackupValues(value:unknown):Record<string,string> {
  return validateStateValues(value).values;
}

export const maxBackupBytes=34*1024*1024;

export function parseBackupText(raw:string,selectedGame?:string) {
  if(new TextEncoder().encode(raw).byteLength>maxBackupBytes)throw Error('备份文件超过 34 MiB，请分批导入。');
  if(!raw.trim())throw Error('文件中没有存档内容。');
  let data:unknown;
  try{data=JSON.parse(raw);}catch{throw Error('备份不是有效的 JSON，请检查后重新选择。');}
  return parseBackup(data,selectedGame);
}

export function parseBackup(data:unknown,selectedGame?:string):{entries:BackupEntry[];warnings:string[]} {
  if(!isObject(data)) throw Error('这份文件没有可识别的存档内容。');
  let entries:unknown[],warnings:string[]=[];
  if('format' in data&&['dingkang-hub-state-backup','dingkang-hub-backup'].includes(String(data.format))){
    if(data.version!==1||!Array.isArray(data.modules)) throw Error('这份备份版本或内容格式不受支持。');
    entries=data.modules;
  }else if(typeof data.moduleId==='string'&&'values' in data){
    // A tagged current backup already identifies its module. The legacy game
    // picker only disambiguates untagged old files and never changes this target.
    entries=[data];
  }else{
    const converted=convertLegacyGameImport(data,selectedGame);
    entries=[converted];warnings=converted.warnings;
  }
  if(!entries.length) throw Error('这份备份没有可导入的存档。');
  const seen=new Set<string>();
  const normalized=entries.map(item=>{
    if(!isObject(item)||typeof item.moduleId!=='string') throw Error('备份中的应用记录格式不正确。');
    const id=item.moduleId;
    if(!isHubStateModule(id)) throw Error('该应用不支持统一存档导入，请检查备份来源。');
    if(seen.has(id)) throw Error('备份包含同一应用的多份存档，请先保留要导入的一份。');
    seen.add(id);
    return {moduleId:id,values:validateBackupValues(item.values)};
  });
  return {entries:normalized,warnings};
}

/** Freeze the destination revision and merged values at preview time. */
export async function prepareBackupPreview(entries:BackupEntry[],loadState:(id:string)=>Promise<StoredState>):Promise<BackupPreview[]> {
  return Promise.all(entries.map(async item=>{
    const current=await loadState(item.moduleId);
    if(!Number.isSafeInteger(current.revision)||current.revision<0) throw Error('无法确认当前存档版本，请重新连接后再试。');
    const previous=validateBackupValues(current.values);
    return {...item,mergedValues:validateBackupValues({...previous,...item.values}),expectedRevision:current.revision};
  }));
}
