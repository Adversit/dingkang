/** Logical pixels. Host scales the context for the device and normalizes touches. */
export const LANTERN_SAVE_KEY='dingkang.lantern.v1';
export type Sound = 'harbor'|'turn'|'light'|'win';
export type LanternControl={x:number;y:number;w:number;h:number;label:string};
export type LanternResult = {
  beacon:string; name:string; chapter:number; stage:number; stars:number;
  moves:number; time:string; lamps:number;
};
export type LanternHost = {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  requestFrame(callback:()=>void):number;
  cancelFrame(id:number):void;
  read():string|null;
  write(state:string):void;
  sound(name:Sound, pitch?:number):void;
  simpleNotes?:boolean;
  audioWarning?:string;
  silence():void;
  drawAdIcon?:(x:number,y:number,height:number)=>void;
  reward?:()=>Promise<boolean>;
  reducedMotion?:boolean;
  sidebar?:()=>Promise<boolean>;
  fromSidebar?:boolean;
  controls?:(items:LanternControl[])=>void;
  announce?:(value:string)=>void;
  beacon?:unknown;
  startChallenge?:(beacon:string)=>void;
  endChallenge?:()=>void;
  shareChallenge?:(code:string)=>Promise<string>;
  saveResult?:(result:LanternResult)=>Promise<string>;
  day?:string;
  onExit?:()=>void;
};
export type LanternGame = {
  tap(x:number,y:number,input?:'keyboard'):void;
  invite(code:unknown):void;
  playCode(code:string):boolean;
  resize(width:number,height:number):void;
  visible(shown:boolean):void;
  dispose():void;
};
