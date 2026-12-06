import React, { useEffect } from "react";

import { createRoot } from "react-dom/client";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from "react-router-dom";

import {
  CheckCircle2,
  Loader2
} from "lucide-react";

import {
  StoreProvider,
  useStore
} from "./store/CVStore";

import HomePage from "./pages/HomePage";
import TemplatesPage from "./pages/TemplatesPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import MyCVs from "./pages/MyCVs";
import Information from "./pages/Information";
import SettingsPage from "./pages/SettingsPage";
import Builder from "./pages/CVBuilder";

import "./index.css";


/* =========================================
   READ SAVED PREFERENCES
========================================= */

function getPreferences() {

  try {

    return JSON.parse(
      localStorage.getItem("cvtool_preferences")
    ) || {};

  } catch {

    return {};

  }

}


/* =========================================
   APPLICATION APPEARANCE CONTROLLER
========================================= */

function ThemeController() {

  const location = useLocation();

  useEffect(() => {

    const root = document.documentElement;

    const pathname = location.pathname
      .replace(/\/+$/, "")
      .toLowerCase();

    const workspacePages = [
      "/dashboard",
      "/my-cvs",
      "/information",
      "/settings"
    ];

    const isWorkspace =
      workspacePages.includes(pathname) ||
      pathname.startsWith("/builder/");


    /* SYSTEM THEME */

    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );


    /* LOAD PREFERENCES */

    let preferences = getPreferences();


    /* APPLY APPEARANCE */

    const applyAppearance = () => {

      // Keep public pages in normal light mode.

      if (!isWorkspace) {

        root.classList.remove("cv-dark");

        root.classList.remove("cv-compact");

        return;

      }


      /* DARK MODE */

      const theme = preferences.theme || "light";

      const isDark =
        theme === "dark" ||
        (
          theme === "system" &&
          media.matches
        );

      root.classList.toggle(
        "cv-dark",
        isDark
      );


      /* COMPACT WORKSPACE */

      root.classList.toggle(
        "cv-compact",
        preferences.compact === true
      );

    };


    /* HANDLE SAVED PREFERENCES */

    const handlePreferencesChanged = () => {

      preferences = getPreferences();

      applyAppearance();

    };


    /* HANDLE IMMEDIATE SETTINGS PREVIEW */

    const handlePreferencesPreview = event => {

      preferences = {

        ...preferences,

        ...event.detail

      };

      applyAppearance();

    };


    /* APPLY WHEN PAGE LOADS */

    applyAppearance();


    /* LISTEN FOR SYSTEM THEME CHANGES */

    media.addEventListener(
      "change",
      applyAppearance
    );


    /* LISTEN FOR SAVED SETTINGS */

    window.addEventListener(
      "cv-preferences-changed",
      handlePreferencesChanged
    );


    /* LISTEN FOR SETTINGS PREVIEW */

    window.addEventListener(
      "cv-preferences-preview",
      handlePreferencesPreview
    );


    /* LISTEN FOR STORAGE CHANGES */

    window.addEventListener(
      "storage",
      handlePreferencesChanged
    );


    /* CLEAN UP EVENT LISTENERS */

    return () => {

      media.removeEventListener(
        "change",
        applyAppearance
      );

      window.removeEventListener(
        "cv-preferences-changed",
        handlePreferencesChanged
      );

      window.removeEventListener(
        "cv-preferences-preview",
        handlePreferencesPreview
      );

      window.removeEventListener(
        "storage",
        handlePreferencesChanged
      );

    };

  }, [location.pathname]);

  return null;

}


/* =========================================
   AUTHENTICATION LOADING SCREEN
========================================= */

function AuthLoadingScreen() {

  return (

    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">

      <div

        role="status"

        className="panel w-full max-w-sm p-8 text-center"

      >

        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">

          <Loader2

            size={28}

            className="animate-spin"

          />

        </div>

        <h2 className="text-xl font-extrabold">

          Checking your session

        </h2>

        <p className="mt-3 text-sm text-slate-500">

          Please wait while we verify your account.

        </p>

      </div>

    </div>

  );

}


/* =========================================
   AUTHENTICATION CONNECTION ERROR
========================================= */

