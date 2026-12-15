// View-only time and position projections. CTOT is always supplied by Python.
export function advanceMinutes(time,elapsedMs,speed,end){
  return Math.min(end,Math.max(0,time+Math.max(0,elapsedMs)*speed/60000));
}
export function flightVisualState(f,time){
  if(time<f.etot)return {state:'future',progress:0};
  if(time>=f.ctot)return {state:'assigned',progress:1};
  const start=Math.max(f.etot,f.ctot-6);
  return time<=start?{state:'waiting',progress:0}:{state:'moving',progress:(time-start)/(f.ctot-start)};
}
