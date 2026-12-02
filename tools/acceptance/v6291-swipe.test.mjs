import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = source.indexOf("function useNavigationSwipe("), end = source.indexOf("\nfunction App(){", start);
assert.ok(start > 0 && end > start);
function harness(direction = "right") {
  let now = 100, calls = 0, captured = 0, released = 0;
  const listeners = new Map();
  const context = { useRef:value=>({current:value}), useEffect:effect=>effect(), performance:{now:()=>now}, matchMedia:()=>({matches:true}),
    window:{addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener(){},getSelection:()=>({isCollapsed:true})} };
  vm.createContext(context);vm.runInContext(source.slice(start,end),context);
  const node = {setPointerCapture(){captured++;},releasePointerCapture(){released++;}};
  const handlers=context.useNavigationSwipe(direction,()=>{calls++;},{button:true,allScreens:true});
  const event=(x,y=100,extra={})=>({pointerType:"touch",isPrimary:true,pointerId:7,clientX:x,clientY:y,currentTarget:node,target:{closest:()=>node},...extra});
  return {handlers,event,listeners,tick:value=>{now+=value;},get calls(){return calls;},get captured(){return captured;},get released(){return released;}};
}
test("Fast touch captures immediately and avoids a second toggle from its synthetic click",()=>{
  const h=harness();h.handlers.onPointerDown(h.event(40));assert.equal(h.captured,1);
  h.tick(35);h.handlers.onPointerMove(h.event(125));h.handlers.onPointerUp(h.event(125));assert.equal(h.calls,1);
  let stopped=0;h.handlers.onClickCapture({detail:1,preventDefault(){stopped++;},stopPropagation(){stopped++;}});assert.equal(stopped,2);
});
test("Vertical scrolling releases capture without opening navigation",()=>{
  const h=harness();h.handlers.onPointerDown(h.event(40));h.handlers.onPointerMove(h.event(42,135));h.handlers.onPointerUp(h.event(130,140));
  assert.equal(h.calls,0);assert.equal(h.released,1);
});
test("Edge, multi-touch, cancelled and unrelated pointers cannot toggle navigation",()=>{
  const h=harness();h.handlers.onPointerDown(h.event(10));h.handlers.onPointerMove(h.event(100));h.handlers.onPointerUp(h.event(100));
  h.handlers.onPointerDown(h.event(40));h.listeners.get("touchstart")({touches:[{},{}]});h.handlers.onPointerUp(h.event(140));
  h.handlers.onPointerDown(h.event(40));h.handlers.onPointerCancel();h.handlers.onPointerUp(h.event(140));
  h.handlers.onPointerDown(h.event(40));h.handlers.onPointerMove(h.event(140,100,{pointerId:8}));h.handlers.onPointerUp(h.event(140,100,{pointerId:8}));assert.equal(h.calls,0);
});
test("Wrong direction, short distance and slow drags are ignored; deliberate closing works",()=>{
  for(const [distance,elapsed] of [[-100,100],[30,100],[100,1200]]){const h=harness();h.handlers.onPointerDown(h.event(150));h.tick(elapsed);h.handlers.onPointerMove(h.event(150+distance));h.handlers.onPointerUp(h.event(150+distance));assert.equal(h.calls,0);}
  const h=harness("left");h.handlers.onPointerDown(h.event(180));h.handlers.onPointerMove(h.event(80));h.handlers.onPointerUp(h.event(80));assert.equal(h.calls,1);
});
test("Keyboard activation remains available after a touch gesture",()=>{
  const h=harness();h.handlers.onPointerDown(h.event(40));h.handlers.onPointerMove(h.event(140));h.handlers.onPointerUp(h.event(140));
  h.handlers.onClickCapture({detail:0,preventDefault(){assert.fail("Keyboard activation prevented");},stopPropagation(){assert.fail("Keyboard event swallowed");}});
});
