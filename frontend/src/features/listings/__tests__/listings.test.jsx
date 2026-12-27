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
jest.mock("../listings.css", () => ({}));

import ListingForm from "../ListingForm";
import MyListingsPage from "../MyListingsPage";

describe("ListingForm & MyListingsPage (L5)", () => {
  test("creates a listing via ListingForm", async () => {
    const api = {
      createListing: jest.fn().mockResolvedValue({ id: 10, title: "Graph Theory" }),
      updateListing: jest.fn(),
      uploadListingImage: jest.fn(),
      deleteListingImage: jest.fn(),
    };
    const onSaved = jest.fn();

    render(
      <ListingForm
        open
        areas={[{ id: 1, name: "6 Kilo" }]}
        categories={[{ id: 2, name: "Books" }]}
        onClose={jest.fn()}
        onSaved={onSaved}
        api={api}
      />,
    );

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: "Graph Theory" },
    });
    fireEvent.change(screen.getByLabelText(/^Description/), {
      target: { value: "Clean textbook with solved exercises." },
    });
    fireEvent.change(screen.getByLabelText(/^Price \(ETB\)/), {
      target: { value: "350" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish listing" }));

    await waitFor(() =>
      expect(api.createListing).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Graph Theory",
          type: "sale",
          price: "350",
        }),
      ),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  test("renders MyListingsPage and marks sale as sold", async () => {
    const api = {
      listMyListings: jest.fn().mockResolvedValue({
        items: [
          {
            id: 4,
            title: "Desk Chair",
            type: "sale",
            price: "1200.00",
            status: "available",
            area: "Bole",
            category: "Other",
            thumb_url: null,
          },
        ],
      }),
      closeListing: jest.fn().mockResolvedValue({}),
      deleteListing: jest.fn(),
    };

    render(<MyListingsPage api={api} />);

    expect(await screen.findByText("Desk Chair")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark sold" }));
    await waitFor(() => expect(api.closeListing).toHaveBeenCalledWith(4, "sold"));
  });
});
