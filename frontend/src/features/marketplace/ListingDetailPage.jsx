import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "../../ui";
import { getListing } from "./api";
import "./marketplace.css";

function typeLabel(type) {
  if (type === "giveaway") return "Giveaway";
  if (type === "exchange") return "Exchange";
  return "Sale";
}

function displayPrice(listing) {
  if (listing.type === "giveaway") return "Free";
  if (listing.type === "exchange") return "Exchange";
  return listing.price ? `${listing.price} ETB` : "Sale";
}

// Listing detail shell (M3). Mounts feature slots exported by other owners:
// GiveawayPanel (G3), ExchangePanel (E5), MessageSellerButton (Y4),
// ReportButton (N6), and CommentsSection (K3).
export default function ListingDetailPage({
  listingId,
  isAuthenticated = false,
  onBack,
  onRequireLogin,
  fetchListing = getListing,
  renderGiveawayPanel,
  renderExchangePanel,
  renderMessageButton,
  renderReportButton,
  renderComments,
  renderOwnerActions,
}) {
  const [listing, setListing] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    setStatus("loading");
    setError("");
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!listingId) return undefined;
    let active = true;
    fetchListing(listingId)
      .then((detail) => {
        if (!active) return;
        setListing(detail);
        setError("");
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setStatus(err.status === 404 ? "not-found" : "error");
        setError(err.message || "Could not load listing.");
      });
    return () => {
      active = false;
    };
  }, [fetchListing, listingId, reloadKey]);

  if (status === "loading") {
    return <p role="status">Loading listing...</p>;
  }

  if (status === "not-found") {
    return (
      <EmptyState
        title="Listing not found"
        description="This item may have been removed, sold, or reserved."
        action={
          onBack ? (
            <Button type="button" variant="secondary" onClick={onBack}>
              Back to browse
            </Button>
          ) : null
        }
      />
    );
  }

  if (status === "error" || !listing) {
    return (
      <div role="alert">
        <p className="mp-error">{error || "Could not load listing."}</p>
        <div className="mp-actions">
          <Button type="button" size="small" onClick={load}>
            Try again
          </Button>
          {onBack && (
            <Button type="button" variant="secondary" size="small" onClick={onBack}>
              Back to browse
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <article className="mp-page" aria-labelledby="mp-detail-title">
      <div className="mp-detail-header">
        {onBack && (
          <Button type="button" variant="secondary" size="small" onClick={onBack}>
            Back to browse
          </Button>
        )}
        <Badge variant={listing.type}>{typeLabel(listing.type)}</Badge>
        <Badge
          variant={
            listing.status === "available"
              ? "success"
              : listing.status === "reserved"
                ? "exchange"
                : "danger"
          }
        >
          {listing.status}
        </Badge>
      </div>

      {listing.images.length > 0 && (
        <div className="mp-detail-gallery">
          {listing.images.map((image) => (
            <img
              key={image.id}
              className="mp-detail-img"
              src={image.url}
              alt={listing.title}
            />
          ))}
        </div>
      )}

      <Card>
        <div className="mp-card-body">
          <h2 id="mp-detail-title" style={{ margin: 0 }}>
            {listing.title}
          </h2>
          <p className="mp-card-price" style={{ margin: 0 }}>
            {displayPrice(listing)}
          </p>
          <p style={{ margin: 0 }}>{listing.description}</p>
          <p className="mp-muted">
            Condition: {listing.condition.replace("_", " ")} · {listing.category} ·{" "}
            {listing.area}
          </p>
          {listing.wanted_description && (
            <p style={{ margin: 0 }}>
              <strong>Wanted in exchange:</strong> {listing.wanted_description}
            </p>
          )}
          <div className="mp-owner">
            <span>
              Posted by <strong>{listing.owner.display_name}</strong>
              {listing.owner.area ? ` · ${listing.owner.area}` : ""}
            </span>
          </div>
          <div className="mp-actions">
            {renderMessageButton
              ? renderMessageButton(listing)
              : !isAuthenticated && (
                  <Button
                    type="button"
                    onClick={() => onRequireLogin?.(listing.id)}
                  >
                    {listing.type === "giveaway"
                      ? "I'm interested"
                      : listing.type === "exchange"
                        ? "Propose exchange"
                        : "Message seller"}
                  </Button>
                )}
            {renderOwnerActions?.(listing, load)}
            {renderReportButton?.(listing)}
          </div>
        </div>
      </Card>

      {listing.type === "giveaway" && renderGiveawayPanel?.(listing, load)}
      {listing.type === "exchange" && renderExchangePanel?.(listing, load)}
      {renderComments?.(listing)}
    </article>
  );
}
