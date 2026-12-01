// Translate a touch drag into the planner's ordinary drag events. Taps remain
// native button clicks. Both input methods use the same drop action and checks.
export function enableTouchDrag(surface) {
  let gesture = null, frame = 0, suppressClick = false;
  function send(target, type, x, y) {
    const event = new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y});
    Object.defineProperty(event,'dataTransfer',{value:gesture.transfer});
    target.dispatchEvent(event);
  }
  function finish(cancelled) {
    if (!gesture) return;
    const {source, active, x, y} = gesture;
    if (active) {
      const target = document.elementFromPoint(x,y);
      if (!cancelled && target && surface.contains(target)) send(target,'drop',x,y);
      send(source,'dragend',x,y);
      suppressClick = true;
    }
    cancelAnimationFrame(frame);
    gesture = null;
  }
  function hover() {
    if (!gesture?.active) return;
    const {x,y} = gesture;
    const target = document.elementFromPoint(x,y);
    if (target !== gesture.target) {
      if (gesture.target) {
        const event = new MouseEvent('dragleave',{bubbles:true,relatedTarget:target});
        gesture.target.dispatchEvent(event);
      }
      gesture.target = target;
    }
    if (target && surface.contains(target)) send(target,'dragover',x,y);
  }
  function scrollEdges() {
    if (!gesture?.active) return;
    const grid = surface.querySelector('.day-matrix-wrap,.court-calendar-scroll,.calendar-week');
    const {x,y} = gesture;
    if (grid) {
      const r = grid.getBoundingClientRect();
      if (x>=r.left && x<=r.right && y>=r.top && y<=r.bottom) {
        const dx = x<r.left+32 ? -10 : x>r.right-32 ? 10 : 0;
        const dy = y<r.top+32 ? -8 : y>r.bottom-32 ? 8 : 0;
        if (dx||dy) {grid.scrollBy(dx,dy);hover();}
      }
    }
    frame = requestAnimationFrame(scrollEdges);
  }
  surface.addEventListener('pointerdown',event=>{
    if (event.pointerType!=='touch' || !event.isPrimary) return;
    const source = event.target.closest('[draggable="true"]');
    if (!source) return;
    // Blank card space stays available for ordinary scrolling.
    if (!source.matches('button')) return;
    suppressClick = false;
    const values = new Map();
    const transfer = {effectAllowed:'move',dropEffect:'move',get types(){return [...values.keys()];},
      setData:(type,value)=>values.set(type,value),getData:type=>values.get(type)||'',setDragImage(){}};
    gesture = {id:event.pointerId,source,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,active:false,transfer};
  });
  surface.addEventListener('pointermove',event=>{
    if (!gesture || event.pointerId!==gesture.id) return;
    gesture.x=event.clientX;
    gesture.y=event.clientY;
    if (!gesture.active) {
      if (Math.hypot(gesture.x-gesture.startX,gesture.y-gesture.startY)<8) return;
      gesture.active=true;
      gesture.source.setPointerCapture(event.pointerId);
      send(gesture.source,'dragstart',gesture.startX,gesture.startY);
      frame=requestAnimationFrame(scrollEdges);
    }
    event.preventDefault();
    hover();
  });
  surface.addEventListener('pointerup',event=>{
    if (!gesture || event.pointerId!==gesture.id) return;
    gesture.x=event.clientX;gesture.y=event.clientY;
    if (gesture.active) event.preventDefault();
    finish(false);
  });
  surface.addEventListener('pointercancel',()=>finish(true));
  surface.addEventListener('lostpointercapture',event=>{if(gesture?.active && event.pointerId===gesture.id)finish(true);});
  surface.addEventListener('dragstart',event=>{
    if (event.isTrusted && gesture?.active) event.preventDefault();
    else if (event.isTrusted) gesture=null;
  },true);
  surface.addEventListener('click',event=>{
    if (suppressClick) {event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}
  },true);
}
