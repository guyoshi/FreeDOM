/** Original line icons, one path each. */
const P:Record<string,string>={
new:'M12 5v14M5 12h14',eye:'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zM12 9a3 3 0 100 6 3 3 0 000-6z',eyeoff:'M3 3l18 18M10 6c.6-.1 1.3-.2 2-.2 6.5 0 10 6 10 6a17 17 0 01-3 3M6 7A16 16 0 002 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.8',open:'M3 7a2 2 0 012-2h4l2 3h8a2 2 0 012 2v7a2 2 0 01-2 2H5a2 2 0 01-2-2z',save:'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
map:'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',people:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M18 15c3 .5 4 3 4 6',
info:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8h.01',book:'M4 5c3-2 6-1 8 1 2-2 5-3 8-1v14c-3-2-6-1-8 1-2-2-5-3-8-1zM12 6v14',gear:'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3',
screens:'M3 4h18v13H3z M7 8h5 M7 12h3 M8 21h8',
cinema:'M3 6h18v12H3zM7 6v12M17 6v12M10 10l4 2-4 2z',
art:'M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7 11h.01M10 7h.01M15 7h.01',
play:'M7 4l13 8-13 8z',pause:'M8 5v14M16 5v14',restart:'M4 12a8 8 0 108-8H6M9 1L6 4l3 3',back:'M19 12H5M11 6l-6 6 6 6',
brush:'M14 4l6 6-9 9-6-6zM5 13c-3 2-1 5-3 8 4 0 7-1 8-3',curvebrush:'M15 3l5 5-7 7-5-5zM3 21c3 1 4-5 7-4s2 5 6 4 3-4 5-4',bucket:'M4 11l8-8 8 8-8 8zM4 11h16M21 15c2 3 2 5 0 5s-2-2 0-5',
select:'M5 3l14 8-6 2-3 6z',region:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M10 4h4M10 20h4M4 10v4M20 10v4',erase:'M4 15L14 5l6 6-9 9H8zM9 10l6 6M11 20h10',
collision:'M4 4h16v16H4zM4 12h16M12 4v16',person:'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 4-7 8-7s8 2 8 7',object:'M5 8h14v12H5zM9 8a3 3 0 016 0M5 13h14',
link:'M9 15l6-6M10 6l2-2a4 4 0 016 6l-2 2M14 18l-2 2a4 4 0 01-6-6l2-2',light:'M9 18h6M10 21h4M12 3a6 6 0 00-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 00-4-10z',
stamp:'M12 2a4 4 0 014 4c0 2-2 3-2 6h4v4H6v-4h4c0-3-2-4-2-6a4 4 0 014-4zM5 21h14',
hand:'M8 12V6a1.5 1.5 0 013 0v5V4a1.5 1.5 0 013 0v7V6a1.5 1.5 0 013 0v9c0 4-2 6-6 6-3 0-4-1-7-7 0-2 2-2 4 1',zoomin:'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5M8 11h6M11 8v6',zoomout:'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5M8 11h6',
undo:'M9 7L4 12l5 5M4 12h10a6 6 0 016 6',redo:'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6',import:'M12 3v12M7 10l5 5 5-5M4 20h16',export:'M12 15V3M7 8l5-5 5 5M4 20h16',
copy:'M8 8h12v12H8zM4 16V4h12',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',home:'M3 11l9-8 9 8M6 10v10h12V10',
dialogue:'M4 5h16v11H9l-5 4z',inventory:'M5 8h14v12H5zM9 8a3 3 0 016 0M5 13h14',actions:'M14 3h7v7L9 22l-7-7zM5 12l7 7',needs:'M12 21C3 15 2 9 5 6s6-1 7 1c1-2 4-4 7-1s2 9-7 15z',
orders:'M5 4h14v17H5zM9 4V2h6v2M8 12l3 3 5-6',quest:'M6 22V3M6 4h13l-3 4 3 4H6',coin:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M15 9c-3-2-7 1-3 3s0 5-3 3',
material:'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',packprop:'M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10',curve:'M4 20C4 10 20 14 20 4M4 20a2 2 0 100-4 2 2 0 000 4zM20 8a2 2 0 100-4 2 2 0 000 4z',tree:'M12 3a5 5 0 015 5c2 1 2 5-1 6H8C5 13 5 9 7 8a5 5 0 015-5zM12 14v7M8 21h8',
autotile:'M4 4h7v7H4zM13 13h7v7h-7zM14 4h6v6M10 20H4v-6',flag:'M5 22V3M5 4h13l-3 4 3 4H5',occluder:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3c5 4 5 14 0 18',unoccluder:'M12 3a9 9 0 100 18 9 9 0 000-18zM5 5l14 14',
clock:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2',
blank:'M6 3h9l4 4v14H6zM15 3v4h4',rpg:'M14 3h7v7L9 22l-7-7zM5 12l7 7',farm:'M12 21v-9M12 12C12 7 8 5 4 5c0 5 3 8 8 7M12 10c0-4 3-6 8-6 0 5-3 7-8 6',adventure:'M12 3a9 9 0 100 18 9 9 0 000-18zM15 9l-2 4-4 2 2-4z'};
export function icon(name:string,size=22):SVGSVGElement{
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,String(v));
  path.setAttribute('d',P[name]??P.blank);svg.append(path);return svg;
}
