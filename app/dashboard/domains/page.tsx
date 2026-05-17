'use client';
import { useState, useEffect } from 'react';
import { Globe, Plus, Trash2 } from 'lucide-react';
import Toast from '@/components/ui/Toast';

interface Domain { id: string; domain: string; addedAt: number; }

export default function DomainsPage() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function fetchDomains() {
    const res = await fetch('/api/domains');
    if (res.ok) { const d = await res.json(); setDomains(d.domains || []); }
  }

  useEffect(() => { fetchDomains(); }, []);

  async function addDomain(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/domains', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: newDomain }),
    });
    const data = await res.json();
    if (res.ok) { showToast('Domain added!'); setNewDomain(''); fetchDomains(); }
    else showToast(data.error || 'Failed', 'error');
    setLoading(false);
  }

  async function deleteDomain(id: string) {
    const res = await fetch('/api/domains', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) { showToast('Domain removed'); fetchDomains(); }
    else showToast('Failed to remove', 'error');
    setConfirmDel(null);
  }

  return (
    <div style={{ padding: '28px', maxWidth: '800px' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>Domains</h1>
        <p style={{ fontSize: '13px', color: 'var(--text3)' }}>Add custom domains for your short links</p>
      </div>

      {/* Add domain */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '14px' }}>Add New Domain</h3>
        <form onSubmit={addDomain} style={{ display: 'flex', gap: '10px' }}>
          <input className="input" placeholder="go.yourdomain.com or yourdomain.com" value={newDomain} onChange={e => setNewDomain(e.target.value)} style={{ flex: 1 }} required />
          <button type="submit" className="btn btn-primary" disabled={loading}><Plus size={14} /> Add</button>
        </form>
      </div>

      {/* DNS instructions */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>DNS Setup Instructions</h3>
        <p style={{ fontSize: '13px', color: 'var(--text3)', marginBottom: '14px' }}>After adding a domain here, also add it in <strong style={{ color: 'var(--text2)' }}>Vercel → Project → Settings → Domains</strong>. Then set these DNS records:</p>
        {[
          { type: 'A', name: '@', value: '76.76.21.21', note: 'Root domain (e.g. yourdomain.com)' },
          { type: 'CNAME', name: 'go', value: 'cname.vercel-dns.com', note: 'Subdomain (e.g. go.yourdomain.com)' },
        ].map(r => (
          <div key={r.type + r.name} style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px 14px', marginBottom: '8px' }}>
            <div style={{ display: 'flex', gap: '20px', fontFamily: 'var(--mono)', fontSize: '12px', marginBottom: '4px' }}>
              <span style={{ color: 'var(--accent2)', minWidth: '50px' }}>{r.type}</span>
              <span style={{ color: 'var(--text2)', minWidth: '60px' }}>{r.name}</span>
              <span style={{ color: 'var(--green)' }}>{r.value}</span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{r.note}</div>
          </div>
        ))}
      </div>

      {/* Domain list */}
      <div className="card">
        <div className="section-header">
          <span style={{ fontWeight: '600', fontSize: '14px' }}>Your Domains</span>
          <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{domains.length} domain{domains.length !== 1 ? 's' : ''}</span>
        </div>
        {domains.length === 0 ? (
          <div className="empty">
            <div className="empty-icon"><Globe size={20} /></div>
            <div style={{ fontWeight: '600', color: 'var(--text2)', marginBottom: '6px' }}>No domains yet</div>
            <div style={{ fontSize: '13px' }}>Add your first domain above</div>
          </div>
        ) : (
          <table className="table">
            <thead><tr><th>Domain</th><th>Added</th><th></th></tr></thead>
            <tbody>
              {domains.map(d => (
                <tr key={d.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Globe size={14} style={{ color: 'var(--text3)' }} />
                      <span style={{ fontFamily: 'var(--mono)', fontSize: '13px', fontWeight: '500' }}>{d.domain}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                    {new Date(d.addedAt).toLocaleDateString()}
                  </td>
                  <td>
                    {confirmDel === d.id ? (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="btn btn-danger btn-sm" onClick={() => deleteDomain(d.id)}>Delete</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDel(null)}>Cancel</button>
                      </div>
                    ) : (
                      <button className="btn-icon" onClick={() => setConfirmDel(d.id)} style={{ color: 'var(--red)' }}><Trash2 size={14} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}
