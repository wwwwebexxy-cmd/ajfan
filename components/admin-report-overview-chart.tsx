"use client";

import { ArrowRight } from "lucide-react";
import type { ReportOverview } from "@/lib/ajfan-admin-api";

function formatMoney(value: string | number) {
  return new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-AE", { day: "2-digit", month: "short" }).format(new Date(`${value}T00:00:00`));
}

export function AdminReportOverviewChart({ report, onOpenReports }: { report: ReportOverview; onOpenReports: () => void }) {
  const width = 720;
  const height = 230;
  const chartTop = 18;
  const baseline = 178;
  const chartHeight = baseline - chartTop;
  const maxAmount = Math.max(1, ...report.daily.flatMap((day) => [Number(day.invoice_amount), Number(day.received_amount), Number(day.profit_amount)]));
  const slotWidth = width / Math.max(report.daily.length, 1);
  const barWidth = Math.min(16, slotWidth * 0.17);

  return <section className="admin-panel admin-report-overview-panel" aria-labelledby="overview-report-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">Billing activity</p><h2 id="overview-report-heading">Reports overview</h2><p className="admin-chart-description">Last {report.daily.length} days: invoiced, received and service profit.</p></div><button className="admin-text-button" type="button" onClick={onOpenReports}>Open reports <ArrowRight size={15} /></button></div><div className="admin-report-overview-metrics"><span><strong>{formatMoney(report.today.invoice_amount)}</strong> invoiced today</span><span><strong>{formatMoney(report.today.received_amount)}</strong> received today</span><span><strong>{formatMoney(report.today.profit_amount)}</strong> profit today</span><span><strong>{formatMoney(report.pending_payment_amount)}</strong> pending balance</span></div><div className="admin-report-chart-legend"><span><i className="admin-report-legend-invoiced" /> Invoiced</span><span><i className="admin-report-legend-received" /> Received</span><span><i className="admin-report-legend-profit" /> Profit</span></div><div className="admin-chart-wrap"><svg className="admin-report-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Invoice, received and service profit amount chart for the last seven days"><line className="admin-chart-gridline" x1="0" y1={chartTop} x2={width} y2={chartTop} /><line className="admin-chart-gridline" x1="0" y1={(chartTop + baseline) / 2} x2={width} y2={(chartTop + baseline) / 2} /><line className="admin-chart-gridline" x1="0" y1={baseline} x2={width} y2={baseline} />{report.daily.map((day, index) => { const invoiceHeight = Number(day.invoice_amount) / maxAmount * chartHeight; const receivedHeight = Number(day.received_amount) / maxAmount * chartHeight; const profitHeight = Number(day.profit_amount) / maxAmount * chartHeight; const center = slotWidth * index + slotWidth / 2; return <g key={day.date}><title>{`${formatDay(day.date)}: ${formatMoney(day.invoice_amount)} invoiced, ${formatMoney(day.received_amount)} received, ${formatMoney(day.profit_amount)} service profit`}</title><rect className="admin-report-bar-invoiced" x={center - barWidth * 1.5 - 3} y={baseline - invoiceHeight} width={barWidth} height={Math.max(invoiceHeight, 1)} rx="3" /><rect className="admin-report-bar-received" x={center - barWidth / 2} y={baseline - receivedHeight} width={barWidth} height={Math.max(receivedHeight, 1)} rx="3" /><rect className="admin-report-bar-profit" x={center + barWidth / 2 + 3} y={baseline - profitHeight} width={barWidth} height={Math.max(profitHeight, 1)} rx="3" /><text className="admin-chart-axis-label" x={center} y={205} textAnchor="middle">{formatDay(day.date)}</text></g>; })}</svg></div></section>;
}
