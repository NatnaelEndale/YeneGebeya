import { useEffect, useState } from "react";
import { Button, Card, FormField } from "../../ui";
import {
  addListingComment,
  deleteComment,
  listListingComments,
} from "./api";
import "./social.css";

// Listing comments slot (K3, FR-SI-05) rendered inside ListingDetailPage.
export default function CommentsSection({
  listingId,
  listingOwnerId,
  currentUserId = null,
  isAuthenticated = false,
  onRequireLogin,
  api = { listListingComments, addListingComment, deleteComment },
}) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!listingId) return undefined;
    let active = true;
    api
      .listListingComments(listingId)
      .then((result) => {
        if (!active) return;
        setItems(result.items ?? []);
        setTotal(result.total ?? 0);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load comments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.addListingComment(listingId, text);
      setItems((current) => [...current, created]);
      setTotal((count) => count + 1);
      setBody("");
    } catch (err) {
      setError(err.message || "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(commentId) {
    setError("");
    try {
      await api.deleteComment(commentId);
      setItems((current) => current.filter((c) => c.id !== commentId));
      setTotal((count) => Math.max(0, count - 1));
    } catch (err) {
      setError(err.message || "Could not delete comment.");
    }
  }

  const isListingOwner =
    currentUserId !== null && currentUserId === listingOwnerId;

  return (
    <section className="sc-section" aria-labelledby="listing-comments-title">
      <h3 id="listing-comments-title" className="sc-title">
        Comments ({total})
      </h3>

      <Card>
        {!isAuthenticated ? (
          <div className="sc-row">
            <span className="sc-meta">Sign in to ask a public question.</span>
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={onRequireLogin}
            >
              Sign in to comment
            </Button>
          </div>
        ) : (
          <form className="sc-form" onSubmit={handleSubmit}>
            <FormField
              label="Add a comment"
              name={`comment-${listingId}`}
              type="textarea"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              helperText="Maximum 500 characters"
              error={
                body.length > 500
                  ? "Comment must be 500 characters or fewer"
                  : undefined
              }
            />
            <div>
              <Button
                type="submit"
                size="small"
                loading={busy}
                disabled={!body.trim() || body.length > 500 || busy}
              >
                Post comment
              </Button>
            </div>
          </form>
        )}
      </Card>

      {error && (
        <p role="alert" className="sc-error">
          {error}
        </p>
      )}

      {loading && <p role="status">Loading comments...</p>}

      {!loading && items.length === 0 && (
        <p className="sc-meta">No comments yet. Be the first to ask a question.</p>
      )}

      {items.length > 0 && (
        <ul className="sc-list">
          {items.map((comment) => {
            const canDelete =
              isAuthenticated &&
              (comment.author.id === currentUserId || isListingOwner);
            return (
              <li key={comment.id}>
                <Card>
                  <div className="sc-row">
                    <strong>{comment.author.display_name}</strong>
                    <span className="sc-meta">
                      {new Date(comment.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="sc-comment-body">{comment.body}</p>
                  {canDelete && (
                    <div style={{ marginTop: 8 }}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="small"
                        onClick={() => handleDelete(comment.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
