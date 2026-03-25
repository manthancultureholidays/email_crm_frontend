import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { FiHome, FiUsers, FiMail, FiFileText, FiLogOut, FiMenu, FiBarChart2, FiActivity } from 'react-icons/fi';
import { logoutUser } from '../store/authSlice';
import '../styles/Sidebar.css';

const menuItems = [
  { path: '/dashboard',  icon: <FiHome />,     label: 'Dashboard' },
  { path: '/users',      icon: <FiUsers />,    label: 'Users' },
  { path: '/templates',  icon: <FiFileText />, label: 'Templates' },
  { path: '/campaigns',              icon: <FiMail />,       label: 'Campaigns' },
  { path: '/dashboard/campaigns/performance', icon: <FiBarChart2 />,  label: 'Performance' },
  { path: '/agent-productivity',              icon: <FiActivity />,   label: 'Agent Productivity' },
];

const Sidebar = ({ collapsed, onToggle }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <button className="toggle-btn" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <FiMenu />
        </button>
        {!collapsed && <span className="sidebar-title">Email CRM</span>}
      </div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/dashboard'}
            className={({ isActive }) => {
              const active = isActive || (item.path === '/dashboard' && location.pathname.startsWith('/dashboard/email-details'));
              return `nav-item ${active ? 'active' : ''}`;
            }}
            title={collapsed ? item.label : ''}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="logout-btn" onClick={handleLogout} title={collapsed ? 'Logout' : ''}>
          <span className="nav-icon"><FiLogOut /></span>
          <span className="nav-label">Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
