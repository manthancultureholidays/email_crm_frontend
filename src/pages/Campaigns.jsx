import { useEffect, useState, useRef, useCallback } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiPlus, FiSend, FiX, FiCheckCircle, FiFilter, FiLoader, FiEdit2, FiTrash2, FiChevronDown, FiUser, FiSearch, FiMail, FiAlertTriangle } from 'react-icons/fi';
import { SiMailchimp } from 'react-icons/si';
import { fetchCampaigns, createCampaign, sendCampaign, deleteCampaign, updateCampaign, fetchCampaignById } from '../store/campaignsSlice';
import { fetchTemplates } from '../store/templatesSlice';
import { fetchUsers } from '../store/usersSlice';
import DownloadReportButton from '../components/DownloadReportButton';
import { downloadCampaignsReport } from '../services/reportDownload';
import Toast, { useToast } from '../components/Toast';
import Pagination from '../components/Pagination';
import '../components/Pagination.css';
import '../styles/Campaigns.css';

const SEGMENTS = [
  { label: 'Newly Registered',              value: 'seg_1'  },
  { label: '< 6 Months, No Booking',        value: 'seg_2'  },
  { label: '6M–4 Years, No Booking',        value: 'seg_3'  },
  { label: 'Booked 6–12 Months Ago, Quiet', value: 'seg_4'  },
  { label: 'Booked 1–2 Years Ago, Quiet',   value: 'seg_5'  },
  { label: 'Booked 2–3 Years Ago, Quiet',   value: 'seg_6'  },
  { label: 'Booked 3–4 Years Ago, Quiet',   value: 'seg_7'  },
  { label: 'Booked 1 Trip Only',            value: 'seg_8'  },
  { label: 'Booked 2 Trips',                value: 'seg_9'  },
  { label: 'Booked 3 Trips',                value: 'seg_10' },
  { label: 'More Than 4 Bookings',          value: 'seg_11' },
];

const ETHNICITY_GROUPS = [
  { value: 1, label: 'Black American' },
  { value: 2, label: 'White American' },
  { value: 3, label: 'Latin American' },
  { value: 4, label: 'British' },
  { value: 5, label: 'Black' },
  { value: 6, label: 'White' },
];

const COUNTRIES = [
  'United States', 'United Kingdom', 'Canada', 'India', 'Australia',
  'Jamaica', 'Mexico', 'Netherlands', 'South Africa', 'Spain',
  'Antigua and Barbuda', 'Brazil', 'Germany', 'Costa Rica', 'Italy',
  'Nigeria', 'Sweden', 'Ireland', 'Guatemala',
];

