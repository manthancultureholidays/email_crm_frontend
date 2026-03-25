import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function fmtDateShort(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function defer(fn) {
  return new Promise((resolve, reject) => {
    setTimeout(() => { try { fn(); resolve(); } catch (e) { reject(e); } }, 0);
  });
}

function buildPDF({ title, subtitle = '', color, columns, rows, filename }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(...color);
  doc.rect(0, 0, pageW, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 14);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle, 14, 20);
  }

  doc.setTextColor(80, 80, 80);
  doc.setFontSize(8);
  doc.text(`Generated: ${fmtDate(new Date())}   |   Total Records: ${rows.length}`, 14, 28);

  autoTable(doc, {
    startY: 32,
    head: [columns.map(c => c.header)],
    body: rows.map(r => columns.map(c => String(r[c.key] ?? '—'))),
    headStyles: { fillColor: color, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { cellWidth: 10 } },
    margin: { left: 14, right: 14 },
    styles: { overflow: 'linebreak', cellPadding: 2.5 },
  });

  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`Page ${p} of ${totalPages}`, pageW - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
  }

  doc.save(filename);
}

function buildExcel({ sheetName, columns, rows, filename }) {
  const wb = XLSX.utils.book_new();
  const data = rows.map((r, i) => {
    const obj = { '#': i + 1 };
    for (const c of columns) obj[c.header] = r[c.key] ?? '—';
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31));
  XLSX.writeFile(wb, filename);
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export function downloadDashboardReport(format, { stats, campaigns }) {
  return defer(() => {
  const color = [59, 130, 246];
  const title = 'Email Analytics Dashboard Report';
  const subtitle = `Generated: ${fmtDate(new Date())}`;

  const summaryRows = stats ? [{
    metric: 'Total Sent',       value: stats.totalEmailsSent ?? 0,
  }, {
    metric: 'Delivered',        value: stats.emailsDelivered ?? 0,
  }, {
    metric: 'Opened',           value: stats.emailsOpened ?? 0,
  }, {
    metric: 'Not Opened',       value: stats.emailsNotOpened ?? 0,
  }, {
    metric: 'Bounces',          value: stats.totalBounces ?? 0,
  }, {
    metric: 'Clicks',           value: stats.totalClicks ?? 0,
  }, {
    metric: 'Open Rate',        value: `${stats.openRate ?? '0.00'}%`,
  }, {
    metric: 'Click Rate',       value: `${stats.clickRate ?? '0.00'}%`,
  }, {
    metric: 'Total Campaigns',  value: stats.totalCampaigns ?? 0,
  }] : [];

  const campaignRows = campaigns.map((c, i) => ({
    _idx: i + 1,
    name:       c.campaignTitle,
    sent:       c.emailsSent ?? 0,
    delivered:  c.delivered ?? 0,
    opens:      c.uniqueOpens ?? 0,
    clicks:     c.uniqueClicks ?? 0,
    bounces:    c.bounces ?? 0,
    open_rate:  `${c.openRate ?? 0}%`,
    click_rate: `${c.clickRate ?? 0}%`,
    sent_at:    fmtDateShort(c.sendTime),
  }));

  if (format === 'pdf') {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(...color);
    doc.rect(0, 0, pageW, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, 14);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle, 14, 20);

    // Summary table
    doc.setTextColor(40, 40, 40);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Summary', 14, 30);
    autoTable(doc, {
      startY: 33,
      head: [['Metric', 'Value']],
      body: summaryRows.map(r => [r.metric, String(r.value)]),
      headStyles: { fillColor: color, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
      tableWidth: 80,
    });

    // Campaign table
    const afterSummary = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Campaign Breakdown', 14, afterSummary);
    autoTable(doc, {
      startY: afterSummary + 3,
      head: [['#', 'Campaign', 'Sent', 'Delivered', 'Opens', 'Clicks', 'Bounces', 'Open Rate', 'Click Rate', 'Send Date']],
      body: campaignRows.map(r => [r._idx, r.name, r.sent, r.delivered, r.opens, r.clicks, r.bounces, r.open_rate, r.click_rate, r.sent_at]),
      headStyles: { fillColor: color, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });

    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(`Page ${p} of ${totalPages}`, pageW - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
    }
    doc.save('dashboard_report.pdf');
  } else {
    const wb = XLSX.utils.book_new();

    // ── Sheet 1: Dashboard Summary ──────────────────────────────────────────
    const summaryData = [
      ['Email Analytics Dashboard Report'],
      [`Generated: ${fmtDate(new Date())}`],
      [],
      ['SUMMARY'],
      ['Metric', 'Value'],
      ...summaryRows.map(r => [r.metric, r.value]),
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
    summarySheet['!cols'] = [{ wch: 20 }, { wch: 15 }];
    summarySheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } }];
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

    // ── Sheet 2: Campaign Breakdown ─────────────────────────────────────────
    const campData = [
      ['Campaign Breakdown'],
      [`Generated: ${fmtDate(new Date())}`],
      [],
      ['#', 'Campaign', 'Sent', 'Delivered', 'Opens', 'Clicks', 'Bounces', 'Open Rate', 'Click Rate', 'Send Date'],
      ...campaignRows.map(r => [r._idx, r.name, r.sent, r.delivered, r.opens, r.clicks, r.bounces, r.open_rate, r.click_rate, r.sent_at]),
    ];
    const campSheet = XLSX.utils.aoa_to_sheet(campData);
    campSheet['!cols'] = [{ wch: 4 }, { wch: 30 }, { wch: 8 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
    campSheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } }];
    XLSX.utils.book_append_sheet(wb, campSheet, 'Campaigns');

    XLSX.writeFile(wb, 'dashboard_report.xlsx');
  }
  });
}

