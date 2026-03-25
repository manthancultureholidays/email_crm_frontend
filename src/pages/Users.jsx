import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiFilter, FiSearch, FiChevronDown, FiMail, FiX, FiSend, FiUsers } from 'react-icons/fi';
import { fetchUsers } from '../store/usersSlice';
import { fetchTemplates } from '../store/templatesSlice';
import api from '../services/authService';
import DownloadReportButton from '../components/DownloadReportButton';
import { downloadUsersReport } from '../services/reportDownload';
import Pagination from '../components/Pagination';
import '../components/Pagination.css';
import '../styles/Users.css';

const SEGMENTS = [
  { value: 'seg_1',  label: 'Newly Registered' },
  { value: 'seg_2',  label: 'Registered < 6 Months, No Booking' },
  { value: 'seg_3',  label: 'Registered 6M-4 Years, No Booking' },
  { value: 'seg_4',  label: 'Booked 6-12 Months Ago, Quiet' },
  { value: 'seg_5',  label: 'Booked 1-2 Years Ago, Quiet' },
  { value: 'seg_6',  label: 'Booked 2-3 Years Ago, Quiet' },
  { value: 'seg_7',  label: 'Booked 3-4 Years Ago, Quiet' },
  { value: 'seg_8',  label: 'Booked 1 Trip Only' },
  { value: 'seg_9',  label: 'Booked 2 Trips' },
  { value: 'seg_10', label: 'Booked 3 Trips' },
  { value: 'seg_11', label: 'More Than 4 Bookings' },
];

const COUNTRIES = [
  'United States', 'United Kingdom', 'Canada', 'India', 'Australia',
  'Jamaica', 'Mexico', 'Netherlands', 'South Africa', 'Spain',
  'Antigua and Barbuda', 'Brazil', 'Germany', 'Costa Rica', 'Italy',
  'Nigeria', 'Sweden', 'Ireland', 'Guatemala',
];

const ETHNICITY_GROUPS = [
  { value: 1, label: 'Black American' },
  { value: 2, label: 'White American' },
  { value: 3, label: 'Latin American' },
  { value: 4, label: 'British' },
  { value: 5, label: 'Black' },
  { value: 6, label: 'White' },
];

const DEFAULT_FILTERS = {
  AgentCategory: 'seg_1',
  EthnicityGroup: '',
  Country: '',
  SkinTone: '',
  LastLoginDays: '',
  NotLastLoginDays: '',
  RegDateFrom: '',
  RegDateTo: '',
};

