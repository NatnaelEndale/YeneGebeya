import { useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, FormField } from "../../ui";
import {
  addPostComment,
  createPost,
  deleteComment,
  deletePost,
  listPostComments,
  listPosts,
} from "./api";
import "./social.css";

function PostThread({ postId, currentUserId, isAuthenticated, onRequireLogin, onCountChange, api }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .listPostComments(postId)
      .then((res) => {
        if (active) setComments(res.items ?? []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load comments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, postId]);

  async function handleAdd(event) {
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
      const created = await api.addPostComment(postId, text);
      setComments((curr) => [...curr, created]);
      onCountChange(1);
      setBody("");
    } catch (err) {
      setError(err.message || "Could not add comment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(commentId) {
    setError("");
    try {
      await api.deleteComment(commentId);
      setComments((curr) => curr.filter((c) => c.id !== commentId));
      onCountChange(-1);
    } catch (err) {
      setError(err.message || "Could not delete comment.");
    }
  }

  return (
    <div className="sc-thread">
      {loading && <span className="sc-meta">Loading replies...</span>}
      {error && (
        <p role="alert" className="sc-error">
          {error}
        </p>
      )}
      {comments.map((comment) => (
        <div key={comment.id} className="sc-form" style={{ gap: 2 }}>
          <div className="sc-row">
            <strong>{comment.author.display_name}</strong>
            {isAuthenticated && comment.author.id === currentUserId && (
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={() => handleDelete(comment.id)}
              >
                Delete
              </Button>
            )}
          </div>
          <p className="sc-comment-body">{comment.body}</p>
        </div>
      ))}
      {isAuthenticated ? (
        <form className="sc-form" onSubmit={handleAdd}>
          <FormField
            label="Reply"
            name={`post-reply-${postId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write a reply..."
          />
          <div>
            <Button
              type="submit"
              size="small"
              loading={busy}
              disabled={!body.trim() || body.length > 500 || busy}
            >
              Reply
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="secondary" size="small" onClick={onRequireLogin}>
          Sign in to reply
        </Button>
      )}
    </div>
  );
}

const defaultApi = {
  listPosts,
  createPost,
  deletePost,
  listPostComments,
  addPostComment,
  deleteComment,
};

// Community feed screen (K3, FR-SI-06..08).
export default function CommunityFeed({
  currentUserId = null,
  isAuthenticated = false,
  onRequireLogin,
  api = defaultApi,
}) {
  const [posts, setPosts] = useState([]);
  const [body, setBody] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [openPostId, setOpenPostId] = useState(null);
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const previewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : ""),
    [imageFile],
  );

  useEffect(() => {
    let active = true;
    api
      .listPosts()
      .then((result) => {
        if (!active) return;
        setPosts(result.items ?? []);
        setError("");
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load community feed.");
        setStatus("error");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function handlePublish(event) {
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
      const created = await api.createPost(text, imageFile);
      setPosts((curr) => [created, ...curr]);
      setBody("");
      setImageFile(null);
    } catch (err) {
      setError(err.message || "Could not publish post.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePost(postId) {
    setError("");
    try {
      await api.deletePost(postId);
      setPosts((curr) => curr.filter((p) => p.id !== postId));
    } catch (err) {
      setError(err.message || "Could not delete post.");
    }
  }

  const adjustCommentCount = (postId, delta) => {
    setPosts((curr) =>
      curr.map((p) =>
        p.id === postId
          ? { ...p, comment_count: Math.max(0, p.comment_count + delta) }
          : p,
      ),
    );
  };

  return (
    <section className="sc-section" aria-labelledby="community-feed-title">
      <h2 id="community-feed-title" className="sc-title">
        Community feed
      </h2>

      <Card>
        {!isAuthenticated ? (
          <div className="sc-row">
            <span className="sc-meta">Sign in to share a post with the community.</span>
            <Button type="button" size="small" onClick={onRequireLogin}>
              Sign in to post
            </Button>
          </div>
        ) : (
          <form className="sc-form" onSubmit={handlePublish}>
            <FormField
              label="Share an update or request"
              name="community-post-body"
              type="textarea"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Ask a question, share tips, or post what you're looking for..."
            />
            <div className="sc-row">
              <label className="sc-meta">
                Optional image (JPEG/PNG/WebP, max 5 MB){" "}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
                />
              </label>
              <Button
                type="submit"
                size="small"
                loading={busy}
                disabled={!body.trim() || body.length > 2000 || busy}
              >
                Publish
              </Button>
            </div>
            {previewUrl && (
              <div className="sc-file-preview">
                <img
                  src={previewUrl}
                  alt="Selected preview"
                  style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }}
                />
                <span>{imageFile?.name}</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  onClick={() => setImageFile(null)}
                >
                  Remove
                </Button>
              </div>
            )}
          </form>
        )}
      </Card>

      {error && (
        <p role="alert" className="sc-error">
          {error}
        </p>
      )}

      {status === "loading" && <p role="status">Loading community posts...</p>}

      {status === "ready" && posts.length === 0 && (
        <EmptyState
          title="No community posts yet"
          description="Start a conversation or ask for an item you need."
        />
      )}

      {posts.length > 0 && (
        <ul className="sc-list">
          {posts.map((post) => {
            const expanded = openPostId === post.id;
            return (
              <li key={post.id}>
                <Card>
                  <div className="sc-form">
                    <div className="sc-row">
                      <strong>{post.author.display_name}</strong>
                      <span className="sc-meta">
                        {new Date(post.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="sc-comment-body">{post.body}</p>
                    {post.image_url && (
                      <img className="sc-post-image" src={post.image_url} alt="" />
                    )}
                    <div className="sc-row">
                      <Button
                        type="button"
                        variant="secondary"
                        size="small"
                        onClick={() => setOpenPostId(expanded ? null : post.id)}
                      >
                        {expanded
                          ? "Hide comments"
                          : `Comments (${post.comment_count})`}
                      </Button>
                      {isAuthenticated && post.author.id === currentUserId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="small"
                          onClick={() => handleDeletePost(post.id)}
                        >
                          Delete post
                        </Button>
                      )}
                    </div>
                    {expanded && (
                      <PostThread
                        postId={post.id}
                        currentUserId={currentUserId}
                        isAuthenticated={isAuthenticated}
                        onRequireLogin={onRequireLogin}
                        onCountChange={(delta) => adjustCommentCount(post.id, delta)}
                        api={api}
                      />
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
