import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Plus, Pencil, Trash2, ImageOff } from 'lucide-react';
import { galleryApi } from '../../api/client';
import type { GalleryItemResponse, GalleryItemRequest } from '../../api/types';

const EMPTY: GalleryItemRequest = { title: '', imageUrl: '', sortOrder: 0, active: true };

export default function Gallery() {
  const [items, setItems] = useState<GalleryItemResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; editing: GalleryItemResponse | null }>({ open: false, editing: null });
  const [form, setForm] = useState<GalleryItemRequest>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setItems(await galleryApi.getAll());
    } catch { toast.error('Error al cargar la galería'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setForm(EMPTY); setModal({ open: true, editing: null }); };
  const openEdit = (item: GalleryItemResponse) => {
    setForm({ title: item.title, imageUrl: item.imageUrl, sortOrder: item.sortOrder, active: item.active });
    setModal({ open: true, editing: item });
  };
  const closeModal = () => setModal({ open: false, editing: null });

  const handleSave = async () => {
    if (!form.title.trim() || !form.imageUrl.trim()) {
      toast.error('Título e imagen son obligatorios');
      return;
    }
    setSaving(true);
    try {
      if (modal.editing) {
        await galleryApi.update(modal.editing.id, form);
        toast.success('Foto actualizada');
      } else {
        await galleryApi.create(form);
        toast.success('Foto agregada');
      }
      closeModal();
      load();
    } catch (e: any) {
      toast.error(e.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: GalleryItemResponse) => {
    try {
      await galleryApi.toggleActive(item.id);
      load();
    } catch { toast.error('Error al cambiar el estado'); }
  };

  const handleDelete = async (item: GalleryItemResponse) => {
    if (!confirm(`¿Eliminar "${item.title}"?`)) return;
    try {
      await galleryApi.delete(item.id);
      toast.success('Foto eliminada');
      load();
    } catch { toast.error('Error al eliminar'); }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400">Cargando...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Galería de fotos</h1>
          <p className="text-sm text-gray-500 mt-0.5">Imágenes que se muestran en la sección galería del sitio</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus size={16} /> Agregar foto
        </button>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <ImageOff size={40} className="mx-auto mb-3 opacity-40" />
          <p>No hay fotos en la galería</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map(item => (
            <div key={item.id} className={`group relative rounded-xl overflow-hidden border bg-white shadow-sm ${!item.active ? 'opacity-50' : ''}`}>
              <div className="aspect-square bg-gray-100">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                    <ImageOff size={32} />
                  </div>
                )}
              </div>
              <div className="p-2">
                <p className="text-xs font-medium text-gray-700 truncate">{item.title}</p>
                <p className="text-xs text-gray-400">Orden: {item.sortOrder}</p>
              </div>
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openEdit(item)}
                  className="w-7 h-7 bg-white rounded-full shadow flex items-center justify-center text-gray-600 hover:text-indigo-600"
                >
                  <Pencil size={13} />
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  className="w-7 h-7 bg-white rounded-full shadow flex items-center justify-center text-gray-600 hover:text-red-600"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <button
                onClick={() => handleToggle(item)}
                className={`absolute top-2 left-2 px-2 py-0.5 text-xs rounded-full font-medium ${item.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}
              >
                {item.active ? 'Activa' : 'Inactiva'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modal.open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-5 border-b">
              <h2 className="font-semibold text-gray-900">{modal.editing ? 'Editar foto' : 'Agregar foto'}</h2>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Título</label>
                <input
                  className="input-field"
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="Ej: Corte moderno con degradado"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">URL de la imagen</label>
                <input
                  className="input-field"
                  value={form.imageUrl}
                  onChange={e => setForm(p => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="https://..."
                />
                {form.imageUrl && (
                  <img src={form.imageUrl} alt="preview" className="mt-2 w-full h-40 object-cover rounded-lg border" />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Orden (menor = primero)</label>
                <input
                  type="number"
                  className="input-field"
                  value={form.sortOrder}
                  onChange={e => setForm(p => ({ ...p, sortOrder: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={e => setForm(p => ({ ...p, active: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm text-gray-700">Visible en el sitio</span>
              </label>
            </div>
            <div className="p-4 border-t flex justify-end gap-3">
              <button onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50"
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
