import { describe, expect, it } from "vitest";

import {
  addTodo,
  completeVisibleTodos,
  deleteTodo,
  initialState,
  selectVisibleTodos,
  setFilter,
  toggleTodo,
  todoStats,
  updateTodo,
} from "./todo";

describe("todo optics domain", () => {
  it("adds todos without mutating the original state", () => {
    const state = initialState();
    const next = addTodo(
      {
        title: "Prove optics are not ceremonial",
        projectId: "project-library",
        tagIds: ["tag-optics"],
      },
      { next: () => "todo-new" },
      "2026-04-25T18:00:00.000Z",
    )(state);

    expect(next.todos).toHaveLength(state.todos.length + 1);
    expect(next.todos[0]?.id).toBe("todo-new");
    expect(state.todos.some((todo) => todo.id === "todo-new")).toBe(false);
  });

  it("updates one nested todo through composed traversals", () => {
    const state = initialState();
    const next = updateTodo(
      "todo-compose",
      { title: "Compose without object-spread soup" },
      "2026-04-25T18:00:00.000Z",
    )(state);

    expect(next.todos.find((todo) => todo.id === "todo-compose")?.title).toBe(
      "Compose without object-spread soup",
    );
    expect(state.todos.find((todo) => todo.id === "todo-compose")?.title).toBe(
      "Compose a traversal over visible todos",
    );
  });

  it("uses prisms for active/completed status transitions", () => {
    const state = initialState();
    const completed = toggleTodo(
      "todo-compose",
      "2026-04-25T18:00:00.000Z",
    )(state);
    const activeAgain = toggleTodo(
      "todo-compose",
      "2026-04-25T19:00:00.000Z",
    )(completed);

    expect(
      completed.todos.find((todo) => todo.id === "todo-compose")?.status,
    ).toEqual({
      kind: "completed",
      completedAt: "2026-04-25T18:00:00.000Z",
    });
    expect(
      activeAgain.todos.find((todo) => todo.id === "todo-compose")?.status,
    ).toEqual({ kind: "active" });
  });

  it("bulk-completes only currently visible todos", () => {
    const state = setFilter({ kind: "project", projectId: "project-house" })(
      initialState(),
    );
    const next = completeVisibleTodos("2026-04-25T18:00:00.000Z")(state);

    expect(selectVisibleTodos(next)).toHaveLength(1);
    expect(
      next.todos.find((todo) => todo.id === "todo-route")?.status.kind,
    ).toBe("completed");
    expect(
      next.todos.find((todo) => todo.id === "todo-compose")?.status.kind,
    ).toBe("active");
  });

  it("keeps selected detail lawful when deleting a selected todo", () => {
    const state = {
      ...initialState(),
      selectedTodoId: "todo-compose",
    };

    expect(deleteTodo("todo-compose")(state).selectedTodoId).toBeUndefined();
  });

  it("derives stats through a getter", () => {
    const state = initialState();

    expect(todoStats.get(state)).toEqual({
      total: 3,
      active: 2,
      completed: 1,
      visible: 3,
    });
  });
});
