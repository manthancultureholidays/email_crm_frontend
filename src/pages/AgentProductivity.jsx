import { useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiUsers, FiTrendingUp, FiMousePointer, FiBarChart2,
  FiX, FiChevronUp, FiChevronDown, FiSearch, FiMail,
  FiActivity, FiRefreshCw,
} from 'react-icons/fi';
import {
  fetchProductivitySummary, fetchProductivityLeaderboard,
  fetchAgentDetail, clearAgentDetail,
} from '../store/agentProductivitySlice';
import DownloadReportButton from '../components/DownloadReportButton';
import Pagination from '../components/Pagination';
import '../components/Pagination.css';
import { downloadAgentProductivityReport } from '../services/reportDownload';
import Toast, { useToast } from '../components/Toast';
import '../styles/AgentProductivity.css';

// -- Stat card --
const StatCard = ({ icon, label, value, sub, color }) => (
  <div className={`ap-stat-card ap-stat-card--${color}`}>
    <div className="ap-stat-icon">{icon}</div>
    <div className="ap-stat-body">
      <div className="ap-stat-value">{value ?? '-'}</div>
      <div className="ap-stat-label">{label}</div>
      {sub && <div className="ap-stat-sub">{sub}</div>}
    </div>
  </div>
);

// -- Interaction bar --
const InteractionBar = ({ value, max }) => {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="ap-ibar-wrap">
      <div className="ap-ibar-track">
        <div className="ap-ibar-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="ap-ibar-val">{value}</span>
    </div>
  );
};

// -- Rank badge --
const RankBadge = ({ rank }) => {
  const cls = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : 'plain';
  return <span className={`ap-rank-badge ap-rank-badge--${cls}`}>{rank}</span>;
};

// -- Mini bar chart --
const CHART_H = 100;
const LABEL_H = 16;
const TOP_PAD = 16;
const SVG_H   = TOP_PAD + CHART_H + LABEL_H;
const PAD_L   = 12;

const PLACEHOLDER_CAMPAIGNS = [
  { campaign_id: 'p1', campaign_title: 'Sample 1', opens: 1, clicks: 0 },
  { campaign_id: 'p2', campaign_title: 'Sample 2', opens: 1, clicks: 0 },
];

const CampaignChart = ({ campaigns }) => {
  const isEmpty  = !campaigns.length;
  const data     = isEmpty ? PLACEHOLDER_CAMPAIGNS : campaigns;
  const wrapRef  = useRef(null);
  const [svgW, setSvgW] = useState(300);

  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver(([e]) => setSvgW(e.contentRect.width || 300));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const usableW  = svgW - PAD_L * 2;
  const groupW   = Math.max(20, usableW / data.length);
  const barW     = Math.max(6, Math.floor(groupW * 0.35));
  const barGap   = Math.max(2, Math.floor(groupW * 0.08));
  const maxVal   = Math.max(1, ...data.flatMap(c => [c.opens || 0, c.clicks || 0]));
  const baseline = TOP_PAD + CHART_H;

  return (
    <div className="ap-chart-wrap" ref={wrapRef} style={{ position: 'relative' }}>
      <svg width={svgW} height={SVG_H} className="ap-chart-svg" style={{ opacity: isEmpty ? 0.25 : 1 }}>
        <line x1={0} y1={baseline} x2={svgW} y2={baseline} stroke="#e2e8f0" strokeWidth={1} />

        {data.map((c, i) => {
          const opens  = c.opens  || 0;
          const clicks = c.clicks || 0;
          const openH  = Math.max(opens  > 0 ? 4 : 0, Math.round((opens  / maxVal) * CHART_H));
          const clkH   = Math.max(clicks > 0 ? 4 : 0, Math.round((clicks / maxVal) * CHART_H));
          const gx     = PAD_L + i * groupW + (groupW - barW * 2 - barGap) / 2;
          const openY  = baseline - openH;
          const clkY   = baseline - clkH;
          const label  = (c.campaign_title || c.campaign_id || '').slice(0, 7);

          return (
            <g key={c.campaign_id ?? i}>
              <rect x={gx} y={openY} width={barW} height={openH} rx={2} fill="#14b8a6" opacity={0.85}>
                <title>{c.campaign_title || c.campaign_id} - Opens: {opens}</title>
              </rect>
              {opens > 0 && (
                <text x={gx + barW / 2} y={openY - 3} textAnchor="middle" fontSize={9} fill="#0f766e" fontWeight={700}>{opens}</text>
              )}
              <rect x={gx + barW + barGap} y={clkY} width={barW} height={clkH} rx={2} fill="#667eea" opacity={0.85}>
                <title>{c.campaign_title || c.campaign_id} - Clicks: {clicks}</title>
              </rect>
              {clicks > 0 && (
                <text x={gx + barW + barGap + barW / 2} y={clkY - 3} textAnchor="middle" fontSize={9} fill="#4f46e5" fontWeight={700}>{clicks}</text>
              )}
              <text x={PAD_L + i * groupW + groupW / 2} y={baseline + 12} textAnchor="middle" fontSize={9} fill="#94a3b8">{label}</text>
            </g>
          );
        })}
      </svg>

      {isEmpty && (
        <div className="ap-chart-placeholder">
          <FiBarChart2 size={18} />
          <span>No campaign data available</span>
        </div>
      )}

      <div className="ap-chart-legend" style={{ opacity: isEmpty ? 0.4 : 1 }}>
        <span><span className="ap-chart-dot" style={{ background: '#14b8a6' }} />Opens</span>
        <span><span className="ap-chart-dot" style={{ background: '#667eea' }} />Clicks</span>
      </div>
    </div>
  );
};

