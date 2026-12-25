import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';

describe('Vaanam app shell', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/search';
  });

  it('renders the search screen with resolved MAA → LHR defaults and navigates to prices', async () => {
    render(<App />);

    // Brand header + nav labels.
    expect(screen.getByText('VAANAM')).toBeInTheDocument();
    expect(screen.getByText('FLIGHT TRACKER')).toBeInTheDocument();

    // Defaults auto-resolve to Chennai (MAA) and London (LHR).
    const fromInput = screen.getByLabelText('From airport') as HTMLInputElement;
    const toInput = screen.getByLabelText('To airport') as HTMLInputElement;
    expect(fromInput.value).toBe('Chennai, India');
    expect(toInput.value).toBe('London, UK');
    expect(screen.getAllByText('MAA').length).toBeGreaterThan(0);
    expect(screen.getAllByText('LHR').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Auto-resolved/i).length).toBe(2);

    // Primary CTA opens the prices tab with the flagship snapshot.
    fireEvent.click(screen.getByRole('button', { name: /search flights/i }));

    await waitFor(() => {
      expect(screen.getByText(/PRICES & TRENDS/i)).toBeInTheDocument();
    });
    expect(screen.getByText('₹48,200')).toBeInTheDocument();
    expect(screen.getByText('($580)')).toBeInTheDocument();
    expect(screen.getByText(/LOWEST IN 30 DAYS - BOOK NOW/i)).toBeInTheDocument();
    expect(screen.getByText(/CHEAPEST:/i)).toBeInTheDocument();
    expect(screen.getAllByText('₹42,500').length).toBeGreaterThan(0);
    expect(screen.getAllByText('AI 129').length).toBeGreaterThan(0);
  });
});
