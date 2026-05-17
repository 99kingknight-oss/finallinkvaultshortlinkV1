'use client';
import { useState, useEffect } from 'react';
import { X, BarChart2, ExternalLink } from 'lucide-react';

interface LinkData {
  slug: string; domain: string; clicks: number;
  maxClicks: number | null; expiresAt: number | null; password: string; createdAt: number;
}
interface ChartDay { date: string; clicks: number; }
interface RefData { name: string; count: number; }

interface Props { link: LinkData; onClose: () => void; }

export default function StatsModal({ link, onClose }: Props) {
  const [data, setData] = useState<{ totalClicks: number; chartData: ChartDay[]; topRefs: RefData[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetch(`/api/stats?domain=${encodeURIComponent(link.domain)}&slug=${encodeURIComponent(link.slug)}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); });
  }, [link.domain, link.slug]);

  const maxBar = data ? Math.max(...data.chartData.map(d => d.clicks), 1) : 1;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e: React.MouseEvent) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart2 size={15} style={{ color: 'var(--accent2)' }} />
              <h2 style={{ fontSize: '15px', fontWeight: '700' }}>Analytics</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--accent2)' }}>/{link.slug}</span>
              <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{link.domain}</span>
              <a href={`https://${link.domain}/${link.slug}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text3)', display: 'flex' }}><ExternalLink size={11} /></a>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={15} /></button>
        </div>

        <div style={{ padding: '20px 22px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text3)', fontSize: '13px' }}>Loading analytics...</div>
          ) : data ? (
            <>
              <div style={{ marginBottom: '24px' }}>
                <div style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)', marginBottom: '6px' }}>Total Clicks</div>
                <div style={{ fontSize: '44px', fontWeight: '800', letterSpacing: '-0.03em' }}>{(data.totalClicks || 0).toLocaleString()}</div>
                {link.maxClicks !== null && link.maxClicks !== undefined && (
                  <div style={{ marginTop: '8px' }}>
                    <div className="progress" style={{ width: '180px' }}>
                      <div className="progress-fill" style={{ width: `${Math.min(100, ((data.totalClicks || 0) / link.maxClicks) * 100)}%` }} />
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text3)', marginTop: '4px', fontFamily: 'var(--mono)' }}>{data.totalClicks} / {link.maxClicks} click limit</div>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '24px' }}>
                <div style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)', marginBottom: '12px' }}>Last 30 Days</div>
                <div className="bar-wrap">
                  {data.chartData.map(d => (
                    <div
                      key={d.date}
                      className={`bar ${d.date === today ? 'today' : ''}`}
                      style={{ height: `${Math.max(d.clicks > 0 ? (d.clicks / maxBar) * 100 : 3, 3)}%` }}
                      title={`${d.date}: ${d.clicks} clicks`}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{data.chartData[0]?.date}</span>
                  <span style={{ fontSize: '10px', color: 'var(--accent2)', fontFamily: 'var(--mono)' }}>Today</span>
                </div>
              </div>

              {data.topRefs && data.topRefs.length > 0 && (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)', marginBottom: '12px' }}>Top Referrers</div>
                  {data.topRefs.map(r => {
                    const pct = data.totalClicks > 0 ? (r.count / data.totalClicks) * 100 : 0;
                    return (
                      <div key={r.name} style={{ marginBottom: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>{r.name}</span>
                          <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{r.count} ({pct.toFixed(1)}%)</span>
                        </div>
                        <div className="progress"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
                  <div><span style={{ color: 'var(--text3)' }}>Created: </span><span style={{ fontFamily: 'var(--mono)' }}>{new Date(link.createdAt).toLocaleDateString()}</span></div>
                  <div><span style={{ color: 'var(--text3)' }}>Expires: </span><span style={{ fontFamily: 'var(--mono)' }}>{link.expiresAt ? new Date(link.expiresAt).toLocaleDateString() : 'Never'}</span></div>
                  {link.maxClicks !== null && link.maxClicks !== undefined && <div><span style={{ color: 'var(--text3)' }}>Click limit: </span><span style={{ fontFamily: 'var(--mono)' }}>{link.maxClicks}</span></div>}
                  <div><span style={{ color: 'var(--text3)' }}>Password: </span><span>{link.password ? '🔒 Yes' : 'No'}</span></div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
