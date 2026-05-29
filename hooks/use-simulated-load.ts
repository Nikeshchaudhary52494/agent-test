"use client";
import { useState, useEffect } from "react";

/**
 * Simulates an API loading state for a given duration.
 * Useful for demonstrating loading skeletons using mock data.
 */
export function useSimulatedLoad(ms: number = 800) {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), ms);
    return () => clearTimeout(timer);
  }, [ms]);

  return isLoading;
}
