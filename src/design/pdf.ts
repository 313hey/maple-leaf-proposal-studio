import {getFontEmbedCSS,toPng} from 'html-to-image';
import {PDFDocument} from 'pdf-lib';

/** Turns rendered design pages (real-size DOM nodes) into an A4 PDF. */
export async function designPdf(nodes:HTMLElement[],onProgress?:(done:number,total:number)=>void):Promise<Blob>{
 if(!nodes.length)throw new Error('没有可导出的页面。');
 await document.fonts.ready;
 const pdf=await PDFDocument.create();
 const fontEmbedCSS=await getFontEmbedCSS(nodes[0]);
 for(const [index,node] of nodes.entries()){
  await Promise.all(Array.from(node.querySelectorAll('img')).map(img=>img.decode().catch(()=>undefined)));
  const landscape=node.offsetWidth>node.offsetHeight;
  const width=landscape?841.89:595.28,height=landscape?595.28:841.89;
  const png=await toPng(node,{pixelRatio:2.4,fontEmbedCSS,cacheBust:false,backgroundColor:node.style.background||'#ffffff'});
  const image=await pdf.embedPng(png);
  pdf.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
  onProgress?.(index+1,nodes.length);
 }
 return new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'});
}

/** One page as a PNG, for sharing a single slide. */
export async function designPng(node:HTMLElement):Promise<string>{
 await document.fonts.ready;
 await Promise.all(Array.from(node.querySelectorAll('img')).map(img=>img.decode().catch(()=>undefined)));
 return toPng(node,{pixelRatio:2.4,fontEmbedCSS:await getFontEmbedCSS(node),cacheBust:false,backgroundColor:node.style.background||'#ffffff'});
}
