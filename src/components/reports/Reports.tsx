import { useEffect, useState, useMemo } from 'react';
import { adminApi } from '../../api/client';
import { useBranch } from '../../store/BranchContext';
import type { BookingResponse } from '../../api/types';
import {
  Building2, TrendingUp, DollarSign, CheckCircle, XCircle, Globe,
  Scissors, User, ChevronDown,
} from 'lucide-react';

type Period = 'this_week' | 'this_month' | 'last_month' | 'custom';

const fmt = (n: number) =>
  new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(n);

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function periodRange(period: Period, customFrom: string, customTo: string): { from: string; to: string } {
  const now = new Date();
  if (period === 'this_week') {
    const mon = new Date(now);
    const dow = mon.getDay();
    mon.setDate(mon.getDate() + (dow === 0 ? -6 : 1 - dow));
    return { from: toYmd(mon), to: toYmd(now) };
  }
  if (period === 'this_month') {
    return {
      from: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
      to: toYmd(now),
    };
  }
  if (period === 'last_month') {
    const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: toYmd(lm), to: toYmd(lastDay) };
  }
  return { from: customFrom, to: customTo };
}

function Bar({ value, max, color = 'indigo' }: { value: number; max: number; color?: 'indigo' | 'emerald' | 'violet' }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100);
  const bg = color === 'emerald' ? 'bg-emerald-400' : color === 'violet' ? 'bg-violet-400' : 'bg-indigo-400';
  return (
    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden w-24">
      <div className={`h-full ${bg} rounded-full transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

interface SummaryStats {
  total: number;
  completed: number;
  pending: number;
  canceled: number;
  revenue: number;
  estimated: number;
}

function calcStats(bookings: BookingResponse[]): SummaryStats {
  return {
    total: bookings.length,
    completed: bookings.filter(b => b.status === 'COMPLETADA').length,
    pending: bookings.filter(b => b.status === 'PENDIENTE' || b.status === 'CONFIRMADA').length,
    canceled: bookings.filter(b => b.status === 'CANCELADA').length,
    revenue: bookings.filter(b => b.status === 'COMPLETADA').reduce((s, b) => s + b.price, 0),
    estimated: bookings.filter(b => b.status !== 'CANCELADA').reduce((s, b) => s + b.price, 0),
  };
}

function SummaryCards({ stats }: { stats: SummaryStats }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
      <div className="bg-white rounded-xl border shadow-sm p-4">
        <div className="flex items-center gap-2 text-gray-400 mb-2">
          <TrendingUp size={15} /><span className="text-xs uppercase tracking-wide">Total</span>
        </div>
        <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
        <p className="text-xs text-gray-400 mt-0.5">reservas</p>
      </div>
      <div className="bg-white rounded-xl border shadow-sm p-4">
        <div className="flex items-center gap-2 text-green-400 mb-2">
          <CheckCircle size={15} /><span className="text-xs uppercase tracking-wide">Completadas</span>
        </div>
        <p className="text-3xl font-bold text-gray-900">{stats.completed}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {stats.total > 0 ? `${Math.round((stats.completed / stats.total) * 100)}% del total` : '—'}
        </p>
      </div>
      <div className="bg-white rounded-xl border shadow-sm p-4">
        <div className="flex items-center gap-2 text-amber-400 mb-2">
          <TrendingUp size={15} /><span className="text-xs uppercase tracking-wide">Pendientes</span>
        </div>
        <p className="text-3xl font-bold text-gray-900">{stats.pending}</p>
        <p className="text-xs text-gray-400 mt-0.5">por atender</p>
      </div>
      <div className="bg-white rounded-xl border shadow-sm p-4">
        <div className="flex items-center gap-2 text-red-400 mb-2">
          <XCircle size={15} /><span className="text-xs uppercase tracking-wide">Canceladas</span>
        </div>
        <p className="text-3xl font-bold text-gray-900">{stats.canceled}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {stats.total > 0 ? `${Math.round((stats.canceled / stats.total) * 100)}% del total` : '—'}
        </p>
      </div>
      <div className="bg-white rounded-xl border shadow-sm p-4 col-span-2 sm:col-span-1">
        <div className="flex items-center gap-2 text-indigo-400 mb-2">
          <DollarSign size={15} /><span className="text-xs uppercase tracking-wide">Ingresos</span>
        </div>
        <p className="text-xl font-bold text-gray-900">{fmt(stats.revenue)}</p>
        <p className="text-xs text-gray-400 mt-0.5">confirmado · est. {fmt(stats.estimated)}</p>
      </div>
    </div>
  );
}

function byProfessionalTable(bookings: BookingResponse[]) {
  const map = new Map<string, { name: string; total: number; completed: number; canceled: number; pending: number; revenue: number }>();
  bookings.forEach(b => {
    const e = map.get(b.professionalName) ?? { name: b.professionalName, total: 0, completed: 0, canceled: 0, pending: 0, revenue: 0 };
    e.total++;
    if (b.status === 'COMPLETADA') { e.completed++; e.revenue += b.price; }
    if (b.status === 'CANCELADA') e.canceled++;
    if (b.status === 'PENDIENTE' || b.status === 'CONFIRMADA') e.pending++;
    map.set(b.professionalName, e);
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function byServiceTable(bookings: BookingResponse[]) {
  const map = new Map<string, { name: string; total: number; completed: number; canceled: number; pending: number; revenue: number }>();
  bookings.forEach(b => {
    const e = map.get(b.serviceCategoryName) ?? { name: b.serviceCategoryName, total: 0, completed: 0, canceled: 0, pending: 0, revenue: 0 };
    e.total++;
    if (b.status === 'COMPLETADA') { e.completed++; e.revenue += b.price; }
    if (b.status === 'CANCELADA') e.canceled++;
    if (b.status === 'PENDIENTE' || b.status === 'CONFIRMADA') e.pending++;
    map.set(b.serviceCategoryName, e);
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function byProductTable(bookings: BookingResponse[]) {
  const map = new Map<string, { name: string; service: string; total: number; completed: number; revenue: number }>();
  bookings.filter(b => b.status !== 'CANCELADA').forEach(b => {
    const e = map.get(b.productName) ?? { name: b.productName, service: b.serviceCategoryName, total: 0, completed: 0, revenue: 0 };
    e.total++;
    if (b.status === 'COMPLETADA') { e.completed++; e.revenue += b.price; }
    map.set(b.productName, e);
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function ProfessionalTable({ rows, showService }: {
  rows: ReturnType<typeof byProfessionalTable>;
  showService?: boolean;
}) {
  if (rows.length === 0) return <p className="px-5 py-8 text-center text-gray-400 text-sm">Sin datos para el período</p>;
  const max = rows[0]?.total ?? 1;
  return (
    <div className="divide-y">
      {rows.map(p => (
        <div key={p.name} className="px-5 py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-800 text-sm truncate">{p.name}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              {p.completed} completadas · {p.pending} pend. · {p.canceled} cancel. · {fmt(p.revenue)}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Bar value={p.total} max={max} color="indigo" />
            <span className="text-sm font-bold text-gray-700 w-5 text-right">{p.total}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ServiceTable({ rows }: { rows: ReturnType<typeof byServiceTable> }) {
  if (rows.length === 0) return <p className="px-5 py-8 text-center text-gray-400 text-sm">Sin datos para el período</p>;
  const max = rows[0]?.total ?? 1;
  return (
    <div className="divide-y">
      {rows.map(s => (
        <div key={s.name} className="px-5 py-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-800 text-sm truncate">{s.name}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              {s.completed} completadas · {s.pending} pend. · {s.canceled} cancel. · {fmt(s.revenue)}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Bar value={s.total} max={max} color="violet" />
            <span className="text-sm font-bold text-gray-700 w-5 text-right">{s.total}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProductTable({ rows, hideService }: { rows: ReturnType<typeof byProductTable>; hideService?: boolean }) {
  if (rows.length === 0) return <p className="px-5 py-8 text-center text-gray-400 text-sm">Sin datos para el período</p>;
  const max = rows[0]?.total ?? 1;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b">
          <tr>
            <th className="text-left px-5 py-3 font-medium text-gray-500">#</th>
            <th className="text-left px-3 py-3 font-medium text-gray-500">Producto</th>
            {!hideService && <th className="text-left px-3 py-3 font-medium text-gray-500 hidden sm:table-cell">Servicio</th>}
            <th className="text-right px-3 py-3 font-medium text-gray-500">Turnos</th>
            <th className="text-right px-5 py-3 font-medium text-gray-500">Ingreso</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((p, i) => (
            <tr key={p.name} className="hover:bg-gray-50">
              <td className="px-5 py-3 text-gray-400 font-medium">#{i + 1}</td>
              <td className="px-3 py-3 font-medium text-gray-800">{p.name}</td>
              {!hideService && <td className="px-3 py-3 text-gray-500 hidden sm:table-cell">{p.service}</td>}
              <td className="px-3 py-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  <Bar value={p.total} max={max} color="emerald" />
                  <span className="font-bold text-gray-700">{p.total}</span>
                </div>
              </td>
              <td className="px-5 py-3 text-right text-gray-600">{fmt(p.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border shadow-sm">
      <div className="px-5 py-4 border-b">
        <h3 className="font-semibold text-gray-800">{title}</h3>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

const periodLabel: Record<Period, string> = {
  this_week: 'Esta semana',
  this_month: 'Este mes',
  last_month: 'Mes anterior',
  custom: 'Personalizado',
};

export default function Reports() {
  const { currentBranch } = useBranch();
  const [period, setPeriod] = useState<Period>('this_month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(false);

  // drill-down filters
  const [filterService, setFilterService] = useState('');
  const [filterProfessional, setFilterProfessional] = useState('');

  const { from, to } = useMemo(
    () => periodRange(period, customFrom, customTo),
    [period, customFrom, customTo]
  );

  useEffect(() => {
    if (!from || !to || from > to) return;
    setLoading(true);
    adminApi.getBookings(currentBranch?.id)
      .then(setBookings)
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, [currentBranch, from, to]);

  // bookings in period (no BLOQUEADA)
  const periodBookings = useMemo(
    () => bookings.filter(b => b.bookingDate >= from && b.bookingDate <= to && b.status !== 'BLOQUEADA'),
    [bookings, from, to]
  );

  // unique values for dropdowns
  const services = useMemo(
    () => [...new Set(periodBookings.map(b => b.serviceCategoryName))].sort(),
    [periodBookings]
  );
  const professionals = useMemo(
    () => [...new Set(periodBookings.map(b => b.professionalName))].sort(),
    [periodBookings]
  );

  // filtered bookings (applying drill-down)
  const filtered = useMemo(() => {
    let r = periodBookings;
    if (filterService) r = r.filter(b => b.serviceCategoryName === filterService);
    if (filterProfessional) r = r.filter(b => b.professionalName === filterProfessional);
    return r;
  }, [periodBookings, filterService, filterProfessional]);

  const stats = useMemo(() => calcStats(filtered), [filtered]);

  const hasFilter = filterService || filterProfessional;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Reportes</h2>
          {currentBranch ? (
            <p className="text-sm text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
              <Building2 size={13} /> {currentBranch.name}
            </p>
          ) : (
            <p className="text-sm text-gray-400 mt-0.5 flex items-center gap-1">
              <Globe size={13} /> Todas las sucursales
            </p>
          )}
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          {(['this_week', 'this_month', 'last_month', 'custom'] as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                period === p
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {periodLabel[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Custom date range */}
      {period === 'custom' && (
        <div className="flex flex-wrap gap-3 mb-6 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Desde</label>
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Hasta</label>
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
      )}

      {/* Date range label */}
      {from && to && (
        <p className="text-xs text-gray-400 mb-4">
          Período: {new Date(from + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
          {' '} — {' '}
          {new Date(to + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      )}

      {/* Drill-down filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        {/* Service filter */}
        <div className="relative">
          <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-sm cursor-pointer transition-colors ${
            filterService ? 'border-violet-400 bg-violet-50 text-violet-700' : 'border-gray-300 bg-white text-gray-600'
          }`}>
            <Scissors size={14} className={filterService ? 'text-violet-500' : 'text-gray-400'} />
            <select
              value={filterService}
              onChange={e => setFilterService(e.target.value)}
              className="bg-transparent outline-none cursor-pointer pr-4 max-w-[180px]"
            >
              <option value="">Todos los servicios</option>
              {services.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <ChevronDown size={12} className="text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Professional filter */}
        <div className="relative">
          <div className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-sm cursor-pointer transition-colors ${
            filterProfessional ? 'border-indigo-400 bg-indigo-50 text-indigo-700' : 'border-gray-300 bg-white text-gray-600'
          }`}>
            <User size={14} className={filterProfessional ? 'text-indigo-500' : 'text-gray-400'} />
            <select
              value={filterProfessional}
              onChange={e => setFilterProfessional(e.target.value)}
              className="bg-transparent outline-none cursor-pointer pr-4 max-w-[180px]"
            >
              <option value="">Todos los profesionales</option>
              {professionals.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <ChevronDown size={12} className="text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Clear filters */}
        {hasFilter && (
          <button
            onClick={() => { setFilterService(''); setFilterProfessional(''); }}
            className="px-3 py-2 text-xs text-gray-400 hover:text-gray-600 underline"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Active filter context label */}
      {hasFilter && (
        <div className="flex flex-wrap gap-2 mb-4">
          {filterService && (
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-violet-100 text-violet-700 font-medium">
              <Scissors size={11} /> {filterService}
            </span>
          )}
          {filterProfessional && (
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 font-medium">
              <User size={11} /> {filterProfessional}
            </span>
          )}
        </div>
      )}

      {loading && <div className="text-center py-12 text-gray-400">Cargando datos...</div>}

      {!loading && (
        <>
          <SummaryCards stats={stats} />

          {/* No data */}
          {stats.total === 0 && (
            <div className="mt-2 text-center py-16 text-gray-400 bg-white rounded-xl border">
              <TrendingUp size={40} className="mx-auto mb-3 opacity-20" />
              <p className="text-sm">Sin reservas para el período seleccionado</p>
            </div>
          )}

          {stats.total > 0 && (() => {
            const profRows = byProfessionalTable(filtered);
            const servRows = byServiceTable(filtered);
            const prodRows = byProductTable(filtered);

            /* ── General: no filter ── */
            if (!filterService && !filterProfessional) {
              return (
                <>
                  <div className="grid lg:grid-cols-2 gap-6 mb-6">
                    <TableCard title="Por profesional">
                      <ProfessionalTable rows={profRows} />
                    </TableCard>
                    <TableCard title="Por categoría de servicio">
                      <ServiceTable rows={servRows} />
                    </TableCard>
                  </div>
                  {prodRows.length > 0 && (
                    <TableCard title="Top productos / tratamientos" subtitle="Excluyendo canceladas">
                      <ProductTable rows={prodRows} />
                    </TableCard>
                  )}
                </>
              );
            }

            /* ── Service filter only ── */
            if (filterService && !filterProfessional) {
              return (
                <>
                  <div className="grid lg:grid-cols-2 gap-6 mb-6">
                    <TableCard
                      title="Por profesional"
                      subtitle={`En el servicio: ${filterService}`}
                    >
                      <ProfessionalTable rows={profRows} />
                    </TableCard>
                    {prodRows.length > 0 && (
                      <TableCard
                        title="Por producto"
                        subtitle={`Del servicio: ${filterService} · excluyendo canceladas`}
                      >
                        <ProductTable rows={prodRows} hideService />
                      </TableCard>
                    )}
                  </div>
                </>
              );
            }

            /* ── Professional filter only ── */
            if (!filterService && filterProfessional) {
              return (
                <>
                  <div className="grid lg:grid-cols-2 gap-6 mb-6">
                    <TableCard
                      title="Por servicio"
                      subtitle={`Realizado por: ${filterProfessional}`}
                    >
                      <ServiceTable rows={servRows} />
                    </TableCard>
                    {prodRows.length > 0 && (
                      <TableCard
                        title="Por producto"
                        subtitle={`De: ${filterProfessional} · excluyendo canceladas`}
                      >
                        <ProductTable rows={prodRows} />
                      </TableCard>
                    )}
                  </div>
                </>
              );
            }

            /* ── Both filters ── */
            return (
              <>
                {prodRows.length > 0 ? (
                  <TableCard
                    title="Por producto"
                    subtitle={`${filterProfessional} · ${filterService} · excluyendo canceladas`}
                  >
                    <ProductTable rows={prodRows} hideService />
                  </TableCard>
                ) : (
                  <div className="bg-white rounded-xl border p-8 text-center text-gray-400 text-sm">
                    Sin productos registrados para esta combinación
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}
    </div>
  );
}
