import { queryOptions } from "@tanstack/react-query";
import { listTutorials } from "./tutorials.functions";

export const tutorialsQuery = () => queryOptions({
  queryKey: ["video-tutorials"],
  queryFn: () => listTutorials(),
  staleTime: 5000,
  refetchInterval: 10000,
  refetchIntervalInBackground: false,
});