// ── Campaigns ─────────────────────────────────────────────────────────────────
export function downloadCampaignsReport(format, campaigns) {
  return defer(() => {
  const color = [99, 102, 241];
  const columns = [
    { header: '#',          key: '_idx' },
    { header: 'Name',       key: 'name' },
    { header: 'Type',       key: 'campaign_type' },
    { header: 'Status',     key: 'status' },
    { header: 'Recipients', key: 'total_recipients' },
    { header: 'Sent',       key: 'emails_sent' },
    { header: 'Opened',     key: 'emails_opened' },
    { header: 'Created',    key: 'created_at' },
  ];
  const rows = campaigns.map((c, i) => ({
    _idx: i + 1,
    name: c.name,
    campaign_type: c.campaign_type,
    status: c.status,
    total_recipients: c.total_recipients ?? 0,
    emails_sent: c.emails_sent ?? 0,
    emails_opened: c.emails_opened ?? 0,
    created_at: fmtDateShort(c.created_at),
  }));

  if (format === 'pdf') {
    buildPDF({ title: 'Email Campaigns Report', color, columns, rows, filename: 'campaigns_report.pdf' });
  } else {
    buildExcel({ sheetName: 'Campaigns', columns, rows, filename: 'campaigns_report.xlsx' });
  }
  });
}

// ── Users ─────────────────────────────────────────────────────────────────────
export function downloadUsersReport(format, users) {
  return defer(() => {
  const color = [16, 185, 129];
  const columns = [
    { header: '#',           key: '_idx' },
    { header: 'Name',        key: 'name' },
    { header: 'Email',       key: 'email' },
    { header: 'Region',      key: 'region' },
    { header: 'Nationality', key: 'nationality' },
    { header: 'Last Email',  key: 'last_email' },
    { header: 'Status',      key: 'status' },
  ];
  const rows = users.map((u, i) => ({
    _idx: i + 1,
    name: u.name || '—',
    email: u.email || '—',
    region: u.region || '—',
    nationality: u.nationality || '—',
    last_email: u.last_email_sent_date ? fmtDateShort(u.last_email_sent_date) : 'Never',
    status: u.email_opened ? 'Opened' : 'Not Opened',
  }));

  if (format === 'pdf') {
    buildPDF({ title: 'Users Report', color, columns, rows, filename: 'users_report.pdf' });
  } else {
    buildExcel({ sheetName: 'Users', columns, rows, filename: 'users_report.xlsx' });
  }
  });
}

