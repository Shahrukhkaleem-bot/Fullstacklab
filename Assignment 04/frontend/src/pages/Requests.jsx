import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, query } from '../api/client.js';
import RequestTable from '../components/RequestTable.jsx';
import { ErrorBox, Loading } from '../components/Ui.jsx';
import { PRIORITIES, STATUSES, label } from '../rules.js';
import { useLoad } from '../useLoad.js';

const FILTERS = ['search', 'categoryId', 'status', 'priority'];

export default function Requests() {
  // The URL is the source of truth, so filtered pages can be bookmarked and "Back" works.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTERS.map((name) => [name, params.get(name) ?? '']));
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const [search, setSearch] = useState(filters.search);
  useEffect(() => setSearch(filters.search), [filters.search]);

  const path = `/requests${query({ ...filters, page, limit: 10 })}`;
  const list = useLoad(() => api(path), path);
  const categories = useLoad(() => api('/categories'), 'categories');

  const update = (changes) => setParams(query({ ...filters, ...changes }).slice(1));
  const select = (name, all, options) => (
    <div className="col-sm-4 col-lg-2">
      <select className="form-select" aria-label={all} name={name} value={filters[name]} onChange={(event) => update({ [name]: event.target.value })}>
        <option value="">{all}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );
  const pagination = list.data?.pagination;

  return (
    <>
      <h1 className="h3 mb-3">Requests</h1>
      <form className="row g-2 mb-3" role="search" onSubmit={(event) => { event.preventDefault(); update({ search: search.trim() }); }}>
        <div className="col-lg-4">
          <div className="input-group">
            <input className="form-control" name="search" aria-label="Search by title" placeholder="Search by title" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} />
            <button type="submit" className="btn btn-brand"><i className="bi bi-search" /><span className="visually-hidden">Search</span></button>
          </div>
        </div>
        {select('categoryId', 'All categories', (categories.data ?? []).map((item) => [item.id, item.name]))}
        {select('status', 'All statuses', STATUSES.map((value) => [value, label(value)]))}
        {select('priority', 'All priorities', PRIORITIES.map((value) => [value, label(value)]))}
        <div className="col-lg-2">
          <button type="button" className="btn btn-outline-secondary w-100" onClick={() => setParams('')}>Clear filters</button>
        </div>
      </form>

      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && <Loading />}
      {list.data && (
        <>
          <div className="card"><RequestTable requests={list.data.items} categories={categories.data ?? []} /></div>
          <div className="d-flex justify-content-between align-items-center mt-3">
            <span className="text-muted small">{pagination.total} request(s), page {pagination.page} of {Math.max(1, pagination.totalPages)}</span>
            <div className="btn-group">
              <button type="button" className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>Previous</button>
              <button type="button" className="btn btn-outline-secondary btn-sm" disabled={page >= pagination.totalPages} onClick={() => update({ page: page + 1 })}>Next</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
