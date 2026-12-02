// Console logging without loglevel's localStorage/cookie persistence.
const levels = { TRACE: 0, DEBUG: 1, INFO: 2, WARN: 3, ERROR: 4, SILENT: 5 };
function createLogger() {
  let level = levels.WARN;
  const logger = {
    levels,
    getLevel: () => level,
    setLevel(value) {
      level = typeof value === "string" ? levels[value.toUpperCase()] : value;
    },
    setDefaultLevel(value) {
      logger.setLevel(value);
    },
    enableAll() {
      level = levels.TRACE;
    },
    disableAll() {
      level = levels.SILENT;
    },
    resetLevel() {
      level = levels.WARN;
    },
  };
  ["trace", "debug", "info", "warn", "error"].forEach((method, index) => {
    logger[method] = (...args) => {
      if (index >= level) (console[method] || console.log).apply(console, args);
    };
  });
  logger.log = logger.debug;
  return logger;
}
const logger = createLogger();
const named = new Map();
logger.getLogger = (name) => {
  if (!named.has(name)) named.set(name, createLogger());
  return named.get(name);
};
export default logger;
