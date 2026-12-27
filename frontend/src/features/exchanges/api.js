// Exchange API calls matching docs/openapi.json (tag "exchanges").

const settings = {
  baseUrl: "/api/v1",
  getToken: () => null,
  onUnauthorized: null,
};

export function configureExchangesApi(options) {
  Object.assign(settings, options);
}

export class ExchangeApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ExchangeApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, { query, body } = {}) {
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
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ExchangeApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) settings.onUnauthorized?.();
    const error = data?.error ?? {};
    throw new ExchangeApiError(
      response.status,
      error.code ?? "UNKNOWN_ERROR",
      error.message ?? "Something went wrong. Please try again.",
    );
  }
  return data;
}

export const listProposals = ({ box, listingId, page = 1, pageSize = 20 }) =>
  request("GET", "/exchanges", {
    query: { box, listing_id: listingId, page, page_size: pageSize },
  });

export const createProposal = ({ targetListingId, offeredListingIds, message }) =>
  request("POST", "/exchanges", {
    body: {
      target_listing_id: targetListingId,
      offered_listing_ids: offeredListingIds,
      message: message || null,
    },
  });

export const acceptProposal = (proposalId) =>
  request("POST", `/exchanges/${proposalId}/accept`);

export const rejectProposal = (proposalId) =>
  request("POST", `/exchanges/${proposalId}/reject`);

export const withdrawProposal = (proposalId) =>
  request("POST", `/exchanges/${proposalId}/withdraw`);

export const confirmExchange = (proposalId) =>
  request("POST", `/exchanges/${proposalId}/confirm`);

export const cancelExchange = (proposalId) =>
  request("POST", `/exchanges/${proposalId}/cancel`);
