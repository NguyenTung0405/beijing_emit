// Presentation projections only. Quotas, CTOT, costs and ledgers come from Python.
import {flightVisualState} from '/playback.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=1)=>Number(x).toLocaleString('vi-VN',{maximumFractionDigits:d});
export const corridorColors=['#49d6bb','#79bdff','#d8acfa','#edabcf','#f4ba68','#93cc9b'];
export const stateLabel={future:'Chưa tới ETOT',waiting:'Chờ CTOT',moving:'Sắp tới CTOT',assigned:'Đã tới CTOT'};
const stateColor={future:'#9aaec0',waiting:'#f4ba68',moving:'#49d6bb',assigned:'#79bdff'};
export function periodFlights(result,scenario,time){
  const t=Math.min(result.periods.length-1,Math.floor(time/scenario.tau));
  return result.flights.filter(f=>f.etot<(t+1)*scenario.tau && f.ctot>=t*scenario.tau);
}
// Positions illustrate the existing six-minute CTOT window, never a physical trajectory.
function lanePoint(lane,u){
  const v=1-u,[a,b,c,d]=lane.points;
  const x=v*v*v*a.x+3*v*v*u*b.x+3*v*u*u*c.x+u*u*u*d.x;
  const y=v*v*v*a.y+3*v*v*u*b.y+3*v*u*u*c.y+u*u*u*d.y;
  const dx=3*v*v*(b.x-a.x)+6*v*u*(c.x-b.x)+3*u*u*(d.x-c.x);
  const dy=3*v*v*(b.y-a.y)+6*v*u*(c.y-b.y)+3*u*u*(d.y-c.y);
  return {x,y,angle:Math.atan2(dy,dx)*180/Math.PI};
}
export function radarFrame(s,r,p,time,selected){
  const n=s.corridors.length,width=960,height=n<=2?420:Math.max(490,n>4?n*90:490);
  const cx=n<=2?720:480,cy=height/2,radius=n<=2?82:92;
  const current=periodFlights(r,s,time),planes=[];
  const lanes=s.corridors.map((c,i)=>{
    const pc=p.corridors.find(q=>q.id===c.id),color=corridorColors[i%corridorColors.length];
    let points,labelX,labelY,anchor;
    if(n<=2){
      const direction=n===1?0:i===0?-1:1;
      const startY=cy+direction*140,gateY=cy+direction*43;
      const gateX=cx-Math.sqrt(radius*radius-Math.pow(gateY-cy,2));
      points=[{x:210,y:startY},{x:395,y:startY},{x:560,y:gateY},{x:gateX,y:gateY}];
      labelX=30;labelY=startY-24;anchor='start';
    }else{
      const degrees=n===3?[-150,-30,90][i]:n===4?[-150,-30,30,150][i]:-150+i*360/n;
      const angle=degrees*Math.PI/180,ux=Math.cos(angle),uy=Math.sin(angle);
      const start={x:cx+355*ux,y:cy+(height/2-65)*uy},end={x:cx+radius*ux,y:cy+radius*uy};
      points=[start,{x:start.x+(end.x-start.x)*.32,y:start.y+(end.y-start.y)*.32},{x:start.x+(end.x-start.x)*.68,y:start.y+(end.y-start.y)*.68},end];
      labelX=start.x+(ux<0?-22:22);labelY=start.y-37;anchor=ux<0?'end':'start';
    }
    const lane={id:c.id,color,pc,points,labelX,labelY,anchor};
    const fs=current.filter(f=>f.corridor===c.id).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id));
    const pending=fs.filter(f=>f.ctot>time),limit=n<=2?4:3;
    // Use the same future CTOT order across period boundaries, including a
    // selected flight whose ETOT is later than the period currently displayed.
    const orderedPending=r.flights.filter(f=>f.corridor===c.id&&f.ctot>time).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id));
    const shown=pending.slice(0,limit);
    const recent=fs.filter(f=>f.ctot<=time&&time-f.ctot<=2).at(-1);
    if(recent)shown.push(recent);
    const chosen=r.flights.find(f=>f.id===selected&&f.corridor===c.id);
    if(chosen&&!shown.some(f=>f.id===chosen.id))shown.push(chosen);
    for(const f of shown){
      const visual=flightVisualState(f,time),rank=Math.min(limit-1,Math.max(0,orderedPending.findIndex(q=>q.id===f.id)));
      const hold=n<=2?.45-rank*.14:.56-rank*.24;
      const u=hold+(1-hold)*visual.progress,pose=lanePoint(lane,u);
      planes.push({id:f.id,flight:f,...visual,...pose,color:stateColor[visual.state],selected:selected===f.id,
        opacity:visual.state==='assigned'&&selected!==f.id?Math.max(.2,1-(time-f.ctot)/2):visual.state==='future'?.58:1});
    }
    lane.hidden=Math.max(0,fs.length-shown.filter(f=>fs.some(q=>q.id===f.id)).length);
    return lane;
  });
  const completed=r.flights.filter(f=>f.period===p.period&&f.ctot<=time).length,circumference=2*Math.PI*radius;
  return {width,height,cx,cy,radius,circumference,completed,capacity:p.capacity,lanes,planes};
}
export function radarMarkup(s,r,p,time,selected,clock){
  const v=radarFrame(s,r,p,time,selected),served=v.circumference*Math.min(1,v.completed/Math.max(1,v.capacity));
  let svg=`<svg class="kinetic-radar" viewBox="0 0 ${v.width} ${v.height}" role="img" aria-label="Lịch CTOT kỳ ${p.period+1}; vị trí tàu bay là minh họa thời gian, không phải quỹ đạo"><defs><pattern id="radar-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#244050" stroke-width=".5"/></pattern><radialGradient id="radar-glow"><stop stop-color="#214e59" stop-opacity=".45"/><stop offset="1" stop-color="#102a39" stop-opacity="0"/></radialGradient></defs><rect width="960" height="${v.height}" fill="url(#radar-grid)"/><circle cx="${v.cx}" cy="${v.cy}" r="${v.radius+110}" fill="url(#radar-glow)"/><circle cx="${v.cx}" cy="${v.cy}" r="${v.radius+18}" fill="none" stroke="#314f5e" stroke-dasharray="2 9"/><circle cx="${v.cx}" cy="${v.cy}" r="${v.radius}" fill="#12313e" stroke="#294f5a" stroke-width="5"/><circle data-radar-ring cx="${v.cx}" cy="${v.cy}" r="${v.radius}" fill="none" stroke="#49d6bb" stroke-width="5" stroke-linecap="round" stroke-dasharray="${served} ${v.circumference}" transform="rotate(-90 ${v.cx} ${v.cy})"/><text x="${v.cx}" y="${v.cy-31}" text-anchor="middle" class="sector-title">CTOT ĐÃ TỚI</text><text data-radar-count x="${v.cx}" y="${v.cy+12}" text-anchor="middle" class="sector-number">${v.completed}</text><text x="${v.cx}" y="${v.cy+38}" text-anchor="middle" class="sector-subtitle">/ ${v.capacity} lượt năng lực</text>`;
  for(const lane of v.lanes){
    const [a,b,c,d]=lane.points,pc=lane.pc;
    svg+=`<path class="radar-route" d="M${a.x} ${a.y}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}" fill="none" stroke="${lane.color}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 7"/><circle cx="${d.x}" cy="${d.y}" r="5" fill="#0c2230" stroke="${lane.color}" stroke-width="2"/><text x="${lane.labelX}" y="${lane.labelY}" text-anchor="${lane.anchor}" fill="${lane.color}" class="lane-name">${esc(lane.id)}</text><text x="${lane.labelX}" y="${lane.labelY+24}" text-anchor="${lane.anchor}" class="lane-quota" fill="#e4f4fa">Quota ${pc.quota}</text><text x="${lane.labelX}" y="${lane.labelY+45}" text-anchor="${lane.anchor}" class="lane-spacing" fill="#a9c4d0">Slot ${pc.slot_span==null?'đóng':fmt(pc.slot_span,2)+'′'} · MIT ${pc.mit==null?'đóng':'≥ '+fmt(pc.mit,2)+'′'}</text>`;
    if(lane.hidden)svg+=`<text x="${lane.labelX}" y="${lane.labelY+65}" text-anchor="${lane.anchor}" class="radar-more" fill="#789aaa">+${lane.hidden} trong danh sách</text>`;
  }
  for(const pose of v.planes){
    const f=pose.flight;
    svg+=`<g class="plane kinetic-plane ${pose.selected?'flight-selected':''}" data-flight="${esc(f.id)}" data-radar-flight="${esc(f.id)}" data-state="${pose.state}" data-progress="${pose.progress}" transform="translate(${pose.x},${pose.y})" style="opacity:${pose.opacity}" role="button" tabindex="0" aria-label="${esc(f.id)}: ${stateLabel[pose.state]}, CTOT ${esc(clock(f.ctot))}"><title>${esc(f.id)} · ETOT ${esc(clock(f.etot))} · CTOT ${esc(clock(f.ctot))} · chậm ${fmt(f.delay)} phút</title><circle class="plane-halo" r="24" fill="#0c2230" fill-opacity=".8" stroke="${pose.selected?'#e8fcff':pose.color}" stroke-opacity="${pose.selected?1:.25}"/><text y="-32" text-anchor="middle" class="plane-id">${esc(f.id)}</text><path data-plane-icon d="M18 0L2 -5L-6 -16H-11L-6 -4H-17L-22 -9H-25L-21 0L-25 9H-22L-17 4H-6L-11 16H-6L2 5Z" fill="${pose.color}" transform="rotate(${pose.angle})"/><text y="42" text-anchor="middle" class="plane-time">${esc(clock(f.ctot))}</text><text y="57" text-anchor="middle" class="plane-period">K${f.period+1}${f.period>p.period?' · dời kỳ':''}</text></g>`;
  }
  return svg+'</svg>';
}

