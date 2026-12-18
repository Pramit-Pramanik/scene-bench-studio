// Store immutable snapshots, never references to draft objects under mutation.
export function createHistory<T>() {
  const past: T[] = [];
  const future: T[] = [];
  const limit = 64;
  const appendPast = (snapshot: T) => {
    past.push(snapshot);
    if (past.length > limit) past.shift();
  };
  return {
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    record(before: T) {
      appendPast(before);
      future.length = 0;
    },
    undo(current: T) {
      if (!past.length) return undefined;
      future.push(current);
      return past.pop();
    },
    redo(current: T) {
      if (!future.length) return undefined;
      appendPast(current);
      return future.pop();
    },
  };
}