const Users = () => {
  const dispatch = useDispatch();
  const { list: users, loading, totalcount } = useSelector((state) => state.users);
  const { list: templates } = useSelector((state) => state.templates);
  const [selectedFilters, setSelectedFilters] = useState(DEFAULT_FILTERS);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const usersPerPage = 30;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sendModal, setSendModal] = useState(null);
  const [sendForm, setSendForm] = useState({ template_id: '', subject: '' });
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState(null);

  useEffect(() => {
    dispatch(fetchTemplates());
    dispatch(fetchUsers({ AgentCategory: DEFAULT_FILTERS.AgentCategory, PageNo: 1, PageSize: 30 }));
  }, [dispatch]);

  const buildParams = (f) => {
    const p = { AgentCategory: f.AgentCategory };
    if (f.EthnicityGroup)   p.SkinTone = f.EthnicityGroup;
    if (f.Country)          p.Country = f.Country;
    if (f.LastLoginDays)    p.LastLoginDays = f.LastLoginDays;
    if (f.NotLastLoginDays) p.NotLastLoginDays = f.NotLastLoginDays;
    if (f.RegDateFrom)      p.RegDateFrom = f.RegDateFrom;
    if (f.RegDateTo)        p.RegDateTo = f.RegDateTo;
    return p;
  };

  const handleFilterChange = (key, value) => {
    const newFilters = { ...selectedFilters, [key]: value };
    setSelectedFilters(newFilters);
    dispatch(fetchUsers({ ...buildParams(newFilters), PageNo: 1, PageSize: 30 }));
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setSelectedFilters(DEFAULT_FILTERS);
    setSearchTerm('');
    dispatch(fetchUsers({ AgentCategory: DEFAULT_FILTERS.AgentCategory, PageNo: 1, PageSize: 30 }));
    setCurrentPage(1);
  };

  const openSendModal = (agent) => {
    setSendModal(agent);
    setSendForm({ template_id: '', subject: '' });
    setSendStatus(null);
  };

  const closeSendModal = () => { setSendModal(null); setSendStatus(null); };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setSending(true);
    setSendStatus(null);
    try {
      await api.post('/campaigns/send-single', {
        agentID: sendModal.id,
        AgentCategory: selectedFilters.AgentCategory,
        email: sendModal.email,
        name: sendModal.name,
        template_id: sendForm.template_id,
        subject: sendForm.subject,
      });
      setSendStatus('success');
      setTimeout(closeSendModal, 1500);
    } catch {
      setSendStatus('error');
    } finally {
      setSending(false);
    }
  };

  const filteredUsers = users.filter(user =>
    user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentUsers = filteredUsers;
  const totalPages = Math.ceil(totalcount / usersPerPage);

  return (
    <div className="users-container">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-header-icon"><FiUsers size={20} /></div>
          <div>
            <h1>User Management</h1>
            <p>Manage and filter your email campaign recipients</p>
          </div>
        </div>
        <DownloadReportButton onDownload={(fmt) => downloadUsersReport(fmt, filteredUsers)} />
      </div>

      <div className="filters-card">
        <button className="filters-header" onClick={() => setFiltersOpen(o => !o)}>
          <FiFilter />
          <h3>Filters</h3>
          <FiChevronDown className={`filters-chevron${filtersOpen ? ' open' : ''}`} />
        </button>
        <div className={`filters-content${filtersOpen ? ' open' : ''}`}>
          {/* Row 1: search + segment + skin tone + country */}
          <div className="filter-row">
            <div className="search-box">
              <FiSearch />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select className="filter-select" value={selectedFilters.AgentCategory} onChange={(e) => handleFilterChange('AgentCategory', e.target.value)}>
              {SEGMENTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <select className="filter-select" value={selectedFilters.EthnicityGroup} onChange={(e) => handleFilterChange('EthnicityGroup', e.target.value)}>
              <option value="">All Ethnicities</option>
              {ETHNICITY_GROUPS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <select className="filter-select" value={selectedFilters.Country} onChange={(e) => handleFilterChange('Country', e.target.value)}>
              <option value="">All Countries</option>
              {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {/* Row 2: login days + date range + clear */}
          <div className="filter-row">
            <input
              className="filter-input"
              type="number"
              placeholder="Last Login (days)"
              value={selectedFilters.LastLoginDays}
              onChange={(e) => handleFilterChange('LastLoginDays', e.target.value)}
            />
            <input
              className="filter-input"
              type="number"
              placeholder="Not Logged In (days)"
              value={selectedFilters.NotLastLoginDays}
              onChange={(e) => handleFilterChange('NotLastLoginDays', e.target.value)}
            />
            <div className="filter-date-group">
              <span className="filter-date-label">Reg From</span>
              <input
                className="filter-input"
                type="date"
                value={selectedFilters.RegDateFrom}
                onChange={(e) => handleFilterChange('RegDateFrom', e.target.value)}
              />
            </div>
            <div className="filter-date-group">
              <span className="filter-date-label">Reg To</span>
              <input
                className="filter-input"
                type="date"
                value={selectedFilters.RegDateTo}
                onChange={(e) => handleFilterChange('RegDateTo', e.target.value)}
              />
            </div>
            <button onClick={clearFilters} className="btn-secondary">Clear</button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-container"><div className="spinner"></div></div>
      ) : (
        <>
          <div className="table-card">
            <div className="table-scroll">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Agent ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Country</th>
                    <th>Ethnicity</th>
                    <th>Last Login</th>
                    <th>Registered</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {currentUsers.length === 0 ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>No users found for the selected filters.</td></tr>
                  ) : currentUsers.map(user => (
                    <tr key={user.id}>
                      <td>{user.id}</td>
                      <td>{user.name || 'N/A'}</td>
                      <td>{user.email || 'N/A'}</td>
                      <td>{user.region || 'N/A'}</td>
                      <td>{user.nationality || 'N/A'}</td>
                      <td>{user.lastLogin || 'N/A'}</td>
                      <td>{user.created_date || 'N/A'}</td>
                      <td>
                        <button className="send-mail-btn" onClick={() => openSendModal(user)}>
                          <FiMail size={13} /> Send Mail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={totalcount}
            pageSize={usersPerPage}
            itemLabel="users"
            onChange={(p) => {
              setCurrentPage(p);
              dispatch(fetchUsers({ ...buildParams(selectedFilters), PageNo: p, PageSize: 30 }));
            }}
          />
        </>
      )}

      {sendModal && (
        <div className="sm-overlay" onClick={closeSendModal}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sm-header">
              <div className="sm-header-left">
                <div className="sm-icon"><FiMail size={16} /></div>
                <div>
                  <h3>Send Email</h3>
                  <p>{sendModal.name} &bull; {sendModal.email}</p>
                </div>
              </div>
              <button className="sm-close" onClick={closeSendModal}><FiX size={16} /></button>
            </div>

            <form onSubmit={handleSendEmail} className="sm-body">
              <div className="sm-field">
                <label>Template</label>
                <select value={sendForm.template_id} required
                  onChange={(e) => setSendForm(prev => ({ ...prev, template_id: e.target.value }))}>
                  <option value="">Select a template</option>
                  {templates.filter(t => t.template_type !== 'mailchimp').length > 0 && (
                    <optgroup label="── My Templates">
                      {templates.filter(t => t.template_type !== 'mailchimp').map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </optgroup>
                  )}
                  {templates.filter(t => t.template_type === 'mailchimp').length > 0 && (
                    <optgroup label="── Mailchimp Templates">
                      {templates.filter(t => t.template_type === 'mailchimp').map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <div className="sm-field">
                <label>Subject <span>(optional — overrides template)</span></label>
                <input type="text" placeholder="Leave blank to use template subject"
                  value={sendForm.subject}
                  onChange={(e) => setSendForm(prev => ({ ...prev, subject: e.target.value }))} />
              </div>

              {sendStatus === 'success' && <p className="sm-status success">✓ Email sent successfully!</p>}
              {sendStatus === 'error'   && <p className="sm-status error">✗ Failed to send. Please try again.</p>}

              <div className="sm-footer">
                <button type="button" className="sm-btn-cancel" onClick={closeSendModal}>Cancel</button>
                <button type="submit" className="sm-btn-send" disabled={sending}>
                  {sending ? 'Sending...' : <><FiSend size={13} /> Send Email</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
