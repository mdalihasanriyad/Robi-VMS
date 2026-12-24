import { NavLink, Outlet } from 'react-router-dom';
import { LogOut, LayoutDashboard, Building2, MapPinned, CalendarDays, Upload, Car, Clock, BookOpenCheck, Rows3, Users, Store, Network, FileSpreadsheet, History, ShieldCheck, UserCog, Settings } from 'lucide-react';
const icons = { '/': LayoutDashboard, '/dhaka': Building2, '/region': MapPinned, '/daily': CalendarDays, '/import': Upload, '/availability': Clock, '/bookings': BookOpenCheck, '/timeline': Rows3, '/vehicles': Car, '/drivers': Users, '/vendors': Store, '/departments': Network, '/reports': FileSpreadsheet, '/history': History, '/audit': ShieldCheck, '/users': UserCog, '/settings': Settings };
import { useAuth } from '../context/AuthContext.jsx';
export default function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex bg-mist text-navy">
      <aside className="bg-navy text-white md:w-60 p-4">
        <p className="font-bold text-lg border-l-4 border-brand pl-3 mb-6">Robi Transport</p>
        <nav className="space-y-1 text-sm">
          {[['/', 'Dashboard'], ['/dhaka', 'Dhaka'], ['/region', 'Region'], ['/daily', 'Daily Distribution'], ['/import', 'Excel Import'], ['/availability', 'Vehicle Availability'], ['/bookings', 'Booking Management'], ['/timeline', 'Schedule Timeline'], ['/vehicles', 'Vehicle Master'], ['/drivers', 'Driver Management'], ['/vendors', 'Vendor Management'], ['/departments', 'Department Management'], ['/reports', 'Monthly Reports'], ['/history', 'Import History'], ['/audit', 'Audit History'], ...(['SUPER_ADMIN', 'ADMIN'].includes(user.role) ? [['/users', 'User Management']] : []), ['/settings', 'Settings']].map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/10 ${isActive ? 'bg-brand' : ''}`}>{(() => { const Icon = icons[to]; return <Icon size={16} />; })()}{label}</NavLink>)}
        </nav>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b px-6 py-3 flex justify-end items-center gap-4 text-sm">
          <span>{user.name} ({user.role.replaceAll('_', ' ').toLowerCase()})</span>
          <button onClick={() => logout().catch(() => alert('Sign out failed. Try again.'))} className="flex items-center gap-1 text-brand"><LogOut size={16} />Sign out</button>
        </header>
        <main className="p-6"><Outlet /></main>
      </div>
    </div>
  );
}