// ── Campaign Performance ──────────────────────────────────────────────────────
export function downloadCampaignPerformanceReport(format, campaigns) {
  return defer(() => {
  const color = [245, 158, 11];
  const columns = [
    { header: '#',          key: '_idx' },
    { header: 'Campaign',   key: 'name' },
    { header: 'Send Date',  key: 'sent_at' },
    { header: 'Sent',       key: 'emailsSent' },
    { header: 'Delivered',  key: 'delivered' },
    { header: 'Opens',      key: 'uniqueOpens' },
    { header: 'Clicks',     key: 'uniqueClicks' },
    { header: 'Bounces',    key: 'bounces' },
    { header: 'Open Rate',  key: 'openRate' },
    { header: 'Click Rate', key: 'clickRate' },
  ];
  const rows = campaigns.map((c, i) => ({
    _idx: i + 1,
    name: c.campaignTitle,
    sent_at: fmtDateShort(c.sendTime),
    emailsSent: c.emailsSent ?? 0,
    delivered: c.delivered ?? 0,
    uniqueOpens: c.uniqueOpens ?? 0,
    uniqueClicks: c.uniqueClicks ?? 0,
    bounces: c.bounces ?? 0,
    openRate: `${c.openRate ?? 0}%`,
    clickRate: `${c.clickRate ?? 0}%`,
  }));

  if (format === 'pdf') {
    buildPDF({ title: 'Campaign Performance Report', color, columns, rows, filename: 'campaign_performance_report.pdf' });
  } else {
    buildExcel({ sheetName: 'Performance', columns, rows, filename: 'campaign_performance_report.xlsx' });
  }
  });
}

// ── Agent Productivity ────────────────────────────────────────────────────────
export function downloadAgentProductivityReport(format, agents) {
  return defer(() => {
  const color = [139, 92, 246];
  const columns = [
    { header: '#',            key: '_idx' },
    { header: 'Agent',        key: 'name' },
    { header: 'Email',        key: 'email' },
    { header: 'Region',       key: 'region' },
    { header: 'Interactions', key: 'total_interactions' },
    { header: 'Opens',        key: 'total_opens' },
    { header: 'Clicks',       key: 'total_clicks' },
    { header: 'Campaigns',    key: 'campaigns_received' },
    { header: 'Open Rate',    key: 'open_rate' },
    { header: 'Bounces',      key: 'total_bounces' },
    { header: 'Last Active',  key: 'last_active' },
  ];
  const rows = agents.map((a, i) => ({
    _idx: i + 1,
    name: a.agent_name || '—',
    email: a.agent_email || '—',
    region: a.region || '—',
    total_interactions: a.total_interactions ?? 0,
    total_opens: a.total_opens ?? 0,
    total_clicks: a.total_clicks ?? 0,
    campaigns_received: a.campaigns_received ?? 0,
    open_rate: `${a.open_rate ?? 0}%`,
    total_bounces: a.total_bounces ?? 0,
    last_active: a.last_interaction_at ? fmtDateShort(a.last_interaction_at) : '—',
  }));

  if (format === 'pdf') {
    buildPDF({ title: 'Agent Productivity Report', color, columns, rows, filename: 'agent_productivity_report.pdf' });
  } else {
    buildExcel({ sheetName: 'Agent Productivity', columns, rows, filename: 'agent_productivity_report.xlsx' });
  }
  });
}

// ── Email Details (opened / not-opened / bounces / clicks / campaigns) ────────
const EMAIL_DETAIL_CFG = {
  opened:       { title: 'Opened Emails Report',     color: [34, 197, 94] },
  'not-opened': { title: 'Not Opened Emails Report', color: [239, 68, 68] },
  bounces:      { title: 'Bounced Emails Report',    color: [249, 115, 22] },
  clicks:       { title: 'Clicked Emails Report',    color: [234, 179, 8] },
  campaigns:    { title: 'All Campaigns Report',     color: [100, 116, 139] },
};

