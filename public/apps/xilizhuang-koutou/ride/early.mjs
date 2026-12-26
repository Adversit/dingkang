// The same eleven roadside props are instantiated in verge.mjs.
export const species=['CommonTree_3','BirchTree_2','Bush_1','Willow_1','Flower_4','Wheat_4','Corn_4',
  'Crate','Bag_Open','Cart','MarketStand_2'];

function hint(href,asModule=false) {
  const link=document.createElement('link');
  link.rel=asModule?'modulepreload':'preload';
  if(!asModule)link.as='fetch';
  link.crossOrigin='anonymous';
  link.href=href;
  document.head.append(link);
}

// Prime public files only. The storage handshake still decides when play begins.
export function primeRide() {
  if(new URLSearchParams(location.search).get('map')!=='ride')return;
  for(const name of ['ride/main','ride/scene','ride/verge','fair/models'])hint('./'+name+'.mjs',true);
  hint('/apps/yourwar-battle-forge/assets/vendor/GLTFLoader.js',true);
  for(const name of ['terrain.bin','cover.png','clearance.bin','footprints.json','footprints-extra.json'])hint('./data/'+name);
  for(const id of species)hint('./fair/models/'+id+'.glb');
}
