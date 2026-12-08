import { queryOptions } from "@tanstack/react-query";
import { getPinHistory } from "./pins.functions";

export const pinHistoryOptions = queryOptions({
  queryKey: ["pin-history"],
  queryFn: () => getPinHistory(),
  staleTime: 0,
  refetchInterval: 2000,
});