function AuthErrorScreen({ message }) {

  return (

    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">

      <div className="panel w-full max-w-md p-8 text-center">

        <h2 className="text-xl font-extrabold">

          Unable to verify your session

        </h2>

        <p

          role="alert"

          className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700"

        >

          {message}

        </p>

        <p className="mt-4 text-sm text-slate-500">

          Make sure the backend server is running
          and try again.

        </p>

        <button

          type="button"

          className="btn-primary mt-6 w-full"

          onClick={() => window.location.reload()}

        >

          Try again

        </button>

        <button

          type="button"

          className="mt-4 text-sm font-semibold text-blue-600"

          onClick={() => window.location.assign("/login")}

        >

          Go to login

        </button>

      </div>

    </div>

  );

}


/* =========================================
   PROTECTED ROUTES
========================================= */

function ProtectedRoute({ children }) {

  const {

    authLoading,

    authError,

    isAuthenticated

  } = useStore();


  /* WAIT FOR BACKEND SESSION VERIFICATION */

  if (authLoading) {

    return <AuthLoadingScreen />;

  }


  /* HANDLE TEMPORARY CONNECTION PROBLEMS */

  if (authError) {

    return (

      <AuthErrorScreen message={authError} />

    );

  }


  /* BLOCK UNAUTHENTICATED USERS */

  if (!isAuthenticated) {

    return (

      <Navigate

        to="/login"

        replace

      />

    );

  }


  /* ALLOW AUTHENTICATED USERS */

  return children;

}


/* =========================================
   PUBLIC AUTHENTICATION ROUTES
========================================= */

function PublicAuthRoute({ children }) {

  const {

    authLoading,

    isAuthenticated

  } = useStore();


  /* WAIT FOR SESSION VERIFICATION */

  if (authLoading) {

    return <AuthLoadingScreen />;

  }


  /* REDIRECT ALREADY LOGGED-IN USERS */

  if (isAuthenticated) {

    return (

      <Navigate

        to="/dashboard"

        replace

      />

    );

  }


  /* SHOW LOGIN OR REGISTRATION */

  return children;

}


/* =========================================
   TOAST NOTIFICATION
========================================= */

function Toast() {

  const { toast } = useStore();

  return toast ? (

    <div

      role="status"

      className="fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-xl bg-slate-900 px-5 py-4 text-sm font-semibold text-white shadow-xl"

    >

      <CheckCircle2

        className="text-green-400"

        size={18}

      />

      {toast}

    </div>

  ) : null;

}


/* =========================================
   APPLICATION ROUTES
========================================= */

function App() {

  return (

    <StoreProvider>

      <BrowserRouter>

        <ThemeController />

        <Routes>


          {/* PUBLIC HOME PAGE */}

          <Route

            path="/"

            element={<HomePage />}

          />


          {/* PUBLIC TEMPLATES PAGE */}

          <Route

            path="/templates"

            element={<TemplatesPage />}

          />


          {/* LOGIN PAGE */}

          <Route

            path="/login"

            element={

              <PublicAuthRoute>

                <AuthPage key="login" />

              </PublicAuthRoute>

            }

          />


          {/* REGISTRATION PAGE */}

          <Route

            path="/signup"

            element={

              <PublicAuthRoute>

                <AuthPage key="signup" signup />

              </PublicAuthRoute>

            }

          />


          {/* PROTECTED DASHBOARD */}

          <Route

            path="/dashboard"

            element={

              <ProtectedRoute>

                <Dashboard />

              </ProtectedRoute>

            }

          />


          {/* PROTECTED MY CVS PAGE */}

          <Route

            path="/my-cvs"

            element={

              <ProtectedRoute>

                <MyCVs />

              </ProtectedRoute>

            }

          />


          {/* PROTECTED PERSONAL INFORMATION */}

          <Route

            path="/information"

            element={

              <ProtectedRoute>

                <Information />

              </ProtectedRoute>

            }

          />


          {/* PROTECTED SETTINGS */}

          <Route

            path="/settings"

            element={

              <ProtectedRoute>

                <SettingsPage />

              </ProtectedRoute>

            }

          />


          {/* PROTECTED CV BUILDER */}

          <Route

            path="/builder/:id"

            element={

              <ProtectedRoute>

                <Builder />

              </ProtectedRoute>

            }

          />


          {/* UNKNOWN ROUTES */}

          <Route

            path="*"

            element={

              <Navigate

                to="/"

                replace

              />

            }

          />

        </Routes>

        <Toast />

      </BrowserRouter>

    </StoreProvider>

  );

}


/* =========================================
   START APPLICATION
========================================= */

createRoot(
  document.getElementById("root")
).render(<App />);