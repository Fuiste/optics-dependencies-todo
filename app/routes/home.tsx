import {
  Form,
  Link,
  useFetcher,
  useLoaderData,
  useNavigation,
  useParams,
} from "react-router";

import { selectSelectedTodo, visibleTodosFold, type AppState } from "../domain/todo";
import { buildTodoService, getStats, type RouteSelection } from "../services/todo-app";

type LoaderArgs = {
  readonly params: Readonly<Record<string, string | undefined>>;
};

type ActionArgs = LoaderArgs & {
  readonly request: Request;
};

const routeSelection = (params: LoaderArgs["params"]): RouteSelection => {
  if (params.projectId !== undefined) {
    return { filter: { kind: "project", projectId: params.projectId } };
  }

  if (params.filter === "active" || params.filter === "completed") {
    return { filter: { kind: params.filter } };
  }

  return {
    filter: { kind: "all" },
    selectedTodoId: params.todoId,
  };
};

const required = (formData: FormData, key: string) => {
  const value = formData.get(key);

  return typeof value === "string" ? value : "";
};

export function meta() {
  return [
    { title: "Optics + Dependencies Todo" },
    {
      name: "description",
      content: "A tiny Todo app powered by @fuiste/optics and @fuiste/dependencies.",
    },
  ];
}

export async function clientLoader({ params }: LoaderArgs) {
  const service = await buildTodoService();

  return service.load(routeSelection(params));
}

export async function clientAction({ params, request }: ActionArgs) {
  const formData = await request.formData();
  const service = await buildTodoService();
  const route = routeSelection(params);
  const intent = required(formData, "intent");

  switch (intent) {
    case "add":
      return service.add(
        {
          title: required(formData, "title"),
          projectId: required(formData, "projectId"),
          tagIds: formData.getAll("tagIds").filter((tag): tag is string => typeof tag === "string"),
          notes: required(formData, "notes"),
        },
        route,
      );
    case "toggle":
      return service.toggle(required(formData, "todoId"), route);
    case "update":
      return service.update(
        required(formData, "todoId"),
        {
          title: required(formData, "title"),
          notes: required(formData, "notes"),
          projectId: required(formData, "projectId"),
          tagIds: formData.getAll("tagIds").filter((tag): tag is string => typeof tag === "string"),
        },
        route,
      );
    case "delete":
      return service.remove(required(formData, "todoId"), route);
    case "complete-visible":
      return service.completeVisible(route);
    case "reset":
      return service.reset();
    default:
      return service.load(route);
  }
}

clientLoader.hydrate = true as const;

