export function resumePlan(steps, completedIds) {
 if(!Array.isArray(steps)||!Array.isArray(completedIds)) throw new TypeError('invalid checkpoint');
 const ids=new Set(); const done=new Set(completedIds);
 for(const s of steps){if(typeof s.id!=='string'||ids.has(s.id)) throw new Error('invalid step id');ids.add(s.id);}
 if(completedIds.some(id=>!ids.has(id))) throw new Error('unknown checkpoint');
 return steps.filter(s=>!done.has(s.id)).map(s=>({...s,requiresReview:s.mutates!==false}));
}
