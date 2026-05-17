'use client';
import { useState } from 'react';
import { X, Link2, RefreshCw, Clock, Tag, Shield, Zap, Hash, ChevronDown, ChevronUp } from 'lucide-react';
import { generateSlug, slugFromUrl } from '@/lib/slugs';

interface DomainItem { id: string; domain: string; }
interface Props {
  domains: DomainItem[];
  onClose: () => void;
  onCreated: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const EXPIRY_PRESETS = [
  { label: '1 hour', ms: 3600000 },
  { label: '24 hours', ms: 86400000 },
  { label: '7 days', ms: 7 * 86400000 },
  { label: '30 days', ms: 30 * 86400000 },
  { label: '90 days', ms: 90 * 86400000 },
];

export default function CreateLinkModal({ domains, onClose, onCreated, showToast }: Props) {
  const [url, setUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [domain, setDomain] = useState(domains[0]?.domain || '');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxClicks, setMaxClicks] = useState('');
  const [password, setPassword] = useState('');
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [notes, setNotes] = useState('');
  const [showAdv, setShowAdv] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ shortUrl: string } | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  function onUrlChange(val: string) {
    setUrl(val);
    if (val.startsWith('http')) setSuggestions(slugFromUrl(val));
    else setSuggestions([]);
  }

  function setExpiry(ms: number) {
    setExpiresAt(new Date(Date.now() + ms).toISOString().slice(0, 16));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!domain) { setError('Add a domain first in the Domains section'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalUrl: url,
          customSlug: slug || undefined,
          domain, title, notes,
          tags: tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
          expiresAt: expiresAt || undefined,
          maxClicks: maxClicks || undefined,
          password: password || undefined,
          utmSource: utmSource || undefined,
          utmMedium: utmMedium || undefined,
          utmCampaign: utmCampaign || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Something went wrong'); setLoading(false); return; }
      setResult({ shortUrl: data.shortUrl });
      showToast('Link created!');
    } catch (_) {
      setError('Network error');
    }
    setLoading(false);
  }

  function copyAndClose() {
    if (result) { navigator.clipboard.writeText(result.shortUrl); showToast('Copied!'); onCreated(); }
  }

  function reset() {
    setResult(null); setUrl(''); setSlug(''); setTitle(''); setTags('');
    setExpiresAt(''); setMaxClicks(''); setPassword('');
    setUtmSource(''); setUtmMedium(''); setUtmCampaign(''); setNotes('');
    setSuggestions([]);
  }

