import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";

export function useGreeting() {
  return useQuery({
    queryKey: ["hello"],
    queryFn: async () => {
      const res = await api.hello.$get();
      if (!res.ok) throw new Error(`GET /hello failed: ${res.status}`);
      return res.json();
    },
  });
}
