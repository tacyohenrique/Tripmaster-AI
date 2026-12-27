import { lazy, Suspense, type ComponentType } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch } from "wouter";
import { Aviso } from "@/components/Aviso";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import RecoverPassword from "./pages/RecoverPassword";
import ResetPassword from "./pages/ResetPassword";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

const Planner = lazy(() => import("./pages/Planner"));

const Carregando = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Spinner className="size-8" />
  </div>
);

function SemServidor() {
  const { conferindo, conferirDeNovo } = useAuth();
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <Aviso titulo="O servidor não respondeu">
        <p>
          Sua conta e seus roteiros continuam guardados. Esta página volta
          sozinha quando o servidor responder.
        </p>
        <Button onClick={conferirDeNovo} aria-disabled={conferindo}>
          {conferindo ? "Tentando..." : "Tentar de novo"}
        </Button>
      </Aviso>
    </main>
  );
}

function PrivateRoute({ component: Component }: { component: ComponentType }) {
  const { isAuthenticated, isLoading, semResposta } = useAuth();

  if (semResposta) return <SemServidor />;
  // Sem esta espera, recarregar a página levaria ao login
  if (isLoading) return <Carregando />;
  if (!isAuthenticated) return <Redirect to="/login" replace />;
  return (
    <Suspense fallback={<Carregando />}>
      <Component />
    </Suspense>
  );
}

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/login"} component={Login} />
      <Route path={"/register"} component={Register} />
      <Route path={"/recover-password"} component={RecoverPassword} />
      <Route path={"/reset-password"} component={ResetPassword} />
      <Route path={"/planner/:id?"}><PrivateRoute component={Planner} /></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <AuthProvider>
            <Router />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
