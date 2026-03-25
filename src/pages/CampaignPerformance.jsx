import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
  FiSearch, FiRefreshCw, FiTrendingUp, FiTrendingDown,
  FiChevronUp, FiChevronDown, FiCalendar, FiX, FiBarChart2,
} from 'react-icons/fi';
import api from '../services/authService';
import DownloadReportButton from '../components/DownloadReportButton';
import Pagination from '../components/Pagination';
import '../components/Pagination.css';
import { downloadCampaignPerformanceReport } from '../services/reportDownload';
import '../styles/CampaignPerformance.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

function fmt(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function pct(val) {
  return typeof val === 'number' ? `${val.toFixed(1)}%` : '—';
}

const SORT_KEYS = ['campaignTitle', 'emailsSent', 'delivered', 'uniqueOpens', 'uniqueClicks', 'bounces', 'openRate', 'clickRate', 'sendTime'];

export default function CampaignPerformance() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [search, setSearch]       = useState('');
  const [sortKey, setSortKey]     = useState('sendTime');
  const [sortDir, setSortDir]     = useState('desc');
  const [dateFrom, setDateFrom]   = useState('');
  const [dateTo, setDateTo]       = useState('');
  const [page, setPage]           = useState(1);
  const [trendWindow, setTrendWindow] = useState(12);
  const PAGE_SIZE = 10;

  const load = () => {
    setLoading(true);
    setError(null);
    api.get('/dashboard/campaigns/comparison')
      .then(res => setCampaigns(res.data.data || []))
      .catch(err => setError(err?.response?.data?.message || 'Failed to load campaign data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    let rows = campaigns;

    if (dateFrom) {
      const from = new Date(dateFrom);
      rows = rows.filter(c => c.sendTime && new Date(c.sendTime) >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      rows = rows.filter(c => c.sendTime && new Date(c.sendTime) <= to);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(c => c.campaignTitle?.toLowerCase().includes(q));
    }

    return [...rows].sort((a, b) => {
      const av = a[sortKey] ?? '';
      const bv = b[sortKey] ?? '';
      if (typeof av === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [campaigns, search, dateFrom, dateTo, sortKey, sortDir]);

  // Reset to page 1 whenever filters/sort change
  useEffect(() => { setPage(1); }, [search, dateFrom, dateTo, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Trend chart: chronological order, up to trendWindow campaigns
  const trendData = useMemo(() => {
    const all = [...filtered]
      .filter(c => c.sendTime)
      .sort((a, b) => new Date(a.sendTime) - new Date(b.sendTime));
    const sorted = trendWindow === 'all' ? all : all.slice(-trendWindow);

    return {
      labels: sorted.map(c =>
        c.campaignTitle.length > 14 ? c.campaignTitle.slice(0, 14) + '…' : c.campaignTitle
      ),
      datasets: [
        {
          label: 'Open Rate %',
          data: sorted.map(c => c.openRate),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: 'Click Rate %',
          data: sorted.map(c => c.clickRate),
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245,158,11,0.08)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  }, [filtered, trendWindow]);

  const trendOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: { size: 11 }, usePointStyle: true, padding: 12 } },
      tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%` } },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: v => `${v}%`, font: { size: 10 }, color: '#64748b' }, grid: { color: '#f1f5f9' } },
      x: { ticks: { font: { size: 10 }, color: '#64748b' }, grid: { display: false } },
    },
  };

  function toggleSort(key) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  }

  function SortIcon({ k }) {
    if (sortKey !== k) return <FiChevronDown size={11} className="cp-sort-icon inactive" />;
    return sortDir === 'asc' ? <FiChevronUp size={11} className="cp-sort-icon" /> : <FiChevronDown size={11} className="cp-sort-icon" />;
  }

  function clearFilters() {
    setDateFrom(''); setDateTo(''); setSearch(''); setPage(1);
  }

  const hasFilters = dateFrom || dateTo || search.trim();

  // Summary stats from filtered set
  const summary = useMemo(() => {
    if (!filtered.length) return null;
    const avgOpen  = filtered.reduce((s, c) => s + (c.openRate  || 0), 0) / filtered.length;
    const avgClick = filtered.reduce((s, c) => s + (c.clickRate || 0), 0) / filtered.length;
    const totalSent = filtered.reduce((s, c) => s + (c.emailsSent || 0), 0);
    return { avgOpen, avgClick, totalSent, count: filtered.length };
  }, [filtered]);

  return (
    <div className="cp-container">
      {/* Header */}
      <div className="cp-header">
        <div className="cp-header-icon"><FiBarChart2 size={20} /></div>
        <div className="cp-header-info">
          <h1>Campaign Performance</h1>
          <p>Analyze open rates, click rates and engagement trends across campaigns</p>
        </div>
        <button className="cp-refresh-btn" onClick={load} disabled={loading}>
          <FiRefreshCw className={loading ? 'spin' : ''} />
        </button>
        <DownloadReportButton onDownload={(fmt) => downloadCampaignPerformanceReport(fmt, filtered)} />
      </div>

      {/* Filters */}
      <div className="cp-filters">
        <div className="cp-search-wrap">
          <FiSearch size={13} />
          <input
            type="text"
            placeholder="Search campaign..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="cp-date-wrap">
          <FiCalendar size={13} />
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} title="From date" />
          <span className="cp-date-sep">→</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} title="To date" />
        </div>
        {hasFilters && (
          <button className="cp-clear-btn" onClick={clearFilters}>
            <FiX size={12} /> Clear
          </button>
        )}
        <span className="cp-result-count">{filtered.length} campaign{filtered.length !== 1 ? 's' : ''}</span>
        {filtered.length > PAGE_SIZE && (
          <span className="cp-result-count">Page {page}/{totalPages}</span>
        )}
      </div>

      {loading ? (
        <div className="cp-loading"><div className="cp-spinner" /><p>Loading campaigns...</p></div>
      ) : error ? (
        <div className="cp-empty"><h3>Error</h3><p>{error}</p><button className="cp-refresh-btn" onClick={load}>Retry</button></div>
      ) : filtered.length === 0 ? (
        <div className="cp-empty"><h3>No campaigns found</h3><p>{hasFilters ? 'Try adjusting your filters.' : 'No data yet.'}</p></div>
      ) : (
        <>
          {/* Summary pills */}
          {summary && (
            <div className="cp-summary-row">
              <div className="cp-summary-pill">
                <span className="cp-pill-label">Campaigns</span>
                <span className="cp-pill-value">{summary.count}</span>
              </div>
              <div className="cp-summary-pill">
                <span className="cp-pill-label">Total Sent</span>
                <span className="cp-pill-value">{summary.totalSent.toLocaleString()}</span>
              </div>
              <div className="cp-summary-pill blue">
                <FiTrendingUp size={13} />
                <span className="cp-pill-label">Avg Open Rate</span>
                <span className="cp-pill-value">{summary.avgOpen.toFixed(1)}%</span>
              </div>
              <div className="cp-summary-pill amber">
                <FiTrendingUp size={13} />
                <span className="cp-pill-label">Avg Click Rate</span>
                <span className="cp-pill-value">{summary.avgClick.toFixed(1)}%</span>
              </div>
            </div>
          )}

          {/* Trend chart */}
          <div className="cp-chart-card">
            <div className="cp-chart-header">
              <h3>Open Rate &amp; Click Rate Trend</h3>
              <div className="cp-trend-window">
                {[12, 24, 'all'].map(n => (
                  <button
                    key={n}
                    className={`cp-tw-btn ${trendWindow === n ? 'active' : ''}`}
                    onClick={() => setTrendWindow(n)}
                  >
                    {n === 'all' ? 'All' : `Last ${n}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="cp-chart-wrap">
              <Line data={trendData} options={trendOpts} />
            </div>
          </div>

          {/* Table + Pagination — scrollable */}
          <div className="cp-scroll-area">
            {/* Table */}
            <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th className="cp-th-num">#</th>
                  {[
                    { key: 'campaignTitle', label: 'Campaign' },
                    { key: 'sendTime',      label: 'Send Date' },
                    { key: 'emailsSent',    label: 'Sent' },
                    { key: 'delivered',     label: 'Delivered' },
                    { key: 'uniqueOpens',   label: 'Opens' },
                    { key: 'uniqueClicks',  label: 'Clicks' },
                    { key: 'bounces',       label: 'Bounces' },
                    { key: 'openRate',      label: 'Open Rate' },
                    { key: 'clickRate',     label: 'Click Rate' },
                  ].map(col => (
                    <th key={col.key} className="cp-th-sortable" onClick={() => toggleSort(col.key)}>
                      {col.label} <SortIcon k={col.key} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((c, i) => {
                  const openGood  = c.openRate  >= 20;
                  const clickGood = c.clickRate >= 2;
                  return (
                    <tr key={c.campaignId}>
                      <td className="cp-td-num">{(page - 1) * PAGE_SIZE + i + 1}</td>
                      <td className="cp-td-title" title={c.campaignTitle}>{c.campaignTitle}</td>
                      <td className="cp-td-date">{fmt(c.sendTime)}</td>
                      <td>{(c.emailsSent || 0).toLocaleString()}</td>
                      <td>{(c.delivered  || 0).toLocaleString()}</td>
                      <td>{(c.uniqueOpens  || 0).toLocaleString()}</td>
                      <td>{(c.uniqueClicks || 0).toLocaleString()}</td>
                      <td>
                        <span className="cp-bounce-val">{(c.bounces || 0).toLocaleString()}</span>
                      </td>
                      <td>
                        <span className={`cp-rate-badge ${openGood ? 'good' : 'bad'}`}>
                          {openGood ? <FiTrendingUp size={10} /> : <FiTrendingDown size={10} />}
                          {pct(c.openRate)}
                        </span>
                      </td>
                      <td>
                        <span className={`cp-rate-badge ${clickGood ? 'good' : 'bad'}`}>
                          {clickGood ? <FiTrendingUp size={10} /> : <FiTrendingDown size={10} />}
                          {pct(c.clickRate)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              itemLabel="campaigns"
              onChange={setPage}
            />
          </div>{/* end cp-scroll-area */}
        </>
      )}
    </div>
  );
}
