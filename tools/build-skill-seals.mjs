// Repack generated ink masks using the game's stable skill ids and 2px bleed.
import sharp from 'sharp'
import data from '../generated/cbg-skills.js'
import { readFile } from 'node:fs/promises'
const {width,height,tile,padding,columns,rows,gap}=data.iconAtlas
const stride=tile+gap
const out=Buffer.alloc(width*height*3)
const names=JSON.parse(await readFile('art/skill-seals/mapping.json','utf8'))
const masks=new Map()
for(let i=0;i<4;i++){
  const {data:src, info}=await sharp('art/skill-seals/'+i+'.png').greyscale().raw().toBuffer({resolveWithObject:true})
  for (const [j,name] of names[i].entries()){
    if(!name) continue
    const x=j%6,y=Math.floor(j/6)
    const left=Math.round(x*info.width/6), top=Math.round(y*info.height/6)
    const w=Math.round((x+1)*info.width/6)-left,h=Math.round((y+1)*info.height/6)-top
    const glyph=await sharp(src,{raw:info}).extract({left,top,width:w,height:h}).png().toBuffer()
    const {data:ink,info:box}=await sharp(glyph).trim({background:'white',threshold:6}).greyscale().raw().toBuffer({resolveWithObject:true})
    if(box.width<w*.42||box.height<h*.42) throw Error(name)
    const mask=await sharp(ink,{raw:box}).resize(70,70,{fit:'contain',background:'white'}).negate().greyscale().raw().toBuffer()
    masks.set(name,mask)
  }
}
if(data.skills.length!==columns*rows) throw Error('Check new atlas dimensions')
const clamp=v=>Math.min(255,Math.max(0,Math.round(v)))
for(const {name,tier,icon} of data.skills){
  const mask=masks.get(name)??masks.get(name.replace(/^高级/,''))
  if(!mask) throw Error('Missing glyph '+name)
  const blue=tier==='low'||tier==='weak'
  const sample=(x,y)=> x<10||x>=80||y<10||y>=80?0:mask[(y-10)*70+x-10]/255
  for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
    const x=Math.min(tile-1,Math.max(0,i-padding)),y=Math.min(tile-1,Math.max(0,j-padding))
    const d=Math.min(x,y,89-x,89-y)
    const light=1-((x-38)**2+(y-29)**2)/4900
    const edge=d<4?-95:d<6?48:d<8?-32:0
    const gold=[221+44*light,155+88*light,33+76*light]
    const pigment=blue?[13,17+21*light,57+68*light]:[95+62*light,10+9*light,14+8*light]
    const a=sample(x,y)
    const relief=sample(x-1,y-2)-sample(x+1,y+2)
    const index=((Math.floor(icon/columns)*stride+j)*width+icon%columns*stride+i)*3
    for(let k=0;k<3;k++) out[index+k]=clamp((gold[k]+edge)*(1-a)+pigment[k]*a+relief*(a?-23:47))
  }
}
await sharp(out,{raw:{width,height,channels:3}}).png().toFile('assets/icons/skill-seals.png')
