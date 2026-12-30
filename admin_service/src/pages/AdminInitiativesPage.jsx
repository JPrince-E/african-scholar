import { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Plus,
  Edit3,
  Save,
  X,
  AlertCircle
} from 'lucide-react';
import api from '../services/api';

export default function AdminInitiativesPage() {
  const [initiatives, setInitiatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', subtitle: '', sort_order: 0 });
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({ title: '', subtitle: '', is_active: false });

  const fetchInitiatives = async () => {
    setLoading(true);
    try {
      const res = await api.get('/initiatives/admin/all');
      if (res.data?.success) {
        setInitiatives(res.data.initiatives || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load initiatives.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitiatives();
  }, []);

  const handleToggleActive = async (item) => {
    setError('');
    setSuccessMsg('');
    setSavingId(item.id);
    try {
      const res = await api.put(`/initiatives/admin/${item.id}`, {
        is_active: !item.is_active
      });
      if (res.data?.success) {
        setInitiatives((prev) =>
          prev.map((row) => (row.id === item.id ? res.data.initiative : row))
        );
        setSuccessMsg(res.data.message || 'Initiative status updated.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update initiative status.');
    } finally {
      setSavingId(null);
    }
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setEditForm({
      title: item.title,
      subtitle: item.subtitle,
      sort_order: item.sort_order || 0
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingId(editingItem.id);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.put(`/initiatives/admin/${editingItem.id}`, editForm);
      if (res.data?.success) {
        setInitiatives((prev) =>
          prev.map((row) => (row.id === editingItem.id ? res.data.initiative : row))
        );
        setSuccessMsg(res.data.message || 'Initiative updated.');
        setEditingItem(null);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save changes.');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/initiatives/admin/create', newForm);
      if (res.data?.success) {
        setInitiatives((prev) => [...prev, res.data.initiative]);
        setNewForm({ title: '', subtitle: '', is_active: false });
        setCreating(false);
        setSuccessMsg('New initiative created.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create initiative.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-emerald-600" />
            <span>Available Initiatives Manager</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Control which honours and grants show as Active or Coming Soon on the public Landing &amp; Awards pages.
          </p>
        </div>
        <button
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Initiative</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {creating && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">New Initiative</h3>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Initiative Title"
              value={newForm.title}
              onChange={(e) => setNewForm((f) => ({ ...f, title: e.target.value }))}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Short description / subtitle"
              value={newForm.subtitle}
              onChange={(e) => setNewForm((f) => ({ ...f, subtitle: e.target.value }))}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newForm.is_active}
                onChange={(e) => setNewForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>Set Active immediately</span>
            </label>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
              Save Initiative
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
          Loading initiatives...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {initiatives.map((item) => (
            <div
              key={item.id}
              className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between gap-4 ${
                item.is_active ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-extrabold text-slate-900 text-base">{item.title}</h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider shrink-0 ${
                      item.is_active
                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {item.is_active ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" /> Coming Soon
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.subtitle}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  onClick={() => handleToggleActive(item)}
                  disabled={savingId === item.id}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    item.is_active
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {savingId === item.id
                    ? 'Updating...'
                    : item.is_active
                    ? 'Set Coming Soon'
                    : 'Activate Initiative'}
                </button>
                <button
                  onClick={() => openEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Edit Initiative</h3>
              <button type="button" onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Subtitle</label>
                <textarea
                  rows={3}
                  required
                  value={editForm.subtitle}
                  onChange={(e) => setEditForm((f) => ({ ...f, subtitle: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Display Order</label>
                <input
                  type="number"
                  value={editForm.sort_order}
                  onChange={(e) => setEditForm((f) => ({ ...f, sort_order: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingId === editingItem.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
