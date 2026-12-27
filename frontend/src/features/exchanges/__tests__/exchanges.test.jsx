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
jest.mock("../exchanges.css", () => ({}));

import ExchangePanel from "../ExchangePanel";
import MyExchangesPage from "../MyExchangesPage";

describe("ExchangePanel & MyExchangesPage (E5)", () => {
  test("lets a user select an item and propose an exchange", async () => {
    const api = {
      listMyListings: jest.fn().mockResolvedValue({
        items: [{ id: 10, title: "Linear Algebra", type: "exchange" }],
      }),
      createProposal: jest.fn().mockResolvedValue({ id: 5, status: "pending" }),
      listProposals: jest.fn(),
    };

    render(
      <ExchangePanel
        listing={{
          id: 2,
          type: "exchange",
          status: "available",
          owner: { id: 9, display_name: "Dawit" },
        }}
        currentUserId={1}
        isAuthenticated
        api={api}
      />,
    );

    const checkbox = await screen.findByLabelText("Linear Algebra (exchange)");
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Send proposal" }));

    await waitFor(() =>
      expect(api.createProposal).toHaveBeenCalledWith({
        targetListingId: 2,
        offeredListingIds: [10],
        message: "",
      }),
    );
    expect(await screen.findByText("Exchange proposal sent")).toBeInTheDocument();
  });

  test("lets owner accept a received proposal on MyExchangesPage", async () => {
    const api = {
      listProposals: jest.fn().mockResolvedValue({
        items: [
          {
            id: 7,
            status: "pending",
            message: "Swap?",
            target_listing: { id: 2, title: "Calculator" },
            offered_listings: [{ id: 10, title: "Book" }],
            proposer: { id: 1, display_name: "Abebe" },
            owner: { id: 9, display_name: "Dawit" },
            my_role: "owner",
            proposer_confirmed: false,
            owner_confirmed: false,
          },
        ],
      }),
      acceptProposal: jest.fn().mockResolvedValue({}),
      rejectProposal: jest.fn(),
      withdrawProposal: jest.fn(),
      confirmExchange: jest.fn(),
      cancelExchange: jest.fn(),
    };

    render(<MyExchangesPage api={api} />);

    expect(await screen.findByText("Calculator")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(api.acceptProposal).toHaveBeenCalledWith(7));
  });
});
