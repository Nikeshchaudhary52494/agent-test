"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";

export type BalanceStatus = {
  isLoading: boolean;
  hasBalance: boolean;           // true if balance > 0.1
  balance: number;               // raw monetary balance
  isBlocked: boolean;            // true if account is paused / inactive
  reason?: string;               // human-readable reason when blocked
};

/**
 * useBalance
 * Fetches the current workspace organization's balance.
 * Returns `hasBalance: false` when the balance is zero / account is suspended.
 */
export function useBalance(): BalanceStatus {
  const [status, setStatus] = useState<BalanceStatus>({
    isLoading: true,
    hasBalance: true,   // optimistic default — don't block before we know
    balance: 0,
    isBlocked: false,
  });

  const check = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setStatus({ isLoading: false, hasBalance: false, balance: 0, isBlocked: false, reason: "unauthorized" });
        return;
      }

      // Resolve account via profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("account_id")
        .eq("id", user.id)
        .single();

      if (!profile?.account_id) {
        setStatus({ isLoading: false, hasBalance: false, balance: 0, isBlocked: false, reason: "account_not_found" });
        return;
      }

      const { data: account } = await supabase
        .from("accounts")
        .select("purchased_balance, consumed_balance, status")
        .eq("id", profile.account_id)
        .single();

      if (!account) {
        setStatus({ isLoading: false, hasBalance: false, balance: 0, isBlocked: false, reason: "account_data_not_found" });
        return;
      }

      const balance = (Number(account.purchased_balance) || 0) - (Number(account.consumed_balance) || 0);
      const isBlocked = account.status === "paused" || account.status === "inactive";
      const hasBalance = !isBlocked && balance > 0.1;

      let reason: string | undefined;
      if (isBlocked) reason = "Your account has been suspended. Please contact support.";
      else if (!hasBalance) reason = "Insufficient balance. Please top up to continue.";

      setStatus({ isLoading: false, hasBalance, balance, isBlocked, reason });
    } catch (e) {
      // On error, be permissive — don't block user due to a network hiccup
      setStatus({ isLoading: false, hasBalance: true, balance: 0, isBlocked: false });
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return status;
}
