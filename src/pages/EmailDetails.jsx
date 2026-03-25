import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FiSearch, FiMail, FiCheckCircle, FiXCircle,
  FiClock, FiUser, FiRefreshCw, FiChevronRight, FiUsers,
  FiChevronLeft, FiAlertCircle, FiMousePointer, FiGrid, FiArrowLeft, FiFilter,
} from 'react-icons/fi';
import api from '../services/authService';
import { downloadEmailDetailReport } from '../services/reportDownload';
import DownloadReportButton from '../components/DownloadReportButton';
import '../styles/EmailDetails.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

const PAGE_SIZE_CARDS = 12;
const PAGE_SIZE_ROWS  = 20;

function usePagination(items, pageSize) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage   = Math.min(page, totalPages);
  const paged      = items.slice((safePage - 1) * pageSize, safePage * pageSize);
  useEffect(() => { setPage(1); }, [items.length]);
  return { paged, page: safePage, totalPages, setPage };
}

function Pagination({ page, totalPages, setPage, total, pageSize }) {
  if (totalPages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, total);
  const pages = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '...') pages.push('...');
  }
  return (
    <div className="ed-pagination">
      <span className="ed-page-info">{from}–{to} of {total}</span>
      <div className="ed-page-btns">
        <button className="ed-page-btn" onClick={() => setPage(page - 1)} disabled={page === 1}>
          <FiChevronLeft size={14} />
        </button>
        {pages.map((p, i) =>
          p === '...'
            ? <span key={`e${i}`} className="ed-page-ellipsis">…</span>
            : <button key={p} className={`ed-page-btn${p === page ? ' active' : ''}`} onClick={() => setPage(p)}>{p}</button>
        )}
        <button className="ed-page-btn" onClick={() => setPage(page + 1)} disabled={page === totalPages}>
          <FiChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ── Config per type ───────────────────────────────────────────────────────────
const TYPE_CONFIG = {
  opened: {
    badge: 'badge-green', badgeIcon: <FiCheckCircle />, badgeLabel: 'Opened',
    title: 'Opened Email Campaigns', subtitle: 'Click a campaign to see who opened it',
    cardClass: 'card-green', statKey: 'unique_openers', statLabel: 'Openers',
    usersTitle: 'Users Who Opened', usersSubtitle: 'Openers for this campaign',
    listApi: '/dashboard/email-details/opened/campaigns',
    usersApi: (id) => `/dashboard/email-details/opened/campaign/${id}`,
    icon: <FiCheckCircle size={20} />,
  },
  'not-opened': {
    badge: 'badge-red', badgeIcon: <FiXCircle />, badgeLabel: 'Not Opened',
    title: 'Not Opened Email Campaigns', subtitle: "Click a campaign to see who didn't open it",
    cardClass: 'card-red', statKey: 'unique_not_opened', statLabel: 'Not Opened',
    usersTitle: 'Users Who Did Not Open', usersSubtitle: 'Non-openers for this campaign',
    listApi: '/dashboard/email-details/not-opened/campaigns',
    usersApi: (id) => `/dashboard/email-details/not-opened/campaign/${id}`,
    icon: <FiXCircle size={20} />,
  },
  bounces: {
    badge: 'badge-orange', badgeIcon: <FiAlertCircle />, badgeLabel: 'Bounces',
    title: 'Bounced Email Campaigns', subtitle: 'Click a campaign to see bounced recipients',
    cardClass: 'card-orange', statKey: 'bounced_count', statLabel: 'Bounced',
    usersTitle: 'Bounced Recipients', usersSubtitle: 'Emails that were not delivered',
    listApi: '/dashboard/email-details/bounces/campaigns',
    usersApi: (id) => `/dashboard/email-details/bounces/campaign/${id}`,
    icon: <FiAlertCircle size={20} />,
  },
  clicks: {
    badge: 'badge-yellow', badgeIcon: <FiMousePointer />, badgeLabel: 'Clicks',
    title: 'Clicked Email Campaigns', subtitle: 'Click a campaign to see who clicked',
    cardClass: 'card-yellow', statKey: 'unique_clickers', statLabel: 'Clickers',
    usersTitle: 'Users Who Clicked', usersSubtitle: 'Clickers for this campaign',
    listApi: '/dashboard/email-details/clicks/campaigns',
    usersApi: (id) => `/dashboard/email-details/clicks/campaign/${id}`,
    icon: <FiMousePointer size={20} />,
  },
  campaigns: {
    badge: 'badge-slate', badgeIcon: <FiGrid />, badgeLabel: 'Campaigns',
    title: 'All Campaigns', subtitle: 'Click a campaign to see all recipients',
    cardClass: 'card-slate', statKey: 'emails_sent', statLabel: 'Sent',
    usersTitle: 'Campaign Recipients', usersSubtitle: 'All recipients for this campaign',
    listApi: '/dashboard/email-details/campaigns/list',
    usersApi: (id) => `/dashboard/email-details/campaigns/campaign/${id}`,
    icon: <FiGrid size={20} />,
  },
};

const SORT_OPTIONS = [
  { value: 'default',   label: 'Default' },
  { value: 'high',      label: 'Count: High → Low' },
  { value: 'low',       label: 'Count: Low → High' },
  { value: 'name_asc',  label: 'Name: A → Z' },
  { value: 'name_desc', label: 'Name: Z → A' },
];

const DATE_PRESETS = [
  { value: 'all',    label: 'All' },
  { value: 'today',  label: 'Today' },
  { value: 'week',   label: 'This Week' },
  { value: 'month',  label: 'This Month' },
  { value: 'custom', label: 'Custom' },
];

function inDateRange(sendTime, preset, customFrom, customTo) {
  if (preset === 'all') return true;
  if (!sendTime) return false;
  const d = new Date(sendTime);
  const now = new Date();
  if (preset === 'today') {
    return d.toDateString() === now.toDateString();
  }
  if (preset === 'week') {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    start.setHours(0, 0, 0, 0);
    return d >= start && d <= now;
  }
  if (preset === 'month') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }
  if (preset === 'custom') {
    const from = customFrom ? new Date(customFrom) : null;
    const to   = customTo   ? new Date(customTo + 'T23:59:59') : null;
    if (from && d < from) return false;
    if (to   && d > to)   return false;
    return true;
  }
  return true;
}

