import { createHash } from "node:crypto";

// Pure design preference resolver. Catalog entries and analysis must come from
// trusted server adapters. This does not render or approve a production UI.
const digest = x => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const id = x => typeof x==="string" && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(x);
const hex = x => typeof x==="string" && /^#[0-9a-f]{6}$/i.test(x);
const styles = new Set(["minimal","modern","glass","corporate","elegant","dynamic"]);
const layouts = new Set(["dashboard","top-nav","bento","workspace","mobile-first"]);
const modes = new Set(["light","dark","both"]);
function luminance(color){
  if(!hex(color))throw Error("invalid_color");
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
  return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
function foreground(bg){return contrast(bg,"#000000")>=contrast(bg,"#ffffff")?"#000000":"#ffffff";}
function paletteColors(entry){
  if(!hex(entry?.primary)||!hex(entry?.secondary))throw Error("invalid_palette");
  return {primary:entry.primary.toLowerCase(),secondary:entry.secondary.toLowerCase()};
}
function uniqueCatalog(rows){
  if(!Array.isArray(rows)||rows.length>10000)throw Error("invalid_catalog");
  const m=new Map();
  for(const row of rows){if(!id(row?.id)||m.has(row.id)||!id(row.version))throw Error("invalid_catalog_entry");m.set(row.id,row);}
  return m;
}
export function createDesignEngine({templates,palettes,recommended}={}){
  const ts=uniqueCatalog(templates),ps=uniqueCatalog(palettes);
  function resolve(input={}){
    const templateId=input.templateId==="auto"||input.templateId==null?recommended?.templateId:input.templateId;
    const template=ts.get(templateId);
    if(!template||!layouts.has(template.layout))throw Error("unknown_template");
    const style=input.style==="auto"||input.style==null?recommended?.style:input.style;
    if(!styles.has(style))throw Error("unknown_style");
    const appearance=input.appearance??"both";
    if(!modes.has(appearance))throw Error("invalid_appearance");
    const paletteId=input.palette==="auto"||input.palette==null?recommended?.palette:input.palette;
    const entry=paletteId==="custom"?input.colors:ps.get(paletteId);
    if(!entry)throw Error("unknown_palette");
    const colors=paletteColors(entry);
    const customPrompt=input.customPrompt??"";
    if(typeof customPrompt!=="string"||customPrompt.length>4000||customPrompt.includes("\0"))throw Error("invalid_design_prompt");
    const design={layout:template.layout,templateId,templateVersion:template.version,style,palette:paletteId,paletteVersion:paletteId==="custom"?"custom":entry.version,appearance,colors,customPrompt};
    const fingerprint=digest(design);
    const promptPending=!!customPrompt.trim();
    return {design,fingerprint,analysisStatus:promptPending?"pending":"ready",tokens:{
      primary:colors.primary,onPrimary:foreground(colors.primary),secondary:colors.secondary,onSecondary:foreground(colors.secondary),
      light:{background:"#ffffff",text:"#171c21"},dark:{background:"#151515",text:"#f4f4ef"}
    }};
  }
  function acceptAnalysis(resolved,analysis){
    if(analysis?.fingerprint!==resolved.fingerprint||!Array.isArray(analysis.rules)||analysis.rules.length>20||analysis.rules.some(r=>typeof r!=="string"||!r.trim()||r.length>500)||!Array.isArray(analysis.conflicts)||analysis.conflicts.length>20||analysis.conflicts.some(c=>typeof c?.description!=="string"||c.description.length>500||typeof c.blocking!=="boolean"))throw Error("invalid_design_analysis");
    // Never silently turn a design request into a business feature.
    return {...resolved,analysisStatus:analysis.conflicts.some(c=>c.blocking)?"blocked":"ready",rules:[...analysis.rules],conflicts:structuredClone(analysis.conflicts)};
  }
  return {resolve,acceptAnalysis};
}
// A compact, deterministic preview description, not an actual browser render.
// Use this with the existing template renderer; do not mark a plan preview ready
// until a trusted renderer has created an actual artifact for the full plan.
export function designPreviewModel(resolved){
  if(resolved.analysisStatus!=="ready")throw Error("design_not_ready");
  const {design,tokens}=resolved;
  return {kind:"design-schematic",fingerprint:resolved.fingerprint,layout:design.layout,style:design.style,appearance:design.appearance,tokens:structuredClone(tokens),rules:[...(resolved.rules??[])]};
}

// Apply a server-resolved design to the unified plan, retaining business scope.
// The analysis is part of the design itself so planFingerprint covers it.
export function applyDesignToPlan(plan,resolved){
  if(!Number.isSafeInteger(plan?.revision)||plan.revision<1||plan.revision>=Number.MAX_SAFE_INTEGER)throw Error("invalid_plan");
  if(!resolved?.design||digest(resolved.design)!==resolved.fingerprint||!["ready","pending","blocked"].includes(resolved.analysisStatus))throw Error("invalid_resolved_design");
  const analysis={status:resolved.analysisStatus,rules:structuredClone(resolved.rules??[]),conflicts:structuredClone(resolved.conflicts??[])};
  if(analysis.status==="ready"&&analysis.conflicts.some(c=>c.blocking))throw Error("unresolved_design_conflict");
  const next=structuredClone(plan);
  next.revision++;
  next.design={...structuredClone(resolved.design),analysis};
  delete next.preview;
  delete next.approval;
  return next;
}
