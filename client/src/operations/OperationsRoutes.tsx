import type { ComponentProps } from "react";
import IndustriesPage from "./IndustriesPage";
import WorkPage from "./WorkPage";
import { SERVICE_PACKS } from "./service-packs";

export function ServicePlaybooksPage(
  props: Omit<ComponentProps<typeof IndustriesPage>, "packs">
) {
  return <IndustriesPage {...props} packs={SERVICE_PACKS} />;
}

export function WorkQueuePage(
  props: Omit<ComponentProps<typeof WorkPage>, "packs">
) {
  return <WorkPage {...props} packs={SERVICE_PACKS} />;
}