function getEmailDetailColumns(type) {
  const base = [{ header: '#', key: '_idx' }, { header: 'Email', key: 'email' }, { header: 'Campaign', key: 'campaign_title' }];
  const extra = {
    opened:       [{ header: 'Opens', key: 'opens_count' }, { header: 'First Opened', key: 'first_opened_at' }],
    'not-opened': [{ header: 'Sent At', key: 'sent_at' }],
    bounces:      [{ header: 'Bounced At', key: 'bounced_at' }],
    clicks:       [{ header: 'Clicks', key: 'clicks_count' }, { header: 'First Clicked', key: 'first_clicked_at' }],
    campaigns:    [{ header: 'Sent At', key: 'sent_at' }, { header: 'Opened', key: 'did_open' }, { header: 'Clicked', key: 'did_click' }],
  };
  return [...base, ...(extra[type] || [])];
}

function formatEmailDetailCell(key, value) {
  if (key === 'did_open' || key === 'did_click') return value ? 'Yes' : 'No';
  if (key.endsWith('_at') || key === 'sent_at') return fmtDate(value);
  return value ?? '—';
}

export function downloadEmailDetailReport(format, { type, users, campaignTitle = null, allCampaigns = false }) {
  return defer(() => {
  const cfg = EMAIL_DETAIL_CFG[type] || EMAIL_DETAIL_CFG.campaigns;
  const cols = getEmailDetailColumns(type);

  const rows = users.map((u, i) => {
    const row = { _idx: i + 1, email: u.email, campaign_title: campaignTitle || u.campaign_title || u.campaign_id || '—' };
    if (type === 'opened')     { row.opens_count = u.opens_count ?? 1; row.first_opened_at = fmtDate(u.first_opened_at); }
    if (type === 'not-opened') { row.sent_at = fmtDate(u.sent_at); }
    if (type === 'bounces')    { row.bounced_at = fmtDate(u.bounced_at); }
    if (type === 'clicks')     { row.clicks_count = u.clicks_count ?? 1; row.first_clicked_at = fmtDate(u.first_clicked_at); }
    if (type === 'campaigns')  { row.sent_at = fmtDate(u.sent_at); row.did_open = u.did_open ? 'Yes' : 'No'; row.did_click = u.did_click ? 'Yes' : 'No'; }
    return row;
  });

  const subtitle = campaignTitle ? `Campaign: ${campaignTitle}` : allCampaigns ? 'All Campaigns Combined' : '';
  const fileBase = campaignTitle ? `${type}_${campaignTitle.replace(/\s+/g, '_')}` : `${type}_all_campaigns`;

  if (format === 'pdf') {
    buildPDF({ title: cfg.title, subtitle, color: cfg.color, columns: cols, rows, filename: `${fileBase}.pdf` });
  } else {
    // For all-campaigns Excel: group by campaign into separate sheets
    if (allCampaigns && !campaignTitle) {
      const wb = XLSX.utils.book_new();
      const groups = {};
      for (const r of rows) {
        const key = r.campaign_title || 'Unknown';
        if (!groups[key]) groups[key] = [];
        groups[key].push(r);
      }
      const summarySheet = XLSX.utils.json_to_sheet(
        Object.entries(groups).map(([camp, rws], i) => ({ '#': i + 1, Campaign: camp, 'Total Users': rws.length }))
      );
      XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');
      for (const [camp, rws] of Object.entries(groups)) {
        const data = rws.map((r, i) => {
          const obj = { '#': i + 1 };
          for (const c of cols.filter(c => c.key !== '_idx')) obj[c.header] = r[c.key] ?? '—';
          return obj;
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), camp.replace(/[\\/:*?[\]]/g, '').substring(0, 31) || `C${i}`);
      }
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
    } else {
      buildExcel({ sheetName: campaignTitle || cfg.title, columns: cols.filter(c => c.key !== '_idx'), rows, filename: `${fileBase}.xlsx` });
    }
  }
  });
}
