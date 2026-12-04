"use client";

import { BarChart3, Download, FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { AdminApiError, Credentials, DailyReport, getDailyReport, getMonthlyProfitReport, getPendingPaymentReport, MonthlyProfitReport, PendingPaymentReport, ReportInvoiceEntry } from "@/lib/ajfan-admin-api";

type ReportTab = "daily" | "pending" | "monthly";

function localDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function localMonth() {
  return localDate().slice(0, 7);
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-AE", { dateStyle: "medium" }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function formatMoney(value: string | number) {
  return new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED" }).format(Number(value) || 0);
}

function isAuthError(error: unknown): error is AdminApiError {
  return error instanceof AdminApiError && (error.status === 401 || error.status === 403);
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function reportRows(entries: ReportInvoiceEntry[]) {
  return entries.map((entry) => [
    entry.document_label,
    entry.invoice_number,
    entry.invoice_date,
    entry.customer_name,
    entry.customer_email,
    entry.total_amount,
    entry.received_amount,
    entry.balance_amount,
    entry.profit_amount,
    entry.payment_mode,
  ]);
}

function ReportSummaryCards({ cards }: { cards: Array<{ label: string; value: string; tone?: string }> }) {
  return <div className="admin-report-summary-grid">{cards.map((card) => <article className={`admin-report-summary-card${card.tone ? ` ${card.tone}` : ""}`} key={card.label}><span>{card.label}</span><strong>{card.value}</strong></article>)}</div>;
}

function ReportTable({ entries, emptyMessage }: { entries: ReportInvoiceEntry[]; emptyMessage: string }) {
  if (!entries.length) return <div className="admin-empty-state"><FileSpreadsheet size={28} /><h3>No report records</h3><p>{emptyMessage}</p></div>;
  return <div className="admin-table-wrap"><table className="admin-table admin-report-table"><thead><tr><th scope="col">Type</th><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col">Customer</th><th scope="col">Total</th><th scope="col">Received</th><th scope="col">Balance</th><th scope="col">Service profit</th></tr></thead><tbody>{entries.map((entry) => <tr key={`${entry.document_type}-${entry.id}`}><td>{entry.document_label}</td><th scope="row">#{entry.invoice_number}</th><td>{formatDate(entry.invoice_date)}</td><td><strong>{entry.customer_name}</strong><span className="admin-table-subtext">{entry.customer_email}</span></td><td>{formatMoney(entry.total_amount)}</td><td>{formatMoney(entry.received_amount)}</td><td><strong className={Number(entry.balance_amount) > 0 ? "admin-invoice-balance-due" : "admin-invoice-balance-paid"}>{formatMoney(entry.balance_amount)}</strong></td><td>{formatMoney(entry.profit_amount)}</td></tr>)}</tbody></table></div>;
}

export function AdminReports({ credentials, onLogout }: { credentials: Credentials; onLogout: () => void }) {
  const [tab, setTab] = useState<ReportTab>("daily");
  const [dailyDate, setDailyDate] = useState(localDate);
  const [dailySearch, setDailySearch] = useState("");
  const [pendingDate, setPendingDate] = useState(localDate);
  const [pendingSearch, setPendingSearch] = useState("");
  const [monthlyMonth, setMonthlyMonth] = useState(localMonth);
  const [dailyReport, setDailyReport] = useState<DailyReport | null>(null);
  const [pendingReport, setPendingReport] = useState<PendingPaymentReport | null>(null);
  const [monthlyReport, setMonthlyReport] = useState<MonthlyProfitReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dailyEntries = dailyReport?.entries.filter((entry) => {
    const query = dailySearch.trim().toLowerCase();
    if (!query) return true;
    return [entry.invoice_number, entry.customer_name, entry.customer_email, entry.document_label].some((value) => value.toLowerCase().includes(query));
  }) || [];

  async function loadDaily(dateValue = dailyDate) {
    setBusy(true);
    setError("");
    try {
      setDailyReport(await getDailyReport(credentials, dateValue));
    } catch (loadError) {
      if (isAuthError(loadError)) onLogout();
      else setError(loadError instanceof AdminApiError ? loadError.message : "Could not load the daily report.");
    } finally {
      setBusy(false);
    }
  }

  async function loadPending(dateValue = pendingDate, searchValue = pendingSearch) {
    setBusy(true);
    setError("");
    try {
      setPendingReport(await getPendingPaymentReport(credentials, dateValue, searchValue));
    } catch (loadError) {
      if (isAuthError(loadError)) onLogout();
      else setError(loadError instanceof AdminApiError ? loadError.message : "Could not load the pending payment report.");
    } finally {
      setBusy(false);
    }
  }

  async function loadMonthly(monthValue = monthlyMonth) {
    setBusy(true);
    setError("");
    try {
      setMonthlyReport(await getMonthlyProfitReport(credentials, monthValue));
    } catch (loadError) {
      if (isAuthError(loadError)) onLogout();
      else setError(loadError instanceof AdminApiError ? loadError.message : "Could not load the monthly report.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadDaily();
  }, [credentials]);

  useEffect(() => {
    if (tab === "pending" && !pendingReport) void loadPending();
    if (tab === "monthly" && !monthlyReport) void loadMonthly();
  }, [tab, credentials, pendingReport, monthlyReport]);

  function submitDaily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadDaily();
  }

  function submitPending(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadPending();
  }

  function submitMonthly(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadMonthly();
  }

  function resetDaily() {
    const today = localDate();
    setDailyDate(today);
    setDailySearch("");
    void loadDaily(today);
  }

  function resetPending() {
    const today = localDate();
    setPendingDate(today);
    setPendingSearch("");
    void loadPending(today, "");
  }

  function resetMonthly() {
    const month = localMonth();
    setMonthlyMonth(month);
    void loadMonthly(month);
  }

  return <>
    <div className="admin-page-heading"><div><p className="admin-kicker">Finance workspace</p><h1>Reports</h1><p>Review daily billing activity, service profit and outstanding customer payments.</p></div><button className="admin-secondary-button" type="button" onClick={() => tab === "daily" ? void loadDaily() : tab === "pending" ? void loadPending() : void loadMonthly()} disabled={busy}><RefreshCw size={16} /> Refresh report</button></div>
    {error && <p className="admin-error admin-page-error" role="alert">{error}</p>}
    <div className="admin-report-tabs" role="tablist" aria-label="Reports"><button className={`admin-report-tab${tab === "daily" ? " is-active" : ""}`} type="button" role="tab" aria-selected={tab === "daily"} onClick={() => setTab("daily")}>Daily report</button><button className={`admin-report-tab${tab === "pending" ? " is-active" : ""}`} type="button" role="tab" aria-selected={tab === "pending"} onClick={() => setTab("pending")}>Pending payments</button><button className={`admin-report-tab${tab === "monthly" ? " is-active" : ""}`} type="button" role="tab" aria-selected={tab === "monthly"} onClick={() => setTab("monthly")}>Monthly profit</button></div>

    {tab === "daily" ? <>
      <section className="admin-panel" aria-labelledby="daily-report-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">Daily billing</p><h2 id="daily-report-heading">Daily report</h2></div><BarChart3 className="admin-heading-icon" size={20} aria-hidden="true" /></div><form className="admin-report-filter" onSubmit={submitDaily}><label htmlFor="daily-report-date">Report date<input id="daily-report-date" type="date" required value={dailyDate} onChange={(event) => setDailyDate(event.target.value)} /></label><label className="admin-report-search-field" htmlFor="daily-report-search">Search invoice or customer<input id="daily-report-search" type="search" value={dailySearch} onChange={(event) => setDailySearch(event.target.value)} placeholder="Invoice number, name or email" /></label><button className="admin-primary-button" type="submit" disabled={busy}><Search size={15} /> Search</button><button className="admin-secondary-button" type="button" onClick={resetDaily} disabled={busy}>Reset</button></form></section>
      {dailyReport && <><ReportSummaryCards cards={[{ label: "Opening balance", value: formatMoney(dailyReport.opening_balance) }, { label: "Invoiced today", value: formatMoney(dailyReport.invoice_amount), tone: "is-teal" }, { label: "Received today", value: formatMoney(dailyReport.received_amount), tone: "is-blue" }, { label: "Service profit", value: formatMoney(dailyReport.profit_amount), tone: "is-teal" }, { label: "Closing balance", value: formatMoney(dailyReport.closing_balance), tone: "is-gold" }]} /><section className="admin-panel" aria-labelledby="daily-report-list-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">{formatDate(dailyReport.date)}</p><h2 id="daily-report-list-heading">Daily invoice list</h2></div><button className="admin-secondary-button" type="button" onClick={() => downloadCsv(`daily-report-${dailyReport.date}.csv`, ["Type", "Invoice", "Date", "Customer", "Email", "Total", "Received", "Balance", "Service profit", "Payment mode"], reportRows(dailyEntries))} disabled={!dailyEntries.length}><Download size={15} /> Export Excel</button></div><ReportTable entries={dailyEntries} emptyMessage="No sales or government invoices match this date/search." /></section></>}
    </> : tab === "pending" ? <>
      <section className="admin-panel" aria-labelledby="pending-report-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">Collections</p><h2 id="pending-report-heading">Pending payment report</h2></div><BarChart3 className="admin-heading-icon" size={20} aria-hidden="true" /></div><form className="admin-report-filter admin-report-filter-wide" onSubmit={submitPending}><label htmlFor="pending-report-date">As of date<input id="pending-report-date" type="date" required value={pendingDate} onChange={(event) => setPendingDate(event.target.value)} /></label><label className="admin-report-search-field" htmlFor="pending-report-search">Search invoice or customer<input id="pending-report-search" type="search" value={pendingSearch} onChange={(event) => setPendingSearch(event.target.value)} placeholder="Invoice number, name or email" /></label><button className="admin-primary-button" type="submit" disabled={busy}><Search size={15} /> Search</button><button className="admin-secondary-button" type="button" onClick={resetPending} disabled={busy}>Reset</button></form></section>
      {pendingReport && <><ReportSummaryCards cards={[{ label: "Pending invoices", value: String(pendingReport.invoice_count) }, { label: "Outstanding balance", value: formatMoney(pendingReport.balance_amount), tone: "is-gold" }]} /><section className="admin-panel" aria-labelledby="pending-report-list-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">As of {formatDate(pendingReport.as_of)}</p><h2 id="pending-report-list-heading">Pending payment list</h2></div><button className="admin-secondary-button" type="button" onClick={() => downloadCsv(`pending-payments-${pendingReport.as_of}.csv`, ["Type", "Invoice", "Date", "Customer", "Email", "Total", "Received", "Balance", "Service profit", "Payment mode"], reportRows(pendingReport.entries))} disabled={!pendingReport.entries.length}><Download size={15} /> Export Excel</button></div><ReportTable entries={pendingReport.entries} emptyMessage="No outstanding invoice balances match this report." /></section></>}
    </> : <>
      <section className="admin-panel" aria-labelledby="monthly-report-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">Profit tracking</p><h2 id="monthly-report-heading">Monthly service profit</h2></div><BarChart3 className="admin-heading-icon" size={20} aria-hidden="true" /></div><form className="admin-report-filter" onSubmit={submitMonthly}><label htmlFor="monthly-report-month">Report month<input id="monthly-report-month" type="month" required value={monthlyMonth} onChange={(event) => setMonthlyMonth(event.target.value)} /></label><button className="admin-primary-button" type="submit" disabled={busy}><Search size={15} /> Search</button><button className="admin-secondary-button" type="button" onClick={resetMonthly} disabled={busy}>Reset</button></form></section>
      {monthlyReport && <><ReportSummaryCards cards={[{ label: "Invoices", value: String(monthlyReport.invoice_count) }, { label: "Invoiced", value: formatMoney(monthlyReport.invoice_amount), tone: "is-teal" }, { label: "Received", value: formatMoney(monthlyReport.received_amount), tone: "is-blue" }, { label: "Service profit", value: formatMoney(monthlyReport.profit_amount), tone: "is-gold" }]} /><section className="admin-panel" aria-labelledby="monthly-report-list-heading"><div className="admin-panel-heading"><div><p className="admin-kicker">{monthlyReport.month}</p><h2 id="monthly-report-list-heading">Monthly daily summary</h2></div><button className="admin-secondary-button" type="button" onClick={() => downloadCsv(`monthly-profit-${monthlyReport.month}.csv`, ["Date", "Invoices", "Invoiced", "Received", "Service profit"], monthlyReport.daily.map((day) => [day.date, day.invoice_count, day.invoice_amount, day.received_amount, day.profit_amount]))}><Download size={15} /> Export Excel</button></div><div className="admin-table-wrap"><table className="admin-table admin-report-table"><thead><tr><th scope="col">Date</th><th scope="col">Invoices</th><th scope="col">Invoiced</th><th scope="col">Received</th><th scope="col">Service profit</th></tr></thead><tbody>{monthlyReport.daily.map((day) => <tr key={day.date}><th scope="row">{formatDate(day.date)}</th><td>{day.invoice_count}</td><td>{formatMoney(day.invoice_amount)}</td><td>{formatMoney(day.received_amount)}</td><td>{formatMoney(day.profit_amount)}</td></tr>)}</tbody></table></div></section></>}
    </>}
  </>;
}
