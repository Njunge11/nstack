import { useMutation, useQuery } from "@tanstack/react-query";

import { api, problemError } from "@/lib/api";

import type { NewGreeting } from "./input";

export function useGreeting() {
  return useQuery({
    queryKey: ["hello"],
    queryFn: async () => {
      const res = await api.hello.$get();
      if (!res.ok) throw await problemError(res);
      return res.json();
    },
  });
}

export function useAddGreeting() {
  return useMutation({
    mutationFn: async (json: NewGreeting) => {
      const res = await api.hello.$post({ json });
      if (!res.ok) throw await problemError(res);
      return res.json();
    },
  });
}
