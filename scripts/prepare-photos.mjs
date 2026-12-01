import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {PHOTOS} from '../src/photo-library.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'public/assets');
const selectedKeys=new Set(process.argv.slice(2));
const selected=selectedKeys.size ? PHOTOS.filter(photo=>selectedKeys.has(photo.key)) : PHOTOS;
if(selectedKeys.size && selected.length!==selectedKeys.size) throw new Error('Unknown photo key');
for(const photo of selected){
 const input=path.join(root,'media/originals',photo.key+'.jpg');
 for(const width of [...new Set([480,800,1200,photo.width].filter(w=>w<=photo.width))]){
  const filename=photo.key+(width===photo.width?'':'-'+width)+'.webp';
  const image=sharp(input).rotate();
  if(photo.crop) image.extract({...photo.crop,width:photo.width,height:photo.height});
  await image.resize({width,withoutEnlargement:true}).webp({quality:width===photo.width?85:81,effort:5}).toFile(path.join(out,filename));
 }
}
// Replaced photographs leave the public package; logos, fonts and the atmosphere film remain.
const old=['practice-grass','vini','matias','welcome','training','tour','team','academy','coaching','courts','baez','hero','dante','college','player','clay'];
for(const file of await fs.readdir(out))if(old.some(key=>new RegExp('^'+key+'(?:-\\d+)?\\.webp$').test(file)))await fs.unlink(path.join(out,file));
console.log(`Prepared ${selected.length} original photographs with responsive WebP variants.`);
