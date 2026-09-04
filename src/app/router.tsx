import {
  createRootRoute,
  createRoute,
  createRouter,
  useParams,
} from "@tanstack/react-router";
import { AppLayout } from "@/app/AppLayout";
import type { PageId } from "@/domain/page/PageId";
import { PageView } from "@/features/editor/PageView";
import { EmptyState } from "@/features/pages-tree/EmptyState";

const rootRoute = createRootRoute({ component: AppLayout });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: EmptyState,
});

const PageRouteComponent = () => {
  const { pageId } = useParams({ from: "/page/$pageId" });
  return <PageView pageId={pageId as PageId} />;
};

const pageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/page/$pageId",
  component: PageRouteComponent,
});

const routeTree = rootRoute.addChildren([indexRoute, pageRoute]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
