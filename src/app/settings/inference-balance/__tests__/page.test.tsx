import { render, screen } from '@testing-library/react';
import InferenceBalancePage from '../page';

const mockNotFound = jest.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
jest.mock('next/navigation', () => ({ notFound: () => mockNotFound() }));
jest.mock('@/components/inference-balance/InferenceBalancePanel', () => ({
  InferenceBalancePanel: () => <div>balance panel</div>,
}));

const FLAG = 'NEXT_PUBLIC_INFERENCE_BALANCE_ENABLED';
const original = process.env[FLAG];

describe('Settings > Inference balance page', () => {
  afterEach(() => {
    jest.clearAllMocks();
    if (original === undefined) delete process.env[FLAG];
    else process.env[FLAG] = original;
  });

  it.each([undefined, 'false', '1', 'TRUE'])('is a 404 when the build flag is %p', (value) => {
    if (value === undefined) delete process.env[FLAG];
    else process.env[FLAG] = value;
    expect(() => render(<InferenceBalancePage />)).toThrow('NEXT_NOT_FOUND');
    expect(screen.queryByText('balance panel')).not.toBeInTheDocument();
  });

  it('renders the panel when the build flag is "true"', () => {
    process.env[FLAG] = 'true';
    render(<InferenceBalancePage />);
    expect(screen.getByText('balance panel')).toBeInTheDocument();
    expect(mockNotFound).not.toHaveBeenCalled();
  });
});
