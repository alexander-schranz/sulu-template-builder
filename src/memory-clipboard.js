// Sulu's block clipboard normally uses localStorage. Keep it ephemeral here;
// project persistence belongs exclusively to the URL fragment.
const values = new Map();
const observers = new Map();
const copy = (value) =>
  value === undefined ? undefined : JSON.parse(JSON.stringify(value));
export default {
  set(key, value) {
    if (value) values.set(key, copy(value));
    else values.delete(key);
    for (const observer of observers.get(key) || [])
      observer(copy(values.get(key)));
  },
  observe(key, observer, invokeImmediately = false) {
    if (!observers.has(key)) observers.set(key, new Set());
    observers.get(key).add(observer);
    if (invokeImmediately) observer(copy(values.get(key)));
    return () => {
      observers.get(key)?.delete(observer);
      if (!observers.get(key)?.size) observers.delete(key);
    };
  },
};
