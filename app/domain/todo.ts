import {
  Fold,
  Getter,
  Lens,
  Traversal,
  compose as composeOptic,
  each,
  guard,
} from "@fuiste/optics";

export type Project = {
  readonly id: string;
  readonly name: string;
};

export type Tag = {
  readonly id: string;
  readonly label: string;
};

export type ActiveStatus = {
  readonly kind: "active";
};

export type CompletedStatus = {
  readonly kind: "completed";
  readonly completedAt: string;
};

export type TodoStatus = ActiveStatus | CompletedStatus;

export type Todo = {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly projectId: string;
  readonly tagIds: readonly string[];
  readonly status: TodoStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type TodoFilter =
  | { readonly kind: "all" }
  | { readonly kind: "active" }
  | { readonly kind: "completed" }
  | { readonly kind: "project"; readonly projectId: string };

export type AppState = {
  readonly projects: readonly Project[];
  readonly tags: readonly Tag[];
  readonly todos: readonly Todo[];
  readonly filter: TodoFilter;
  readonly selectedTodoId?: string;
};

export type NewTodoInput = {
  readonly title: string;
  readonly projectId: string;
  readonly tagIds?: readonly string[];
  readonly notes?: string;
};

export type TodoPatch = Partial<
  Pick<Todo, "title" | "notes" | "projectId" | "tagIds">
>;

export type TodoStats = {
  readonly total: number;
  readonly active: number;
  readonly completed: number;
  readonly visible: number;
};

const todosLens = Lens<AppState>().prop("todos");
const filterLens = Lens<AppState>().prop("filter");
const selectedTodoIdLens = Lens<AppState>().prop("selectedTodoId");
const titleLens = Lens<Todo>().prop("title");
const notesLens = Lens<Todo>().prop("notes");
const projectIdLens = Lens<Todo>().prop("projectId");
const tagIdsLens = Lens<Todo>().prop("tagIds");
const statusLens = Lens<Todo>().prop("status");
const updatedAtLens = Lens<Todo>().prop("updatedAt");
const everyTodo = composeOptic(todosLens, each<Todo>());

const activeStatus = guard<TodoStatus, ActiveStatus>(
  (status): status is ActiveStatus => status.kind === "active",
);

const completedStatus = guard<TodoStatus, CompletedStatus>(
  (status): status is CompletedStatus => status.kind === "completed",
);

const todosWhere = (predicate: (todo: Todo) => boolean) =>
  composeOptic(
    todosLens,
    Traversal<readonly Todo[], Todo>({
      getAll: (todos) => todos.filter(predicate),
      modify: (f) => (todos) =>
        todos.map((todo) =>
          predicate(todo) ? f(todo) : todo,
        ) as unknown as typeof todos,
    }),
  );

const todoById = (id: string) => todosWhere((todo) => todo.id === id);

const touch = (now: string) => updatedAtLens.set(now);

export const initialState = (): AppState => {
  const now = new Date("2026-04-25T16:00:00.000Z").toISOString();

  return {
    projects: [
      { id: "project-library", name: "Library demo" },
      { id: "project-house", name: "Housekeeping" },
    ],
    tags: [
      { id: "tag-optics", label: "optics" },
      { id: "tag-deps", label: "dependencies" },
      { id: "tag-router", label: "router" },
    ],
    todos: [
      {
        id: "todo-compose",
        title: "Compose a traversal over visible todos",
        notes: "No object-spread origami. We have standards, allegedly.",
        projectId: "project-library",
        tagIds: ["tag-optics"],
        status: { kind: "active" },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "todo-wire",
        title: "Wire services through typed dependency tags",
        notes: "Spooky mutable globals have been asked to leave the premises.",
        projectId: "project-library",
        tagIds: ["tag-deps"],
        status: { kind: "completed", completedAt: now },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "todo-route",
        title: "Drive the UI from route state",
        notes: "Framework mode, because apparently we enjoy generated types.",
        projectId: "project-house",
        tagIds: ["tag-router"],
        status: { kind: "active" },
        createdAt: now,
        updatedAt: now,
      },
    ],
    filter: { kind: "all" },
  };
};

export const selectVisibleTodos = (state: AppState): readonly Todo[] => {
  const todos = todosLens.get(state);

  switch (state.filter.kind) {
    case "active":
      return todos.filter((todo) => activeStatus.get(todo.status) !== undefined);
    case "completed":
      return todos.filter(
        (todo) => completedStatus.get(todo.status) !== undefined,
      );
    case "project": {
      const { projectId } = state.filter;

      return todos.filter((todo) => todo.projectId === projectId);
    }
    case "all":
      return todos;
  }
};

export const visibleTodosFold = Fold<AppState, Todo>(selectVisibleTodos);

export const todoStats = Getter<AppState, TodoStats>((state) => {
  const todos = todosLens.get(state);

  return {
    total: todos.length,
    active: todos.filter((todo) => activeStatus.get(todo.status) !== undefined)
      .length,
    completed: todos.filter(
      (todo) => completedStatus.get(todo.status) !== undefined,
    ).length,
    visible: visibleTodosFold.getAll(state).length,
  };
});

export const selectSelectedTodo = (state: AppState): Todo | undefined =>
  state.selectedTodoId === undefined
    ? undefined
    : todoById(state.selectedTodoId).getAll(state)[0];

export const setFilter = (filter: TodoFilter) => filterLens.set(filter);

export const selectTodo = (todoId: string | undefined) =>
  selectedTodoIdLens.set(todoId);

export const addTodo =
  (input: NewTodoInput, ids: { readonly next: () => string }, now: string) =>
  (state: AppState): AppState => {
    const projectId = state.projects.some(
      (project) => project.id === input.projectId,
    )
      ? input.projectId
      : state.projects[0]?.id;

    if (projectId === undefined) {
      return state;
    }

    const todo: Todo = {
      id: ids.next(),
      title: input.title.trim(),
      notes: input.notes?.trim() ?? "",
      projectId,
      tagIds: input.tagIds ?? [],
      status: { kind: "active" },
      createdAt: now,
      updatedAt: now,
    };

    return todosLens.set((todos) =>
      todo.title.length === 0 ? todos : [todo, ...todos],
    )(state);
  };

export const updateTodo =
  (todoId: string, patch: TodoPatch, now: string) =>
  (state: AppState): AppState =>
    todoById(todoId).modify((todo) => {
      const withTitle =
        patch.title === undefined ? todo : titleLens.set(patch.title)(todo);
      const withNotes =
        patch.notes === undefined ? withTitle : notesLens.set(patch.notes)(withTitle);
      const withProject =
        patch.projectId === undefined
          ? withNotes
          : projectIdLens.set(patch.projectId)(withNotes);
      const withTags =
        patch.tagIds === undefined ? withProject : tagIdsLens.set(patch.tagIds)(withProject);

      return touch(now)(withTags);
    })(state);

export const toggleTodo =
  (todoId: string, now: string) =>
  (state: AppState): AppState =>
    todoById(todoId).modify((todo) => {
      const status = statusLens.get(todo);
      const nextStatus: TodoStatus =
        activeStatus.get(status) === undefined
          ? { kind: "active" }
          : { kind: "completed", completedAt: now };

      return touch(now)(statusLens.set(nextStatus)(todo));
    })(state);

export const deleteTodo =
  (todoId: string) =>
  (state: AppState): AppState => {
    const withoutTodo = todosLens.set((todos) =>
      todos.filter((todo) => todo.id !== todoId),
    )(state);

    return withoutTodo.selectedTodoId === todoId
      ? selectedTodoIdLens.set(undefined)(withoutTodo)
      : withoutTodo;
  };

export const completeVisibleTodos =
  (now: string) =>
  (state: AppState): AppState => {
    const visibleIds = new Set(visibleTodosFold.getAll(state).map((todo) => todo.id));

    return everyTodo.modify((todo) => {
      if (!visibleIds.has(todo.id) || completedStatus.get(todo.status)) {
        return todo;
      }

      return touch(now)(
        statusLens.set({ kind: "completed", completedAt: now })(todo),
      );
    })(state);
  };
