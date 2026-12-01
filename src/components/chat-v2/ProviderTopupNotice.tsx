'use client';

/**
 * Shown under a chat error when our provider account for the model is out of
 * credit (error code PROVIDER_OUT_OF_CREDIT). The team is already alerted
 * automatically; this lets the user add a ping and suggests switching model.
 */

import React, { useState } from 'react';
import { BellRing, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { requestProviderTopup } from '@/lib/support-api';

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'failed'; message: string };

export function ProviderTopupNotice({ provider, model }: { provider?: string; model?: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' });

  const ping = async () => {
    setState({ kind: 'sending' });
    const result = await requestProviderTopup({ provider, model });
    if (result.status === 'sent') {
      setState({ kind: 'sent' });
    } else {
      setState({ kind: 'failed', message: result.message });
    }
  };

  return (
    <div className="mt-2" data-testid="provider-topup-notice">
      <p className="mb-0 text-muted-foreground">Try switching to a different model in the meantime.</p>
      {state.kind === 'sent' ? (
        <p className="mt-2 mb-0 flex items-center" role="status">
          <Check className="h-4 w-4 mr-2" />
          Sent — thanks
        </p>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="mt-2 border-destructive/30 hover:bg-destructive/10"
          onClick={ping}
          disabled={state.kind === 'sending'}
        >
          <BellRing className="h-4 w-4 mr-2" />
          {state.kind === 'sending' ? 'Sending…' : 'Ping the team to top it up'}
        </Button>
      )}
      {state.kind === 'failed' && (
        <p className="mt-2 mb-0 text-xs" role="status">
          {state.message}
        </p>
      )}
    </div>
  );
}
