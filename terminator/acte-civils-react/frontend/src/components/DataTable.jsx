import { useMemo, useState } from 'react';

/**
 * Tableau générique avec recherche et pagination côté client.
 * columns: [{ key, label, render? }]
 */
export default function DataTable({ columns, rows, searchKeys = [], pageSize = 10, emptyLabel = 'Aucun enregistrement trouvé' }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((row) =>
      (searchKeys.length ? searchKeys : columns.map((c) => c.key)).some((k) =>
        String(row[k] ?? '').toLowerCase().includes(q)
      )
    );
  }, [rows, query, searchKeys, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div>
      <div className="table-toolbar">
        <input
          className="search-input"
          placeholder="Rechercher..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
        />
        <span className="text-muted" style={{ fontSize: '0.85rem' }}>
          {filtered.length} enregistrement{filtered.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((c) => <th key={c.key}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr><td colSpan={columns.length} className="empty-state">{emptyLabel}</td></tr>
            )}
            {pageRows.map((row, i) => (
              <tr key={row.id_auto ?? row.idOFF ?? row.id ?? i}>
                {columns.map((c) => (
                  <td key={c.key}>{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex gap-8 mt-16" style={{ justifyContent: 'center' }}>
          <button className="btn btn-outline btn-sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>← Précédent</button>
          <span className="text-muted" style={{ alignSelf: 'center', fontSize: '0.85rem' }}>Page {page} / {totalPages}</span>
          <button className="btn btn-outline btn-sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>Suivant →</button>
        </div>
      )}
    </div>
  );
}
