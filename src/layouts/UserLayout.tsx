import React from 'react';
import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { 
  Shirt, ShoppingBag, Package,
  LogOut, User, Menu, X, Home, MessageCircle, Wand2, Layers, Sparkles, ChevronDown, Power
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ChatWidget } from '@/components/chatbot/ChatWidget';
import { useTranslation } from '@/hooks/useTranslation';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { WorkflowProvider } from '@/contexts/WorkflowContext';
import { ProjectProvider } from '@/contexts/ProjectContext';

/**
 * UserLayout - Dashboard layout for regular users
 * Features animated sidebar with navigation
 */
const UserLayout: React.FC = () => {
  const { role, isAuthenticated, isLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#8B1538]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#FFD700]"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  if (role === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#8B1538]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#FFD700]" />
      </div>
    );
  }

  if (role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  if (role === 'tailor') {
    return <Navigate to="/tailor" replace />;
  }

  return (
    <WorkflowProvider>
      <ProjectProvider>
        <UserLayoutInner sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      </ProjectProvider>
    </WorkflowProvider>
  );
};

// ── Inner layout (has access to WorkflowContext) ────────────────────────────

const DESIGN_GENERATION_ITEMS = [
  { path: '/dashboard/fabric-upload', label: 'Smart Fabric Upload', icon: Layers },
  { path: '/dashboard/studio', label: 'Design Studio', icon: Wand2 },
  { path: '/dashboard/marketplace', label: 'Accessories Overlay', icon: Sparkles },
];

interface InnerProps {
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
}

