const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  };

  if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)) {
    config.body = JSON.stringify(options.body);
  }

  // For file uploads, remove Content-Type to let browser set boundary
  if (options.body instanceof FormData) {
    delete config.headers["Content-Type"];
    config.body = options.body;
  }

  const res = await fetch(url, config);

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(error.detail || `HTTP ${res.status}`);
  }

  // Handle binary responses (PDF, DOCX)
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/pdf") || contentType.includes("application/vnd.openxml")) {
    return res.blob();
  }

  return res.json();
}

// ─── Resume APIs ───
export const resumeAPI = {
  create: (data) => request("/api/resumes/", { method: "POST", body: data }),
  list: (userId) => request(`/api/resumes/?user_id=${userId || ""}`),
  get: (id) => request(`/api/resumes/${id}`),
  update: (id, data) => request(`/api/resumes/${id}`, { method: "PUT", body: data }),
  delete: (id) => request(`/api/resumes/${id}`, { method: "DELETE" }),
};

// ─── AI APIs ───
export const aiAPI = {
  suggest: (resumeId, jobDescription = "") =>
    request("/api/ai/suggest", { method: "POST", body: { resume_id: resumeId, job_description: jobDescription } }),
  refine: (resumeId, userEdits, jobDescription = "") =>
    request("/api/ai/refine", { method: "POST", body: { resume_id: resumeId, user_edits: userEdits, job_description: jobDescription } }),
  finalize: (resumeId, jobDescription = "") =>
    request("/api/ai/finalize", { method: "POST", body: { resume_id: resumeId, job_description: jobDescription } }),
};

// ─── Upload APIs ───
export const uploadAPI = {
  parse: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request("/api/upload/parse", { method: "POST", body: formData });
  },
};

// ─── Payment APIs ───
export const paymentAPI = {
  createOrder: (resumeId, userId) =>
    request("/api/payments/create-order", { method: "POST", body: { resume_id: resumeId, user_id: userId } }),
  verify: (orderId, paymentId, signature) =>
    request("/api/payments/verify", { method: "POST", body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } }),
  status: (orderId) => request(`/api/payments/status/${orderId}`),
};

// ─── Export APIs ───
export const exportAPI = {
  download: async (resumeId, format = "pdf") => {
    const blob = await request("/api/export/download", { method: "POST", body: { resume_id: resumeId, format } });
    // Trigger download
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const ext = format === "docx" ? "docx" : format === "txt" ? "txt" : "pdf";
    a.download = `ATS_Resume.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
