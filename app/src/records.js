// Turns a set of changes into React state. Each change edits the latest saved data in one step (see storage.js), so
// two windows can't undo each other. Used by the Prompt Library and by talent management.
import { useMemo, useState } from 'react';
import { updateWorkspace } from './storage.js';

/**
 * names: the collections (and 'settings') to keep on screen. changes: { name: (data, ...args) => result }.
 * Returns the records, plus one function per change (without `data`) that resolves to the result or rejects with a
 * message to show, plus adopt(data) for freshly loaded data.
 */
export function useRecords(names, changes) {
  const pick = (data) => Object.fromEntries(names.map((name) => [name, data[name] || (name === 'settings' ? {} : [])]));
  const [parts, setParts] = useState(() => pick({}));
  const actions = useMemo(() => {
    const made = Object.fromEntries(
      Object.entries(changes).map(([name, change]) => [
        name,
        async (...args) => {
          let after;
          const result = await updateWorkspace((data) => {
            const value = change(data, ...args);
            after = pick(data);
            return value;
          });
          if (result !== false) setParts(after); // changes are saved one at a time, so the last one to finish is the newest
          return result;
        },
      ]),
    );
    return { ...made, adopt: (data) => setParts(pick(data)) };
  }, []);
  return useMemo(() => ({ ...parts, ...actions }), [parts, actions]);
}
