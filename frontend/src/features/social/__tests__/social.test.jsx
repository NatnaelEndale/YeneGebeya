import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("../../../ui/ui.css", () => ({}));
jest.mock("../../../ui/tokens.css", () => ({}));
jest.mock("../../../ui/Button/Button.css", () => ({}));
jest.mock("../../../ui/Badge/Badge.css", () => ({}));
jest.mock("../../../ui/Card/Card.css", () => ({}));
jest.mock("../../../ui/FormField/FormField.css", () => ({}));
jest.mock("../../../ui/EmptyState/EmptyState.css", () => ({}));
jest.mock("../../../ui/Modal/Modal.css", () => ({}));
jest.mock("../../../ui/Layout/Layout.css", () => ({}));
jest.mock("../social.css", () => ({}));

import CommentsSection from "../CommentsSection";
import CommunityFeed from "../CommunityFeed";

const author = { id: 1, display_name: "Abebe K.", photo_url: null, area: "6 Kilo" };

describe("CommentsSection (K3)", () => {
  test("lists comments, posts a new comment, and deletes own comment", async () => {
    const api = {
      listListingComments: jest.fn().mockResolvedValue({
        items: [
          {
            id: 10,
            author,
            body: "Still available?",
            created_at: "2026-12-20T10:00:00Z",
          },
        ],
        total: 1,
      }),
      addListingComment: jest.fn().mockResolvedValue({
        id: 11,
        author,
        body: "Yes, pick up at 6 Kilo.",
        created_at: "2026-12-20T11:00:00Z",
      }),
      deleteComment: jest.fn().mockResolvedValue(null),
    };

    render(
      <CommentsSection
        listingId={5}
        listingOwnerId={2}
        currentUserId={1}
        isAuthenticated
        api={api}
      />,
    );

    expect(await screen.findByText("Still available?")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a comment"), {
      target: { value: "Yes, pick up at 6 Kilo." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));

    expect(await screen.findByText("Yes, pick up at 6 Kilo.")).toBeInTheDocument();
    expect(api.addListingComment).toHaveBeenCalledWith(5, "Yes, pick up at 6 Kilo.");

    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await waitFor(() => expect(api.deleteComment).toHaveBeenCalledWith(10));
  });
});

describe("CommunityFeed (K3)", () => {
  test("publishes a post and opens its comment thread", async () => {
    const api = {
      listPosts: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      createPost: jest.fn().mockResolvedValue({
        id: 20,
        author,
        body: "Anyone have physics notes?",
        image_url: null,
        comment_count: 0,
        created_at: "2026-12-20T12:00:00Z",
      }),
      deletePost: jest.fn().mockResolvedValue(null),
      listPostComments: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      addPostComment: jest.fn().mockResolvedValue({
        id: 30,
        author,
        body: "Check 5 Kilo library!",
        created_at: "2026-12-20T12:05:00Z",
      }),
      deleteComment: jest.fn().mockResolvedValue(null),
    };

    render(<CommunityFeed currentUserId={1} isAuthenticated api={api} />);

    expect(await screen.findByText("No community posts yet")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Share an update or request"), {
      target: { value: "Anyone have physics notes?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(await screen.findByText("Anyone have physics notes?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Comments (0)" }));
    fireEvent.change(await screen.findByLabelText("Reply"), {
      target: { value: "Check 5 Kilo library!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));

    expect(await screen.findByText("Check 5 Kilo library!")).toBeInTheDocument();
    expect(api.addPostComment).toHaveBeenCalledWith(20, "Check 5 Kilo library!");
  });
});
