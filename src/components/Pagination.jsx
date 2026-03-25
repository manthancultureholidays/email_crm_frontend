const Pagination = ({ page, totalPages, onChange, totalItems, pageSize, itemLabel = 'items' }) => {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
      acc.push(p);
      return acc;
    }, []);

  const from = (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, totalItems);

  return (
    <div className="pg-bar">
      {totalItems != null && (
        <span className="pg-info">{from}–{to} of {totalItems} {itemLabel}</span>
      )}
      <div className="pg-btns">
        <button className="pg-btn" onClick={() => onChange(1)} disabled={page === 1}>«</button>
        <button className="pg-btn" onClick={() => onChange(page - 1)} disabled={page === 1}>‹</button>
        {pages.map((p, i) =>
          p === '...'
            ? <span key={`e${i}`} className="pg-ellipsis">…</span>
            : <button key={p} className={`pg-btn${page === p ? ' pg-active' : ''}`} onClick={() => onChange(p)}>{p}</button>
        )}
        <button className="pg-btn" onClick={() => onChange(page + 1)} disabled={page === totalPages}>›</button>
        <button className="pg-btn" onClick={() => onChange(totalPages)} disabled={page === totalPages}>»</button>
      </div>
    </div>
  );
};

export default Pagination;
