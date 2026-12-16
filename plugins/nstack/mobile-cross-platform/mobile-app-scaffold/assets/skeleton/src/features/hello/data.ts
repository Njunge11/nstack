import { useQuery } from "@tanstack/react-query";

import { api, problemError } from "@/lib/api";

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
