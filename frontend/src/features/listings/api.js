// Listing management API calls (L1, L2, L4, L5).

const settings = {
  baseUrl: "/api/v1",
  getToken: () => null,
  onUnauthorized: null,
};

export function configureListingsApi(options) {
  Object.assign(settings, options);
}

export class ListingApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ListingApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, { query, body, formData } = {}) {
  const url = new URL(`${settings.baseUrl}${path}`, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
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
    throw new ListingApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) settings.onUnauthorized?.();
    const error = data?.error ?? {};
    throw new ListingApiError(
      response.status,
      error.code ?? "UNKNOWN_ERROR",
      error.message ?? "Something went wrong. Please try again.",
    );
  }
  return data;
}

export const listMyListings = ({ status, page = 1, pageSize = 20 } = {}) =>
  request("GET", "/me/listings", { query: { status, page, page_size: pageSize } });

export const createListing = (payload) =>
  request("POST", "/listings", { body: payload });

export const updateListing = (listingId, payload) =>
  request("PUT", `/listings/${listingId}`, { body: payload });

export const closeListing = (listingId, reason) =>
  request("POST", `/listings/${listingId}/close`, { body: { reason } });

export const deleteListing = (listingId) =>
  request("DELETE", `/listings/${listingId}`);

export const uploadListingImage = (listingId, file) => {
  const formData = new FormData();
  formData.append("file", file);
  return request("POST", `/listings/${listingId}/images`, { formData });
};

export const deleteListingImage = (listingId, imageId) =>
  request("DELETE", `/listings/${listingId}/images/${imageId}`);
