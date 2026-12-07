const DEFAULT_BACKEND_ORIGIN =
  "https://cv-tool-api-a6dxewdpa6c2amhf.italynorth-01.azurewebsites.net";

const rawApiUrl = (import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

const API_BASE = rawApiUrl
  ? rawApiUrl.endsWith("/api")
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : `${DEFAULT_BACKEND_ORIGIN}/api`;

const TOKEN_KEY = "cvtool_auth_token";

// ==========================================
// TOKEN MANAGEMENT
// ==========================================

export function getToken() {
  return (
    localStorage.getItem(TOKEN_KEY) ||
    sessionStorage.getItem(TOKEN_KEY)
  );
}

export function saveToken(token, rememberMe = false) {
  clearToken();

  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

// ==========================================
// COMMON API REQUEST
// ==========================================

export async function apiRequest(endpoint, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Cannot connect to the backend server.");
  }

  const contentType = response.headers.get("content-type") || "";

  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(
      data?.error ||
        data?.message ||
        `Request failed (${response.status})`
    );

    error.status = response.status;
    throw error;
  }

  if (!data) {
    throw new Error("Unexpected response from the backend.");
  }

  return data;
}

function post(endpoint, data) {
  return apiRequest(endpoint, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// ==========================================
// AUTHENTICATION API
// ==========================================

export const authAPI = {
  register(name, email, password) {
    return post("/register", {
      name,
      email,
      password,
    });
  },

  verifyOTP(email, otp) {
    return post("/verify-otp", {
      email,
      otp,
    });
  },

  resendOTP(email) {
    return post("/resend-otp", {
      email,
    });
  },

  async login(email, password, rememberMe) {
    const data = await post("/login", {
      email,
      password,
      remember_me: rememberMe,
    });

    if (!data.token) {
      throw new Error(
        "Authentication token was not received."
      );
    }

    saveToken(data.token, rememberMe);

    return data;
  },

  forgotPassword(email) {
    return post("/forgot-password", {
      email,
    });
  },

  verifyResetOTP(email, otp) {
    return post("/verify-reset-otp", {
      email,
      otp,
    });
  },

  resetPassword(email, otp, newPassword) {
    return post("/reset-password", {
      email,
      otp,
      new_password: newPassword,
    });
  },

  getAccount() {
    return apiRequest("/me");
  },

  async logout() {
    try {
      return await apiRequest("/logout", {
        method: "POST",
      });
    } finally {
      clearToken();
    }
  },
};

// ==========================================
// SERVER AND DATABASE HEALTH API
// ==========================================

export const healthAPI = {
  server() {
    return apiRequest("/health");
  },

  database() {
    return apiRequest("/db-health");
  },
};

// ==========================================
// PERSONAL INFORMATION API
// ==========================================

export const personalInfoAPI = {
  async get() {
    try {
      return await apiRequest("/personal-info");
    } catch (error) {
      if (error.status === 404) {
        return null;
      }

      throw error;
    }
  },

  save(profile) {
    return apiRequest("/personal-info", {
      method: "POST",
      body: JSON.stringify(profile),
    });
  },
};

// ==========================================
// PROFILE PHOTO API
// ==========================================

export const profilePhotoAPI = {
  async get() {
    const headers = new Headers();
    const token = getToken();

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    let response;

    try {
      response = await fetch(
        `${API_BASE}/personal-info/photo`,
        {
          headers,
          cache: "no-store",
        }
      );
    } catch {
      throw new Error(
        "Cannot connect to the backend server."
      );
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const data = await response.json().catch(() => null);

      const error = new Error(
        data?.error ||
          data?.message ||
          "Unable to load profile photo."
      );

      error.status = response.status;

      throw error;
    }

    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.startsWith("image/")) {
      throw new Error(
        "Unexpected photo response from the server."
      );
    }

    return await response.blob();
  },

  upload(file) {
    const formData = new FormData();

    formData.append("photo", file);

    return apiRequest("/personal-info/photo", {
      method: "POST",
      body: formData,
    });
  },

  remove() {
    return apiRequest("/personal-info/photo", {
      method: "DELETE",
    });
  },
};

// ==========================================
// REUSABLE REPOSITORY API
// ==========================================

function createRepositoryAPI(endpoint) {
  return {
    async list() {
      const result = await apiRequest(endpoint);
      return result.data;
    },

    create(data) {
      return apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    update(id, data) {
      return apiRequest(`${endpoint}/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },

    remove(id) {
      return apiRequest(`${endpoint}/${id}`, {
        method: "DELETE",
      });
    },
  };
}

// ==========================================
// CV INFORMATION REPOSITORIES
// ==========================================

export const workExperienceAPI =
  createRepositoryAPI("/work-experience");

export const educationAPI =
  createRepositoryAPI("/education");

export const skillsAPI =
  createRepositoryAPI("/skills");

export const languagesAPI =
  createRepositoryAPI("/languages");

export const projectsAPI =
  createRepositoryAPI("/projects");

export const certificatesAPI =
  createRepositoryAPI("/certificates");

// ==========================================
// CV MANAGEMENT API
// ==========================================

export const cvAPI = {
  async list() {
    const result = await apiRequest("/cvs");
    return result.data;
  },

  get(id) {
    return apiRequest(`/cvs/${id}`);
  },

  create(data) {
    return apiRequest("/cvs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update(id, data) {
    return apiRequest(`/cvs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  remove(id) {
    return apiRequest(`/cvs/${id}`, {
      method: "DELETE",
    });
  },

  duplicate(id) {
    return apiRequest(`/cvs/${id}/duplicate`, {
      method: "POST",
    });
  },

  preview(id) {
    return apiRequest(`/cvs/${id}/preview`);
  },
};

export const editorCVAPI = {
  async list() {
    const result = await apiRequest("/editor-cvs");
    return result.data;
  },

  get(id) {
    return apiRequest(`/editor-cvs/${id}`);
  },

  create(data) {
    return apiRequest("/editor-cvs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update(id, data) {
    return apiRequest(`/editor-cvs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  remove(id) {
    return apiRequest(`/editor-cvs/${id}`, {
      method: "DELETE",
    });
  },

  duplicate(id) {
    return apiRequest(`/editor-cvs/${id}/duplicate`, {
      method: "POST",
    });
  },
};