// ── Campaign card list ────────────────────────────────────────────────────────
const CampaignListView = ({ type, onSelectCampaign }) => {
  const navigate = useNavigate();
  const cfg = TYPE_CONFIG[type];
  const [campaigns, setCampaigns]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [search, setSearch]         = useState('');
  const [sort, setSort]             = useState('default');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo]     = useState('');
  const [dlBusy, setDlBusy]         = useState(false);

  const load = () => {
    setLoading(true);
    api.get(cfg.listApi)
      .then(res => setCampaigns(res.data.data || []))
      .catch(err => setError(err?.response?.data?.message || 'Failed to load.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [type]);

  const filtered = campaigns
    .filter(c =>
      c.campaign_title?.toLowerCase().includes(search.toLowerCase()) &&
      inDateRange(c.send_time, datePreset, customFrom, customTo)
    )
    .sort((a, b) => {
      if (sort === 'high')      return (b[cfg.statKey] ?? 0) - (a[cfg.statKey] ?? 0);
      if (sort === 'low')       return (a[cfg.statKey] ?? 0) - (b[cfg.statKey] ?? 0);
      if (sort === 'name_asc')  return (a.campaign_title || '').localeCompare(b.campaign_title || '');
      if (sort === 'name_desc') return (b.campaign_title || '').localeCompare(a.campaign_title || '');
      return 0;
    });

  const { paged, page, totalPages, setPage } = usePagination(filtered, PAGE_SIZE_CARDS);

  async function handleAllCampaignsDownload(format) {
    setDlBusy(true);
    try {
      const allUsers = [];
      for (const c of filtered) {
        try {
          const res = await api.get(cfg.usersApi(encodeURIComponent(c.campaign_id)));
          (res.data.data || []).forEach(u =>
            allUsers.push({ ...u, campaign_title: c.campaign_title || c.campaign_id })
          );
        } catch { /* skip */ }
      }
      downloadEmailDetailReport(format, { type, users: allUsers, allCampaigns: true });
    } finally {
      setDlBusy(false);
    }
  }

  return (
    <div className="ed-container">
      <div className="ed-sticky-top">
        <div className="ed-header">
          <button className="ed-back" onClick={() => navigate('/dashboard')}>
            <FiArrowLeft size={14} /> Back
          </button>
          <div className="ed-header-info">
            <h1>{cfg.title}</h1>
            <p>{cfg.subtitle}</p>
          </div>
          <div className="ed-header-right">
            {!loading && (
              <div className="ed-total-badge">
                <span>{filtered.length}</span>
                <small>{filtered.length === 1 ? 'campaign' : 'campaigns'}</small>
              </div>
            )}
            <button className="ed-refresh-btn" onClick={load} disabled={loading}>
              <FiRefreshCw className={loading ? 'spin' : ''} />
            </button>
            {!loading && filtered.length > 0 && (
              <DownloadReportButton
                onDownload={handleAllCampaignsDownload}
                loading={dlBusy}
                label="Download Report"
              />
            )}
          </div>
        </div>

        <div className="ed-controls-row">
          <div className="ed-search-wrap">
            <FiSearch />
            <input
              type="text"
              placeholder="Search campaign name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="ed-filter-wrap">
            <select
              className="ed-filter-select"
              value={sort}
              onChange={e => setSort(e.target.value)}
            >
              {SORT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="ed-date-filter-row">
          <span className="ed-date-filter-label"><FiFilter size={12} /> Filter by date</span>
          <div className="ed-date-pills">
            {DATE_PRESETS.map(p => (
              <button
                key={p.value}
                className={`ed-date-pill${datePreset === p.value ? ' active' : ''}`}
                onClick={() => setDatePreset(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {datePreset === 'custom' && (
            <div className="ed-date-range">
              <input
                type="date"
                className="ed-date-input"
                value={customFrom}
                onChange={e => setCustomFrom(e.target.value)}
              />
              <span className="ed-date-sep">→</span>
              <input
                type="date"
                className="ed-date-input"
                value={customTo}
                onChange={e => setCustomTo(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      <div className="ed-scroll-body">
        {loading ? (
          <div className="ed-loading"><div className="ed-spinner" /><p>Loading campaigns...</p></div>
        ) : error ? (
          <div className="ed-empty"><FiMail size={44} /><h3>Something went wrong</h3><p>{error}</p></div>
        ) : filtered.length === 0 ? (
          <div className="ed-empty">
            <FiMail size={44} />
            <h3>No campaigns found</h3>
            <p>{search ? 'Try a different search term.' : datePreset !== 'all' ? 'No campaigns match the selected date filter.' : 'No data yet — sync is running in background.'}</p>
          </div>
        ) : (
          <>
            <div className="ed-campaigns-grid">
              {paged.map((c, i) => (
                <div key={c.campaign_id} className={`ed-campaign-card ${cfg.cardClass}`} onClick={() => onSelectCampaign(c)}>
                  <div className="ed-card-top">
                    <div className="ed-card-icon"><FiMail /></div>
                    <div className="ed-card-info">
                      <p className="ed-card-name">{c.campaign_title || `Campaign ${(page - 1) * PAGE_SIZE_CARDS + i + 1}`}</p>
                      <span className="ed-card-id">{c.campaign_id}</span>
                    </div>
                    <FiChevronRight size={18} className="ed-card-arrow" />
                  </div>
                  <div className="ed-card-stats">
                    <div className="ed-stat-pill">
                      <div className="ed-stat-pill-icon"><FiUsers size={12} /></div>
                      <div className="ed-stat-pill-body">
                        <span className="ed-stat-pill-value">{c[cfg.statKey] ?? 0}</span>
                        <span className="ed-stat-pill-label">{cfg.statLabel}</span>
                      </div>
                    </div>
                    {type === 'campaigns' && (
                      <>
                        <div className="ed-stat-pill">
                          <div className="ed-stat-pill-icon"><FiCheckCircle size={12} /></div>
                          <div className="ed-stat-pill-body">
                            <span className="ed-stat-pill-value">{c.unique_opens ?? 0}</span>
                            <span className="ed-stat-pill-label">Opens</span>
                          </div>
                        </div>
                        <div className="ed-stat-pill">
                          <div className="ed-stat-pill-icon"><FiMousePointer size={12} /></div>
                          <div className="ed-stat-pill-body">
                            <span className="ed-stat-pill-value">{c.unique_clicks ?? 0}</span>
                            <span className="ed-stat-pill-label">Clicks</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} setPage={setPage} total={filtered.length} pageSize={PAGE_SIZE_CARDS} />
          </>
        )}
      </div>
    </div>
  );
};

// ── Campaign users view ───────────────────────────────────────────────────────
const CampaignUsersView = ({ type, campaign, onBack }) => {
  const cfg = TYPE_CONFIG[type];
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [search, setSearch]   = useState('');

  const load = () => {
    setLoading(true);
    api.get(cfg.usersApi(encodeURIComponent(campaign.campaign_id)))
      .then(res => setUsers(res.data.data || []))
      .catch(err => setError(err?.response?.data?.message || 'Failed to load.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [campaign.campaign_id]);

  const filtered = users.filter(u =>
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const { paged, page, totalPages, setPage } = usePagination(filtered, PAGE_SIZE_ROWS);

  const columns = {
    opened:       [{ label: 'Opens',         render: u => <span className="opens-badge"><FiCheckCircle size={11} /> {u.opens_count}</span> },
                   { label: 'First Opened',  render: u => <span className="td-date"><FiClock size={12} />{formatDate(u.first_opened_at)}</span> }],
    'not-opened': [{ label: 'Sent At',       render: u => <span className="td-date"><FiClock size={12} />{formatDate(u.sent_at)}</span> }],
    bounces:      [{ label: 'Bounced At',    render: u => <span className="td-date"><FiClock size={12} />{formatDate(u.bounced_at)}</span> }],
    clicks:       [{ label: 'Clicks',        render: u => <span className="opens-badge clicks-badge"><FiMousePointer size={11} /> {u.clicks_count}</span> },
                   { label: 'First Clicked', render: u => <span className="td-date"><FiClock size={12} />{formatDate(u.first_clicked_at)}</span> }],
    campaigns:    [{ label: 'Sent At',       render: u => <span className="td-date"><FiClock size={12} />{formatDate(u.sent_at)}</span> },
                   { label: 'Opened',        render: u => u.did_open  ? <span className="opens-badge"><FiCheckCircle size={11} /> Yes</span> : <span className="no-badge"><FiXCircle size={11} /> No</span> },
                   { label: 'Clicked',       render: u => u.did_click ? <span className="opens-badge clicks-badge"><FiMousePointer size={11} /> Yes</span> : <span className="no-badge"><FiXCircle size={11} /> No</span> }],
  };

  const cols = columns[type] || [];
  const campaignTitle = campaign.campaign_title || campaign.campaign_id;

  return (
    <div className="ed-container">
      <div className="ed-header">
        <button className="ed-back" onClick={onBack}>
          <FiArrowLeft size={14} /> Back
        </button>
        <div className="ed-header-info">
          <h1>{cfg.usersTitle}</h1>
          <p>{cfg.usersSubtitle}</p>
        </div>
        <div className="ed-header-right">
          {!loading && (
            <div className="ed-total-badge">
              <span>{filtered.length}</span>
              <small>{filtered.length === 1 ? 'user' : 'users'}</small>
            </div>
          )}
          <button className="ed-refresh-btn" onClick={load} disabled={loading}>
            <FiRefreshCw className={loading ? 'spin' : ''} />
          </button>
          {!loading && users.length > 0 && (
            <DownloadReportButton
              onDownload={(fmt) => downloadEmailDetailReport(fmt, { type, users: filtered, campaignTitle })}
              label="Download Report"
            />
          )}
        </div>
      </div>

      <div className="ed-campaign-header-banner">
        <div className="ed-campaign-header-banner-icon"><FiMail /></div>
        <div className="ed-campaign-header-banner-text">
          <span>Campaign</span>
          <span>{campaignTitle}</span>
        </div>
      </div>

      <div className="ed-search-wrap">
        <FiSearch />
        <input
          type="text"
          placeholder="Search by email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="ed-loading"><div className="ed-spinner" /><p>Loading users...</p></div>
      ) : error ? (
        <div className="ed-empty"><FiMail size={44} /><h3>Error</h3><p>{error}</p></div>
      ) : filtered.length === 0 ? (
        <div className="ed-empty">
          <FiUsers size={44} />
          <h3>No users found</h3>
          <p>{search ? 'Try a different search term.' : 'No data for this campaign.'}</p>
        </div>
      ) : (
        <>
          <div className="ed-table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Email Address</th>
                  {cols.map(c => <th key={c.label}>{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {paged.map((u, i) => (
                  <tr key={u.email}>
                    <td className="td-num">{(page - 1) * PAGE_SIZE_ROWS + i + 1}</td>
                    <td><div className="td-email"><div className="avatar"><FiUser /></div><span>{u.email}</span></div></td>
                    {cols.map(c => <td key={c.label}>{c.render(u)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} setPage={setPage} total={filtered.length} pageSize={PAGE_SIZE_ROWS} />
        </>
      )}
    </div>
  );
};

// ── Root ──────────────────────────────────────────────────────────────────────
const EmailDetails = () => {
  const { type } = useParams();
  const [selectedCampaign, setSelectedCampaign] = useState(null);

  if (selectedCampaign) {
    return <CampaignUsersView type={type} campaign={selectedCampaign} onBack={() => setSelectedCampaign(null)} />;
  }

  return <CampaignListView type={type} onSelectCampaign={setSelectedCampaign} />;
};

export default EmailDetails;
