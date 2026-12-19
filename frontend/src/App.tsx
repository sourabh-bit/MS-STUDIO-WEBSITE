import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import LoginModal from "@/components/auth/LoginModal";
import DevToolbar from "@/components/auth/DevToolbar";
import StagingBanner from "@/components/StagingBanner";
import Layout from "./pages/Layout";
import NewHome from "./newsite/NewHome";
import NewOnlineClass from "./newsite/NewOnlineClass";
import NewOfflineClass from "./newsite/NewOfflineClass";
import Portfolio from "./pages/Portfolio";
import Testimonials from "./pages/Testimonials";
import NotFound from "./pages/NotFound";
import TermsAndConditions from "./pages/TermsAndConditions";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Classes from "./pages/Classes";   // ⭐ ADDED IMPORT
import RefundAndCancellationPolicy from "./pages/RefundAndCancellationPolicy";
import ScrollToTop from "./components/ScrollToTop";
import MasterclassCheckout from "./pages/MasterclassCheckout";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailure from "./pages/PaymentFailure";
import PaymentPending from "./pages/PaymentPending";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />

      <BrowserRouter>
      <AuthProvider>
      <LoginModal />
      <DevToolbar />
      <StagingBanner />

  <ScrollToTop />

  <Routes>
    {/* New home and class pages bring their own header and footer */}
    <Route path="/" element={<NewHome />} />
    <Route path="/online-class" element={<NewOnlineClass />} />
    <Route path="/offline-class" element={<NewOfflineClass />} />
    {/* About and Contact are sections of the new home page now */}
    <Route path="/about" element={<Navigate to="/#about" replace />} />
    <Route path="/contact" element={<Navigate to="/#contact" replace />} />

    <Route element={<Layout />}>
      <Route path="/portfolio" element={<Portfolio />} />
      <Route path="/testimonials" element={<Testimonials />} />
      <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/refund-and-cancellation-policy" element={<RefundAndCancellationPolicy />} />
      <Route path="/classes" element={<Classes />} />
      <Route path="/classes/undefined" element={<Navigate to="/classes" replace />} />
      <Route path="/classes/checkout" element={<MasterclassCheckout />} />
      <Route path="/success" element={<PaymentSuccess />} />
      <Route path="/failure" element={<PaymentFailure />} />
      <Route path="/payment/pending" element={<PaymentPending />} />
    </Route>

    <Route path="*" element={<NotFound />} />
  </Routes>

      </AuthProvider>
</BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

