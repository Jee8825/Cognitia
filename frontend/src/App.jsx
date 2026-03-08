import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import CustomScrollbar from './components/CustomScrollbar';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ThemeToggle from './components/ThemeToggle';
import ProtectedRoute from './components/ProtectedRoute';
import GlobalNavigationControls from './components/GlobalNavigationControls';
import NavigationManager from './components/NavigationManager';
import { APP_ROUTE_META } from './routes/routeConfig';

const Landing = lazy(() => import('./pages/Landing'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AIMentor = lazy(() => import('./pages/AIMentor'));
const CodeStudio = lazy(() => import('./pages/CodeStudio'));
const NoteStudio = lazy(() => import('./pages/NoteStudio'));
const SharedChat = lazy(() => import('./pages/SharedChat'));
const Login = lazy(() => import('./pages/Auth/Login'));
const Signup = lazy(() => import('./pages/Auth/Signup'));

const ROUTE_COMPONENTS = {
  Landing,
  Dashboard,
  AIMentor,
  CodeStudio,
  NoteStudio,
  SharedChat,
  Login,
  Signup,
};

function PageFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fafafa] dark:bg-slate-950 transition-colors" aria-hidden="true">
      <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-indigo-500 dark:border-t-indigo-400 animate-spin" />
    </div>
  );
}

function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full bg-[#fafafa] dark:bg-slate-950 flex items-center justify-center px-5">
      <div className="max-w-md w-full rounded-3xl p-8 liquid-glass theme-border shadow-[0_8px_32px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.25)] text-center">
        <p className="text-sm font-bold tracking-widest text-indigo-600 dark:text-indigo-400 uppercase">404</p>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 mt-3">Page not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-3">The route you opened does not exist. Use the actions below to continue.</p>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 theme-border text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black text-sm font-semibold hover:bg-black dark:hover:bg-slate-200 transition-colors"
          >
            Open Home
          </button>
        </div>
      </div>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {APP_ROUTE_META.map((route) => {
          if (route.redirectTo) {
            return <Route key={route.id} path={route.path} element={<Navigate to={route.redirectTo} replace />} />;
          }

          const RouteComponent = ROUTE_COMPONENTS[route.componentName];
          if (!RouteComponent) return null;

          const element = route.requiresAuth
            ? <ProtectedRoute><RouteComponent /></ProtectedRoute>
            : <RouteComponent />;

          return (
            <Route
              key={route.id}
              path={route.path}
              element={<Suspense fallback={<PageFallback />}>{element}</Suspense>}
            />
          );
        })}

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AnimatePresence>
  );
}

function AppShell() {
  return (
    <>
      <CustomScrollbar />
      <ThemeToggle />
      <NavigationManager routes={APP_ROUTE_META} />
      <GlobalNavigationControls routes={APP_ROUTE_META} />
      <AnimatedRoutes />
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Router>
          <AppShell />
        </Router>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
