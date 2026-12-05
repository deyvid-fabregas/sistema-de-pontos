import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {id:"/",name:"Ponto e Escala · Aécio Construtora",short_name:"Ponto e Escala",lang:"pt-BR",start_url:"/",scope:"/",display:"standalone",background_color:"#0f172a",theme_color:"#0f172a",icons:[192,512].map(size=>({src:"/icone-"+size+".png",sizes:size+"x"+size,type:"image/png",purpose:"any"}))};
}
