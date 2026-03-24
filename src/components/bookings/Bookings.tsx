import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useBranch } from '../../store/BranchContext';
import { adminApi, receptionistApi, professionalApi, publicApi } from '../../api/client';
import type { BookingResponse, ProfessionalResponse, BookingRequest, RescheduleRequestDTO, ScheduleResponse } from '../../api/types';
import { StatusBadge } from '../dashboard/Dashboard';
import { toast } from 'react-toastify';
import { Plus, X, RefreshCw, Ban, ChevronLeft, ChevronRight, Calendar, ArrowLeft, Filter, Building2, Clock } from 'lucide-react';

// ─── Helpers de fecha ────────────────────────────────────────────────────────

const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MONTHS_SHORT = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const DAYS_ES = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Lunes de la semana que contiene `date` */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return d;
}

/** 7 fechas de la semana empezando en `monday` */
function getWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
}

/** 42 días (6 semanas) para el mes, empezando el lunes */
function getMonthDays(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const dow = firstDay.getDay();
  const offset = dow === 0 ? 6 : dow - 1;
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * 86400000));
}

function weekLabel(days: Date[]): string {
  const start = days[0];
  const end   = days[6];
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} de ${MONTHS_ES[start.getMonth()]} ${start.getFullYear()}`;
  }
  if (start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} ${start.getFullYear()} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
}

function weekLabelShort(days: Date[]): string {
  const start = days[0];
  const end   = days[6];
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`;
}

// ─── Slots disponibles ───────────────────────────────────────────────────────

const DOW_JAVA = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];

function calcFreeSlots(workStart: string, workEnd: string, dayBookings: BookingResponse[]) {
  const hm = (t: string) => t.slice(0, 5); // "HH:mm:ss" → "HH:mm"
  const active = dayBookings
    .filter(b => b.status !== 'CANCELADA')
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const free: { from: string; to: string; mins: number }[] = [];
  let cursor = hm(workStart);

  for (const b of active) {
    const bStart = hm(b.startTime);
    if (cursor < bStart) {
      const [ch, cm] = cursor.split(':').map(Number);
      const [bh, bm] = bStart.split(':').map(Number);
      free.push({ from: cursor, to: bStart, mins: (bh * 60 + bm) - (ch * 60 + cm) });
    }
    cursor = hm(b.endTime) > cursor ? hm(b.endTime) : cursor;
  }

  const end = hm(workEnd);
  if (cursor < end) {
    const [ch, cm] = cursor.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    free.push({ from: cursor, to: end, mins: (eh * 60 + em) - (ch * 60 + cm) });
  }

  return free;
}

// ─── Colores por profesional ──────────────────────────────────────────────────

const PROF_COLORS = [
  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'bg-purple-100 text-purple-800 border-purple-200',
  'bg-pink-100   text-pink-800   border-pink-200',
  'bg-orange-100 text-orange-800 border-orange-200',
  'bg-teal-100   text-teal-800   border-teal-200',
  'bg-cyan-100   text-cyan-800   border-cyan-200',
  'bg-amber-100  text-amber-800  border-amber-200',
  'bg-emerald-100 text-emerald-800 border-emerald-200',
];

const PROF_DOTS = [
  'bg-indigo-500','bg-purple-500','bg-pink-500','bg-orange-500',
  'bg-teal-500','bg-cyan-500','bg-amber-500','bg-emerald-500',
];

const PROF_LEFT_BARS = [
  'border-l-indigo-400','border-l-purple-400','border-l-pink-400','border-l-orange-400',
  'border-l-teal-400','border-l-cyan-400','border-l-amber-400','border-l-emerald-400',
];

function profIdx(professionalId: number, professionals: ProfessionalResponse[]): number {
  const i = professionals.findIndex(p => p.id === professionalId);
  return Math.max(0, i) % PROF_COLORS.length;
}

function bookingCardColor(b: BookingResponse, professionals: ProfessionalResponse[], filterProfessional: number | '') {
  if (b.status === 'BLOQUEADA')  return 'bg-gray-100 text-gray-500 border-gray-200 border-l-gray-400';
  if (b.status === 'CANCELADA')  return 'bg-red-50 text-red-400 border-red-100 border-l-red-300';
  if (b.status === 'COMPLETADA') return 'bg-green-50 text-green-700 border-green-100 border-l-green-400';
  if (filterProfessional) {
    if (b.status === 'CONFIRMADA') return 'bg-blue-50 text-blue-700 border-blue-100 border-l-blue-400';
    return 'bg-amber-50 text-amber-700 border-amber-100 border-l-amber-400';
  }
  const i = profIdx(b.professionalId, professionals);
  return `${PROF_COLORS[i]} ${PROF_LEFT_BARS[i]}`;
}

