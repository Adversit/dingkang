import {calibration,heading,label,line,pixels,printStrip,sheetsPdf} from './music-box-print';
import {holes,strip,tones} from './music-box-score';
import {perPage,serialTag,stripCode,type StripOrder} from './music-box-workshop';

const ink='#113c35',gold='#84532b',red='#9f301e';
const sheetTop=37;

export function paintBatch(canvas:HTMLCanvasElement,batch:StripOrder[],page:number,density:number,reprint=false){
  canvas.width=210*density;
  canvas.height=297*density;
  const c=canvas.getContext('2d');
  if(!c)throw Error('无法绘制纸谱，请关闭多余的页面再重试。');
  c.scale(density,density);
  c.fillStyle='white';
  c.fillRect(0,0,210,297);
  const start=page*perPage;
  const orders=batch.slice(start,start+perPage);
  const title=reprint?'纸带重印':'工坊拼版';
  c.fillStyle=red;
  c.fillRect(15,12.4,1.6,9);
  heading(c,title,20,20.5,8.8);
  label(c,'手摇八音盒    /    15 音 C 大调',64,20,4.35,ink,true);
  label(c,'第 '+(page+1)+' / '+Math.ceil(batch.length/perPage)+' 页    ·    本页 '+orders.length+' 条',15,28,3.8,gold,true);
  label(c,'沿外框裁切，打穿红点，低音 C4 在下。',64,28,3.6);
  label(c,'先量右上角标尺，再核对原配纸带方向与厚度。遇阻请停下。',15,34,3.35);
  calibration(c);
  label(c,'按 100% 实际尺寸打印',142,31,3.55,red,true);
  orders.forEach(({lens,serial},i)=>{
    const y=sheetTop+i*(strip.width+8);
    const tag=serialTag(serial), code=stripCode(lens);
    printStrip(c,y,holes(lens.notes));
    c.fillStyle=ink;
    c.fillRect(18,y+4,10,8.4);
    label(c,tag,23,y+10.3,5,'white',true,true);
    // Number and recoverable pattern stay with the strip after cutting.
    c.save();
    c.translate(192,y+20.5);
    c.rotate(-Math.PI/2);
    c.fillStyle=ink;
    c.textAlign='center';
    c.font='bold 3.45px Consolas,monospace';
    c.fillText(tag+' '+code,0,0,35);
    c.restore();
    const bottom=y+46.3;
    label(c,tag+'    '+code,15,bottom,3.55,ink,true);
    label(c,lens.notes.map(n=>tones[n]).join('   '),59,bottom,3.4,gold);
    for(const [j,task] of ['打孔','试音','交付'].entries()){
      const x=143+18*j;
      c.lineWidth=.22;
      c.strokeStyle=ink;
      c.strokeRect(x,bottom-3.1,3.45,3.45);
      label(c,task,x+5,bottom,3.45);
    }
  });
  line(c,15,281,195,281,gold,.17);
  label(c,'恢复原号    在工坊拼版输入编号和谱码',15,286.8,3.25,ink,true);
  label(c,'尺寸参考   Darren Embry   /   github.com/dse/music-box-paper',99,286.8,3.1,gold);
}

export async function batchPdf(batch:StripOrder[],reprint:boolean,signal:AbortSignal){
  const sheet=document.createElement('canvas');
  try{
    return await sheetsPdf(Math.ceil(batch.length/perPage),index=>{
      paintBatch(sheet,batch,index,pixels,reprint);
      return sheet;
    },signal);
  }finally{
    sheet.width=sheet.height=0;
  }
}