export function queueMarkup(s,r,p,time,selected,clock){
  const flights=periodFlights(r,s,time);
  return `<div class="queue-head"><b>Danh sách</b><span>${flights.length} chuyến</span></div><div class="flight-queue">${s.corridors.map(c=>{
    const fs=flights.filter(f=>f.corridor===c.id).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id));
    return fs.length?`<div class="queue-corridor">${esc(c.id)}</div>${fs.map(f=>{const state=flightVisualState(f,time).state;return `<button class="queue-flight ${selected===f.id?'flight-selected':''}" data-flight="${esc(f.id)}"><b>${esc(f.id)}</b><span class="flight-state ${state}">${stateLabel[state]}</span><span>${esc(clock(f.ctot))} · K${f.period+1}</span>${f.period>p.period?'<small>→ kỳ sau</small>':''}</button>`;}).join('')}`:'';
  }).join('')}</div>`;
}
// Drop-in replacement for demandMarkup and its view-only projection helpers.
// Existing simulation-view.js already supplies esc and fmt.
export function demandChartProjection(s,r,time=0,selectedFlight=null){
  const periods=r.periods||[],count=periods.length;
  const width=Math.max(960,count*112+76),left=52,right=width-24,top=48,bottom=246;
  const step=count?(right-left)/count:0;
  const backlogIn=periods.map((p,i)=>p.backlog_in??periods[i-1]?.backlog??0);
  const highest=Math.max(1,s.normal_capacity,...periods.flatMap((p,i)=>[p.demand,p.capacity,p.scheduled,p.backlog,backlogIn[i]]));
  const unit=Math.pow(10,Math.floor(Math.log10(highest))),tick=Math.max(1,Math.ceil(highest/unit/4)*unit);
  const maximum=Math.ceil(highest/tick)*tick;
  const y=value=>bottom-value/maximum*(bottom-top);
  const end=count*s.tau,minute=Math.max(0,Math.min(end,Number(time)||0));
  const selected=count?Math.min(count-1,Math.floor(minute/s.tau)):-1;
  const x=value=>left+(end?Math.max(0,Math.min(end,value))/end:0)*(right-left);
  const rows=periods.map((p,i)=>({index:i,period:p.period,demand:p.demand,capacity:p.capacity,scheduled:p.scheduled,backlog:p.backlog,backlogIn:backlogIn[i],start:i*s.tau,end:(i+1)*s.tau,left:left+i*step,center:left+(i+.5)*step}));
  const flight=selectedFlight?(r.flights||[]).find(f=>f.id===selectedFlight):null;
  return {rows,width,left,right,top,bottom,step,maximum,tick,y,x,selected,minute,clockX:x(minute),flight};
}
export function demandMarkup(s,r,time,clock,options={}){
  const c=demandChartProjection(s,r,time,options.selectedFlight),ps=c.rows;
  if(!ps.length)return '<div class="chart-empty">Chưa có sổ kỳ để hiển thị.</div>';
  const series=[['demand','#a9c7e3','Nhu cầu mới'],['scheduled','#49d6bb','Lượt CTOT'],['capacity','#e4edf5','Năng lực'],['backlogIn','#c5a1ed','Tồn đầu kỳ'],['backlog','#f4ba68','Tồn cuối kỳ']];
  const visible=new Set(options.visibleSeries||series.map(([key])=>key));
  const hidden=key=>visible.has(key)?'':' hidden';
  const current=ps[c.selected],height=c.flight?338:300;
  let svg=`<svg class="chart-svg interactive-chart" viewBox="0 0 ${c.width} ${height}" style="min-width:${Math.min(c.width,ps.length*100+76)}px" role="img" aria-label="Nhu cầu mới, lượt CTOT và tồn cuối kỳ từ lịch Python; đường bậc là năng lực áp dụng"><text x="${c.left}" y="17" class="chart-unit">CHUYẾN</text>`;
  // Period bands carry the seek controls. They never alter the schedule.
  ps.forEach(p=>{
    const reduced=p.index<(s.capacities||[]).length;
    svg+=`<rect class="chart-period ${p.index===c.selected?'is-current':''}" data-chart-period="${p.index}" role="button" tabindex="0" aria-label="Xem kỳ ${p.index+1}, ${esc(clock(p.start))}" aria-pressed="${p.index===c.selected}" x="${p.left+1}" y="26" width="${c.step-2}" height="${c.bottom-26}" rx="5" fill="${p.index===c.selected?(reduced?'#3a332d':'#193e48'):(reduced?'#2c2926':'#102532')}" stroke="${p.index===c.selected?'#4e9a9b':'#1e3948'}"/><text x="${p.center}" y="41" text-anchor="middle" class="chart-phase" pointer-events="none">${reduced?'Suy giảm':'Phục hồi'}</text>`;
  });
  for(let v=0;v<=c.maximum;v+=c.tick){const yy=c.y(v);svg+=`<line x1="${c.left}" x2="${c.right}" y1="${yy}" y2="${yy}" stroke="#294554" stroke-dasharray="3 6" pointer-events="none"/><text x="${c.left-10}" y="${yy+4}" text-anchor="end">${fmt(v,0)}</text>`;}
  const bw=Math.min(38,c.step*.21),gap=Math.min(7,c.step*.035);
  for(const [key,color,label] of series.slice(0,2)){
    svg+=`<g data-chart-layer="${key}"${hidden(key)}>`;
    ps.forEach(p=>{
      const x=p.center+(key==='demand'?-bw-gap/2:gap/2),yy=c.y(p[key]);
      svg+=`<rect class="chart-bar chart-${key}" data-chart-period="${p.index}" role="button" tabindex="0" aria-label="Kỳ ${p.index+1}: ${label} ${p[key]}" x="${x}" y="${yy}" width="${bw}" height="${c.bottom-yy}" rx="3" fill="${color}" opacity="${p.index===c.selected?1:.76}"><title>${label} · K${p.index+1}: ${p[key]}</title></rect><text class="chart-value" x="${x+bw/2}" y="${Math.max(c.top+12,yy-8)}" text-anchor="middle" style="fill:${color}">${p[key]}</text>`;
    });
    svg+='</g>';
  }
  // The capacity line is a reference, never a third count of served flights.
  const capacityPath=ps.map((p,i)=>`${i?'L':'M'}${p.left},${c.y(p.capacity)}H${p.left+c.step}`).join('');
  svg+=`<g data-chart-layer="capacity"${hidden('capacity')} pointer-events="none"><line x1="${c.left}" x2="${c.right}" y1="${c.y(s.normal_capacity)}" y2="${c.y(s.normal_capacity)}" stroke="#d0deed" stroke-opacity=".4" stroke-dasharray="5 6"/><path d="${capacityPath}" fill="none" stroke="#e4edf5" stroke-width="2.5" stroke-linejoin="round"/><text x="${c.right-5}" y="${Math.max(39,c.y(s.normal_capacity)-8)}" text-anchor="end" class="chart-reference">Bình thường ${s.normal_capacity}</text></g>`;
  const backlogInPoints=ps.map(p=>`${p.center},${c.y(p.backlogIn)}`).join(' ');
  svg+=`<g data-chart-layer="backlogIn"${hidden('backlogIn')}><polyline points="${backlogInPoints}" fill="none" stroke="#c5a1ed" stroke-width="2" stroke-dasharray="5 6" stroke-linejoin="round" pointer-events="none"/>`;
  ps.forEach(p=>svg+=`<circle data-chart-period="${p.index}" role="button" tabindex="0" aria-label="Kỳ ${p.index+1}: tồn đầu kỳ ${p.backlogIn} chuyến" cx="${p.center}" cy="${c.y(p.backlogIn)}" r="3" fill="#172b39" stroke="#c5a1ed" stroke-width="2"><title>Tồn đầu K${p.index+1}: ${p.backlogIn} chuyến</title></circle>`);
  svg+='</g>';
  const backlogPoints=ps.map(p=>`${p.center},${c.y(p.backlog)}`).join(' ');
  svg+=`<g data-chart-layer="backlog"${hidden('backlog')}><polyline points="${backlogPoints}" fill="none" stroke="#f4ba68" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>`;
  ps.forEach(p=>{const yy=c.y(p.backlog);svg+=`<circle data-chart-period="${p.index}" role="button" tabindex="0" aria-label="Kỳ ${p.index+1}: tồn cuối kỳ ${p.backlog} chuyến" cx="${p.center}" cy="${yy}" r="${p.index===c.selected?6:4}" fill="#f4ba68" stroke="#132b38" stroke-width="2"><title>Tồn cuối K${p.index+1}: ${p.backlog} chuyến</title></circle>${p.backlog>0?`<text class="chart-backlog-value" x="${p.center}" y="${Math.max(c.top+14,yy-11)}" text-anchor="middle" style="fill:#ffd28f">${p.backlog}</text>`:''}`;});
  svg+='</g>';
  ps.forEach(p=>svg+=`<text x="${p.center}" y="269" text-anchor="middle" class="${p.index===c.selected?'chart-period-label is-current':'chart-period-label'}">K${p.index+1}</text><text x="${p.center}" y="287" text-anchor="middle">${esc(clock(p.start))}</text>`);
  svg+=`<g data-chart-clock transform="translate(${c.clockX},0)" pointer-events="none" aria-hidden="true"><path d="M-5 28H5L0 35Z" fill="#e9fcf7"/><line y1="37" y2="${c.bottom+2}" stroke="#d6fff1" stroke-opacity=".8" stroke-width="1.5" stroke-dasharray="3 4"/></g>`;
  if(c.flight){
    const f=c.flight,etotX=c.x(f.etot),ctotX=c.x(f.ctot),mid=(etotX+ctotX)/2;
    // The selected flight uses its exact backend ETOT/CTOT on the same time axis.
    svg+=`<g class="chart-selected-flight"><line x1="${c.left}" x2="${c.right}" y1="318" y2="318" stroke="#294655"/><line x1="${etotX}" x2="${ctotX}" y1="318" y2="318" stroke="#f4ba68" stroke-width="4"/><circle cx="${etotX}" cy="318" r="4" fill="#a9c7e3"/><circle cx="${ctotX}" cy="318" r="5" fill="#49d6bb"/><text x="${Math.max(c.left+90,Math.min(c.right-90,mid))}" y="310" text-anchor="middle" style="fill:#e4f5f7">${esc(f.id)} · ${esc(clock(f.etot))} → ${esc(clock(f.ctot))}</text><title>${esc(f.id)} · ETOT ${esc(clock(f.etot))} · CTOT ${esc(clock(f.ctot))} · chậm ${fmt(f.delay,2)} phút</title></g>`;
  }
  svg+='</svg>';
  return `<div class="chart-toolbar"><div class="chart-legend" role="group" aria-label="Ẩn hiện dữ liệu trên đồ thị">${series.map(([key,color,label])=>`<button type="button" data-chart-series="${key}" aria-pressed="${visible.has(key)}" class="${visible.has(key)?'active':''}" style="--legend:${color}">${label}</button>`).join('')}</div><div class="chart-current-summary"><b>K${current.index+1}</b><span style="--legend:#a9c7e3">Mới <strong>${current.demand}</strong></span><span style="--legend:#49d6bb">CTOT <strong>${current.scheduled}</strong></span><span style="--legend:#f4ba68">Tồn <strong>${current.backlog}</strong></span></div></div><div class="chart-scroll">${svg}</div><div class="period-buttons" role="group" aria-label="Chọn kỳ trên đồ thị">${ps.map(p=>`<button data-chart-period="${p.index}" class="${c.selected===p.index?'active':''}" aria-pressed="${c.selected===p.index}">K${p.index+1} · ${esc(clock(p.start))}</button>`).join('')}</div>`;
}
