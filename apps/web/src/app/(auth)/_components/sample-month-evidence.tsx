import { CategoryGlyph } from '@/components/category-glyph'
import { MonthCalendar } from '@/components/marketing/month-calendar'
import { LATEST_MONTH, SAMPLE_MONTHS, SAMPLE_YEAR, movedMost, percentChange, type SampleMonth } from '@/lib/sample-year'
import { formatCurrency } from '@/lib/utils'
import { CategoryShares } from './category-shares'

const FLAT = 'rounded-none bg-transparent p-0 shadow-none sm:p-0'

/** What the month cost, against the month before, as Insights would say it. */
function sentence(month: SampleMonth, previous: SampleMonth | undefined): string {
  const spent = `You spent ${formatCurrency(month.expense)} in ${month.name}`
  const change = previous ? percentChange(month.expense, previous.expense) : null
  if (!previous || change === null) return `${spent}.`
  if (change === 0) return `${spent}, about the same as ${previous.name}.`
  return `${spent}, ${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${previous.name}.`
}

/**
 * The evidence beside the auth form: the sample year's latest month, read
 * back as a sentence, with one card under it. Sign-in shows the daily
 * calendar; sign-up shows where the money went.
 */
export function SampleMonthEvidence({
  card,
  compact = false,
}: {
  card: 'calendar' | 'categories'
  /** The short version under the form on phones and tablets. */
  compact?: boolean
}) {
  const month = SAMPLE_MONTHS[LATEST_MONTH]
  const previous = SAMPLE_MONTHS[LATEST_MONTH - 1]
  const mover = movedMost(month, previous)

  if (compact) {
    return (
      <div>
        <p className="text-[0.8125rem] text-muted-foreground">
          Sample figures, {month.name} {SAMPLE_YEAR}
        </p>
        <h2 className="mt-2 text-xl leading-[1.2] font-extrabold tracking-[-0.025em] text-balance text-foreground tabular-nums">
          {sentence(month, previous)}
        </h2>
        <div className="mt-4">
          {/* The panel is the one surface here, so the card inside it lies flat. */}
          {card === 'calendar' ? (
            <MonthCalendar month={month} className={FLAT} />
          ) : (
            <CategoryShares month={month} limit={3} className={FLAT} />
          )}
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="text-[0.9375rem] text-muted-foreground">
        Sample figures, {month.name} {SAMPLE_YEAR}
      </p>
      <h2 className="mt-2 text-[1.625rem] leading-[1.15] font-extrabold tracking-[-0.03em] text-balance text-foreground tabular-nums">
        {sentence(month, previous)}
      </h2>

      {mover && (
        <p className="mt-6 flex items-center gap-3 text-[0.9375rem] text-muted-foreground">
          <CategoryGlyph name={mover.name} type="expense" color={mover.color} size="sm" />
          <span>
            <span className="font-bold text-foreground">{mover.name}</span> moved most,{' '}
            <span className="font-bold tabular-nums text-foreground">{formatCurrency(Math.abs(mover.delta))}</span>{' '}
            {mover.delta > 0 ? 'more' : 'less'} than {previous?.name}
          </span>
        </p>
      )}

      <div className="mt-6">
        {card === 'calendar' ? <MonthCalendar month={month} size="lg" /> : <CategoryShares month={month} />}
      </div>
    </div>
  )
}
