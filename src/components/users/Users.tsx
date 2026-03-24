import { useEffect, useState } from 'react';
import { adminApi } from '../../api/client';
import type { UserResponse, CreateUserRequest, UpdateUserRequest, ServiceCategoryResponse } from '../../api/types';
import { toast } from 'react-toastify';
import { Plus, Edit, ToggleLeft, ToggleRight, X, Globe } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [services, setServices] = useState<ServiceCategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editUser, setEditUser] = useState<UserResponse | null>(null);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [u, s] = await Promise.all([adminApi.getUsers(), adminApi.getServices()]);
      setUsers(u);
      setServices(s);
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const handleToggle = async (id: number) => {
    try {
      await adminApi.toggleUserActive(id);
      toast.success('Estado actualizado');
      loadData();
    } catch (err: any) { toast.error(err.message); }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Usuarios</h2>
          <p className="text-sm text-gray-400 mt-0.5 flex items-center gap-1">
            <Globe size={13} /> Los usuarios son globales, no dependen de sucursal
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium self-start">
          <Plus size={16} /> Nuevo Usuario
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Nombre</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Teléfono</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Roles</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Profesional</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Estado</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map(u => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{u.firstName} {u.lastName}</td>
                <td className="px-4 py-3 text-gray-500">{u.email}</td>
                <td className="px-4 py-3 text-gray-500">{u.phone || '-'}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1 flex-wrap">
                    {u.roles.map(r => (
                      <span key={r} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs">{r}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">{u.professional ? u.professional.displayName : '-'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${u.active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                    {u.active ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => setEditUser(u)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded">
                      <Edit size={16} />
                    </button>
                    <button onClick={() => handleToggle(u.id)} className="p-1.5 text-gray-400 hover:text-yellow-600 hover:bg-yellow-50 rounded">
                      {u.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <CreateUserModal services={services} onClose={() => setShowCreate(false)} onCreated={loadData} />
      )}
      {editUser && (
        <EditUserModal user={editUser} services={services} onClose={() => setEditUser(null)} onUpdated={loadData} />
      )}
    </div>
  );
}

function CreateUserModal({ services, onClose, onCreated }: { services: ServiceCategoryResponse[]; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState<Partial<CreateUserRequest>>({ roleNames: [], isProfessional: false, serviceCategoryIds: [] });
  const [loading, setLoading] = useState(false);

  const update = (key: string, val: any) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async () => {
    if (!form.email || !form.password || !form.firstName || !form.lastName) {
      toast.error('Completa los campos obligatorios'); return;
    }
    setLoading(true);
    try {
      await adminApi.createUser(form as CreateUserRequest);
      toast.success('Usuario creado');
      onCreated();
      onClose();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Nuevo Usuario</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
              <input value={form.firstName || ''} onChange={e => update('firstName', e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Apellido *</label>
              <input value={form.lastName || ''} onChange={e => update('lastName', e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input type="email" value={form.email || ''} onChange={e => update('email', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña *</label>
            <input type="password" value={form.password || ''} onChange={e => update('password', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input value={form.phone || ''} onChange={e => update('phone', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Roles</label>
            <div className="flex flex-wrap gap-3">
              {['ADMIN', 'RECEPCIONISTA', 'PROFESIONAL'].map(role => (
                <label key={role} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={form.roleNames?.includes(role)}
                    onChange={e => {
                      const roles = form.roleNames || [];
                      update('roleNames', e.target.checked ? [...roles, role] : roles.filter(r => r !== role));
                    }}
                    className="rounded border-gray-300"
                  />
                  {role}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isProfessional} onChange={e => update('isProfessional', e.target.checked)} className="rounded border-gray-300" />
            <span className="font-medium">Crear perfil profesional</span>
          </label>
          {form.isProfessional && (
            <div className="space-y-3 pl-4 border-l-2 border-indigo-200">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre para mostrar</label>
                <input value={form.displayName || ''} onChange={e => update('displayName', e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
                <textarea value={form.bio || ''} onChange={e => update('bio', e.target.value)} className="input-field" rows={2} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">URL Imagen</label>
                <input value={form.imageUrl || ''} onChange={e => update('imageUrl', e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Servicios</label>
                <div className="flex flex-wrap gap-2">
                  {services.map(s => (
                    <label key={s.id} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={form.serviceCategoryIds?.includes(s.id)}
                        onChange={e => {
                          const ids = form.serviceCategoryIds || [];
                          update('serviceCategoryIds', e.target.checked ? [...ids, s.id] : ids.filter(i => i !== s.id));
                        }}
                        className="rounded border-gray-300"
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          <button onClick={handleSubmit} disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium py-2.5 rounded-lg">
            {loading ? 'Creando...' : 'Crear Usuario'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditUserModal({ user, services, onClose, onUpdated }: { user: UserResponse; services: ServiceCategoryResponse[]; onClose: () => void; onUpdated: () => void }) {
  const [form, setForm] = useState<UpdateUserRequest>({
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    email: user.email,
    roleNames: user.roles,
    displayName: user.professional?.displayName,
    bio: user.professional?.bio,
    imageUrl: user.professional?.imageUrl,
  });
  const [loading, setLoading] = useState(false);

  const update = (key: string, val: any) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await adminApi.updateUser(user.id, form);
      toast.success('Usuario actualizado');
      onUpdated();
      onClose();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Editar: {user.firstName} {user.lastName}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
              <input value={form.firstName || ''} onChange={e => update('firstName', e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Apellido</label>
              <input value={form.lastName || ''} onChange={e => update('lastName', e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input type="email" value={form.email || ''} onChange={e => update('email', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nueva contraseña (dejar vacío para no cambiar)</label>
            <input type="password" value={form.password || ''} onChange={e => update('password', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input value={form.phone || ''} onChange={e => update('phone', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Roles</label>
            <div className="flex flex-wrap gap-3">
              {['ADMIN', 'RECEPCIONISTA', 'PROFESIONAL'].map(role => (
                <label key={role} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={form.roleNames?.includes(role)}
                    onChange={e => {
                      const roles = form.roleNames || [];
                      update('roleNames', e.target.checked ? [...roles, role] : roles.filter(r => r !== role));
                    }}
                    className="rounded border-gray-300"
                  />
                  {role}
                </label>
              ))}
            </div>
          </div>
          {user.professional ? (
            <div className="space-y-3 pl-4 border-l-2 border-indigo-200">
              <p className="text-sm font-medium text-indigo-600">Perfil Profesional</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre para mostrar</label>
                <input value={form.displayName || ''} onChange={e => update('displayName', e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
                <textarea value={form.bio || ''} onChange={e => update('bio', e.target.value)} className="input-field" rows={2} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">URL Imagen</label>
                <input value={form.imageUrl || ''} onChange={e => update('imageUrl', e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Servicios</label>
                <div className="flex flex-wrap gap-2">
                  {services.map(s => (
                    <label key={s.id} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={form.serviceCategoryIds?.includes(s.id)}
                        onChange={e => {
                          const ids = form.serviceCategoryIds || [];
                          update('serviceCategoryIds', e.target.checked ? [...ids, s.id] : ids.filter(i => i !== s.id));
                        }}
                        className="rounded border-gray-300"
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.createProfessional || false} onChange={e => {
                  update('createProfessional', e.target.checked);
                  if (e.target.checked && !form.serviceCategoryIds) update('serviceCategoryIds', []);
                }} className="rounded border-gray-300" />
                <span className="font-medium">Crear perfil profesional</span>
              </label>
              {form.createProfessional && (
                <div className="space-y-3 pl-4 border-l-2 border-green-200">
                  <p className="text-sm font-medium text-green-600">Nuevo Perfil Profesional</p>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nombre para mostrar</label>
                    <input value={form.displayName || ''} onChange={e => update('displayName', e.target.value)} className="input-field" placeholder={`${user.firstName} ${user.lastName}`} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
                    <textarea value={form.bio || ''} onChange={e => update('bio', e.target.value)} className="input-field" rows={2} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">URL Imagen</label>
                    <input value={form.imageUrl || ''} onChange={e => update('imageUrl', e.target.value)} className="input-field" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Servicios</label>
                    <div className="flex flex-wrap gap-2">
                      {services.map(s => (
                        <label key={s.id} className="flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            checked={form.serviceCategoryIds?.includes(s.id)}
                            onChange={e => {
                              const ids = form.serviceCategoryIds || [];
                              update('serviceCategoryIds', e.target.checked ? [...ids, s.id] : ids.filter(i => i !== s.id));
                            }}
                            className="rounded border-gray-300"
                          />
                          {s.name}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          <button onClick={handleSubmit} disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium py-2.5 rounded-lg">
            {loading ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}
