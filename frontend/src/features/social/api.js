// Community API calls matching docs/openapi.json (tag "community").
// Temporary until S5 generates the shared client in src/api/.

const settings = {
  baseUrl: "/api/v1",
  getToken: () => null,
  onUnauthorized: null,
};

export function configureSocialApi(options) {
  Object.assign(settings, options);
}

export class SocialApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "SocialApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, { query, body, formData } = {}) {
  const url = new URL(`${settings.baseUrl}${path}`, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });
  const headers = { Accept: "application/json" };
  const token = settings.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: formData ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch {
    throw new SocialApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) settings.onUnauthorized?.();
    const error = data?.error ?? {};
    throw new SocialApiError(
      response.status,
      error.code ?? "UNKNOWN_ERROR",
      error.message ?? "Something went wrong. Please try again.",
    );
  }
  return data;
}

export const listListingComments = (listingId, { page = 1, pageSize = 20 } = {}) =>
  request("GET", `/listings/${listingId}/comments`, {
    query: { page, page_size: pageSize },
  });

export const addListingComment = (listingId, body) =>
  request("POST", `/listings/${listingId}/comments`, { body: { body } });

export const deleteComment = (commentId) =>
  request("DELETE", `/comments/${commentId}`);

export const listPosts = ({ page = 1, pageSize = 20 } = {}) =>
  request("GET", "/posts", { query: { page, page_size: pageSize } });

export const createPost = (body, imageFile) => {
  const formData = new FormData();
  formData.append("body", body);
  if (imageFile) formData.append("image", imageFile);
  return request("POST", "/posts", { formData });
};

export const deletePost = (postId) => request("DELETE", `/posts/${postId}`);

export const listPostComments = (postId, { page = 1, pageSize = 20 } = {}) =>
  request("GET", `/posts/${postId}/comments`, {
    query: { page, page_size: pageSize },
  });

export const addPostComment = (postId, body) =>
  request("POST", `/posts/${postId}/comments`, { body: { body } });
