import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { ArrivalRow } from "../components/stops/ArrivalRow";
import { FavoriteButton } from "../components/ui/FavoriteButton";
import { SearchPage } from "../pages/SearchPage";
import { LoginPage } from "../pages/LoginPage";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import { api } from "../api/client";
import type { ArrivalItem } from "../types";

function renderWithProviders(ui: JSX.Element) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe("TransitHub Frontend", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renders arrivals list row with live ETA and route badge", () => {
    const arrival: ArrivalItem = {
      bus_id: "bus-1",
      plate_number: "TS-09-UA-1001",
      route_id: "route-1",
      route_number: "10H",
      route_name: "Secunderabad – Hitech City Express",
      route_color: "#6366F1",
      destination: "Gachibowli",
      eta_minutes: 6.4,
      estimated_arrival: new Date(Date.now() + 6 * 60000).toISOString(),
      distance_m: 3100,
      speed_kmh: 30,
      status: "active",
    };

    renderWithProviders(<ArrivalRow arrival={arrival} />);
    expect(screen.getByText("10H")).toBeInTheDocument();
    expect(screen.getByText("To Gachibowli")).toBeInTheDocument();
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    expect(screen.getByText("6 min")).toBeInTheDocument();
  });

  it("toggles favorite button with accessible state", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    renderWithProviders(
      <FavoriteButton isFavorite={false} onToggle={onToggle} stopName="Ameerpet" />
    );

    const btn = screen.getByRole("button", { name: /add ameerpet to favorites/i });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    await user.click(btn);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("searches stops with debounced query", async () => {
    const user = userEvent.setup();
    vi.spyOn(api.stops, "list").mockResolvedValue({
      items: [
        {
          id: "s1",
          name: "Secunderabad Station",
          code: "SEC-01",
          lat: 17.4344,
          lng: 78.5013,
          address: "Station Road",
          created_at: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
    });
    vi.spyOn(api.routes, "list").mockResolvedValue([]);
    const searchSpy = vi.spyOn(api.stops, "search").mockResolvedValue([
      {
        id: "s2",
        name: "Ameerpet",
        code: "AMP-02",
        lat: 17.4375,
        lng: 78.4483,
        address: "Ameerpet X Roads",
        created_at: new Date().toISOString(),
      },
    ]);

    renderWithProviders(<SearchPage />);
    const input = screen.getByRole("searchbox", { name: /search bus stops/i });
    await user.type(input, "Ameer");

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith("Ameer");
    });
    expect(await screen.findByText("Ameerpet")).toBeInTheDocument();
    expect(screen.getByText("AMP-02")).toBeInTheDocument();
  });

  it("validates login form and authenticates user", async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(api.auth, "login").mockResolvedValue({
      access_token: "acc-123",
      refresh_token: "ref-123",
      token_type: "bearer",
      user: {
        id: "u1",
        email: "rider@hyderabad.in",
        name: "Aarav",
        created_at: new Date().toISOString(),
      },
    });

    renderWithProviders(<LoginPage />);

    // Submit empty form -> inline validation error
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email/i);

    // Fill valid credentials
    await user.type(screen.getByLabelText(/email/i), "rider@hyderabad.in");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPassword123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: "rider@hyderabad.in",
        password: "StrongPassword123",
      });
    });
  });
});
