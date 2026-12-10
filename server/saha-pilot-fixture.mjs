// Dev fixture only: no payment provider, network, or production side effects.
const COSTS = ['ai','field','development','depreciation','hosting','processing','commission'];
function check(ok, code) { if (!ok) throw new Error(code); }
function money(n) { return Number.isSafeInteger(n) && n >= 0; }
export function quoteMetrics(price, costs) {
  check(money(price) && price > 0, 'invalid_price');
  check(costs && COSTS.every(k => money(costs[k])), 'unknown_cost');
  const cost = COSTS.reduce((sum, k) => sum + costs[k], 0);
  check(money(cost), 'invalid_cost_total');
  const profit = price - cost;
  return { cost, profit, margin: Math.round(profit / price * 10000) / 100 };
}
export function createFixture() {
  return { team: 'istanbul-pilot', rep: 'merve-demo', deal: 'ada-kahve-demo', draft: 'ada-menu-v1',
    menu: ['Filtre kahve'], events: [], quote: null, deposit: null, stage: 'demo', revision: 0 };
}
export function readFixture(state, actor) {
  check(actor?.team === state.team && (actor.role === 'manager'
    || (actor.role === 'rep' && actor.id === state.rep)), 'forbidden');
  const out = structuredClone(state);
  if (actor.role === 'rep' && out.quote) delete out.quote.metrics;
  return out;
}
export function transition(state, actor, event) {
  readFixture(state, actor);
  check(typeof event?.id === 'string' && /^[a-z0-9-]{1,80}$/.test(event.id), 'invalid_event');
  if (state.events.includes(event.id)) return state;
  check(state.stage !== 'ready', 'approved_work_locked');
  const next = structuredClone(state);
  const rep = actor.role === 'rep';
  const q = next.quote;
  switch (event.type) {
    case 'menu-add': {
      check(rep && next.stage === 'demo', 'demo_not_editable');
      check(typeof event.label === 'string' && event.label.trim().length > 0 && event.label.trim().length <= 72, 'invalid_label');
      const label = event.label.trim();
      if (!next.menu.includes(label)) next.menu.push(label);
      break;
    }
    case 'quote': {
      check(rep && !next.deposit, 'quote_not_editable');
      const { price, costs, deposit } = event;
      check(money(deposit) && deposit > 0 && deposit <= price, 'invalid_deposit');
      next.quote = { version: (q?.version ?? 0) + 1, price, deposit,
        metrics: quoteMetrics(price, costs), accepted: false, approved: false };
      next.stage = 'quote';
      break;
    }
    case 'accept':
      check(rep && q && next.stage === 'quote' && q.version === event.version, 'wrong_quote_version');
      q.accepted = true;
      next.stage = 'needs_decision';
      break;
    case 'approve':
      check(!rep && q?.accepted && !q.approved && q.version === event.version && next.stage === 'needs_decision', 'decision_not_allowed');
      q.approved = true;
      next.stage = 'needs_deposit';
      break;
    case 'fixture-deposit':
      check(!rep && q?.approved && q.version === event.version && next.stage === 'needs_deposit', 'deposit_not_allowed');
      check(event.verifiedFixture === true && event.amount === q.deposit, 'unverified_fixture_amount');
      next.deposit = { id: event.id, amount: event.amount, quoteVersion: q.version, sandbox: true };
      next.stage = 'ready';
      break;
    default: throw new Error('unknown_action');
  }
  next.events.push(event.id);
  next.revision++;
  return next;
}