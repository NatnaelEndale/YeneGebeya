import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "../../ui";
import { closeListing, deleteListing, listMyListings } from "./api";
import "./listings.css";

function typeLabel(type) {
  if (type === "giveaway") return "Giveaway";
  if (type === "exchange") return "Exchange";
  return "Sale";
}

function priceText(item) {
  if (item.type === "giveaway") return "Free";
  if (item.type === "exchange") return "Exchange";
  return item.price ? `${item.price} ETB` : "Sale";
}

export default function MyListingsPage({
  onOpenListing,
  onCreateNew,
  onChanged,
  api = { listMyListings, closeListing, deleteListing },
}) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .listMyListings({ status: statusFilter || undefined })
      .then((page) => {
        if (!active) return;
        setItems(page.items ?? []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load your listings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, reloadKey]);

  async function handleClose(item, reason) {
    setError("");
    try {
      await api.closeListing(item.id, reason);
      setReloadKey((k) => k + 1);
      onChanged?.();
    } catch (err) {
      setError(err.message || "Could not update listing.");
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setError("");
    try {
      await api.deleteListing(item.id);
      setReloadKey((k) => k + 1);
      onChanged?.();
    } catch (err) {
      setError(err.message || "Could not delete listing.");
    }
  }

  return (
    <section className="lm-page" aria-labelledby="my-listings-title">
      <div className="lm-header">
        <h2 id="my-listings-title">My Listings</h2>
        <div className="lm-actions">
          <select
            className="lm-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="unavailable">Unavailable</option>
          </select>
          {onCreateNew && (
            <Button size="small" onClick={onCreateNew}>
              + Post item
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="lm-error">
          {error}
        </p>
      )}

      {loading && <p role="status">Loading your listings...</p>}

      {!loading && items.length === 0 && (
        <EmptyState
          title="No listings yet"
          description="Post an item to sell, give away, or exchange."
          action={
            onCreateNew ? (
              <Button size="small" onClick={onCreateNew}>
                + Post item
              </Button>
            ) : null
          }
        />
      )}

      {items.length > 0 && (
        <div className="lm-grid">
          {items.map((item) => (
            <Card key={item.id}>
              <div className="lm-card-body">
                {item.thumb_url && (
                  <img
                    src={item.thumb_url}
                    alt={item.title}
                    style={{
                      width: "100%",
                      height: 140,
                      objectFit: "cover",
                      borderRadius: 8,
                    }}
                  />
                )}
                <div className="lm-meta-row">
                  <Badge variant={item.type}>{typeLabel(item.type)}</Badge>
                  <Badge
                    variant={
                      item.status === "available"
                        ? "success"
                        : item.status === "reserved"
                          ? "exchange"
                          : "danger"
                    }
                  >
                    {item.status}
                  </Badge>
                </div>
                <h3 style={{ margin: 0 }}>{item.title}</h3>
                <p className="lm-muted">
                  {priceText(item)} · {item.area}
                </p>
                <div className="lm-actions">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => onOpenListing?.(item.id)}
                  >
                    Open
                  </Button>
                  {item.status === "available" && item.type === "sale" && (
                    <Button
                      size="small"
                      onClick={() => handleClose(item, "sold")}
                    >
                      Mark sold
                    </Button>
                  )}
                  {item.status === "available" && (
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => handleClose(item, "withdrawn")}
                    >
                      Withdraw
                    </Button>
                  )}
                  {item.status !== "reserved" && (
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => handleDelete(item)}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
