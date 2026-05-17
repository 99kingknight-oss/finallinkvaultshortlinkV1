'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus, Search, Copy, Trash2, QrCode, BarChart2, ExternalLink,
  ToggleLeft, ToggleRight, RefreshCw, Link2, Download, Edit2, X, Check
} from 'lucide-react';
import CreateLinkModal from '@/components/modals/CreateLinkModal';
import StatsModal from '@/components/modals/StatsModal';
import QRModal from '@/components/modals/QRModal';
import Toast from '@/components/ui/Toast';

interface LinkData {
  id: string; slug: string; domain: string; originalUrl: string; title: string;
  tags: string[]; createdAt: number; expiresAt: number | null; maxClicks: number | null;
  clicks: number; active: boolean; password: string; notes: string;
}
interface DomainItem { id: string; domain: string; }

const AUTO_DELETE_DAYS = 15;

export default function DashboardPage() {
  const router = useRouter();
  const [links, setLinks] = useState<LinkData[]>([]);
  const [stats, setStats] = useState({ total: 0, totalClicks: 0, activeLinks: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [filterDomain, setFilterDomain] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [statsLink, setStatsLink] = useState<LinkData | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editLink, setEditLink] = useState<LinkData | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  const fetchData = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (filterDomain) params.set('domain', filterDomain);
    const [lr, dr] = await Promise.all([
      fetch(`/api/links?${params.toString()}`),
      fetch('/api/domains'),
    ]);
    if (lr.status === 401) { router.push('/'); return; }
    if (lr.ok) {
      const d = await lr.json();
      setLinks(d.links || []);
      setStats({ total: d.total || 0, totalClicks: d.totalClicks || 0, activeLinks: d.activeLinks || 0 });
    }
    if (dr.ok) { const d = await dr.json(); setDomains(d.domains || []); }
    setLoading(false);
  }, [search, filterDomain, router]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function deleteLink(link: LinkData) {
    const res = await fetch('/api/links', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: link.domain, slug: link.slug }),
    });
    if (res.ok) { showToast('Link deleted'); fetchData(); }
    else showToast('Failed to delete', 'error');
    setConfirmDel(null);
  }

  async function bulkDelete() {
    const toDelete = Array.from(selected).map(key => {
      const [domain, slug] = key.split('|');
      return { domain, slug };
    });
    const res = await fetch('/api/links', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ links: toDelete }),
    });
    if (res.ok) {
      const d = await res.json();
      showToast(`Deleted ${d.deleted} links`);
      setSelected(new Set());
      fetchData();
    } else showToast('Failed to delete', 'error');
  }

  async function toggleLink(link: LinkData) {
    await fetch('/api/links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: link.domain, slug: link.slug, updates: { active: !link.active } }),
    });
    fetchData();
  }

  async function saveEdit() {
    if (!editLink) return;
    setEditSaving(true);
    const res = await fetch('/api/links', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: editLink.domain, slug: editLink.slug, originalUrl: editUrl, title: editTitle }),
    });
    if (res.ok) { showToast('Link updated!'); setEditLink(null); fetchData(); }
    else showToast('Failed to update', 'error');
    setEditSaving(false);
  }

  function startEdit(link: LinkData) {
    setEditLink(link);
    setEditUrl(link.originalUrl);
    setEditTitle(link.title || '');
  }

  function toggleSelect(key: string) {
    const s = new Set(selected);
    if (s.has(key)) s.delete(key); else s.add(key);
    setSelected(s);
  }

  function toggleSelectAll() {
    if (selected.size === links.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(links.map(l => `${l.domain}|${l.slug}`)));
    }
  }

  function exportCSV() {
    window.location.href = '/api/export';
  }

  function getDaysLeft(link: LinkData) {
    const autoDeleteAt = link.createdAt + AUTO_DELETE_DAYS * 24 * 60 * 60 * 1000;
    return Math.max(0, Math.ceil((autoDeleteAt - Date.now()) / 86400000));
  }

  function getStatus(link: LinkData) {
    const now = Date.now();
    if (!link.active) return { label: 'Disabled', cls: 'badge-gray' };
    if (link.expiresAt && link.expiresAt < now) return { label: 'Expired', cls: 'badge-red' };
    if (link.maxClicks !== null && link.maxClicks !== undefined && link.clicks >= link.maxClicks) return { label: 'Limit Hit', cls: 'badge-orange' };
    if (link.expiresAt && link.expiresAt - now < 86400000 * 3) return { label: 'Expiring', cls: 'badge-yellow' };
    return { label: 'Active', cls: 'badge-green' };
  }

  function shortUrl(link: LinkData) { return `https://${link.domain}/${link.slug}`; }
  function copy(text: string) { navigator.clipboard.writeText(text); showToast('Copied!'); }
  function fmt(ts: number) { return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }); }

  return (
    <div style={{ padding: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>Links</h1>
          <p style={{ fontSize: '13px', color: 'var(--text3)' }}>All links auto-delete after {AUTO_DELETE_DAYS} days</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-ghost" onClick={exportCSV} title="Export CSV"><Download size={14} /> Export CSV</button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={14} /> New Link</button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '16px', marginBottom: '24px' }}>
        {[
          { label: 'Total Links', value: stats.total, accent: 'purple' },
          { label: 'Total Clicks', value: stats.totalClicks, accent: 'green' },
          { label: 'Active Links', value: stats.activeLinks, accent: 'blue' },
        ].map(s => (
          <div key={s.label} className={`stat-card ${s.accent}`}>
            <div style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)', marginBottom: '8px' }}>{s.label}</div>
            <div style={{ fontSize: '28px', fontWeight: '800', letterSpacing: '-0.02em' }}>{(s.value || 0).toLocaleString()}</div>
          </div>
        ))}
      </div>

      {/* Filters + bulk actions */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
          <Search size={13} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input className="input" placeholder="Search links, URLs, tags..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '32px' }} />
        </div>
        {domains.length > 0 && (
          <select className="input" value={filterDomain} onChange={e => setFilterDomain(e.target.value)} style={{ width: 'auto', minWidth: '160px' }}>
            <option value="">All domains</option>
            {domains.map(d => <option key={d.id} value={d.domain}>{d.domain}</option>)}
          </select>
        )}
        <button className="btn-icon" onClick={fetchData} title="Refresh"><RefreshCw size={14} /></button>
        {selected.size > 0 && (
          <button className="btn btn-danger" onClick={bulkDelete}>
            <Trash2 size={14} /> Delete {selected.size} selected
          </button>
        )}
      </div>

      {/* Edit modal */}
      {editLink && (
        <div className="overlay" onClick={() => setEditLink(null)}>
          <div className="modal" onClick={(e: React.MouseEvent) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit2 size={15} style={{ color: 'var(--accent2)' }} />
                <h2 style={{ fontSize: '15px', fontWeight: '700' }}>Edit Link</h2>
              </div>
              <button className="btn-icon" onClick={() => setEditLink(null)}><X size={15} /></button>
            </div>
            <div style={{ padding: '20px 22px' }}>
              <div style={{ marginBottom: '14px' }}>
                <label className="label">Short Link</label>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '13px', color: 'var(--accent2)', padding: '9px 12px', background: 'var(--surface2)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  https://{editLink.domain}/{editLink.slug}
                </div>
              </div>
              <div style={{ marginBottom: '14px' }}>
                <label className="label">Destination URL</label>
                <input className="input" type="url" value={editUrl} onChange={e => setEditUrl(e.target.value)} placeholder="https://..." />
              </div>
              <div style={{ marginBottom: '20px' }}>
                <label className="label">Title</label>
                <input className="input" value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Link title" />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="btn btn-primary" onClick={saveEdit} disabled={editSaving} style={{ flex: 1, justifyContent: 'center' }}>
                  {editSaving ? 'Saving...' : <><Check size={14} /> Save Changes</>}
                </button>
                <button className="btn btn-ghost" onClick={() => setEditLink(null)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="empty"><span style={{ color: 'var(--text3)', fontSize: '13px', fontFamily: 'var(--mono)' }}>Loading...</span></div>
        ) : links.length === 0 ? (
          <div className="empty">
            <div className="empty-icon"><Link2 size={20} /></div>
            <div style={{ fontWeight: '600', marginBottom: '8px', color: 'var(--text2)' }}>{search ? 'No results found' : 'No links yet'}</div>
            <div style={{ fontSize: '13px', marginBottom: '16px' }}>{search ? 'Try a different search.' : 'Create your first short link.'}</div>
            {!search && <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}><Plus size={12} /> Create Link</button>}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '32px' }}>
                    <input type="checkbox" checked={selected.size === links.length && links.length > 0} onChange={toggleSelectAll} style={{ cursor: 'pointer' }} />
                  </th>
                  <th>Short Link</th>
                  <th>Destination</th>
                  <th>Clicks</th>
                  <th>Status</th>
                  <th>Auto-Delete</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {links.map(link => {
                  const status = getStatus(link);
                  const url = shortUrl(link);
                  const key = `${link.domain}|${link.slug}`;
                  const tableKey = `${link.domain}/${link.slug}`;
                  const daysLeft = getDaysLeft(link);
                  return (
                    <tr key={key} style={{ background: selected.has(key) ? 'rgba(108,99,255,0.05)' : undefined }}>
                      <td>
                        <input type="checkbox" checked={selected.has(key)} onChange={() => toggleSelect(key)} style={{ cursor: 'pointer' }} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                          <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--accent2)', fontWeight: '500' }}>/{link.slug}</span>
                          <button className="btn-icon" style={{ padding: '2px', border: 'none' }} onClick={() => copy(url)}><Copy size={11} /></button>
                          <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text3)', display: 'flex' }}><ExternalLink size={11} /></a>
                        </div>
                        {link.title && <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{link.title}</div>}
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '3px' }}>
                          <span style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{link.domain}</span>
                          {link.password && <span className="chip" style={{ fontSize: '10px' }}>🔒</span>}
                          {(link.tags || []).map((t: string) => <span key={t} className="chip" style={{ fontSize: '10px' }}>{t}</span>)}
                        </div>
                      </td>
                      <td style={{ maxWidth: '200px' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={link.originalUrl}>
                          {link.originalUrl}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontFamily: 'var(--mono)', fontWeight: '600', fontSize: '15px' }}>{(link.clicks || 0).toLocaleString()}</span>
                        {link.maxClicks !== null && link.maxClicks !== undefined && (
                          <div style={{ marginTop: '4px' }}>
                            <div className="progress" style={{ width: '60px' }}>
                              <div className="progress-fill" style={{ width: `${Math.min(100, ((link.clicks || 0) / link.maxClicks) * 100)}%` }} />
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--text3)', marginTop: '2px', fontFamily: 'var(--mono)' }}>{link.clicks}/{link.maxClicks}</div>
                          </div>
                        )}
                      </td>
                      <td><span className={`badge ${status.cls}`}>{status.label}</span></td>
                      <td>
                        <div style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px',
                          padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontFamily: 'var(--mono)',
                          background: daysLeft <= 3 ? 'rgba(239,68,68,0.12)' : daysLeft <= 7 ? 'rgba(234,179,8,0.12)' : 'rgba(255,255,255,0.05)',
                          color: daysLeft <= 3 ? 'var(--red)' : daysLeft <= 7 ? 'var(--yellow)' : 'var(--text3)',
                        }}>
                          🗑 {daysLeft}d
                        </div>
                      </td>
                      <td><span style={{ fontSize: '11px', fontFamily: 'var(--mono)', color: 'var(--text3)' }}>{fmt(link.createdAt)}</span></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <button className="btn-icon" onClick={() => toggleLink(link)} style={{ color: link.active ? 'var(--green)' : 'var(--text3)' }} title={link.active ? 'Disable' : 'Enable'}>
                            {link.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                          </button>
                          <button className="btn-icon" onClick={() => startEdit(link)} title="Edit"><Edit2 size={14} /></button>
                          <button className="btn-icon" onClick={() => setStatsLink(link)} title="Analytics"><BarChart2 size={14} /></button>
                          <button className="btn-icon" onClick={() => setQrUrl(url)} title="QR Code"><QrCode size={14} /></button>
                          {confirmDel === tableKey ? (
                            <>
                              <button className="btn btn-danger btn-sm" onClick={() => deleteLink(link)}>Yes</button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDel(null)}>No</button>
                            </>
                          ) : (
                            <button className="btn-icon" onClick={() => setConfirmDel(tableKey)} style={{ color: 'var(--red)' }} title="Delete"><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && <CreateLinkModal domains={domains} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); fetchData(); }} showToast={showToast} />}
      {statsLink && <StatsModal link={statsLink} onClose={() => setStatsLink(null)} />}
      {qrUrl && <QRModal url={qrUrl} onClose={() => setQrUrl(null)} />}
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}
