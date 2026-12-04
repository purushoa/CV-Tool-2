import React, { useState } from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  ArrowRight,
  UserRound,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Lock,
  Loader2
} from "lucide-react";

import { useStore } from "../store/CVStore";

import {
  Logo,
  MiniResume
} from "../components/Shared";

import { authAPI } from "../utils/api";


export default function AuthPage({ signup = false }) {

  const { setAccount, setToast } = useStore();

  const nav = useNavigate();


  /* AUTHENTICATION STATES */

  const [mode, setMode] = useState("normal");

  const [name, setName] = useState("");

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [otp, setOtp] = useState("");

  const [newPassword, setNewPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");

  const [show, setShow] = useState(false);

  const [remember, setRemember] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");


  /* CHANGE AUTHENTICATION MODE */

  function changeMode(nextMode) {

    setMode(nextMode);

    setError("");

    setMessage("");

    setOtp("");

    setPassword("");

    setNewPassword("");

    setConfirmPassword("");

    setShow(false);

  }


  /* HANDLE FORM SUBMISSION */

  async function submit(e) {

    e.preventDefault();

    if (busy) return;

    setBusy(true);

    setError("");

    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    try {


      /* EMAIL OTP VERIFICATION */

      if (mode === "verify") {

        const result = await authAPI.verifyOTP(
          cleanEmail,
          otp.trim()
        );

        setToast(
          result.message || "Email verified successfully"
        );

        changeMode("normal");

        nav("/login", { replace: true });

        return;

      }


      /* FORGOT PASSWORD */

      if (mode === "forgot") {

        const result = await authAPI.forgotPassword(
          cleanEmail
        );

        changeMode("reset-otp");

        setMessage(
          result.message || "Check your email for a reset code."
        );

        return;

      }


      /* VERIFY PASSWORD RESET OTP */

      if (mode === "reset-otp") {

        const result = await authAPI.verifyResetOTP(
          cleanEmail,
          otp.trim()
        );

        setMode("reset-password");

        setMessage(
          result.message || "OTP verified successfully"
        );

        return;

      }


      /* RESET PASSWORD */

      if (mode === "reset-password") {

        if (newPassword !== confirmPassword) {

          throw new Error("Passwords do not match.");

        }

        const result = await authAPI.resetPassword(
          cleanEmail,
          otp.trim(),
          newPassword
        );

        setToast(
          result.message || "Password reset successfully"
        );

        changeMode("normal");

        nav("/login", { replace: true });

        return;

      }


      /* REGISTER NEW ACCOUNT */

      if (signup) {

        if (!name.trim()) {

          throw new Error("Please enter your full name.");

        }

        const result = await authAPI.register(
          name.trim(),
          cleanEmail,
          password
        );

        changeMode("verify");

        setMessage(
          result.message ||
          "Enter the OTP sent to your email."
        );

        return;

      }


      /* LOGIN */

      const result = await authAPI.login(
        cleanEmail,
        password,
        remember
      );

      setAccount(result.user);

      setPassword("");

      setToast(
        result.message || "Login successful"
      );

      nav("/dashboard", { replace: true });


    } catch (err) {

      if (
        mode === "normal" &&
        !signup &&
        err.status === 403
      ) {

        changeMode("verify");

        setError(
          err.message ||
          "Please verify your email before logging in."
        );

      } else {

        setError(
          err.message || "Something went wrong."
        );

      }

    } finally {

      setBusy(false);

    }

  }


  /* RESEND EMAIL VERIFICATION OTP */

  async function resendOTP() {

    if (busy) return;

    if (!email.trim()) {

      setError("Enter your email address first.");

      return;

    }

    setBusy(true);

    setError("");

    setMessage("");

    try {

      const result = await authAPI.resendOTP(
        email.trim().toLowerCase()
      );

      setOtp("");

      setMessage(
        result.message || "A new OTP has been sent."
      );

    } catch (err) {

      setError(
        err.message || "Unable to resend verification code."
      );

    } finally {

      setBusy(false);

    }

  }


  /* RESEND PASSWORD RESET OTP */

  async function resendResetOTP() {

    if (busy) return;

    setBusy(true);

    setError("");

    setMessage("");

    try {

      const result = await authAPI.forgotPassword(
        email.trim().toLowerCase()
      );

      setOtp("");

      setMessage(
        result.message || "Check your email for a reset code."
      );

    } catch (err) {

      setError(
        err.message || "Unable to resend reset code."
      );

    } finally {

      setBusy(false);

    }

  }


  /* PAGE TITLE */

  const title =
    mode === "verify"
      ? "Verify your email"
      : mode === "forgot"
      ? "Reset your password"
      : mode === "reset-otp"
      ? "Verify reset code"
      : mode === "reset-password"
      ? "Create a new password"
      : signup
      ? "Create your account"
      : "Welcome back";


  /* PAGE SUBTITLE */

  const subtitle =
    mode === "verify"
      ? "Enter the verification code sent to your email."
      : mode === "forgot"
      ? "Enter your registered email address."
      : mode === "reset-otp"
      ? "Enter the password reset code from your email."
      : mode === "reset-password"
      ? "Choose a secure new password."
      : signup
      ? "Start building a professional CV today."
      : "Sign in to access your CV workspace.";


  /* SUBMIT BUTTON TEXT */

  const buttonText =
    mode === "verify"
      ? "Verify email"
      : mode === "forgot"
      ? "Send reset code"
      : mode === "reset-otp"
      ? "Verify reset code"
      : mode === "reset-password"
      ? "Reset password"
      : signup
      ? "Create account"
      : "Log in";


  /* AUTHENTICATION PAGE */

  return (

    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white">


      {/* LOGO */}

      <div className="mx-auto max-w-7xl px-5 py-7">

        <Logo />

      </div>


      <div className="mx-auto grid max-w-5xl items-center gap-12 px-5 py-10 lg:grid-cols-2">


        {/* LEFT SIDE DESIGN */}

        <div className="hidden lg:block">

          <span className="rounded-full bg-blue-100 px-4 py-2 text-xs font-bold text-blue-700">

            CV TOOL

          </span>

          <h1 className="mt-8 text-5xl font-extrabold leading-tight">

            Your career story,{" "}

            <span className="text-blue-600">

              beautifully told.

            </span>

          </h1>

          <p className="mt-5 max-w-md text-lg leading-8 text-slate-500">

            Save your details, manage multiple CVs, and take
            the next step in your career.

          </p>

          <div className="mt-10 flex gap-5">

            <MiniResume type="modern" small />

            <MiniResume type="creative" small />

          </div>

        </div>


        {/* AUTHENTICATION FORM */}

        <form

          onSubmit={submit}

          className="panel mx-auto w-full max-w-md p-8 sm:p-10"

        >


          {/* FORM ICON */}

          <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">

            {mode === "verify" || mode === "reset-otp" ? (

              <ShieldCheck />

            ) : mode === "forgot" ? (

              <Mail />

            ) : mode === "reset-password" ? (

              <Lock />

            ) : (

              <UserRound />

            )}

          </div>


          {/* FORM TITLE */}

          <h2 className="text-2xl font-extrabold">

            {title}

          </h2>

          <p className="mt-2 text-sm text-slate-500">

            {subtitle}

          </p>


          {/* ERROR MESSAGE */}

          {error && (

            <div

              role="alert"

              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"

            >

              {error}

            </div>

          )}


          {/* SUCCESS MESSAGE */}

          {message && (

            <div

              role="status"

              className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"

            >

              {message}

            </div>

          )}


          {/* FULL NAME */}

          {signup && mode === "normal" && (

            <div className="mt-7">

              <label className="label" htmlFor="auth-name">

                Full name

              </label>

              <input

                id="auth-name"

                className="field"

                required

                maxLength={50}

                value={name}

                disabled={busy}

                onChange={e => setName(e.target.value)}

                placeholder="Your name"

                autoComplete="name"

              />

            </div>

          )}


          {/* EMAIL ADDRESS */}

          <div className="mt-5">

            <label className="label" htmlFor="auth-email">

              Email address

            </label>

            <input

              id="auth-email"

              type="email"

              required

              maxLength={100}

              className="field"

              value={email}

              disabled={
                busy ||
                mode === "reset-otp" ||
                mode === "reset-password"
              }

              onChange={e => {

                setEmail(e.target.value);

                setOtp("");

                setError("");

                setMessage("");

              }}

              placeholder="you@example.com"

              autoComplete="email"

            />

          </div>


          {/* LOGIN OR REGISTRATION PASSWORD */}

          {mode === "normal" && (

            <div className="mt-5">

              <label className="label" htmlFor="auth-password">

                Password

              </label>

              <div className="relative">

                <input

                  id="auth-password"

                  type={show ? "text" : "password"}

                  required

                  minLength={signup ? 8 : undefined}

                  className="field pr-12"

                  value={password}

                  disabled={busy}

                  onChange={e => setPassword(e.target.value)}

                  placeholder={
                    signup
                      ? "At least 8 characters"
                      : "Enter your password"
                  }

                  autoComplete={
                    signup
                      ? "new-password"
                      : "current-password"
                  }

                />

                <button

                  type="button"

                  aria-label="Toggle password visibility"

                  className="absolute right-4 top-3 text-slate-400"

                  onClick={() => setShow(!show)}

                >

                  {show ? (

                    <EyeOff size={18} />

                  ) : (

                    <Eye size={18} />

                  )}

                </button>

              </div>

            </div>

          )}


          {/* OTP INPUT */}

          {(mode === "verify" || mode === "reset-otp") && (

            <div className="mt-5">

              <label className="label" htmlFor="auth-otp">

                Verification code

              </label>

              <input

                id="auth-otp"

                type="text"

                inputMode="numeric"

                autoComplete="one-time-code"

                required

                className="field text-center text-xl tracking-widest"

                value={otp}

                disabled={busy}

                onChange={e =>
                  setOtp(
                    e.target.value.replace(/\D/g, "")
                  )
                }

                placeholder="Enter OTP"

              />

            </div>

          )}


          {/* NEW PASSWORD */}

          {mode === "reset-password" && (

            <>

              <div className="mt-5">

                <label className="label" htmlFor="new-password">

                  New password

                </label>

                <div className="relative">

                  <input

                    id="new-password"

                    type={show ? "text" : "password"}

                    required

                    minLength={8}

                    className="field pr-12"

                    value={newPassword}

                    disabled={busy}

                    onChange={e =>
                      setNewPassword(e.target.value)
                    }

                    placeholder="At least 8 characters"

                    autoComplete="new-password"

                  />

                  <button

                    type="button"

                    aria-label="Toggle password visibility"

                    className="absolute right-4 top-3 text-slate-400"

                    onClick={() => setShow(!show)}

                  >

                    {show ? (

                      <EyeOff size={18} />

                    ) : (

                      <Eye size={18} />

                    )}

                  </button>

                </div>

              </div>


              {/* CONFIRM NEW PASSWORD */}

              <div className="mt-5">

                <label className="label" htmlFor="confirm-password">

                  Confirm new password

                </label>

                <input

                  id="confirm-password"

                  type={show ? "text" : "password"}

                  required

                  minLength={8}

                  className="field"

                  value={confirmPassword}

                  disabled={busy}

                  onChange={e =>
                    setConfirmPassword(e.target.value)
                  }

                  placeholder="Confirm your password"

                  autoComplete="new-password"

                />

              </div>

            </>

          )}


          {/* REMEMBER ME AND FORGOT PASSWORD */}

          {!signup && mode === "normal" && (

            <div className="mt-5 flex items-center justify-between text-sm">

              <label className="flex items-center gap-2 text-slate-500">

                <input

                  type="checkbox"

                  checked={remember}

                  disabled={busy}

                  onChange={e =>
                    setRemember(e.target.checked)
                  }

                />

                Remember me

              </label>

              <button

                type="button"

                disabled={busy}

                className="font-semibold text-blue-600"

                onClick={() => changeMode("forgot")}

              >

                Forgot password?

              </button>

            </div>

          )}


          {/* SUBMIT BUTTON */}

          <button

            type="submit"

            disabled={busy}

            className="btn-primary mt-7 w-full disabled:cursor-not-allowed disabled:opacity-60"

          >

            {busy ? (

              <>

                <Loader2

                  size={18}

                  className="animate-spin"

                />

                Please wait...

              </>

            ) : (

              <>

                {buttonText}

                <ArrowRight size={17} />

              </>

            )}

          </button>


          {/* RESEND VERIFICATION OTP */}

          {mode === "verify" && (

            <button

              type="button"

              disabled={busy}

              className="mt-5 w-full text-center text-sm font-semibold text-blue-600"

              onClick={resendOTP}

            >

              Resend verification code

            </button>

          )}


          {/* RESEND PASSWORD RESET OTP */}

          {mode === "reset-otp" && (

            <button

              type="button"

              disabled={busy}

              className="mt-5 w-full text-center text-sm font-semibold text-blue-600"

              onClick={resendResetOTP}

            >

              Resend reset code

            </button>

          )}


          {/* VERIFY EXISTING ACCOUNT */}

          {mode === "normal" && !signup && (

            <button

              type="button"

              disabled={busy}

              className="mt-5 w-full text-center text-sm font-semibold text-blue-600"

              onClick={() => changeMode("verify")}

            >

              Need to verify your email?

            </button>

          )}


          {/* LOGIN AND SIGNUP NAVIGATION */}

          <p className="mt-6 text-center text-sm text-slate-500">

            {mode !== "normal" ? (

              <button

                type="button"

                disabled={busy}

                className="font-bold text-blue-600"

                onClick={() => {

                  changeMode("normal");

                  nav("/login");

                }}

              >

                Back to login

              </button>

            ) : signup ? (

              <>

                Already have an account?{" "}

                <Link

                  className="font-bold text-blue-600"

                  to="/login"

                  onClick={e => {

                    if (busy) {

                      e.preventDefault();

                      return;

                    }

                    changeMode("normal");

                  }}

                >

                  Log in

                </Link>

              </>

            ) : (

              <>

                New to CV Tool?{" "}

                <Link

                  className="font-bold text-blue-600"

                  to="/signup"

                  onClick={e => {

                    if (busy) {

                      e.preventDefault();

                      return;

                    }

                    changeMode("normal");

                  }}

                >

                  Create an account

                </Link>

              </>

            )}

          </p>


          {/* SECURITY INFORMATION */}

          <div className="mt-6 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-700">

            <ShieldCheck

              size={17}

              className="mt-0.5 shrink-0"

            />

            <p>

              Registration uses email verification.
              Passwords are processed securely by the backend.

            </p>

          </div>

        </form>

      </div>

    </div>

  );

}