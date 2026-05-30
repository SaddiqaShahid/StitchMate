import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { DesignProvider } from "@/contexts/DesignContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SupabaseConfigWarning } from "@/components/SupabaseConfigWarning";
import { TestRender } from "@/components/TestRender";
import { Component, ErrorInfo, ReactNode } from "react";
import { hasChosenLanguage } from "@/contexts/LanguageContext";

// Pages
import LandingPage from "./pages/LandingPage";
import LanguageSelectPage from "./pages/LanguageSelectPage";
import NotFound from "./pages/NotFound";

// Auth Pages
import SignInPage from "./pages/auth/SignInPage";
import SignUpPage from "./pages/auth/SignUpPage";
import TailorApplyPage from "./pages/auth/TailorApplyPage";
import TailorIntroPage from "./pages/auth/TailorIntroPage";
import TailorRegisterPage from "./pages/auth/TailorRegisterPage";
import TailorOTPPage from "./pages/auth/TailorOTPPage";
import TailorShopSetupPage from "./pages/auth/TailorShopSetupPage";
import AdminLoginPage from "./pages/auth/AdminLoginPage";
import OAuthCallback from "./pages/auth/OAuthCallback";

// User Dashboard
import UserLayout from "./layouts/UserLayout";
import UserDashboard from "./pages/user/UserDashboard";
import FabricToDesignStudio from "./pages/user/FabricToDesignStudio";
import FabricUploadPage from "./pages/user/FabricUploadPage";
import FeasibilityResultPage from "./pages/user/FeasibilityResultPage";
import VirtualTryOn from "./pages/user/VirtualTryOn";
import AccessoriesMarketplace from "./pages/user/AccessoriesMarketplace";
import MyOrders from "./pages/user/MyOrders";
import ChatbotAssistant from "./pages/user/ChatbotAssistant";
import UserProfile from "./pages/user/UserProfile";
import MarketplaceBidding from "./pages/user/MarketplaceBidding";
import OrderDecisionPage from "./pages/user/OrderDecisionPage";
import CheckoutPage from "./pages/user/CheckoutPage";
import BookingPage from "./pages/user/BookingPage";
import OrderWorkspace from "./pages/user/OrderWorkspace";
import PrivateTryOnGallery from "./pages/user/PrivateTryOnGallery";

// Tailor Dashboard
import TailorLayout from "./layouts/TailorLayout";
import TailorDashboard from "./pages/tailor/TailorDashboard";
import TailorProfile from "./pages/tailor/TailorProfile";
import TailorOrders from "./pages/tailor/TailorOrders";
import TailorBidding from "./pages/tailor/TailorBidding";
import TailorDelivery from "./pages/tailor/TailorDelivery";
import TailorEarnings from "./pages/tailor/TailorEarnings";

// Admin Dashboard
import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";

const queryClient = new QueryClient();

function RedirectToDashboardFeasibilityResult() {
  const { search } = useLocation();
  return <Navigate to={`/dashboard/feasibility-result${search}`} replace />;
}

function RequireLanguageSelection({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!hasChosenLanguage()) {
    return (
      <Navigate
        to="/language-select"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }
  return <>{children}</>;
}

// Error Boundary Component
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', fontFamily: 'system-ui', color: '#333' }}>
          <h1>Something went wrong</h1>
          <p>{this.state.error?.message}</p>
          <button onClick={() => window.location.reload()}>Reload Page</button>
          <pre style={{ marginTop: '20px', padding: '10px', background: '#f5f5f5', overflow: 'auto' }}>
            {this.state.error?.stack}
          </pre>
        </div>
      );
    }

    return this.props.children;
  }
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthProvider>
          <DesignProvider>
            <TooltipProvider>
              <TestRender />
              <SupabaseConfigWarning />
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <Routes>
                  {/* Opens language modal on landing (see LandingPage) */}
                  <Route path="/language-select" element={<LanguageSelectPage />} />

                  <Route path="/" element={<LandingPage />} />

                  <Route path="/user-dashboard/fabric-upload" element={<Navigate to="/dashboard/fabric-upload" replace />} />
                  <Route path="/design-studio" element={<Navigate to="/dashboard/studio" replace />} />
                  <Route path="/feasibility-result" element={<RedirectToDashboardFeasibilityResult />} />

                {/* Auth Routes */}
                <Route path="/auth" element={<SignInPage />} />
                <Route path="/auth/callback" element={<OAuthCallback />} />
                <Route path="/signup" element={<SignUpPage />} />
                <Route path="/sign-up" element={<Navigate to="/signup" replace />} />

                {/* Tailor Onboarding Flow */}
                <Route path="/tailor-intro" element={<TailorIntroPage />} />
                <Route path="/tailor-register" element={<TailorRegisterPage />} />
                <Route path="/tailor-otp" element={<TailorOTPPage />} />
                <Route path="/tailor-shop-setup" element={<TailorShopSetupPage />} />

                {/* Legacy route — redirect to new intro */}
                <Route path="/tailor-apply" element={<TailorIntroPage />} />

                <Route path="/auth/admin" element={<AdminLoginPage />} />
                
                {/* User Dashboard Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <RequireLanguageSelection>
                      <UserLayout />
                    </RequireLanguageSelection>
                  }
                >
                  <Route index element={<UserDashboard />} />
                  <Route path="fabric-upload" element={<FabricUploadPage />} />
                  <Route path="studio" element={<FabricToDesignStudio />} />
                  <Route path="feasibility-result" element={<FeasibilityResultPage />} />
                  <Route path="tryon" element={<VirtualTryOn />} />
                  <Route path="tryon-gallery" element={<PrivateTryOnGallery />} />
                  <Route path="marketplace" element={<AccessoriesMarketplace />} />
                  <Route path="order-workspace" element={<OrderWorkspace />} />
                  <Route path="orders" element={<MyOrders />} />
                  <Route path="chatbot" element={<ChatbotAssistant />} />
                  <Route path="profile" element={<UserProfile />} />
                  <Route path="bidding" element={<MarketplaceBidding />} />
                  <Route path="order-decision" element={<OrderDecisionPage />} />
                  <Route path="checkout" element={<CheckoutPage />} />
                  <Route path="booking" element={<BookingPage />} />
                </Route>

                <Route path="/tailor-dashboard" element={<Navigate to="/tailor" replace />} />

                {/* Tailor Dashboard Routes */}
                <Route
                  path="/tailor"
                  element={
                    <RequireLanguageSelection>
                      <TailorLayout />
                    </RequireLanguageSelection>
                  }
                >
                  <Route index element={<TailorDashboard />} />
                  <Route path="profile" element={<TailorProfile />} />
                  <Route path="orders" element={<TailorOrders />} />
                  <Route path="bidding" element={<TailorBidding />} />
                  <Route path="delivery" element={<TailorDelivery />} />
                  <Route path="earnings" element={<TailorEarnings />} />
                </Route>

                {/* Admin Dashboard Routes */}
                <Route
                  path="/admin"
                  element={
                    <RequireLanguageSelection>
                      <AdminLayout />
                    </RequireLanguageSelection>
                  }
                >
                  <Route index element={<AdminDashboard />} />
                </Route>

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </TooltipProvider>
          </DesignProvider>
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
