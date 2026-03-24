import { useEffect, useState, useMemo } from 'react';
import { toast } from 'react-toastify';
import { Search, User, Phone, Star, ChevronRight, X, TrendingUp } from 'lucide-react';
import { clientsApi } from '../../api/client';
import type { ClientSummaryResponse, ClientDetailResponse, BookingResponse } from '../../api/types';
import { StatusBadge } from '../dashboard/Dashboard';

export default function Clients() {
  const [clients, setClients] = useState<ClientSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<ClientDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    clientsApi.getAll()
      .then(setClients)
      .catch(() => toast.error('Error al cargar los clientes'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return clients;
    return clients.filter(c =>
      c.phone.includes(q) ||
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const openDetail = async (phone: string) => {
    setLoadingDetail(true);
    try {
      setDetail(await clientsApi.getDetail(phone));
    } catch { toast.error('Error al cargar el detalle'); }
    setLoadingDetail(false);
  };

  const fmt = (n: number) =>
    new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(n);

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400">Cargando...</div>;

  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-6">

      {/* ─── Lista de clientes ─── */}
      <div className={`flex flex-col ${detail ? 'hidden lg:flex lg:w-1/2' : 'w-full'}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Clientes</h1>
            <p className="text-sm text-gray-500 mt-0.5">{clients.length} clientes únicos</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full pl-9 pr-4 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-200"
            placeholder="Buscar por nombre o teléfono..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border overflow-hidden flex-1">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400 text-sm">Sin resultados</div>
          ) : (
            <div className="divide-y overflow-auto">
              {filtered.map(c => (
                <button
                  key={c.phone}
                  onClick={() => openDetail(c.phone)}
                  className={`w-full flex items-center px-4 py-3 hover:bg-gray-50 transition-colors text-left gap-3 ${detail?.phone === c.phone ? 'bg-indigo-50' : ''}`}
                >
                  <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                    <User size={16} className="text-indigo-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm">{c.firstName} {c.lastName}</p>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Phone size={11} /> {c.phone}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-gray-700">{c.totalBookings} visitas</p>
                    {c.lastVisit && (
                      <p className="text-xs text-gray-400">{new Date(c.lastVisit).toLocaleDateString('es-UY')}</p>
                    )}
                  </div>
                  <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─── Panel de detalle ─── */}
      {(detail || loadingDetail) && (
        <div className="flex-1 min-w-0 flex flex-col bg-white rounded-xl border overflow-hidden lg:max-h-[calc(100vh-8rem)]">
          {loadingDetail ? (
            <div className="flex items-center justify-center h-64 text-gray-400">Cargando...</div>
          ) : detail && (
            <>
              {/* Header del cliente */}
              <div className="p-5 border-b flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                  <User size={22} className="text-indigo-500" />
                </div>
                <div className="flex-1">
                  <h2 className="text-lg font-bold text-gray-900">{detail.firstName} {detail.lastName}</h2>
                  <p className="text-sm text-gray-500 flex items-center gap-1"><Phone size={13} /> {detail.phone}</p>
                </div>
                <button onClick={() => setDetail(null)} className="text-gray-400 hover:text-gray-600 lg:hidden">
                  <X size={20} />
                </button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 divide-x border-b">
                <StatMini label="Visitas" value={String(detail.totalBookings)} />
                <StatMini label="Completadas" value={String(detail.completedBookings)} />
                <StatMini label="Gastado" value={fmt(detail.totalSpent)} small />
              </div>

              {detail.favoriteService && (
                <div className="px-5 py-3 border-b flex items-center gap-2 text-sm text-gray-600 bg-amber-50">
                  <Star size={14} className="text-amber-500" />
                  Servicio favorito: <strong>{detail.favoriteService}</strong>
                </div>
              )}

              {/* Historial de reservas */}
              <div className="flex-1 overflow-auto">
                <div className="px-5 py-3 flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b bg-gray-50">
                  <TrendingUp size={13} />
                  Historial de reservas
                </div>
                <div className="divide-y">
                  {detail.bookings.map(b => (
                    <BookingRow key={b.id} booking={b} />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StatMini({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="p-3 sm:p-4 text-center">
      <p className={`font-bold text-gray-900 ${small ? 'text-sm sm:text-lg' : 'text-base sm:text-lg'}`}>{value}</p>
      <p className="text-xs text-gray-400">{label}</p>
    </div>
  );
}

function BookingRow({ booking: b }: { booking: BookingResponse }) {
  return (
    <div className="px-5 py-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">
          {new Date(b.bookingDate).toLocaleDateString('es-UY')} · {b.startTime.slice(0, 5)}
        </p>
        <p className="text-xs text-gray-500 truncate">{b.serviceCategoryName} — {b.productName}</p>
        <p className="text-xs text-gray-400">{b.professionalName}</p>
      </div>
      <div className="text-right flex-shrink-0">
        <StatusBadge status={b.status} />
        <p className="text-xs text-gray-400 mt-1">${Number(b.price).toLocaleString('es-UY')}</p>
      </div>
    </div>
  );
}
