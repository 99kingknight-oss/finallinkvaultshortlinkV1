'use client';
import { useState, useEffect } from 'react';
import { TrendingUp, BarChart2 } from 'lucide-react';

interface LinkData { slug: string; domain: string; clicks: number; title: string; }

export default function AnalyticsPage() {
  const [links, setLinks] = useState<LinkData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/links').then(r => r.json()).then(d => {
      const sorted = (d.links || []).sort((a: LinkData, b: LinkData) => (b.clicks || 0) - (a.clicks || 0));
      setLinks(sorted);
      setLoading(false);
    });
  }, []);

  const totalClicks = links.reduce((s, l) => s + (l.clicks || 0), 0);
  const maxClicks = links[0]?.clicks || 1;

  return (
    <div style={{ padding: '28px', maxWidth: '900px' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>Analytics</h1>
        <p style={{ fontSize: '13px', color: 'var(--text3)' }}>Performance overview across all your links</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '16px', marginBottom: '24px' }}>
        {[
          { label: 'Total Links', value: links.length, accent: 'purple' },
          { label: 'Total Clicks', value: totalClicks, accent: 'green' },
          { label: 'Avg. Clicks / Link', value: links.length ? Math.round(totalClicks / links.length) : 0, accent: 'orange' },
        ].map(s => (
          <div key={s.label} className={`stat-card ${s.accent}`}>
            <div style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)', marginBottom: '8px' }}>{s.label}</div>
            <div style={{ fontSize: '28px', fontWeight: '800', letterSpacing: '-0.02em' }}>{(s.value || 0).toLocaleString()}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={15} style={{ color: 'var(--accent2)' }} />
            <span style={{ fontWeight: '600', fontSize: '14px' }}>Top Links by Clicks</span>
          </div>
        </div>
        {loading ? (
          <div className="empty"><span style={{ color: 'var(--text3)', fontSize: '13px' }}>Loading...</span></div>
        ) : links.length === 0 ? (
          <div className="empty">
            <div className="empty-icon"><BarChart2 size={20} /></div>
            <div style={{ fontWeight: '600', color: 'var(--text2)', marginBottom: '6px' }}>No data yet</div>
            <div style={{ fontSize: '13px' }}>Create and share links to see analytics here</div>
          </div>
        ) : (
          <div style={{ padding: '16px 24px' }}>
            {links.map((link, i) => (
              <div key={`${link.domain}/${link.slug}`} style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'var(--mono)', minWidth: '20px' }}>#{i + 1}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--accent2)', fontWeight: '500' }}>/{link.slug}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{link.domain}</span>
                    {link.title && <span style={{ fontSize: '11px', color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>— {link.title}</span>}
                  </div>
                  <span style={{ fontFamily: 'var(--mono)', fontWeight: '700', fontSize: '13px', flexShrink: 0, marginLeft: '12px' }}>{(link.clicks || 0).toLocaleString()}</span>
                </div>
                <div className="progress">
                  <div className="progress-fill" style={{ width: `${((link.clicks || 0) / maxClicks) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
