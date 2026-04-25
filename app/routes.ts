import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("projects/:projectId", "routes/project.tsx"),
  route("filters/:filter", "routes/filter.tsx"),
  route("todos/:todoId", "routes/todo.tsx"),
] satisfies RouteConfig;
