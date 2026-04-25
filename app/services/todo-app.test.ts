import { Context, Result, build } from "@fuiste/dependencies";
import { describe, expect, it } from "vitest";

import { initialState } from "../domain/todo";
import { TodoServiceTag, makeTestGraph } from "./todo-app";

describe("todo dependency graph", () => {
  it("builds with test overrides instead of mutable globals", async () => {
    const result = await build(makeTestGraph(initialState()));

    expect(Result.isOk(result)).toBe(true);

    if (Result.isErr(result)) {
      return;
    }

    const service = Context.get(result.value, TodoServiceTag);
    const state = service.add(
      { title: "Test graph owns the world", projectId: "project-library" },
      { filter: { kind: "all" } },
    );

    expect(state.todos[0]?.id).toBe("test-1");
    expect(state.todos[0]?.createdAt).toBe("2026-04-25T17:00:00.000Z");
  });

  it("replaces repository state through the override graph", async () => {
    const result = await build(makeTestGraph(initialState()));

    if (Result.isErr(result)) {
      throw new Error(result.error._tag);
    }

    const service = Context.get(result.value, TodoServiceTag);
    const added = service.add(
      { title: "Ephemeral, as all plans are", projectId: "project-house" },
      { filter: { kind: "active" } },
    );
    const reset = service.reset();

    expect(added.todos).toHaveLength(4);
    expect(reset.todos).toHaveLength(3);
  });
});
