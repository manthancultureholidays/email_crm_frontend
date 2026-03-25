import { useState, useRef, useEffect } from 'react';
import { FiDownload, FiFileText, FiGrid } from 'react-icons/fi';
import './DownloadReportButton.css';

/**
 * Props:
 *  onDownload(format)  — called with 'pdf' or 'excel'
 *  loading             — optional bool, disables button while generating
 *  label               — optional string override (default "Download Report")
 */
export default function DownloadReportButton({ onDownload, loading: externalLoading, label = 'Download Report' }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const loading = externalLoading ?? busy;
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const pick = async (format) => {
    setOpen(false);
    if (externalLoading !== undefined) { onDownload(format); return; }
    setBusy(true);
    try { await onDownload(format); } finally { setBusy(false); }
  };

  return (
    <div className="drb-wrap" ref={ref}>
      <button
        className="drb-trigger"
        onClick={() => setOpen(o => !o)}
        disabled={loading}
        title={label}
      >
        <FiDownload size={14} className={loading ? 'drb-spin' : ''} />
        <span>{loading ? 'Preparing…' : label}</span>
        <span className={`drb-chevron${open ? ' drb-chevron--up' : ''}`}>▾</span>
      </button>

      {open && (
        <div className="drb-dropdown">
          <div className="drb-dropdown-title">Choose format</div>
          <button className="drb-option drb-option--pdf" onClick={() => pick('pdf')}>
            <FiFileText size={15} />
            <div>
              <span className="drb-option-name">PDF</span>
              <span className="drb-option-desc">Printable, formatted report</span>
            </div>
          </button>
          <button className="drb-option drb-option--excel" onClick={() => pick('excel')}>
            <FiGrid size={15} />
            <div>
              <span className="drb-option-name">Excel</span>
              <span className="drb-option-desc">Spreadsheet with all data</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
