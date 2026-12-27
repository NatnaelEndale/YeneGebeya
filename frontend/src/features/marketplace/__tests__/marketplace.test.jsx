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
jest.mock("../marketplace.css", () => ({}));

import BrowsePage from "../BrowsePage";
import ListingDetailPage from "../ListingDetailPage";

const sampleCard = {
  id: 1,
  title: "Calculus Notes",
  type: "giveaway",
  price: null,
  status: "available",
  area: "6 Kilo",
  category: "Books",
  thumb_url: null,
  created_at: "2026-12-20T10:00:00Z",
};

const sampleDetail = {
  ...sampleCard,
  description: "Full semester notes in neat handwriting.",
  condition: "like_new",
  wanted_description: null,
  closed_reason: null,
  images: [],
  owner: { id: 2, display_name: "Hana M.", photo_url: null, area: "Bole" },
  interest_count: 1,
  my_interest: null,
  viewer_actions: {
    can_edit: false,
    can_express_interest: false,
    can_withdraw_interest: false,
    can_propose_exchange: false,
    can_message: false,
    can_comment: false,
    can_report: false,
  },
};

describe("BrowsePage (M3)", () => {
  test("renders listings with type badges and supports search + filters", async () => {
    const fetchListings = jest
      .fn()
      .mockResolvedValue({ items: [sampleCard], total: 1, page: 1, page_size: 20 });

    render(
      <BrowsePage
        categories={[{ id: 1, name: "Books" }]}
        areas={[{ id: 1, name: "6 Kilo" }]}
        fetchListings={fetchListings}
      />,
    );

    expect(await screen.findByText("Calculus Notes")).toBeInTheDocument();
    expect(screen.getAllByText("Giveaway").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Free").length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText("Search listings"), {
      target: { value: "calculus" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(fetchListings).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: "calculus", page: 1 }),
      ),
    );
  });

  test("shows empty state and clears filters", async () => {
    const fetchListings = jest
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20 });

    render(<BrowsePage fetchListings={fetchListings} />);

    expect(await screen.findByText("No items match your search")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(fetchListings).toHaveBeenCalled();
  });
});

describe("ListingDetailPage (M3)", () => {
  test("renders details, slots, and guest login prompt", async () => {
    const onRequireLogin = jest.fn();
    const fetchListing = jest.fn().mockResolvedValue(sampleDetail);

    render(
      <ListingDetailPage
        listingId={1}
        isAuthenticated={false}
        onRequireLogin={onRequireLogin}
        fetchListing={fetchListing}
        renderGiveawayPanel={() => <div>Giveaway Slot</div>}
        renderComments={() => <div>Comments Slot</div>}
      />,
    );

    expect(await screen.findByText("Calculus Notes")).toBeInTheDocument();
    expect(screen.getByText("Hana M.")).toBeInTheDocument();
    expect(screen.getByText("Giveaway Slot")).toBeInTheDocument();
    expect(screen.getByText("Comments Slot")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "I'm interested" }));
    expect(onRequireLogin).toHaveBeenCalledWith(1);
  });

  test("shows not found page for 404 listings", async () => {
    const fetchListing = jest
      .fn()
      .mockRejectedValue(Object.assign(new Error("Not found"), { status: 404 }));

    render(<ListingDetailPage listingId={99} fetchListing={fetchListing} />);

    expect(await screen.findByText("Listing not found")).toBeInTheDocument();
  });
});
