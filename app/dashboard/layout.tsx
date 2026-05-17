'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Link2, BarChart2, Globe, Users, LogOut, ChevronRight, ShieldAlert } from 'lucide-react';

interface NavItem { label: string; icon: React.ReactNode; path: string; adminOnly?: boolean; }

const NAV: NavItem[] = [
  { label: 'Links', icon: <Link2 size={15} />, path: '/dashboard' },
  { label: 'Analytics', icon: <BarChart2 size={15} />, path: '/dashboard/analytics' },
  { label: 'Domains', icon: <Globe size={15} />, path: '/dashboard/domains', adminOnly: true },
  { label: 'Users', icon: <Users size={15} />, path: '/dashboard/users', adminOnly: true },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [showLogoutAll, setShowLogoutAll] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem('lv_user');
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch (_) {}
    }
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    sessionStorage.removeItem('lv_user');
    router.push('/');
  }

  async function logoutAll() {
    await fetch('/api/auth/logout-all', { method: 'POST' });
    sessionStorage.removeItem('lv_user');
    router.push('/');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        {/* Logo */}
        <div style={{ padding: '18px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', background: 'var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px var(--accent-glow)', flexShrink: 0 }}>
              <Link2 size={16} color="white" />
            </div>
            <div>
              <div style={{ fontWeight: '700', fontSize: '14px' }}>LinkVault</div>
              <div style={{ fontSize: '10px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Private</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <div style={{ flex: 1, padding: '10px 0', overflowY: 'auto' }}>
          <div style={{ padding: '8px 16px 6px', fontSize: '10px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text3)' }}>Navigation</div>
          {NAV.filter(item => !item.adminOnly || user?.role === 'admin').map(item => (
            <button
              key={item.path}
              className={`nav-item ${pathname === item.path ? 'active' : ''}`}
              onClick={() => router.push(item.path)}
            >
              {item.icon}
              <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
              {pathname === item.path && <ChevronRight size={12} />}
            </button>
          ))}
        </div>

        {/* User */}
        <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)' }}>
          {user && (
            <div style={{ background: 'var(--surface2)', borderRadius: '10px', padding: '10px 12px', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '28px', height: '28px', background: 'var(--accent-glow)', border: '1px solid var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: 'var(--accent2)', flexShrink: 0 }}>
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12px', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text3)', textTransform: 'capitalize' }}>{user.role}</div>
                </div>
              </div>
            </div>
          )}

          <button className="nav-item" onClick={logout} style={{ color: 'var(--text2)', margin: '0 0 2px', width: '100%' }}>
            <LogOut size={14} /> Sign Out
          </button>

          {/* Logout all devices */}
          {!showLogoutAll ? (
            <button className="nav-item" onClick={() => setShowLogoutAll(true)} style={{ color: 'var(--text3)', margin: 0, width: '100%', fontSize: '12px' }}>
              <ShieldAlert size={13} /> Logout All Devices
            </button>
          ) : (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '8px', padding: '10px', margin: '4px 0' }}>
              <p style={{ fontSize: '11px', color: 'var(--text2)', marginBottom: '8px' }}>Sign out from all devices?</p>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button className="btn btn-danger btn-sm" onClick={logoutAll} style={{ flex: 1, justifyContent: 'center' }}>Yes, logout all</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowLogoutAll(false)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      </aside>

      <div className="main-content">{children}</div>
    </div>
  );
}
