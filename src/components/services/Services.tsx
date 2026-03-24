import { useEffect, useState } from 'react';
import { adminApi, branchApi } from '../../api/client';
import type { ServiceCategoryResponse, ServiceCategoryRequest, BranchResponse } from '../../api/types';
import { toast } from 'react-toastify';
import { Plus, Edit, ToggleLeft, ToggleRight, X, Building2 } from 'lucide-react';
import { useBranch } from '../../store/BranchContext';

export default function ServicesPage() {
  const { currentBranch } = useBranch();
  const [services, setServices] = useState<ServiceCategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ServiceCategoryResponse | null>(null);

  useEffect(() => { loadData(); }, [currentBranch]);

  const loadData = async () => {
    try { setServices(await adminApi.getServices(currentBranch?.id)); }
    catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const handleToggle = async (id: number) => {
    try {
      await adminApi.toggleServiceActive(id);
      toast.success('Estado actualizado');
      loadData();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleSave = async (data: ServiceCategoryRequest) => {
    try {
      if (editing) {
        await adminApi.updateService(editing.id, data);
        toast.success('Servicio actualizado');
      } else {
        await adminApi.createService(data);
        toast.success('Servicio creado');
      }
      setShowForm(false);
      setEditing(null);
      loadData();
    } catch (err: any) { toast.error(err.message); }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Servicios</h2>
          {currentBranch ? (
            <p className="text-sm text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
              <Building2 size={13} /> {currentBranch.name}
            </p>
          ) : (
            <p className="text-sm text-amber-600 mt-0.5">
              Mostrando todas las sucursales — seleccioná una para filtrar
            </p>
          )}
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
          <Plus size={16} /> Nuevo Servicio
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.map(s => (
          <div key={s.id} className={`bg-white rounded-xl shadow-sm border p-5 ${!s.active ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-gray-900">{s.icon} {s.name}</h3>
                <p className="text-sm text-gray-500 mt-1">{s.description || 'Sin descripción'}</p>
                {s.branchName && (
                  <p className="text-xs text-indigo-500 mt-1">{s.branchName}</p>
                )}
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs ${s.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {s.active ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            <div className="flex gap-1 pt-3 border-t">
              <button onClick={() => { setEditing(s); setShowForm(true); }} className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded">
                <Edit size={14} /> Editar
              </button>
              <button onClick={() => handleToggle(s.id)} className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded">
                {s.active ? <><ToggleRight size={14} /> Desactivar</> : <><ToggleLeft size={14} /> Activar</>}
              </button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <ServiceFormModal
          initial={editing}
          defaultBranchId={currentBranch?.id ?? null}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function ServiceFormModal({
  initial,
  defaultBranchId,
  onClose,
  onSave,
}: {
  initial: ServiceCategoryResponse | null;
  defaultBranchId: number | null;
  onClose: () => void;
  onSave: (data: ServiceCategoryRequest) => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [icon, setIcon] = useState(initial?.icon || '');
  const [branchId, setBranchId] = useState<number | null>(initial?.branchId ?? defaultBranchId);
  const [branches, setBranches] = useState<BranchResponse[]>([]);

  useEffect(() => {
    branchApi.getAll().then(setBranches).catch(() => {});
  }, []);

  const handleSubmit = () => {
    if (!branchId) { toast.error('Seleccioná una sucursal'); return; }
    onSave({ branchId, name, description, icon });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">{initial ? 'Editar' : 'Nuevo'} Servicio</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal *</label>
            {/* Si hay una sucursal activa en el contexto global, se usa automáticamente */}
            {defaultBranchId && !initial ? (
              <div className="flex items-center gap-2 text-sm text-indigo-700 bg-indigo-50 px-3 py-2 rounded-lg border border-indigo-100">
                <Building2 size={14} />
                <span>{branches.find(b => b.id === branchId)?.name ?? 'Cargando...'}</span>
                <span className="text-xs text-indigo-400 ml-auto">del selector global</span>
              </div>
            ) : (
              <select
                value={branchId ?? ''}
                onChange={e => setBranchId(Number(e.target.value))}
                className="input-field"
              >
                <option value="">Seleccioná una sucursal</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
            <input value={name} onChange={e => setName(e.target.value)} className="input-field" placeholder="Ej: Cortes" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} className="input-field" rows={2} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Icono (clase o emoji)</label>
            <input value={icon} onChange={e => setIcon(e.target.value)} className="input-field" placeholder="Ej: ✂️" />
          </div>
          <button
            onClick={handleSubmit}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
