import {
  Context,
  Dependency,
  Result,
  build,
  compose,
  merge,
  override,
} from "@fuiste/dependencies";

import {
  addTodo,
  completeVisibleTodos,
  deleteTodo,
  initialState,
  selectTodo,
  setFilter,
  toggleTodo,
  todoStats,
  updateTodo,
  type AppState,
  type NewTodoInput,
  type TodoFilter,
  type TodoPatch,
} from "../domain/todo";

export type ConfigService = {
  readonly storageKey: string;
};

export type ClockService = {
  readonly now: () => string;
};

export type IdGeneratorService = {
  readonly next: () => string;
};

export type TodoRepositoryService = {
  readonly load: () => AppState;
  readonly save: (state: AppState) => AppState;
  readonly reset: () => AppState;
};

export type TodoService = {
  readonly load: (route: RouteSelection) => AppState;
  readonly add: (input: NewTodoInput, route: RouteSelection) => AppState;
  readonly toggle: (todoId: string, route: RouteSelection) => AppState;
  readonly update: (
    todoId: string,
    patch: TodoPatch,
    route: RouteSelection,
  ) => AppState;
  readonly remove: (todoId: string, route: RouteSelection) => AppState;
  readonly completeVisible: (route: RouteSelection) => AppState;
  readonly reset: () => AppState;
};

export type RouteSelection = {
  readonly filter: TodoFilter;
  readonly selectedTodoId?: string;
};

export const Config = Context.Tag<ConfigService>("todo/config");
export const Clock = Context.Tag<ClockService>("todo/clock");
export const IdGenerator = Context.Tag<IdGeneratorService>("todo/id-generator");
export const TodoRepository =
  Context.Tag<TodoRepositoryService>("todo/repository");
export const TodoServiceTag = Context.Tag<TodoService>("todo/service");

const applyRoute = (route: RouteSelection) => (state: AppState): AppState =>
  selectTodo(route.selectedTodoId)(setFilter(route.filter)(state));

const readStorage = (key: string): AppState | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }

  const raw = window.localStorage.getItem(key);

  if (raw === null) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as AppState;
  } catch {
    return undefined;
  }
};

const writeStorage = (key: string, state: AppState): void => {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(key, JSON.stringify(state));
  }
};

const configDependency = Dependency.succeed(Config, {
  storageKey: "fuiste.optics-dependencies.todo",
});

const clockDependency = Dependency.succeed(Clock, {
  now: () => new Date().toISOString(),
});

const idDependency = Dependency.succeed(IdGenerator, {
  next: () => crypto.randomUUID(),
});

const repositoryDependency = Dependency.sync(
  TodoRepository,
  [Config],
  (context) => {
    const config = Context.get(context, Config);
    let memory = readStorage(config.storageKey) ?? initialState();

    return {
      load: () => readStorage(config.storageKey) ?? memory,
      save: (state) => {
        memory = state;
        writeStorage(config.storageKey, state);

        return state;
      },
      reset: () => {
        memory = initialState();
        writeStorage(config.storageKey, memory);

        return memory;
      },
    };
  },
);

const todoServiceDependency = Dependency.sync(
  TodoServiceTag,
  [Clock, IdGenerator, TodoRepository],
  (context) => {
    const clock = Context.get(context, Clock);
    const ids = Context.get(context, IdGenerator);
    const repository = Context.get(context, TodoRepository);

    const commit = (route: RouteSelection, update: (state: AppState) => AppState) =>
      repository.save(applyRoute(route)(update(repository.load())));

    return {
      load: (route) => applyRoute(route)(repository.load()),
      add: (input, route) =>
        commit(route, addTodo(input, ids, clock.now())),
      toggle: (todoId, route) =>
        commit(route, toggleTodo(todoId, clock.now())),
      update: (todoId, patch, route) =>
        commit(route, updateTodo(todoId, patch, clock.now())),
      remove: (todoId, route) => commit(route, deleteTodo(todoId)),
      completeVisible: (route) =>
        commit(route, completeVisibleTodos(clock.now())),
      reset: () => repository.reset(),
    };
  },
);

export const appGraph = compose(
  merge(configDependency, clockDependency, idDependency),
  compose(repositoryDependency, todoServiceDependency),
);

export const buildTodoService = async (
  graph: typeof appGraph = appGraph,
): Promise<TodoService> => {
  const result = await build(graph);

  if (Result.isErr(result)) {
    throw new Error(`Failed to build TodoService: ${result.error._tag}`);
  }

  return Context.get(result.value, TodoServiceTag);
};

export const makeTestGraph = (seed: AppState = initialState()) => {
  let state = seed;
  let id = 0;

  const testClock = Dependency.succeed(Clock, {
    now: () => "2026-04-25T17:00:00.000Z",
  });
  const testIds = Dependency.succeed(IdGenerator, {
    next: () => `test-${++id}`,
  });
  const testRepository = Dependency.succeed(TodoRepository, {
    load: () => state,
    save: (next) => {
      state = next;

      return state;
    },
    reset: () => {
      state = seed;

      return state;
    },
  });
  const liveInfrastructure = merge(
    clockDependency,
    idDependency,
    repositoryDependency,
  );
  const testInfrastructure = merge(testClock, testIds, testRepository);

  return compose(
    configDependency,
    compose(
      override(liveInfrastructure, testInfrastructure),
      todoServiceDependency,
    ),
  );
};

export const getStats = todoStats.get;
