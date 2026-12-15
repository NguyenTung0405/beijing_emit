// Presentation projections only. Quotas, CTOT, costs and ledgers come from Python.
import {flightVisualState} from '/playback.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=1)=>Number(x).toLocaleString('vi-VN',{maximumFractionDigits:d});
const colors=['#49d6bb','#79bdff','#d8acfa','#edabcf','#f4ba68','#93cc9b'];
export const stateLabel={future:'Chưa tới ETOT',waiting:'Chờ CTOT',moving:'Sắp tới CTOT',assigned:'Đã tới CTOT'};
const stateColor={future:'#9aaec0',waiting:'#f4ba68',moving:'#49d6bb',assigned:'#79bdff'};
export function periodFlights(result,scenario,time){
  const t=Math.min(result.periods.length-1,Math.floor(time/scenario.tau));
  return result.flights.filter(f=>f.etot<(t+1)*scenario.tau && f.ctot>=t*scenario.tau);
}
export function radarMarkup(s,r,p,time,selected,clock){
  const n=s.corridors.length,height=Math.max(290,n*126+44),cy=height/2,cx=825;
  const flights=periodFlights(r,s,time);
  let svg=`<svg viewBox="0 0 960 ${height}" role="img" aria-label="Sơ đồ lịch CTOT kỳ ${p.period+1}; tàu bay có mã chuyến; vị trí chỉ là minh họa"><defs><pattern id="radar-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#243c4c" stroke-width=".5"/></pattern></defs><rect width="960" height="${height}" fill="url(#radar-grid)"/><circle cx="${cx}" cy="${cy}" r="84" fill="#123344" stroke="#4d7789" stroke-dasharray="4 6"/><circle cx="${cx}" cy="${cy}" r="69" fill="#143e4c"/><text x="${cx}" y="${cy-17}" text-anchor="middle" class="sector-title">PHÂN KHU</text><text x="${cx}" y="${cy+19}" text-anchor="middle" class="sector-number">${p.capacity}</text><text x="${cx}" y="${cy+41}" text-anchor="middle" class="sector-subtitle">lượt năng lực / kỳ</text>`;
  s.corridors.forEach((c,i)=>{
    const y=36+i*126,pc=p.corridors.find(x=>x.id===c.id),col=colors[i%colors.length];
    const group=flights.filter(f=>f.corridor===c.id).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id));
    const first=group.slice(0,5);if(selected&&!first.some(f=>f.id===selected)){const f=group.find(f=>f.id===selected);if(f)first.splice(4,1,f);}
    svg+=`<rect x="16" y="${y-20}" width="685" height="112" rx="9" fill="#0d2231" stroke="#294858"/><text x="32" y="${y+2}" fill="${col}" class="lane-name">${esc(c.id)}</text><text x="32" y="${y+28}" fill="#e4f4fa" class="lane-quota">Quota ${pc.quota} lượt</text><text x="32" y="${y+51}" fill="#bdcddb" class="lane-spacing">Slot ${pc.slot_span==null?'đóng':fmt(pc.slot_span,2)+'′'}</text><text x="32" y="${y+70}" fill="#bdcddb" class="lane-spacing">MIT ${pc.mit==null?'đóng':'≥ '+fmt(pc.mit,2)+'′'}</text><path d="M175 ${y+29} H710 L${cx-77} ${cy}" fill="none" stroke="${col}" opacity=".36" stroke-dasharray="5 6"/>`;
    first.forEach((f,j)=>{
      const visual=flightVisualState(f,time),col=stateColor[visual.state],x=216+j*96+visual.progress*10,py=y+28;
      svg+=`<g class="plane ${selected===f.id?'flight-selected':''}" data-flight="${esc(f.id)}" role="button" tabindex="0" aria-label="${esc(f.id)}: ${stateLabel[visual.state]}, CTOT ${esc(clock(f.ctot))}, kỳ ${f.period+1}" transform="translate(${x},${py})"><title>${esc(f.id)} · ${stateLabel[visual.state]} · ETOT ${esc(clock(f.etot))} · CTOT ${esc(clock(f.ctot))} · chậm ${fmt(f.delay)} phút</title><rect x="-40" y="-39" width="82" height="89" rx="8" fill="${selected===f.id?'#1c4554':'#0b1c29'}" stroke="${selected===f.id?'#e6f9ff':col}" stroke-opacity=".65"/><text y="-18" text-anchor="middle" fill="#f2f8fc" class="plane-id">${esc(f.id)}</text><path d="M15 0L1 -4L-5 -13H-10L-6 -3H-15L-20 -7H-23L-20 0L-23 7H-20L-15 3H-6L-10 13H-5L1 4Z" fill="${col}"/><text y="29" text-anchor="middle" fill="${col}" class="plane-time">${esc(clock(f.ctot))}</text><text y="43" text-anchor="middle" fill="#b8cedc" class="plane-period">K${f.period+1}${f.period>p.period?' · dời kỳ':''}</text></g>`;
    });
    if(!group.length)svg+=`<text x="430" y="${y+35}" text-anchor="middle" fill="#a9c0ce" font-size="14">Không có chuyến cần theo dõi trong kỳ</text>`;
    if(group.length>first.length)svg+=`<text x="690" y="${y+85}" text-anchor="end" fill="${col}" font-size="12">+${group.length-first.length} chuyến trong danh sách liên kết</text>`;
  });
  return svg+'</svg>';
}
export function queueMarkup(s,r,p,time,selected,clock){
  const flights=periodFlights(r,s,time);
  return `<div class="queue-head"><b>Chuyến trong kỳ đang xét</b><span>${flights.length} chuyến</span></div><div class="flight-queue">${s.corridors.map(c=>{
    const fs=flights.filter(f=>f.corridor===c.id).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id));
    return fs.length?`<div class="queue-corridor">${esc(c.id)}</div>${fs.map(f=>{const state=flightVisualState(f,time).state;return `<button class="queue-flight ${selected===f.id?'flight-selected':''}" data-flight="${esc(f.id)}"><b>${esc(f.id)}</b><span class="flight-state ${state}">${stateLabel[state]}</span><span>${esc(clock(f.ctot))} · K${f.period+1}</span>${f.period>p.period?'<small>→ kỳ sau</small>':''}</button>`;}).join('')}`:'';
  }).join('')}</div><p class="caption">Mọi chuyến đều lấy từ lịch ${esc(r.name)} hiện hành. Bấm một mã chuyến để theo dõi hồ sơ và timeline.</p>`;
}
export function demandMarkup(s,r,time,clock){
  const ps=r.periods,w=Math.max(1000,ps.length*148),left=52,right=w-22,top=46,bottom=238,step=(right-left)/ps.length;
  const highest=Math.max(1,s.normal_capacity,...ps.flatMap((p,i)=>[p.demand,p.capacity,p.scheduled,p.backlog,ps[i-1]?.backlog||0])),max=Math.ceil(highest/4)*4;
  const y=v=>bottom-v/max*(bottom-top),selected=Math.min(ps.length-1,Math.floor(time/s.tau));
  let svg=`<svg class="chart-svg" viewBox="0 0 ${w} 300" style="min-width:${Math.min(w,ps.length*116)}px" role="img" aria-label="Nhu cầu, năng lực, CTOT và tồn đầu cuối kỳ từ sổ kỳ backend"><text x="${left}" y="17">SỐ CHUYẾN · KỲ ${selected+1} ĐANG CHỌN</text>`;
  ps.forEach((p,i)=>{const x=left+i*step,reduced=i<s.capacities.length;svg+=`<rect data-chart-period="${i}" role="button" tabindex="0" aria-label="Xem kỳ ${i+1}" x="${x+2}" y="26" width="${step-4}" height="${bottom-26}" rx="5" fill="${reduced?'#342b25':'#15342f'}" opacity="${i===selected?1:.57}" stroke="${i===selected?'#86dfd1':'#284451'}"/><text x="${x+step/2}" y="41" text-anchor="middle">${reduced?'Suy giảm':'Phục hồi'}</text>`;});
  for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);svg+=`<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}" stroke="#335060" stroke-dasharray="3 5"/><text x="${left-8}" y="${yy+4}" text-anchor="end">${fmt(v,1)}</text>`;}
  const bw=Math.min(48,step*.19);
  ps.forEach((p,i)=>{const center=left+step*(i+.5);[['demand','#b5cde2','Nhu cầu mới'],['capacity','#588bb1','Năng lực'],['scheduled','#42cdb7','CTOT']].forEach(([key,color,label],j)=>{const x=center+(j-1.5)*bw,yy=y(p[key]);svg+=`<rect data-chart-period="${i}" role="button" tabindex="0" aria-label="Kỳ ${i+1}: ${label} ${p[key]}" x="${x}" y="${yy}" width="${bw-4}" height="${bottom-yy}" rx="3" fill="${color}"><title>${label} kỳ ${i+1}: ${p[key]}</title></rect><text x="${x+(bw-4)/2}" y="${Math.max(57,yy-6)}" text-anchor="middle" fill="${color}">${p[key]}</text>`;});svg+=`<text x="${center}" y="264" text-anchor="middle">Kỳ ${i+1}</text><text x="${center}" y="283" text-anchor="middle">${esc(clock(i*s.tau))}</text>`;});
  svg+=`<line x1="${left}" x2="${right}" y1="${y(s.normal_capacity)}" y2="${y(s.normal_capacity)}" stroke="#9bb9f1" stroke-width="1.7" stroke-dasharray="7 5"/>`;
  for(const [color,key,label] of [['#c5a1ed','in','Tồn đầu kỳ'],['#f4ba68','out','Tồn cuối kỳ']]){
    const vals=ps.map((p,i)=>key==='in'?(ps[i-1]?.backlog||0):p.backlog),points=vals.map((v,i)=>`${left+step*(i+.5)},${y(v)}`).join(' ');
    svg+=`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5" ${key==='in'?'stroke-dasharray="5 5"':''}/>`;
    vals.forEach((v,i)=>svg+=`<circle cx="${left+step*(i+.5)}" cy="${y(v)}" r="4" fill="${color}"><title>${label} ${i+1}: ${v} chuyến</title></circle>`);
  }
  return `<div class="chart-legend"><span style="--legend:#b5cde2">Nhu cầu mới</span><span style="--legend:#588bb1">Năng lực áp dụng</span><span style="--legend:#42cdb7">CTOT trong kỳ</span><span style="--legend:#c5a1ed">Tồn đầu kỳ ┄</span><span style="--legend:#f4ba68">Tồn cuối kỳ ─</span><span style="--legend:#9bb9f1">Năng lực bình thường ${s.normal_capacity} ┄</span></div><div class="chart-scroll">${svg}</svg></div><div class="period-buttons" role="group" aria-label="Chọn kỳ trên đồ thị">${ps.map((p,i)=>`<button data-chart-period="${i}" class="${selected===i?'active':''}">K${i+1} · ${clock(i*s.tau)}</button>`).join('')}</div><p class="caption">Cột: chuyến/kỳ. Đường tồn: số chuyến tại đầu/cuối kỳ, từ lịch CTOT; không thay bằng chênh lệch nhu cầu − năng lực. Chọn kỳ để đồng bộ sơ đồ và thông số.</p>`;
}
