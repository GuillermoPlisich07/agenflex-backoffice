import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Plus, Pencil, Trash2, Eye, EyeOff, ShoppingBag, X, Check } from 'lucide-react';
import { merchApi } from '../../api/client';
import type { MerchItemResponse, MerchItemRequest } from '../../api/types';

const EMPTY_FORM: MerchItemRequest = {
  name: '', description: '', price: 0,
  imageUrl: '', stock: null, active: true, sortOrder: 0,
};

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={18} className="text-gray-500" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-gray-600">{label}</label>
      {children}
    </div>
  );
}

export default function Merch() {
  const [items, setItems] = useState<MerchItemResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<MerchItemResponse | null>(null);
  const [form, setForm] = useState<MerchItemRequest>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = async () => {
    try {
      setItems(await merchApi.getAll());
    } catch {
      toast.error('Error al cargar productos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (item: MerchItemResponse) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      description: item.description ?? '',
      price: item.price,
      imageUrl: item.imageUrl ?? '',
      stock: item.stock,
      active: item.active,
      sortOrder: item.sortOrder,
    });
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setEditingItem(null); };

  const set = <K extends keyof MerchItemRequest>(k: K, v: MerchItemRequest[K]) =>
    setForm(prev => ({ ...prev, [k]: v }));

  const handleSave = async () => {
    if (!form.name.trim()) return toast.error('El nombre es obligatorio');
    if (!form.price || form.price <= 0) return toast.error('El precio debe ser mayor a 0');
    setSaving(true);
    try {
      if (editingItem) {
        const updated = await merchApi.update(editingItem.id, form);
        setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
        toast.success('Producto actualizado');
      } else {
        const created = await merchApi.create(form);
        setItems(prev => [...prev, created]);
        toast.success('Producto creado');
      }
      closeForm();
    } catch (e: any) {
      toast.error(e.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: MerchItemResponse) => {
    try {
      await merchApi.toggleActive(item.id);
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, active: !i.active } : i));
    } catch {
      toast.error('Error al cambiar estado');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este producto?')) return;
    setDeletingId(id);
    try {
      await merchApi.delete(id);
      setItems(prev => prev.filter(i => i.id !== id));
      toast.success('Producto eliminado');
    } catch {
      toast.error('Error al eliminar');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Merchandising</h1>
          <p className="text-sm text-gray-500 mt-0.5">Productos a la venta en el sitio público</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors">
          <Plus size={16} /> Nuevo producto
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-gray-400">Cargando...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border p-12 text-center">
          <ShoppingBag size={40} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No hay productos todavía</p>
          <p className="text-gray-400 text-sm mt-1">Creá el primero con el botón de arriba</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map(item => (
            <div key={item.id} className={`bg-white rounded-xl border overflow-hidden flex flex-col transition-opacity ${!item.active ? 'opacity-55' : ''}`}>
              {/* Imagen */}
              <div className="aspect-square bg-gray-100 relative">
                {item.imageUrl
                  ? <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  : <div className="w-full h-full flex items-center justify-center"><ShoppingBag size={32} className="text-gray-300" /></div>
                }
                {!item.active && (
                  <div className="absolute inset-0 bg-white/50 flex items-center justify-center">
                    <span className="bg-gray-700 text-white text-xs font-medium px-2 py-0.5 rounded-full">Inactivo</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-3 flex flex-col gap-1 flex-1">
                <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{item.name}</p>
                {item.description && <p className="text-xs text-gray-500 line-clamp-2">{item.description}</p>}
                <div className="flex items-center justify-between mt-auto pt-2">
                  <span className="text-indigo-600 font-bold text-sm">${Number(item.price).toLocaleString('es-UY')}</span>
                  {item.stock !== null && (
                    <span className="text-xs text-gray-400">Stock: {item.stock}</span>
                  )}
                </div>
              </div>

              {/* Acciones */}
              <div className="border-t px-3 py-2 flex items-center justify-end gap-1">
                <button onClick={() => handleToggle(item)} title={item.active ? 'Desactivar' : 'Activar'} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors">
                  {item.active ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button onClick={() => openEdit(item)} title="Editar" className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors">
                  <Pencil size={15} />
                </button>
                <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id} title="Eliminar" className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal formulario */}
      {showForm && (
        <Modal title={editingItem ? 'Editar producto' : 'Nuevo producto'} onClose={closeForm}>
          <div className="space-y-4">
            <Field label="Nombre *">
              <input type="text" value={form.name} onChange={e => set('name', e.target.value)} className="input-field" placeholder="Ej: Gorra Elegance" />
            </Field>

            <Field label="Descripción">
              <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={3} className="input-field resize-none" placeholder="Descripción del producto..." />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Precio *">
                <input type="number" min="0" step="0.01" value={form.price} onChange={e => set('price', parseFloat(e.target.value) || 0)} className="input-field" />
              </Field>
              <Field label="Stock (vacío = sin límite)">
                <input
                  type="number" min="0"
                  value={form.stock ?? ''}
                  onChange={e => set('stock', e.target.value === '' ? null : parseInt(e.target.value))}
                  className="input-field"
                  placeholder="∞"
                />
              </Field>
            </div>

            <Field label="URL de imagen">
              <input type="text" value={form.imageUrl} onChange={e => set('imageUrl', e.target.value)} className="input-field" placeholder="https://..." />
              {form.imageUrl && (
                <img src={form.imageUrl} alt="Preview" className="mt-2 w-full h-36 object-cover rounded-lg border" />
              )}
            </Field>

            <Field label="Orden de visualización">
              <input type="number" min="0" value={form.sortOrder} onChange={e => set('sortOrder', parseInt(e.target.value) || 0)} className="input-field" />
            </Field>

            <label className="flex items-center gap-2 cursor-pointer">
              <div
                onClick={() => set('active', !form.active)}
                className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${form.active ? 'bg-indigo-500' : 'bg-gray-300'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${form.active ? 'translate-x-4' : 'translate-x-0'}`} />
              </div>
              <span className="text-sm text-gray-700">{form.active ? 'Activo (visible en el sitio)' : 'Inactivo (oculto en el sitio)'}</span>
            </label>

            <div className="flex gap-3 pt-2">
              <button onClick={closeForm} className="flex-1 px-4 py-2 border text-sm font-medium rounded-lg text-gray-700 hover:bg-gray-50 transition-colors">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                <Check size={15} />
                {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Crear producto'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
