import { WEEKDAY_NAMES, type TimeRange } from '@/domain/dates';
import { busyTimes, type ReportOrder } from '@/domain/reports';
import { Panel, Section } from '@/ui/layout';
import { Text } from '@/ui/Text';

import { BarChart } from './BarChart';
import { hourLabel, shownHours } from './HourlyRevenueChart';

const DAY_MS = 24 * 60 * 60 * 1000;

function orders(count: number): string {
  const shown = Number.isInteger(count) ? String(count) : count.toFixed(1);
  return `${shown} order${count === 1 ? '' : 's'}`;
}

/** When customers come in over the chosen period: orders placed by day of the week and by hour. */
export function BusyTimesView({ data, range }: { data: readonly ReportOrder[]; range: TimeRange }) {
  const busy = busyTimes(data, range);
  const wholeWeek = range.end - range.start >= 7 * DAY_MS;
  const hours = shownHours(busy.byHour.map((h) => h.orders));

  return (
    <>
      <Section title="Busiest days" icon="calendar-week">
        <Panel padded>
          {!wholeWeek ? (
            <Text tone="muted">Choose a week or more to compare the days of the week.</Text>
          ) : busy.busiestWeekday === null ? (
            <Text tone="muted">No orders in this period.</Text>
          ) : (
            <>
              <Text>
                {WEEKDAY_NAMES[busy.busiestWeekday]}s are busiest:{' '}
                {orders(busy.byWeekday[busy.busiestWeekday]?.ordersPerDay ?? 0)} on an average day.
              </Text>
              <BarChart
                bars={busy.byWeekday.map((weekday, i) => ({
                  key: i,
                  value: weekday.ordersPerDay,
                  accessibilityLabel: `${WEEKDAY_NAMES[i]}: ${orders(weekday.ordersPerDay)} on an average day`,
                  tick: WEEKDAY_NAMES[i]?.slice(0, 3),
                  highlight: i === busy.busiestWeekday,
                }))}
              />
            </>
          )}
        </Panel>
      </Section>

      <Section title="Busiest hours" icon="clock-outline">
        <Panel padded>
          {busy.busiestHour === null ? (
            <Text tone="muted">No orders in this period.</Text>
          ) : (
            <>
              <Text>
                {hourLabel(busy.busiestHour)} to {hourLabel((busy.busiestHour + 1) % 24)} is busiest:{' '}
                {orders(busy.byHour[busy.busiestHour]?.orders ?? 0)} placed in that hour.
              </Text>
              <BarChart
                bars={hours.map((hour) => ({
                  key: hour,
                  value: busy.byHour[hour]?.orders ?? 0,
                  accessibilityLabel: `${hourLabel(hour)}: ${orders(busy.byHour[hour]?.orders ?? 0)}`,
                  tick: (hour - (hours[0] ?? 0)) % 3 === 0 ? hourLabel(hour) : undefined,
                  highlight: hour === busy.busiestHour,
                }))}
              />
            </>
          )}
        </Panel>
      </Section>
    </>
  );
}
