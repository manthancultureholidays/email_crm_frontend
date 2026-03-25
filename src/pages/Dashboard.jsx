import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  FiMail, FiCheckCircle, FiXCircle, FiMousePointer, FiTrendingUp,
  FiGrid, FiRefreshCw, FiChevronRight, FiAlertTriangle, FiClock,
  FiAlertCircle, FiSend, FiBarChart2, FiAward, FiThumbsDown,
} from 'react-icons/fi';
import { fetchDashboardStats, fetchCampaignComparison } from '../store/dashboardSlice';
import DownloadReportButton from '../components/DownloadReportButton';
import { downloadDashboardReport } from '../services/reportDownload';
import '../styles/Dashboard.css';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function timeAgo(ts) {
  if (!ts) return null;
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const Dashboard = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { stats, loading, error, lastUpdated, campaigns, campaignsLoading } = useSelector((s) => s.dashboard);
  const [, setTick] = useState(0);

  useEffect(() => {
    dispatch(fetchDashboardStats());
    dispatch(fetchCampaignComparison());
    const iv = setInterval(() => {
      dispatch(fetchDashboardStats());
      dispatch(fetchCampaignComparison());
    }, 2 * 60 * 1000);
    return () => clearInterval(iv);
  }, [dispatch]);

  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const statCards = [
    { title: 'Sent',       value: stats?.totalEmailsSent  ?? 0,         icon: <FiMail />,        color: '#06b6d4', bg: 'linear-gradient(135deg,#cffafe,#a5f3fc)' },
    { title: 'Delivered',  value: stats?.emailsDelivered  ?? 0,         icon: <FiSend />,        color: '#10b981', bg: 'linear-gradient(135deg,#d1fae5,#a7f3d0)' },
    { title: 'Opened',     value: stats?.emailsOpened     ?? 0,         icon: <FiCheckCircle />, color: '#3b82f6', bg: 'linear-gradient(135deg,#dbeafe,#bfdbfe)', route: '/dashboard/email-details/opened',     clickable: true },
    { title: 'Not Opened', value: stats?.emailsNotOpened  ?? 0,         icon: <FiXCircle />,     color: '#ef4444', bg: 'linear-gradient(135deg,#fee2e2,#fecaca)', route: '/dashboard/email-details/not-opened', clickable: true },
    { title: 'Bounces',    value: stats?.totalBounces     ?? 0,         icon: <FiAlertCircle />, color: '#f97316', bg: 'linear-gradient(135deg,#ffedd5,#fed7aa)', route: '/dashboard/email-details/bounces',    clickable: true },
    { title: 'Clicks',     value: stats?.totalClicks      ?? 0,         icon: <FiMousePointer />,color: '#f59e0b', bg: 'linear-gradient(135deg,#fef3c7,#fde68a)', route: '/dashboard/email-details/clicks',     clickable: true },
    { title: 'Click Rate', value: `${stats?.clickRate     ?? '0.00'}%`, icon: <FiBarChart2 />,   color: '#8b5cf6', bg: 'linear-gradient(135deg,#ede9fe,#ddd6fe)' },
    { title: 'Open Rate',  value: `${stats?.openRate      ?? '0.00'}%`, icon: <FiTrendingUp />,  color: '#ec4899', bg: 'linear-gradient(135deg,#fce7f3,#fbcfe8)' },
    { title: 'Campaigns',  value: stats?.totalCampaigns   ?? 0,         icon: <FiGrid />,        color: '#64748b', bg: 'linear-gradient(135deg,#f1f5f9,#e2e8f0)',  route: '/dashboard/email-details/campaigns',  clickable: true },
  ];

  const scored = campaigns.filter(c => c.emailsSent > 0);
  const bestRate  = scored.length     ? Math.max(...scored.map(c => c.openRate)) : null;
  const worstRate = scored.length > 1 ? Math.min(...scored.map(c => c.openRate)) : null;
  const bestList  = bestRate  !== null ? scored.filter(c => c.openRate === bestRate)  : [];
  const worstList = worstRate !== null ? scored.filter(c => c.openRate === worstRate) : [];

  const doughnutData = {
    labels: ['Opened', 'Not Opened'],
    datasets: [{ data: stats ? [stats.emailsOpened, stats.emailsNotOpened] : [0, 1], backgroundColor: ['#10b981','#ef4444'], borderWidth: 0, hoverOffset: 5 }],
  };

  const overviewBarData = {
    labels: ['Sent','Delivered','Opened','Clicks','Bounces'],
    datasets: [{
      label: 'Count',
      data: stats ? [stats.totalEmailsSent, stats.emailsDelivered, stats.emailsOpened, stats.totalClicks, stats.totalBounces] : [0,0,0,0,0],
      backgroundColor: ['#3b82f6','#10b981','#06b6d4','#f59e0b','#f97316'],
      borderRadius: 7,
      borderSkipped: false,
    }],
  };

  const topCampaigns = campaigns.slice(0, 6);
  const campaignCompareData = {
    labels: topCampaigns.map(c => c.campaignTitle.length > 16 ? c.campaignTitle.slice(0, 16) + '…' : c.campaignTitle),
    datasets: [
      { label: 'Sent',      data: topCampaigns.map(c => c.emailsSent),   backgroundColor: '#3b82f6', borderRadius: 4, borderSkipped: false },
      { label: 'Delivered', data: topCampaigns.map(c => c.delivered),    backgroundColor: '#10b981', borderRadius: 4, borderSkipped: false },
      { label: 'Opened',    data: topCampaigns.map(c => c.uniqueOpens),  backgroundColor: '#06b6d4', borderRadius: 4, borderSkipped: false },
      { label: 'Clicks',    data: topCampaigns.map(c => c.uniqueClicks), backgroundColor: '#f59e0b', borderRadius: 4, borderSkipped: false },
      { label: 'Bounces',   data: topCampaigns.map(c => c.bounces),      backgroundColor: '#f97316', borderRadius: 4, borderSkipped: false },
    ],
  };

  const legendOpts = { position: 'bottom', labels: { padding: 8, font: { size: 10 }, usePointStyle: true, boxWidth: 7 } };

  const baseOpts = { responsive: true, maintainAspectRatio: false, plugins: { legend: legendOpts } };

  const barOpts = {
    ...baseOpts,
    scales: {
      y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { color: '#64748b', font: { size: 10 } } },
      x: { grid: { display: false }, ticks: { color: '#64748b', font: { size: 10 } } },
    },
  };

  const campaignBarOpts = {
    ...barOpts,
    plugins: {
      ...barOpts.plugins,
      tooltip: {
        callbacks: {
          afterBody: (items) => {
            const c = topCampaigns[items[0]?.dataIndex];
            return c ? [`Open Rate: ${c.openRate}%`, `Click Rate: ${c.clickRate}%`] : [];
          },
        },
      },
    },
  };

  if (loading && !stats) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <p>Loading analytics...</p>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="loading-container">
        <FiAlertTriangle size={36} color="#ef4444" />
        <h3 className="error-title">Mailchimp Unavailable</h3>
        <p className="error-msg">{error}</p>
        <button className="refresh-btn" onClick={() => dispatch(fetchDashboardStats())}><FiRefreshCw /> Retry</button>
      </div>
    );
  }

  if (!loading && !stats) {
    return (
      <div className="loading-container">
        <FiAlertTriangle size={36} color="#94a3b8" />
        <h3 className="error-title">No Data Available</h3>
        <p className="error-msg">No analytics data found. Try refreshing or check your Mailchimp connection.</p>
        <button className="refresh-btn" onClick={() => { dispatch(fetchDashboardStats()); dispatch(fetchCampaignComparison()); }}><FiRefreshCw /> Refresh</button>
      </div>
    );
  }

  return (
    <div className="dashboard-container">

      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-header-icon"><FiGrid size={20} /></div>
        <div>
          <h1>Email Analytics</h1>
          <p className="dashboard-header-sub">Overview of your email campaign performance</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
          {lastUpdated && <span className="last-updated"><FiClock size={11} />Updated {timeAgo(lastUpdated)}</span>}
          {loading && <span className="syncing-badge"><span className="sync-dot" />Syncing...</span>}
          <button
            className="dashboard-refresh-btn"
            onClick={() => { dispatch(fetchDashboardStats()); dispatch(fetchCampaignComparison()); }}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh dashboard"
          >
            <FiRefreshCw size={13} className={loading ? 'spin' : ''} />
          </button>
          <DownloadReportButton
            onDownload={(fmt) => downloadDashboardReport(fmt, { stats, campaigns })}
          />
        </div>
      </div>

      {/* Stat cards */}
      <div className="stats-grid">
        {statCards.map((card, i) => (
          <div
            key={i}
            className={`stat-card${card.clickable ? ' clickable' : ''}`}
            style={{ '--card-color': card.color, '--card-bg': card.bg }}
            onClick={() => card.clickable && navigate(card.route)}
            {...(card.clickable && {
              role: 'button',
              tabIndex: 0,
              onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && navigate(card.route),
            })}
          >
            <div className="stat-icon-wrap">{card.icon}</div>
            <div className="stat-body">
              <span className="stat-title">{card.title}</span>
              <span className="stat-value">{card.value}</span>
            </div>
            {card.clickable && <div className="stat-arrow"><FiChevronRight /></div>}
          </div>
        ))}
      </div>

      {/* Charts + performer */}
      <div className="main-row">
        <div className="chart-card">
          <h3>Open vs Not Opened</h3>
          <div className="chart-wrapper">
            <Doughnut data={doughnutData} options={baseOpts} />
          </div>
        </div>

        <div className="chart-card">
          <h3>Overview</h3>
          <div className="chart-wrapper">
            <Bar data={overviewBarData} options={barOpts} />
          </div>
        </div>

        <div className="performer-panel">
          <div className="performer-card best">
            <div className="performer-icon"><FiAward /></div>
            <div className="performer-body">
              <span className="performer-label">
                Best Performer{bestList.length > 1 ? ` (${bestList.length} tied)` : ''}
              </span>
              {bestList.length === 0 && <span className="performer-name">—</span>}
              {bestList.map((c, i) => (
                <div key={c.campaignId} className={`performer-tie-row${i > 0 ? ' with-divider' : ''}`}>
                  <span className="performer-name" title={c.campaignTitle}>{c.campaignTitle}</span>
                  <div className="performer-stats">
                    <span>Open {c.openRate}%</span>
                    <span>Click {c.clickRate}%</span>
                    <span>{c.emailsSent} sent</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="performer-card worst">
            <div className="performer-icon"><FiThumbsDown /></div>
            <div className="performer-body">
              <span className="performer-label">
                Needs Attention{worstList.length > 1 ? ` (${worstList.length} tied)` : ''}
              </span>
              {worstList.length === 0 && <span className="performer-name">—</span>}
              {worstList.map((c, i) => (
                <div key={c.campaignId} className={`performer-tie-row${i > 0 ? ' with-divider' : ''}`}>
                  <span className="performer-name" title={c.campaignTitle}>{c.campaignTitle}</span>
                  <div className="performer-stats">
                    <span>Open {c.openRate}%</span>
                    <span>Click {c.clickRate}%</span>
                    <span>{c.emailsSent} sent</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Campaign comparison */}
      <div className="chart-card campaign-compare-card">
        <div className="campaign-compare-header">
          <h3>Compare Campaigns</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {campaigns.length > 6 && (
              <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>Showing top 6 of {campaigns.length}</span>
            )}
            {campaignsLoading && <span className="syncing-badge"><span className="sync-dot" />Loading...</span>}
          </div>
        </div>
        {topCampaigns.length === 0 && !campaignsLoading ? (
          <p className="no-campaigns">No campaign data yet — syncing in background.</p>
        ) : (
          <div className="chart-wrapper campaign-chart-wrapper">
            <Bar data={campaignCompareData} options={campaignBarOpts} />
          </div>
        )}
      </div>

    </div>
  );
};

export default Dashboard;
