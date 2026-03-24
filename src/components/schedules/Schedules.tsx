import { useEffect, useState } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useBranch } from '../../store/BranchContext';
import { adminApi, receptionistApi, professionalApi } from '../../api/client';
import type { ScheduleResponse, ProfessionalResponse, ScheduleRequest, BatchScheduleRequest } from '../../api/types';
import { toast } from 'react-toastify';
import { Plus, Trash2, Edit, X, Building2 } from 'lucide-react';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const DAY_LABELS: Record<string, string> = {
  MONDAY: 'Lunes', TUESDAY: 'Martes', WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves', FRIDAY: 'Viernes', SATURDAY: 'Sábado', SUNDAY: 'Domingo',
};

export default function Schedules() {
  const { isAdmin, isRecepcionista, isProfesional } = useAuth();
  const { currentBranch } = useBranch();
  const [professionals, setProfessionals] = useState<ProfessionalResponse[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState<number | null>(null);
  const [schedules, setSchedules] = useState<ScheduleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ScheduleResponse | null>(null);

  const canManage = isAdmin || isRecepcionista || isProfesional;
  const isSelfOnly = isProfesional && !isAdmin && !isRecepcionista;
  const getScheduleApi = () => isAdmin ? adminApi : receptionistApi;

  useEffect(() => { loadInitial(); }, [currentBranch]);

  const loadInitial = async () => {
    try {
      if (isSelfOnly) {
        setSchedules(await professionalApi.getMySchedules());
      } else {
        const api = getScheduleApi();
        const profs = isAdmin
          ? await adminApi.getProfessionals(currentBranch?.id)
          : await receptionistApi.getProfessionals();
        setProfessionals(profs);
        if (profs.length > 0) {
          setSelectedProfessional(profs[0].id);
          setSchedules(await api.getProfessionalSchedules(profs[0].id));
        }
      }
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const reloadSchedules = async () => {
    try {
      if (isSelfOnly) {
        setSchedules(await professionalApi.getMySchedules());
      } else if (selectedProfessional) {
        setSchedules(await getScheduleApi().getProfessionalSchedules(selectedProfessional));
      }
    } catch (err: any) { toast.error(err.message); }
  };

  const loadSchedules = async (profId: number) => {
    setSelectedProfessional(profId);
    try {
      setSchedules(await getScheduleApi().getProfessionalSchedules(profId));
    } catch (err: any) { toast.error(err.message); }
  };

  const handleDelete = async (scheduleId: number) => {
    if (!confirm('¿Eliminar este horario?')) return;
    try {
      if (isSelfOnly) {
        await professionalApi.deleteSchedule(scheduleId);
      } else {
        await getScheduleApi().deleteSchedule(scheduleId);
      }
      toast.success('Horario eliminado');
      reloadSchedules();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleSaveEdit = async (data: ScheduleRequest) => {
    if (!editing) return;
    try {
      if (isSelfOnly) {
        await professionalApi.updateSchedule(editing.id, data);
      } else {
        await getScheduleApi().updateSchedule(editing.id, data);
      }
      toast.success('Horario actualizado');
      setShowForm(false);
      setEditing(null);
      reloadSchedules();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleSaveBatch = async (data: BatchScheduleRequest) => {
    try {
      if (isSelfOnly) {
        await professionalApi.addScheduleBatch(data);
      } else if (selectedProfessional) {
        await getScheduleApi().addScheduleBatch(selectedProfessional, data);
      }
      toast.success(`Horario agregado para ${data.daysOfWeek.length} día(s)`);
      setShowForm(false);
      reloadSchedules();
    } catch (err: any) { toast.error(err.message); }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  const groupedByDay = DAYS.map(day => ({
    day,
    label: DAY_LABELS[day],
    items: schedules.filter(s => s.dayOfWeek === day),
  }));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Horarios</h2>
          {(isAdmin || isRecepcionista) && (
            currentBranch ? (
              <p className="text-sm text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
                <Building2 size={13} /> {currentBranch.name}
              </p>
            ) : (
              <p className="text-sm text-amber-600 mt-0.5">
                Mostrando todos los profesionales — seleccioná una sucursal para filtrar
              </p>
            )
          )}
        </div>
        {canManage && (
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium self-start">
            <Plus size={16} /> Agregar Horario
          </button>
        )}
      </div>

      {(isAdmin || isRecepcionista) && professionals.length > 0 && (
        <div className="mb-6">
          <select
            value={selectedProfessional || ''}
            onChange={e => loadSchedules(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          >
            {professionals.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
          </select>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {groupedByDay.map(({ day, label, items }) => (
          <div key={day} className="bg-white rounded-xl shadow-sm border p-4">
            <h3 className="font-semibold text-gray-900 mb-3">{label}</h3>
            {items.length === 0 ? (
              <p className="text-sm text-gray-400">Sin horario</p>
            ) : items.map(s => (
              <div key={s.id} className="flex items-center justify-between py-2 border-t">
                <span className="text-sm font-medium">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</span>
                {canManage && (
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(s); setShowForm(true); }} className="p-1 text-gray-400 hover:text-indigo-600">
                      <Edit size={14} />
                    </button>
                    <button onClick={() => handleDelete(s.id)} className="p-1 text-gray-400 hover:text-red-600">
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {showForm && (
        editing ? (
          <EditScheduleModal
            initial={editing}
            onClose={() => { setShowForm(false); setEditing(null); }}
            onSave={handleSaveEdit}
          />
        ) : (
          <AddScheduleModal
            onClose={() => setShowForm(false)}
            onSave={handleSaveBatch}
          />
        )
      )}
    </div>
  );
}

function AddScheduleModal({ onClose, onSave }: { onClose: () => void; onSave: (data: BatchScheduleRequest) => void }) {
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');

  const toggleDay = (day: string) => {
    setSelectedDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const selectAll = () => setSelectedDays([...DAYS]);
  const selectWeekdays = () => setSelectedDays(DAYS.slice(0, 5));
  const clearDays = () => setSelectedDays([]);

  const handleSubmit = () => {
    if (selectedDays.length === 0) { toast.error('Selecciona al menos un día'); return; }
    if (!startTime || !endTime) { toast.error('Completa las horas'); return; }
    onSave({ daysOfWeek: selectedDays, startTime, endTime });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Agregar Horario</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Días</label>
            <div className="flex gap-2 mb-2">
              <button type="button" onClick={selectWeekdays} className="text-xs text-indigo-600 hover:underline">Lun-Vie</button>
              <button type="button" onClick={selectAll} className="text-xs text-indigo-600 hover:underline">Todos</button>
              <button type="button" onClick={clearDays} className="text-xs text-gray-500 hover:underline">Limpiar</button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {DAYS.map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    selectedDays.includes(d)
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {DAY_LABELS[d].slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Inicio</label>
              <input type="time" step="1800" value={startTime} onChange={e => setStartTime(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fin</label>
              <input type="time" step="1800" value={endTime} onChange={e => setEndTime(e.target.value)} className="input-field" />
            </div>
          </div>
          <p className="text-xs text-gray-400">Podes agregar varios bloques por dia (ej: 08:00-11:00 y 14:00-18:00)</p>
          <button
            onClick={handleSubmit}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg"
          >
            Guardar ({selectedDays.length} día{selectedDays.length !== 1 ? 's' : ''})
          </button>
        </div>
      </div>
    </div>
  );
}

function EditScheduleModal({ initial, onClose, onSave }: { initial: ScheduleResponse; onClose: () => void; onSave: (data: ScheduleRequest) => void }) {
  const [dayOfWeek, setDayOfWeek] = useState(initial.dayOfWeek || 'MONDAY');
  const [startTime, setStartTime] = useState(initial.startTime?.slice(0, 5) || '09:00');
  const [endTime, setEndTime] = useState(initial.endTime?.slice(0, 5) || '18:00');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Editar Horario</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Día</label>
            <select value={dayOfWeek} onChange={e => setDayOfWeek(e.target.value)} className="input-field">
              {DAYS.map(d => <option key={d} value={d}>{DAY_LABELS[d]}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Inicio</label>
              <input type="time" step="1800" value={startTime} onChange={e => setStartTime(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fin</label>
              <input type="time" step="1800" value={endTime} onChange={e => setEndTime(e.target.value)} className="input-field" />
            </div>
          </div>
          <button
            onClick={() => onSave({ dayOfWeek, startTime, endTime })}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
