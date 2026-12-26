import { lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import KidCreate from "@/pages/KidCreate";

const Create = lazy(() => import("@/pages/Create"));
const Studio = lazy(() => import("@/pages/Studio"));
const FitCheck = lazy(() => import("@/pages/FitCheck"));
import ParentPay from "@/pages/ParentPay";
import Sell from "@/pages/Sell";
import Pricing from "@/pages/Pricing";
import Account from "@/pages/Account";
import { ContactPage, PrivacyPage, TermsPage } from "@/pages/Legal";
import { SiteHeader } from "@/components/SiteHeader";

const queryClient = new QueryClient();

function CreateRoute() {
  return (
    <div className="min-h-screen bg-slate-950">
      <SiteHeader />
      <Create />
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Loading…</p>}>
      <Switch>
        <Route path="/" component={KidCreate} />
        <Route path="/studio" component={CreateRoute} />
        <Route path="/edit" component={Studio} />
        <Route path="/parent-pay" component={ParentPay} />
        <Route path="/sell" component={Sell} />
        <Route path="/pricing" component={Pricing} />
        <Route path="/account" component={Account} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/fit-check" component={FitCheck} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
