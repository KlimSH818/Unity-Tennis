import {initialState,applyOperation,publicState,today} from './booking-core.mjs';

import {demoNames,demoStaff} from './planning-operations.mjs';
export function exampleState(template={}) {
  const state=applyOperation(initialState({demo:false}),{type:'seedDemo',date:today()}).state;
  const asList=(value,fallback)=>Array.isArray(value)?value:typeof value==='string'?value.split('|'):fallback;
  const players=asList(template.players,demoNames),coaches=asList(template.coaches,demoStaff);
  state.bookings.flatMap(b=>b.roster).forEach((p,i)=>{p.name=players[i]||p.name;});
  for (const [i,name] of coaches.entries()) {
    const coach=state.settings.coaches.find(item=>item.id==='demo-coach-'+i);
    if (coach) coach.name='DEMO · '+name;
  }
  return state;
}
export function splitSnapshot(state) {
  const value=JSON.stringify(state), chunks=[];
  for (let start=0;start<value.length;) {
    let end=Math.min(start+160000,value.length);
    const code=value.charCodeAt(end-1);
    if (end<value.length && code>=0xd800 && code<=0xdbff) end--;
    chunks.push(value.slice(start,end));start=end;
  }
  return chunks;
}
export function bookingReference(id) {return 'UT-'+id.slice(3).replaceAll('-','').slice(0,12).toUpperCase();}
export function publicPlan(state) { return publicState(state); }
export function applyInboxBooking(state,fields,id) {
  const result=applyOperation(state,{type:'create',booking:{...fields,requestId:id,demo:false}});
  if (result.state.revision!==state.revision) {
    result.result.booking.reference=bookingReference(id);
    result.state.audit[0].target=result.result.booking.reference;
  }
  return result;
}
