'use client';

import React, { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DistillationInputs,
  DistillationResults,
  generateProductFlowsVsFeedSeries,
  generateRelativeVolatilityComparisonSeries,
} from '@/lib/distillation';
import { EngineeringTooltip, LabChartCard, MathInline } from '@/components/lab-shared';

export interface VleAndBalanceChartsProps {
  inputs: DistillationInputs;
  results: DistillationResults;
}

export function VleAndBalanceCharts({ inputs, results }: VleAndBalanceChartsProps) {
  const volatilitySeries = useMemo(
    () => generateRelativeVolatilityComparisonSeries(inputs.relativeVolatility_alpha, 51),
    [inputs.relativeVolatility_alpha]
  );

  const productFlowSeries = useMemo(
    () => generateProductFlowsVsFeedSeries(inputs, 25),
    [inputs]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* VLE Curves for Different Relative Volatilities */}
      <LabChartCard
        className="lg:col-span-6"
        title="Vapor–Liquid Equilibrium Curves Across Relative Volatilities ($\alpha$)"
        subtitle="Compares $y^*(x) = \frac{\alpha x}{1 + (\alpha - 1)x}$ for close-boiling ($\alpha = 1.5$), moderate ($\alpha = 2.5$), high ($\alpha = 4.0$), and active $\alpha$."
        rightMeta={`Active $\\alpha = ${inputs.relativeVolatility_alpha.toFixed(2)}$`}
        footer={
          <>
            <span>
              <MathInline latex="\alpha \to 1" /> collapses onto <MathInline latex="y = x" />{' '}
              (unseparable)
            </span>
            <span>
              Larger <MathInline latex="\alpha" /> widens VLE driving force
            </span>
          </>
        }
      >
        <div className="h-[250px] w-full" data-testid="vle-volatility-comparison-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={volatilitySeries}
              margin={{ top: 10, right: 16, left: 8, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, 1]}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Liquid Mole Fraction x (mol/mol)',
                  position: 'insideBottom',
                  offset: -10,
                  fontSize: 11,
                  fill: 'var(--chart-axis)',
                }}
              />
              <YAxis
                width={52}
                domain={[0, 1]}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Vapor Mole Fraction y*',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 4,
                  style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                }}
              />
              <Tooltip
                content={
                  <EngineeringTooltip
                    labelFormatter={(l) => `Liquid x = ${Number(l).toFixed(2)}`}
                    valueFormatter={(v) => Number(v).toFixed(3)}
                  />
                }
              />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11, paddingTop: 14 }} />
              <Line
                type="monotone"
                dataKey="diagonal_y"
                name="Diagonal y = x (α = 1.0)"
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="alpha_1_5"
                name="α = 1.5 (Close-Boiling)"
                stroke="#F59E0B"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="alpha_2_5"
                name="α = 2.5 (Moderate)"
                stroke="#0EA5E9"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="alpha_4_0"
                name="α = 4.0 (Easy)"
                stroke="var(--chart-axis)"
                strokeWidth={1.8}
                strokeDasharray="3 3"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="active_alpha_y"
                name={`Active (α = ${inputs.relativeVolatility_alpha.toFixed(2)})`}
                stroke="#6366F1"
                strokeWidth={3}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </LabChartCard>

      {/* Product Flow Rates vs Feed Composition */}
      <LabChartCard
        className="lg:col-span-6"
        title="Product Molar Flow Rates ($D$ & $B$) vs. Feed Composition ($z_F$)"
        subtitle={`Material balance lever rule $D = F\\frac{z_F - x_B}{x_D - x_B}$ for fixed $F = ${inputs.feedFlow_kmol_h.toFixed(0)}\\,\\mathrm{kmol/h}$, $x_D = ${inputs.distillateComposition_xD.toFixed(2)}$, $x_B = ${inputs.bottomsComposition_xB.toFixed(2)}$.`}
        rightMeta={`$D = ${results.materialBalance.distillateFlow_kmol_h.toFixed(1)},\\; B = ${results.materialBalance.bottomsFlow_kmol_h.toFixed(1)}\\,\\mathrm{kmol/h}$`}
        footer={
          <>
            <span>
              Valid window: <MathInline latex="x_B < z_F < x_D" />
            </span>
            <span>
              Total <MathInline latex="F = D + B" /> = {inputs.feedFlow_kmol_h.toFixed(1)} kmol/h
            </span>
          </>
        }
      >
        <div className="h-[250px] w-full" data-testid="product-flows-vs-feed-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={productFlowSeries}
              margin={{ top: 10, right: 16, left: 8, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="feedComposition_zF"
                type="number"
                domain={[inputs.bottomsComposition_xB, inputs.distillateComposition_xD]}
                tickFormatter={(v: number) => v.toFixed(2)}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Feed Mole Fraction zF (mol/mol)',
                  position: 'insideBottom',
                  offset: -10,
                  fontSize: 11,
                  fill: 'var(--chart-axis)',
                }}
              />
              <YAxis
                width={52}
                domain={[0, inputs.feedFlow_kmol_h]}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Flow Rate (kmol/h)',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 4,
                  style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                }}
              />
              <Tooltip
                content={
                  <EngineeringTooltip
                    labelFormatter={(l) => `Feed zF = ${Number(l).toFixed(3)}`}
                    valueFormatter={(v) => `${Number(v).toFixed(2)} kmol/h`}
                  />
                }
              />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11, paddingTop: 14 }} />
              <Line
                type="monotone"
                dataKey="distillateFlow_D_kmol_h"
                name="Distillate Flow D (kmol/h)"
                stroke="#14B8A6"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="bottomsFlow_B_kmol_h"
                name="Bottoms Flow B (kmol/h)"
                stroke="var(--chart-axis)"
                strokeWidth={2.2}
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
              />
              <ReferenceDot
                x={Number(inputs.feedComposition_zF.toFixed(4))}
                y={Number(results.materialBalance.distillateFlow_kmol_h.toFixed(2))}
                r={5}
                fill="#14B8A6"
                stroke="var(--svg-surface)"
                strokeWidth={1.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </LabChartCard>
    </div>
  );
}
