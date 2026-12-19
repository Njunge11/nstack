import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";

import { api, call } from "@/lib/api";

import type { NewGreeting } from "./input";

function greetingQuery() {
  return queryOptions({
    queryKey: ["hello"],
    queryFn: () => call(api.hello.$get()),
  });
}

export function useGreeting() {
  return useQuery(greetingQuery());
}

export function useAddGreeting() {
  return useMutation({
    mutationFn: (json: NewGreeting) => call(api.hello.$post({ json })),
  });
}
