import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { Building2, Plus, Pencil, ToggleLeft, ToggleRight } from 'lucide-react';
import { branchApi } from '../../api/client';
import type { BranchResponse, BranchRequest } from '../../api/types';
import { useBranch } from '../../store/BranchContext';

const EMPTY: BranchRequest = { name: '', address: '', phone: '', email: '' };

export default function BranchesPage() {
  const { reload: reloadContext } = useBranch();
  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<BranchResponse | null>(null);
  const [form, setForm] = useState<BranchRequest>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    branchApi.getAll()
      .then(setBranches)
      .catch(() => toast.error('Error al cargar sucursales'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setShowModal(true);
  };

  const openEdit = (b: BranchResponse) => {
    setEditing(b);
    setForm({ name: b.name, address: b.address ?? '', phone: b.phone ?? '', email: b.email ?? '' });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('El nombre es requerido'); return; }
    setSaving(true);
    try {
      if (editing) {
        await branchApi.update(editing.id, form);
        toast.success('Sucursal actualizada');
      } else {
        await branchApi.create(form);
        toast.success('Sucursal creada');
      }
      setShowModal(false);
      load();
      reloadContext();
    } catch (e: any) {
      toast.error(e.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b: BranchResponse) => {
    try {
      await branchApi.toggleActive(b.id);
      toast.success(b.active ? 'Sucursal desactivada' : 'Sucursal activada');
      load();
      reloadContext();
    } catch (e: any) {
      toast.error(e.message || 'Error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building2 size={24} className="text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">Sucursales</h1>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} />
          Nueva sucursal
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando...</div>
      ) : branches.length === 0 ? (
        <div className="text-center py-12 text-gray-400">No hay sucursales registradas</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map(b => (
            <div key={b.id} className={`bg-white rounded-xl border p-5 shadow-sm ${!b.active ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{b.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${b.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {b.active ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(b)} className="text-gray-400 hover:text-indigo-600 transition-colors" title="Editar">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => handleToggle(b)} className="text-gray-400 hover:text-indigo-600 transition-colors" title={b.active ? 'Desactivar' : 'Activar'}>
                    {b.active ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                  </button>
                </div>
              </div>
              {b.address && <p className="text-sm text-gray-600 mb-1">{b.address}</p>}
              {b.phone && <p className="text-sm text-gray-500">{b.phone}</p>}
              {b.email && <p className="text-sm text-gray-500">{b.email}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="p-6 border-b">
              <h2 className="text-lg font-bold text-gray-900">
                {editing ? 'Editar sucursal' : 'Nueva sucursal'}
              </h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
                <input
                  className="input-field"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Ej: Sede Centro"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dirección</label>
                <input
                  className="input-field"
                  value={form.address ?? ''}
                  onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                  placeholder="Av. Siempre Viva 123"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                <input
                  className="input-field"
                  value={form.phone ?? ''}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="+54 11 1234-5678"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  className="input-field"
                  value={form.email ?? ''}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="sucursal@empresa.com"
                />
              </div>
            </div>
            <div className="p-6 border-t flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 border rounded-lg">
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
