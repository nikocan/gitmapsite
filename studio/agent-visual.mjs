// Mount only in a trusted static preview DOM. Do not use on arbitrary executable
// project HTML or treat selection as authorization to edit, save or publish.
export function mountVisualPicker({root,manifest,onSelect}){
  if(!root||typeof onSelect!=='function'||!Array.isArray(manifest?.targets))throw Error('invalid_visual_picker');
  const ids=new Set(manifest.targets.map(t=>t.id));
  const select=e=>{
    if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
    const el=e.target?.closest?.('[data-gm-target]');
    if(!el||!root.contains(el)||!ids.has(el.getAttribute('data-gm-target')))return;
    e.preventDefault();e.stopImmediatePropagation();
    onSelect({artifactId:manifest.artifactId,revision:manifest.revision,mapHash:manifest.mapHash,targetId:el.getAttribute('data-gm-target'),scope:'selected'});
  };
  root.addEventListener('click',select,true);root.addEventListener('keydown',select,true);
  return ()=>{root.removeEventListener('click',select,true);root.removeEventListener('keydown',select,true);};
}