export default function Home() {
  const state = useLoaderData<typeof clientLoader>() as AppState;
  const params = useParams();
  const navigation = useNavigation();
  const completeFetcher = useFetcher();
  const stats = getStats(state);
  const visibleTodos = visibleTodosFold.getAll(state);
  const selectedTodo = selectSelectedTodo(state);
  const busy =
    navigation.state !== "idle" || completeFetcher.state !== "idle";

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Kitchen Sink</p>
          <h1>Optics + Dependencies Todo</h1>
        </div>
        <Form method="post">
          <input type="hidden" name="intent" value="reset" />
          <button type="submit" className="ghost-button">
            Reset seed
          </button>
        </Form>
      </header>

      <section className="dashboard" aria-label="Todo summary">
        <Metric label="Total" value={stats.total} />
        <Metric label="Active" value={stats.active} />
        <Metric label="Completed" value={stats.completed} />
        <Metric label="Visible" value={stats.visible} />
      </section>

      <section className="workspace">
        <aside className="sidebar">
          <nav className="nav-list" aria-label="Todo filters">
            <Link to="/" className={params.filter === undefined && params.projectId === undefined && params.todoId === undefined ? "active" : ""}>
              All
            </Link>
            <Link to="/filters/active" className={params.filter === "active" ? "active" : ""}>
              Active
            </Link>
            <Link to="/filters/completed" className={params.filter === "completed" ? "active" : ""}>
              Completed
            </Link>
          </nav>

          <div className="sidebar-section">
            <h2>Projects</h2>
            <nav className="nav-list" aria-label="Projects">
              {state.projects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className={params.projectId === project.id ? "active" : ""}
                >
                  {project.name}
                </Link>
              ))}
            </nav>
          </div>

          <Form method="post" className="add-form">
            <input type="hidden" name="intent" value="add" />
            <label>
              Title
              <input name="title" placeholder="Name the next little obligation" />
            </label>
            <label>
              Project
              <select name="projectId" defaultValue={state.projects[0]?.id}>
                {state.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Tags</legend>
              {state.tags.map((tag) => (
                <label key={tag.id} className="check-row">
                  <input type="checkbox" name="tagIds" value={tag.id} />
                  {tag.label}
                </label>
              ))}
            </fieldset>
            <label>
              Notes
              <textarea name="notes" rows={3} placeholder="Optional evidence of thought" />
            </label>
            <button type="submit" disabled={busy}>
              Add todo
            </button>
          </Form>
        </aside>

        <section className="todo-panel" aria-label="Todos">
          <div className="panel-header">
            <h2>Todos</h2>
            <completeFetcher.Form method="post">
              <input type="hidden" name="intent" value="complete-visible" />
              <button type="submit" className="ghost-button" disabled={busy}>
                Complete visible
              </button>
            </completeFetcher.Form>
          </div>

          <ul className="todo-list">
            {visibleTodos.map((todo) => {
              const project = state.projects.find((item) => item.id === todo.projectId);
              const tags = state.tags.filter((tag) => todo.tagIds.includes(tag.id));

              return (
                <li key={todo.id} className={todo.status.kind === "completed" ? "done" : ""}>
                  <Form method="post" className="toggle-form">
                    <input type="hidden" name="intent" value="toggle" />
                    <input type="hidden" name="todoId" value={todo.id} />
                    <button type="submit" aria-label={`Toggle ${todo.title}`}>
                      {todo.status.kind === "completed" ? "Done" : "Open"}
                    </button>
                  </Form>
                  <div className="todo-content">
                    <Link to={`/todos/${todo.id}`}>{todo.title}</Link>
                    <span>{project?.name ?? "No project"}</span>
                    {tags.length > 0 ? (
                      <div className="tags">
                        {tags.map((tag) => (
                          <span key={tag.id}>{tag.label}</span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="detail-panel" aria-label="Todo detail">
          {selectedTodo === undefined ? (
            <div className="empty-detail">
              <p className="eyebrow">Detail</p>
              <h2>Select a todo</h2>
              <p>Route-driven selection, backed by localStorage. Mutable singleton cosplay declined.</p>
            </div>
          ) : (
            <Form method="post" className="detail-form">
              <input type="hidden" name="intent" value="update" />
              <input type="hidden" name="todoId" value={selectedTodo.id} />
              <label>
                Title
                <input name="title" defaultValue={selectedTodo.title} />
              </label>
              <label>
                Notes
                <textarea name="notes" rows={8} defaultValue={selectedTodo.notes} />
              </label>
              <label>
                Project
                <select name="projectId" defaultValue={selectedTodo.projectId}>
                  {state.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Tags</legend>
                {state.tags.map((tag) => (
                  <label key={tag.id} className="check-row">
                    <input
                      type="checkbox"
                      name="tagIds"
                      value={tag.id}
                      defaultChecked={selectedTodo.tagIds.includes(tag.id)}
                    />
                    {tag.label}
                  </label>
                ))}
              </fieldset>
              <div className="detail-actions">
                <button type="submit" disabled={busy}>
                  Save changes
                </button>
                <button
                  type="submit"
                  name="intent"
                  value="delete"
                  className="danger-button"
                  disabled={busy}
                >
                  Delete
                </button>
              </div>
            </Form>
          )}
        </section>
      </section>
    </main>
  );
}

function Metric({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
