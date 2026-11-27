import { lazy, Suspense, useEffect, useState } from "react";
import { GestaoSkin, TempoSkin, IdeiasSkin, ConfigSkin } from "@/components/ui/skin-novo";
import { PermissionGuard } from "@/components/auth/PermissionGuard";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { GlobalModalProvider } from "@/contexts/GlobalModalContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import { AppLayout } from "@/components/layout/AppLayout";

const Index = lazy(() => import("./pages/Index"));
// Home V2 em preview: convive com a Home atual ate ser aprovada.
const HomePageV2 = lazy(() => import("./pages/HomePage"));
const ActivityPage = lazy(() => import("./pages/ActivityPage"));
const MonitorPage = lazy(() => import("./pages/MonitorPage"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const NewWorkspace = lazy(() => import("./pages/NewWorkspace"));
const SpacePage = lazy(() => import("./pages/SpacePage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const TasksPage = lazy(() => import("./pages/TasksPage"));
const TimePage = lazy(() => import("./pages/TimePage"));
const CoordinationPage = lazy(() => import("./pages/CoordinationPage"));
const AgendaPage = lazy(() => import("./pages/AgendaPage"));
const FinancialPage = lazy(() => import("./pages/FinancialPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const IntegrationsPage = lazy(() => import("./pages/IntegrationsPage"));
// Dashboard novo em rota paralela enquanto o antigo segue servindo o time.
const DashboardV2 = lazy(() => import("./pages/DashboardV2"));
const GamificationPage = lazy(() => import("./pages/GamificationPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const PeopleAnalyticsPage = lazy(() => import("./pages/PeopleAnalyticsPage"));
const ClientsPage = lazy(() => import("./pages/ClientsPage"));
const PluggyOAuthCallback = lazy(() => import("./pages/PluggyOAuthCallback"));
const AcceptInvitePage = lazy(() => import("./pages/AcceptInvitePage"));
const FirstAccessPage = lazy(() => import("./pages/FirstAccessPage"));
const PlatformAdminPage = lazy(() => import("./pages/PlatformAdminPage"));
const SecurityAuditPage = lazy(() => import("./pages/SecurityAuditPage"));
const MarketingPage = lazy(() => import("./pages/MarketingPage"));
const OAuthBridgePage = lazy(() => import("./pages/OAuthBridgePage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const DataDeletionPage = lazy(() => import("./pages/DataDeletionPage"));
const TermsOfServicePage = lazy(() => import("./pages/TermsOfServicePage"));
const BirthdaysPage = lazy(() => import("./pages/BirthdaysPage"));
const CompleteProfilePage = lazy(() => import("./pages/CompleteProfilePage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const IdeasBankPage = lazy(() => import("./pages/IdeasBankPage"));
const PublicBoardPage = lazy(() => import("./pages/PublicBoardPage"));
const PublicProposalPage = lazy(() => import("./pages/PublicProposalPage"));
const PublicApprovalPage = lazy(() => import("./pages/PublicApprovalPage"));
const PublicPortalPage = lazy(() => import("./pages/PublicPortalPage"));
const ConversasPage = lazy(() => import("./pages/ConversasPage"));
const FeedEditorialPage = lazy(() => import("./pages/FeedEditorialPage"));
const RegrasAutomaticasPage = lazy(() => import("./pages/RegrasAutomaticasPage"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const OnboardingClientePage = lazy(() => import("./pages/OnboardingClientePage"));
const AltControlPage = lazy(() => import("./pages/altcontrol/AltControlPage").then(module => ({ default: module.AltControlPage })));
const NewProposalPage = lazy(() => import("./pages/altcontrol/NewProposalPage").then(module => ({ default: module.NewProposalPage })));
const ProposalGeneratorPage = lazy(() => import("./pages/altcontrol/ProposalGeneratorPage"));
const ProposalDetailPage = lazy(() => import("./pages/altcontrol/ProposalDetailPage").then(module => ({ default: module.ProposalDetailPage })));
const ApprovalDetailPage = lazy(() => import("./pages/altcontrol/ApprovalDetailPage").then(module => ({ default: module.ApprovalDetailPage })));
const ContractDetailPage = lazy(() => import("./pages/altcontrol/ContractDetailPage").then(module => ({ default: module.ContractDetailPage })));

const OnboardingTour = lazy(() => import("@/components/onboarding/OnboardingTour").then(module => ({ default: module.OnboardingTour })));
const CommandPalette = lazy(() => import("@/components/command/CommandPalette").then(module => ({ default: module.CommandPalette })));
const KeyboardShortcutsDialog = lazy(() => import("@/components/command/KeyboardShortcutsDialog").then(module => ({ default: module.KeyboardShortcutsDialog })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Sem isto (defaults do React Query: staleTime 0 + refetchOnWindowFocus
      // true), toda troca de aba/foco da janela refaz TODAS as queries ativas
      // ao mesmo tempo — em telas com muitos hooks (Kanban, Financeiro) isso
      // gera um "piscar" generalizado de loading e pode substituir dados que
      // o usuário está no meio de editar, o que parece um refresh sozinho.
      // staleTime de 1 min também faz voltar entre páginas (Dashboard <->
      // Financeiro) parecer instantâneo, servindo do cache em vez de recarregar
      // e mostrar skeleton de novo. Hooks que precisam de dado sempre-fresco
      // (polling, timers) já sobrescrevem isso individualmente e continuam
      // funcionando normalmente.
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  </div>
);

const ProtectedLayout = () => (
  <AuthGuard>
    <AppLayout>
      <Outlet />
    </AppLayout>
  </AuthGuard>
);

// Modo monitor: exige login, mas fica fora do AppLayout para ocupar a tela inteira (sem menu lateral).
const MonitorLayout = () => (
  <AuthGuard>
    <Outlet />
  </AuthGuard>
);

// Helper component to ensure tools are only rendered when authenticated
const ConditionalTools = () => {
  const { session, loading } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading || !session) {
      setReady(false);
      return;
    }

    const timer = window.setTimeout(() => setReady(true), 1800);
    return () => window.clearTimeout(timer);
  }, [loading, session]);
  
  if (loading || !session || !ready) return null;

  return (
    <Suspense fallback={null}>
      <OnboardingTour />
      <CommandPalette />
      <KeyboardShortcutsDialog />
    </Suspense>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <GlobalModalProvider>
              <ErrorBoundary>
              <Suspense fallback={<PageFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/landing" element={<LandingPage />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/data-deletion" element={<DataDeletionPage />} />
                <Route path="/terms" element={<TermsOfServicePage />} />
                <Route path="/invite/:token" element={<AcceptInvitePage />} />
                <Route path="/pluggy/oauth/callback" element={<PluggyOAuthCallback />} />
                <Route path="/share/board/:token" element={<PublicBoardPage />} />
                <Route path="/p/:token" element={<PublicProposalPage />} />
                <Route path="/aprovacao/:token" element={<PublicApprovalPage />} />
                <Route path="/portal/:token" element={<PublicPortalPage />} />
                <Route path="/portal/:token/aprovacao/:id" element={<PublicApprovalPage />} />
                
                
                <Route element={<MonitorLayout />}>
                  <Route path="/monitor/:spaceId" element={<MonitorPage />} />
                </Route>

                {/* Protected Routes with shared AppLayout */}
                <Route element={<ProtectedLayout />}>
                  <Route path="/" element={<HomePageV2 />} />
                  <Route path="/home-legacy" element={<PermissionGuard permission="canViewCoordination" redirectTo="/"><Index /></PermissionGuard>} />
                  <Route path="/conversas" element={<ConversasPage />} />
                  <Route path="/feed" element={<FeedEditorialPage />} />
                  <Route path="/regras" element={<RegrasAutomaticasPage />} />
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/onboarding/:id" element={<OnboardingClientePage />} />
                  <Route path="/activity" element={<ActivityPage />} />
                  <Route path="/complete-profile" element={<CompleteProfilePage />} />
                  <Route path="/oauth/bridge" element={<OAuthBridgePage />} />
                  <Route path="/first-access" element={<FirstAccessPage />} />
                  <Route path="/platform" element={<PlatformAdminPage />} />
                  <Route path="/security-audit" element={<SecurityAuditPage />} />
                  <Route path="/workspace/new" element={<NewWorkspace />} />
                  {/* Dashboard novo assumiu a rota principal em 16/08/2026.
                      O antigo continua acessível em /dashboard-legacy: se algo
                      aparecer com o time, a volta e trocar estas duas linhas. */}
                  <Route path="/dashboard" element={<DashboardV2 />} />
                  <Route path="/dashboard-legacy" element={<PermissionGuard permission="canViewCoordination" redirectTo="/dashboard"><Dashboard /></PermissionGuard>} />
                  <Route path="/dashboard-v2" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/time" element={<TempoSkin><TimePage /></TempoSkin>} />
                  <Route path="/coordination" element={<GestaoSkin><CoordinationPage /></GestaoSkin>} />
                  <Route path="/calendar" element={<AgendaPage />} />
                  <Route path="/financial" element={<GestaoSkin><FinancialPage /></GestaoSkin>} />
                  <Route path="/partners" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/settings" element={<ConfigSkin><SettingsPage /></ConfigSkin>} />
                  <Route path="/integrations" element={<IntegrationsPage />} />
                  <Route path="/gamification" element={<GestaoSkin><GamificationPage /></GestaoSkin>} />
                  <Route path="/analytics" element={<PermissionGuard permission="canViewCoordination"><GestaoSkin><AnalyticsPage /></GestaoSkin></PermissionGuard>} />
                  <Route path="/people-analytics" element={<PermissionGuard permission="canViewCoordination"><GestaoSkin><PeopleAnalyticsPage /></GestaoSkin></PermissionGuard>} />
                  <Route path="/clients" element={<ClientsPage />} />
                  <Route path="/clients/:clientId" element={<ClientsPage />} />
                  <Route path="/space/:spaceId" element={<SpacePage />} />
                  <Route path="/marketing" element={<MarketingPage />} />
                  <Route path="/birthdays" element={<BirthdaysPage />} />
                  <Route path="/ideas" element={<IdeiasSkin><IdeasBankPage /></IdeiasSkin>} />
                  <Route path="/altcontrol/*" element={<PermissionGuard permission="canViewCommercial"><GestaoSkin><AltControlPage /></GestaoSkin></PermissionGuard>} />
                  <Route path="/altcontrol/proposals/new" element={<PermissionGuard permission="canViewCommercial"><NewProposalPage /></PermissionGuard>} />
                  <Route path="/altcontrol/proposals/generator" element={<PermissionGuard permission="canViewCommercial"><ProposalGeneratorPage /></PermissionGuard>} />
                  <Route path="/altcontrol/proposals/generator/:docId" element={<PermissionGuard permission="canViewCommercial"><ProposalGeneratorPage /></PermissionGuard>} />
                  <Route path="/altcontrol/proposals/:proposalId" element={<PermissionGuard permission="canViewCommercial"><ProposalDetailPage /></PermissionGuard>} />
                  <Route path="/altcontrol/approvals/:proposalId" element={<PermissionGuard permission="canViewCommercial"><ApprovalDetailPage /></PermissionGuard>} />
                  <Route path="/altcontrol/contracts/:contractId" element={<PermissionGuard permission="canViewCommercial"><ContractDetailPage /></PermissionGuard>} />
                </Route>
                
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
              </ErrorBoundary>

              <ConditionalTools />
            </GlobalModalProvider>
          </WorkspaceProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;