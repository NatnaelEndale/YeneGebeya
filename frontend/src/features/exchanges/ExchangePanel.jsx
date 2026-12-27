import { useEffect, useState } from "react";
import { Badge, Button, Card, FormField } from "../../ui";
import { listMyListings } from "../listings/api";
import { createProposal, listProposals } from "./api";
import "./exchanges.css";

function statusVariant(status) {
  if (status === "accepted" || status === "completed") return "success";
  if (status === "pending") return "exchange";
  return "danger";
}

export default function ExchangePanel({
  listing,
  currentUserId = null,
  isAuthenticated = false,
  onRequireLogin,
  onProposalCreated,
  api = { createProposal, listProposals, listMyListings },
}) {
  const isOwner = currentUserId !== null && listing?.owner?.id === currentUserId;
  const [myItems, setMyItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [message, setMessage] = useState("");
  const [received, setReceived] = useState([]);
  const [busy, setBusy] = useState(false);
  const [sentOk, setSentOk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated || !listing?.id) return undefined;
    let active = true;
    if (isOwner) {
      api
        .listProposals({ box: "received", listingId: listing.id })
        .then((page) => {
          if (active) setReceived(page.items ?? []);
        })
        .catch(() => {});
    } else {
      api
        .listMyListings({ status: "available", pageSize: 50 })
        .then((page) => {
          if (active) {
            setMyItems((page.items ?? []).filter((item) => item.type === "exchange"));
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isOwner, listing?.id]);

  if (!listing || listing.type !== "exchange") return null;

  if (!isAuthenticated) {
    return (
      <Card variant="exchange">
        <div className="ex-row">
          <div>
            <strong>Want to swap for this item?</strong>
            <p className="ex-muted">Sign in to propose an exchange with your items.</p>
          </div>
          <Button type="button" onClick={onRequireLogin}>
            Propose exchange
          </Button>
        </div>
      </Card>
    );
  }

  if (isOwner) {
    return (
      <Card variant="exchange">
        <div className="ex-section">
          <strong>Received exchange offers ({received.length})</strong>
          {received.length === 0 ? (
            <p className="ex-muted">No exchange proposals on this item yet.</p>
          ) : (
            received.map((prop) => (
              <div key={prop.id} className="ex-row">
                <span>
                  <strong>{prop.proposer.display_name}</strong> offered{" "}
                  {prop.offered_listings.map((i) => i.title).join(", ")}
                </span>
                <Badge variant={statusVariant(prop.status)}>{prop.status}</Badge>
              </div>
            ))
          )}
        </div>
      </Card>
    );
  }

  if (listing.status !== "available") return null;

  function toggleItem(id) {
    setSelectedIds((curr) => {
      if (curr.includes(id)) return curr.filter((x) => x !== id);
      if (curr.length >= 5) return curr;
      return [...curr, id];
    });
  }

  async function handlePropose(event) {
    event.preventDefault();
    if (selectedIds.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.createProposal({
        targetListingId: listing.id,
        offeredListingIds: selectedIds,
        message: message.trim(),
      });
      setSentOk(true);
      setSelectedIds([]);
      setMessage("");
      onProposalCreated?.(created);
    } catch (err) {
      setError(err.message || "Could not send proposal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card variant="exchange">
      {sentOk ? (
        <div className="ex-section">
          <strong>Exchange proposal sent</strong>
          <p className="ex-muted">
            Track or manage your offer from the Exchanges screen.
          </p>
        </div>
      ) : (
        <form className="ex-section" onSubmit={handlePropose}>
          <strong>Propose an exchange (pick 1 to 5 of your available items)</strong>
          {myItems.length === 0 ? (
            <p className="ex-muted">
              You need at least one available listing to propose an exchange.
            </p>
          ) : (
            <div className="ex-offer-grid">
              {myItems.map((item) => (
                <label key={item.id} className="ex-offer-option">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleItem(item.id)}
                  />
                  <span>
                    {item.title} ({item.type})
                  </span>
                </label>
              ))}
            </div>
          )}

          <FormField
            label="Message (optional)"
            name={`ex-msg-${listing.id}`}
            type="textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            helperText="Maximum 500 characters"
          />

          {error && (
            <p role="alert" className="ex-error">
              {error}
            </p>
          )}

          <div>
            <Button
              type="submit"
              loading={busy}
              disabled={selectedIds.length === 0 || message.length > 500 || busy}
            >
              Send proposal
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
