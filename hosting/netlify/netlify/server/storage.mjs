import {eq} from 'drizzle-orm';
import {db} from '../../db/index.mjs';
import {academyConfig,bookings,allocations} from '../../db/schema.ts';
import {initialState,hydratePeople} from '../../public/booking-core.mjs';
// One locked configuration row serializes planning changes across server instances.
export async function withState(change){
 return db.transaction(async tx=>{
  const seed=initialState({demo:false});
  await tx.insert(academyConfig).values({id:1,revision:0,settings:seed.settings,media:{},audit:[]}).onConflictDoNothing();
  const [config]=await tx.select().from(academyConfig).where(eq(academyConfig.id,1)).for('update');
  const state=hydratePeople({version:1,revision:config.revision,settings:config.settings,media:config.media,audit:config.audit,bookings:(await tx.select().from(bookings)).map(x=>x.data),allocations:(await tx.select().from(allocations)).map(x=>x.data)});
  const result=await change(state);
  if(result?.mode==='server'){
   const next=result.state;
   await tx.update(academyConfig).set({revision:next.revision,settings:next.settings,media:next.media,audit:next.audit}).where(eq(academyConfig.id,1));
   // Rows remain individually queryable; only changed bookings are rewritten.
   for(const booking of next.bookings){
    const old=state.bookings.find(b=>b.id===booking.id);
    if(JSON.stringify(old)!==JSON.stringify(booking))await tx.insert(bookings).values({id:booking.id,data:booking}).onConflictDoUpdate({target:bookings.id,set:{data:booking}});
   }
   const oldSlots=new Map(state.allocations.map(a=>[a.id,a]));
   const nextIds=new Set(next.allocations.map(a=>a.id));
   for(const slot of state.allocations)if(!nextIds.has(slot.id))await tx.delete(allocations).where(eq(allocations.id,slot.id));
   for(const slot of next.allocations)if(JSON.stringify(oldSlots.get(slot.id))!==JSON.stringify(slot))await tx.insert(allocations).values({id:slot.id,bookingId:slot.bookingId,data:slot}).onConflictDoUpdate({target:allocations.id,set:{bookingId:slot.bookingId,data:slot}});
  }
  return result;
 });
}
