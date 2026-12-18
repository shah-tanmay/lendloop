"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { errorText } from "./ui";

export function useClockReady() {
  const ensureToday = useMutation(api.clock.ensureToday);
  const started = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let cancelled = false;
    ensureToday({})
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(errorText(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [ensureToday]);

  return { ready, error };
}

export function useMember() {
  const clock = useClockReady();
  const ensureUser = useMutation(api.users.ensureCurrentUser);
  const started = useRef(false);
  const [synced, setSynced] = useState(false);
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let cancelled = false;
    ensureUser({})
      .then(() => {
        if (!cancelled) setSynced(true);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setSyncError(errorText(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [ensureUser]);

  const me = useQuery(api.users.me, synced ? {} : "skip");
  return {
    ready: clock.ready && synced && me !== undefined,
    me: me ?? null,
    error: syncError || clock.error,
  };
}
