import { useEffect, useState, useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useDispatch, useSelector } from 'react-redux';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiSave, FiMail, FiEye, FiSearch, FiFileText, FiCalendar } from 'react-icons/fi';
import { fetchTemplates, createTemplate, updateTemplate, deleteTemplate } from '../store/templatesSlice';
import DownloadReportButton from '../components/DownloadReportButton';
import Toast, { useToast } from '../components/Toast';
import '../styles/Templates.css';

// ── Templates report download ─────────────────────────────────────────────────
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

function downloadTemplatesReport(format, templates) {
  const rows = templates.map((t, i) => ({
    '#': i + 1,
    Name: t.name,
    Subject: t.subject,
    Created: new Date(t.created_at).toLocaleDateString(),
  }));
  if (format === 'pdf') {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, pageW, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Email Templates Report', 14, 14);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(`Generated: ${new Date().toLocaleString()}   |   Total: ${rows.length}`, 14, 28);
    autoTable(doc, {
      startY: 32,
      head: [['#', 'Name', 'Subject', 'Created']],
      body: rows.map(r => [r['#'], r.Name, r.Subject, r.Created]),
      headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });
    doc.save('templates_report.pdf');
  } else {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Templates');
    XLSX.writeFile(wb, 'templates_report.xlsx');
  }
}

