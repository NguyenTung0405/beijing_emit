// Presentation only: count NEW flights by ETOT. Never allocate quota or schedule CTOT.
export function problemSnapshot(s,minutes=0,resultPeriods=0){
  const whole=x=>Number.isSafeInteger(x) && x>=0;
  if(!s || !Number.isFinite(s.tau) || s.tau<=0 || !whole(s.start_hour) ||
     !whole(s.normal_capacity) || !whole(s.data_periods) || s.data_periods<1 || s.data_periods>48 ||
     !Array.isArray(s.capacities) || !s.capacities.length || s.capacities.length>48 || !s.capacities.every(whole) ||
     !Array.isArray(s.corridors) || !s.corridors.length || !s.corridors.every(c=>c && typeof c.id==='string' && whole(c.normal)) ||
     !Array.isArray(s.flights) || !s.flights.every(f=>f && Number.isFinite(f.etot) && f.etot>=0 && s.corridors.some(c=>c.id===f.corridor)))return null;
  const horizon=Math.max(s.data_periods,s.capacities.length,resultPeriods);
  const period=Math.min(horizon-1,Math.max(0,Math.floor((Number.isFinite(minutes)?minutes:0)/s.tau)));
  const start=period*s.tau,end=start+s.tau,reduced=period<s.capacities.length;
  const corridors=s.corridors.map(c=>({id:c.id,normal:c.normal,demand:s.flights.filter(f=>f.corridor===c.id && f.etot>=start && f.etot<end).length}));
  const demand=corridors.reduce((sum,c)=>sum+c.demand,0),capacity=reduced?s.capacities[period]:s.normal_capacity;
  return {period,horizon,start,end,reduced,normal:s.normal_capacity,demand,capacity,gap:demand-capacity,corridors,
          reductionEnd:s.capacities.length*s.tau,totalFlights:s.flights.length,scale:Math.max(1,s.normal_capacity,demand,capacity)};
}