function profDot(professionalId: number, professionals: ProfessionalResponse[]) {
  return PROF_DOTS[profIdx(professionalId, professionals)];
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function Bookings() {
  const { isAdmin, isRecepcionista, isProfesional } = useAuth();
  const { currentBranch } = useBranch();
  const [bookings, setBookings]             = useState<BookingResponse[]>([]);
  const [professionals, setProfessionals]   = useState<ProfessionalResponse[]>([]);
  const [loading, setLoading]               = useState(true);
  const [filterProfessional, setFilterProfessional] = useState<number | ''>('');
  const [selectedBooking, setSelectedBooking] = useState<BookingResponse | null>(null);
  const [showCreate,     setShowCreate]     = useState<{ date?: string; professionalId?: number; time?: string } | null>(null);
  const [showReschedule, setShowReschedule] = useState<BookingResponse | null>(null);
  const [showBlock,      setShowBlock]      = useState(false);
  const [profSchedules, setProfSchedules]  = useState<ScheduleResponse[]>([]);

  const todayStr = toDateStr(new Date());
  const today    = new Date();

  // ── Vista ──
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');

  // ── Estado mes ──
  const [currentMonth, setCurrentMonth] = useState({ year: today.getFullYear(), month: today.getMonth() });

  // ── Estado semana ──
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStart(today));

  // ── Estado día ──
  const [selectedDay, setSelectedDay] = useState<string>(todayStr);

  // ── Filtro de rango de fechas ──
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo,   setRangeTo]   = useState('');
  const [showFilter, setShowFilter] = useState(false);

  const weekDays   = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const monthDays  = useMemo(() => getMonthDays(currentMonth.year, currentMonth.month), [currentMonth]);
  // 6 filas de 7 días
  const monthWeeks = useMemo(() =>
    Array.from({ length: 6 }, (_, i) => monthDays.slice(i * 7, i * 7 + 7)),
    [monthDays]
  );

  // ── Navegación mes ──
  const prevMonth = useCallback(() =>
    setCurrentMonth(({ year, month }) => month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }), []);
  const nextMonth = useCallback(() =>
    setCurrentMonth(({ year, month }) => month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }), []);

  // ── Navegación semana ──
  const prevWeek = useCallback(() =>
    setWeekStart(w => { const d = new Date(w); d.setDate(d.getDate() - 7); return d; }), []);
  const nextWeek = useCallback(() =>
    setWeekStart(w => { const d = new Date(w); d.setDate(d.getDate() + 7); return d; }), []);

  // ── Navegación día ──
  const prevDay = useCallback(() => {
    setSelectedDay(prev => {
      const d = new Date(prev + 'T00:00:00'); d.setDate(d.getDate() - 1);
      setWeekStart(getWeekStart(d));
      return toDateStr(d);
    });
  }, []);
  const nextDay = useCallback(() => {
    setSelectedDay(prev => {
      const d = new Date(prev + 'T00:00:00'); d.setDate(d.getDate() + 1);
      setWeekStart(getWeekStart(d));
      return toDateStr(d);
    });
  }, []);

  // ── Ir a hoy ──
  const goToday = useCallback(() => {
    const n = new Date();
    setCurrentMonth({ year: n.getFullYear(), month: n.getMonth() });
    setWeekStart(getWeekStart(n));
    setSelectedDay(toDateStr(n));
    setView('month');
  }, []);

  // ── Abrir semana desde mes ──
  const openWeek = useCallback((monday: Date) => {
    setWeekStart(monday);
    setView('week');
  }, []);

  // ── Abrir día ──
  const openDay = useCallback((dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    setSelectedDay(dateStr);
    setWeekStart(getWeekStart(d));
    setView('day');
  }, []);

  // ── Volver desde semana al mes ──
  const backToMonth = useCallback(() => {
    setCurrentMonth({ year: weekStart.getFullYear(), month: weekStart.getMonth() });
    setView('month');
  }, [weekStart]);

  // ── Volver desde día a semana ──
  const backToWeek = useCallback(() => setView('week'), []);

  // Carga horarios del profesional cuando se filtra por uno específico
  useEffect(() => {
    if (!filterProfessional) { setProfSchedules([]); return; }
    const fn = isAdmin
      ? adminApi.getProfessionalSchedules(filterProfessional)
      : receptionistApi.getProfessionalSchedules(filterProfessional);
    fn.then(setProfSchedules).catch(() => setProfSchedules([]));
  }, [filterProfessional]);

  useEffect(() => { loadData(); }, [currentBranch]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isProfesional && !isAdmin && !isRecepcionista) {
        setBookings(await professionalApi.getMyBookings());
      } else if (isAdmin) {
        const [b, p] = await Promise.all([
          adminApi.getBookings(currentBranch?.id),
          adminApi.getProfessionals(currentBranch?.id),
        ]);
        setBookings(b); setProfessionals(p);
      } else {
        const [b, p] = await Promise.all([receptionistApi.getBookings(), receptionistApi.getProfessionals()]);
        setBookings(b); setProfessionals(p);
      }
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await (isAdmin ? adminApi : receptionistApi).updateBookingStatus(id, status);
      toast.success('Estado actualizado'); setSelectedBooking(null); loadData();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleCancel = async (id: number) => {
    if (!confirm('¿Cancelar esta reserva?')) return;
    try {
      if (isProfesional && !isAdmin && !isRecepcionista) await professionalApi.cancelBooking(id);
      else await (isAdmin ? adminApi : receptionistApi).cancelBooking(id);
      toast.success('Reserva cancelada'); setSelectedBooking(null); loadData();
    } catch (err: any) { toast.error(err.message); }
  };

  // Filtro combinado: profesional + rango de fechas
  const filtered = useMemo(() => bookings.filter(b => {
    if (filterProfessional && b.professionalId !== filterProfessional) return false;
    if (rangeFrom && b.bookingDate < rangeFrom) return false;
    if (rangeTo   && b.bookingDate > rangeTo)   return false;
    return true;
  }), [bookings, filterProfessional, rangeFrom, rangeTo]);

  // Mapa fecha → reservas ordenadas por hora
  const bookingsMap = useMemo(() => {
    const map = new Map<string, BookingResponse[]>();
    filtered.forEach(b => {
      if (!map.has(b.bookingDate)) map.set(b.bookingDate, []);
      map.get(b.bookingDate)!.push(b);
    });
    map.forEach(arr => arr.sort((a, b) => a.startTime.localeCompare(b.startTime)));
    return map;
  }, [filtered]);

  const selectedDayBookings = useMemo(() => bookingsMap.get(selectedDay) || [], [bookingsMap, selectedDay]);

  // Huecos libres por día para la semana visible (solo cuando hay profesional filtrado)
  const weekFreeSlots = useMemo(() => {
    if (!filterProfessional || profSchedules.length === 0) return new Map<string, { from: string; to: string; mins: number }[]>();
    const map = new Map<string, { from: string; to: string; mins: number }[]>();
    weekDays.forEach(day => {
      const dateStr = toDateStr(day);
      const sched = profSchedules.find(s => s.dayOfWeek === DOW_JAVA[day.getDay()]);
      if (sched) map.set(dateStr, calcFreeSlots(sched.startTime, sched.endTime, bookingsMap.get(dateStr) || []));
    });
    return map;
  }, [filterProfessional, profSchedules, weekDays, bookingsMap]);

  const hasRangeFilter = rangeFrom || rangeTo;

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  // ── Componentes compartidos ──

  const FilterPanel = showFilter && (
    <div className="bg-white border rounded-xl shadow-sm p-4 mb-3 flex flex-wrap items-end gap-4">
      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Desde</label>
        <input type="date" value={rangeFrom} onChange={e => setRangeFrom(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white" />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Hasta</label>
        <input type="date" value={rangeTo} onChange={e => setRangeTo(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white" />
      </div>
      {hasRangeFilter && (
        <button onClick={() => { setRangeFrom(''); setRangeTo(''); }}
          className="px-3 py-2 text-sm text-red-500 hover:text-red-700 border border-red-200 rounded-lg hover:bg-red-50">
          Limpiar
        </button>
      )}
    </div>
  );

  const BranchBadge = (isAdmin || isRecepcionista) && (
    currentBranch ? (
      <p className="text-sm text-indigo-600 font-medium flex items-center gap-1 mb-3">
        <Building2 size={13} /> {currentBranch.name}
      </p>
    ) : (
      <p className="text-sm text-amber-600 mb-3">
        Mostrando todas las sucursales — seleccioná una en el selector superior para filtrar
      </p>
    )
  );

  const Legend = (isAdmin || isRecepcionista) && !filterProfessional && professionals.length > 0 && (
    <div className="flex flex-wrap gap-3 mb-3">
      {professionals.map((p, i) => (
        <button key={p.id} onClick={() => setFilterProfessional(p.id)}
          className="flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-900 group">
          <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${PROF_DOTS[i % PROF_DOTS.length]} group-hover:scale-125 transition-transform`} />
          {p.displayName}
        </button>
      ))}
    </div>
  );

  const RightActions = (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
      {(isAdmin || isRecepcionista) && professionals.length > 0 && (
        <select value={filterProfessional}
          onChange={e => setFilterProfessional(e.target.value ? Number(e.target.value) : '')}
          className="border border-gray-300 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm bg-white shadow-sm max-w-[120px] sm:max-w-[160px]">
          <option value="">Todos</option>
          {professionals.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
        </select>
      )}
      <button onClick={() => setShowFilter(v => !v)}
        className={`flex items-center gap-1.5 px-3 py-2 text-sm border rounded-lg shadow-sm transition-colors ${
          hasRangeFilter
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
        }`}>
        <Filter size={15} />
        <span className="hidden sm:inline">Fechas</span>
        {hasRangeFilter && <span className="text-xs">•</span>}
      </button>
      <button onClick={loadData} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
        <RefreshCw size={17} />
      </button>
      {isProfesional && !isAdmin && !isRecepcionista && (
        <button onClick={() => setShowBlock(true)} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-800 text-white px-3 py-2 rounded-lg text-sm font-medium">
          <Ban size={15} />
          <span className="hidden sm:inline">Bloquear Horario</span>
          <span className="sm:hidden">Bloquear</span>
        </button>
      )}
      {(isAdmin || isRecepcionista) && (
        <button onClick={() => setShowCreate({
          date: view === 'day' ? selectedDay : undefined,
          professionalId: filterProfessional || undefined,
        })} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium">
          <Plus size={15} />
          <span className="hidden sm:inline">Nueva Reserva</span>
          <span className="sm:hidden">Nueva</span>
        </button>
      )}
    </div>
  );

  const Modals = (
    <>
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking} professionals={professionals}
          filterProfessional={filterProfessional}
          onClose={() => setSelectedBooking(null)}
          onStatusChange={handleStatusChange} onCancel={handleCancel}
          onReschedule={b => { setSelectedBooking(null); setShowReschedule(b); }}
        />
      )}
      {showCreate    && <CreateBookingModal
        onClose={() => setShowCreate(null)} onCreated={loadData}
        initialDate={showCreate.date}
        initialProfessionalId={showCreate.professionalId}
        initialTime={showCreate.time}
      />}
      {showReschedule && <RescheduleModal booking={showReschedule} onClose={() => setShowReschedule(null)} onDone={loadData} />}
      {showBlock     && <BlockSlotModal onClose={() => setShowBlock(false)} onDone={loadData} />}
    </>
  );

  // ══════════════════════════════════════════════════════════════
  // VISTA MES
  // ══════════════════════════════════════════════════════════════
  if (view === 'month') {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-gray-900">Reservas</h2>
            <div className="flex items-center gap-1 bg-white border rounded-lg overflow-hidden shadow-sm">
              <button onClick={prevMonth} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronLeft size={16} /></button>
              <span className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-gray-900 min-w-[110px] sm:min-w-[160px] text-center">
                {MONTHS_ES[currentMonth.month]} {currentMonth.year}
              </span>
              <button onClick={nextMonth} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronRight size={16} /></button>
            </div>
            <button onClick={goToday}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-sm text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50 bg-white shadow-sm">
              <Calendar size={15} /> Hoy
            </button>
          </div>
          {RightActions}
        </div>

        {BranchBadge}
        {FilterPanel}
        {Legend}

        {/* ── Grilla compacta — móvil (< md) ───────────────────────── */}
        <div className="md:hidden bg-white rounded-xl shadow-sm border overflow-hidden">
          {/* Cabecera: letras iniciales */}
          <div className="grid grid-cols-7 border-b bg-gray-50">
            {['L','M','M','J','V','S','D'].map((d, i) => (
              <div key={i} className="py-2 text-center text-[10px] font-bold text-gray-400 uppercase">{d}</div>
            ))}
          </div>
          {/* Filas */}
          {monthWeeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
              {week.map(day => {
                const dateStr     = toDateStr(day);
                const inMonth     = day.getMonth() === currentMonth.month;
                const isToday     = dateStr === todayStr;
                const dayBookings = bookingsMap.get(dateStr) || [];
                const activos     = dayBookings.filter(b => b.status !== 'CANCELADA' && b.status !== 'BLOQUEADA').length;
                return (
                  <button
                    key={dateStr}
                    onClick={() => openDay(dateStr)}
                    className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 border-r last:border-r-0 transition-colors active:bg-indigo-50 ${
                      isToday ? 'bg-indigo-50/40' : inMonth ? 'bg-white' : 'bg-gray-50/50'
                    }`}
                  >
                    <span className={`text-xs font-semibold w-7 h-7 flex items-center justify-center rounded-full ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : inMonth ? 'text-gray-800' : 'text-gray-300'
                    }`}>
                      {day.getDate()}
                    </span>
                    {activos > 0 && (
                      <span className="text-[9px] font-bold text-indigo-500 leading-none">{activos}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
          <p className="text-center text-[10px] text-gray-300 py-2">Tocá un día para ver sus reservas</p>
        </div>

        {/* ── Grilla completa — desktop (md+) ───────────────────────── */}
        <div className="hidden md:block bg-white rounded-xl shadow-sm border overflow-hidden">
          {/* Headers días */}
          <div className="grid grid-cols-[32px_repeat(7,1fr)] border-b bg-gray-50">
            <div />
            {DAYS_ES.map(d => (
              <div key={d} className="py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">{d}</div>
            ))}
          </div>

          {/* Filas de semanas */}
          {monthWeeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-[32px_repeat(7,1fr)] border-b last:border-b-0">
              {/* Botón de semana */}
              <button
                onClick={() => openWeek(week[0])}
                className="flex items-center justify-center border-r hover:bg-indigo-50 transition-colors group"
                title="Ver esta semana"
              >
                <span className="text-[10px] font-bold text-gray-300 group-hover:text-indigo-500">
                  Sem
                </span>
              </button>

              {/* Celdas de días */}
              {week.map(day => {
                const dateStr     = toDateStr(day);
                const inMonth     = day.getMonth() === currentMonth.month;
                const isToday     = dateStr === todayStr;
                const dayBookings = bookingsMap.get(dateStr) || [];
                const visible     = dayBookings.slice(0, 3);
                const extra       = dayBookings.length - 3;

                return (
                  <button
                    key={dateStr}
                    onClick={() => openDay(dateStr)}
                    className={`min-h-[90px] p-1.5 text-left border-r last:border-r-0 transition-colors hover:bg-indigo-50/50 ${
                      inMonth ? 'bg-white' : 'bg-gray-50/60'
                    }`}
                  >
                    <div className="flex justify-end mb-1">
                      <span className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday ? 'bg-indigo-600 text-white' : inMonth ? 'text-gray-800' : 'text-gray-400'
                      }`}>
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {visible.map(b => (
                        <div key={b.id}
                          className={`w-full text-left px-1.5 py-0.5 rounded text-xs border truncate leading-5 ${
                            bookingCardColor(b, professionals, filterProfessional)
                          } ${b.status === 'CANCELADA' ? 'opacity-50' : ''}`}
                          onClick={e => { e.stopPropagation(); setSelectedBooking(b); }}
                        >
                          <span className="font-semibold">{b.startTime.slice(0,5)}</span>
                          {' '}{b.clientFirstName} {b.clientLastName.charAt(0)}.
                        </div>
                      ))}
                      {extra > 0 && (
                        <div className="text-xs text-indigo-500 font-medium px-1">+{extra} más</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Resumen del mes */}
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-gray-500">
          {['PENDIENTE','CONFIRMADA','COMPLETADA','CANCELADA','BLOQUEADA'].map(status => {
            const count = filtered.filter(b =>
              b.bookingDate.startsWith(`${currentMonth.year}-${String(currentMonth.month + 1).padStart(2,'0')}`) &&
              b.status === status
            ).length;
            if (count === 0) return null;
            return <div key={status} className="flex items-center gap-1.5"><StatusBadge status={status} /><span className="font-medium text-gray-700">{count}</span></div>;
          })}
        </div>
        {Modals}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════
  // VISTA SEMANA
  // ══════════════════════════════════════════════════════════════
  if (view === 'week') {
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={backToMonth}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 bg-white shadow-sm">
              <ArrowLeft size={15} /> Mes
            </button>
            <div className="flex items-center gap-1 bg-white border rounded-lg overflow-hidden shadow-sm">
              <button onClick={prevWeek} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronLeft size={16} /></button>
              <span className="hidden sm:block px-3 py-2 text-sm font-semibold text-gray-900 whitespace-nowrap">{weekLabel(weekDays)}</span>
              <span className="sm:hidden px-2 py-1.5 text-xs font-semibold text-gray-900">{weekLabelShort(weekDays)}</span>
              <button onClick={nextWeek} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronRight size={16} /></button>
            </div>
            <button onClick={goToday}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-sm text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50 bg-white shadow-sm">
              <Calendar size={15} /> Hoy
            </button>
          </div>
          {RightActions}
        </div>

        {BranchBadge}
        {FilterPanel}
        {Legend}

        {/* Mobile: 7 botones */}
        <div className="md:hidden">
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden mb-3">
            <div className="grid grid-cols-7">
              {weekDays.map((day, i) => {
                const dateStr = toDateStr(day);
                const isToday = dateStr === todayStr;
                const count = (bookingsMap.get(dateStr) || []).length;
                return (
                  <button key={dateStr} onClick={() => openDay(dateStr)}
                    className={`flex flex-col items-center py-3 px-1 gap-1 transition-colors ${isToday ? 'bg-indigo-50' : 'hover:bg-indigo-50'}`}>
                    <span className="text-[10px] uppercase font-semibold text-gray-400">{DAYS_ES[i].charAt(0)}</span>
                    <span className={`text-sm font-bold w-8 h-8 flex items-center justify-center rounded-full ${
                      isToday ? 'bg-indigo-600 text-white' : 'text-gray-700'
                    }`}>{day.getDate()}</span>
                    <span className={`text-[9px] font-medium ${count > 0 ? 'text-indigo-500' : 'text-transparent'}`}>{count > 0 ? count : '·'}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-center text-xs text-gray-400 py-2">Tocá un día para ver las reservas del día</p>
        </div>

        {/* Desktop: 7 columnas */}
        <div className="hidden md:block">
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="grid grid-cols-7 border-b">
              {weekDays.map((day, i) => {
                const dateStr = toDateStr(day);
                const isToday = dateStr === todayStr;
                const count = (bookingsMap.get(dateStr) || []).length;
                return (
                  <button key={dateStr} onClick={() => openDay(dateStr)}
                    className={`py-3 px-2 text-center border-r last:border-r-0 hover:bg-indigo-50 transition-colors group ${isToday ? 'bg-indigo-50' : 'bg-gray-50'}`}>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 group-hover:text-indigo-600">{DAYS_ES[i]}</p>
                    <div className="flex items-center justify-center gap-1.5">
                      <span className={`text-base font-bold w-8 h-8 flex items-center justify-center rounded-full transition-colors ${
                        isToday ? 'bg-indigo-600 text-white' : 'text-gray-800 group-hover:bg-indigo-100 group-hover:text-indigo-700'
                      }`}>{day.getDate()}</span>
                      {count > 0 && (
                        <span className="text-xs text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded-full leading-none group-hover:bg-indigo-200 group-hover:text-indigo-600">{count}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-7 divide-x min-h-[400px]">
              {weekDays.map((day, i) => {
                const dateStr = toDateStr(day);
                const isToday = dateStr === todayStr;
                const dayBookings = bookingsMap.get(dateStr) || [];
                return (
                  <div key={dateStr} className={`p-2 space-y-1.5 ${isToday ? 'bg-indigo-50/40' : ''}`}>
                    {dayBookings.length === 0 && (
                      <button onClick={() => openDay(dateStr)}
                        className="w-full h-full min-h-[60px] flex items-center justify-center text-xs text-gray-200 hover:text-indigo-300 hover:bg-indigo-50/50 rounded-lg transition-colors"
                        title={`Ver ${DAYS_ES[i]} ${day.getDate()}`}>+</button>
                    )}
                    {/* Bookings y slots libres intercalados cuando hay profesional filtrado */}
                    {(() => {
                      const freeSlots = weekFreeSlots.get(dateStr) || [];
                      if (!filterProfessional || freeSlots.length === 0) {
                        // Vista normal sin profesional filtrado
                        return dayBookings.map(b => (
                          <button key={b.id} onClick={() => setSelectedBooking(b)}
                            className={`w-full text-left p-2 rounded-lg border border-l-4 text-xs hover:brightness-95 transition-all ${
                              bookingCardColor(b, professionals, filterProfessional)
                            } ${b.status === 'CANCELADA' ? 'opacity-50' : ''}`}>
                            <p className="font-bold leading-tight">{b.startTime.slice(0,5)} – {b.endTime.slice(0,5)}</p>
                            <p className="truncate mt-0.5 font-medium">{b.clientFirstName} {b.clientLastName}</p>
                            <p className="truncate opacity-70 mt-0.5">{b.productName}</p>
                            {(isAdmin || isRecepcionista) && !filterProfessional && (
                              <p className="truncate opacity-60 mt-0.5">{b.professionalName.split(' ')[0]}</p>
                            )}
                          </button>
                        ));
                      }
                      // Vista con profesional: bookings + slots libres intercalados
                      type WItem = { kind: 'b'; data: BookingResponse } | { kind: 'f'; from: string; to: string; mins: number };
                      const items: WItem[] = [
                        ...dayBookings.map(b => ({ kind: 'b' as const, data: b })),
                        ...freeSlots.map(f => ({ kind: 'f' as const, ...f })),
                      ].sort((a, b) => (a.kind === 'b' ? a.data.startTime : a.from).localeCompare(b.kind === 'b' ? b.data.startTime : b.from));
                      return items.map((item, si) =>
                        item.kind === 'b' ? (
                          <button key={item.data.id} onClick={() => setSelectedBooking(item.data)}
                            className={`w-full text-left p-2 rounded-lg border border-l-4 text-xs hover:brightness-95 transition-all ${
                              bookingCardColor(item.data, professionals, filterProfessional)
                            } ${item.data.status === 'CANCELADA' ? 'opacity-50' : ''}`}>
                            <p className="font-bold leading-tight">{item.data.startTime.slice(0,5)} – {item.data.endTime.slice(0,5)}</p>
                            <p className="truncate mt-0.5 font-medium">{item.data.clientFirstName} {item.data.clientLastName}</p>
                            <p className="truncate opacity-70 mt-0.5">{item.data.productName}</p>
                          </button>
                        ) : (
                          <button key={`f-${si}`}
                            onClick={() => setShowCreate({ date: dateStr, professionalId: filterProfessional || undefined, time: item.from })}
                            className="w-full text-left p-1.5 rounded-lg border border-dashed border-gray-200 bg-gray-50 text-xs text-gray-400 hover:bg-gray-100 transition-colors group">
                            <p className="font-medium">{item.from} – {item.to}</p>
                            <p className="opacity-70 flex items-center gap-0.5">
                              {item.mins >= 60 ? `${Math.floor(item.mins/60)}h${item.mins%60>0?` ${item.mins%60}m`:''}` : `${item.mins}m`}
                              <Plus size={9} className="ml-0.5 opacity-0 group-hover:opacity-100" />
                            </p>
                          </button>
                        )
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 text-sm text-gray-500">
          {['PENDIENTE','CONFIRMADA','COMPLETADA','CANCELADA','BLOQUEADA'].map(status => {
            const count = filtered.filter(b => weekDays.map(toDateStr).includes(b.bookingDate) && b.status === status).length;
            if (count === 0) return null;
            return <div key={status} className="flex items-center gap-1.5"><StatusBadge status={status} /><span className="font-medium text-gray-700">{count}</span></div>;
          })}
        </div>
        {Modals}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════
  // VISTA DÍA
  // ══════════════════════════════════════════════════════════════
  const selectedDayDate = new Date(selectedDay + 'T00:00:00');

  // Horario del profesional para este día (solo aplica cuando hay filtro activo)
  const daySchedule = filterProfessional
    ? profSchedules.find(s => s.dayOfWeek === DOW_JAVA[selectedDayDate.getDay()])
    : undefined;

  // Huecos libres dentro del horario laboral
  const freeSlots = daySchedule
    ? calcFreeSlots(daySchedule.startTime, daySchedule.endTime, selectedDayBookings)
    : [];

  // Timeline combinado: bookings + huecos, ordenado por hora
  type TimelineItem =
    | { kind: 'booking'; data: BookingResponse }
    | { kind: 'free'; from: string; to: string; mins: number };

  const timeline: TimelineItem[] = daySchedule
    ? [
        ...selectedDayBookings.map(b => ({ kind: 'booking' as const, data: b })),
        ...freeSlots.map(f => ({ kind: 'free' as const, ...f })),
      ].sort((a, b) => {
        const ta = a.kind === 'booking' ? a.data.startTime : a.from;
        const tb = b.kind === 'booking' ? b.data.startTime : b.from;
        return ta.localeCompare(tb);
      })
    : selectedDayBookings.map(b => ({ kind: 'booking' as const, data: b }));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={backToWeek}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 bg-white shadow-sm">
            <ArrowLeft size={15} /> Semana
          </button>
          <div className="flex items-center gap-1 bg-white border rounded-lg overflow-hidden shadow-sm">
            <button onClick={prevDay} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronLeft size={16} /></button>
            <span className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-gray-900 capitalize">
              <span className="hidden sm:inline">{selectedDayDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
              <span className="sm:hidden">{selectedDayDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </span>
            <button onClick={nextDay} className="p-2 hover:bg-gray-50 text-gray-600"><ChevronRight size={16} /></button>
          </div>
          {selectedDay !== todayStr && (
            <button onClick={goToday}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50 bg-white shadow-sm">
              <Calendar size={15} /> Hoy
            </button>
          )}
        </div>
        {RightActions}
      </div>

      {BranchBadge}
      {FilterPanel}
      {Legend}

      {/* Jornada laboral (solo cuando hay profesional filtrado y tiene horario ese día) */}
      {daySchedule && (
        <p className="text-xs text-gray-400 mb-3 flex items-center gap-1.5">
          <Clock size={12} />
          Jornada: {daySchedule.startTime.slice(0,5)} – {daySchedule.endTime.slice(0,5)}
          {freeSlots.length > 0 && (
            <span className="text-gray-400 font-medium">
              · {freeSlots.length} hueco{freeSlots.length !== 1 ? 's' : ''} disponible{freeSlots.length !== 1 ? 's' : ''}
            </span>
          )}
        </p>
      )}

      {/* Sin horario ese día */}
      {filterProfessional && !daySchedule && profSchedules.length > 0 && (
        <p className="text-xs text-amber-500 mb-3">El profesional no trabaja este día.</p>
      )}

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="px-5 py-4 border-b bg-gray-50 flex items-center justify-between">
          <span className="font-semibold text-gray-700">
            {selectedDayBookings.length === 0 ? 'Sin reservas' : `${selectedDayBookings.length} reserva${selectedDayBookings.length !== 1 ? 's' : ''}`}
          </span>
          <div className="flex items-center gap-2">
            {daySchedule && freeSlots.length > 0 && (
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium border border-gray-200">
                {freeSlots.reduce((s, f) => s + f.mins, 0)} min libres
              </span>
            )}
            {selectedDay === todayStr && (
              <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">Hoy</span>
            )}
          </div>
        </div>

        {timeline.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400">
            <Calendar size={40} className="mb-3 opacity-20" />
            <p className="text-sm">Sin reservas para este día</p>
          </div>
        ) : (
          <div className="divide-y">
            {timeline.map((item, idx) =>
              item.kind === 'booking' ? (
                <button key={item.data.id} onClick={() => setSelectedBooking(item.data)}
                  className={`w-full text-left px-5 py-4 hover:bg-gray-50 transition-colors flex items-start gap-4 border-l-4 ${
                    bookingCardColor(item.data, professionals, filterProfessional)
                  } ${item.data.status === 'CANCELADA' ? 'opacity-50' : ''}`}>
                  <div className="flex-shrink-0 text-center w-16">
                    <p className="text-base font-bold text-gray-900">{item.data.startTime.slice(0,5)}</p>
                    <p className="text-xs text-gray-400">{item.data.endTime.slice(0,5)}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="font-semibold text-gray-900">{item.data.clientFirstName} {item.data.clientLastName}</p>
                      <StatusBadge status={item.data.status} />
                    </div>
                    <p className="text-sm text-gray-500 truncate">{item.data.productName}</p>
                    {(isAdmin || isRecepcionista) && <p className="text-xs text-gray-400 mt-0.5">{item.data.professionalName}</p>}
                    {item.data.clientPhone && <p className="text-xs text-gray-400">{item.data.clientPhone}</p>}
                  </div>
                  <ChevronRight size={16} className="text-gray-300 flex-shrink-0 mt-1" />
                </button>
              ) : (
                // Slot disponible
                <button
                  key={`free-${idx}`}
                  onClick={() => setShowCreate({ date: selectedDay, professionalId: filterProfessional || undefined, time: item.from })}
                  className="w-full text-left px-5 py-3 hover:bg-gray-100 transition-colors flex items-center gap-4 border-l-4 border-l-gray-200 bg-gray-50/50 group"
                >
                  <div className="flex-shrink-0 text-center w-16">
                    <p className="text-sm font-medium text-gray-400">{item.from}</p>
                    <p className="text-xs text-gray-300">{item.to}</p>
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-medium">
                      Disponible · {item.mins >= 60
                        ? `${Math.floor(item.mins / 60)}h${item.mins % 60 > 0 ? ` ${item.mins % 60}min` : ''}`
                        : `${item.mins} min`}
                    </span>
                    <Plus size={13} className="text-gray-300 group-hover:text-gray-500 transition-colors" />
                  </div>
                </button>
              )
            )}
          </div>
        )}
      </div>
      {Modals}
    </div>
  );
}

// ─── Modal de detalle de reserva ──────────────────────────────────────────────

function BookingDetailModal({
  booking, professionals, filterProfessional, onClose, onStatusChange, onCancel, onReschedule,
}: {
  booking: BookingResponse;
  professionals: ProfessionalResponse[];
  filterProfessional: number | '';
  onClose: () => void;
  onStatusChange: (id: number, status: string) => void;
  onCancel: (id: number) => void;
  onReschedule: (b: BookingResponse) => void;
}) {
  const { isAdmin, isRecepcionista, isProfesional } = useAuth();
  const colorClass = bookingCardColor(booking, professionals, filterProfessional);
  const canAct = booking.status === 'PENDIENTE' || booking.status === 'CONFIRMADA';

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
        {/* Cabecera con color del profesional */}
        <div className={`p-4 rounded-t-xl border-b border-l-4 ${colorClass}`}>
          <div className="flex items-start justify-between">
            <div>
              <p className="font-bold text-base">{booking.clientFirstName} {booking.clientLastName}</p>
              <p className="text-sm opacity-80">{booking.clientPhone}</p>
            </div>
            <button onClick={onClose} className="opacity-60 hover:opacity-100"><X size={18} /></button>
          </div>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <StatusBadge status={booking.status} />
            <span className="text-sm font-semibold">
              {new Date(booking.bookingDate + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
              {' · '}{booking.startTime.slice(0,5)} – {booking.endTime.slice(0,5)}
            </span>
          </div>
        </div>

        {/* Detalles */}
        <div className="p-4 space-y-2 text-sm">
          <Row label="Servicio"    value={`${booking.productName} · ${booking.serviceCategoryName}`} />
          <Row label="Profesional" value={booking.professionalName} />
          <Row label="Precio"      value={`$${booking.price}`} />
          {booking.clientEmail && <Row label="Email" value={booking.clientEmail} />}
        </div>

        {/* Acciones */}
        {(isAdmin || isRecepcionista) && canAct && (
          <div className="px-4 pb-4 flex flex-wrap gap-2">
            {booking.status === 'PENDIENTE' && (
              <ActionBtn color="blue" onClick={() => onStatusChange(booking.id, 'CONFIRMADA')}>Confirmar</ActionBtn>
            )}
            <ActionBtn color="green"  onClick={() => onStatusChange(booking.id, 'COMPLETADA')}>Completar</ActionBtn>
            <ActionBtn color="purple" onClick={() => onReschedule(booking)}>Reagendar</ActionBtn>
            <ActionBtn color="red"    onClick={() => onCancel(booking.id)}>Cancelar</ActionBtn>
          </div>
        )}
        {isProfesional && !isAdmin && !isRecepcionista && canAct && (
          <div className="px-4 pb-4 flex flex-wrap gap-2">
            <ActionBtn color="purple" onClick={() => onReschedule(booking)}>Reagendar</ActionBtn>
            <ActionBtn color="red"    onClick={() => onCancel(booking.id)}>Cancelar</ActionBtn>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-gray-500 flex-shrink-0">{label}</span>
      <span className="font-medium text-gray-900 text-right">{value}</span>
    </div>
  );
}

function ActionBtn({ color, onClick, children }: { color: string; onClick: () => void; children: React.ReactNode }) {
  const colors: Record<string, string> = {
    blue:   'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200',
    green:  'bg-green-50 text-green-700 hover:bg-green-100 border-green-200',
    purple: 'bg-purple-50 text-purple-700 hover:bg-purple-100 border-purple-200',
    red:    'bg-red-50 text-red-700 hover:bg-red-100 border-red-200',
  };
  return (
    <button onClick={onClick} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${colors[color]}`}>
      {children}
    </button>
  );
}

// ─── Modal crear reserva ──────────────────────────────────────────────────────

function CreateBookingModal({
  onClose, onCreated,
  initialDate, initialProfessionalId, initialTime,
}: {
  onClose: () => void;
  onCreated: () => void;
  initialDate?: string;
  initialProfessionalId?: number;
  initialTime?: string;
}) {
  const { isAdmin } = useAuth();
  const [services, setServices]           = useState<any[]>([]);
  const [products, setProducts]           = useState<any[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [slots, setSlots]                 = useState<any[]>([]);
  const [form, setForm]                   = useState<Partial<BookingRequest>>({
    date: initialDate,
    professionalId: initialProfessionalId,
    time: initialTime,
  });
  const [loading, setLoading]             = useState(false);

  useEffect(() => { publicApi.getServices().then(setServices); }, []);

  const onServiceChange = async (serviceId: number) => {
    const [prods, profs] = await Promise.all([
      publicApi.getProducts(serviceId),
      publicApi.getProfessionalsByService(serviceId),
    ]);
    setProducts(prods); setProfessionals(profs); setSlots([]);
    // Restaurar profesional inicial si pertenece a este servicio
    const keepProf = initialProfessionalId && profs.some((p: any) => p.id === initialProfessionalId)
      ? initialProfessionalId : undefined;
    setForm(f => ({ ...f, productId: undefined, professionalId: keepProf }));
  };

  useEffect(() => {
    if (form.professionalId && form.date && form.productId) {
      publicApi.getAvailableSlots(form.professionalId, form.date, form.productId).then(setSlots);
    }
  }, [form.professionalId, form.date, form.productId]);

  const handleSubmit = async () => {
    if (!form.professionalId || !form.productId || !form.date || !form.time || !form.clientFirstName || !form.clientLastName || !form.clientPhone) {
      toast.error('Completa todos los campos obligatorios'); return;
    }
    setLoading(true);
    try {
      await (isAdmin ? adminApi : receptionistApi).createBooking(form as BookingRequest);
      toast.success('Reserva creada'); onCreated(); onClose();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <Modal title="Nueva Reserva" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Servicio</label>
          <select onChange={e => onServiceChange(Number(e.target.value))} className="input-field">
            <option value="">Seleccionar...</option>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Producto</label>
          <select value={form.productId || ''} onChange={e => setForm(f => ({ ...f, productId: Number(e.target.value) }))} className="input-field">
            <option value="">Seleccionar...</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name} — ${p.price} ({p.durationMinutes}min)</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Profesional</label>
          <select value={form.professionalId || ''} onChange={e => setForm(f => ({ ...f, professionalId: Number(e.target.value) }))} className="input-field">
            <option value="">Seleccionar...</option>
            {professionals.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
          <input type="date" value={form.date || ''} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="input-field" min={new Date().toISOString().split('T')[0]} />
        </div>
        {slots.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Horario disponible</label>
            <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
              {slots.map((s: any) => (
                <button key={s.startTime} onClick={() => setForm(f => ({ ...f, time: s.startTime }))}
                  className={`px-2 py-1.5 rounded text-xs border ${form.time === s.startTime ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:bg-gray-50 border-gray-300'}`}>
                  {s.startTime.slice(0, 5)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
            <input value={form.clientFirstName || ''} onChange={e => setForm(f => ({ ...f, clientFirstName: e.target.value }))} className="input-field" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Apellido</label>
            <input value={form.clientLastName || ''} onChange={e => setForm(f => ({ ...f, clientLastName: e.target.value }))} className="input-field" /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input value={form.clientPhone || ''} onChange={e => setForm(f => ({ ...f, clientPhone: e.target.value }))} className="input-field" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Email (opcional)</label>
            <input type="email" value={form.clientEmail || ''} onChange={e => setForm(f => ({ ...f, clientEmail: e.target.value }))} className="input-field" /></div>
        </div>
        <button onClick={handleSubmit} disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium py-2.5 rounded-lg">
          {loading ? 'Creando...' : 'Crear Reserva'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Modal reagendar ──────────────────────────────────────────────────────────

function RescheduleModal({ booking, onClose, onDone }: { booking: BookingResponse; onClose: () => void; onDone: () => void }) {
  const { isAdmin, isProfesional, isRecepcionista } = useAuth();
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [reason, setReason]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!newDate || !newTime) { toast.error('Selecciona fecha y hora'); return; }
    setLoading(true);
    try {
      const data: RescheduleRequestDTO = { bookingId: booking.id, newDate, newTime, reason };
      if (isProfesional && !isAdmin && !isRecepcionista) await professionalApi.requestReschedule(data);
      else if (isAdmin) await adminApi.requestReschedule(data);
      else await receptionistApi.requestReschedule(data);
      toast.success('Solicitud de reagendamiento enviada al cliente');
      onDone(); onClose();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <Modal title={`Reagendar reserva #${booking.id}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="bg-gray-50 p-3 rounded-lg text-sm">
          <p><strong>Actual:</strong> {booking.bookingDate} {booking.startTime.slice(0, 5)} – {booking.endTime.slice(0, 5)}</p>
          <p><strong>Cliente:</strong> {booking.clientFirstName} {booking.clientLastName}</p>
          <p><strong>Servicio:</strong> {booking.productName}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nueva Fecha</label>
          <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="input-field" min={new Date().toISOString().split('T')[0]} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nueva Hora</label>
          <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Motivo (opcional)</label>
          <textarea value={reason} onChange={e => setReason(e.target.value)} className="input-field" rows={2} />
        </div>
        <button onClick={handleSubmit} disabled={loading} className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white font-medium py-2.5 rounded-lg">
          {loading ? 'Enviando...' : 'Enviar solicitud al cliente'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Modal bloquear horario ───────────────────────────────────────────────────

function BlockSlotModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [date, setDate]           = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime]     = useState('');
  const [reason, setReason]       = useState('');
  const [loading, setLoading]     = useState(false);

  const handleSubmit = async () => {
    if (!date || !startTime || !endTime) { toast.error('Completa fecha, hora inicio y hora fin'); return; }
    setLoading(true);
    try {
      await professionalApi.blockSlot({ date, startTime, endTime, reason: reason || undefined });
      toast.success('Horario bloqueado'); onDone(); onClose();
    } catch (err: any) { toast.error(err.message); }
    setLoading(false);
  };

  return (
    <Modal title="Bloquear Horario" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className="input-field" min={new Date().toISOString().split('T')[0]} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Hora Inicio</label>
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="input-field" /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Hora Fin</label>
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="input-field" /></div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Motivo (opcional)</label>
          <textarea value={reason} onChange={e => setReason(e.target.value)} className="input-field" rows={2} placeholder="Ej: Cita personal, descanso..." />
        </div>
        <button onClick={handleSubmit} disabled={loading} className="w-full bg-gray-700 hover:bg-gray-800 disabled:bg-gray-400 text-white font-medium py-2.5 rounded-lg">
          {loading ? 'Bloqueando...' : 'Bloquear Horario'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Modal base ───────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
