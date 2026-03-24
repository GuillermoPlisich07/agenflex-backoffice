import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { useBranch } from '../../store/BranchContext';
import {
  LayoutDashboard, Users, Scissors, Package, Calendar,
  Clock, LogOut, Menu, X, User, Palette, ShoppingBag, Building2, ChevronDown, Images, UserCheck, BarChart2
} from 'lucide-react';
import { useState } from 'react';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['ADMIN', 'RECEPCIONISTA', 'PROFESIONAL'] },
  { to: '/bookings', icon: Calendar, label: 'Reservas', roles: ['ADMIN', 'RECEPCIONISTA', 'PROFESIONAL'] },
  { to: '/schedules', icon: Clock, label: 'Horarios', roles: ['ADMIN', 'RECEPCIONISTA', 'PROFESIONAL'] },
  { to: '/users', icon: Users, label: 'Usuarios', roles: ['ADMIN'] },
  { to: '/services', icon: Scissors, label: 'Servicios', roles: ['ADMIN'] },
  { to: '/products', icon: Package, label: 'Productos', roles: ['ADMIN'] },
  { to: '/clients', icon: UserCheck, label: 'Clientes', roles: ['ADMIN', 'RECEPCIONISTA'] },
  { to: '/reports', icon: BarChart2, label: 'Reportes', roles: ['ADMIN'] },
  { to: '/merch', icon: ShoppingBag, label: 'Merchandising', roles: ['ADMIN'] },
  { to: '/gallery', icon: Images, label: 'Galería', roles: ['ADMIN'] },
  { to: '/branding', icon: Palette, label: 'Personalización', roles: ['ADMIN'] },
  { to: '/branches', icon: Building2, label: 'Sucursales', roles: ['ADMIN'] },
];

export default function Layout() {
  const { user, logout, hasRole, isAdmin } = useAuth();
  const { branches, currentBranch, setCurrentBranch } = useBranch();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const visibleItems = NAV_ITEMS.filter(item => item.roles.some(r => hasRole(r)));

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-gray-900 text-white transform transition-transform lg:translate-x-0 lg:static lg:inset-auto ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-700">
          <span className="text-xl font-bold">Agenda</span>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        <nav className="mt-4 px-2 space-y-1">
          {visibleItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center">
              <User size={16} />
            </div>
            <div className="truncate">
              <p className="text-sm font-medium truncate">{user?.firstName} {user?.lastName}</p>
              <p className="text-xs text-gray-400 truncate">{user?.roles?.join(', ')}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white w-full">
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="bg-white border-b h-16 flex items-center px-4 sticky top-0 z-10 gap-4">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-600 hover:text-gray-900">
            <Menu size={24} />
          </button>
          <h1 className="text-lg font-semibold text-gray-800 flex-1">Backoffice</h1>

          {/* Branch selector — solo para ADMIN y si hay más de una sucursal */}
          {isAdmin && branches.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setBranchMenuOpen(o => !o)}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 border rounded-lg px-3 py-1.5 hover:bg-gray-50 transition-colors"
              >
                <Building2 size={15} className="text-indigo-500" />
                <span className="max-w-[140px] truncate">
                  {currentBranch ? currentBranch.name : 'Todas las sucursales'}
                </span>
                <ChevronDown size={14} />
              </button>
              {branchMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setBranchMenuOpen(false)} />
                  <div className="absolute right-0 mt-1 w-52 bg-white rounded-xl shadow-lg border z-20 py-1 overflow-hidden">
                    <button
                      onClick={() => { setCurrentBranch(null); setBranchMenuOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${!currentBranch ? 'font-semibold text-indigo-600' : 'text-gray-700'}`}
                    >
                      Todas las sucursales
                    </button>
                    {branches.map(b => (
                      <button
                        key={b.id}
                        onClick={() => { setCurrentBranch(b); setBranchMenuOpen(false); }}
                        className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${currentBranch?.id === b.id ? 'font-semibold text-indigo-600' : 'text-gray-700'}`}
                      >
                        {b.name}
                        {!b.active && <span className="text-xs text-gray-400">(inactiva)</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
