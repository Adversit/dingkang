export type TripFilm={kind:'photo'|'card'|'triptych'|'cloth';image:Blob};

export function tripFilm(event:Pick<MessageEvent,'origin'|'source'|'data'>,frame:Window|null,origin:string):TripFilm|null{
  if(!frame||event.source!==frame||event.origin!==origin)return null;
  const request:unknown=event.data;
  if(!request||typeof request!=='object'||Array.isArray(request)||
    !('type' in request)||request.type!=='hub:trip-film'||!('kind' in request)||!('image' in request))return null;
  const {kind,image}=request;
  if(kind!=='photo'&&kind!=='card'&&kind!=='triptych'&&kind!=='cloth')return null;
  if(!(image instanceof Blob)||image.type!=='image/png'||!image.size||image.size>8*1024*1024)return null;
  return {kind,image};
}
