import { roomPaints, roomWalls, wallLength, wallPoint, type Room } from './room-model';

const ns='http://www.w3.org/2000/svg';
export function svg<T extends keyof SVGElementTagNameMap>(tag:T,attrs:Record<string,string|number>) {
  const node=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  return node;
}
type Point=[number,number];
type Gap={width:number;from:Point;to:Point};
function line(a:Point,b:Point,stroke:string,size:number,dash='none') {
  return svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke,'stroke-width':size,
    'stroke-dasharray':dash,'stroke-linecap':'butt','vector-effect':'non-scaling-stroke'});
}

export function drawRoomShell(plan:SVGSVGElement,room:Room,blocked:ReadonlySet<string>) {
  const shell=svg('g',{class:'plan-shell','pointer-events':'none'});
  const paint='#'+roomPaints[room.wallFinish??'plaster'].color.toString(16);
  for(const wall of roomWalls) {
    const openings=(room.openings??[]).filter(entry=>entry.wall===wall).sort((a,b)=>a.offset-b.offset);
    const section=(from:number,to:number)=>{
      if(from>=to)return;
      const a=wallPoint(room,wall,from), b=wallPoint(room,wall,to);
      shell.append(line(a,b,'var(--plan-ink)',5),line(a,b,paint,2));
    };
    let edge=0;
    for(const entry of openings) {
      section(edge,entry.offset);
      edge=entry.offset+entry.width;
      const part=svg('g',{'data-opening':entry.id,'data-kind':entry.kind,'data-wall':wall});
      if(entry.kind==='window') {
        part.append(line(wallPoint(room,wall,entry.offset),wallPoint(room,wall,edge),'var(--window-line)',3),
          line(wallPoint(room,wall,entry.offset,3),wallPoint(room,wall,edge,3),'var(--window-line)',1));
      } else {
        const h=entry.hinge==='start'?entry.offset:edge;
        const closed=wallPoint(room,wall,entry.hinge==='start'?edge:entry.offset);
        const origin=wallPoint(room,wall,h), open=wallPoint(room,wall,h,entry.width);
        const cross=(closed[0]-origin[0])*(open[1]-origin[1])-(closed[1]-origin[1])*(open[0]-origin[0]);
        const arc=`M ${closed.join(' ')} A ${entry.width} ${entry.width} 0 0 ${cross>0?1:0} ${open.join(' ')}`;
        const warning=blocked.has(entry.id);
        const color=warning?'var(--door-blocked)':'var(--door-line)';
        part.append(svg('path',{d:arc+` L ${origin.join(' ')} Z`,fill:color,opacity:.17}),
          svg('path',{d:arc,fill:'none',stroke:color,'stroke-width':1.4,'stroke-dasharray':'4 3','vector-effect':'non-scaling-stroke'}),
          line(origin,open,color,2),svg('circle',{cx:origin[0],cy:origin[1],r:2,fill:color}));
      }
      shell.append(part);
    }
    section(edge,wallLength(room,wall));
  }
  plan.append(shell);
}

export function drawRoomGaps(plan:SVGSVGElement,gaps:Gap[],target:number) {
  const layer=svg('g',{class:'plan-gaps','pointer-events':'none'});
  for(const gap of gaps.slice(0,5)) {
    const color=gap.width<target?'var(--door-blocked)':'var(--door-line)';
    layer.append(line(gap.from,gap.to,color,2,'3 2'));
    const label=svg('text',{x:(gap.from[0]+gap.to[0])/2,y:(gap.from[1]+gap.to[1])/2-3,'font-size':8,
      'text-anchor':'middle','font-weight':800,fill:color,stroke:'var(--floor-plan)','stroke-width':2,
      'stroke-linejoin':'round','paint-order':'stroke'});
    label.textContent=gap.width+' cm';
    layer.append(label);
  }
  plan.append(layer);
}
