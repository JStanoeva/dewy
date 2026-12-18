import type { Active } from '@/features/products/constants';
import type { RoutineStep } from '@/features/routines/types';
import type { Messages } from '@/i18n/en';
import type { Period } from '@/theme/period';

export type RitualTipKind = 'clash' | 'pair';

// Each rule's words are in the dictionaries, under its id.
export type RitualTipRuleId = keyof Messages['ritualTips'];

export type RitualTip = {
  // `ruleId:productId`, the same on every day, so a fold can remember it.
  id: string;
  kind: RitualTipKind;
  ruleId: RitualTipRuleId;
  productId: string;
  productName: string;
};

type TipRule = {
  id: RitualTipRuleId;
  kind: RitualTipKind;
  // Whether this ritual step's product gets the tip, given every step of both rituals.
  applies: (step: RoutineStep, steps: readonly RoutineStep[]) => boolean;
};

function has(step: RoutineStep, active: Active) {
  return step.product.actives.includes(active);
}

// Another product in either ritual, on any weekday; a product never clashes with itself.
function otherHas(step: RoutineStep, steps: readonly RoutineStep[], active: Active) {
  return steps.some((other) => other.productId !== step.productId && has(other, active));
}

// In Today's order: the SPF to follow with, then the clashes, then tomorrow's SPF.
const rules: TipRule[] = [
  {
    id: 'vitc-spf',
    kind: 'pair',
    applies: (step, steps) =>
      step.period === 'morning' &&
      has(step, 'vitc') &&
      steps.some(
        (other) =>
          other.period === 'morning' &&
          other.productId !== step.productId &&
          other.product.category === 'spf',
      ),
  },
  {
    id: 'retinoid-acids',
    kind: 'clash',
    applies: (step) => has(step, 'retinoid'),
  },
  {
    id: 'retinoid-bpo',
    kind: 'clash',
    applies: (step, steps) => has(step, 'retinoid') && otherHas(step, steps, 'bpo'),
  },
  {
    id: 'vitc-retinoid',
    kind: 'clash',
    applies: (step, steps) => has(step, 'vitc') && otherHas(step, steps, 'retinoid'),
  },
  {
    id: 'vitc-bpo',
    kind: 'clash',
    applies: (step, steps) => has(step, 'vitc') && otherHas(step, steps, 'bpo'),
  },
  {
    id: 'vitc-acids',
    kind: 'clash',
    applies: (step, steps) => has(step, 'vitc') && otherHas(step, steps, 'acids'),
  },
  {
    id: 'night-spf',
    kind: 'pair',
    applies: (step) => step.period === 'evening' && (has(step, 'retinoid') || has(step, 'acids')),
  },
];

function tipsFor(step: RoutineStep, steps: readonly RoutineStep[]): RitualTip[] {
  return rules
    .filter((rule) => rule.applies(step, steps))
    .map((rule) => ({
      id: `${rule.id}:${step.productId}`,
      kind: rule.kind,
      ruleId: rule.id,
      productId: step.productId,
      productName: step.product.name,
    }));
}

// A ritual's tips in step order: for one weekday on Today, or every weekday without one.
export function getRitualTips(
  steps: readonly RoutineStep[],
  { period, weekday }: { period: Period; weekday?: number },
): RitualTip[] {
  return steps
    .filter(
      (step) =>
        step.period === period && (weekday === undefined || step.weekdays.includes(weekday)),
    )
    .flatMap((step) => tipsFor(step, steps));
}

// Every tip of one product, from both rituals and all days, once each: clashes first, then pairings.
export function getProductTips(steps: readonly RoutineStep[], productId: string): RitualTip[] {
  const unique = new Map<string, RitualTip>();
  for (const step of steps) {
    if (step.productId === productId) {
      for (const tip of tipsFor(step, steps)) {
        unique.set(tip.id, tip);
      }
    }
  }
  const order = (tip: RitualTip) =>
    (tip.kind === 'clash' ? 0 : rules.length) + rules.findIndex((rule) => rule.id === tip.ruleId);
  return [...unique.values()].sort((a, b) => order(a) - order(b));
}
