'use client';
import { useState, useEffect } from 'react';
import { X, Download, QrCode } from 'lucide-react';

interface Props { url: string; onClose: () => void; }

export default function QRModal({ url, onClose }: Props) {
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/qr?url=${encodeURIComponent(url)}`).then(r => r.json()).then(d => setQr(d.qr));
  }, [url]);

  function download() {
    if (!qr) return;
    const a = document.createElement('a');
    a.href = qr;
    a.download = 'qrcode.png';
    a.click();
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e: React.MouseEvent) => e.stopPropagation()} style={{ maxWidth: '320px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <QrCode size={15} style={{ color: 'var(--accent2)' }} />
            <h2 style={{ fontSize: '15px', fontWeight: '700' }}>QR Code</h2>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={15} /></button>
        </div>
        <div style={{ padding: '22px', textAlign: 'center' }}>
          {!qr ? (
            <div style={{ padding: '40px', color: 'var(--text3)', fontSize: '13px' }}>Generating...</div>
          ) : (
            <>
              <div style={{ background: 'var(--surface2)', borderRadius: '12px', padding: '16px', display: 'inline-block', marginBottom: '14px' }}>
                <img src={qr} alt="QR Code" style={{ width: '200px', height: '200px', display: 'block', borderRadius: '6px' }} />
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '11px', color: 'var(--text3)', marginBottom: '14px', wordBreak: 'break-all' }}>{url}</div>
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={download}>
                <Download size={14} /> Download PNG
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
