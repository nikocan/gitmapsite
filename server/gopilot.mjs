// Platform routing is separate from the customer's billing account.
import {chooseGpt} from "./studio-gpt.mjs";
import {selectOrchestrationPlan} from "./neon-orchestrator.mjs";

export const roles = ["chat","plan","site","app","game","review"];
export const defaults = Object.freeze({strategy:"auto", ...Object.fromEntries(roles.map(role=>[role,""]))});

export function validatePolicy(value,ids) {
  if (!value || !["auto","neon"].includes(value.strategy) ||
      Object.keys(value).some(k=>!Object.hasOwn(defaults,k))) return false;
  return roles.every(role=>Object.hasOwn(value,role) &&
    (value[role]==="" || ids.includes(value[role])));
}
export function routeFor(ids, operation, context={}, policy=defaults) {
  const target = ["game","site"].includes(context.kind) ? context.kind : "app";
  const role = operation==="copilot" ? "chat" : operation==="plan" || operation==="todos" ? "plan" :
    operation==="review" ? "review" : target;
  const astra = policy.strategy==="neon" && ids.includes("gpt-6.3-astra") ? "gpt-6.3-astra" : "";
  const preferred = policy[role] || (role==="plan" || role==="review" ? astra : "");
  const model = chooseGpt(ids,operation,target,preferred);
  if (!model || operation!=="build" || policy.strategy!=="neon") return {model};
  // Only use the plan/execute structure of Neon. Both legs stay on the same OpenAI account.
  const plannerModel = chooseGpt(ids,"plan",target,policy.plan || astra);
  if (!plannerModel) return {model:null};
  const orchestration=selectOrchestrationPlan({
    ...context, operation, availableIds:ids,
    resolveProfile:profile=>({resolvedModel:profile.endsWith("-neon") ? plannerModel : model})
  });
  return {model, orchestrator:{...orchestration,creditTier:undefined,
    badge:"Gopilot",reason:"Gopilot proje adımlarını düzenliyor."}};
}
