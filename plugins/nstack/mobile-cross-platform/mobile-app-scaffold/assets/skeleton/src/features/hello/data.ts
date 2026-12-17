import { useMutation, useQuery } from "@tanstack/react-query";

import { api, call } from "@/lib/api";

import type { NewGreeting } from "./input";

export function useGreeting() {
  return useQuery({
    queryKey: ["hello"],
    queryFn: () => call(api.hello.$get()),
  });
}

export function useAddGreeting() {
  return useMutation({
    mutationFn: (json: NewGreeting) => call(api.hello.$post({ json })),
  });
}
