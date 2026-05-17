'use client';
import { useState, useEffect } from 'react';
import { Users, Plus, Trash2, Shield, User, ToggleLeft, ToggleRight, Eye, EyeOff } from 'lucide-react';
import Toast from '@/components/ui/Toast';

interface UserRow { id: string; name: string; email: string; role: string; active: boolean; createdAt: number; }

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member' });
  const [showPass, setShowPass] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function fetchUsers() {
    const res = await fetch('/api/users');
    if (res.ok) { const d = await res.json(); setUsers(d.users || []); }
  }

  useEffect(() => { fetchUsers(); }, []);

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (res.ok) { showToast('User created!'); setForm({ name: '', email: '', password: '', role: 'member' }); setShowAdd(false); fetchUsers(); }
    else showToast(data.error || 'Failed', 'error');
    setLoading(false);
  }

  async function toggleUser(u: UserRow) {
    await fetch('/api/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, updates: { active: !u.active } }),
    });
    fetchUsers();
    showToast(u.active ? 'User disabled' : 'User enabled');
  }

  async function deleteUser(id: string) {
    const res = await fetch('/api/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (res.ok) { showToast('User deleted'); fetchUsers(); }
    else showToast(data.error || 'Failed', 'error');
    setConfirmDel(null);
  }

  return (
    <div style={{ padding: '28px', maxWidth: '900px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '4px' }}>Users</h1>
          <p style={{ fontSize: '13px', color: 'var(--text3)' }}>Manage team members and their access</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}><Plus size={14} /> Add User</button>
      </div>

      {showAdd && (
        <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '16px' }}>New User</h3>
          <form onSubmit={addUser}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label className="label">Full Name</label>
                <input className="input" placeholder="John Doe" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" placeholder="john@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div>
                <label className="label">Password</label>
                <div style={{ position: 'relative' }}>
                  <input className="input" type={showPass ? 'text' : 'password'} placeholder="••••••••" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required style={{ paddingRight: '38px' }} />
                  <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}>
                    {showPass ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="label">Role</label>
                <select className="input" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary" disabled={loading}>Create User</button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="section-header">
          <span style={{ fontWeight: '600', fontSize: '14px' }}>Team Members</span>
          <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{users.length} user{users.length !== 1 ? 's' : ''}</span>
        </div>
        {users.length === 0 ? (
          <div className="empty">
            <div className="empty-icon"><Users size={20} /></div>
            <div style={{ fontWeight: '600', color: 'var(--text2)', marginBottom: '6px' }}>No users yet</div>
            <div style={{ fontSize: '13px' }}>Add your first team member above</div>
          </div>
        ) : (
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '32px', height: '32px', background: 'var(--accent-glow)', border: '1px solid var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '700', color: 'var(--accent2)', flexShrink: 0 }}>
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: '500', fontSize: '13px' }}>{u.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${u.role === 'admin' ? 'badge-purple' : 'badge-gray'}`}>
                      {u.role === 'admin' ? <Shield size={10} /> : <User size={10} />} {u.role}
                    </span>
                  </td>
                  <td><span className={`badge ${u.active ? 'badge-green' : 'badge-red'}`}>{u.active ? 'Active' : 'Disabled'}</span></td>
                  <td style={{ fontSize: '12px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button className="btn-icon" onClick={() => toggleUser(u)} style={{ color: u.active ? 'var(--green)' : 'var(--text3)' }} title={u.active ? 'Disable' : 'Enable'}>
                        {u.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                      </button>
                      {confirmDel === u.id ? (
                        <>
                          <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u.id)}>Delete</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDel(null)}>Cancel</button>
                        </>
                      ) : (
                        <button className="btn-icon" onClick={() => setConfirmDel(u.id)} style={{ color: 'var(--red)' }}><Trash2 size={14} /></button>
                      )}
                    </div>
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
