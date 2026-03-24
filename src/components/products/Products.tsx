import { useEffect, useState } from 'react';
import { adminApi } from '../../api/client';
import type { ServiceCategoryResponse, ProductResponse, ProductRequest } from '../../api/types';
import { toast } from 'react-toastify';
import { Plus, Edit, ToggleLeft, ToggleRight, X, Building2 } from 'lucide-react';
import { useBranch } from '../../store/BranchContext';

export default function ProductsPage() {
  const { currentBranch } = useBranch();
  const [services, setServices] = useState<ServiceCategoryResponse[]>([]);
  const [selectedService, setSelectedService] = useState<number | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProductResponse | null>(null);

  useEffect(() => { loadServices(); }, [currentBranch]);

  const loadServices = async () => {
    setLoading(true);
    setSelectedService(null);
    setProducts([]);
    try {
      const s = await adminApi.getServices(currentBranch?.id);
      setServices(s);
      if (s.length > 0) {
        setSelectedService(s[0].id);
        setProducts(await adminApi.getProducts(s[0].id));
      }
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const loadProducts = async (serviceId: number) => {
    setSelectedService(serviceId);
    try { setProducts(await adminApi.getProducts(serviceId)); }
    catch (err: any) { toast.error(err.message); }
  };

  const handleToggle = async (id: number) => {
    try {
      await adminApi.toggleProductActive(id);
      toast.success('Estado actualizado');
      if (selectedService) loadProducts(selectedService);
    } catch (err: any) { toast.error(err.message); }
  };

  const handleSave = async (data: ProductRequest) => {
    try {
      if (editing) {
        await adminApi.updateProduct(editing.id, data);
        toast.success('Producto actualizado');
      } else if (selectedService) {
        await adminApi.createProduct(selectedService, data);
        toast.success('Producto creado');
      }
      setShowForm(false);
      setEditing(null);
      if (selectedService) loadProducts(selectedService);
    } catch (err: any) { toast.error(err.message); }
  };

  const selectedServiceName = services.find(s => s.id === selectedService)?.name || '';

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Productos</h2>
          {currentBranch ? (
            <p className="text-sm text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
              <Building2 size={13} /> {currentBranch.name}
            </p>
          ) : (
            <p className="text-sm text-amber-600 mt-0.5">
              Mostrando todas las sucursales — seleccioná una en el selector superior para filtrar
            </p>
          )}
        </div>
        {selectedService && (
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Plus size={16} /> Nuevo Producto
          </button>
        )}
      </div>

      {services.length === 0 ? (
        <div className="bg-white rounded-xl border shadow-sm p-10 text-center text-gray-400">
          {currentBranch
            ? `No hay servicios en ${currentBranch.name}. Creá uno primero desde Servicios.`
            : 'No hay servicios creados aún.'}
        </div>
      ) : (
        <div className="mb-6 flex items-center gap-3">
          <label className="text-sm font-medium text-gray-600">Servicio:</label>
          <select
            value={selectedService || ''}
            onChange={e => loadProducts(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          >
            {services.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}{!currentBranch && s.branchName ? ` (${s.branchName})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedService && services.length > 0 && (
        <>
          <p className="text-sm text-gray-500 mb-4">
            Productos del servicio <strong className="text-gray-700">{selectedServiceName}</strong>. Cada producto define precio y duración (ej: Corte hombre $400 · 30 min).
          </p>

          <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Nombre</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Descripción</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Precio</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Duración</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Estado</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No hay productos en este servicio</td></tr>
                ) : products.map(p => (
                  <tr key={p.id} className={`hover:bg-gray-50 ${!p.active ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-xs truncate">{p.description || '-'}</td>
                    <td className="px-4 py-3">${p.price}</td>
                    <td className="px-4 py-3">{p.durationMinutes} min</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${p.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {p.active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => { setEditing(p); setShowForm(true); }} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded">
                          <Edit size={16} />
                        </button>
                        <button onClick={() => handleToggle(p.id)} className="p-1.5 text-gray-400 hover:text-yellow-600 hover:bg-yellow-50 rounded">
                          {p.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showForm && (
        <ProductFormModal
          initial={editing}
          serviceName={selectedServiceName}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function ProductFormModal({ initial, serviceName, onClose, onSave }: { initial: ProductResponse | null; serviceName: string; onClose: () => void; onSave: (data: ProductRequest) => void }) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [price, setPrice] = useState(initial?.price?.toString() || '');
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes?.toString() || '30');

  const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h3 className="text-lg font-semibold">{initial ? 'Editar' : 'Nuevo'} Producto</h3>
            <p className="text-xs text-gray-500">Servicio: {serviceName}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
            <input value={name} onChange={e => setName(e.target.value)} className="input-field" placeholder="Ej: Corte hombre clásico" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} className="input-field" rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio ($)</label>
              <input type="number" step="0.01" min="0" value={price} onChange={e => setPrice(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Duración</label>
              <select value={durationMinutes} onChange={e => setDurationMinutes(e.target.value)} className="input-field">
                {DURATION_OPTIONS.map(d => (
                  <option key={d} value={d}>{d >= 60 ? `${d / 60}h${d % 60 ? ` ${d % 60}min` : ''}` : `${d} min`}</option>
                ))}
                <option value={durationMinutes} hidden={DURATION_OPTIONS.includes(Number(durationMinutes))}>
                  {durationMinutes} min
                </option>
              </select>
            </div>
          </div>
          <button
            onClick={() => {
              if (!name || !price) { toast.error('Nombre y precio son obligatorios'); return; }
              onSave({ name, description, price: parseFloat(price), durationMinutes: parseInt(durationMinutes) });
            }}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
