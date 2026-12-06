import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef
} from "react";

import { blankCV, templates } from "../data";

import {
  authAPI,
  getToken,
  clearToken
} from "../utils/api";

import {
  cvStorageAPI,
  CV_SAVE_DELAY,
  savePendingDraft,
  removePendingDraft,
  readUnmigratedLegacyCVs,
  markLegacyMigrated,
  prepareCVForImport,
  readRecoverableDrafts
} from "../utils/cvStorage";


const Store = createContext(null);

export const useStore = () => useContext(Store);


/* =========================================
   WORKSPACE PREFERENCES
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
   APPLICATION STORE
========================================= */

export function StoreProvider({ children }) {

  const [account, setAccountState] = useState(null);

  const [authLoading, setAuthLoading] = useState(true);

  const [authError, setAuthError] = useState("");

  const [toast, setToast] = useState("");

  const [cvs, setCVList] = useState([]);

  const [cvLoading, setCVLoading] = useState(false);

  const [cvError, setCVError] = useState("");

  const [saveStates, setSaveStates] = useState({});

  const [legacyCVs, setLegacyCVs] = useState([]);

  const [recoverableDrafts, setRecoverableDrafts] =
    useState([]);

  const [recoveryError, setRecoveryError] =
    useState("");


  /* SESSION AND OPERATION REFERENCES */

  const cvsRef = useRef([]);

  const accountRef = useRef(null);

  const sessionRef = useRef(0);

  const tokenRef = useRef(null);

  const pendingRef = useRef(new Map());

  const timersRef = useRef(new Map());

  const requestsRef = useRef(new Map());

  const loadVersionRef = useRef(0);

  const loadingRef = useRef(false);

  const operationsRef = useRef(new Set());

  const migratedRef = useRef(new Set());

  const recoveredRef = useRef(new Set());

  const logoutRef = useRef(false);

  const backupFailuresRef = useRef(new Set());


  /* =========================================
     SESSION PROTECTION
  ========================================= */

  function isCurrentSession(session) {

    return (

      session === sessionRef.current &&

      accountRef.current !== null &&

      tokenRef.current === getToken() &&

      Boolean(getToken())

    );

  }


  function requireSession() {

    const session = sessionRef.current;

    if (!isCurrentSession(session)) {

      throw new Error(
        "Please log in again."
      );

    }

    return session;

  }


  function requireReadySession() {

    const session = requireSession();

    if (logoutRef.current) {

      throw new Error(
        "Logout is in progress."
      );

    }

    if (loadingRef.current) {

      throw new Error(
        "Please wait until your CVs finish loading."
      );

    }

    return session;

  }


  /* =========================================
     UPDATE CV LIST
  ========================================= */

  const replaceCVs = useCallback(items => {

    cvsRef.current = items;

    setCVList(items);

  }, []);


  function replaceOneCV(cv) {

    replaceCVs(

      cvsRef.current.map(item =>

        item.id === cv.id ? cv : item

      )

    );

  }


  function addSavedCV(cv) {

    replaceCVs([

      cv,

      ...cvsRef.current.filter(
        item => item.id !== cv.id
      )

    ]);

    setSaveStatus(cv.id, "saved");

  }


  function setSaveStatus(id, status) {

    setSaveStates(previous => ({

      ...previous,

      [id]: status

    }));

  }


  /* =========================================
     RESET ACCOUNT SESSION
  ========================================= */

  const resetCVSession = useCallback(() => {

    sessionRef.current += 1;

    loadVersionRef.current += 1;

    timersRef.current.forEach(timer => {

      clearTimeout(timer);

    });

    timersRef.current.clear();

    pendingRef.current.clear();

    requestsRef.current.clear();

    operationsRef.current.clear();

    migratedRef.current.clear();

    recoveredRef.current.clear();

    backupFailuresRef.current.clear();

    loadingRef.current = false;

    logoutRef.current = false;

    replaceCVs([]);

    setSaveStates({});

    setLegacyCVs([]);

    setRecoverableDrafts([]);

    setRecoveryError("");

    setCVError("");

    setCVLoading(false);

  }, [replaceCVs]);


  const setAccount = useCallback(user => {

    resetCVSession();

    const nextAccount = user || null;

    accountRef.current = nextAccount;

    tokenRef.current =
      nextAccount ? getToken() : null;

    loadingRef.current = Boolean(nextAccount);

    setAccountState(nextAccount);

    setCVLoading(Boolean(nextAccount));

    setAuthError("");

  }, [resetCVSession]);


  /* =========================================
     RESTORE AUTHENTICATION
  ========================================= */

  useEffect(() => {

    let active = true;

    async function restoreSession() {

      setAuthLoading(true);

      setAuthError("");

      try {

        localStorage.removeItem("cvtool_account");

        const token = getToken();

        if (!token) {

          if (active) setAccount(null);

          return;

        }

        const result = await authAPI.getAccount();

        if (!active || token !== getToken()) {

          return;

        }

        if (!result.user || result.user.id == null) {

          clearToken();

          setAccount(null);

          setAuthError(
            "Unable to restore your account. Please log in again."
          );

          return;

        }

        setAccount(result.user);

      } catch (error) {

        if (!active) return;

        if (
          error.status === 401 ||
          error.status === 403
        ) {

          clearToken();

          setAccount(null);

          setToast(
            "Your session has expired. Please log in again."
          );

        } else {

          setAccount(null);

          setAuthError(

            error.message ||

            "Unable to connect to the authentication server."

          );

        }

      } finally {

        if (active) {

          setAuthLoading(false);

        }

      }

    }

    restoreSession();

    return () => {

      active = false;

    };

  }, [setAccount]);


  /* =========================================
     READ LOCAL MIGRATION AND RECOVERY DATA
  ========================================= */

  function refreshRecoveryData() {

    const user = accountRef.current;

    if (!user) return;

    const errors = [];

    try {

      const legacy = readUnmigratedLegacyCVs(
        user.id
      );

      setLegacyCVs(

        legacy.filter(cv =>

          !migratedRef.current.has(
            String(cv.id)
          )

        )

      );

    } catch (error) {

      errors.push(

        error.message ||

        "Unable to read old browser CVs."

      );

    }

    try {

      const drafts = readRecoverableDrafts(
        user.id
      );

      setRecoverableDrafts(

        drafts.filter(cv =>

          !pendingRef.current.has(cv.id) &&

          !requestsRef.current.has(cv.id) &&

          !recoveredRef.current.has(cv.id)

        )

      );

    } catch (error) {

      errors.push(

        error.message ||

        "Unable to read saved drafts."

      );

    }

    setRecoveryError(errors.join(" "));

  }


  /* =========================================
     LOAD CVS FROM MYSQL
  ========================================= */

  async function loadCVs() {

    const session = sessionRef.current;

    if (!isCurrentSession(session)) return;

    if (

      pendingRef.current.size ||

      requestsRef.current.size ||

      operationsRef.current.size ||

      logoutRef.current

    ) {

      setToast(

        "Finish saving your current changes before reloading CVs."

      );

      return;

    }

    const loadVersion = ++loadVersionRef.current;

    const stillCurrent = () =>

      isCurrentSession(session) &&

      loadVersion === loadVersionRef.current;

    loadingRef.current = true;

    setCVLoading(true);

    setCVError("");

    try {

      const items = await cvStorageAPI.list();

      if (!stillCurrent()) return;

      // Database versions remain authoritative.
      // Local drafts are offered separately.

      replaceCVs(items);

      setSaveStates(

        Object.fromEntries(

          items.map(cv => [cv.id, "saved"])

        )

      );

      refreshRecoveryData();

    } catch (error) {

      if (!stillCurrent()) return;

      setCVError(

        error.message ||

        "Unable to load your CVs."

      );

    } finally {

      if (stillCurrent()) {

        loadingRef.current = false;

        setCVLoading(false);

      }

    }

  }


  useEffect(() => {

    if (account) {

      loadCVs();

    }

  }, [account]);


  /* =========================================
     TRACK DATABASE OPERATIONS
  ========================================= */

  function startOperation(key) {

    const session = requireReadySession();

    if (operationsRef.current.has(key)) {

      throw new Error(
        "This operation is already in progress."
      );

    }

    operationsRef.current.add(key);

    return session;

  }


  function finishOperation(key, session) {

    if (session === sessionRef.current) {

      operationsRef.current.delete(key);

    }

  }


  function assertSession(session) {

    if (!isCurrentSession(session)) {

      throw new Error(
        "Your session has changed."
      );

    }

  }


  /* =========================================
     CREATE CV IN MYSQL
  ========================================= */

  async function createCV(options = {}) {

    const key = "create";

    const session = startOperation(key);

    try {

      const preferences = getPreferences();

      const cv = blankCV();

      if (

        templates.some(

          item => item.id === preferences.template

        )

      ) {

        cv.template = preferences.template;

      }

      if (

        typeof preferences.accent === "string" &&

        /^#[0-9a-fA-F]{6}$/.test(
          preferences.accent
        )

      ) {

        cv.accent = preferences.accent;

      }

      if (

        ["Inter", "Arial", "Georgia"].includes(
          preferences.font
        )

      ) {

        cv.font = preferences.font;

      }

      if (

        ["pdf", "docx"].includes(
          preferences.exportFormat
        )

      ) {

        cv.exportFormat = preferences.exportFormat;

      }

      if (

        templates.some(

          item => item.id === options.template

        )

      ) {

        cv.template = options.template;

      }

      const saved = await cvStorageAPI.create(cv);

      assertSession(session);

      addSavedCV(saved);

      return saved.id;

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     SAVE PENDING CV CHANGES
  ========================================= */

  async function saveCV(id) {
    if (operationsRef.current.has(`delete:${id}`)) {
      return;
    }


    const session = requireSession();

    const userId = accountRef.current.id;

    const timer = timersRef.current.get(id);

    if (timer) {

      clearTimeout(timer);

      timersRef.current.delete(id);

    }

    const existing = requestsRef.current.get(id);

    if (existing) {

      await existing;

      assertSession(session);

      if (pendingRef.current.has(id)) {

        return saveCV(id);

      }

      return;

    }

    const draft = pendingRef.current.get(id);

    if (!draft) return;

    setSaveStatus(id, "saving");

    const request = (async () => {

      try {

        const saved = await cvStorageAPI.update(
          id,
          draft
        );

        assertSession(session);

        if (pendingRef.current.get(id) === draft) {

          pendingRef.current.delete(id);

          backupFailuresRef.current.delete(id);

          replaceOneCV(saved);

          setSaveStatus(id, "saved");

          try {

            removePendingDraft(userId, id);

          } catch {

            setToast(

              "CV saved, but local draft cleanup failed."

            );

          }

        } else {

          setSaveStatus(id, "unsaved");

        }

      } catch (error) {

        if (isCurrentSession(session)) {

          setSaveStatus(id, "error");

          setToast(

            error.message ||

            "Unable to save CV."

          );

        }

        throw error;

      }

    })();

    requestsRef.current.set(id, request);

    try {

      await request;

    } finally {

      if (

        requestsRef.current.get(id) === request

      ) {

        requestsRef.current.delete(id);

      }

    }

    assertSession(session);

    if (pendingRef.current.has(id)) {

      return saveCV(id);

    }

  }


  /* =========================================
     UPDATE CV AND SCHEDULE AUTOMATIC SAVE
  ========================================= */

  function updateCV(id, fn) {

    let session;

    try {

      session = requireReadySession();

    } catch (error) {

      setToast(error.message);

      return;

    }

    if (

      operationsRef.current.has(`delete:${id}`) ||

      operationsRef.current.has(`duplicate:${id}`)

    ) {

      setToast(
        "Please wait for the current CV operation."
      );

      return;

    }

    const original = cvsRef.current.find(

      cv => cv.id === id

    );

    if (!original) return;


    // Do not overwrite an unresolved older draft.

    if (

      recoverableDrafts.some(
        draft => draft.id === id
      )

    ) {

      setToast(

        "Recover or discard the older draft in My CVs before editing this CV."

      );

      return;

    }

    const updated = {

      ...fn(original),

      id,

      updatedAt: new Date().toISOString()

    };

    if (typeof updated.name === "string") {

      updated.name = updated.name.slice(0, 100);

    }

    replaceOneCV(updated);

    pendingRef.current.set(id, updated);

    setSaveStatus(id, "unsaved");

    try {

      savePendingDraft(

        accountRef.current.id,

        updated

      );

      backupFailuresRef.current.delete(id);

    } catch {

      backupFailuresRef.current.add(id);

      setToast(

        "Local draft backup failed. Keep this page open until your CV is saved."

      );

    }

    const oldTimer = timersRef.current.get(id);

    if (oldTimer) {

      clearTimeout(oldTimer);

    }

    const timer = setTimeout(() => {

      timersRef.current.delete(id);

      if (isCurrentSession(session)) {

        saveCV(id).catch(() => {});

      }

    }, CV_SAVE_DELAY);

    timersRef.current.set(id, timer);

  }


  /* =========================================
     DUPLICATE CV
  ========================================= */

  async function duplicateCV(id) {

    const key = `duplicate:${id}`;

    if (operationsRef.current.has(`delete:${id}`)) {

      throw new Error(
        "This CV is being deleted."
      );

    }

    const session = startOperation(key);

    try {

      await saveCV(id);

      assertSession(session);

      const duplicate =
        await cvStorageAPI.duplicate(id);

      assertSession(session);

      addSavedCV(duplicate);

      return duplicate.id;

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     DELETE CV
  ========================================= */

  async function deleteCV(id) {

    const key = `delete:${id}`;

    if (

      operationsRef.current.has(`duplicate:${id}`)

    ) {

      throw new Error(
        "This CV is being duplicated."
      );

    }

    const session = startOperation(key);

    const userId = accountRef.current.id;

    try {

      const timer = timersRef.current.get(id);

      if (timer) {

        clearTimeout(timer);

        timersRef.current.delete(id);

      }

      const existing = requestsRef.current.get(id);

      if (existing) {

        await existing.catch(() => {});

      }

      assertSession(session);

      await cvStorageAPI.remove(id);

      assertSession(session);

      pendingRef.current.delete(id);

      backupFailuresRef.current.delete(id);

      replaceCVs(

        cvsRef.current.filter(cv => cv.id !== id)

      );

      try {

        // Preserve unresolved recovery drafts.

        if (

          !recoverableDrafts.some(
            draft => draft.id === id
          )

        ) {

          removePendingDraft(userId, id);

        }

      } catch {

        setToast(

          "CV deleted, but local draft cleanup failed."

        );

      }

      setSaveStates(previous => {

        const next = { ...previous };

        delete next[id];

        return next;

      });

      refreshRecoveryData();

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     IMPORT PDF OR WORD CV
  ========================================= */

  async function importCV(draft) {

    const key = "import";

    const session = startOperation(key);

    try {

      const prepared = prepareCVForImport(draft);

      const saved =
        await cvStorageAPI.create(prepared);

      assertSession(session);

      addSavedCV(saved);

      return saved.id;

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     MIGRATE OLD BROWSER CV
  ========================================= */

  async function migrateLegacyCV(legacyId) {

    const id = String(legacyId);

    const key = `migration:${id}`;

    const session = startOperation(key);

    const userId = accountRef.current.id;

    try {

      if (migratedRef.current.has(id)) {

        throw new Error(
          "This CV has already been migrated."
        );

      }

      const legacy = readUnmigratedLegacyCVs(
        userId
      ).find(cv => String(cv.id) === id);

      if (!legacy) {

        throw new Error(
          "This CV is unavailable or already migrated."
        );

      }

      const prepared = prepareCVForImport(legacy);

      const saved =
        await cvStorageAPI.create(prepared);

      assertSession(session);

      migratedRef.current.add(id);

      addSavedCV(saved);

      try {

        markLegacyMigrated(

          userId,

          id,

          saved.id

        );

      } catch {

        setToast(

          "CV migrated, but migration history could not be saved."

        );

      }

      setLegacyCVs(previous =>

        previous.filter(

          cv => String(cv.id) !== id

        )

      );

      return saved.id;

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     RECOVER UNSAVED DRAFT AS NEW CV
  ========================================= */

  async function recoverDraftAsCopy(draftId) {

    const id = String(draftId);

    const key = `recovery:${id}`;

    const session = startOperation(key);

    const userId = accountRef.current.id;

    try {

      if (

        pendingRef.current.has(id) ||

        requestsRef.current.has(id) ||

        recoveredRef.current.has(id)

      ) {

        throw new Error(
          "This draft is already active or recovered."
        );

      }

      const draft = readRecoverableDrafts(
        userId
      ).find(cv => cv.id === id);

      if (!draft) {

        throw new Error(
          "Recovery draft was not found."
        );

      }

      const prepared = prepareCVForImport(

        draft,

        " (Recovered)"

      );

      const saved =
        await cvStorageAPI.create(prepared);

      assertSession(session);

      recoveredRef.current.add(id);

      addSavedCV(saved);

      try {

        removePendingDraft(userId, id);

      } catch {

        setToast(

          "Draft recovered, but local draft cleanup failed."

        );

      }

      setRecoverableDrafts(previous =>

        previous.filter(cv => cv.id !== id)

      );

      return saved.id;

    } finally {

      finishOperation(key, session);

    }

  }


  /* =========================================
     DISCARD UNRESOLVED LOCAL DRAFT
  ========================================= */

  function discardRecoveryDraft(draftId) {

    requireReadySession();

    const id = String(draftId);

    if (

      pendingRef.current.has(id) ||

      requestsRef.current.has(id) ||

      operationsRef.current.has(`recovery:${id}`)

    ) {

      throw new Error(

        "This draft is currently being saved or recovered."

      );

    }

    removePendingDraft(

      accountRef.current.id,

      id

    );

    setRecoverableDrafts(previous =>

      previous.filter(cv => cv.id !== id)

    );

  }


  /* =========================================
     SAVE ALL PENDING CVS
  ========================================= */

  async function saveAllCVs() {

    requireSession();

    const ids = [

      ...new Set([

        ...pendingRef.current.keys(),

        ...requestsRef.current.keys()

      ])

    ];

    await Promise.all(

      ids.map(id => saveCV(id))

    );

  }


  /* =========================================
     NORMAL AND LOCAL LOGOUT
  ========================================= */

  async function logout(options = {}) {

    if (logoutRef.current) return false;

    if (operationsRef.current.size) {

      setToast(

        "Please wait for the current CV operation to finish."

      );

      return false;

    }

    logoutRef.current = true;

    const session = sessionRef.current;

    try {

      if (options.localOnly) {
        timersRef.current.forEach(timer => clearTimeout(timer));
        timersRef.current.clear();


        // Ensure every active draft has a local backup
        // before clearing the current session.

        try {

          if (requestsRef.current.size) {

            await Promise.allSettled(

              [...requestsRef.current.values()]

            );

          }

          if (session !== sessionRef.current) {

            return false;

          }

          for (const draft of pendingRef.current.values()) {

            savePendingDraft(

              accountRef.current.id,

              draft

            );

          }

        } catch {

          setToast(

            "Local sign-out cancelled because your drafts could not be backed up."

          );

          return false;

        }

        clearToken();

        setAccount(null);

        setAuthLoading(false);

        setToast(

          "Signed out locally. Unsaved drafts are retained on this browser."

        );

        return true;

      }

      try {

        if (

          pendingRef.current.size ||

          requestsRef.current.size

        ) {

          await saveAllCVs();

        }

      } catch {

        setToast(

          "Logout cancelled because some CV changes could not be saved."

        );

        return false;

      }

      if (session !== sessionRef.current) {

        return false;

      }

      let logoutError = null;

      try {

        if (getToken()) {

          await authAPI.logout();

        }

      } catch (error) {

        logoutError = error;

      }

      clearToken();

      setAccount(null);

      setAuthLoading(false);

      if (

        logoutError &&

        logoutError.status !== 401 &&

        logoutError.status !== 403

      ) {

        setToast(

          "Signed out locally. Server logout could not be confirmed."

        );

      } else {

        setToast("Logged out successfully");

      }

      return true;

    } finally {

      logoutRef.current = false;

    }

  }


  /* =========================================
     WARN BEFORE CLOSING WITH UNSAVED CHANGES
  ========================================= */

  useEffect(() => {

    function handleBeforeUnload(event) {

      if (

        pendingRef.current.size ||

        requestsRef.current.size ||

        operationsRef.current.size ||

        backupFailuresRef.current.size

      ) {

        event.preventDefault();

        event.returnValue = "";

      }

    }

    window.addEventListener(

      "beforeunload",

      handleBeforeUnload

    );

    return () => {

      window.removeEventListener(

        "beforeunload",

        handleBeforeUnload

      );

    };

  }, []);


  /* =========================================
     AUTOMATICALLY HIDE NOTIFICATIONS
  ========================================= */

  useEffect(() => {

    if (!toast) return;

    const timer = setTimeout(

      () => setToast(""),

      3500

    );

    return () => clearTimeout(timer);

  }, [toast]);


  /* =========================================
     PROVIDE STORE TO APPLICATION
  ========================================= */

  return (

    <Store.Provider

      value={{

        cvs,

        cvLoading,

        cvError,

        loadCVs,

        account,

        setAccount,

        authLoading,

        authError,

        isAuthenticated: Boolean(

          account && getToken()

        ),

        logout,

        toast,

        setToast,

        createCV,

        updateCV,

        duplicateCV,

        deleteCV,

        importCV,

        saveCV,

        saveAllCVs,

        saveStates,

        legacyCVs,

        recoverableDrafts,

        recoveryError,

        refreshRecoveryData,

        migrateLegacyCV,

        recoverDraftAsCopy,

        discardRecoveryDraft

      }}

    >

      {children}

    </Store.Provider>

  );

}