// -- Main --
const AgentProductivity = () => {
  const dispatch = useDispatch();
  const { summary, leaderboard, agentDetail, loading, detailLoading } =
    useSelector(s => s.agentProductivity);

  const { toasts, show: showToast, dismiss } = useToast();
  const detailModalRef = useRef(null);
  useFocusTrap(detailModalRef, !!(agentDetail || detailLoading));

  const [search, setSearch]             = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterRate, setFilterRate]     = useState('');
  const [sortKey, setSortKey]           = useState('total_interactions');
  const [sortDir, setSortDir]           = useState('desc');
  const [page, setPage]                 = useState(1);
  const PAGE_SIZE = 10;

  const regions = [...new Set(leaderboard.map(a => a.region).filter(Boolean))].sort();

  const load = async ({ silent = false } = {}) => {
    const results = await Promise.allSettled([
      dispatch(fetchProductivitySummary()).unwrap(),
      dispatch(fetchProductivityLeaderboard()).unwrap(),
    ]);
    const failed = results.some(r => r.status === 'rejected');
    if (!silent) {
      showToast(
        failed ? 'Failed to refresh data.' : 'Agent productivity data refreshed.',
        failed ? 'error' : 'success'
      );
    }
  };

  useEffect(() => {
    load({ silent: true });
  }, [dispatch]);

  const openDetail  = (email) => dispatch(fetchAgentDetail(email));
  const closeDetail = () => dispatch(clearAgentDetail());

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
  };

  const SortIcon = ({ k }) => sortKey === k
    ? (sortDir === 'asc' ? <FiChevronUp size={11} /> : <FiChevronDown size={11} />)
    : <FiChevronDown size={11} className="ap-sort-inactive" />;

  const filtered = leaderboard
    .filter(a => {
      const q = search.toLowerCase();
      const matchSearch = !q ||
        (a.agent_name  || '').toLowerCase().includes(q) ||
        (a.agent_email || '').toLowerCase().includes(q) ||
        (a.region      || '').toLowerCase().includes(q);
      const matchRegion = !filterRegion || (a.region || '') === filterRegion;
      const matchRate   = !filterRate ||
        (filterRate === 'good' ? parseFloat(a.open_rate) >= 20 : parseFloat(a.open_rate) < 20);
      return matchSearch && matchRegion && matchRate;
    })
    .sort((a, b) => {
      const av = parseFloat(a[sortKey]) || 0;
      const bv = parseFloat(b[sortKey]) || 0;
      return sortDir === 'asc' ? av - bv : bv - av;
    });

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage    = Math.min(page, totalPages);
  const paged       = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const maxInteractions = filtered.length > 0
    ? Math.max(...filtered.map(a => a.total_interactions || 0))
    : 1;

  return (
    <div className="ap-page">

      {/* Header */}
      <div className="ap-header">
        <div className="ap-header-left">
          <div className="ap-header-icon"><FiBarChart2 size={20} /></div>
          <div>
            <h1>Agent Productivity</h1>
            <p>Ranked by Mailchimp interactions - most engaged to least</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <DownloadReportButton onDownload={(fmt) => downloadAgentProductivityReport(fmt, filtered)} />
          <button className="ap-refresh-btn" onClick={load} disabled={loading} aria-label="Refresh agent productivity data">
            <FiRefreshCw size={14} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="ap-stats-row">
        <StatCard icon={<FiUsers size={18} />}        color="indigo" label="Total Agents"       value={loading && !summary ? null : summary?.total_agents}       sub={loading && !summary ? null : `${summary?.engaged_agents ?? 0} engaged`} />
        <StatCard icon={<FiActivity size={18} />}     color="purple" label="Total Interactions" value={loading && !summary ? null : summary?.total_interactions} sub={loading && !summary ? null : 'opens + clicks'} />
        <StatCard icon={<FiTrendingUp size={18} />}   color="teal"   label="Total Opens"        value={loading && !summary ? null : summary?.total_opens} />
        <StatCard icon={<FiMousePointer size={18} />} color="rose"   label="Total Clicks"       value={loading && !summary ? null : summary?.total_clicks} />
        <StatCard icon={<FiMail size={18} />}         color="blue"   label="Campaigns Tracked"  value={loading && !summary ? null : summary?.total_campaigns} />
      </div>

      {/* Leaderboard */}
      <div className="ap-card ap-card--table">
        <div className="ap-card-header ap-card-header--row">
          <div className="ap-card-header-left">
            <FiActivity size={14} />
            <span>Interaction Leaderboard</span>
            {!loading && <span className="ap-count-badge">{filtered.length} agents</span>}
          </div>
          <div className="ap-filters">
            <div className="ap-search">
              <FiSearch size={13} />
              <input placeholder="Search by name, email or region..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
              {search && <button onClick={() => { setSearch(''); setPage(1); }}><FiX size={12} /></button>}
            </div>
            <select className="ap-filter-select" value={filterRegion} onChange={e => { setFilterRegion(e.target.value); setPage(1); }}>
              <option value="">All Regions</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <select className="ap-filter-select" value={filterRate} onChange={e => { setFilterRate(e.target.value); setPage(1); }}>
              <option value="">All Open Rates</option>
              <option value="good">Good (&ge;20%)</option>
              <option value="low">Low (&lt;20%)</option>
            </select>
            {(filterRegion || filterRate) && (
              <button className="ap-filter-clear" onClick={() => { setFilterRegion(''); setFilterRate(''); setPage(1); }}>
                <FiX size={12} /> Clear
              </button>
            )}
          </div>
        </div>

        {(() => {
          if (loading && !leaderboard.length) {
            return <div className="ap-loading"><div className="spinner" /><span>Loading from Mailchimp data...</span></div>;
          }
          if (filtered.length === 0) {
            return (
              <div className="ap-empty-state">
                <FiActivity size={36} />
                <p>{search ? 'No agents match your search.' : 'No Mailchimp interaction data found. Run a sync first.'}</p>
              </div>
            );
          }
          return (
            <>
              <div className="ap-table-wrap">
                <table className="ap-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Agent</th>
                      <th>Region</th>
                      <th className="ap-sortable" onClick={() => handleSort('total_interactions')}>Interactions <SortIcon k="total_interactions" /></th>
                      <th className="ap-sortable" onClick={() => handleSort('total_opens')}>Opens <SortIcon k="total_opens" /></th>
                      <th className="ap-sortable" onClick={() => handleSort('total_clicks')}>Clicks <SortIcon k="total_clicks" /></th>
                      <th className="ap-sortable" onClick={() => handleSort('campaigns_received')}>Campaigns <SortIcon k="campaigns_received" /></th>
                      <th className="ap-sortable" onClick={() => handleSort('open_rate')}>Open % <SortIcon k="open_rate" /></th>
                      <th className="ap-sortable" onClick={() => handleSort('total_bounces')}>Bounces <SortIcon k="total_bounces" /></th>
                      <th>Last Active</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((a, i) => {
                      const globalRank = (safePage - 1) * PAGE_SIZE + i + 1;
                      return (
                        <tr key={a.agent_id} className={globalRank <= 3 ? 'ap-row-top' : ''}>
                          <td><RankBadge rank={globalRank} /></td>
                          <td>
                            <div className="ap-agent-cell">
                              <div className="ap-avatar" style={{ background: avatarGradient(globalRank - 1) }}>
                                {(a.agent_name || '?')[0].toUpperCase()}
                              </div>
                              <div>
                                <div className="ap-agent-name">{a.agent_name || '-'}</div>
                                <div className="ap-agent-email">{a.agent_email}</div>
                              </div>
                            </div>
                          </td>
                          <td><span className="ap-badge">{a.region || '-'}</span></td>
                          <td><InteractionBar value={a.total_interactions || 0} max={maxInteractions} /></td>
                          <td className="ap-num ap-num--open">{a.total_opens || 0}</td>
                          <td className="ap-num ap-num--click">{a.total_clicks || 0}</td>
                          <td className="ap-num">{a.campaigns_received || 0}</td>
                          <td>
                            <span className={`ap-rate-pill ${parseFloat(a.open_rate) >= 20 ? 'good' : 'low'}`}>
                              {parseFloat(a.open_rate) >= 20 ? '▲' : '▼'} {a.open_rate}%
                            </span>
                          </td>
                          <td className={`ap-num ${a.total_bounces > 0 ? 'ap-num--bounce' : ''}`}>
                            {a.total_bounces || 0}
                          </td>
                          <td className="ap-date">
                            {a.last_interaction_at
                              ? new Date(a.last_interaction_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                              : '-'}
                          </td>
                          <td>
                            <button className="ap-detail-btn" onClick={() => openDetail(a.agent_email)}>Detail</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                itemLabel="agents"
                onChange={setPage}
              />
            </>
          );
        })()}
      </div>

      {/* Agent Detail Modal */}
      {(agentDetail || detailLoading) && (
        <div className="ap-overlay" onClick={closeDetail}>
          <div className="ap-modal" onClick={e => e.stopPropagation()} ref={detailModalRef} role="dialog" aria-modal="true" aria-label="Agent Interaction Detail">
            <div className="ap-modal-header">
              <div className="ap-modal-header-left">
                <FiActivity size={15} />
                <span>Agent Interaction Detail</span>
              </div>
              <button className="ap-close-btn" onClick={closeDetail} aria-label="Close detail"><FiX size={14} /></button>
            </div>

            {detailLoading
              ? <div className="ap-loading"><div className="spinner" /><span>Loading...</span></div>
              : agentDetail && (
                <div className="ap-modal-body">
                  <div className="ap-modal-agent">
                    <div className="ap-modal-avatar">{(agentDetail.agent?.name || '?')[0].toUpperCase()}</div>
                    <div>
                      <div className="ap-modal-name">{agentDetail.agent?.name}</div>
                      <div className="ap-modal-meta">{agentDetail.agent?.email} &middot; {agentDetail.agent?.region || 'No region'}</div>
                    </div>
                  </div>

                  <div className="ap-modal-stats">
                    {[
                      { label: 'Campaigns',    value: agentDetail.campaigns.length },
                      { label: 'Total Opens',  value: agentDetail.campaigns.reduce((s, c) => s + (c.opens  || 0), 0) },
                      { label: 'Total Clicks', value: agentDetail.campaigns.reduce((s, c) => s + (c.clicks || 0), 0) },
                    ].map(s => (
                      <div key={s.label} className="ap-modal-stat">
                        <div className="ap-modal-stat-val">{s.value}</div>
                        <div className="ap-modal-stat-lbl">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="ap-modal-logs-title">Opens vs Clicks per Campaign</div>
                  <div className="ap-chart-scroll">
                    <CampaignChart campaigns={agentDetail.campaigns} />
                  </div>

                  <div className="ap-modal-logs-title">Campaign Interactions (from Mailchimp)</div>
                  {agentDetail.campaigns.length === 0
                    ? <div className="ap-empty-sm">No campaign interactions found.</div>
                    : (
                      <div className="ap-modal-logs">
                        {agentDetail.campaigns.map(c => (
                          <div key={c.campaign_id} className="ap-log-row">
                            <div className="ap-log-name" title={c.campaign_title}>
                              {c.campaign_title || c.campaign_id}
                            </div>
                            <div className="ap-log-badges">
                              <span className={`ap-log-badge ${c.opens  > 0 ? 'green' : 'gray'}`}>
                                <FiTrendingUp size={10} /> {c.opens} open{c.opens !== 1 ? 's' : ''}
                              </span>
                              <span className={`ap-log-badge ${c.clicks > 0 ? 'blue' : 'gray'}`}>
                                <FiMousePointer size={10} /> {c.clicks} click{c.clicks !== 1 ? 's' : ''}
                              </span>
                              {c.bounces > 0 && (
                                <span className="ap-log-badge orange">Bounced</span>
                              )}
                            </div>
                            <div className="ap-log-date">
                              {c.sent_at
                                ? new Date(c.sent_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                                : '-'}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  }
                </div>
              )
            }
          </div>
        </div>
      )}
      <Toast toasts={toasts} dismiss={dismiss} />
    </div>
  );
};

const GRADIENTS = [
  'linear-gradient(135deg,#f59e0b,#f97316)',
  'linear-gradient(135deg,#667eea,#764ba2)',
  'linear-gradient(135deg,#14b8a6,#06b6d4)',
  'linear-gradient(135deg,#f43f5e,#ec4899)',
  'linear-gradient(135deg,#0ea5e9,#6366f1)',
  'linear-gradient(135deg,#10b981,#059669)',
];
const avatarGradient = (i) => GRADIENTS[i % GRADIENTS.length];

export default AgentProductivity;
