"use client";

// React Query hooks for the inference balance page: the balances, the linked
// payment keys, linking one (nonce, CIP-8 signature, link) and unlinking.
// Nothing is fetched while the build flag is off.
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import {
  getInferenceBalance,
  getLinkedOwnerKeys,
  linkOwnerKey,
  requestOwnerLinkNonce,
  unlinkOwnerKey,
  type InferenceBalance,
  type LinkedOwnerKey,
} from './api';
import { isInferenceBalanceEnabled } from './flag';
import { signOwnerLinkMessage, type ConnectedOwnerWallet } from './owner-wallet';

export const inferenceBalanceQueryKey = ['inference-balance'] as const;
export const ownerKeysQueryKey = ['inference-balance', 'owner-keys'] as const;

/** The account's balances; `data` is null when the backend has it off for the account. */
export function useInferenceBalance(): UseQueryResult<InferenceBalance | null> {
  return useQuery({
    queryKey: inferenceBalanceQueryKey,
    queryFn: getInferenceBalance,
    enabled: isInferenceBalanceEnabled(),
    staleTime: 30_000,
    retry: false,
  });
}

export function useLinkedOwnerKeys(): UseQueryResult<LinkedOwnerKey[]> {
  return useQuery({
    queryKey: ownerKeysQueryKey,
    queryFn: getLinkedOwnerKeys,
    enabled: isInferenceBalanceEnabled(),
    staleTime: 30_000,
    retry: false,
  });
}

export interface LinkOwnerKeyInput {
  connected: ConnectedOwnerWallet;
  /** The user ticked "I am not a resident or citizen of the United States or Canada". */
  notUsCaPerson: boolean;
}

/** Links a connected wallet's payment key. No transaction, no funds move. */
export function useLinkOwnerKey(): UseMutationResult<LinkedOwnerKey, unknown, LinkOwnerKeyInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ connected, notUsCaPerson }: LinkOwnerKeyInput) => {
      const nonce = await requestOwnerLinkNonce(connected.address, notUsCaPerson);
      const { signature, key } = await signOwnerLinkMessage(connected, nonce);
      return linkOwnerKey({ address: connected.address, signature, key, notUsCaPerson });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ownerKeysQueryKey }),
  });
}

export function useUnlinkOwnerKey(): UseMutationResult<void, unknown, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyHash: string) => unlinkOwnerKey(keyHash),
    // A 404 also means "not linked any more": refresh either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ownerKeysQueryKey }),
  });
}
