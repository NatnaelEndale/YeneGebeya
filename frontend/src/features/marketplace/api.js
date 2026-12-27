// Marketplace API calls matching docs/openapi.json (tag "marketplace").
// Temporary until S5 generates the shared client in src/api/.

const settings = {
  baseUrl: "/api/v1",
  getToken: () => null,
};

export function configureMarketplaceApi(options) {
  Object.assign(settings, options);
}

export class MarketplaceApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "MarketplaceApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, query) {
  const url = new URL(`${settings.baseUrl}${path}`, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  const headers = { Accept: "application/json" };
  const token = settings.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new MarketplaceApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error ?? {};
    throw new MarketplaceApiError(
      response.status,
      error.code ?? "UNKNOWN_ERROR",
      error.message ?? "Something went wrong. Please try again.",
    );
  }
  return data;
}

export const browseListings = ({
  q,
  type,
  categoryId,
  condition,
  areaId,
  page = 1,
  pageSize = 20,
} = {}) =>
  request("/listings", {
    q,
    type,
    category_id: categoryId,
    condition,
    area_id: areaId,
    page,
    page_size: pageSize,
  });

export const getListing = (listingId) => request(`/listings/${listingId}`);

export const listUserListings = (userId, { page = 1, pageSize = 20 } = {}) =>
  request(`/users/${userId}/listings`, { page, page_size: pageSize });
