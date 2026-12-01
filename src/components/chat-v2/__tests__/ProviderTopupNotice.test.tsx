/**
 * The "ping the team" notice for PROVIDER_OUT_OF_CREDIT chat errors.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ProviderTopupNotice } from '../ProviderTopupNotice';
import { requestProviderTopup } from '@/lib/support-api';

jest.mock('lucide-react', () => ({
  BellRing: () => <span>BellRing</span>,
  Check: () => <span>Check</span>,
}));

jest.mock('@/lib/support-api', () => ({
  requestProviderTopup: jest.fn(),
}));

const mockTopup = requestProviderTopup as jest.MockedFunction<typeof requestProviderTopup>;

describe('ProviderTopupNotice', () => {
  beforeEach(() => mockTopup.mockReset());

  it('suggests switching model and offers the ping button', () => {
    render(<ProviderTopupNotice provider="anthropic" model="claude-sonnet-5" />);
    expect(screen.getByText(/switching to a different model/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ping the team to top it up/i })).toBeInTheDocument();
  });

  it('sends the provider and model, then thanks the user', async () => {
    mockTopup.mockResolvedValue({ status: 'sent', notified: true });
    render(<ProviderTopupNotice provider="anthropic" model="claude-sonnet-5" />);
    fireEvent.click(screen.getByRole('button', { name: /ping the team/i }));
    await waitFor(() => expect(screen.getByText('Sent — thanks')).toBeInTheDocument());
    expect(mockTopup).toHaveBeenCalledWith({ provider: 'anthropic', model: 'claude-sonnet-5' });
    expect(screen.queryByRole('button', { name: /ping the team/i })).not.toBeInTheDocument();
  });

  it('shows the rate-limit message', async () => {
    mockTopup.mockResolvedValue({ status: 'rate_limited', message: 'Already pinged in the last hour.' });
    render(<ProviderTopupNotice provider="anthropic" />);
    fireEvent.click(screen.getByRole('button', { name: /ping the team/i }));
    await waitFor(() => expect(screen.getByText('Already pinged in the last hour.')).toBeInTheDocument());
  });
});
