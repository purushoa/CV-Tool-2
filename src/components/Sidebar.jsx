import React, { useState, useRef } from "react";

import {
  NavLink,
  useNavigate
} from "react-router-dom";

import {
  Home,
  UserRound,
  FileText,
  Settings,
  Menu,
  LogOut,
  Loader2
} from "lucide-react";

import { useStore } from "../store/CVStore";
import { Logo } from "./Logo";


/* =========================================
   WORKSPACE SIDEBAR
========================================= */

export function Sidebar() {

  const {
    account,
    logout,
    setToast
  } = useStore();

  const nav = useNavigate();


  /* MOBILE SIDEBAR STATE */

  const [open, setOpen] = useState(false);


  /* LOGOUT LOADING STATE */

  const [loggingOut, setLoggingOut] = useState(false);

  const logoutRef = useRef(false);


  /* NAVIGATION LINKS */

  const links = [

    [Home, "Home", "/dashboard"],

    [UserRound, "My Information", "/information"],

    [FileText, "My CVs", "/my-cvs"],

    [Settings, "Settings", "/settings"]

  ];


  /* =========================================
     HANDLE REAL BACKEND LOGOUT
  ========================================= */

  async function handleLogout() {

    if (logoutRef.current) return;

    logoutRef.current = true;

    setLoggingOut(true);

    try {

      // Save pending CV changes and invalidate
      // the backend authentication session.

      let success = await logout();

      if (!success) {

        const confirmed = window.confirm(
          "Normal logout could not be completed.\n\n" +
          "Sign out locally and retain unsaved CV drafts?\n\n" +
          "The server session may remain active."
        );

        if (!confirmed) return;

        success = await logout({
          localOnly: true
        });

      }


      // Only redirect if logout succeeds.

      if (success) {

        setOpen(false);

        nav("/login", { replace: true });

      }

    } catch (error) {

      setToast(
        error.message || "Unable to log out."
      );

    } finally {

      logoutRef.current = false;

      setLoggingOut(false);

    }

  }


  /* =========================================
     SIDEBAR INTERFACE
  ========================================= */

  return (

    <>

      {/* MOBILE MENU BUTTON */}

      <button

        type="button"

        className="cv-mobile-menu fixed left-4 top-4 z-50 rounded-xl p-3 shadow md:hidden"

        onClick={() => setOpen(!open)}

        aria-label="Toggle sidebar"

        aria-expanded={open}

      >

        <Menu />

      </button>


      {/* MOBILE BACKGROUND OVERLAY */}

      {open && (

        <div

          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"

          onClick={() => setOpen(false)}

        />

      )}


      {/* MAIN SIDEBAR */}

      <aside

        className={`cv-app-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r px-4 py-7 transition-transform md:translate-x-0 ${
          open
            ? "translate-x-0"
            : "-translate-x-full"
        }`}

      >


        {/* APPLICATION LOGO */}

        <div className="px-3">

          <Logo />

        </div>


        {/* WORKSPACE LABEL */}

        <p className="cv-sidebar-label mt-12 px-3 text-xs font-bold uppercase tracking-widest">

          Workspace

        </p>


        {/* WORKSPACE NAVIGATION */}

        <nav className="mt-4 space-y-2">

          {links.map(([Icon, title, to]) => (

            <NavLink

              key={to}

              onClick={event => {

                if (loggingOut) {

                  event.preventDefault();

                  return;

                }

                setOpen(false);

              }}

              to={to}

              className={({ isActive }) =>
                `cv-nav-link flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  isActive ? "cv-nav-active" : ""
                } ${
                  loggingOut
                    ? "cursor-not-allowed opacity-60"
                    : ""
                }`
              }

            >

              <Icon size={19} />

              {title}

            </NavLink>

          ))}

        </nav>


        {/* SIDEBAR FOOTER */}

        <div className="cv-sidebar-footer mt-auto border-t pt-5">


          {/* AUTHENTICATED USER INFORMATION */}

          <div className="mb-4 flex items-center gap-3 px-2">


            {/* USER AVATAR */}

            <span className="cv-user-avatar flex h-10 w-10 items-center justify-center rounded-full font-bold">

              {(account?.name || "U")[0].toUpperCase()}

            </span>


            {/* USER NAME AND EMAIL */}

            <div className="min-w-0">

              <p className="cv-user-name truncate text-sm font-bold">

                {account?.name || "User"}

              </p>

              <p className="cv-sidebar-label truncate text-xs">

                {account?.email || ""}

              </p>

            </div>

          </div>


          {/* REAL LOGOUT BUTTON */}

          <button

            type="button"

            disabled={loggingOut}

            aria-busy={loggingOut}

            className="cv-nav-link flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"

            onClick={handleLogout}

          >

            {loggingOut ? (

              <>

                <Loader2

                  size={18}

                  className="animate-spin"

                />

                Logging out...

              </>

            ) : (

              <>

                <LogOut size={18} />

                Log out

              </>

            )}

          </button>

        </div>

      </aside>

    </>

  );

}