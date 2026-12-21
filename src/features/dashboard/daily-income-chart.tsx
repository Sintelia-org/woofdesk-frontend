"use client";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { motion } from "motion/react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { cn } from "@/lib/cn";
import { capitalize, compactMoney, wholeMoney } from "./format";

export type DailyIncome = {
  date: string;
  day: number;
  income: number;
  completed: number;
  scheduled: number;
  isToday: boolean;
};

// The turnos strip below the chart uses a w-16 gutter, so it lines up with
// the plot area only while the Y axis keeps this width.
const Y_AXIS_WIDTH = 64;
const INCOME_STEPS = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000];
const axisTick = {
  fill: "var(--color-base-content)",
  fillOpacity: 0.7,
  fontSize: 10,
  fontFamily: "var(--font-geist-sans)",
};

function incomeScale(data: DailyIncome[]) {
  const max = Math.max(0, ...data.map((item) => item.income));
  const step =
    INCOME_STEPS.find((value) => value * 4 >= max) ??
    Math.ceil(max / 4 / 1_000_000) * 1_000_000;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((index) => index * step) };
}

function chartIndex(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  const index = Number(value);
  return Number.isInteger(index) ? index : null;
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function dayDetail(item: DailyIncome) {
  const title =
    capitalize(
      format(new Date(item.date + "T12:00:00"), "EEEE d 'de' MMMM", {
        locale: es,
      }),
    ) + (item.isToday ? " (hoy)" : "");
  if (item.completed > 0)
    return {
      title,
      money: wholeMoney(item.income),
      count: countLabel(
        item.completed,
        "turno completado",
        "turnos completados",
      ),
      note: `Ticket promedio ${wholeMoney(Math.round(item.income / item.completed))}`,
    };
  if (item.scheduled > 0)
    return {
      title,
      money: "—",
      count: countLabel(
        item.scheduled,
        "turno programado",
        "turnos programados",
      ),
      note: "La ganancia se registra cuando se completan los turnos",
    };
  return {
    title,
    money: "—",
    count: "Sin turnos",
    note: "No hay turnos cargados para este día",
  };
}

// Recharts clones these elements and injects the position props.
function DayTick({
  x,
  y,
  payload,
  data,
  activeIndex,
}: {
  x?: number;
  y?: number;
  payload?: { index: number };
  data: DailyIncome[];
  activeIndex: number;
}) {
  const item = payload ? data[payload.index] : undefined;
  if (!item) return null;
  const emphasized = item.isToday || payload?.index === activeIndex;
  return (
    <text
      x={x}
      y={y}
      dy={12}
      textAnchor="middle"
      {...axisTick}
      fillOpacity={emphasized ? 1 : axisTick.fillOpacity}
      fontWeight={emphasized ? 700 : 400}
    >
      {item.isToday ? "Hoy" : item.day}
    </text>
  );
}

const growEase = [0.16, 1, 0.3, 1] as const;

// Bars grow from the axis in a left-to-right wave. Recharts' own animation is
// off so both do not compete; MotionConfig skips the transform when the user
// prefers reduced motion.
function GrowingBar({
  x,
  y,
  width,
  height,
  radius,
  fill,
  index,
  grow,
  onGrown,
}: BarShapeProps & { grow: boolean; onGrown?: () => void }) {
  return (
    <motion.g
      initial={grow ? { scaleY: 0 } : false}
      animate={{ scaleY: 1 }}
      transition={{ duration: 0.55, ease: growEase, delay: index * 0.02 }}
      onAnimationComplete={onGrown}
      style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
    >
      <Rectangle
        x={x}
        y={y}
        width={width}
        height={height}
        radius={radius}
        fill={fill}
      />
    </motion.g>
  );
}

function ActiveIncomeLabel({
  x,
  y,
  width,
  index,
  value,
  activeIndex,
}: {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  index?: number;
  value?: number | string;
  activeIndex: number;
}) {
  if (index !== activeIndex || !Number(value)) return null;
  return (
    <text
      x={Number(x) + Number(width) / 2}
      y={Number(y) - 6}
      textAnchor="middle"
      fill="var(--color-base-content)"
      fontSize={10}
      fontWeight={600}
      fontFamily="var(--font-geist-sans)"
    >
      {compactMoney(Number(value))}
    </text>
  );
}

export function DailyIncomeChart({
  data,
  monthLabel,
  selectedIndex,
  onSelect,
}: {
  data: DailyIncome[];
  monthLabel: string;
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // Recharts remounts every bar whenever the chart re-renders (hovering does),
  // which would replay the grow wave; it runs only until it finished once.
  const [grown, setGrown] = useState(false);
  const barShape = (props: BarShapeProps) => (
    <GrowingBar
      {...props}
      grow={!grown}
      onGrown={
        props.index === data.length - 1 ? () => setGrown(true) : undefined
      }
    />
  );
  const activeIndex = hoveredIndex ?? selectedIndex;
  const active = data[activeIndex] ? dayDetail(data[activeIndex]) : null;
  const scale = incomeScale(data);
  // A thin marker keeps days with only scheduled appointments visible
  // without implying income that has not been earned yet.
  const chartData = data.map((item) => ({
    ...item,
    marker: item.income === 0 && item.scheduled > 0 ? scale.top * 0.012 : 0,
  }));

  return (
    <section
      aria-labelledby="daily-income-title"
      className="bg-base-100 border-base-300 rounded-box flex flex-col gap-4.5 border p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="daily-income-title" className="text-lg font-bold">
            Ganancia y turnos de {monthLabel.toLowerCase()}
          </h2>
          <p className="text-base-content/70 mt-1 text-xs">
            La altura de cada barra es la ganancia del día. Tocá una barra para
            ver el detalle.
          </p>
        </div>
        {active ? (
          <div className="bg-base-200 rounded-field flex min-w-64 flex-col gap-1 px-3.5 py-2.5">
            <p className="text-xs font-semibold">{active.title}</p>
            <div className="flex items-baseline gap-3.5">
              <span className="text-xl font-bold tabular-nums">
                {active.money}
              </span>
              <span className="text-sm">{active.count}</span>
            </div>
            <p className="text-base-content/70 text-xs">{active.note}</p>
          </div>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <div className="flex min-w-3xl flex-col gap-2">
          <div aria-hidden="true" className="h-67">
            {/* Redraw once the width settles: opening or closing the side
                menu resizes the chart on every frame of its animation. */}
            <ResponsiveContainer width="100%" height="100%" debounce={120}>
              <BarChart
                data={chartData}
                // The chart is hidden from assistive tech; the table below
                // carries the same data, so the SVG must not take focus.
                accessibilityLayer={false}
                margin={{ top: 28, right: 0, bottom: 0, left: 0 }}
                barCategoryGap="30%"
                onMouseMove={(state) =>
                  setHoveredIndex(chartIndex(state.activeTooltipIndex))
                }
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={(state) => {
                  const index = chartIndex(state.activeTooltipIndex);
                  if (index !== null) onSelect(index);
                }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--color-base-300)"
                />
                <XAxis
                  dataKey="day"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  height={24}
                  tick={<DayTick data={data} activeIndex={activeIndex} />}
                />
                <YAxis
                  width={Y_AXIS_WIDTH}
                  domain={[0, scale.top]}
                  ticks={scale.ticks}
                  axisLine={false}
                  tickLine={false}
                  tick={axisTick}
                  tickFormatter={compactMoney}
                />
                <Tooltip
                  content={() => null}
                  cursor={{
                    fill: "var(--color-primary)",
                    fillOpacity: 0.12,
                    radius: 6,
                  }}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="income"
                  stackId="day"
                  maxBarSize={22}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                  shape={barShape}
                >
                  {data.map((item, index) => (
                    <Cell
                      key={item.date}
                      fill={
                        index === activeIndex
                          ? "var(--color-neutral)"
                          : "var(--color-chart-bar)"
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="income"
                    content={<ActiveIncomeLabel activeIndex={activeIndex} />}
                  />
                </Bar>
                <Bar
                  dataKey="marker"
                  stackId="day"
                  maxBarSize={22}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                  shape={barShape}
                >
                  {data.map((item, index) => (
                    <Cell
                      key={item.date}
                      fill={
                        index === activeIndex
                          ? "var(--color-neutral)"
                          : "var(--color-chart-scheduled)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div aria-hidden="true" className="flex items-center">
            <span className="text-base-content/70 w-16 shrink-0 pr-2.5 text-right text-xs font-semibold">
              Turnos
            </span>
            <div className="bg-base-200 flex flex-1 rounded-lg py-1.5">
              {data.map((item, index) => (
                <motion.span
                  key={item.date}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.2 + index * 0.02 }}
                  className={cn(
                    "min-w-0 flex-1 text-center text-xs font-semibold tabular-nums",
                    item.completed > 0
                      ? "text-base-content"
                      : item.scheduled > 0
                        ? "text-base-content/70 italic"
                        : "text-base-content/60",
                  )}
                >
                  {item.completed || item.scheduled || "—"}
                </motion.span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="text-base-content/70 flex flex-wrap gap-4.5 text-xs">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="bg-chart-bar size-2.5 rounded-xs"
          />
          Ganancia de turnos completados
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="bg-chart-scheduled h-0.75 w-2.5 rounded-xs"
          />
          Día con turnos programados (en cursiva, sin ganancia todavía)
        </span>
      </div>

      <table className="sr-only">
        <caption>Ganancia y turnos por día de {monthLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Turnos completados</th>
            <th scope="col">Turnos programados</th>
            <th scope="col">Ganancia</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.date}>
              <th scope="row">{item.day}</th>
              <td>{item.completed}</td>
              <td>{item.scheduled}</td>
              <td>{wholeMoney(item.income)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