const Templates = () => {
  const dispatch = useDispatch();
  const { list: templates, loading } = useSelector((s) => s.templates);

  const { toasts, show: showToast, dismiss } = useToast();
  const [search, setSearch]                   = useState('');
  const [showModal, setShowModal]             = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [formData, setFormData]               = useState({ name: '', subject: '', body: '' });
  const [previewHtml, setPreviewHtml]         = useState(null);
  const [deleteTarget, setDeleteTarget]       = useState(null);
  const deleteModalRef  = useRef(null);
  const previewModalRef = useRef(null);
  const editModalRef    = useRef(null);
  useFocusTrap(deleteModalRef,  !!deleteTarget);
  useFocusTrap(previewModalRef, !!previewHtml);
  useFocusTrap(editModalRef,    showModal);

  useEffect(() => { dispatch(fetchTemplates()); }, [dispatch]);

  const filtered = templates.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subject.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const action = editingTemplate
      ? await dispatch(updateTemplate({ id: editingTemplate.id, data: formData }))
      : await dispatch(createTemplate(formData));
    if (action.error) {
      showToast(editingTemplate ? 'Failed to update template.' : 'Failed to create template.', 'error');
    } else {
      showToast(editingTemplate ? 'Template updated.' : 'Template created.', 'success');
      closeModal();
    }
  };

  const handleEdit = (t) => {
    setEditingTemplate(t);
    setFormData({ name: t.name, subject: t.subject, body: t.body });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const action = await dispatch(deleteTemplate(deleteTarget.id));
    if (action.error) showToast('Failed to delete template.', 'error');
    else showToast('Template deleted.', 'success');
    setDeleteTarget(null);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingTemplate(null);
    setFormData({ name: '', subject: '', body: '' });
  };

  const openCreate = () => {
    setEditingTemplate(null);
    setFormData({ name: '', subject: '', body: '' });
    setShowModal(true);
  };

  return (
    <div className="tpl-page">

      {/* ── Header ── */}
      <div className="tpl-page-header">
        <div className="tpl-page-title">
          <div className="tpl-page-icon"><FiFileText size={20} /></div>
          <div>
            <h1>Email Templates</h1>
            <p>{templates.length} template{templates.length !== 1 ? 's' : ''} available</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <DownloadReportButton onDownload={(fmt) => downloadTemplatesReport(fmt, filtered)} />
          <button className="btn-primary" onClick={openCreate}>
            <FiPlus size={15} /> New Template
          </button>
        </div>
      </div>

      {/* ── Search Bar ── */}
      <div className="tpl-search-bar">
        <FiSearch size={15} className="tpl-search-icon" />
        <input
          type="text"
          placeholder="Search templates by name or subject…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="tpl-search-clear" onClick={() => setSearch('')} aria-label="Clear search"><FiX size={13} /></button>
      </div>

      {/* ── Grid ── */}
      <div className="tpl-scroll">
        {loading ? (
          <div className="tpl-loading"><div className="spinner" /><span>Loading templates…</span></div>
        ) : filtered.length === 0 ? (
          <div className="tpl-empty">
            <div className="tpl-empty-icon"><FiMail size={32} /></div>
            <p>{search ? 'No templates match your search.' : 'No templates yet.'}</p>
            {!search && (
              <button className="btn-primary" onClick={openCreate}><FiPlus size={14} /> Create your first template</button>
            )}
          </div>
        ) : (
          <div className="tpl-grid">
            {filtered.map((t, i) => (
              <div key={t.id} className={`tpl-card tpl-card--${i % 5}`}>
                <div className="tpl-card-top">
                  <div className="tpl-card-icon"><FiMail size={16} /></div>
                  <div className="tpl-card-actions">
                    <button className="tpl-icon-btn" title="Preview" aria-label={`Preview ${t.name}`} onClick={() => setPreviewHtml({ name: t.name, html: t.body })}><FiEye size={14} /></button>
                    <button className="tpl-icon-btn" title="Edit" aria-label={`Edit ${t.name}`} onClick={() => handleEdit(t)}><FiEdit2 size={14} /></button>
                    <button className="tpl-icon-btn danger" title="Delete" aria-label={`Delete ${t.name}`} onClick={() => setDeleteTarget(t)}><FiTrash2 size={14} /></button>
                  </div>
                </div>
                <div className="tpl-card-body">
                  <h3 className="tpl-card-name">{t.name}</h3>
                  <p className="tpl-card-subject"><FiMail size={11} />{t.subject}</p>
                  <div className="tpl-card-preview" dangerouslySetInnerHTML={{ __html: t.body.substring(0, 120) + '…' }} />
                </div>
                <div className="tpl-card-footer">
                  <span className="tpl-card-date"><FiCalendar size={11} />{new Date(t.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Delete Confirmation Modal ── */}
      {deleteTarget && (
        <div className="tpl-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="tpl-delete-modal" onClick={e => e.stopPropagation()} ref={deleteModalRef} role="dialog" aria-modal="true" aria-label="Delete Template">
            <div className="tpl-delete-icon"><FiTrash2 size={22} /></div>
            <h3>Delete Template</h3>
            <p>Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This action cannot be undone.</p>
            <div className="tpl-delete-actions">
              <button className="btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="tpl-delete-confirm-btn" onClick={handleDelete}><FiTrash2 size={13} /> Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Read-only Preview Modal ── */}
      {previewHtml && (
        <div className="tpl-overlay" onClick={() => setPreviewHtml(null)}>
          <div className="tpl-preview-modal" onClick={e => e.stopPropagation()} ref={previewModalRef} role="dialog" aria-modal="true" aria-label={`Preview ${previewHtml?.name}`}>
            <div className="tpl-preview-header">
              <span><FiEye size={14} /> {previewHtml.name}</span>
              <button className="tpl-close-btn" onClick={() => setPreviewHtml(null)} aria-label="Close preview"><FiX size={14} /></button>
            </div>
            <iframe
              srcDoc={previewHtml.html || '<p style="color:#94a3b8;text-align:center;padding:60px;font-family:sans-serif">No content</p>'}
              title="Preview"
              className="tpl-preview-iframe"
              sandbox="allow-same-origin"
            />
          </div>
        </div>
      )}

      {/* ── Create / Edit Modal (split: form + live preview) ── */}
      {showModal && (
        <div className="tpl-overlay" onClick={closeModal}>
          <div className="tpl-modal tpl-modal--split" onClick={e => e.stopPropagation()} ref={editModalRef} role="dialog" aria-modal="true" aria-label={editingTemplate ? 'Edit Template' : 'New Template'}>

            {/* Header */}
            <div className="tpl-modal-header">
              <div className="tpl-modal-header-left">
                <div className="tpl-modal-icon"><FiFileText size={16} /></div>
                <h2>{editingTemplate ? 'Edit Template' : 'New Template'}</h2>
              </div>
              <button className="tpl-close-btn" onClick={closeModal} aria-label="Close modal"><FiX size={14} /></button>
            </div>

            <form className="tpl-modal-split-body" onSubmit={handleSubmit}>

              {/* Left — Edit Form */}
              <div className="tpl-modal-form-panel">
                <div className="tpl-modal-body">
                  <div className="tpl-form-group">
                    <label>Template Name</label>
                    <input type="text" value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      required placeholder="e.g. Welcome Email" />
                  </div>
                  <div className="tpl-form-group">
                    <label>Subject Line</label>
                    <input type="text" value={formData.subject}
                      onChange={e => setFormData({ ...formData, subject: e.target.value })}
                      required placeholder="e.g. Welcome to TakeYourBreak!" />
                  </div>
                  <div className="tpl-form-group tpl-form-grow">
                    <label>Body <span className="tpl-label-hint">(HTML supported)</span></label>
                    <textarea value={formData.body}
                      onChange={e => setFormData({ ...formData, body: e.target.value })}
                      required placeholder="<h1>Hello!</h1><p>Your email content here…</p>" />
                  </div>
                </div>
                <div className="tpl-modal-actions">
                  <button type="button" className="btn-secondary" onClick={closeModal}>Cancel</button>
                  <button type="submit" className="btn-primary">
                    {editingTemplate ? <><FiSave size={14} /> Update</> : <><FiPlus size={14} /> Create</>}
                  </button>
                </div>
              </div>

              {/* Right — Live Preview */}
              <div className="tpl-modal-preview-panel">
                <div className="tpl-modal-preview-label">
                  <FiEye size={13} /> Live Preview
                </div>
                {formData.body ? (
                  <iframe
                    srcDoc={formData.body}
                    title="Live Preview"
                    className="tpl-modal-preview-iframe"
                    sandbox="allow-same-origin"
                  />
                ) : (
                  <div className="tpl-modal-preview-empty">
                    <FiMail size={28} />
                    <p>Start typing HTML to see a live preview here.</p>
                  </div>
                )}
              </div>

            </form>
          </div>
        </div>
      )}

      <Toast toasts={toasts} dismiss={dismiss} />
    </div>
  );
};

export default Templates;