  if (domains.length === 0) {
    return (
      <div className="overlay" onClick={onClose}>
        <div className="modal" onClick={(e: React.MouseEvent) => e.stopPropagation()} style={{ padding: '40px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '14px' }}>🌐</div>
          <h3 style={{ fontWeight: '700', marginBottom: '8px', fontSize: '16px' }}>No Domains Added Yet</h3>
          <p style={{ color: 'var(--text3)', fontSize: '13px', marginBottom: '20px' }}>Go to the Domains section to add a custom domain first.</p>
          <button className="btn btn-primary" onClick={onClose}>Got it</button>
        </div>
      </div>
    );
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link2 size={15} style={{ color: 'var(--accent2)' }} />
            <h2 style={{ fontSize: '15px', fontWeight: '700' }}>Create Short Link</h2>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={15} /></button>
        </div>

        <div style={{ padding: '20px 22px' }}>
          {result ? (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>🎉</div>
              <h3 style={{ fontWeight: '700', marginBottom: '6px', fontSize: '16px' }}>Link Created!</h3>
              <div style={{ background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: '10px', padding: '14px', fontFamily: 'var(--mono)', fontSize: '13px', color: 'var(--accent2)', margin: '14px 0', wordBreak: 'break-all' }}>
                {result.shortUrl}
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={copyAndClose}>Copy & Close</button>
                <button className="btn btn-ghost" onClick={reset}>Create Another</button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit}>
              {/* URL */}
              <div style={{ marginBottom: '14px' }}>
                <label className="label">Destination URL *</label>
                <input className="input" type="url" placeholder="https://example.com/very/long/url" value={url} onChange={e => onUrlChange(e.target.value)} required autoFocus />
              </div>

              {/* Domain + Slug */}
              <div style={{ marginBottom: '6px' }}>
                <label className="label">Short Link</label>
                <div className="slug-preview">
                  <select value={domain} onChange={e => setDomain(e.target.value)} style={{ background: 'var(--surface3)', border: 'none', borderRight: '1px solid var(--border2)', padding: '9px 10px', color: 'var(--text2)', fontFamily: 'var(--mono)', fontSize: '12px', outline: 'none', cursor: 'pointer' }}>
                    {domains.map(d => <option key={d.id} value={d.domain}>{d.domain}/</option>)}
                  </select>
                  <input className="slug-preview-input" placeholder="auto-generated" value={slug} onChange={e => setSlug(e.target.value.replace(/[^a-zA-Z0-9-_]/g, ''))} />
                  <button type="button" onClick={() => setSlug(generateSlug(6))} title="Random slug" style={{ padding: '9px 10px', background: 'none', border: 'none', borderLeft: '1px solid var(--border2)', cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center' }}>
                    <RefreshCw size={13} />
                  </button>
                </div>
              </div>

              {suggestions.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text3)', alignSelf: 'center' }}>Suggestions:</span>
                  {suggestions.map(s => (
                    <button key={s} type="button" onClick={() => setSlug(s)} style={{ padding: '2px 8px', background: slug === s ? 'var(--accent)' : 'var(--surface3)', color: slug === s ? 'white' : 'var(--text2)', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '11px', fontFamily: 'var(--mono)', cursor: 'pointer' }}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <p style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '14px' }}>Empty = auto-generated · 🔄 = random</p>

              {/* Title */}
              <div style={{ marginBottom: '14px' }}>
                <label className="label">Title (optional)</label>
                <input className="input" placeholder="My Campaign Link" value={title} onChange={e => setTitle(e.target.value)} />
              </div>

              {/* Expiry */}
              <div style={{ marginBottom: '14px' }}>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={10} /> Expiry Date (optional)</label>
                <div style={{ display: 'flex', gap: '5px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  {EXPIRY_PRESETS.map(p => (
                    <button key={p.label} type="button" onClick={() => setExpiry(p.ms)} style={{ padding: '3px 9px', fontSize: '11px', fontFamily: 'var(--mono)', background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: '6px', color: 'var(--text2)', cursor: 'pointer' }}>
                      {p.label}
                    </button>
                  ))}
                  {expiresAt && <button type="button" onClick={() => setExpiresAt('')} style={{ padding: '3px 9px', fontSize: '11px', background: 'none', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: 'var(--red)', cursor: 'pointer' }}>Clear</button>}
                </div>
                <input className="input" type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} min={new Date().toISOString().slice(0, 16)} />
              </div>

              {/* Max clicks */}
              <div style={{ marginBottom: '14px' }}>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Hash size={10} /> Click Limit (optional)</label>
                <input className="input" type="number" placeholder="e.g. 100 — link stops working after this many clicks" min="1" value={maxClicks} onChange={e => setMaxClicks(e.target.value)} />
              </div>

              {/* Tags */}
              <div style={{ marginBottom: '14px' }}>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Tag size={10} /> Tags (comma separated)</label>
                <input className="input" placeholder="social, campaign, promo" value={tags} onChange={e => setTags(e.target.value)} />
              </div>

              {/* Advanced */}
              <button type="button" onClick={() => setShowAdv(!showAdv)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text3)', padding: '4px 0', marginBottom: '10px' }}>
                {showAdv ? <ChevronUp size={12} /> : <ChevronDown size={12} />} Advanced Options
              </button>

              {showAdv && (
                <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '16px', marginBottom: '14px' }}>
                  <div style={{ marginBottom: '12px' }}>
                    <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Shield size={10} /> Password Protection</label>
                    <input className="input" type="text" placeholder="Leave empty for no password" value={password} onChange={e => setPassword(e.target.value)} />
                  </div>
                  <div style={{ marginBottom: '12px' }}>
                    <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Zap size={10} /> UTM Parameters</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                      {[
                        { label: 'Source', val: utmSource, set: setUtmSource, ph: 'google' },
                        { label: 'Medium', val: utmMedium, set: setUtmMedium, ph: 'cpc' },
                        { label: 'Campaign', val: utmCampaign, set: setUtmCampaign, ph: 'launch' },
                      ].map(f => (
                        <div key={f.label}>
                          <div style={{ fontSize: '10px', color: 'var(--text3)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{f.label}</div>
                          <input className="input" placeholder={f.ph} value={f.val} onChange={e => f.set(e.target.value)} style={{ fontSize: '12px', padding: '7px 10px' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="label">Internal Notes</label>
                    <input className="input" placeholder="Private notes about this link" value={notes} onChange={e => setNotes(e.target.value)} />
                  </div>
                </div>
              )}

              {error && (
                <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px', fontSize: '13px', color: 'var(--red)' }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 1, justifyContent: 'center' }}>
                  {loading ? 'Creating...' : 'Create Short Link →'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