const Campaigns = () => {
  const dispatch = useDispatch();
  const { list: campaigns, loading, sendingId, selectedCampaign, detailLoading } = useSelector((state) => state.campaigns);
  const [detailOpen, setDetailOpen] = useState(false);
  const { list: templates } = useSelector((state) => state.templates);
  const { list: users } = useSelector((state) => state.users);
  const { toasts, show: showToast, dismiss } = useToast();
  const [confirmDialog, setConfirmDialog] = useState(null); // { title, message, onConfirm, variant }
  const [showModal, setShowModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [editingCampaign, setEditingCampaign] = useState(null); // null = create, object = edit
  const [campaignFor, setCampaignFor] = useState('seg_1');
  const [segFilters, setSegFilters] = useState({ EthnicityGroup: '', Country: '', LastLoginDays: '', NotLastLoginDays: '', RegDateFrom: '', RegDateTo: '' });
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [filterLoading, setFilterLoading] = useState(false);
  const [filterPage, setFilterPage] = useState(1);
  const [filterHasMore, setFilterHasMore] = useState(false);
  const [filterLoadingMore, setFilterLoadingMore] = useState(false);
  const [filterTotal, setFilterTotal] = useState(0);
  const [selectAllSegment, setSelectAllSegment] = useState(false);
  const sentinelRef = useRef(null);
  const currentSegRef = useRef('seg_1');
  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    template_id: '',
    campaign_type: 'promotional',
    recipients: [],
    scheduled_at: '',
  });

  useEffect(() => {
    dispatch(fetchCampaigns());
    dispatch(fetchTemplates());
    loadSegment('seg_1', segFilters);
  }, [dispatch]);

  const PAGE_SIZE_RECIPIENTS = 30;

  const loadSegment = async (seg, filters, page = 1, append = false) => {
    if (!seg) return;
    currentSegRef.current = seg;
    if (page === 1) { setFilterLoading(true); setFilteredUsers([]); }
    else setFilterLoadingMore(true);
    const params = { AgentCategory: seg, PageNo: page, PageSize: PAGE_SIZE_RECIPIENTS };
    if (filters.EthnicityGroup)   params.SkinTone = filters.EthnicityGroup;
    if (filters.Country)          params.Country = filters.Country;
    if (filters.LastLoginDays)    params.LastLoginDays = filters.LastLoginDays;
    if (filters.NotLastLoginDays) params.NotLastLoginDays = filters.NotLastLoginDays;
    if (filters.RegDateFrom)      params.RegDateFrom = filters.RegDateFrom;
    if (filters.RegDateTo)        params.RegDateTo = filters.RegDateTo;
    const result = await dispatch(fetchUsers(params));
    const incoming = result.payload?.list || [];
    const total = result.payload?.totalcount || 0;
    if (currentSegRef.current !== seg) return;
    setFilteredUsers(prev => append ? [...prev, ...incoming] : incoming);
    setFilterTotal(total);
    setFilterPage(page);
    setFilterHasMore(page * PAGE_SIZE_RECIPIENTS < total);
    if (page === 1) { setFilterLoading(false); setFormData(prev => ({ ...prev, recipients: [] })); setSelectAllSegment(false); }
    else setFilterLoadingMore(false);
  };

  const handleSegmentChange = (value) => {
    setCampaignFor(value);
    loadSegment(value, segFilters, 1, false);
  };

  const handleSegFilterChange = (key, value) => {
    const updated = { ...segFilters, [key]: value };
    setSegFilters(updated);
    loadSegment(campaignFor, updated, 1, false);
  };

  const loadMoreRecipients = useCallback(() => {
    if (filterLoadingMore || !filterHasMore) return;
    loadSegment(currentSegRef.current, segFilters, filterPage + 1, true);
  }, [filterLoadingMore, filterHasMore, filterPage, segFilters]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMoreRecipients(); },
      { threshold: 0.1 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [loadMoreRecipients]);

  const submitCampaign = async () => {
    const action = editingCampaign
      ? await dispatch(updateCampaign({ id: editingCampaign.id, data: formData }))
      : await dispatch(createCampaign(formData));
    if (action.error) {
      showToast(editingCampaign ? 'Failed to update campaign.' : 'Failed to create campaign.', 'error');
    } else {
      showToast(editingCampaign ? 'Campaign updated.' : 'Campaign created.', 'success');
      closeModal();
      dispatch(fetchCampaigns());
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const recipientCount = selectAllSegment ? filterTotal : formData.recipients.length;
    const segmentLabel = SEGMENTS.find(s => s.value === campaignFor)?.label || campaignFor;
    setConfirmDialog({
      title: editingCampaign ? 'Save Changes?' : 'Create Campaign?',
      message: `This will ${editingCampaign ? 'update' : 'create'} "${formData.name}" targeting ${recipientCount} recipient${recipientCount !== 1 ? 's' : ''} in the "${segmentLabel}" segment.`,
      variant: 'send',
      onConfirm: submitCampaign,
    });
  };

  const handleDelete = (campaign) => {
    setConfirmDialog({
      title: 'Delete Campaign',
      message: `"${campaign.name}" will be permanently deleted. This cannot be undone.`,
      variant: 'danger',
      onConfirm: async () => {
        const action = await dispatch(deleteCampaign(campaign.id));
        if (action.error) showToast('Failed to delete campaign.', 'error');
        else showToast('Campaign deleted.', 'success');
      },
    });
  };

  const handleEdit = (campaign) => {
    setEditingCampaign(campaign);
    setFormData({
      name: campaign.name || '',
      subject: campaign.subject || '',
      template_id: campaign.template_id || '',
      campaign_type: campaign.campaign_type || 'promotional',
      recipients: [],
      scheduled_at: campaign.scheduled_at
        ? new Date(campaign.scheduled_at).toISOString().slice(0, 16)
        : '',
    });
    setShowModal(true);
  };

  const handleSendCampaign = (id) => {
    setConfirmDialog({
      title: 'Send Campaign',
      message: 'This will immediately send the campaign to all selected recipients. Are you sure?',
      variant: 'send',
      onConfirm: async () => {
        const action = await dispatch(sendCampaign(id));
        if (action.error) showToast('Failed to send campaign.', 'error');
        else showToast('Campaign sent successfully!', 'success');
        dispatch(fetchCampaigns());
      },
    });
  };

  const handleUserSelection = (user) => {
    setSelectAllSegment(false);
    setFormData(prev => ({
      ...prev,
      recipients: prev.recipients.some(r => r.id === user.id)
        ? prev.recipients.filter(r => r.id !== user.id)
        : [...prev.recipients, { id: user.id, email: user.email, name: user.name }]
    }));
  };

  // Selects only the currently loaded/visible users in the list
  const selectLoadedUsers = () => {
    setSelectAllSegment(false);
    const allLoaded = filteredUsers.map(u => ({ id: u.id, email: u.email, name: u.name }));
    const allChecked = filteredUsers.every(u => formData.recipients.some(r => r.id === u.id));
    setFormData(prev => ({ ...prev, recipients: allChecked ? [] : allLoaded }));
  };

  // Marks entire segment for sending — backend uses AgentCategory to resolve all recipients
  const selectEntireSegment = () => {
    if (selectAllSegment) {
      setSelectAllSegment(false);
      setFormData(prev => ({ ...prev, recipients: [], selectAllSegment: false }));
    } else {
      setSelectAllSegment(true);
      setFormData(prev => ({ ...prev, recipients: filteredUsers.map(u => ({ id: u.id, email: u.email, name: u.name })), selectAllSegment: true }));
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingCampaign(null);
    setCampaignFor('seg_1');
    setSegFilters({ EthnicityGroup: '', Country: '', LastLoginDays: '', NotLastLoginDays: '', RegDateFrom: '', RegDateTo: '' });
    setFilterPanelOpen(false);
    setFilteredUsers([]);
    setFilterPage(1);
    setFilterHasMore(false);
    setFilterTotal(0);
    setSelectAllSegment(false);
    setTplOpen(false);
    setTplSearch('');
    setRecipientSearch('');
    setFormData({
      name: '',
      subject: '',
      template_id: '',
      campaign_type: 'promotional',
      recipients: [],
      scheduled_at: '',
    });
  };

  const openDetail = (campaign) => {
    setDetailOpen(true);
    dispatch(fetchCampaignById(campaign.id));
  };

  const closeDetail = () => setDetailOpen(false);

  const fmtDate = (d) => d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  const getStatusColor = (status) => {
    switch (status) {
      case 'sent':      return 'success';
      case 'draft':     return 'warning';
      case 'scheduled': return 'info';
      case 'sending':   return 'info';
      default:          return 'default';
    }
  };

  // ── Custom Template Dropdown ──
  const [recipientSearch, setRecipientSearch] = useState('');

  // ── Custom Template Dropdown ──
  const [tplOpen, setTplOpen]     = useState(false);
  const [tplSearch, setTplSearch] = useState('');
  const tplRef     = useRef(null);
  const tplMenuRef = useRef(null);
  const tplSearchRef = useRef(null);
  const campaignModalRef = useRef(null);
  const confirmModalRef  = useRef(null);
  const detailModalRef   = useRef(null);
  useFocusTrap(campaignModalRef, showModal);
  useFocusTrap(confirmModalRef, !!confirmDialog);
  useFocusTrap(detailModalRef, detailOpen);
  const [tplMenuPos, setTplMenuPos] = useState({ top: 0, left: 0, width: 0 });

  const selectedTpl    = templates.find(t => String(t.id) === String(formData.template_id));
  const ownedTemplates = templates.filter(t => t.template_type !== 'mailchimp' &&
    t.name.toLowerCase().includes(tplSearch.toLowerCase()));
  const mcTemplates    = templates.filter(t => t.template_type === 'mailchimp' &&
    t.name.toLowerCase().includes(tplSearch.toLowerCase()));

  const openTplDropdown = () => {
    if (tplRef.current) {
      const rect = tplRef.current.getBoundingClientRect();
      setTplMenuPos({ top: rect.bottom + 6, left: rect.left, width: rect.width });
    }
    setTplOpen(o => { if (!o) setTimeout(() => tplSearchRef.current?.focus(), 50); return !o; });
  };

  useEffect(() => {
    const handler = (e) => {
      if (
        tplRef.current && !tplRef.current.contains(e.target) &&
        tplMenuRef.current && !tplMenuRef.current.contains(e.target)
      ) { setTplOpen(false); setTplSearch(''); }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="campaigns-container">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-header-icon"><FiMail size={20} /></div>
          <div>
            <h1>Email Campaigns</h1>
            <p>Create and manage your email campaigns</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <DownloadReportButton onDownload={(fmt) => downloadCampaignsReport(fmt, campaigns)} />
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <FiPlus /> Create Campaign
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-scroll">
          <table className="modern-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Type</th>
                <th>Status</th>
                <th>Recipients</th>
                <th>Sent</th>
                <th>Opened</th>
                <th>Send Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>No campaigns yet — create your first one.</td></tr>
              ) : campaigns.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(campaign => (
                <tr key={campaign.id}>
                  <td>{campaign.id}</td>
                  <td
                    className="campaign-name-cell"
                    onClick={() => openDetail(campaign)}
                    title="Click to view details"
                  >{campaign.name}</td>
                  <td><span className="badge badge-info">{campaign.campaign_type}</span></td>
                  <td><span className={`badge badge-${getStatusColor(campaign.status)}`}>{campaign.status}</span></td>
                  <td>{campaign.total_recipients}</td>
                  <td>{campaign.emails_sent || 0}</td>
                  <td
                    style={{ cursor: 'pointer' }}
                    onClick={() => openDetail(campaign)}
                    title="Click for details"
                  >
                    {campaign.emails_sent > 0
                      ? (() => {
                          const opens = campaign.emails_opened || 0;
                          const pct = campaign.open_rate != null
                            ? Math.round(campaign.open_rate * 100)
                            : Math.round((opens / campaign.emails_sent) * 100);
                          return <><span>{opens}</span><span className="open-rate-pct"> ({pct}%)</span></>;
                        })()
                      : 0
                    }
                  </td>
                  <td>{fmtDate(campaign.sent_at || campaign.scheduled_at)}</td>
                  <td>
                    <div className="action-btns">
                      {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
                        <button
                          onClick={() => handleEdit(campaign)}
                          className="btn-sm btn-edit"
                          title="Edit campaign"
                        >
                          <FiEdit2 size={13} />
                        </button>
                      )}
                      {campaign.status === 'draft' && (
                        <button
                          onClick={() => handleSendCampaign(campaign.id)}
                          className="btn-sm btn-success"
                          disabled={sendingId === campaign.id}
                        >
                          {sendingId === campaign.id ? 'Sending...' : <><FiSend size={13} /> Send</>}
                        </button>
                      )}
                      {campaign.status === 'sent' && (
                        <span className="text-success"><FiCheckCircle size={13} /> Sent</span>
                      )}
                      {campaign.status !== 'sent' && campaign.status !== 'sending' && (
                        <button
                          onClick={() => handleDelete(campaign)}
                          className="btn-sm btn-delete"
                          title="Delete campaign"
                        >
                          <FiTrash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pagination
            page={currentPage}
            totalPages={Math.ceil(campaigns.length / PAGE_SIZE)}
            totalItems={campaigns.length}
            pageSize={PAGE_SIZE}
            itemLabel="campaigns"
            onChange={setCurrentPage}
          />
        </div>
      )}

      {showModal && (
        <div className="cm-overlay" onClick={closeModal}>
          <div className="cm-modal" onClick={(e) => e.stopPropagation()} ref={campaignModalRef} role="dialog" aria-modal="true" aria-label={editingCampaign ? 'Edit Campaign' : 'New Campaign'}>

            {/* ── Header ── */}
            <div className="cm-header">
              <div className="cm-header-left">
                <div className="cm-header-icon">{editingCampaign ? <FiEdit2 size={18} /> : <FiPlus size={18} />}</div>
                <div>
                  <h2>{editingCampaign ? 'Edit Campaign' : 'New Campaign'}</h2>
                  <p>{editingCampaign ? `Editing "${editingCampaign.name}"` : 'Fill in the details and choose your recipients'}</p>
                </div>
              </div>
              <button onClick={closeModal} className="cm-close" aria-label="Close modal"><FiX size={18} /></button>
            </div>

            <form onSubmit={handleSubmit} className="cm-body">

              {/* ── Left Panel ── */}
              <div className="cm-left">
                <div className="cm-section">
                  <span className="cm-section-label">Campaign Details</span>
                  <div className="cm-field">
                    <label>Campaign Name</label>
                    <input type="text" value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required placeholder="e.g. Summer Promo 2025" />
                  </div>
                  <div className="cm-field">
                    <label>Email Subject</label>
                    <input type="text" value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      required placeholder="e.g. Exclusive offer just for you!" />
                  </div>
                  <div className="cm-row">
                    <div className="cm-field">
                      <label>Campaign Type</label>
                      <select value={formData.campaign_type}
                        onChange={(e) => setFormData({ ...formData, campaign_type: e.target.value })}>
                        <option value="promotional">Promotional</option>
                        <option value="follow-up">Follow-up</option>
                        <option value="newsletter">Newsletter</option>
                        <option value="mailchimp">Mailchimp</option>
                      </select>
                    </div>
                  </div>

                  {/* Template — full width, portal dropdown */}
                  <div className="cm-field" ref={tplRef}>
                    <label>Template</label>
                    <input type="text" required value={formData.template_id} onChange={() => {}} style={{ display: 'none' }} />
                    <div className={`tpl-dropdown${tplOpen ? ' open' : ''}`} onClick={openTplDropdown}>
                      <div className="tpl-dropdown-value">
                        {selectedTpl ? (
                          <>
                            <span className={`tpl-tag ${selectedTpl.template_type === 'mailchimp' ? 'tag-mc' : 'tag-normal'}`}>
                              {selectedTpl.template_type === 'mailchimp' ? <SiMailchimp size={9} /> : <FiUser size={9} />}
                              {selectedTpl.template_type === 'mailchimp' ? 'Mailchimp' : 'Custom'}
                            </span>
                            <span className="tpl-dropdown-name">{selectedTpl.name}</span>
                          </>
                        ) : (
                          <span className="tpl-dropdown-placeholder">Select template…</span>
                        )}
                      </div>
                      <FiChevronDown size={14} className={`tpl-chevron${tplOpen ? ' rotated' : ''}`} />
                    </div>

                    {tplOpen && createPortal(
                      <div
                        ref={tplMenuRef}
                        className="tpl-dropdown-menu"
                        style={{ position: 'fixed', top: tplMenuPos.top, left: tplMenuPos.left, width: tplMenuPos.width }}
                      >
                        {/* Search */}
                        <div className="tpl-search-wrap" onMouseDown={e => e.stopPropagation()}>
                          <FiSearch size={13} className="tpl-search-icon" />
                          <input
                            ref={tplSearchRef}
                            className="tpl-search-input"
                            placeholder="Search templates…"
                            value={tplSearch}
                            onChange={e => setTplSearch(e.target.value)}
                            onMouseDown={e => e.stopPropagation()}
                          />
                          {tplSearch && (
                            <button className="tpl-search-clear" onMouseDown={e => { e.stopPropagation(); setTplSearch(''); }}>
                              <FiX size={11} />
                            </button>
                          )}
                        </div>

                        {/* Normal templates */}
                        {ownedTemplates.length > 0 && (
                          <>
                            <div className="tpl-dropdown-group-label"><FiUser size={11} /> Custom Templates</div>
                            {ownedTemplates.map(t => (
                              <div key={t.id}
                                className={`tpl-dropdown-item${String(formData.template_id) === String(t.id) ? ' selected' : ''}`}
                                onMouseDown={(e) => { e.preventDefault(); setFormData(prev => ({ ...prev, template_id: t.id })); setTplOpen(false); setTplSearch(''); }}>
                                <span className="tpl-tag tag-normal"><FiUser size={9} /> Custom</span>
                                <span className="tpl-item-name">{t.name}</span>
                              </div>
                            ))}
                          </>
                        )}

                        {/* Mailchimp templates */}
                        {mcTemplates.length > 0 && (
                          <>
                            <div className="tpl-dropdown-group-label"><SiMailchimp size={11} /> Mailchimp Templates</div>
                            {mcTemplates.map(t => (
                              <div key={t.id}
                                className={`tpl-dropdown-item${String(formData.template_id) === String(t.id) ? ' selected' : ''}`}
                                onMouseDown={(e) => { e.preventDefault(); setFormData(prev => ({ ...prev, template_id: t.id })); setTplOpen(false); setTplSearch(''); }}>
                                <span className="tpl-tag tag-mc"><SiMailchimp size={9} /> Mailchimp</span>
                                <span className="tpl-item-name">{t.name}</span>
                              </div>
                            ))}
                          </>
                        )}

                        {ownedTemplates.length === 0 && mcTemplates.length === 0 && (
                          <div className="tpl-dropdown-empty">
                            {tplSearch ? `No templates matching "${tplSearch}"` : 'No templates available'}
                          </div>
                        )}
                      </div>,
                      document.body
                    )}
                  </div>
                  <div className="cm-field">
                    <label>Schedule Send <span className="cm-optional">(optional — leave blank to save as draft)</span></label>
                    <input
                      type="datetime-local"
                      value={formData.scheduled_at}
                      min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                      onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
                    />
                    {formData.scheduled_at && (
                      <span className="cm-schedule-hint">⏰ Will be sent automatically at the scheduled time</span>
                    )}
                  </div>
                </div>

                <div className="cm-section">
                  {/* Collapsible filter panel — segment + all filters inside */}
                  {(() => {
                    const activeCount = Object.values(segFilters).filter(Boolean).length;
                    const segLabel = SEGMENTS.find(s => s.value === campaignFor)?.label || campaignFor;
                    return (
                      <div className="cm-filter-panel">
                        <button
                          type="button"
                          className={`cm-filter-toggle${filterPanelOpen ? ' open' : ''}`}
                          onClick={() => setFilterPanelOpen(o => !o)}
                        >
                          <span className="cm-filter-toggle-left">
                            <FiFilter size={13} />
                            Filters
                            {activeCount > 0 && (
                              <span className="cm-filter-active-badge">{activeCount}</span>
                            )}
                          </span>
                          <FiChevronDown size={14} className={`cm-filter-chevron${filterPanelOpen ? ' rotated' : ''}`} />
                        </button>

                        <div className={`cm-filter-body${filterPanelOpen ? ' open' : ''}`}>
                          <select
                            className="cm-segment-select"
                            value={campaignFor}
                            onChange={e => handleSegmentChange(e.target.value)}
                          >
                            {SEGMENTS.map(s => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </select>
                          <select
                            className="cm-segment-select"
                            value={segFilters.EthnicityGroup}
                            onChange={e => handleSegFilterChange('EthnicityGroup', e.target.value)}
                          >
                            <option value="">All Ethnicities</option>
                            {ETHNICITY_GROUPS.map(g => (
                              <option key={g.value} value={g.value}>{g.label}</option>
                            ))}
                          </select>
                          <select
                            className="cm-segment-select"
                            value={segFilters.Country}
                            onChange={e => handleSegFilterChange('Country', e.target.value)}
                          >
                            <option value="">All Countries</option>
                            {COUNTRIES.map(c => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                          <div className="cm-filter-row">
                            <input
                              className="cm-filter-input"
                              type="number"
                              placeholder="Last Login (days)"
                              value={segFilters.LastLoginDays}
                              onChange={e => handleSegFilterChange('LastLoginDays', e.target.value)}
                            />
                            <input
                              className="cm-filter-input"
                              type="number"
                              placeholder="Not Logged In (days)"
                              value={segFilters.NotLastLoginDays}
                              onChange={e => handleSegFilterChange('NotLastLoginDays', e.target.value)}
                            />
                          </div>
                          <div className="cm-filter-row">
                            <div className="cm-filter-date-group">
                              <span className="cm-filter-date-label">Reg From</span>
                              <input
                                className="cm-filter-input"
                                type="date"
                                value={segFilters.RegDateFrom}
                                onChange={e => handleSegFilterChange('RegDateFrom', e.target.value)}
                              />
                            </div>
                            <div className="cm-filter-date-group">
                              <span className="cm-filter-date-label">Reg To</span>
                              <input
                                className="cm-filter-input"
                                type="date"
                                value={segFilters.RegDateTo}
                                onChange={e => handleSegFilterChange('RegDateTo', e.target.value)}
                              />
                            </div>
                          </div>
                          {activeCount > 0 && (
                            <button
                              type="button"
                              className="cm-filter-clear"
                              onClick={() => {
                                const cleared = { EthnicityGroup: '', Country: '', LastLoginDays: '', NotLastLoginDays: '', RegDateFrom: '', RegDateTo: '' };
                                setSegFilters(cleared);
                                loadSegment(campaignFor, cleared, 1, false);
                              }}
                            >
                              <FiX size={11} /> Clear filters
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {!filterLoading && (
                    <div className="cm-match-badge">
                      <span className="cm-match-dot" />
                      {filterTotal} agent{filterTotal !== 1 ? 's' : ''} matched
                    </div>
                  )}
                </div>
              </div>

              {/* ── Right Panel ── */}
              <div className="cm-right">
                <div className="cm-recipients-header">
                  <div>
                    <span className="cm-section-label">Recipients</span>
                    <span className="cm-selected-count">
                      {selectAllSegment ? `All ${filterTotal}` : formData.recipients.length} selected
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="cm-select-loaded" onClick={selectLoadedUsers}
                      title="Select only the agents loaded so far in the list">
                      {filteredUsers.every(u => formData.recipients.some(r => r.id === u.id)) && filteredUsers.length > 0
                        ? `✕ Deselect (${filteredUsers.length})`
                        : `Select Loaded (${filteredUsers.length})`}
                    </button>
                    <button type="button"
                      className={`cm-select-segment${selectAllSegment ? ' active' : ''}`}
                      onClick={selectEntireSegment}
                      title="Target all agents in this segment when sending">
                      {selectAllSegment ? `✓ All ${filterTotal}` : `All ${filterTotal} ✦`}
                    </button>
                  </div>
                </div>
                <div className="cm-recipient-search-wrap">
                  <FiSearch size={13} className="cm-recipient-search-icon" />
                  <input
                    className="cm-recipient-search-input"
                    placeholder="Search by name or email…"
                    value={recipientSearch}
                    onChange={e => setRecipientSearch(e.target.value)}
                  />
                  {recipientSearch && (
                    <button type="button" className="cm-recipient-search-clear" onClick={() => setRecipientSearch('')}>
                      <FiX size={11} />
                    </button>
                  )}
                </div>
                <div className="cm-users-list">
                  {filterLoading ? (
                    <div className="cm-list-state">
                      <FiLoader className="spin" size={22} />
                      <span>Loading agents...</span>
                    </div>
                  ) : (() => {
                    const pool = campaignFor ? filteredUsers : users;
                    const q = recipientSearch.toLowerCase();
                    const visible = q
                      ? pool.filter(u =>
                          (u.name || '').toLowerCase().includes(q) ||
                          (u.email || '').toLowerCase().includes(q)
                        )
                      : pool;
                    if (pool.length === 0) return (
                      <div className="cm-list-state">
                        <span>{campaignFor ? 'No agents matched this filter.' : 'No agents available.'}</span>
                      </div>
                    );
                    if (visible.length === 0) return (
                      <div className="cm-list-state">
                        <span>No results for "{recipientSearch}"</span>
                      </div>
                    );
                    return (
                      <>
                        {visible.map(user => (
                          <label key={user.id} className={`cm-user-row${formData.recipients.some(r => r.id === user.id) ? ' checked' : ''}`}>
                            <input type="checkbox"
                              checked={formData.recipients.some(r => r.id === user.id)}
                              onChange={() => handleUserSelection(user)} />
                            <div className="cm-user-avatar">{(user.name || '?')[0].toUpperCase()}</div>
                            <div className="cm-user-info">
                              <span className="cm-user-name">{user.name || 'N/A'}</span>
                              <span className="cm-user-email">{user.email || 'N/A'}</span>
                            </div>
                          </label>
                        ))}
                        {!recipientSearch && (
                          <div ref={sentinelRef} style={{ height: 1 }}>
                            {filterLoadingMore && (
                              <div className="cm-list-state" style={{ padding: '12px 0' }}>
                                <FiLoader className="spin" size={18} />
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* ── Footer ── */}
              <div className="cm-footer">
                <button type="button" onClick={closeModal} className="cm-btn-cancel">Cancel</button>
                <button type="submit" className="cm-btn-submit">
                  {editingCampaign
                    ? <><FiEdit2 size={15} /> Save Changes</>
                    : <><FiPlus size={15} /> {formData.scheduled_at ? 'Schedule Campaign' : 'Create Campaign'}</>
                  }
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
      {confirmDialog && (
        <div className="cm-overlay" onClick={() => setConfirmDialog(null)}>
          <div className="cm-confirm" onClick={e => e.stopPropagation()} ref={confirmModalRef} role="dialog" aria-modal="true" aria-label={confirmDialog?.title}>
            <div className={`cm-confirm-icon cm-confirm-icon--${confirmDialog.variant}`}>
              {confirmDialog.variant === 'danger' ? <FiTrash2 size={20} /> : <FiSend size={20} />}
            </div>
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="cm-confirm-actions">
              <button className="cm-btn-cancel" onClick={() => setConfirmDialog(null)}>Cancel</button>
              <button
                className={`cm-confirm-ok cm-confirm-ok--${confirmDialog.variant}`}
                onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }}
              >
                {confirmDialog.variant === 'danger' ? <><FiTrash2 size={14} /> Delete</> : <><FiSend size={14} /> Send</>}
              </button>
            </div>
          </div>
        </div>
      )}
      <Toast toasts={toasts} dismiss={dismiss} />

      {/* ── Campaign Detail Drawer ── */}
      {detailOpen && (
        <div className="cm-overlay" onClick={closeDetail}>
          <div className="cd-drawer" onClick={e => e.stopPropagation()} ref={detailModalRef} role="dialog" aria-modal="true" aria-label="Campaign Details">
            <div className="cd-header">
              <div>
                <h2>{selectedCampaign?.name || 'Campaign Details'}</h2>
                {selectedCampaign && <p>{selectedCampaign.campaign_type} · <span className={`badge badge-${getStatusColor(selectedCampaign.status)}`}>{selectedCampaign.status}</span></p>}
              </div>
              <button className="cm-close" onClick={closeDetail} aria-label="Close details"><FiX size={18} /></button>
            </div>
            {detailLoading ? (
              <div className="cd-loading"><div className="spinner" /></div>
            ) : selectedCampaign ? (
              <div className="cd-body">
                <div className="cd-stats">
                  <div className="cd-stat">
                    <span className="cd-stat-val">{selectedCampaign.total_recipients}</span>
                    <span className="cd-stat-label">Recipients</span>
                  </div>
                  <div className="cd-stat">
                    <span className="cd-stat-val">{selectedCampaign.emails_sent || 0}</span>
                    <span className="cd-stat-label">Sent</span>
                  </div>
                  <div className="cd-stat">
                    <span className="cd-stat-val">
                      {selectedCampaign.emails_sent > 0
                        ? `${selectedCampaign.open_rate != null
                            ? Math.round(selectedCampaign.open_rate * 100)
                            : Math.round(((selectedCampaign.emails_opened || 0) / selectedCampaign.emails_sent) * 100)}%`
                        : '—'}
                    </span>
                    <span className="cd-stat-label">Open Rate</span>
                  </div>
                  <div className="cd-stat">
                    <span className="cd-stat-val">{selectedCampaign.emails_clicked || 0}</span>
                    <span className="cd-stat-label">Clicked</span>
                  </div>
                </div>
                <div className="cd-meta">
                  <div className="cd-meta-row"><span>Subject</span><span>{selectedCampaign.subject}</span></div>
                  <div className="cd-meta-row"><span>Template</span><span>{selectedCampaign.template_name || '—'}</span></div>
                  <div className="cd-meta-row"><span>Send Date</span><span>{fmtDate(selectedCampaign.sent_at)}</span></div>
                  <div className="cd-meta-row"><span>Scheduled At</span><span>{fmtDate(selectedCampaign.scheduled_at)}</span></div>
                  <div className="cd-meta-row"><span>Created</span><span>{fmtDate(selectedCampaign.created_at)}</span></div>
                </div>
                {selectedCampaign.logs?.length > 0 && (
                  <div className="cd-logs">
                    <div className="cd-logs-title">Email Log ({selectedCampaign.logs.length})</div>
                    <div className="cd-logs-list">
                      {selectedCampaign.logs.map((log, i) => (
                        <div key={i} className="cd-log-row">
                          <span className="cd-log-email">{log.email}</span>
                          <span className={`badge badge-${log.status === 'opened' ? 'success' : log.status === 'sent' ? 'info' : 'warning'}`}>{log.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

export default Campaigns;
