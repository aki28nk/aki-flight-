import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';

function seedState() {
  const base = {
    tab: 'search',
    search: {
      tripType: 'round',
      fromQuery: '',
      toQuery: '',
      fromAirport: null,
      toAirport: null,
      departDate: '2026-12-30',
      returnDate: '2027-01-06',
      passengers: 1,
      cabin: 'Economy',
      stops: 'any',
    },
    selectedFlightId: null,
    mapLayer: 'standard',
    alerts: [],
    watched: [],
    notifications: { priceDrops: true, flightStatus: true, liveActivities: true, weeklyDigest: false },
    currency: 'INR',
    expenses: [],
    hasSeenIntro: true,
  };
  window.localStorage.setItem('vaanam.state.v3', JSON.stringify(base));
}

describe('Vaanam app shell', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/search';
    seedState();
  });

  it('renders the search screen and navigates to prices after selecting airports', async () => {
    render(<App />);

    expect(screen.getAllByText('VAANAM').length).toBeGreaterThan(0);
    expect(screen.getByText('FLIGHT TRACKER')).toBeInTheDocument();

    const fromInput = screen.getByLabelText('From airport') as HTMLInputElement;
    const toInput = screen.getByLabelText('To airport') as HTMLInputElement;

    fireEvent.change(fromInput, { target: { value: 'MAA' } });
    const fromOptions = await screen.findAllByRole('option');
    fireEvent.pointerDown(fromOptions[0]);
    fireEvent.click(fromOptions[0]);

    fireEvent.change(toInput, { target: { value: 'LHR' } });
    const toOptions = await screen.findAllByRole('option');
    fireEvent.pointerDown(toOptions[0]);
    fireEvent.click(toOptions[0]);

    fireEvent.click(screen.getByRole('button', { name: /search flights/i }));

    await waitFor(() => {
      expect(screen.getByText(/PRICES & TRENDS/i)).toBeInTheDocument();
    }, { timeout: 4000 });

    expect(screen.getByText(/BEST CURRENT FARE/i)).toBeInTheDocument();
  });
});
