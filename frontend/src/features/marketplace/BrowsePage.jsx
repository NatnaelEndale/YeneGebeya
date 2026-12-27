import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, FormField } from "../../ui";
import { browseListings } from "./api";
import FilterPanel from "./FilterPanel";
import "./marketplace.css";

const EMPTY_FILTERS = { type: "", categoryId: "", condition: "", areaId: "" };
const PAGE_SIZE = 20;

function typeLabel(type) {
  if (type === "giveaway") return "Giveaway";
  if (type === "exchange") return "Exchange";
  return "Sale";
}

function displayPrice(item) {
  if (item.type === "giveaway") return "Free";
  if (item.type === "exchange") return "Exchange";
  return item.price ? `${item.price} ETB` : "Sale";
}

export default function BrowsePage({
  categories = [],
  areas = [],
  onSelectListing,
  fetchListings = browseListings,
}) {
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(true);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: PAGE_SIZE,
  });
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchListings({
      q: query || undefined,
      type: filters.type || undefined,
      categoryId: filters.categoryId || undefined,
      condition: filters.condition || undefined,
      areaId: filters.areaId || undefined,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((result) => {
        if (!active) return;
        setData(result);
        setError("");
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load listings.");
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [fetchListings, query, filters, page, reloadKey]);

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim().slice(0, 100));
  };

  const handleFilterChange = (next) => {
    setPage(1);
    setFilters(next);
  };

  const clearAll = () => {
    setSearchInput("");
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));

  return (
    <section className="mp-page" aria-labelledby="mp-browse-title">
      <div className="mp-card-meta">
        <h2 id="mp-browse-title" style={{ margin: 0 }}>
          Browse marketplace
        </h2>
        <span>
          {data.total} {data.total === 1 ? "item" : "items"}
        </span>
      </div>

      <form className="mp-search-bar" onSubmit={handleSearch}>
        <div className="mp-search-input">
          <FormField
            label="Search listings"
            name="mp-search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search shoes, textbooks, phones"
          />
        </div>
        <Button type="submit">Search</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShowFilters((open) => !open)}
        >
          {showFilters ? "Hide filters" : "Filter"}
        </Button>
      </form>

      <div className="mp-pills" role="group" aria-label="Listing type">
        {[
          { value: "", label: "All" },
          { value: "sale", label: "Buy" },
          { value: "giveaway", label: "Free" },
          { value: "exchange", label: "Swap" },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            className={`mp-pill ${filters.type === opt.value ? "mp-pill--active" : ""}`}
            onClick={() => handleFilterChange({ ...filters, type: opt.value })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {categories.length > 0 && (
        <div className="mp-cat-strip" role="group" aria-label="Categories">
          <button
            type="button"
            className={`mp-cat-link ${filters.categoryId === "" ? "mp-cat-link--active" : ""}`}
            onClick={() => handleFilterChange({ ...filters, categoryId: "" })}
          >
            All categories
          </button>
          {categories.map((cat) => {
            const active = filters.categoryId === String(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                className={`mp-cat-link ${active ? "mp-cat-link--active" : ""}`}
                onClick={() =>
                  handleFilterChange({
                    ...filters,
                    categoryId: active ? "" : String(cat.id),
                  })
                }
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {showFilters && (
        <FilterPanel
          filters={filters}
          categories={categories}
          areas={areas}
          onChange={handleFilterChange}
          onClear={clearAll}
        />
      )}

      {status === "loading" && <p role="status">Loading listings...</p>}

      {status === "error" && (
        <div role="alert">
          <p className="mp-error">{error}</p>
          <Button type="button" variant="secondary" size="small" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {status === "ready" && data.items.length === 0 && (
        <EmptyState
          title="No items match your search"
          description="Try a different keyword or clear your active filters."
          action={
            <Button type="button" variant="secondary" onClick={clearAll}>
              Clear filters
            </Button>
          }
        />
      )}

      {status === "ready" && data.items.length > 0 && (
        <>
          <div className="mp-grid">
            {data.items.map((item) => (
              <Card key={item.id}>
                <div className="mp-card-body">
                  {item.thumb_url ? (
                    <img className="mp-thumb" src={item.thumb_url} alt={item.title} />
                  ) : (
                    <div className="mp-thumb-placeholder" aria-hidden="true">
                      No photo
                    </div>
                  )}
                  <Badge variant={item.type}>{typeLabel(item.type)}</Badge>
                  <h3 className="mp-card-title">{item.title}</h3>
                  <div className="mp-card-meta">
                    <span className="mp-card-price">{displayPrice(item)}</span>
                    <span>{item.area}</span>
                  </div>
                  <div className="mp-card-meta">
                    <span>{item.category}</span>
                    <span>{new Date(item.created_at).toLocaleDateString()}</span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => onSelectListing?.(item.id)}
                  >
                    View details
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mp-pagination">
              <Button
                type="button"
                variant="secondary"
                size="small"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="mp-muted">
                Page {data.page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="small"
                disabled={data.page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
