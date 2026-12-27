import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "../../ui";
import {
  acceptProposal,
  cancelExchange,
  confirmExchange,
  listProposals,
  rejectProposal,
  withdrawProposal,
} from "./api";
import "./exchanges.css";

function statusVariant(status) {
  if (status === "accepted" || status === "completed") return "success";
  if (status === "pending") return "exchange";
  return "danger";
}

export default function MyExchangesPage({
  onOpenListing,
  api = {
    listProposals,
    acceptProposal,
    rejectProposal,
    withdrawProposal,
    confirmExchange,
    cancelExchange,
  },
}) {
  const [box, setBox] = useState("received");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .listProposals({ box })
      .then((page) => {
        if (!active) return;
        setItems(page.items ?? []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load exchanges.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box, reloadKey]);

  async function run(proposalId, fn) {
    setBusyId(proposalId);
    setError("");
    try {
      await fn(proposalId);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message || "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="ex-section" aria-labelledby="exchanges-title">
      <div className="ex-row">
        <h2 id="exchanges-title" style={{ margin: 0 }}>
          Exchanges
        </h2>
        <div className="ex-tabs" role="tablist">
          <Button
            size="small"
            variant={box === "received" ? "primary" : "secondary"}
            onClick={() => setBox("received")}
          >
            Received
          </Button>
          <Button
            size="small"
            variant={box === "sent" ? "primary" : "secondary"}
            onClick={() => setBox("sent")}
          >
            Sent
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="ex-error">
          {error}
        </p>
      )}

      {loading && <p role="status">Loading exchanges...</p>}

      {!loading && items.length === 0 && (
        <EmptyState
          title={`No ${box} exchange proposals`}
          description="Browse Exchange listings to propose a swap."
        />
      )}

      <div className="ex-list">
        {items.map((prop) => {
          const isBusy = busyId === prop.id;
          const iConfirmed =
            prop.my_role === "owner"
              ? prop.owner_confirmed
              : prop.proposer_confirmed;
          return (
            <Card key={prop.id}>
              <div className="ex-section">
                <div className="ex-row">
                  <strong>
                    For:{" "}
                    <button
                      type="button"
                      style={{
                        border: 0,
                        background: "transparent",
                        padding: 0,
                        color: "var(--yg-primary)",
                        font: "inherit",
                        cursor: "pointer",
                      }}
                      onClick={() => onOpenListing?.(prop.target_listing.id)}
                    >
                      {prop.target_listing.title}
                    </button>
                  </strong>
                  <Badge variant={statusVariant(prop.status)}>{prop.status}</Badge>
                </div>

                <p className="ex-muted">
                  Offered:{" "}
                  {prop.offered_listings.map((item) => item.title).join(", ")} ·{" "}
                  {prop.my_role === "owner"
                    ? `From ${prop.proposer.display_name}`
                    : `To ${prop.owner.display_name}`}
                </p>

                {prop.message && <p style={{ margin: 0 }}>{prop.message}</p>}

                {prop.status === "accepted" && (
                  <p className="ex-muted">
                    Handover confirmation — Proposer:{" "}
                    {prop.proposer_confirmed ? "Confirmed" : "Pending"} · Owner:{" "}
                    {prop.owner_confirmed ? "Confirmed" : "Pending"}
                  </p>
                )}

                <div className="ex-actions">
                  {prop.status === "pending" && prop.my_role === "owner" && (
                    <>
                      <Button
                        size="small"
                        disabled={isBusy}
                        onClick={() => run(prop.id, api.acceptProposal)}
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={isBusy}
                        onClick={() => run(prop.id, api.rejectProposal)}
                      >
                        Reject
                      </Button>
                    </>
                  )}

                  {prop.status === "pending" && prop.my_role === "proposer" && (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => run(prop.id, api.withdrawProposal)}
                    >
                      Withdraw
                    </Button>
                  )}

                  {prop.status === "accepted" && (
                    <>
                      <Button
                        size="small"
                        disabled={isBusy || iConfirmed}
                        onClick={() => run(prop.id, api.confirmExchange)}
                      >
                        {iConfirmed ? "Confirmed" : "Confirm handover"}
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={isBusy}
                        onClick={() => run(prop.id, api.cancelExchange)}
                      >
                        Cancel exchange
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