const UserLayoutInner: React.FC<InnerProps> = ({ sidebarOpen, setSidebarOpen }) => {
  const { user, profile, logout } = useAuth();
  const location = useLocation();
  const t = useTranslation();
  const [timeLabel, setTimeLabel] = React.useState(
    () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [designGenOpen, setDesignGenOpen] = React.useState(true);
  const isDesignGenerationPath = DESIGN_GENERATION_ITEMS.some((item) => item.path === location.pathname);

  React.useEffect(() => {
    if (isDesignGenerationPath) setDesignGenOpen(true);
  }, [isDesignGenerationPath]);

  React.useEffect(() => {
    const tick = () => setTimeLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-[#8B1538] flex">
      <aside
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-[#6B0F2D] to-[#5A0A1F] border-r border-[#FFD700]/20 transition-all duration-300 shadow-2xl",
          sidebarOpen ? "w-64" : "w-20"
        )}
      >
        {/* Logo row */}
        <div className="h-24 px-3 py-2 border-b border-[#FFD700]/20">
          <div
            className="h-full flex items-center justify-between px-3 rounded-xl border border-[#FFD700]/35 bg-gradient-to-br from-[#8A1A3D] via-[#6A1230] to-[#4A091B] transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0"
            style={{
              boxShadow: '0 10px 0 #3A0715, 0 16px 24px rgba(0,0,0,0.36), 0 0 22px rgba(212,160,23,0.2), inset 0 1px 0 rgba(255,255,255,0.2)',
            }}
          >
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#C41E3A] to-[#FFD700] flex items-center justify-center shadow-lg hover:scale-110 transition-transform duration-300">
              <img
                src="/images/stitchmate-logo.png"
                alt="StitchMate logo"
                className="w-14 h-14 object-contain rounded-md"
              />
            </div>
            {sidebarOpen && (
              <span className="font-bold text-[1.45rem] text-[#FFD700] tracking-wide leading-none animate-slide-in-right">StitchMate</span>
            )}
          </Link>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-[#8B1538]/50 transition-colors text-[#FFD700]"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          </div>
        </div>

        <nav className="flex-1 p-3 overflow-y-auto space-y-1">

          {/* ── Dashboard (top-level, always visible) ── */}
          <Link
            to="/dashboard"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <Home className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">Dashboard</span>}
          </Link>

          <div className="my-2 border-t border-[#FFD700]/10" />

          {/* ── Design Generation parent (expandable) ── */}
          <button
            type="button"
            onClick={() => setDesignGenOpen((prev) => !prev)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              isDesignGenerationPath
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:border hover:border-[#FFD700]/20"
            )}
          >
            <Wand2 className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && (
              <>
                <span className="font-medium text-sm flex-1 text-left">Design Generation</span>
                <ChevronDown className={cn("w-4 h-4 transition-transform", designGenOpen && "rotate-180")} />
              </>
            )}
          </button>

          {designGenOpen && DESIGN_GENERATION_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "ml-2 flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
                  isActive
                    ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                    : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {sidebarOpen && <span className="font-medium text-sm">{item.label}</span>}
              </Link>
            );
          })}

          {/* ── Standalone key actions ── */}
          <Link
            to="/dashboard/tryon"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/tryon'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <Shirt className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-sm">Virtual Try-On</span>
                <span className="text-[9px] font-semibold px-1 py-0.5 rounded bg-[#FFD700]/20 text-[#FFD700]/80 shrink-0">OPT</span>
              </div>
            )}
          </Link>
          <Link
            to="/dashboard/chatbot"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/chatbot'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <MessageCircle className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">AI Assistance</span>}
          </Link>
          <Link
            to="/dashboard/order-workspace?mode=manual"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/order-workspace'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <ShoppingBag className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">Order Workspace</span>}
          </Link>
          <Link
            to="/dashboard/bidding"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/bidding'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <Package className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">Marketplace</span>}
          </Link>

          <div className="my-3 border-t border-[#FFD700]/10" />
          <Link
            to="/dashboard/orders"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/orders'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <Package className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">My Orders</span>}
          </Link>
          <Link
            to="/dashboard/profile"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
              location.pathname === '/dashboard/profile'
                ? "bg-gradient-to-r from-[#C41E3A] to-[#A31D45] text-white shadow-lg shadow-[#FFD700]/20 border border-[#FFD700]/30"
                : "text-[#FFD700]/80 hover:bg-[#8B1538]/50 hover:text-[#FFD700] hover:translate-x-1 hover:border hover:border-[#FFD700]/20"
            )}
          >
            <User className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span className="font-medium text-sm">Profile</span>}
          </Link>
        </nav>

        <div
          className="p-4 border-t border-[#FFD700]/20"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.08))',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
          }}
        >
          <div
            className={cn("relative flex items-center gap-3 p-3 rounded-xl border border-[#FFD700]/35 bg-gradient-to-br from-[#8A1A3D] via-[#6A1230] to-[#4A091B] transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0", !sidebarOpen && "justify-center")}
            style={{
              boxShadow: '0 10px 0 #3A0715, 0 16px 24px rgba(0,0,0,0.36), 0 0 22px rgba(212,160,23,0.2), inset 0 1px 0 rgba(255,255,255,0.2)',
            }}
          >
            <div className="pointer-events-none absolute inset-x-2 top-1 h-3 rounded-full bg-white/15 blur-sm" />
            <div className="relative w-11 h-11 rounded-full bg-gradient-to-br from-[#D4A017] to-[#A31D45] p-[2px]">
              <div className="w-full h-full rounded-full bg-[#5A0A1F] flex items-center justify-center">
                <User className="w-5 h-5 text-[#FFD700]" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-lime-400 border border-[#5A0A1F] animate-pulse" />
            </div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#FFE8A3] truncate">{profile?.full_name || user?.email?.split('@')[0]}</p>
                <div className="mt-1 flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4A017] text-[#5A0A1F] font-bold">Online</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-[#FFD700] border border-[#FFD700]/30">{timeLabel}</span>
                </div>
              </div>
            )}
            {sidebarOpen && (
              <button
                type="button"
                onClick={logout}
                className="ml-auto w-8 h-8 rounded-full bg-white/10 hover:bg-red-500/20 border border-[#FFD700]/30 flex items-center justify-center transition-colors"
                style={{ boxShadow: '0 4px 10px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)' }}
                title="Sign out"
              >
                <Power className="w-4 h-4 text-[#FFD700]" />
              </button>
            )}
          </div>
          {sidebarOpen && (
            <div
              className="mt-3 mb-1 p-2 rounded-xl border border-[#FFD700]/30 bg-gradient-to-br from-[#7A1233]/75 to-[#4A091B]/75 transition-all duration-300 hover:-translate-y-0.5"
              style={{ boxShadow: '0 8px 16px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.08)' }}
            >
              <LanguageSwitcher variant="full" className="justify-center" />
            </div>
          )}
          {!sidebarOpen && (
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="mt-2 w-full justify-center text-[#FF6666] hover:text-[#FF4444] hover:bg-[#FF4444]/10 border border-[#FF6666]/30"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="p-6 lg:p-8">
          <Outlet />
        </div>
      </main>

      {/* Floating Chat Widget - hidden on chatbot page */}
      {location.pathname !== '/dashboard/chatbot' && <ChatWidget />}
    </div>
  );
};

export default UserLayout;
