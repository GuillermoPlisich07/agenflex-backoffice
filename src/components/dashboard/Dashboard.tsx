import { useEffect, useState } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useBranch } from '../../store/BranchContext';
import { adminApi, professionalApi, dashboardApi } from '../../api/client';
import type { BookingResponse, DashboardStatsResponse } from '../../api/types';
import { Calendar, Clock, TrendingUp, DollarSign, Award, Building2 } from 'lucide-react';

export default function Dashboard() {
  const { user, isAdmin, isRecepcionista } = useAuth();
  const { currentBranch } = useBranch();
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [currentBranch]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isAdmin || isRecepcionista) {
        const [b, s] = await Promise.all([
          adminApi.getBookings(currentBranch?.id),
          dashboardApi.getStats(currentBranch?.id),
        ]);
        setBookings(b);
        setStats(s);
      } else {
        const b = await professionalApi.getMyBookings();
        setBookings(b);
      }
    } catch { /* ignore */ }
    setLoading(false);
  };

  const today = new Date().toISOString().split('T')[0];
  const todayBookings = bookings.filter(b => b.bookingDate === today);

  if (loading) return <div className="text-center py-12 text-gray-500">Cargando...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Hola, {user?.firstName}!</h2>
        {(isAdmin || isRecepcionista) && (
          currentBranch ? (
            <p className="text-sm text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
              <Building2 size={13} /> {currentBranch.name}
            </p>
          ) : (
            <p className="text-sm text-amber-600 mt-0.5">
              Mostrando todas las sucursales — seleccioná una en el selector superior para filtrar
            </p>
          )
        )}
      </div>

      {/* ── Métricas principales (solo admin/recepcionista) ── */}
      {stats && (
        <>
          {/* Reservas por período */}
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Reservas activas</h3>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <MetricCard label="Hoy" value={stats.bookingsToday} icon={Calendar} color="indigo" />
              <MetricCard label="Esta semana" value={stats.bookingsThisWeek} icon={TrendingUp} color="blue" />
              <MetricCard label="Este mes" value={stats.bookingsThisMonth} icon={Award} color="purple" />
            </div>
          </div>

          {/* Ingresos estimados */}
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Ingresos estimados</h3>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <IncomeCard label="Hoy" value={stats.incomeToday} />
              <IncomeCard label="Esta semana" value={stats.incomeThisWeek} />
              <IncomeCard label="Este mes" value={stats.incomeThisMonth} />
            </div>
          </div>

          {/* Estado de reservas + Top rankings */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Estado de reservas */}
            <div className="bg-white rounded-xl border p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">Estado de reservas</h3>
              <div className="space-y-2">
                {Object.entries(stats.bookingsByStatus).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="font-semibold text-gray-800">{count}</span>
                  </div>
                ))}
                {Object.keys(stats.bookingsByStatus).length === 0 && (
                  <p className="text-sm text-gray-400">Sin reservas</p>
                )}
              </div>
            </div>

            {/* Top servicios */}
            <div className="bg-white rounded-xl border p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">Top servicios</h3>
              <div className="space-y-2">
                {stats.topServices.length === 0 ? (
                  <p className="text-sm text-gray-400">Sin datos</p>
                ) : stats.topServices.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-3">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-xs font-bold flex items-center justify-center flex-shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-sm text-gray-700 flex-1 truncate">{s.name}</span>
                    <span className="text-sm font-semibold text-gray-800">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top profesionales */}
            <div className="bg-white rounded-xl border p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">Top profesionales</h3>
              <div className="space-y-2">
                {stats.topProfessionals.length === 0 ? (
                  <p className="text-sm text-gray-400">Sin datos</p>
                ) : stats.topProfessionals.map((p, i) => (
                  <div key={p.name} className="flex items-center gap-3">
                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 text-xs font-bold flex items-center justify-center flex-shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-sm text-gray-700 flex-1 truncate">{p.name}</span>
                    <span className="text-sm font-semibold text-gray-800">{p.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Reservas del día ── */}
      <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Clock size={20} className="text-indigo-500" />
          Reservas de hoy ({todayBookings.length})
        </h3>
        {todayBookings.length === 0 ? (
          <p className="text-gray-500 text-sm">No hay reservas para hoy</p>
        ) : (
          <div className="divide-y">
            {todayBookings.map(b => (
              <div key={b.id} className="py-3 flex items-start sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 text-sm sm:text-base">
                    {b.startTime.slice(0, 5)} - {b.endTime.slice(0, 5)}
                  </p>
                  <p className="text-sm text-gray-500 truncate">
                    {b.clientFirstName} {b.clientLastName} &middot; {b.productName}
                  </p>
                  {(isAdmin || isRecepcionista) && (
                    <p className="text-xs text-gray-400">{b.professionalName}</p>
                  )}
                </div>
                <div className="flex-shrink-0"><StatusBadge status={b.status} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-componentes ──

function MetricCard({ label, value, icon: Icon, color }: {
  label: string; value: number; icon: any; color: 'indigo' | 'blue' | 'purple';
}) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    purple: 'bg-purple-50 text-purple-700 border-purple-100',
  };
  const iconColors = { indigo: 'text-indigo-400', blue: 'text-blue-400', purple: 'text-purple-400' };
  return (
    <div className={`rounded-xl border p-3 sm:p-4 ${colors[color]}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xl sm:text-3xl font-bold">{value}</p>
          <p className="text-xs sm:text-sm opacity-80 mt-0.5 leading-tight">{label}</p>
        </div>
        <Icon size={18} className={`${iconColors[color]} hidden xs:block sm:block`} />
      </div>
    </div>
  );
}

function IncomeCard({ label, value }: { label: string; value: number }) {
  const formatted = new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(value);
  return (
    <div className="bg-white rounded-xl border p-3 sm:p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-base sm:text-xl font-bold text-gray-900 leading-tight">{formatted}</p>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{label}</p>
        </div>
        <DollarSign size={16} className="text-green-400 mt-0.5 hidden sm:block" />
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDIENTE: 'bg-yellow-100 text-yellow-800',
    CONFIRMADA: 'bg-blue-100 text-blue-800',
    COMPLETADA: 'bg-green-100 text-green-800',
    CANCELADA: 'bg-red-100 text-red-800',
    REAGENDADA: 'bg-purple-100 text-purple-800',
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
      {status}
    </span>
  );
}
