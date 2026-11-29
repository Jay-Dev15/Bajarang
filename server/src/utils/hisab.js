// Family hisab calculation. Pure functions, no database.

const round = (n) => Math.round(n * 100) / 100;

/**
 * owes[a][b] = how much `a` owes `b` in total.
 * A due "from takes X from to" adds X to owes[to][from];
 * a payment "from received X from to" takes X off it.
 */
function buildOwes(people, entries) {
  const owes = Object.fromEntries(people.map((p) => [p, Object.fromEntries(people.map((q) => [q, 0]))]));
  for (const { kind, from, to, amount } of entries) {
    if (!owes[to] || owes[to][from] === undefined || from === to) continue;
    owes[to][from] += kind === 'payment' ? -amount : amount;
  }
  return owes;
}

/** Each pair settled into one direction: debts[a][b] > 0 means `a` owes `b`. */
function pairwiseNet(people, owes) {
  const debts = Object.fromEntries(people.map((p) => [p, {}]));
  people.forEach((a, i) => {
    people.slice(i + 1).forEach((b) => {
      const net = round(owes[a][b] - owes[b][a]);
      if (net > 0) debts[a][b] = net;
      else if (net < 0) debts[b][a] = -net;
    });
  });
  return debts;
}

/** Finds one loop of debts (a owes b, b owes c, ..., back to a), or null. */
function findCycle(people, debts) {
  const state = {}; // undefined = unseen, 1 = on current path, 2 = done
  const path = [];
  const visit = (node) => {
    state[node] = 1;
    path.push(node);
    for (const next of Object.keys(debts[node])) {
      if (state[next] === 1) return path.slice(path.indexOf(next));
      if (!state[next]) {
        const found = visit(next);
        if (found) return found;
      }
    }
    path.pop();
    state[node] = 2;
    return null;
  };
  for (const p of people) {
    if (!state[p]) {
      const found = visit(p);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Who should pay whom, keeping the family's own relationships:
 * 1. net each pair (A owes B 300, B owes A 100  ->  A owes B 200);
 * 2. cancel money that only goes round in a circle (A→B→C→A) by taking the
 *    smallest amount off every step of the loop.
 * Example: J owes N 300, P owes J 400, N owes P 200
 *       -> J owes N 100, P owes J 200.
 */
export function computeHisab(people, entries) {
  const owes = buildOwes(people, entries);
  const debts = pairwiseNet(people, owes);

  for (let guard = 0; guard < 50; guard += 1) {
    const cycle = findCycle(people, debts);
    if (!cycle) break;
    const steps = cycle.map((a, i) => [a, cycle[(i + 1) % cycle.length]]);
    const smallest = Math.min(...steps.map(([a, b]) => debts[a][b]));
    for (const [a, b] of steps) {
      debts[a][b] = round(debts[a][b] - smallest);
      if (debts[a][b] <= 0) delete debts[a][b];
    }
  }

  const settlements = [];
  for (const debtor of people) {
    for (const [creditor, amount] of Object.entries(debts[debtor])) {
      settlements.push({ from: creditor, to: debtor, amount }); // creditor takes from debtor
    }
  }
  settlements.sort((x, y) => y.amount - x.amount);

  // Net position per person: positive = will receive, negative = has to pay.
  const balances = people.map((person) => ({
    person,
    amount: round(
      settlements.reduce((sum, s) => sum + (s.from === person ? s.amount : 0) - (s.to === person ? s.amount : 0), 0)
    ),
  }));

  return { settlements, balances };
}
