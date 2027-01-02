var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@logtape/logtape/dist/disposable.js
var disposeSymbol = Symbol.dispose ?? Symbol.for("Symbol.dispose");
var asyncDisposeSymbol = Symbol.asyncDispose ?? Symbol.for("Symbol.asyncDispose");

// node_modules/@logtape/logtape/dist/filter.js
function toFilter(filter) {
  if (typeof filter === "function") return filter;
  return getLevelFilter(filter);
}
function getLevelFilter(level) {
  const filter = createLevelFilter(level);
  levelFilters.set(filter, level);
  return filter;
}
var levelFilters = getLevelFilters();
function getLevelFilters() {
  const registry = globalThis;
  const key = Symbol.for("logtape.levelFilters");
  const map = registry[key];
  if (map instanceof WeakMap) return map;
  const newMap = /* @__PURE__ */ new WeakMap();
  registry[key] = newMap;
  return newMap;
}
function createLevelFilter(level) {
  if (level == null) return () => false;
  if (level === "fatal") return (record) => record.level === "fatal";
  else if (level === "error") return (record) => record.level === "fatal" || record.level === "error";
  else if (level === "warning") return (record) => record.level === "fatal" || record.level === "error" || record.level === "warning";
  else if (level === "info") return (record) => record.level === "fatal" || record.level === "error" || record.level === "warning" || record.level === "info";
  else if (level === "debug") return (record) => record.level === "fatal" || record.level === "error" || record.level === "warning" || record.level === "info" || record.level === "debug";
  else if (level === "trace") return () => true;
  throw new TypeError(`Invalid log level: ${level}.`);
}

// node_modules/@logtape/logtape/dist/level.js
var logLevels = [
  "trace",
  "debug",
  "info",
  "warning",
  "error",
  "fatal"
];
function compareLogLevel(a, b) {
  const aIndex = logLevels.indexOf(a);
  if (aIndex < 0) throw new TypeError(`Invalid log level: ${JSON.stringify(a)}.`);
  const bIndex = logLevels.indexOf(b);
  if (bIndex < 0) throw new TypeError(`Invalid log level: ${JSON.stringify(b)}.`);
  return aIndex - bIndex;
}

// node_modules/@logtape/logtape/dist/scoped-config.js
var scopedConfigSymbol = Symbol.for("logtape.scopedConfig");
var defaultScopedLogger = {
  filters: [],
  filterIds: [],
  lowestLevel: "trace",
  parentSinks: "inherit",
  sinks: [],
  sinkIds: [],
  captureSourceLocation: void 0
};
var noFilters = [];
function getCurrentScopedConfig(contextLocalStorage) {
  const store = contextLocalStorage?.getStore();
  const scopedConfig = store?.[scopedConfigSymbol];
  return isCompiledScopedConfig(scopedConfig) ? getActiveScopedConfig(scopedConfig) : void 0;
}
function scopedConfigHasSink(scopedConfig, category, level) {
  return getScopedSinkDispatchPlan(scopedConfig, category, level).kind !== "none";
}
function scopedConfigCapturesSourceLocation(scopedConfig, category) {
  if (!scopedConfig.capturesSourceLocation) return false;
  const key = categoryKey(category);
  let captures = scopedConfig.sourceLocationCaptureCache.get(key);
  if (captures == null) {
    captures = false;
    for (let length = category.length; length >= 0; length--) {
      const logger = scopedConfig.nodes.get(categoryKey(category.slice(0, length)));
      if (logger?.captureSourceLocation == null) continue;
      captures = logger.captureSourceLocation;
      break;
    }
    scopedConfig.sourceLocationCaptureCache.set(key, captures);
  }
  return captures;
}
function emitWithScopedConfig(scopedConfig, record, bypassSinks, emitToSink) {
  const plan = getScopedSinkDispatchPlan(scopedConfig, record.category, record.level);
  if (plan.kind === "none") return;
  if (!filterScopedRecord(scopedConfig, record.category, record)) return;
  if (plan.kind === "one") {
    if (!bypassSinks?.has(plan.sink)) emitToSink(plan.sink, bypassSinks);
    return;
  }
  for (const sink of plan.sinks) {
    if (bypassSinks?.has(sink)) continue;
    emitToSink(sink, bypassSinks);
  }
}
function isCompiledScopedConfig(value) {
  return value != null && typeof value === "object" && "nodes" in value;
}
function getActiveScopedConfig(scopedConfig) {
  let activeConfig = scopedConfig;
  while (activeConfig?.disposed) activeConfig = activeConfig.parent;
  return activeConfig;
}
function categoryKey(category) {
  return JSON.stringify(category);
}
function getScopedSinkDispatchPlan(scopedConfig, category, level) {
  const cacheKey = `${categoryKey(category)}:${level}`;
  let plan = scopedConfig.dispatchCache.get(cacheKey);
  if (plan == null) {
    plan = getScopedSinkDispatchPlanForPrefix(scopedConfig, category, category.length, level);
    scopedConfig.dispatchCache.set(cacheKey, plan);
  }
  return plan;
}
function getScopedSinkDispatchPlanForPrefix(scopedConfig, category, length, level) {
  const prefix = category.slice(0, length);
  const logger = scopedConfig.nodes.get(categoryKey(prefix)) ?? defaultScopedLogger;
  if (logger.lowestLevel === null || compareLogLevel(level, logger.lowestLevel) < 0) return { kind: "none" };
  const parentPlan = length > 0 && logger.parentSinks === "inherit" ? getScopedSinkDispatchPlanForPrefix(scopedConfig, category, length - 1, level) : length > 0 && logger.parentSinks === "forward" ? wrapScopedSinks(collectScopedForwardSinks(scopedConfig, category, length - 1)) : { kind: "none" };
  let firstSink;
  let sinks;
  const appendSink = (sink) => {
    if (sinks != null) sinks.push(sink);
    else if (firstSink == null) firstSink = sink;
    else sinks = [firstSink, sink];
  };
  if (parentPlan.kind === "one") appendSink(parentPlan.sink);
  else if (parentPlan.kind === "many") for (const sink of parentPlan.sinks) appendSink(sink);
  for (const sink of logger.sinks) appendSink(sink);
  if (sinks != null) return {
    kind: "many",
    sinks
  };
  if (firstSink != null) return {
    kind: "one",
    sink: firstSink
  };
  return { kind: "none" };
}
function collectScopedForwardSinks(scopedConfig, category, length) {
  const logger = scopedConfig.nodes.get(categoryKey(category.slice(0, length))) ?? defaultScopedLogger;
  const parentSinks = length > 0 && logger.parentSinks !== "override" ? collectScopedForwardSinks(scopedConfig, category, length - 1) : [];
  if (logger.sinks.length < 1) return parentSinks;
  if (parentSinks.length < 1) return logger.sinks;
  return [...parentSinks, ...logger.sinks];
}
function wrapScopedSinks(sinks) {
  if (sinks.length < 1) return { kind: "none" };
  if (sinks.length === 1) return {
    kind: "one",
    sink: sinks[0]
  };
  return {
    kind: "many",
    sinks
  };
}
function filterScopedRecord(scopedConfig, category, record) {
  const key = categoryKey(category);
  let filters = scopedConfig.filterCache.get(key);
  if (filters == null) {
    filters = getScopedFilters(scopedConfig, category);
    scopedConfig.filterCache.set(key, filters);
  }
  return filters.every((filter) => filter(record));
}
function getScopedFilters(scopedConfig, category) {
  for (let length = category.length; length >= 0; length--) {
    const logger = scopedConfig.nodes.get(categoryKey(category.slice(0, length)));
    if (logger == null || logger.filters.length < 1) continue;
    return logger.filters;
  }
  return noFilters;
}

// node_modules/@logtape/logtape/dist/source-location.js
var v8FramePrefix = "    at ";
var absoluteFilePattern = /^(?:[A-Za-z][A-Za-z0-9+.-]*:|\/|\\\\)/;
var locationPattern = /^(.+):(\d+):(\d+)$/;
var rejected = Symbol("rejected");
function parseSourceLocation(stack, frameIndex) {
  if (typeof stack !== "string") return void 0;
  const lines = stack.split("\n");
  if (lines[0].trim() === "Error") {
    if (lines.length < 2 || !lines[1].startsWith(v8FramePrefix)) return void 0;
    return parseV8Frame(lines[frameIndex + 1]);
  }
  if (lines[0] === "" || /^\s/.test(lines[0])) return void 0;
  return parseSpiderMonkeyFrame(lines[frameIndex]);
}
function parseV8Frame(frame) {
  if (frame == null || !frame.startsWith(v8FramePrefix)) return void 0;
  const body = frame.slice(v8FramePrefix.length);
  if (body.includes("eval at ")) return void 0;
  if (!body.endsWith(")")) return accept(parseLocation(body.startsWith("async ") ? body.slice(6) : body));
  let found;
  for (let i = body.indexOf(" ("); i >= 0; i = body.indexOf(" (", i + 1)) {
    const location = parseLocation(body.slice(i + 2, -1));
    if (location === rejected) return void 0;
    if (location == null) continue;
    if (found != null) return void 0;
    found = location;
  }
  return found;
}
function parseSpiderMonkeyFrame(frame) {
  if (frame == null) return void 0;
  const whole = parseLocation(frame);
  if (whole === rejected) return void 0;
  if (whole != null && absoluteFilePattern.test(whole.file)) return void 0;
  let found;
  for (let i = frame.indexOf("@"); i >= 0; i = frame.indexOf("@", i + 1)) {
    const location = parseLocation(frame.slice(i + 1));
    if (location === rejected) return void 0;
    if (location == null || !absoluteFilePattern.test(location.file)) continue;
    if (found != null) return void 0;
    found = location;
  }
  return found;
}
function accept(location) {
  return location === rejected ? void 0 : location;
}
function parseLocation(location) {
  const match = locationPattern.exec(location);
  if (match == null) return void 0;
  const file = match[1];
  const line = Number(match[2]);
  const column = Number(match[3]);
  if (file === "native" || file === "<anonymous>" || file === "[native code]" || file.includes("address at ") || file.includes("eval at ") || file.includes(" > eval") || file.includes(" > Function") || line < 1 || column < 1) return rejected;
  return {
    file,
    line,
    column
  };
}

// node_modules/@logtape/logtape/dist/logger.js
var lazySymbol = Symbol.for("logtape.lazy");
var throttlingSummaryRecordSymbol = Symbol.for("LogTape.throttlingSummaryRecord");
var immediateSinkSymbol = Symbol.for("LogTape.sinkSnapshotPolicy.immediate");
var internalStringLogRecords = /* @__PURE__ */ new WeakSet();
var resolvedStringLogRecords = /* @__PURE__ */ new WeakSet();
var globalSourceLocationCapture = false;
var scopedSourceLocationCaptures = 0;
function isSourceLocationCaptureActive() {
  return globalSourceLocationCapture || scopedSourceLocationCaptures > 0;
}
function attachSourceLocation(record, sourceLocation) {
  if (sourceLocation == null) return;
  record.sourceLocation = sourceLocation;
}
function isLazy(value) {
  return value != null && typeof value === "object" && lazySymbol in value && value[lazySymbol] === true;
}
function resolveProperties(properties) {
  const resolved = {};
  for (const key in properties) {
    const value = properties[key];
    resolved[key] = isLazy(value) ? value.getter() : value;
  }
  const symbolProperties = properties;
  const symbolResolved = resolved;
  if (Object.prototype.propertyIsEnumerable.call(properties, throttlingSummaryRecordSymbol)) {
    const value = symbolProperties[throttlingSummaryRecordSymbol];
    symbolResolved[throttlingSummaryRecordSymbol] = isLazy(value) ? value.getter() : value;
  }
  return resolved;
}
function isPromiseObject(value) {
  if (value instanceof Promise) return true;
  return Object.prototype.toString.call(value) === "[object Promise]" && typeof value.then === "function";
}
function logStringMessage(logger, level, message, props, sourceLocation) {
  if (typeof props !== "function") {
    const properties = props ?? {};
    logger.log(level, message, properties, void 0, sourceLocation);
    return;
  }
  if (!logger.isEnabledFor(level)) return Promise.resolve();
  const result = props();
  if (isPromiseObject(result)) return Promise.resolve(result).then((resolvedProps) => {
    logger.log(level, message, resolvedProps, void 0, sourceLocation);
  });
  logger.log(level, message, result, void 0, sourceLocation);
}
function snapshotLogRecordProperties(record) {
  if (resolvedStringLogRecords.has(record)) return record;
  const properties = resolveProperties(record.properties);
  if (internalStringLogRecords.has(record)) {
    const snapshot = {
      category: record.category,
      level: record.level,
      get message() {
        return record.message;
      },
      rawMessage: record.rawMessage,
      timestamp: record.timestamp,
      properties
    };
    attachSourceLocation(snapshot, record.sourceLocation);
    return snapshot;
  }
  const descriptors = Object.getOwnPropertyDescriptors(record);
  descriptors.properties = {
    value: properties,
    enumerable: true,
    configurable: true
  };
  return Object.defineProperties({}, descriptors);
}
function hasEnumerableProperties(properties) {
  if (properties == null || typeof properties !== "object") return false;
  return Object.keys(properties).length > 0 || Object.prototype.propertyIsEnumerable.call(properties, throttlingSummaryRecordSymbol);
}
function shouldSnapshotForSink(sink) {
  return sink[immediateSinkSymbol] !== true;
}
function getLogger(category = []) {
  return LoggerImpl.getLogger(category);
}
var globalRootLoggerSymbol = Symbol.for("logtape.rootLogger");
function isMetaLoggerCategory(category) {
  return category.length >= 2 && category[0] === "logtape" && category[1] === "meta";
}
var LoggerImpl = class LoggerImpl2 {
  parent;
  children;
  category;
  sinks;
  filters;
  contextLocalStorage;
  /**
  * Whether to capture source locations for this logger and its
  * descendants.  `undefined` inherits the setting from the parent.
  */
  sourceLocationCapture = void 0;
  #parentSinks = "inherit";
  #lowestLevel = "trace";
  #sinkPlanCache = {};
  #forwardPlanCache = void 0;
  static getLogger(category = []) {
    let rootLogger = globalRootLoggerSymbol in globalThis ? globalThis[globalRootLoggerSymbol] ?? null : null;
    if (rootLogger == null) {
      rootLogger = new LoggerImpl2(null, []);
      globalThis[globalRootLoggerSymbol] = rootLogger;
    }
    if (typeof category === "string") return rootLogger.getChild(category);
    if (category.length === 0) return rootLogger;
    return rootLogger.getChild(category);
  }
  static getNearestExistingLogger(category) {
    let logger = LoggerImpl2.getLogger();
    for (const name of category) {
      const childRef = logger.children[name];
      const child = childRef instanceof LoggerImpl2 ? childRef : childRef?.deref();
      if (child == null) break;
      logger = child;
    }
    return logger;
  }
  constructor(parent, category) {
    this.parent = parent;
    this.children = {};
    this.category = category;
    this.sinks = [];
    this.filters = [];
  }
  get parentSinks() {
    return this.#parentSinks;
  }
  set parentSinks(value) {
    if (this.#parentSinks === value) return;
    this.#parentSinks = value;
  }
  get lowestLevel() {
    return this.#lowestLevel;
  }
  set lowestLevel(value) {
    if (this.#lowestLevel === value) return;
    this.#lowestLevel = value;
  }
  getChild(subcategory) {
    const name = typeof subcategory === "string" ? subcategory : subcategory[0];
    const childRef = this.children[name];
    let child = childRef instanceof LoggerImpl2 ? childRef : childRef?.deref();
    if (child == null) {
      child = new LoggerImpl2(this, [...this.category, name]);
      this.children[name] = "WeakRef" in globalThis ? new WeakRef(child) : child;
    }
    if (typeof subcategory === "string" || subcategory.length === 1) return child;
    return child.getChild(subcategory.slice(1));
  }
  /**
  * Reset the logger.  This removes all sinks and filters from the logger.
  */
  reset() {
    while (this.sinks.length > 0) this.sinks.shift();
    this.parentSinks = "inherit";
    while (this.filters.length > 0) this.filters.shift();
    this.lowestLevel = "trace";
    this.sourceLocationCapture = void 0;
  }
  /**
  * Reset the logger and all its descendants.  This removes all sinks and
  * filters from the logger and all its descendants.
  */
  resetDescendants() {
    for (const child of Object.values(this.children)) {
      const logger = child instanceof LoggerImpl2 ? child : child.deref();
      if (logger != null) logger.resetDescendants();
    }
    this.reset();
  }
  with(properties) {
    return new LoggerCtx(this, { ...properties });
  }
  /**
  * Sets whether the global configuration enables source location capture
  * for any category.  Call this on the root logger only.
  */
  setGlobalSourceLocationCapture(enabled) {
    globalSourceLocationCapture = enabled;
  }
  /**
  * Records that a scoped configuration which enables source location
  * capture for some category became active.  Call this on the root logger
  * only, and balance it with
  * {@link LoggerImpl.releaseScopedSourceLocationCapture}.
  */
  retainScopedSourceLocationCapture() {
    scopedSourceLocationCaptures++;
  }
  /**
  * Records that a scoped configuration retained with
  * {@link LoggerImpl.retainScopedSourceLocationCapture} ended.  Call this on
  * the root logger only.
  */
  releaseScopedSourceLocationCapture() {
    if (scopedSourceLocationCaptures > 0) scopedSourceLocationCaptures--;
  }
  /**
  * Captures where user code called the public logging method that called
  * this method, if source location capture is enabled for this logger and
  * a record of the given level could be emitted.
  *
  * It must be called directly by the public logging method that user code
  * called (e.g., {@link LoggerImpl.info} or {@link LoggerCtx.info}), and
  * not in tail position, because the location is read from the third frame
  * of a stack trace constructed here: this method, the logging method, and
  * then its caller.  JavaScriptCore implements proper tail calls, so a call
  * in tail position would remove the logging method's frame.
  * @param level The log level of the record to be made.
  * @returns The source location, or `undefined` if capture is disabled, the
  *          record would certainly be dropped, or the stack trace could not
  *          be parsed.
  */
  captureSourceLocation(level) {
    if (isMetaLoggerCategory(this.category)) return void 0;
    const categoryPrefix = getCategoryPrefix();
    const scopedConfig = getCurrentScopedConfig(LoggerImpl2.getLogger().contextLocalStorage);
    if (scopedConfig != null) {
      const category = categoryPrefix.length > 0 ? [...categoryPrefix, ...this.category] : this.category;
      if (!scopedConfigHasSink(scopedConfig, category, level) || !scopedConfigCapturesSourceLocation(scopedConfig, category)) return void 0;
    } else {
      const dispatcher = this.getDispatcher(categoryPrefix);
      if (dispatcher.isCertainlyDroppedResolved(level) || !dispatcher.capturesSourceLocation()) return void 0;
    }
    try {
      return parseSourceLocation(new Error().stack, 2);
    } catch {
      return void 0;
    }
  }
  /**
  * Resolves whether this logger or the nearest ancestor that configures it
  * captures source locations.
  */
  capturesSourceLocation() {
    if (this.sourceLocationCapture != null) return this.sourceLocationCapture;
    return this.parent?.capturesSourceLocation() ?? false;
  }
  filter(record) {
    for (const filter of this.filters) if (!filter(record)) return false;
    if (this.filters.length < 1) return this.parent?.filter(record) ?? true;
    return true;
  }
  *getSinks(level) {
    const plan = this.getSinkDispatchPlan(level);
    switch (plan.kind) {
      case "none":
        return;
      case "one":
        yield plan.sink;
        return;
      case "many":
        yield* plan.sinks;
        return;
    }
  }
  getSinkDispatchPlan(level) {
    const cached = this.#sinkPlanCache[level];
    if (cached != null && this.isSinkDispatchPlanFresh(level, cached)) return cached;
    const plan = this.createSinkDispatchPlan(level, this.resolveParentPlan(level));
    this.#sinkPlanCache[level] = plan;
    return plan;
  }
  resolveParentPlan(level) {
    if (this.parent == null) return void 0;
    if (this.parentSinks === "inherit") return this.parent.getSinkDispatchPlan(level);
    if (this.parentSinks === "forward") return this.parent.getForwardSinkPlan();
    return void 0;
  }
  isSinkDispatchPlanFresh(level, plan) {
    if (plan.lowestLevel !== this.lowestLevel || plan.parentSinks !== this.parentSinks || plan.localSinks.length !== this.sinks.length) return false;
    for (let i = 0; i < plan.localSinks.length; i++) if (plan.localSinks[i] !== this.sinks[i]) return false;
    return plan.parentPlan === this.resolveParentPlan(level);
  }
  getForwardSinkPlan() {
    const cached = this.#forwardPlanCache;
    if (cached != null && this.isForwardSinkPlanFresh(cached)) return cached;
    const parentPlan = this.parent != null && this.parentSinks !== "override" ? this.parent.getForwardSinkPlan() : void 0;
    const plan = this.createForwardSinkPlan(parentPlan);
    this.#forwardPlanCache = plan;
    return plan;
  }
  isForwardSinkPlanFresh(plan) {
    if (plan.parentSinks !== this.parentSinks || plan.localSinks.length !== this.sinks.length) return false;
    for (let i = 0; i < plan.localSinks.length; i++) if (plan.localSinks[i] !== this.sinks[i]) return false;
    const parentPlan = this.parent != null && this.parentSinks !== "override" ? this.parent.getForwardSinkPlan() : void 0;
    return plan.parentPlan === parentPlan;
  }
  createForwardSinkPlan(parentPlan) {
    const localSinks = [...this.sinks];
    const sinks = parentPlan == null || parentPlan.sinks.length < 1 ? localSinks : [...parentPlan.sinks, ...localSinks];
    return {
      kind: "forward",
      localSinks,
      parentSinks: this.parentSinks,
      parentPlan,
      sinks
    };
  }
  createSinkDispatchPlan(level, parentPlan) {
    const state = {
      localSinks: [...this.sinks],
      parentSinks: this.parentSinks,
      lowestLevel: this.lowestLevel,
      parentPlan
    };
    if (state.lowestLevel === null) return {
      ...state,
      kind: "none"
    };
    if (compareLogLevel(level, state.lowestLevel) < 0) return {
      ...state,
      kind: "none"
    };
    let firstSink;
    let sinks;
    const appendSink = (sink) => {
      if (sinks != null) sinks.push(sink);
      else if (firstSink == null) firstSink = sink;
      else sinks = [firstSink, sink];
    };
    if (parentPlan != null) {
      if (parentPlan.kind === "one") firstSink = parentPlan.sink;
      else if (parentPlan.kind === "many") sinks = [...parentPlan.sinks];
      else if (parentPlan.kind === "forward") {
        if (parentPlan.sinks.length === 1) firstSink = parentPlan.sinks[0];
        else if (parentPlan.sinks.length > 1) sinks = [...parentPlan.sinks];
      }
    }
    for (const sink of state.localSinks) appendSink(sink);
    if (sinks != null) return {
      ...state,
      kind: "many",
      sinks
    };
    if (firstSink != null) return {
      ...state,
      kind: "one",
      sink: firstSink
    };
    return {
      ...state,
      kind: "none"
    };
  }
  isEnabledFor(level) {
    const categoryPrefix = isMetaLoggerCategory(this.category) ? [] : getCategoryPrefix();
    const scopedConfig = getCurrentScopedConfig(LoggerImpl2.getLogger().contextLocalStorage);
    if (scopedConfig != null) return scopedConfigHasSink(scopedConfig, categoryPrefix.length > 0 ? [...categoryPrefix, ...this.category] : this.category, level);
    return this.getDispatcher(categoryPrefix).isEnabledForResolved(level);
  }
  /**
  * Checks whether a record of the given level logged through this logger
  * would certainly be dropped without being seen by any filter or sink.
  * Logging methods use this to return before building a record.
  *
  * This assumes the context-local storage's store does not change between
  * synchronous reads within a single logging call, which holds for
  * `AsyncLocalStorage` and for the stores set up by `withContext()`,
  * `withCategoryPrefix()`, and `withConfig()`.
  * @param level The log level of the record.
  * @returns `true` if emitting such a record would have no observable
  *          effect, `false` otherwise.
  */
  isCertainlyDropped(level) {
    const categoryPrefix = isMetaLoggerCategory(this.category) ? [] : getCategoryPrefix();
    const scopedConfig = getCurrentScopedConfig(LoggerImpl2.getLogger().contextLocalStorage);
    if (scopedConfig != null) return !scopedConfigHasSink(scopedConfig, categoryPrefix.length > 0 ? [...categoryPrefix, ...this.category] : this.category, level);
    return this.getDispatcher(categoryPrefix).isCertainlyDroppedResolved(level);
  }
  /**
  * Checks whether a record of the given level dispatched by this logger,
  * without a scoped configuration, would certainly be dropped.  See
  * {@link LoggerImpl.isCertainlyDropped}.
  */
  isCertainlyDroppedResolved(level) {
    if (this.lowestLevel === null || compareLogLevel(level, this.lowestLevel) < 0) return true;
    return !this.isEnabledForResolved(level) && !this.hasEffectiveFilters();
  }
  /**
  * Resolves the logger that actually dispatches records logged through this
  * logger under the given category prefix.  It must stay in sync with
  * the dispatcher resolution in {@link LoggerImpl.emit}.
  */
  getDispatcher(categoryPrefix) {
    return categoryPrefix.length > 0 ? LoggerImpl2.getNearestExistingLogger([...categoryPrefix, ...this.category]) : this;
  }
  /**
  * Checks whether {@link LoggerImpl.filter} would run any filter, i.e.,
  * whether this logger or any of its ancestors has a filter.
  */
  hasEffectiveFilters() {
    if (this.filters.length > 0) return true;
    return this.parent?.hasEffectiveFilters() ?? false;
  }
  /**
  * Checks whether {@link LoggerImpl.getSinks} would yield any sink for
  * the given level, without building or validating sink dispatch plans.
  * It must stay in sync with {@link LoggerImpl.createSinkDispatchPlan}.
  */
  isEnabledForResolved(level) {
    if (this.lowestLevel === null || compareLogLevel(level, this.lowestLevel) < 0) return false;
    if (this.sinks.length > 0) return true;
    if (this.parent == null) return false;
    if (this.parentSinks === "inherit") return this.parent.isEnabledForResolved(level);
    if (this.parentSinks === "forward") return this.parent.hasForwardSinks();
    return false;
  }
  /**
  * Checks whether {@link LoggerImpl.getForwardSinkPlan} would collect any
  * sink, i.e., whether this logger or an ancestor up to and including the
  * nearest one whose `parentSinks` is `"override"` has local sinks.
  */
  hasForwardSinks() {
    if (this.sinks.length > 0) return true;
    return this.parent != null && this.parentSinks !== "override" && this.parent.hasForwardSinks();
  }
  emit(record, bypassSinks) {
    const hasCategory = "category" in record;
    const baseCategory = hasCategory ? record.category : this.category;
    const categoryPrefix = isMetaLoggerCategory(baseCategory) ? [] : getCategoryPrefix();
    const fullCategory = categoryPrefix.length > 0 ? [...categoryPrefix, ...baseCategory] : baseCategory;
    if (categoryPrefix.length < 1 && Object.prototype.hasOwnProperty.call(record, "category")) {
      this.emitResolved(record, bypassSinks);
      return;
    }
    const descriptors = Object.getOwnPropertyDescriptors(record);
    descriptors.category = {
      value: fullCategory,
      enumerable: true,
      configurable: true
    };
    const fullRecord = Object.defineProperties({}, descriptors);
    const dispatcher = categoryPrefix.length > 0 ? LoggerImpl2.getNearestExistingLogger(fullCategory) : this;
    dispatcher.emitResolved(fullRecord, bypassSinks);
  }
  emitResolved(record, bypassSinks) {
    const scopedConfig = getCurrentScopedConfig(LoggerImpl2.getLogger().contextLocalStorage);
    if (scopedConfig != null) {
      let snapshot$1;
      let snapshotFailed$1 = false;
      emitWithScopedConfig(scopedConfig, record, bypassSinks, (sink, activeBypassSinks) => {
        try {
          if (shouldSnapshotForSink(sink)) try {
            snapshot$1 ??= snapshotLogRecordProperties(record);
          } catch {
            snapshotFailed$1 = true;
            snapshot$1 = record;
          }
          sink(snapshot$1 ?? record);
        } catch (error) {
          const bypassSinks2 = new Set(activeBypassSinks);
          bypassSinks2.add(sink);
          metaLogger.log("fatal", "Failed to emit a log record to sink {sink}: {error}", {
            sink,
            error,
            record
          }, bypassSinks2);
        }
        if (snapshotFailed$1) snapshot$1 = record;
      });
      return;
    }
    if (this.lowestLevel === null || compareLogLevel(record.level, this.lowestLevel) < 0 || !this.filter(record)) return;
    const plan = this.getSinkDispatchPlan(record.level);
    if (plan.kind === "none") return;
    let snapshot;
    let snapshotFailed = false;
    if (plan.kind === "one") {
      const sink = plan.sink;
      if (bypassSinks?.has(sink)) return;
      try {
        if (shouldSnapshotForSink(sink)) try {
          snapshot = snapshotLogRecordProperties(record);
        } catch {
          snapshotFailed = true;
          snapshot = record;
        }
        sink(snapshot ?? record);
      } catch (error) {
        const bypassSinks2 = new Set(bypassSinks);
        bypassSinks2.add(sink);
        metaLogger.log("fatal", "Failed to emit a log record to sink {sink}: {error}", {
          sink,
          error,
          record
        }, bypassSinks2);
      }
      return;
    }
    for (const sink of plan.sinks) {
      if (bypassSinks?.has(sink)) continue;
      try {
        if (snapshot == null && !snapshotFailed && shouldSnapshotForSink(sink)) try {
          snapshot = snapshotLogRecordProperties(record);
        } catch {
          snapshotFailed = true;
          snapshot = record;
        }
        sink(snapshot ?? record);
      } catch (error) {
        const bypassSinks2 = new Set(bypassSinks);
        bypassSinks2.add(sink);
        metaLogger.log("fatal", "Failed to emit a log record to sink {sink}: {error}", {
          sink,
          error,
          record
        }, bypassSinks2);
      }
    }
  }
  log(level, rawMessage, properties, bypassSinks, sourceLocation) {
    if (this.isCertainlyDropped(level)) return;
    const implicitContext = getImplicitContextIfAny();
    if (typeof properties !== "function" && implicitContext == null && !rawMessage.includes("{") && !hasEnumerableProperties(properties)) {
      const record$1 = {
        category: this.category,
        level,
        message: [rawMessage],
        rawMessage,
        timestamp: Date.now(),
        properties: {}
      };
      attachSourceLocation(record$1, sourceLocation);
      resolvedStringLogRecords.add(record$1);
      this.emit(record$1, bypassSinks);
      return;
    }
    let cachedProps = void 0;
    let cachedMessage = void 0;
    const record = typeof properties === "function" ? {
      category: this.category,
      level,
      timestamp: Date.now(),
      get message() {
        if (cachedMessage == null) cachedMessage = parseMessageTemplate(rawMessage, this.properties);
        return cachedMessage;
      },
      rawMessage,
      get properties() {
        if (cachedProps == null) cachedProps = resolveProperties({
          ...implicitContext ?? {},
          ...properties()
        });
        return cachedProps;
      }
    } : {
      category: this.category,
      level,
      timestamp: Date.now(),
      get message() {
        if (cachedMessage == null) cachedMessage = parseMessageTemplate(rawMessage, this.properties);
        return cachedMessage;
      },
      rawMessage,
      get properties() {
        if (cachedProps == null) cachedProps = resolveProperties({
          ...implicitContext ?? {},
          ...properties
        });
        return cachedProps;
      }
    };
    attachSourceLocation(record, sourceLocation);
    internalStringLogRecords.add(record);
    this.emit(record, bypassSinks);
  }
  logLazily(level, callback, properties = {}, sourceLocation) {
    if (this.isCertainlyDropped(level)) return;
    const implicitContext = getImplicitContextIfAny();
    let rawMessage = void 0;
    let msg = void 0;
    function realizeMessage() {
      if (msg == null || rawMessage == null) {
        msg = callback((tpl, ...values) => {
          rawMessage = tpl;
          return renderMessage(tpl, values);
        });
        if (rawMessage == null) throw new TypeError("No log record was made.");
      }
      return [msg, rawMessage];
    }
    const record = {
      category: this.category,
      level,
      get message() {
        return realizeMessage()[0];
      },
      get rawMessage() {
        return realizeMessage()[1];
      },
      timestamp: Date.now(),
      properties: {
        ...implicitContext ?? {},
        ...properties
      }
    };
    attachSourceLocation(record, sourceLocation);
    this.emit(record);
  }
  logTemplate(level, messageTemplate, values, properties = {}, sourceLocation) {
    if (this.isCertainlyDropped(level)) return;
    const implicitContext = getImplicitContextIfAny();
    const record = {
      category: this.category,
      level,
      message: renderMessage(messageTemplate, values),
      rawMessage: messageTemplate,
      timestamp: Date.now(),
      properties: {
        ...implicitContext ?? {},
        ...properties
      }
    };
    attachSourceLocation(record, sourceLocation);
    this.emit(record);
  }
  trace(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("trace") : void 0;
    if (typeof message === "string") return logStringMessage(this, "trace", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("trace", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("trace", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("trace", message, values, void 0, sourceLocation);
  }
  debug(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("debug") : void 0;
    if (typeof message === "string") return logStringMessage(this, "debug", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("debug", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("debug", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("debug", message, values, void 0, sourceLocation);
  }
  info(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("info") : void 0;
    if (typeof message === "string") return logStringMessage(this, "info", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("info", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("info", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("info", message, values, void 0, sourceLocation);
  }
  logError(level, error, props, sourceLocation) {
    if (typeof props !== "function") {
      this.log(level, "{error.message}", {
        ...props,
        error
      }, void 0, sourceLocation);
      return;
    }
    if (!this.isEnabledFor(level)) return Promise.resolve();
    const result = props();
    if (result instanceof Promise) return result.then((resolved) => {
      this.log(level, "{error.message}", {
        ...resolved,
        error
      }, void 0, sourceLocation);
    });
    this.log(level, "{error.message}", {
      ...result,
      error
    }, void 0, sourceLocation);
  }
  warn(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("warning") : void 0;
    if (message instanceof Error) return this.logError("warning", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("warning", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "warning", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("warning", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("warning", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("warning", message, values, void 0, sourceLocation);
  }
  warning(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("warning") : void 0;
    if (message instanceof Error) return this.logError("warning", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("warning", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "warning", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("warning", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("warning", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("warning", message, values, void 0, sourceLocation);
  }
  error(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("error") : void 0;
    if (message instanceof Error) return this.logError("error", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("error", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "error", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("error", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("error", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("error", message, values, void 0, sourceLocation);
  }
  fatal(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.captureSourceLocation("fatal") : void 0;
    if (message instanceof Error) return this.logError("fatal", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("fatal", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "fatal", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("fatal", message, void 0, sourceLocation);
    else if (!Array.isArray(message)) this.log("fatal", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("fatal", message, values, void 0, sourceLocation);
  }
};
var LoggerCtx = class LoggerCtx2 {
  logger;
  properties;
  constructor(logger, properties) {
    this.logger = logger;
    this.properties = properties;
  }
  get category() {
    return this.logger.category;
  }
  get parent() {
    return this.logger.parent;
  }
  getChild(subcategory) {
    return this.logger.getChild(subcategory).with(this.properties);
  }
  with(properties) {
    return new LoggerCtx2(this.logger, {
      ...this.properties,
      ...properties
    });
  }
  log(level, message, properties, bypassSinks, sourceLocation) {
    if (this.logger.isCertainlyDropped(level)) return;
    const contextProps = this.properties;
    this.logger.log(level, message, typeof properties === "function" ? () => resolveProperties({
      ...contextProps,
      ...properties()
    }) : () => resolveProperties({
      ...contextProps,
      ...properties
    }), bypassSinks, sourceLocation);
  }
  logLazily(level, callback, sourceLocation) {
    if (this.logger.isCertainlyDropped(level)) return;
    this.logger.logLazily(level, callback, resolveProperties(this.properties), sourceLocation);
  }
  logTemplate(level, messageTemplate, values, sourceLocation) {
    if (this.logger.isCertainlyDropped(level)) return;
    this.logger.logTemplate(level, messageTemplate, values, resolveProperties(this.properties), sourceLocation);
  }
  emit(record) {
    const recordWithContext = {
      ...record,
      properties: resolveProperties({
        ...this.properties,
        ...record.properties
      })
    };
    this.logger.emit(recordWithContext);
  }
  isEnabledFor(level) {
    return this.logger.isEnabledFor(level);
  }
  trace(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("trace") : void 0;
    if (typeof message === "string") return logStringMessage(this, "trace", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("trace", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("trace", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("trace", message, values, sourceLocation);
  }
  debug(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("debug") : void 0;
    if (typeof message === "string") return logStringMessage(this, "debug", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("debug", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("debug", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("debug", message, values, sourceLocation);
  }
  info(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("info") : void 0;
    if (typeof message === "string") return logStringMessage(this, "info", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("info", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("info", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("info", message, values, sourceLocation);
  }
  logError(level, error, props, sourceLocation) {
    if (typeof props !== "function") {
      this.log(level, "{error.message}", {
        ...props,
        error
      }, void 0, sourceLocation);
      return;
    }
    if (!this.isEnabledFor(level)) return Promise.resolve();
    const result = props();
    if (result instanceof Promise) return result.then((resolved) => {
      this.log(level, "{error.message}", {
        ...resolved,
        error
      }, void 0, sourceLocation);
    });
    this.log(level, "{error.message}", {
      ...result,
      error
    }, void 0, sourceLocation);
  }
  warn(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("warning") : void 0;
    if (message instanceof Error) return this.logError("warning", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("warning", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "warning", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("warning", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("warning", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("warning", message, values, sourceLocation);
  }
  warning(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("warning") : void 0;
    if (message instanceof Error) return this.logError("warning", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("warning", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "warning", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("warning", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("warning", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("warning", message, values, sourceLocation);
  }
  error(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("error") : void 0;
    if (message instanceof Error) return this.logError("error", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("error", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "error", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("error", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("error", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("error", message, values, sourceLocation);
  }
  fatal(message, ...values) {
    const sourceLocation = isSourceLocationCaptureActive() ? this.logger.captureSourceLocation("fatal") : void 0;
    if (message instanceof Error) return this.logError("fatal", message, values[0], sourceLocation);
    else if (typeof message === "string" && values[0] instanceof Error) this.log("fatal", message, { error: values[0] }, void 0, sourceLocation);
    else if (typeof message === "string") return logStringMessage(this, "fatal", message, values[0], sourceLocation);
    else if (typeof message === "function") this.logLazily("fatal", message, sourceLocation);
    else if (!Array.isArray(message)) this.log("fatal", "{*}", message, void 0, sourceLocation);
    else this.logTemplate("fatal", message, values, sourceLocation);
  }
};
var metaLogger = LoggerImpl.getLogger(["logtape", "meta"]);
function isNestedAccess(key) {
  return key.includes(".") || key.includes("[") || key.includes("?.");
}
function getOwnProperty(obj, key) {
  if (key === "__proto__" || key === "prototype" || key === "constructor") return void 0;
  if ((typeof obj === "object" || typeof obj === "function") && obj !== null) return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : void 0;
  return void 0;
}
function parseNextSegment(path, fromIndex) {
  const len = path.length;
  let i = fromIndex;
  if (i >= len) return null;
  let segment;
  if (path[i] === "[") {
    i++;
    if (i >= len) return null;
    if (path[i] === '"' || path[i] === "'") {
      const quote = path[i];
      i++;
      let segmentStr = "";
      while (i < len && path[i] !== quote) if (path[i] === "\\") {
        i++;
        if (i < len) {
          const escapeChar2 = path[i];
          switch (escapeChar2) {
            case "n":
              segmentStr += "\n";
              break;
            case "t":
              segmentStr += "	";
              break;
            case "r":
              segmentStr += "\r";
              break;
            case "b":
              segmentStr += "\b";
              break;
            case "f":
              segmentStr += "\f";
              break;
            case "v":
              segmentStr += "\v";
              break;
            case "0":
              segmentStr += "\0";
              break;
            case "\\":
              segmentStr += "\\";
              break;
            case '"':
              segmentStr += '"';
              break;
            case "'":
              segmentStr += "'";
              break;
            case "u":
              if (i + 4 < len) {
                const hex = path.slice(i + 1, i + 5);
                const codePoint = Number.parseInt(hex, 16);
                if (!Number.isNaN(codePoint)) {
                  segmentStr += String.fromCharCode(codePoint);
                  i += 4;
                } else segmentStr += escapeChar2;
              } else segmentStr += escapeChar2;
              break;
            default:
              segmentStr += escapeChar2;
          }
          i++;
        }
      } else {
        segmentStr += path[i];
        i++;
      }
      if (i >= len) return null;
      segment = segmentStr;
      i++;
    } else {
      const startIndex = i;
      while (i < len && path[i] !== "]" && path[i] !== "'" && path[i] !== '"') i++;
      if (i >= len) return null;
      const indexStr = path.slice(startIndex, i);
      if (indexStr.length === 0) return null;
      const indexNum = Number(indexStr);
      segment = Number.isNaN(indexNum) ? indexStr : indexNum;
    }
    while (i < len && path[i] !== "]") i++;
    if (i < len) i++;
  } else {
    const startIndex = i;
    while (i < len && path[i] !== "." && path[i] !== "[" && path[i] !== "?" && path[i] !== "]") i++;
    segment = path.slice(startIndex, i);
    if (segment.length === 0) return null;
  }
  if (i < len && path[i] === ".") i++;
  return {
    segment,
    nextIndex: i
  };
}
function accessProperty(obj, segment) {
  if (typeof segment === "string") return getOwnProperty(obj, segment);
  if (Array.isArray(obj) && segment >= 0 && segment < obj.length) return obj[segment];
  return void 0;
}
function resolvePropertyPath(obj, path) {
  if (obj == null) return void 0;
  if (path.length === 0 || path.endsWith(".")) return void 0;
  let current = obj;
  let i = 0;
  const len = path.length;
  while (i < len) {
    const isOptional = path.slice(i, i + 2) === "?.";
    if (isOptional) {
      i += 2;
      if (current == null) return void 0;
    } else if (current == null) return void 0;
    const result = parseNextSegment(path, i);
    if (result === null) return void 0;
    const { segment, nextIndex } = result;
    i = nextIndex;
    current = accessProperty(current, segment);
    if (current === void 0) return void 0;
  }
  return current;
}
function parseMessageTemplate(template, properties) {
  const length = template.length;
  if (length === 0) return [""];
  if (!template.includes("{")) return [template];
  const message = [];
  let startIndex = 0;
  for (let i = 0; i < length; i++) {
    const char = template[i];
    if (char === "{") {
      const nextChar = i + 1 < length ? template[i + 1] : "";
      if (nextChar === "{") {
        i++;
        continue;
      }
      const closeIndex = template.indexOf("}", i + 1);
      if (closeIndex === -1) continue;
      const beforeText = template.slice(startIndex, i);
      message.push(beforeText.replace(/{{/g, "{").replace(/}}/g, "}"));
      const key = template.slice(i + 1, closeIndex);
      let prop;
      const trimmedKey = key.trim();
      if (trimmedKey === "*") prop = key in properties ? properties[key] : "*" in properties ? properties["*"] : properties;
      else {
        if (key !== trimmedKey) prop = key in properties ? properties[key] : properties[trimmedKey];
        else prop = properties[key];
        if (prop === void 0 && isNestedAccess(trimmedKey)) prop = resolvePropertyPath(properties, trimmedKey);
      }
      message.push(prop);
      i = closeIndex;
      startIndex = i + 1;
    } else if (char === "}" && i + 1 < length && template[i + 1] === "}") i++;
  }
  const remainingText = template.slice(startIndex);
  message.push(remainingText.replace(/{{/g, "{").replace(/}}/g, "}"));
  return message;
}
function renderMessage(template, values) {
  const args = [];
  for (let i = 0; i < template.length; i++) {
    args.push(template[i]);
    if (i < values.length) args.push(values[i]);
  }
  return args;
}

// node_modules/@logtape/logtape/dist/context.js
var categoryPrefixSymbol = Symbol.for("logtape.categoryPrefix");
function getCategoryPrefix() {
  const rootLogger = LoggerImpl.getLogger();
  const store = rootLogger.contextLocalStorage?.getStore();
  if (store == null) return [];
  const prefix = store[categoryPrefixSymbol];
  return Array.isArray(prefix) ? prefix : [];
}
function getImplicitContextIfAny() {
  const rootLogger = LoggerImpl.getLogger();
  const store = rootLogger.contextLocalStorage?.getStore();
  if (store == null) return void 0;
  const keys = Object.keys(store);
  if (keys.length < 1) return void 0;
  const result = {};
  for (const key of keys) result[key] = store[key];
  return result;
}

// node_modules/@logtape/logtape/dist/sanitize.js
function escapeChar(charCode) {
  if (charCode === 10) return "\\n";
  if (charCode === 13) return "\\r";
  if (charCode === 27) return "\\x1b";
  return `\\x${charCode.toString(16).padStart(2, "0")}`;
}
function isDangerous(charCode, escapeNewlines) {
  if (charCode === 9) return false;
  if (charCode === 10 || charCode === 13) return escapeNewlines;
  if (charCode < 32 || charCode === 127) return true;
  return charCode >= 128 && charCode <= 159;
}
var sgrPattern = /^\x1b\[([0-9;:]*)m/;
var sgrReset = "\x1B[0m";
function sanitizeControlSequences(text, options = {}) {
  const preserveSgr = options.sgr !== "escape";
  const escapeNewlines = options.newlines === "escape";
  let needsWork = false;
  for (let i$1 = 0; i$1 < text.length; i$1++) {
    const charCode = text.charCodeAt(i$1);
    if (charCode === 27 || isDangerous(charCode, escapeNewlines)) {
      needsWork = true;
      break;
    }
  }
  if (!needsWork) return text;
  let result = "";
  let i = 0;
  let sgrOpen = false;
  while (i < text.length) {
    const charCode = text.charCodeAt(i);
    if (charCode === 27) {
      if (preserveSgr) {
        const sgr = sgrPattern.exec(text.slice(i));
        if (sgr != null) {
          result += sgr[0];
          sgrOpen = !isSgrReset(sgr[1]);
          i += sgr[0].length;
          continue;
        }
      }
      result += escapeChar(27);
      i++;
    } else if (isDangerous(charCode, escapeNewlines)) {
      result += escapeChar(charCode);
      i++;
    } else {
      result += text[i];
      i++;
    }
  }
  return sgrOpen ? result + sgrReset : result;
}
function isSgrReset(parameters) {
  return /^0*$/.test(parameters.replace(/[;:]/g, ""));
}
function getSanitizer(options) {
  if (options === false) return null;
  const resolved = options ?? {};
  return (text) => sanitizeControlSequences(text, resolved);
}

// node_modules/@logtape/logtape/dist/circular.js
function createCircularReplacer(inner) {
  const sources = [];
  const results = [];
  return function(key, value) {
    const result = inner === void 0 ? value : inner.call(this, key, value);
    if (typeof result !== "object" || result === null) return result;
    while (results.length > 0 && results[results.length - 1] !== this) {
      results.pop();
      sources.pop();
    }
    for (let i = 0; i < results.length; i++) if (results[i] === result || sources[i] === value) return "[Circular]";
    sources.push(value);
    results.push(result);
    return result;
  };
}
function stringifyWithoutCycles(value, replacer, space) {
  try {
    return JSON.stringify(value, replacer, space);
  } catch {
    return JSON.stringify(value, createCircularReplacer(replacer), space);
  }
}

// node_modules/@logtape/logtape/dist/util.js
var util_exports = {};
__export(util_exports, {
  inspect: () => inspect
});
function inspect(obj, options) {
  const indent = options?.compact === true ? void 0 : 2;
  return stringifyWithoutCycles(obj, void 0, indent) ?? "undefined";
}

// node_modules/@logtape/logtape/dist/formatter.js
var levelAbbreviations = {
  "trace": "TRC",
  "debug": "DBG",
  "info": "INF",
  "warning": "WRN",
  "error": "ERR",
  "fatal": "FTL"
};
var platformInspect = typeof document !== "undefined" || typeof navigator !== "undefined" && navigator.product === "ReactNative" ? (v) => stringifyWithoutCycles(v) : "Deno" in globalThis && "inspect" in globalThis.Deno && typeof globalThis.Deno.inspect === "function" ? (v, opts) => globalThis.Deno.inspect(v, {
  strAbbreviateSize: Infinity,
  iterableLimit: Infinity,
  ...opts
}) : util_exports != null && "inspect" in util_exports && typeof inspect === "function" ? (v, opts) => inspect(v, {
  maxArrayLength: Infinity,
  maxStringLength: Infinity,
  ...opts
}) : (v) => stringifyWithoutCycles(v);
var inspect2 = (value, options) => String(platformInspect(value, options));
var utf8Encoder = new TextEncoder();
function getValueRenderer(value, sanitize, fallback) {
  if (value == null) return fallback;
  if (typeof value === "function") return (v) => value(v, inspect2);
  if (value !== "bare") throw new TypeError(`Invalid value option: ${JSON.stringify(value)}. It must be "bare" or a function.`);
  const sanitizeBare = sanitize === false ? null : getSanitizer({
    sgr: "escape",
    newlines: sanitize?.newlines ?? "escape"
  });
  return sanitizeBare == null ? (v) => typeof v === "string" ? v : fallback(v) : (v) => typeof v === "string" ? sanitizeBare(v) : fallback(v);
}
function renderMessageParts(msgParts, valueRenderer, sanitize) {
  const msgLen = msgParts.length;
  const renderPart = sanitize == null ? (part) => part : (part) => sanitize(part);
  if (msgLen === 1) return renderPart(msgParts[0]);
  if (msgLen <= 6) {
    let message = "";
    for (let i = 0; i < msgLen; i++) message += i % 2 === 0 ? renderPart(msgParts[i]) : valueRenderer(msgParts[i]);
    return message;
  }
  const parts = new Array(msgLen);
  for (let i = 0; i < msgLen; i++) parts[i] = i % 2 === 0 ? renderPart(msgParts[i]) : valueRenderer(msgParts[i]);
  return parts.join("");
}
function padZero(num2) {
  return num2 < 10 ? `0${num2}` : `${num2}`;
}
function padThree(num2) {
  return num2 < 10 ? `00${num2}` : num2 < 100 ? `0${num2}` : `${num2}`;
}
var fixedOffsetPattern = /^([+-])(0\d|1\d|2[0-3]):([0-5]\d)$/;
function formatOffset(minutes, full) {
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hour = padZero(Math.floor(absolute / 60));
  const minute = padZero(absolute % 60);
  if (!full && minute === "00") return `${sign}${hour}`;
  return `${sign}${hour}:${minute}`;
}
function readPartsFromFormatter(formatter, ts) {
  const parts = formatter.formatToParts(new Date(ts));
  let year = "";
  let month = "";
  let day = "";
  let hour = "";
  let minute = "";
  let second = "";
  for (const part of parts) if (part.type === "year") year = part.value;
  else if (part.type === "month") month = part.value;
  else if (part.type === "day") day = part.value;
  else if (part.type === "hour") hour = part.value;
  else if (part.type === "minute") minute = part.value;
  else if (part.type === "second") second = part.value;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second
  };
}
function getDateParts(ts, config) {
  const d = new Date(ts);
  const ms = padThree(d.getUTCMilliseconds());
  if (config.kind === "utc") return {
    year: `${d.getUTCFullYear()}`,
    month: padZero(d.getUTCMonth() + 1),
    day: padZero(d.getUTCDate()),
    hour: padZero(d.getUTCHours()),
    minute: padZero(d.getUTCMinutes()),
    second: padZero(d.getUTCSeconds()),
    ms,
    offsetMinutes: 0
  };
  if (config.kind === "local") return {
    year: `${d.getFullYear()}`,
    month: padZero(d.getMonth() + 1),
    day: padZero(d.getDate()),
    hour: padZero(d.getHours()),
    minute: padZero(d.getMinutes()),
    second: padZero(d.getSeconds()),
    ms,
    offsetMinutes: -d.getTimezoneOffset()
  };
  if (config.kind === "offset") {
    const shifted = new Date(ts + config.minutes * 6e4);
    return {
      year: `${shifted.getUTCFullYear()}`,
      month: padZero(shifted.getUTCMonth() + 1),
      day: padZero(shifted.getUTCDate()),
      hour: padZero(shifted.getUTCHours()),
      minute: padZero(shifted.getUTCMinutes()),
      second: padZero(shifted.getUTCSeconds()),
      ms,
      offsetMinutes: config.minutes
    };
  }
  const parts = readPartsFromFormatter(config.formatter, ts);
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second), d.getUTCMilliseconds());
  const offsetMinutes = Math.round((asUtc - ts) / 6e4);
  return {
    ...parts,
    ms,
    offsetMinutes
  };
}
function resolveTimeZone(timeZone) {
  if (typeof timeZone === "undefined") return { kind: "utc" };
  if (timeZone === null) return { kind: "local" };
  const offsetMatch = fixedOffsetPattern.exec(timeZone);
  if (offsetMatch != null) {
    const sign = offsetMatch[1] === "-" ? -1 : 1;
    const hours = Number(offsetMatch[2]);
    const minutes = Number(offsetMatch[3]);
    return {
      kind: "offset",
      minutes: sign * (hours * 60 + minutes)
    };
  }
  if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") throw new TypeError(`Invalid timeZone option: ${JSON.stringify(timeZone)}. This environment does not support IANA time zones.`);
  try {
    return {
      kind: "iana",
      formatter: new Intl.DateTimeFormat("en-CA", {
        timeZone,
        hour12: false,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })
    };
  } catch {
    throw new TypeError(`Invalid timeZone option: ${JSON.stringify(timeZone)}. Expected an IANA time zone name (e.g., "Asia/Seoul") or a fixed UTC offset string (e.g., "+09:00").`);
  }
}
function createTimestampFormatter(pattern, timeZone) {
  if (pattern === "none") return () => null;
  if (pattern === "rfc3339" && timeZone.kind === "utc") return (ts) => new Date(ts).toISOString();
  return (ts) => {
    const parts = getDateParts(ts, timeZone);
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    const time = `${parts.hour}:${parts.minute}:${parts.second}.${parts.ms}`;
    const tzLong = formatOffset(parts.offsetMinutes, true);
    const tzShort = formatOffset(parts.offsetMinutes, false);
    if (pattern === "date-time-timezone") return `${date} ${time} ${tzLong}`;
    if (pattern === "date-time-tz") return `${date} ${time} ${tzShort}`;
    if (pattern === "date-time") return `${date} ${time}`;
    if (pattern === "time-timezone") return `${time} ${tzLong}`;
    if (pattern === "time-tz") return `${time} ${tzShort}`;
    if (pattern === "time") return time;
    if (pattern === "date") return date;
    return `${date}T${time}${tzLong}`;
  };
}
var levelRenderersCache = {
  ABBR: levelAbbreviations,
  abbr: {
    trace: "trc",
    debug: "dbg",
    info: "inf",
    warning: "wrn",
    error: "err",
    fatal: "ftl"
  },
  FULL: {
    trace: "TRACE",
    debug: "DEBUG",
    info: "INFO",
    warning: "WARNING",
    error: "ERROR",
    fatal: "FATAL"
  },
  full: {
    trace: "trace",
    debug: "debug",
    info: "info",
    warning: "warning",
    error: "error",
    fatal: "fatal"
  },
  L: {
    trace: "T",
    debug: "D",
    info: "I",
    warning: "W",
    error: "E",
    fatal: "F"
  },
  l: {
    trace: "t",
    debug: "d",
    info: "i",
    warning: "w",
    error: "e",
    fatal: "f"
  }
};
function getLineEndingValue(lineEnding) {
  return lineEnding === "crlf" ? "\r\n" : "\n";
}
var jsonControlPattern = /[\u007f-\u009f]/g;
function escapeJsonControlChars(json) {
  return json.replace(jsonControlPattern, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}
function bigintReplacer(_key, value) {
  return typeof value === "bigint" ? value.toString() : value;
}
function stringifyJsonMessageValue(value) {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return JSON.stringify(value);
  return stringifyWithoutCycles(value, bigintReplacer);
}
function jsonReplacer(_key, value) {
  if (typeof value === "bigint") return value.toString();
  if (!(value instanceof Error)) return value;
  const serialized = {
    name: value.name,
    message: value.message
  };
  if (typeof value.stack === "string") serialized.stack = value.stack;
  const cause = value.cause;
  if (cause !== void 0) serialized.cause = cause;
  if (typeof AggregateError !== "undefined" && value instanceof AggregateError) serialized.errors = value.errors;
  for (const key of Object.keys(value)) if (!(key in serialized)) serialized[key] = value[key];
  return serialized;
}
function renderDefaultJsonLinesMessage(message) {
  const messageLength = message.length;
  if (messageLength === 1) return message[0];
  if (messageLength === 3) return message[0] + stringifyJsonMessageValue(message[1]) + message[2];
  let rendered = message[0];
  for (let i = 1; i < messageLength; i++) rendered += i & 1 ? stringifyJsonMessageValue(message[i]) : message[i];
  return rendered;
}
function stringifyJsonLinesField(key, value) {
  if (value != null && (typeof value === "object" || typeof value === "function" || typeof value === "bigint")) {
    const toJSON = value.toJSON;
    if (typeof toJSON === "function") value = toJSON.call(value, key);
  }
  return JSON.stringify(jsonReplacer(key, value), createCircularReplacer(jsonReplacer));
}
function formatDefaultJsonLinesRecord(record, lineEnding) {
  const level = record.level === "warning" ? "WARN" : record.level.toUpperCase();
  const messageJson = stringifyJsonLinesField("message", renderDefaultJsonLinesMessage(record.message));
  const propertiesJson = stringifyJsonLinesField("properties", record.properties);
  let line = `{"@timestamp":${JSON.stringify(new Date(record.timestamp).toISOString())},"level":${JSON.stringify(level)}`;
  if (messageJson !== void 0) line += `,"message":${messageJson}`;
  line += `,"logger":${JSON.stringify(record.category.join("."))}`;
  if (propertiesJson !== void 0) line += `,"properties":${propertiesJson}`;
  return escapeJsonControlChars(`${line}}`) + lineEnding;
}
function getTextFormatter(options = {}) {
  const timestampRenderer = (() => {
    const tsOption = options.timestamp;
    const timeZone = resolveTimeZone(options.timeZone);
    if (tsOption == null) return createTimestampFormatter("date-time-timezone", timeZone);
    else if (tsOption === "disabled") return createTimestampFormatter("none", timeZone);
    else if (typeof tsOption === "string" && (tsOption === "date-time-timezone" || tsOption === "date-time-tz" || tsOption === "date-time" || tsOption === "time-timezone" || tsOption === "time-tz" || tsOption === "time" || tsOption === "date" || tsOption === "rfc3339" || tsOption === "none")) return createTimestampFormatter(tsOption, timeZone);
    else return tsOption;
  })();
  const categorySeparator = options.category ?? "\xB7";
  const sanitize = getSanitizer(options.sanitize);
  const sanitizeCategory = getSanitizer(options.sanitize === false ? false : {
    ...options.sanitize,
    sgr: "escape"
  });
  const valueRenderer = getValueRenderer(options.value, options.sanitize, inspect2);
  const levelRenderer = (() => {
    const levelOption = options.level;
    if (levelOption == null || levelOption === "ABBR") return (level) => levelRenderersCache.ABBR[level];
    else if (levelOption === "abbr") return (level) => levelRenderersCache.abbr[level];
    else if (levelOption === "FULL") return (level) => levelRenderersCache.FULL[level];
    else if (levelOption === "full") return (level) => levelRenderersCache.full[level];
    else if (levelOption === "L") return (level) => levelRenderersCache.L[level];
    else if (levelOption === "l") return (level) => levelRenderersCache.l[level];
    else return levelOption;
  })();
  const lineEnding = getLineEndingValue(options.lineEnding);
  const sourceLocationRenderer = getSourceLocationRenderer(options.sourceLocation, options.sanitize === false ? null : getSanitizer({
    ...options.sanitize,
    sgr: "escape",
    newlines: "escape"
  }));
  const formatter = options.format ?? (({ timestamp, level, category, message, sourceLocation }) => `${timestamp ? `${timestamp} ` : ""}[${level}] ${category}${sourceLocation == null ? "" : ` (${sourceLocation})`}: ${message}`);
  return (record) => {
    const message = renderMessageParts(record.message, valueRenderer, sanitize);
    const timestamp = timestampRenderer(record.timestamp);
    const level = levelRenderer(record.level);
    const categoryParts = sanitizeCategory == null ? record.category : record.category.map(sanitizeCategory);
    const category = typeof categorySeparator === "function" ? categorySeparator(categoryParts) : categoryParts.join(categorySeparator);
    const values = {
      timestamp,
      level,
      category,
      message,
      record
    };
    if (sourceLocationRenderer != null) values.sourceLocation = record.sourceLocation == null ? null : sourceLocationRenderer(record.sourceLocation);
    return `${formatter(values)}${lineEnding}`;
  };
}
function getSourceLocationRenderer(option, sanitize) {
  if (option == null || option === false) return null;
  const render = option === true ? (location) => `${location.file}:${location.line}:${location.column}` : option;
  if (sanitize == null) return render;
  return (location) => sanitize(render(location));
}
var defaultTextFormatter = getTextFormatter();
var RESET = "\x1B[0m";
var ansiColors = {
  black: "\x1B[30m",
  red: "\x1B[31m",
  green: "\x1B[32m",
  yellow: "\x1B[33m",
  blue: "\x1B[34m",
  magenta: "\x1B[35m",
  cyan: "\x1B[36m",
  white: "\x1B[37m"
};
var ansiStyles = {
  bold: "\x1B[1m",
  dim: "\x1B[2m",
  italic: "\x1B[3m",
  underline: "\x1B[4m",
  strikethrough: "\x1B[9m"
};
var defaultLevelColors = {
  trace: null,
  debug: "blue",
  info: "green",
  warning: "yellow",
  error: "red",
  fatal: "magenta"
};
function getAnsiColorFormatter(options = {}) {
  const format = options.format;
  const timestampStyle = typeof options.timestampStyle === "undefined" ? "dim" : options.timestampStyle;
  const timestampColor = options.timestampColor ?? null;
  const timestampPrefix = `${timestampStyle == null ? "" : ansiStyles[timestampStyle]}${timestampColor == null ? "" : ansiColors[timestampColor]}`;
  const timestampSuffix = timestampStyle == null && timestampColor == null ? "" : RESET;
  const levelStyle = typeof options.levelStyle === "undefined" ? "bold" : options.levelStyle;
  const levelColors = options.levelColors ?? defaultLevelColors;
  const categoryStyle = typeof options.categoryStyle === "undefined" ? "dim" : options.categoryStyle;
  const categoryColor = options.categoryColor ?? null;
  const categoryPrefix = `${categoryStyle == null ? "" : ansiStyles[categoryStyle]}${categoryColor == null ? "" : ansiColors[categoryColor]}`;
  const categorySuffix = categoryStyle == null && categoryColor == null ? "" : RESET;
  return getTextFormatter({
    timestamp: "date-time-tz",
    value(value, fallbackInspect) {
      return fallbackInspect(value, { colors: true });
    },
    ...options,
    ...options.value === "bare" ? { value: getValueRenderer("bare", options.sanitize, (v) => inspect2(v, { colors: true })) } : {},
    format({ timestamp, level, category, message, sourceLocation, record }) {
      const levelColor = levelColors[record.level];
      timestamp = timestamp == null ? null : `${timestampPrefix}${timestamp}${timestampSuffix}`;
      level = `${levelStyle == null ? "" : ansiStyles[levelStyle]}${levelColor == null ? "" : ansiColors[levelColor]}${level}${levelStyle == null && levelColor == null ? "" : RESET}`;
      if (format == null) return `${timestamp == null ? "" : `${timestamp} `}${level} ${categoryPrefix}${category}${sourceLocation == null ? "" : ` (${sourceLocation})`}:${categorySuffix} ${message}`;
      const values = {
        timestamp,
        level,
        category: `${categoryPrefix}${category}${categorySuffix}`,
        message,
        record
      };
      if (sourceLocation !== void 0) values.sourceLocation = sourceLocation == null ? null : `${categoryPrefix}${sourceLocation}${categorySuffix}`;
      return format(values);
    }
  });
}
var ansiColorFormatter = getAnsiColorFormatter();
function getJsonLinesFormatter(options = {}) {
  const lineEnding = getLineEndingValue(options.lineEnding);
  if (!options.categorySeparator && !options.message && !options.properties) return (record) => formatDefaultJsonLinesRecord(record, lineEnding);
  const isTemplateMessage = options.message === "template";
  const propertiesOption = options.properties ?? "nest:properties";
  let joinCategory;
  if (typeof options.categorySeparator === "function") joinCategory = options.categorySeparator;
  else {
    const separator = options.categorySeparator ?? ".";
    joinCategory = (category) => category.join(separator);
  }
  let getProperties;
  if (propertiesOption === "flatten") getProperties = (properties) => properties;
  else if (propertiesOption.startsWith("prepend:")) {
    const prefix = propertiesOption.substring(8);
    if (prefix === "") throw new TypeError(`Invalid properties option: ${JSON.stringify(propertiesOption)}. It must be of the form "prepend:<prefix>" where <prefix> is a non-empty string.`);
    getProperties = (properties) => {
      const result = {};
      for (const key in properties) result[`${prefix}${key}`] = properties[key];
      return result;
    };
  } else if (propertiesOption.startsWith("nest:")) {
    const key = propertiesOption.substring(5);
    getProperties = (properties) => ({ [key]: properties });
  } else throw new TypeError(`Invalid properties option: ${JSON.stringify(propertiesOption)}. It must be "flatten", "prepend:<prefix>", or "nest:<key>".`);
  let getMessage;
  if (isTemplateMessage) getMessage = (record) => {
    if (typeof record.rawMessage === "string") return record.rawMessage;
    let msg = "";
    for (let i = 0; i < record.rawMessage.length; i++) {
      if (i > 0) msg += "{}";
      msg += record.rawMessage[i];
    }
    return msg;
  };
  else getMessage = (record) => {
    const msgLen = record.message.length;
    if (msgLen === 1) return record.message[0];
    let msg = "";
    for (let i = 0; i < msgLen; i++) msg += i % 2 < 1 ? record.message[i] : stringifyJsonMessageValue(record.message[i]);
    return msg;
  };
  return (record) => {
    return escapeJsonControlChars(JSON.stringify({
      "@timestamp": new Date(record.timestamp).toISOString(),
      level: record.level === "warning" ? "WARN" : record.level.toUpperCase(),
      message: getMessage(record),
      logger: joinCategory(record.category),
      ...getProperties(record.properties)
    }, createCircularReplacer(jsonReplacer))) + lineEnding;
  };
}
var jsonLinesFormatter = getJsonLinesFormatter();
function renderStructuredMessage(record, template) {
  if (template) {
    if (typeof record.rawMessage === "string") return record.rawMessage;
    return record.rawMessage.join("{}");
  }
  return renderMessageParts(record.message, stringifyLogfmtValue);
}
function filterLogfmtKey(key) {
  if (key === "") return null;
  let needsEscape = false;
  for (const char of key) {
    const code = char.codePointAt(0);
    if (shouldEscapeLogfmtKeyChar(char, code)) {
      needsEscape = true;
      break;
    }
  }
  if (!needsEscape) return key;
  let result = "";
  for (const char of key) {
    const code = char.codePointAt(0);
    if (shouldEscapeLogfmtKeyChar(char, code)) result += encodeLogfmtKeyChar(char);
    else result += char;
  }
  return result;
}
function isTerminalControlCode(code) {
  return code === 127 || code >= 128 && code <= 159;
}
function shouldEscapeLogfmtKeyChar(char, code) {
  return code <= 32 || isTerminalControlCode(code) || code === 65533 || char === "=" || char === '"' || char === "%";
}
function encodeLogfmtKeyChar(char) {
  let result = "";
  for (const byte of utf8Encoder.encode(char)) result += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  return result;
}
function stringifyLogfmtValue(value) {
  if (typeof value === "string") return value;
  if (value === null) return "null";
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint" || typeof value === "undefined" || typeof value === "symbol" || typeof value === "function") return String(value);
  try {
    const json = JSON.stringify(value, jsonReplacer);
    if (typeof json === "string") return unwrapJsonStringLiteral(json);
  } catch {
  }
  return inspect2(value, { colors: false });
}
function unwrapJsonStringLiteral(json) {
  if (json.startsWith('"') && json.endsWith('"')) return JSON.parse(json);
  return json;
}
function quoteLogfmtValue(value, isString) {
  let needsQuote = value === "" || isString && shouldQuoteStringLiteral(value);
  for (const char of value) {
    const code = char.codePointAt(0);
    if (shouldQuoteLogfmtValueChar(char, code)) {
      needsQuote = true;
      break;
    }
  }
  if (!needsQuote) return value;
  let quoted = "";
  for (const char of value) {
    const code = char.codePointAt(0);
    quoted += escapeLogfmtValueChar(char, code);
  }
  return `"${quoted}"`;
}
function shouldQuoteStringLiteral(value) {
  return value === "null" || value === "undefined" || value === "true" || value === "false";
}
function shouldQuoteLogfmtValueChar(char, code) {
  return code <= 32 || isTerminalControlCode(code) || code === 65533 || char === "=" || char === '"' || char === "\\";
}
function escapeLogfmtValueChar(char, code) {
  switch (char) {
    case "	":
      return "\\t";
    case "\n":
      return "\\n";
    case "\r":
      return "\\r";
    case '"':
      return '\\"';
    case "\\":
      return "\\\\";
    default:
      return code <= 31 || isTerminalControlCode(code) ? `\\u${code.toString(16).padStart(4, "0")}` : char;
  }
}
function formatLogfmtValue(value) {
  const stringified = stringifyLogfmtValue(value);
  return quoteLogfmtValue(stringified, typeof value === "string");
}
function pushLogfmtPair(pairs, key, value) {
  const filteredKey = filterLogfmtKey(key);
  if (filteredKey == null) return;
  pairs.push(`${filteredKey}=${formatLogfmtValue(value)}`);
}
function getLogfmtFormatter(options = {}) {
  const prependPrefix = "prepend:";
  const lineEnding = getLineEndingValue(options.lineEnding);
  const timestampRenderer = createTimestampFormatter("rfc3339", resolveTimeZone(options.timeZone));
  const isTemplateMessage = options.message === "template";
  const propertiesOption = options.properties ?? "flatten";
  let joinCategory;
  if (typeof options.categorySeparator === "function") joinCategory = options.categorySeparator;
  else {
    const separator = options.categorySeparator ?? ".";
    joinCategory = (category) => category.join(separator);
  }
  let propertyPrefix = "";
  if (propertiesOption === "flatten") propertyPrefix = "";
  else if (propertiesOption.startsWith(prependPrefix)) {
    propertyPrefix = propertiesOption.substring(prependPrefix.length);
    if (propertyPrefix === "") throw new TypeError("Invalid properties option: " + JSON.stringify(propertiesOption) + '. It must be of the form "prepend:<prefix>" where <prefix> is a non-empty string.');
  } else throw new TypeError(`Invalid properties option: ${JSON.stringify(propertiesOption)}. It must be "flatten" or "prepend:<prefix>".`);
  return (record) => {
    const pairs = [];
    pushLogfmtPair(pairs, "time", timestampRenderer(record.timestamp));
    pushLogfmtPair(pairs, "level", record.level);
    pushLogfmtPair(pairs, "logger", joinCategory(record.category));
    pushLogfmtPair(pairs, "msg", renderStructuredMessage(record, isTemplateMessage));
    for (const key in record.properties) if (Object.prototype.hasOwnProperty.call(record.properties, key)) pushLogfmtPair(pairs, `${propertyPrefix}${key}`, record.properties[key]);
    return `${pairs.join(" ")}${lineEnding}`;
  };
}
var logfmtFormatter = getLogfmtFormatter();
var logLevelStyles = {
  "trace": "background-color: gray; color: white;",
  "debug": "background-color: gray; color: white;",
  "info": "background-color: white; color: black;",
  "warning": "background-color: orange; color: black;",
  "error": "background-color: red; color: white;",
  "fatal": "background-color: maroon; color: white;"
};
function defaultConsoleFormatter(record) {
  return formatConsoleRecord(record, void 0);
}
function formatConsoleRecord(record, sourceLocation) {
  let msg = "";
  const values = [];
  for (let i = 0; i < record.message.length; i++) if (i % 2 === 0) msg += sanitizeControlSequences(record.message[i]);
  else {
    msg += "%o";
    values.push(record.message[i]);
  }
  const date = new Date(record.timestamp);
  const time = `${date.getUTCHours().toString().padStart(2, "0")}:${date.getUTCMinutes().toString().padStart(2, "0")}:${date.getUTCSeconds().toString().padStart(2, "0")}.${date.getUTCMilliseconds().toString().padStart(3, "0")}`;
  const category = record.category.map((c) => sanitizeControlSequences(c, { sgr: "escape" })).join("\xB7");
  if (sourceLocation == null) return [
    `%c${time} %c${levelAbbreviations[record.level]}%c %c${category} %c${msg}`,
    "color: gray;",
    logLevelStyles[record.level],
    "background-color: default;",
    "color: gray;",
    "color: default;",
    ...values
  ];
  return [
    `%c${time} %c${levelAbbreviations[record.level]}%c %c${category} (%s) %c${msg}`,
    "color: gray;",
    logLevelStyles[record.level],
    "background-color: default;",
    "color: gray;",
    sourceLocation,
    "color: default;",
    ...values
  ];
}

// node_modules/@logtape/logtape/dist/sink.js
var immediateSinkSymbol2 = Symbol.for("LogTape.sinkSnapshotPolicy.immediate");
function createSinkNotifications(sink, interval, onDrop, onError) {
  let notificationDepth = 0;
  let dropped = 0;
  let timer = null;
  function notify(callback, event) {
    notificationDepth++;
    try {
      const result = callback(event);
      if (result != null) Promise.resolve(result).catch(() => {
      });
    } catch {
    } finally {
      notificationDepth--;
    }
  }
  function reportDrops() {
    const count = dropped;
    dropped = 0;
    if (count > 0 && onDrop != null) notify(onDrop, {
      count,
      reason: "overflow"
    });
  }
  return {
    get notifying() {
      return notificationDepth > 0;
    },
    drop() {
      if (onDrop == null) return;
      dropped++;
      if (timer == null) timer = setTimeout(() => {
        timer = null;
        reportDrops();
      }, interval);
    },
    error(error, operation, defer = false) {
      if (onError == null) return;
      const event = {
        error,
        sink,
        operation
      };
      if (defer) queueMicrotask(() => notify(onError, event));
      else notify(onError, event);
    },
    dispose() {
      if (timer != null) {
        clearTimeout(timer);
        timer = null;
      }
      reportDrops();
    }
  };
}
function getConsoleSink(options = {}) {
  const formatter = options.formatter ?? defaultConsoleFormatter;
  const levelMap = {
    trace: "debug",
    debug: "debug",
    info: "info",
    warning: "warn",
    error: "error",
    fatal: "error",
    ...options.levelMap ?? {}
  };
  const console2 = options.console ?? globalThis.console;
  const writeToConsole = (record, args) => {
    const method = levelMap[record.level];
    if (method === void 0) throw new TypeError(`Invalid log level: ${record.level}.`);
    if (typeof args === "string") {
      const msg = args.replace(/\r?\n$/, "");
      console2[method](msg);
    } else console2[method](...args);
  };
  const baseSink = (record) => {
    writeToConsole(record, formatter(record));
  };
  if (!options.nonBlocking) return baseSink;
  const nonBlockingConfig = options.nonBlocking === true ? {} : options.nonBlocking;
  const bufferSize = nonBlockingConfig.bufferSize ?? 100;
  const flushInterval = nonBlockingConfig.flushInterval ?? 100;
  const notifications = createSinkNotifications("console", flushInterval, nonBlockingConfig.onDrop, nonBlockingConfig.onError);
  const buffer = [];
  let flushTimer = null;
  let scheduledFlushTimer = null;
  let disposed = false;
  let flushScheduled = false;
  const maxBufferSize = bufferSize * 2;
  function flush() {
    if (buffer.length === 0) return;
    const records = buffer.splice(0);
    for (const record of records) {
      let operation = "format";
      try {
        const args = formatter(record);
        operation = "write";
        writeToConsole(record, args);
      } catch (error) {
        notifications.error(error, operation);
      }
    }
  }
  function scheduleFlush() {
    if (flushScheduled) return;
    flushScheduled = true;
    scheduledFlushTimer = setTimeout(() => {
      scheduledFlushTimer = null;
      flushScheduled = false;
      flush();
    }, 0);
  }
  function startFlushTimer() {
    if (flushTimer !== null || disposed) return;
    flushTimer = setInterval(() => {
      flush();
    }, flushInterval);
  }
  const nonBlockingSink = (record) => {
    if (disposed || notifications.notifying) return;
    if (buffer.length >= maxBufferSize && buffer.length > 0) {
      buffer.shift();
      notifications.drop();
    }
    buffer.push(record);
    if (buffer.length >= bufferSize) scheduleFlush();
    else if (flushTimer === null) startFlushTimer();
  };
  nonBlockingSink[disposeSymbol] = () => {
    if (disposed) return;
    disposed = true;
    if (flushTimer !== null) {
      clearInterval(flushTimer);
      flushTimer = null;
    }
    if (scheduledFlushTimer !== null) {
      clearTimeout(scheduledFlushTimer);
      scheduledFlushTimer = null;
      flushScheduled = false;
    }
    notifications.dispose();
    flush();
  };
  return nonBlockingSink;
}
var _asyncSinkError = Symbol.for("logtape.asyncSinkError");

// node_modules/@logtape/logtape/dist/config.js
var currentConfig = null;
var activeScopedConfigCount = 0;
var globalConfigMutationInProgress = false;
var strongRefs = /* @__PURE__ */ new Set();
var installedSinks = /* @__PURE__ */ new Set();
var inspectionStateSymbol = Symbol.for("logtape.inspectionState");
function getInspectionState() {
  const registry = globalThis;
  const state = registry[inspectionStateSymbol];
  if (state != null && state.loggers instanceof WeakMap) return state;
  const newState = {
    configured: false,
    loggers: /* @__PURE__ */ new WeakMap()
  };
  registry[inspectionStateSymbol] = newState;
  return newState;
}
var filterDisposables = /* @__PURE__ */ new Set();
var sinkDisposables = /* @__PURE__ */ new Set();
var asyncFilterDisposables = /* @__PURE__ */ new Set();
var asyncSinkDisposables = /* @__PURE__ */ new Set();
var unregisterDisposeHook;
function getSourceLocationRoot() {
  return LoggerImpl.getLogger();
}
function isLoggerConfigMeta(cfg) {
  const category = Array.isArray(cfg.category) ? cfg.category : [cfg.category];
  return category.length === 0 || category.length === 1 && category[0] === "logtape" || category.length === 2 && category[0] === "logtape" && category[1] === "meta";
}
function registerDisposeHook(allowAsync) {
  unregisterDisposeHook?.();
  unregisterDisposeHook = void 0;
  const handler = allowAsync ? disposeInternal : disposeSyncInternal;
  if (typeof globalThis.EdgeRuntime !== "string" && "process" in globalThis && !("Deno" in globalThis)) {
    const proc = globalThis.process;
    const onMethod = proc?.["on"];
    if (typeof onMethod === "function") {
      onMethod.call(proc, "exit", handler);
      unregisterDisposeHook = () => {
        const offMethod = proc?.["off"] ?? proc?.["removeListener"];
        if (typeof offMethod === "function") offMethod.call(proc, "exit", handler);
      };
      return;
    }
  }
  const addEventListenerMethod = globalThis.addEventListener;
  if (typeof addEventListenerMethod !== "function") return;
  const removeEventListenerMethod = globalThis.removeEventListener;
  if ("Deno" in globalThis) {
    addEventListenerMethod.call(globalThis, "unload", handler);
    if (typeof removeEventListenerMethod === "function") unregisterDisposeHook = () => {
      removeEventListenerMethod.call(globalThis, "unload", handler);
    };
  } else {
    addEventListenerMethod.call(globalThis, "pagehide", handler);
    if (typeof removeEventListenerMethod === "function") unregisterDisposeHook = () => {
      removeEventListenerMethod.call(globalThis, "pagehide", handler);
    };
  }
}
function configureSync(config) {
  runGlobalConfigMutationSync("configureSync()", () => {
    if (currentConfig != null && !config.reset) throw new ConfigError("Already configured; if you want to reset, turn on the reset flag.");
    if (asyncFilterDisposables.size > 0 || asyncSinkDisposables.size > 0) throw new ConfigError("Previously configured async disposables are still active. Use configure() instead or explicitly dispose them using dispose().");
    disposeSyncInternal();
    resetInternal();
    try {
      configureInternal(config, false);
    } catch (e) {
      if (e instanceof ConfigError) {
        disposeSyncInternal();
        resetInternal();
      }
      throw e;
    }
  });
}
function configureInternal(config, allowAsync) {
  currentConfig = config;
  getInspectionState().configured = true;
  let metaConfigured = false;
  let capturesSourceLocation = false;
  const configuredCategories = /* @__PURE__ */ new Set();
  for (const cfg of config.loggers) {
    if (isLoggerConfigMeta(cfg)) metaConfigured = true;
    const categoryKey2 = Array.isArray(cfg.category) ? JSON.stringify(cfg.category) : JSON.stringify([cfg.category]);
    if (configuredCategories.has(categoryKey2)) throw new ConfigError(`Duplicate logger configuration for category: ${categoryKey2}. Each category can only be configured once.`);
    configuredCategories.add(categoryKey2);
    const logger = LoggerImpl.getLogger(cfg.category);
    for (const sinkId of cfg.sinks ?? []) {
      const sink = config.sinks[sinkId];
      if (!sink) throw new ConfigError(`Sink not found: ${sinkId}.`);
      logger.sinks.push(sink);
    }
    logger.parentSinks = cfg.parentSinks ?? "inherit";
    if (cfg.lowestLevel !== void 0) logger.lowestLevel = cfg.lowestLevel;
    if (cfg.captureSourceLocation !== void 0) {
      if (typeof cfg.captureSourceLocation !== "boolean") throw new ConfigError("Logger captureSourceLocation must be a boolean.");
      logger.sourceLocationCapture = cfg.captureSourceLocation;
      if (cfg.captureSourceLocation) capturesSourceLocation = true;
    }
    for (const filterId of cfg.filters ?? []) {
      const filter = config.filters?.[filterId];
      if (filter === void 0) throw new ConfigError(`Filter not found: ${filterId}.`);
      logger.filters.push(toFilter(filter));
    }
    getInspectionState().loggers.set(logger, {
      sinks: [...logger.sinks],
      sinkIds: [...cfg.sinks ?? []],
      filters: [...logger.filters],
      filterIds: [...cfg.filters ?? []]
    });
    strongRefs.add(logger);
  }
  LoggerImpl.getLogger().contextLocalStorage = config.contextLocalStorage;
  getSourceLocationRoot().setGlobalSourceLocationCapture?.(capturesSourceLocation);
  for (const sink of Object.values(config.sinks)) {
    installedSinks.add(sink);
    if (asyncDisposeSymbol in sink) if (allowAsync) asyncSinkDisposables.add(sink);
    else throw new ConfigError("Async disposables cannot be used with configureSync().");
    if (disposeSymbol in sink) sinkDisposables.add(sink);
  }
  for (const filter of Object.values(config.filters ?? {})) {
    if (filter == null || typeof filter === "string") continue;
    if (asyncDisposeSymbol in filter) {
      if (allowAsync) asyncFilterDisposables.add(filter);
      else throw new ConfigError("Async disposables cannot be used with configureSync().");
      asyncSinkDisposables.delete(filter);
    }
    if (disposeSymbol in filter) {
      filterDisposables.add(filter);
      sinkDisposables.delete(filter);
    }
  }
  registerDisposeHook(allowAsync);
  const meta = LoggerImpl.getLogger(["logtape", "meta"]);
  if (!metaConfigured) meta.sinks.push(getConsoleSink());
  meta.info("LogTape loggers are configured.  Note that LogTape itself uses the meta logger, which has category {metaLoggerCategory}.  The meta logger is used to log internal diagnostics such as sink exceptions.  It's recommended to configure the meta logger with a separate sink so that you can easily notice if logging itself fails or is misconfigured.  To turn off this message, configure the meta logger with higher log levels than {dismissLevel}.  See also <https://logtape.org/manual/categories#meta-logger>.", {
    metaLoggerCategory: ["logtape", "meta"],
    dismissLevel: "info"
  });
}
function resetInternal() {
  unregisterDisposeHook?.();
  unregisterDisposeHook = void 0;
  const rootLogger = LoggerImpl.getLogger([]);
  rootLogger.resetDescendants();
  getSourceLocationRoot().setGlobalSourceLocationCapture?.(false);
  delete rootLogger.contextLocalStorage;
  strongRefs.clear();
  installedSinks.clear();
  const inspectionState = getInspectionState();
  inspectionState.configured = false;
  inspectionState.loggers = /* @__PURE__ */ new WeakMap();
  currentConfig = null;
}
async function disposeInternal() {
  const errors = [];
  try {
    disposeSyncFilters();
  } catch (error) {
    errors.push(error);
  }
  try {
    await disposeAsyncFilters();
  } catch (error) {
    errors.push(error);
  }
  try {
    disposeSyncSinks();
  } catch (error) {
    errors.push(error);
  }
  try {
    await disposeAsyncSinks();
  } catch (error) {
    errors.push(error);
  }
  throwDisposeErrors(errors);
}
function disposeSyncInternal() {
  const errors = [];
  try {
    disposeSyncFilters();
  } catch (error) {
    errors.push(error);
  }
  try {
    disposeSyncSinks();
  } catch (error) {
    errors.push(error);
  }
  throwDisposeErrors(errors);
}
function runGlobalConfigMutationSync(functionName, callback) {
  assertCanMutateGlobalConfig(functionName);
  globalConfigMutationInProgress = true;
  try {
    return callback();
  } finally {
    globalConfigMutationInProgress = false;
  }
}
function assertCanMutateGlobalConfig(functionName) {
  if (globalConfigMutationInProgress) throw new ConfigError(`${functionName} cannot be called while LogTape is being reconfigured.`);
  assertNoScopedConfig(functionName);
}
function assertNoScopedConfig(functionName) {
  if (activeScopedConfigCount > 0) throw new ConfigError(`${functionName} cannot be called while a scoped configuration is active. Use nested withConfig() instead.`);
}
function disposeSyncFilters() {
  disposeSyncDisposables(filterDisposables);
}
function disposeSyncSinks() {
  disposeSyncDisposables(sinkDisposables);
}
function disposeSyncDisposables(disposables) {
  const errors = [];
  try {
    for (const disposable of disposables) try {
      disposable[disposeSymbol]();
    } catch (error) {
      errors.push(error);
    } finally {
      disposables.delete(disposable);
    }
  } finally {
    disposables.clear();
  }
  throwDisposeErrors(errors);
}
async function disposeAsyncFilters() {
  await disposeAsyncDisposables(asyncFilterDisposables);
}
async function disposeAsyncSinks() {
  await disposeAsyncDisposables(asyncSinkDisposables);
}
async function disposeAsyncDisposables(disposables) {
  const promises = [];
  try {
    for (const disposable of disposables) try {
      promises.push(Promise.resolve(disposable[asyncDisposeSymbol]()));
    } catch (error) {
      promises.push(Promise.reject(error));
    } finally {
      disposables.delete(disposable);
    }
  } finally {
    disposables.clear();
  }
  await settleDisposePromises(promises);
}
async function settleDisposePromises(promises) {
  const results = await Promise.allSettled(promises);
  throwDisposeErrors(results.filter((result) => result.status === "rejected").map((result) => result.reason));
}
function throwDisposeErrors(errors) {
  if (errors.length < 1) return;
  if (errors.length === 1) throw errors[0];
  throw new AggregateError(errors, "Multiple errors occurred while disposing LogTape resources.");
}
var ConfigError = class extends Error {
  /**
  * Constructs a new configuration error.
  * @param message The error message.
  */
  constructor(message) {
    super(message);
    this.name = "ConfigError";
  }
};

// node_modules/@d3-inc/d3-dna-protocol/dist/index.js
var PURPOSE_HEADERS = ["sec-purpose", "x-purpose", "purpose"];
var ANS_ARTIFACT_MAX_BASE64_LENGTH = 1398104;
var ANS_DPOP_MAX_PROOF_BYTES = 8192;
function pathOf(url) {
  const q = url.indexOf("?");
  const path = q < 0 ? url : url.slice(0, q);
  return path === "" ? "/" : path;
}
var NAMESPACE_COOKIE = /^__(?:Host|Secure)-d3[a-z]/;
var NAMESPACE_PARAM_PREFIX = "d3pay_";
var NAMESPACE_MAX_COOKIES = 8;
var NAMESPACE_MAX_TOTAL_LENGTH = 4096;
var NAMESPACE_NAME_MAX_LENGTH = 256;
function isNamespaceCookie(name) {
  return NAMESPACE_COOKIE.test(name);
}
function isNamespaceParam(name) {
  return name.startsWith(NAMESPACE_PARAM_PREFIX);
}
var PAYMENT_AUTHORIZATION_HEADER = "payment-authorization";
var PAYMENT_AUTHORIZATION_MAX_LENGTH = 4096;
var PAY_SESSION_COOKIE = "__Host-d3pay";
var PAY_SESSION_HEADER = "d3pay-session";
var PAY_SESSION_MAX_LENGTH = 4096;
var PERSON_PASS_COOKIE = "__Host-d3person";
var PERSON_PASS_HEADER = "d3pay-person";
var PERSON_PASS_MAX_LENGTH = 4096;
var VISITOR_ID_ZONE_COOKIE = "__Secure-d3visitor";
var VISITOR_ID_HOST_COOKIE = "__Host-d3visitor";
var PAY_HANDOFF_PARAM = "d3pay_handoff";
var HANDOFF_ID_LENGTH = 22;
var HANDOFF_SIG_LENGTH = 43;
var BASE64URL = /^[A-Za-z0-9_-]+$/;
function splitHandoffToken(token) {
  const dot = token.indexOf(".");
  if (dot !== HANDOFF_ID_LENGTH) return null;
  const id = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (signature.length !== HANDOFF_SIG_LENGTH || !BASE64URL.test(id) || !BASE64URL.test(signature)) {
    return null;
  }
  return { id, signature };
}
function paramName(pair) {
  return pair.split("=", 1)[0].replaceAll("+", " ").replace(/%[0-9A-Fa-f]{2}/g, (escape) => {
    try {
      return decodeURIComponent(escape);
    } catch {
      return escape;
    }
  });
}
function handoffFromUrl(url) {
  const query = url.indexOf("?");
  if (query === -1) return null;
  const value = new URLSearchParams(url.slice(query + 1)).get(PAY_HANDOFF_PARAM);
  return value !== null && splitHandoffToken(value) ? value : null;
}
function stripPayParams(url) {
  const query = url.indexOf("?");
  if (query === -1) return url;
  const kept = url.slice(query + 1).split("&").filter((pair) => !isNamespaceParam(paramName(pair)));
  return kept.length > 0 ? `${url.slice(0, query)}?${kept.join("&")}` : url.slice(0, query);
}
function cookieName(pair) {
  const eq = pair.indexOf("=");
  return (eq === -1 ? pair : pair.slice(0, eq)).trim();
}
function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const pair of cookieHeader.split(";")) {
    const eq = pair.indexOf("=");
    if (eq !== -1 && cookieName(pair) === name) return pair.slice(eq + 1).trim();
  }
  return null;
}
function readSessionCookie(cookieHeader) {
  return readCookie(cookieHeader, PAY_SESSION_COOKIE);
}
function cookiesOf(cookieHeader) {
  if (!cookieHeader) return [];
  const out = [];
  for (const pair of cookieHeader.split(";")) {
    const eq = pair.indexOf("=");
    if (eq === -1) continue;
    const name = cookieName(pair);
    if (name !== "") out.push([name, pair.slice(eq + 1).trim()]);
  }
  return out;
}
var OWN_COOKIES = [PAY_SESSION_COOKIE, PERSON_PASS_COOKIE];
var RESERVED_COOKIES = [
  ...OWN_COOKIES,
  VISITOR_ID_ZONE_COOKIE,
  VISITOR_ID_HOST_COOKIE
];
function stripCookies(cookieHeader, ours) {
  const kept = cookieHeader.split(";").map((pair) => pair.trim()).filter((pair) => pair.length > 0 && !ours(cookieName(pair)));
  return kept.length > 0 ? kept.join("; ") : null;
}
function stripOwnCookies(cookieHeader) {
  return stripCookies(cookieHeader, isNamespaceCookie);
}
function holdsOwnCookie(cookieHeader) {
  return cookieHeader.split(";").some((pair) => isNamespaceCookie(cookieName(pair.trim())));
}
var LOG_ROOT = "d3-edge";
function edgeLogger(...subcategory) {
  return getLogger([LOG_ROOT, ...subcategory]);
}
var MAX_ERROR_MESSAGE_CHARS = 512;
function clipErrorMessage(text) {
  return text.length > MAX_ERROR_MESSAGE_CHARS ? `${text.slice(0, MAX_ERROR_MESSAGE_CHARS)}\u2026` : text;
}
function errorSummary(err2) {
  const summary = { name: err2.name, message: clipErrorMessage(err2.message) };
  return err2.cause instanceof Error ? { ...summary, cause: `${err2.cause.name}: ${clipErrorMessage(err2.cause.message)}` } : summary;
}
function errorReplacer(_key, value) {
  return value instanceof Error ? errorSummary(value) : value;
}
function safeJson(value) {
  try {
    return JSON.stringify(value, errorReplacer) ?? String(value);
  } catch {
    return String(value);
  }
}
function formatValue(value) {
  if (value instanceof Error) {
    const { name, message, cause } = errorSummary(value);
    return cause ? `${name}: ${message} (cause: ${cause})` : `${name}: ${message}`;
  }
  return typeof value === "string" ? value : safeJson(value);
}
function edgeConsoleFormatter(record) {
  const message = record.message.map((part, i) => i % 2 === 0 ? String(part) : formatValue(part)).join("");
  const props = Object.keys(record.properties).length > 0 ? ` ${safeJson(record.properties)}` : "";
  return [`${record.category.join("\xB7")} ${message}${props}`];
}
var loggingConfigured = /* @__PURE__ */ Symbol.for("@d3-inc/d3-dna-protocol/loggingConfigured");
function configureEdgeLogging(lowestLevel = "info") {
  if (loggingConfigured in globalThis) return;
  configureSync({
    reset: true,
    sinks: { console: getConsoleSink({ formatter: edgeConsoleFormatter }) },
    loggers: [
      { category: [LOG_ROOT], lowestLevel, sinks: ["console"] },
      // LogTape's own diagnostics: keep them quiet unless something breaks.
      { category: ["logtape", "meta"], lowestLevel: "warning", sinks: ["console"] }
    ]
  });
  Reflect.set(globalThis, loggingConfigured, true);
}
var FORWARDS_ALL_SINCE = 2;
var CARRIES_MCP_SINCE = 3;
var FORWARDED_MAX_COOKIES = 256;
var FORWARDED_MAX_NAMES = 128;
var MCP_METHOD_HEADER = "mcp-method";
var MCP_NAME_HEADER = "mcp-name";
var MCP_DNA_KEY_HEADER = "mcp-param-dna-key";
var NEVER_FORWARDED_HEADERS = /* @__PURE__ */ new Set([
  "connection",
  "transfer-encoding",
  "content-length",
  "host",
  "authorization",
  "proxy-authorization",
  "cookie",
  MCP_DNA_KEY_HEADER,
  "x-vercel-oidc-token",
  "cf-access-jwt-assertion",
  "cf-access-client-id",
  "cf-access-client-secret"
]);
var X402_PAYMENT_HEADER_V2 = "payment-signature";
var X402_PAYMENT_HEADER_V1 = "x-payment";
var X402_PAYMENT_HEADERS = [X402_PAYMENT_HEADER_V2, X402_PAYMENT_HEADER_V1];
var DNA_CREDENTIAL_HEADERS = [
  PAYMENT_AUTHORIZATION_HEADER,
  PAY_SESSION_HEADER,
  PERSON_PASS_HEADER,
  ...X402_PAYMENT_HEADERS
];
function base64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
var X402_MAX_PAYMENT_HEADER_LENGTH = 4096;
var PAYMENT_HEADER_CAPS = new Map([
  ...X402_PAYMENT_HEADERS.map((name) => [name, X402_MAX_PAYMENT_HEADER_LENGTH]),
  [PAYMENT_AUTHORIZATION_HEADER, PAYMENT_AUTHORIZATION_MAX_LENGTH],
  [PAY_SESSION_HEADER, PAY_SESSION_MAX_LENGTH]
]);
var PAYMENT_HEADERS = [...PAYMENT_HEADER_CAPS.keys()];
var ORIGIN_STRIPPED_HEADERS = [
  ...PAYMENT_HEADERS,
  PERSON_PASS_HEADER,
  MCP_DNA_KEY_HEADER
];
function requestPresentsPayment(request) {
  return hasPaymentHeader(request.headers) || handoffFromUrl(request.url) !== null;
}
function edgeRequestPresentsPayment(request, payload) {
  return requestPresentsPayment(request) || hasPaymentHeader(payload.headers);
}
function hasPaymentHeader(headers) {
  const get = (name) => headers instanceof Headers ? headers.get(name) : headers[name] ?? null;
  for (const [name, cap] of PAYMENT_HEADER_CAPS) {
    const value = get(name);
    if (value !== null && value.length > 0 && value.length <= cap) return true;
  }
  const cookie = headers instanceof Headers ? readSessionCookie(headers.get("cookie")) : null;
  return cookie !== null && cookie.length > 0 && cookie.length <= PAY_SESSION_MAX_LENGTH;
}
function stripPaymentHeaders(request) {
  const cookie = request.headers.get("cookie");
  const hasCookie = cookie !== null && holdsOwnCookie(cookie);
  const url = stripPayParams(request.url);
  const hasHeader = ORIGIN_STRIPPED_HEADERS.some((name) => request.headers.has(name));
  if (!hasCookie && !hasHeader && url === request.url) return request;
  const headers = new Headers(request.headers);
  for (const name of ORIGIN_STRIPPED_HEADERS) headers.delete(name);
  if (hasCookie) {
    const kept = stripOwnCookies(cookie);
    if (kept === null) headers.delete("cookie");
    else headers.set("cookie", kept);
  }
  if (url === request.url) return new Request(request, { headers });
  const body = request.method === "GET" || request.method === "HEAD" ? void 0 : request.body;
  return new Request(url, {
    method: request.method,
    headers,
    body,
    redirect: request.redirect,
    signal: request.signal,
    // A streamed body needs it on undici, and workerd ignores it.
    ...body ? { duplex: "half" } : {}
  });
}
var DNA_ADAPTER_HEADER = "dna-adapter";
var ADAPTER_NAME_MAX_LENGTH = 64;
var SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
function isAdapterVersion(version) {
  return SEMVER.test(version);
}
function adapterNameOf(type, version) {
  if (version === void 0 || !isAdapterVersion(version)) return void 0;
  const name = `${type}:${version}`;
  return name.length <= ADAPTER_NAME_MAX_LENGTH ? name : void 0;
}
var FORWARDED_VALUE_MAX_LENGTH = 2048;
var FORWARDED_MAX_TOTAL_LENGTH = 16384;
var NO_EXCLUSIONS = { headers: [], cookies: [] };
function parseExclusionList(raw, { lowercase }) {
  const names = (raw ?? "").split(",").map((name) => name.trim()).filter((name) => name.length > 0).map((name) => lowercase ? name.toLowerCase() : name);
  return [...new Set(names)];
}
function echoedExclusions(exclude) {
  return {
    excluded: {
      headers: exclude.headers.slice(0, FORWARDED_MAX_NAMES),
      cookies: exclude.cookies.slice(0, FORWARDED_MAX_NAMES)
    },
    overflow: {
      headers: exclude.headers.length > FORWARDED_MAX_NAMES,
      cookies: exclude.cookies.length > FORWARDED_MAX_NAMES
    }
  };
}
function exclusionOverflowWarning(exclude) {
  const lines = ["headers", "cookies"].filter((kind) => exclude[kind].length > FORWARDED_MAX_NAMES).map(
    (kind) => `DNA_EXCLUDE_${kind.toUpperCase()} lists ${exclude[kind].length} names, past the ${FORWARDED_MAX_NAMES} DNA is sent: it reads any ${kind === "headers" ? "header" : "cookie"} a request lacks as kept back, and skips the rules that check one`
  );
  return lines.length > 0 ? lines.join("; ") : void 0;
}
function withheldOf(exclude, droppedUnlisted) {
  const echo = echoedExclusions(exclude);
  const unlisted = {
    headers: droppedUnlisted.headers || echo.overflow.headers,
    cookies: droppedUnlisted.cookies || echo.overflow.cookies
  };
  const hasExclusions = exclude.headers.length > 0 || exclude.cookies.length > 0;
  return {
    ...unlisted.headers || unlisted.cookies ? { droppedUnlisted: unlisted } : {},
    ...hasExclusions ? { excluded: echo.excluded } : {}
  };
}
function forwardAll(headers, exclude, namedCaps) {
  const excludedHeaders = new Set(exclude.headers);
  const excludedCookies = new Set(exclude.cookies);
  const out = {
    headers: /* @__PURE__ */ Object.create(null),
    cookies: /* @__PURE__ */ Object.create(null),
    droppedHeaders: [],
    droppedCookies: [],
    droppedUnlisted: { headers: false, cookies: false }
  };
  const pooled = [];
  headers.forEach((value, rawName) => {
    const name = rawName.toLowerCase();
    if (NEVER_FORWARDED_HEADERS.has(name) || excludedHeaders.has(name)) return;
    const cap = namedCaps.get(name);
    if (cap !== void 0) {
      if (value.length > cap) out.droppedHeaders.push(name);
      else out.headers[name] = value;
      return;
    }
    pooled.push({ kind: "header", name, value });
  });
  const seen = /* @__PURE__ */ new Set();
  const budget = { count: 0, length: 0 };
  let theirs = 0;
  for (const [name, value] of cookiesOf(headers.get("cookie"))) {
    if (OWN_COOKIES.includes(name) || excludedCookies.has(name) || seen.has(name)) continue;
    seen.add(name);
    if (isNamespaceCookie(name)) {
      keepOurs(out, name, value, budget);
      continue;
    }
    theirs += 1;
    if (theirs > FORWARDED_MAX_COOKIES) out.droppedCookies.push(name);
    else pooled.push({ kind: "cookie", name, value });
  }
  for (const candidate of withinTotal(pooled, out)) {
    if (candidate.kind === "header") out.headers[candidate.name] = candidate.value;
    else out.cookies[candidate.name] = candidate.value;
  }
  return withListedDrops(out);
}
function keepOurs(out, name, value, budget) {
  if (RESERVED_COOKIES.includes(name)) {
    if (value.length > FORWARDED_VALUE_MAX_LENGTH) out.droppedCookies.push(name);
    else out.cookies[name] = value;
    return;
  }
  if (name.length > NAMESPACE_NAME_MAX_LENGTH || budget.count >= NAMESPACE_MAX_COOKIES) return;
  const size = name.length + value.length;
  if (budget.length + size > NAMESPACE_MAX_TOTAL_LENGTH) return;
  budget.count += 1;
  budget.length += size;
  out.cookies[name] = value;
}
function withListedDrops(out) {
  return {
    ...out,
    droppedHeaders: out.droppedHeaders.slice(0, FORWARDED_MAX_NAMES),
    droppedCookies: out.droppedCookies.slice(0, FORWARDED_MAX_NAMES),
    droppedUnlisted: {
      headers: out.droppedHeaders.length > FORWARDED_MAX_NAMES,
      cookies: out.droppedCookies.length > FORWARDED_MAX_NAMES
    }
  };
}
function withinTotal(pooled, out) {
  const drop = (c) => c.kind === "header" ? out.droppedHeaders.push(c.name) : out.droppedCookies.push(c.name);
  const fitting = [];
  for (const candidate of pooled) {
    if (candidate.value.length > FORWARDED_VALUE_MAX_LENGTH) drop(candidate);
    else fitting.push(candidate);
  }
  const size = (c) => c.name.length + c.value.length;
  let total = fitting.reduce((sum, c) => sum + size(c), 0);
  if (total <= FORWARDED_MAX_TOTAL_LENGTH) return fitting;
  const longestFirst = [...fitting].sort((a, b) => size(b) - size(a));
  const dropped = /* @__PURE__ */ new Set();
  for (const candidate of longestFirst) {
    if (total <= FORWARDED_MAX_TOTAL_LENGTH) break;
    dropped.add(candidate);
    total -= size(candidate);
    drop(candidate);
  }
  return fitting.filter((c) => !dropped.has(c));
}
var SAMPLE_RATE_HEADER = "x-d3-sample-rate";
function drawSampleRate(request, rate, paying) {
  if (rate >= 1 || paying || isSigned(request)) return 1;
  return Math.random() < rate ? rate : null;
}
function isSigned(request) {
  return request.headers.has("signature") || request.headers.has("signature-input");
}
var log = edgeLogger("policy-client");
var REPORT_TIMEOUT_MS = 3e3;
var DEFAULT_POLICY_TIMEOUT_MS = 5e3;
var DEFAULT_PAYMENT_TIMEOUT_MS = 15e3;
function jsonHeaders(bearer) {
  const headers = { "content-type": "application/json" };
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  return headers;
}
function createHttpPolicyClient(opts, fetchImpl = fetch) {
  return {
    async getDecision(payload) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
      try {
        const res = await fetchImpl(opts.url, {
          method: "POST",
          headers: {
            ...jsonHeaders(opts.bearer),
            ...opts.adapterName === void 0 ? {} : { [DNA_ADAPTER_HEADER]: opts.adapterName },
            ...opts.sampleRate === void 0 ? {} : { [SAMPLE_RATE_HEADER]: String(opts.sampleRate) }
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        if (!res.ok) {
          const reason = await errorReasonOf(res);
          const detail = `policy worker HTTP ${res.status}${reason ? ` (${reason})` : ""}`;
          if (res.status === 401 || res.status === 403) {
            const hint = opts.bearer ? " \u2014 check DNA_API_KEY / key status" : "";
            log.error(`policy call rejected: ${detail}${hint}`);
          }
          throw new Error(detail);
        }
        const body = await res.json();
        if (body.action !== "pass" && body.action !== "block") {
          throw new Error("policy worker returned an invalid decision");
        }
        return body;
      } finally {
        clearTimeout(timer);
      }
    }
  };
}
async function errorReasonOf(res) {
  try {
    const body = await res.json();
    return typeof body.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}
function builtAnswerOf(response) {
  const headers = joinedHeadersOf(response.headers);
  if (response.body === null) return Promise.resolve({ headers });
  return response.clone().text().then((body) => ({ headers, body }));
}
function joinedHeadersOf(source) {
  const headers = {};
  source.forEach((_, name) => {
    headers[name] = source.get(name) ?? "";
  });
  return headers;
}
async function sendReport(report, opts, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REPORT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(new URL("/v1/report", opts.url).toString(), {
      method: "POST",
      headers: jsonHeaders(opts.bearer),
      body: JSON.stringify(report),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`report endpoint HTTP ${res.status}`);
  } catch (err2) {
    log.error("response report failed", { err: err2 });
  } finally {
    clearTimeout(timer);
  }
}
var DEFAULT_DNA_ENDPOINT = "https://edge-api.d3.com/v1/decision";
var log2 = edgeLogger("adapter-settings");
var warned = /* @__PURE__ */ new Set();
var ADAPTER_SETTING_NAMES = {
  apiKey: ["DNA_API_KEY", "POLICY_ADAPTER_KEY", "POLICY_SHARED_SECRET"],
  endpoint: ["DNA_ENDPOINT", "POLICY_WORKER_URL"],
  enabled: ["DNA_ENABLED"],
  failMode: ["DNA_FAIL_MODE", "FAIL_MODE"],
  timeoutMs: ["DNA_TIMEOUT_MS", "POLICY_TIMEOUT_MS"],
  paymentTimeoutMs: ["DNA_PAYMENT_TIMEOUT_MS", "POLICY_PAYMENT_TIMEOUT_MS"],
  debugLogRawPayload: ["DNA_DEBUG_LOG_RAW_PAYLOAD", "DEBUG_LOG_RAW_PAYLOAD"],
  excludeHeaders: ["DNA_EXCLUDE_HEADERS"],
  excludeCookies: ["DNA_EXCLUDE_COOKIES"],
  sampleRate: ["DNA_SAMPLE_RATE"]
};
function readAdapterSettings(...sources) {
  const names = ADAPTER_SETTING_NAMES;
  const read = (candidates) => firstNonEmpty(sources, candidates)?.value;
  const endpoint = firstPresent(sources, names.endpoint);
  const hasPolicyWorkerUrl = firstPresent(sources, ["POLICY_WORKER_URL"]) !== void 0;
  const apiKey = firstNonEmpty(sources, names.apiKey);
  const debugNames = hasPolicyWorkerUrl ? names.debugLogRawPayload : ["DNA_DEBUG_LOG_RAW_PAYLOAD"];
  const exclude = {
    headers: parseExclusionList(read(names.excludeHeaders), { lowercase: true }),
    cookies: parseExclusionList(read(names.excludeCookies), { lowercase: false })
  };
  const overflow = exclusionOverflowWarning(exclude);
  if (overflow !== void 0 && !warned.has(overflow)) {
    warned.add(overflow);
    log2.warn(overflow);
  }
  return {
    endpoint: dnaEndpoint({
      endpoint: endpoint?.value,
      hasDnaApiKey: apiKey?.name === "DNA_API_KEY",
      enabled: read(names.enabled)
    }),
    apiKey: apiKey?.value,
    failMode: read(names.failMode) === "closed" ? "closed" : "open",
    timeoutMs: positiveNumber(read(names.timeoutMs), DEFAULT_POLICY_TIMEOUT_MS),
    paymentTimeoutMs: positiveNumber(read(names.paymentTimeoutMs), DEFAULT_PAYMENT_TIMEOUT_MS),
    debugLogRawPayload: read(debugNames) === "true",
    exclude,
    sampleRate: sampleRate(read(names.sampleRate))
  };
}
function dnaEndpoint(input) {
  if (input.enabled?.trim().toLowerCase() === "false") return void 0;
  if (input.endpoint !== void 0) return input.endpoint || void 0;
  return input.hasDnaApiKey ? DEFAULT_DNA_ENDPOINT : void 0;
}
function firstPresent(sources, names) {
  return firstMatching(sources, names, () => true);
}
function firstNonEmpty(sources, names) {
  return firstMatching(sources, names, (value) => value !== "");
}
function firstMatching(sources, names, counts) {
  for (const source of sources) {
    for (const name of names) {
      const value = source(name);
      if (value !== void 0 && counts(value)) return { name, value };
    }
  }
  return void 0;
}
function positiveNumber(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function sampleRate(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 && n <= 1 ? 1 / Math.min(Math.round(1 / n), 1e3) : 1;
}
var MCP_KEY_ARGUMENT = "dna_account_key";
var MCP_X402_PAYMENT_META = "x402/payment";
var MCP_DNA_KEY_META = "dna.d3.com/key";
var MCP_BODY_MAX_BYTES = 1048576;
var MCP_METHOD_MAX_LENGTH = 128;
var MCP_NAME_MAX_LENGTH = 256;
var PRINTABLE = /^[\x20-\x7e]+$/;
function readJsonRpcRequest(method, contentType, body) {
  if (method !== "POST" || !isJsonType(contentType)) return null;
  if (body.byteLength === 0 || body.byteLength > MCP_BODY_MAX_BYTES) return null;
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.jsonrpc !== "2.0" || typeof parsed.method !== "string") return null;
  const id = parsed.id;
  if (id !== void 0 && id !== null && typeof id !== "string" && typeof id !== "number") return null;
  return {
    ...id === void 0 ? {} : { id },
    method: parsed.method,
    ...isRecord(parsed.params) ? { params: parsed.params } : {}
  };
}
var CREDENTIAL_KEYS = [MCP_X402_PAYMENT_META, MCP_DNA_KEY_META, MCP_KEY_ARGUMENT].flatMap((key) => {
  const quoted = JSON.stringify(key);
  return quoted.includes("/") ? [quoted, quoted.replaceAll("/", "\\/")] : [quoted];
}).map((key) => new TextEncoder().encode(key));
var JSONRPC_KEY = new TextEncoder().encode(JSON.stringify("jsonrpc"));
function namesCredential(bytes) {
  return CREDENTIAL_KEYS.some((key) => includesBytes(bytes, key));
}
function oversizedCallNamesCredential(method, contentType, body) {
  if (method !== "POST" || !isJsonType(contentType) || body.byteLength <= MCP_BODY_MAX_BYTES) return false;
  return namesCredential(new Uint8Array(body));
}
function firstValueByte(bytes) {
  let at = bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 ? 3 : 0;
  while (at < bytes.length && (bytes[at] === 32 || bytes[at] === 9 || bytes[at] === 10 || bytes[at] === 13)) {
    at += 1;
  }
  return bytes[at];
}
function callCarriesCredential(call) {
  const params = isRecord(call.params) ? call.params : null;
  if (!params) return false;
  const meta = isRecord(params._meta) ? params._meta : null;
  if (meta && (MCP_X402_PAYMENT_META in meta || MCP_DNA_KEY_META in meta)) return true;
  return call.method === "tools/call" && isRecord(params.arguments) && MCP_KEY_ARGUMENT in params.arguments;
}
function unreadCallNamesCredential(rpc, body) {
  if (rpc !== null || body.byteLength === 0) return false;
  const bytes = new Uint8Array(body);
  const first = firstValueByte(bytes);
  if (first !== 123 && first !== 91) return false;
  if (body.byteLength <= MCP_BODY_MAX_BYTES) {
    let parsed;
    try {
      parsed = JSON.parse(new TextDecoder().decode(body));
    } catch {
      return includesBytes(bytes, JSONRPC_KEY) && namesCredential(bytes);
    }
    const calls = (Array.isArray(parsed) ? parsed : [parsed]).filter(
      (item) => isRecord(item) && "jsonrpc" in item
    );
    return calls.some(callCarriesCredential);
  }
  return includesBytes(bytes, JSONRPC_KEY) && namesCredential(bytes);
}
function includesBytes(haystack, needle) {
  const last = haystack.length - needle.length;
  for (let at = haystack.indexOf(needle[1], 1); at !== -1 && at - 1 <= last; at = haystack.indexOf(needle[1], at + 1)) {
    const start = at - 1;
    let i = 0;
    while (i < needle.length && haystack[start + i] === needle[i]) i += 1;
    if (i === needle.length) return true;
  }
  return false;
}
function isJsonType(contentType) {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return type === "application/json" || type.endsWith("+json");
}
function mcpFactsOf(headers, rpc, excluded = []) {
  const mirror = (name) => excluded.includes(name) ? null : headers.get(name);
  const method = rpc ? bounded(rpc.method, MCP_METHOD_MAX_LENGTH) : bounded(mirror(MCP_METHOD_HEADER), MCP_METHOD_MAX_LENGTH);
  const tool = rpc ? bounded(nameInCall(rpc), MCP_NAME_MAX_LENGTH) : bounded(recordableName(mirror(MCP_NAME_HEADER) ?? void 0), MCP_NAME_MAX_LENGTH);
  if (!method && !tool) return null;
  return { ...method ? { method } : {}, ...tool ? { tool } : {}, source: rpc ? "body" : "headers" };
}
function nameInCall(rpc) {
  const params = rpc?.params;
  if (!params) return void 0;
  if (rpc.method === "resources/read") return recordableName(stringOrUndefined(params.uri));
  return rpc.method === "tools/call" || rpc.method === "prompts/get" ? stringOrUndefined(params.name) : void 0;
}
function recordableName(name) {
  if (!name) return void 0;
  return name.split(/[?#]/)[0].replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/@]*@/i, "$1");
}
function bounded(value, max) {
  return value && value.length <= max && PRINTABLE.test(value) ? value : void 0;
}
function liftMcpPayment(rpc) {
  const params = rpc.params;
  if (!params) return { lifted: {}, originBody: null };
  const lifted = {};
  const meta = isRecord(params._meta) ? { ...params._meta } : null;
  const args = isRecord(params.arguments) ? { ...params.arguments } : null;
  let changed = false;
  if (meta && MCP_X402_PAYMENT_META in meta) {
    const payment = meta[MCP_X402_PAYMENT_META];
    if (isRecord(payment)) lifted[X402_PAYMENT_HEADER_V2] = base64Utf8(JSON.stringify(payment));
    delete meta[MCP_X402_PAYMENT_META];
    changed = true;
  }
  if (meta && MCP_DNA_KEY_META in meta) {
    const key = stringOrUndefined(meta[MCP_DNA_KEY_META]);
    if (key) lifted[PAYMENT_AUTHORIZATION_HEADER] = `Payment ${key}`;
    delete meta[MCP_DNA_KEY_META];
    changed = true;
  }
  if (rpc.method === "tools/call" && args && MCP_KEY_ARGUMENT in args) {
    const key = stringOrUndefined(args[MCP_KEY_ARGUMENT]);
    if (key && !(PAYMENT_AUTHORIZATION_HEADER in lifted)) {
      lifted[PAYMENT_AUTHORIZATION_HEADER] = `Payment ${key}`;
    }
    delete args[MCP_KEY_ARGUMENT];
    changed = true;
  }
  if (!changed) return { lifted, originBody: null };
  const { _meta: _droppedMeta, arguments: _droppedArgs, ...rest } = params;
  const originParams = {
    ...rest,
    ...args ? { arguments: args } : {},
    ...meta && Object.keys(meta).length > 0 ? { _meta: meta } : {}
  };
  return {
    lifted,
    originBody: JSON.stringify({ jsonrpc: "2.0", ...idPart(rpc), method: rpc.method, params: originParams })
  };
}
function idPart(rpc) {
  return rpc.id === void 0 ? {} : { id: rpc.id };
}
function mcpCarriageOf(request, body, excluded = []) {
  const rpc = readJsonRpcRequest(request.method, request.headers.get("content-type"), body);
  const facts = mcpFactsOf(request.headers, rpc, excluded);
  const { lifted, originBody } = rpc ? liftMcpPayment(rpc) : { lifted: {}, originBody: null };
  const mirrored = stringOrUndefined(request.headers.get(MCP_DNA_KEY_HEADER));
  if (mirrored && !(PAYMENT_AUTHORIZATION_HEADER in lifted)) {
    lifted[PAYMENT_AUTHORIZATION_HEADER] = `Payment ${mirrored}`;
  }
  const tooLarge = oversizedCallNamesCredential(request.method, request.headers.get("content-type"), body);
  const notOneCall = !tooLarge && unreadCallNamesCredential(rpc, body);
  return {
    rpc,
    facts,
    lifted,
    originBody,
    unreadableCredential: tooLarge || notOneCall,
    ...tooLarge ? { unreadableReason: "too-large" } : {},
    ...notOneCall ? { unreadableReason: "not-one-call" } : {}
  };
}
function mcpOriginRequest(request, carriage) {
  const originBody = carriage?.originBody ?? null;
  if (originBody === null) return request;
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.delete("content-digest");
  const Same = request.constructor;
  return new Same(request, { headers, body: originBody });
}
var PAYMENT_FAMILIES = [
  X402_PAYMENT_HEADERS,
  [PAYMENT_AUTHORIZATION_HEADER]
];
function liftedPaymentToForward(sent, lifted) {
  const out = {};
  for (const family of PAYMENT_FAMILIES) {
    if (family.some((name) => sent.has(name))) continue;
    for (const name of family) if (name in lifted) out[name] = lifted[name];
  }
  return out;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function stringOrUndefined(value) {
  return typeof value === "string" && value.length > 0 ? value : void 0;
}
var HEADER_SAFE_VALUE = /^[\x20-\x7e]{1,8192}$/;
var HEADER_SAFE_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
function headerSafePaymentHeaders(headers) {
  const safe = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (HEADER_SAFE_NAME.test(name) && HEADER_SAFE_VALUE.test(value)) safe[name] = value;
  }
  return safe;
}
var MAX_SET_COOKIES = 2;
function headerSafeSetCookies(cookies) {
  if (!Array.isArray(cookies)) return [];
  return cookies.filter((cookie) => typeof cookie === "string" && HEADER_SAFE_VALUE.test(cookie)).slice(0, MAX_SET_COOKIES);
}
function answerHeaders(payment, base, edgeMode) {
  const headers = new Headers({
    ...base,
    ...headerSafePaymentHeaders(payment.headers),
    "x-d3-edge": edgeMode
  });
  for (const cookie of headerSafeSetCookies(payment.setCookies)) headers.append("set-cookie", cookie);
  return headers;
}
function isRedirect(status) {
  return status >= 300 && status <= 399;
}
function paymentEdgeMode(status) {
  if (status === 402) return "payment-required";
  if (isRedirect(status)) return "payment-redirect";
  if (status === 200) return "payment-stub";
  return "fail-closed";
}
function buildPaymentResponse(payment, edgeMode, rpcId) {
  if (payment.bodyKind === "json-rpc" && rpcId !== void 0) {
    return jsonRpcResponse(payment, edgeMode, rpcId);
  }
  const status = payment.status ?? 502;
  return new Response(payment.body ?? null, {
    status,
    headers: answerHeaders(
      payment,
      {
        // A redirect carries no body, and a JSON type on it misleads the client that follows it.
        ...isRedirect(status) ? {} : { "content-type": "application/json; charset=utf-8" },
        "cache-control": "no-store"
      },
      edgeMode
    )
  });
}
function jsonRpcResponse(payment, edgeMode, id) {
  let result;
  try {
    result = JSON.parse(payment.body ?? "");
  } catch {
    return buildPaymentResponse(
      { status: 502, body: JSON.stringify({ error: "payment_unavailable" }) },
      "fail-closed"
    );
  }
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
    status: 200,
    headers: answerHeaders(
      payment,
      { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      edgeMode
    )
  });
}
var MERGED_HEADERS = /* @__PURE__ */ new Set(["access-control-expose-headers", "set-cookie"]);
function privateCacheControl(origin) {
  const directives = (origin ?? "").split(",").map((part) => part.trim()).filter((part) => part.length > 0);
  if (directives.length === 0) return "private";
  const lowered = directives.map((directive) => directive.toLowerCase());
  if (lowered.includes("private") || lowered.includes("no-store")) return directives.join(", ");
  const shared = lowered.indexOf("public");
  if (shared === -1) return ["private", ...directives].join(", ");
  directives[shared] = "private";
  return directives.join(", ");
}
function withPaymentHeaders(response, payment) {
  const safe = headerSafePaymentHeaders(payment?.headers);
  const cookies = headerSafeSetCookies(payment?.setCookies);
  if (Object.keys(safe).length === 0 && cookies.length === 0) return response;
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(safe)) {
    if (MERGED_HEADERS.has(name.toLowerCase()) && copy.headers.has(name)) copy.headers.append(name, value);
    else copy.headers.set(name, value);
  }
  for (const cookie of cookies) copy.headers.append("set-cookie", cookie);
  copy.headers.set("cache-control", privateCacheControl(copy.headers.get("cache-control")));
  return copy;
}
var MCP_KEY_ARGUMENT_MEMORY_MS = 5 * 6e4;
var MCP_KEY_ARGUMENT_MAX_HOSTS = 1e4;
var MCP_RESULT_MAX_BYTES = 4 * 1048576;
var MCP_KEY_ARGUMENT_SCHEMA = {
  type: "string",
  description: "A DNA account key that pays for this call. Leave it out to be told how to pay.",
  "x-mcp-header": "Dna-Key"
};
var REPRESENTATION_HEADERS = ["content-length", "content-digest", "repr-digest", "content-md5", "etag"];
function unreadableCallResponse(reason = "too-large") {
  const tooLarge = reason === "too-large";
  const body = tooLarge ? { error: "mcp_call_too_large" } : { error: "mcp_call_unreadable", detail: "Send one JSON-RPC request per call, as application/json." };
  return new Response(JSON.stringify(body), {
    status: tooLarge ? 413 : 400,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-d3-edge": "fail-closed"
    }
  });
}
var McpKeyArgumentMemory = class {
  untilByHost = /* @__PURE__ */ new Map();
  remember(host, on, nowMs = Date.now()) {
    this.untilByHost.delete(host);
    if (!on) return;
    if (this.untilByHost.size >= MCP_KEY_ARGUMENT_MAX_HOSTS) {
      const oldest = this.untilByHost.keys().next().value;
      if (oldest !== void 0) this.untilByHost.delete(oldest);
    }
    this.untilByHost.set(host, nowMs + MCP_KEY_ARGUMENT_MEMORY_MS);
  }
  isOn(host, nowMs = Date.now()) {
    const until = this.untilByHost.get(host);
    return until !== void 0 && nowMs < until;
  }
};
async function withMcpResult(response, edits) {
  const meta = edits.meta && Object.keys(edits.meta).length > 0 ? edits.meta : null;
  const listsTools = edits.keyArgument && edits.method === "tools/list";
  if (!meta && !listsTools || !isJsonResponse(response) || response.body === null) return response;
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MCP_RESULT_MAX_BYTES) return response;
  const read = await readUpTo(response.body, MCP_RESULT_MAX_BYTES);
  const rewritten = read.rest === null ? rewriteResult(concat(read.chunks, read.bytes), meta, listsTools) : null;
  if (rewritten === null) return new Response(passThrough(read), response);
  const headers = new Headers(response.headers);
  for (const name of REPRESENTATION_HEADERS) headers.delete(name);
  if (meta) headers.set("cache-control", privateCacheControl(headers.get("cache-control")));
  return new Response(rewritten, { status: response.status, statusText: response.statusText, headers });
}
async function readUpTo(body, cap) {
  const reader = body.getReader();
  const chunks = [];
  let bytes = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) return { chunks, bytes, rest: null };
    chunks.push(value);
    bytes += value.byteLength;
    if (bytes > cap) return { chunks, bytes, rest: reader };
  }
}
function passThrough({ chunks, rest }) {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      if (rest === null) controller.close();
    },
    async pull(controller) {
      if (rest === null) return;
      const { done, value } = await rest.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return rest?.cancel(reason);
    }
  });
}
function concat(chunks, size) {
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
}
function rewriteResult(bytes, meta, listsTools) {
  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes));
  } catch {
    return null;
  }
  if (!isRecord2(parsed) || parsed.jsonrpc !== "2.0" || !isRecord2(parsed.result)) return null;
  const result = { ...parsed.result };
  if (meta) result._meta = { ...isRecord2(result._meta) ? result._meta : {}, ...meta };
  if (listsTools && Array.isArray(result.tools)) result.tools = result.tools.map(withKeyArgument);
  return JSON.stringify({ ...parsed, result });
}
function withKeyArgument(tool) {
  if (!isRecord2(tool)) return tool;
  const schema = isRecord2(tool.inputSchema) ? tool.inputSchema : { type: "object" };
  const properties = isRecord2(schema.properties) ? schema.properties : {};
  return {
    ...tool,
    inputSchema: { ...schema, properties: { ...properties, [MCP_KEY_ARGUMENT]: MCP_KEY_ARGUMENT_SCHEMA } }
  };
}
function isJsonResponse(response) {
  const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  return type === "application/json" || type.endsWith("+json");
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function blockResponse(decision, mode) {
  return new Response(
    JSON.stringify({
      blocked: true,
      ruleId: decision.ruleId,
      tier: decision.verdict?.tier,
      identity: decision.verdict?.identity
    }),
    {
      status: 403,
      headers: { "content-type": "application/json; charset=utf-8", "x-d3-edge": mode }
    }
  );
}
function paymentUnavailableResponse() {
  return new Response(JSON.stringify({ error: "payment_unavailable" }), {
    status: 502,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-d3-edge": "fail-closed"
    }
  });
}
function withEdgeHeader(response, mode) {
  const copy = new Response(response.body, response);
  copy.headers.set("x-d3-edge", mode);
  return copy;
}
var MAX_DEBUG_HEADERS = 64;
var MAX_DEBUG_HEADER_LENGTH = 2048;
function debugHeadersOf(entries, excluded = []) {
  const keptBack = new Set(excluded);
  const out = {};
  let kept = 0;
  for (const [rawName, value] of entries) {
    if (kept === MAX_DEBUG_HEADERS) break;
    const name = rawName.toLowerCase();
    if (NEVER_FORWARDED_HEADERS.has(name) || keptBack.has(name)) continue;
    if (typeof value !== "string" || value.length > MAX_DEBUG_HEADER_LENGTH) continue;
    out[name] = value;
    kept += 1;
  }
  return out;
}
var ANS_HEADERS = ["x-scitt-receipt", "x-ans-status-token", "dpop"];
var ACCEPT_MAX_LENGTH = 256;
var NAVIGATION_HEADERS = ["sec-fetch-mode", "sec-fetch-dest", "upgrade-insecure-requests"];
var NAVIGATION_HEADER_MAX_LENGTH = 32;
var HINT_HEADERS = [
  "sec-ch-ua",
  "sec-ch-ua-platform",
  "sec-ch-ua-mobile",
  "accept-language"
];
var HINT_HEADER_MAX_LENGTH = 256;
var FORWARDED_HEADER_SET = 2;
var ADAPTER_SET = 3;
var FORWARDED_HEADERS = [
  "signature",
  "signature-input",
  "signature-agent",
  "user-agent",
  "content-digest",
  "accept",
  ...NAVIGATION_HEADERS,
  ...HINT_HEADERS,
  ...PURPOSE_HEADERS,
  ...ANS_HEADERS,
  ...X402_PAYMENT_HEADERS,
  PAYMENT_AUTHORIZATION_HEADER
];
var HEADER_LENGTH_CAPS = new Map([
  ["x-scitt-receipt", ANS_ARTIFACT_MAX_BASE64_LENGTH],
  ["x-ans-status-token", ANS_ARTIFACT_MAX_BASE64_LENGTH],
  ["dpop", ANS_DPOP_MAX_PROOF_BYTES],
  ["accept", ACCEPT_MAX_LENGTH],
  ...NAVIGATION_HEADERS.map((name) => [name, NAVIGATION_HEADER_MAX_LENGTH]),
  ...HINT_HEADERS.map((name) => [name, HINT_HEADER_MAX_LENGTH]),
  ...PAYMENT_HEADER_CAPS
]);
async function extractEdgeRequest(request, opts = {}) {
  const url = new URL(request.url);
  const revision = opts.adapterSet ?? 0;
  const exclude = opts.exclude ?? NO_EXCLUSIONS;
  const forwardsAll = revision >= FORWARDS_ALL_SINCE;
  const forwarded = forwardsAll ? forwardAll(request.headers, exclude, HEADER_LENGTH_CAPS) : {
    ...allowlisted(request.headers),
    cookies: {},
    droppedCookies: [],
    droppedUnlisted: { headers: false, cookies: false }
  };
  const { headers, droppedHeaders, cookies, droppedCookies, droppedUnlisted } = forwarded;
  const cookie = request.headers.get("cookie");
  forwardCookie(headers, cookie, PAY_SESSION_COOKIE, PAY_SESSION_HEADER, PAY_SESSION_MAX_LENGTH);
  forwardCookie(headers, cookie, PERSON_PASS_COOKIE, PERSON_PASS_HEADER, PERSON_PASS_MAX_LENGTH);
  const canHaveBody = request.method !== "GET" && request.method !== "HEAD";
  const body = canHaveBody && request.body !== null ? await request.clone().arrayBuffer() : new ArrayBuffer(0);
  if (body.byteLength > 0 || "content-digest" in headers) {
    headers["content-digest"] = await sha256ContentDigest(body);
  }
  const mcp2 = revision >= CARRIES_MCP_SINCE ? mcpCarriageOf(request, body, exclude.headers) : null;
  for (const [name, value] of Object.entries(liftedPaymentToForward(request.headers, mcp2?.lifted ?? {}))) {
    if (exclude.headers.includes(name)) continue;
    const cap = HEADER_LENGTH_CAPS.get(name);
    if (cap !== void 0 && value.length > cap) droppedHeaders.push(name);
    else headers[name] = value;
  }
  const payload = {
    ip: opts.ip,
    handshake: opts.handshake,
    network: opts.network,
    headerSet: FORWARDED_HEADER_SET,
    ...opts.adapterSet === void 0 ? {} : { adapterSet: opts.adapterSet },
    secure: url.protocol === "https:",
    ...droppedHeaders.length > 0 ? { droppedHeaders } : {},
    method: request.method,
    url: url.pathname + url.search,
    host: url.host,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    headers,
    ...forwardsAll ? { cookies } : {},
    ...droppedCookies.length > 0 ? { droppedCookies } : {},
    ...forwardsAll ? withheldOf(exclude, droppedUnlisted) : {},
    ...mcp2?.facts ? { mcp: mcp2.facts } : {},
    ...opts.debugHeaders ? { debugHeaders: debugHeadersOf(entriesOf(request.headers), exclude.headers) } : {}
  };
  return { payload, mcp: mcp2 };
}
function allowlisted(source) {
  const headers = {};
  const droppedHeaders = [];
  for (const name of FORWARDED_HEADERS) {
    const value = source.get(name);
    if (value === null) continue;
    const cap = HEADER_LENGTH_CAPS.get(name);
    if (cap !== void 0 && value.length > cap) {
      droppedHeaders.push(name);
      continue;
    }
    headers[name] = value;
  }
  return { headers, droppedHeaders };
}
function entriesOf(headers) {
  const pairs = [];
  headers.forEach((value, name) => pairs.push([name, value]));
  return pairs;
}
async function sha256ContentDigest(body) {
  const digest = await crypto.subtle.digest("SHA-256", body);
  let binary = "";
  for (const byte of new Uint8Array(digest)) binary += String.fromCharCode(byte);
  return `sha-256=:${btoa(binary)}:`;
}
function forwardCookie(headers, cookie, name, header, maxLength) {
  const value = readCookie(cookie, name);
  if (value !== null && value.length > 0 && value.length <= maxLength) headers[header] = value;
}

// node_modules/@d3-inc/d3-dna-cloudflare-adapter/dist/index.js
var ADAPTER_NAME = adapterNameOf(
  "cloudflare",
  true ? "0.13.0" : void 0
);
function handshakeFromTlsClientAuth(tls) {
  if (tls?.certPresented !== "1") return void 0;
  return {
    certPresented: true,
    certVerified: tls.certVerified === "SUCCESS",
    certRevoked: tls.certRevoked === "1",
    ...pick("certFingerprintSHA256", tls.certFingerprintSHA256),
    ...pick("issuer", tls.certIssuerDNRFC2253),
    /*
     * Omitted when Cloudflare dropped it for size (10 KB leaf, 16 KB chain): the
     * field is then empty, and an empty string offered as a certificate would
     * fail the worker's fingerprint recompute instead of falling back to the
     * issuer check. RFC 9440 form (`:base64-DER:`) is passed through as given.
     */
    ...pick("certRFC9440", tls.certRFC9440TooLarge ? "" : tls.certRFC9440),
    ...pick("certChainRFC9440", tls.certChainRFC9440TooLarge ? "" : tls.certChainRFC9440)
  };
}
function pick(key, value) {
  return value === "" ? {} : { [key]: value };
}
function networkFactsFromCf(cf) {
  if (!cf) return void 0;
  const helloLength = Number(cf.tlsClientHelloLength);
  const facts = {
    asn: cf.asn,
    asOrganization: cf.asOrganization,
    country: cf.country,
    httpProtocol: cf.httpProtocol,
    tlsVersion: cf.tlsVersion,
    tlsCipher: cf.tlsCipher,
    tlsClientHelloLength: Number.isInteger(helloLength) ? helloLength : void 0,
    tlsClientExtensionsSha1: stringOrUndefined2(cf.tlsClientExtensionsSha1),
    tlsClientCiphersSha1: stringOrUndefined2(cf.tlsClientCiphersSha1),
    clientTcpRttMs: cf.clientTcpRtt
  };
  return Object.values(facts).some((v) => v !== void 0) ? facts : void 0;
}
function stringOrUndefined2(v) {
  return typeof v === "string" ? v : void 0;
}
configureEdgeLogging();
var log3 = edgeLogger("cloudflare-adapter");
var keyArgument = new McpKeyArgumentMemory();
function createEnforcedFetch(originFetch) {
  return async (request, env, ctx) => {
    const settings = readAdapterSettings((name) => envSetting(env, name));
    const policy = policyTransport(env, settings);
    if (!policy) {
      const response2 = await originFetch(stripPaymentHeaders(request), env, ctx);
      return withEdgeHeader(response2, "disabled");
    }
    if (isAcmeChallenge(request)) {
      const response2 = await originFetch(stripPaymentHeaders(request), env, ctx);
      return withEdgeHeader(response2, "pass");
    }
    const cf = request.cf;
    const host = new URL(request.url).host;
    const { payload, mcp: mcp2 } = await extractEdgeRequest(request, {
      ip: request.headers.get("cf-connecting-ip") ?? void 0,
      handshake: handshakeFromTlsClientAuth(cf?.tlsClientAuth),
      network: networkFactsFromCf(cf),
      debugHeaders: settings.debugLogRawPayload,
      // This adapter honours every revision: the forwarding, the MCP lift, strip and answer.
      adapterSet: ADAPTER_SET,
      exclude: settings.exclude
    });
    const paying = edgeRequestPresentsPayment(request, payload);
    const sampleRate2 = drawSampleRate(request, settings.sampleRate, paying);
    const client = createHttpPolicyClient(
      {
        url: policy.url,
        bearer: policy.bearer,
        timeoutMs: paying ? settings.paymentTimeoutMs : settings.timeoutMs,
        adapterName: ADAPTER_NAME,
        sampleRate: settings.sampleRate < 1 && sampleRate2 !== null ? sampleRate2 : void 0
      },
      policy.fetch
    );
    const forOrigin = () => mcpOriginRequest(stripPaymentHeaders(request), mcp2);
    const requestId = crypto.randomUUID();
    payload.requestId = requestId;
    const reportOutcome = (mode, response2, extra) => {
      const { response: counted, bodyBytes } = withBodyByteCount(response2);
      ctx.waitUntil(
        Promise.all([cappedBodyBytes(bodyBytes), extra.answer]).then(
          ([contentLength, answer]) => sendReport(
            {
              requestId,
              ts: Date.now(),
              host: payload.host,
              path: pathOf(payload.url),
              method: payload.method,
              mode,
              status: response2.status,
              originLatencyMs: extra.originLatencyMs,
              contentType: response2.headers.get("content-type") ?? void 0,
              contentLength,
              answer
            },
            { url: policy.url, bearer: policy.bearer },
            policy.fetch
          )
        )
      );
      return counted;
    };
    const reportBuilt = (mode, response2) => reportOutcome(mode, response2, { answer: builtAnswerOf(response2).catch(() => void 0) });
    const reportProxied = (mode, response2, originLatencyMs2) => reportOutcome(mode, response2, { originLatencyMs: originLatencyMs2 });
    if (mcp2?.unreadableCredential) {
      return reportBuilt("fail-closed", unreadableCallResponse(mcp2.unreadableReason));
    }
    if (sampleRate2 === null) return withEdgeHeader(await originFetch(forOrigin(), env, ctx), "unsampled");
    let decision;
    const policyStart = Date.now();
    try {
      decision = await client.getDecision(payload);
    } catch (err2) {
      log3.error("policy call failed", { err: err2, elapsedMs: Date.now() - policyStart, paying });
      if (paying) {
        return reportBuilt("fail-closed", paymentUnavailableResponse());
      }
      if (settings.failMode === "closed") {
        return reportBuilt("fail-closed", blockResponse({ action: "block", failOpen: false }, "fail-closed"));
      }
      const { response: response2, originLatencyMs: originLatencyMs2 } = await timedOriginFetch(originFetch, forOrigin(), env, ctx);
      return reportProxied("fail-open", withEdgeHeader(response2, "fail-open"), originLatencyMs2);
    }
    log3.info("policy-call", { elapsedMs: Date.now() - policyStart, action: decision.action });
    if (decision.mcpKeyArgument !== void 0) keyArgument.remember(host, decision.mcpKeyArgument);
    if (decision.action === "block") {
      return reportBuilt("block", blockResponse(decision, "block"));
    }
    if (decision.payment?.status !== void 0) {
      const mode = paymentEdgeMode(decision.payment.status);
      return reportBuilt(mode, buildPaymentResponse(decision.payment, mode, mcp2?.rpc?.id));
    }
    const { response, originLatencyMs } = await timedOriginFetch(originFetch, forOrigin(), env, ctx);
    const receipted = withPaymentHeaders(withEdgeHeader(response, "pass"), decision.payment);
    const passed = mcp2?.rpc ? await withMcpResult(receipted, {
      method: mcp2.rpc.method,
      meta: decision.payment?.meta,
      keyArgument: keyArgument.isOn(host)
    }) : receipted;
    return reportProxied("pass", passed, originLatencyMs);
  };
}
var src_default = {
  fetch: createEnforcedFetch((request, env) => proxyToOrigin(request, env))
};
function withD3Edge(handler) {
  const inner = handler.fetch;
  if (!inner) throw new Error("withD3Edge: handler has no fetch export to protect");
  return {
    ...handler,
    fetch: createEnforcedFetch(
      async (request, env, ctx) => inner.call(handler, request, env, ctx)
    )
  };
}
var FLEET_DECISION_URL = "https://policy-worker.invalid/v1/decision";
function policyTransport(env, settings) {
  const fleet = env.POLICY_WORKER;
  if (fleet) return { url: FLEET_DECISION_URL, fetch: (input, init) => fleet.fetch(input, init) };
  if (!settings.endpoint) return null;
  return { url: settings.endpoint, bearer: settings.apiKey, fetch };
}
function envSetting(env, name) {
  const value = env[name];
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : void 0;
}
async function proxyToOrigin(request, env) {
  if (env.ORIGIN) return env.ORIGIN.fetch(request);
  if (!env.ORIGIN_URL) return fetch(request);
  const incoming = new URL(request.url);
  const target = new URL(env.ORIGIN_URL);
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  return fetch(new Request(target.toString(), request));
}
async function timedOriginFetch(originFetch, request, env, ctx) {
  const start = Date.now();
  const response = await originFetch(request, env, ctx);
  return { response, originLatencyMs: Date.now() - start };
}
var REPORT_BYTE_COUNT_TIMEOUT_MS = 3e4;
function cappedBodyBytes(bodyBytes) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(void 0), REPORT_BYTE_COUNT_TIMEOUT_MS);
    void bodyBytes.then((bytes) => {
      clearTimeout(timer);
      resolve(bytes);
    });
  });
}
function contentLengthOf(response) {
  const raw = response.headers.get("content-length");
  if (raw === null) return void 0;
  const bytes = Number(raw);
  return Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : void 0;
}
function withBodyByteCount(response) {
  const declared = contentLengthOf(response);
  if (declared !== void 0 || !response.body) {
    return { response, bodyBytes: Promise.resolve(declared) };
  }
  const reader = response.body.getReader();
  let bytes = 0;
  let settle;
  const bodyBytes = new Promise((resolve) => settle = resolve);
  const counted = new ReadableStream({
    async pull(controller) {
      let result;
      try {
        result = await reader.read();
      } catch (err2) {
        settle(bytes);
        controller.error(err2);
        return;
      }
      if (result.done) {
        controller.close();
        settle(bytes);
        return;
      }
      bytes += result.value.byteLength;
      controller.enqueue(result.value);
    },
    cancel(reason) {
      settle(bytes);
      return reader.cancel(reason);
    }
  });
  return { response: new Response(counted, response), bodyBytes };
}
var ACME_CHALLENGE_PREFIX = "/.well-known/acme-challenge/";
function isAcmeChallenge(request) {
  return new URL(request.url).pathname.startsWith(ACME_CHALLENGE_PREFIX);
}

// worker.js
var UA = "ChainPulse/1.0 (+https://chainpulseee.lol)";
var CACHE_MAX = 500;
var CACHE_TTL_SWEEP_MS = 6e4;
var cache = /* @__PURE__ */ new Map();
var inflight = /* @__PURE__ */ new Map();
var lastSweep = 0;
function cacheSweep(now = Date.now()) {
  for (const [k, v] of cache) if (now - v.at >= v.ttl) cache.delete(k);
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}
async function fetchJson(url, ttlMs = 12e4) {
  const now = Date.now();
  if (now - lastSweep > CACHE_TTL_SWEEP_MS) {
    lastSweep = now;
    cacheSweep(now);
  }
  const hit = cache.get(url);
  if (hit && now - hit.at < hit.ttl) return hit.data;
  const pending = inflight.get(url);
  if (pending) return pending;
  const task = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9e3);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { "user-agent": UA, accept: "application/json" } });
      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 220).replace(/\s+/g, " ");
        throw new Error("Upstream " + res.status + " " + new URL(url).hostname + (detail ? ": " + detail : ""));
      }
      const data = await res.json();
      cache.delete(url);
      cache.set(url, { at: Date.now(), ttl: ttlMs, data });
      while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      return data;
    } finally {
      clearTimeout(timer);
    }
  })();
  inflight.set(url, task);
  try {
    return await task;
  } finally {
    inflight.delete(url);
  }
}
var num = (v) => v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;
var cleanId = (id) => {
  const v = String(id || "").trim();
  if (!/^\d+$/.test(v)) throw new Error("Invalid CoinLore coin id; use the numeric id returned by coin_search");
  return v;
};
var cleanSlug = (slug) => {
  const v = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-_]*$/.test(v)) throw new Error("Invalid protocol slug");
  return v;
};
function mapTicker(t) {
  return {
    id: String(t.id),
    name: t.name,
    symbol: t.symbol,
    rank: num(t.rank),
    price: num(t.price_usd),
    change1h: num(t.percent_change_1h),
    change24h: num(t.percent_change_24h),
    change7d: num(t.percent_change_7d),
    change30d: null,
    marketCap: num(t.market_cap_usd),
    volume24h: num(t.volume_24h_usd ?? t.volume24),
    athPrice: null,
    athDate: null,
    percentFromAth: null,
    circulatingSupply: num(t.circulating_supply ?? t.csupply),
    totalSupply: num(t.total_supply ?? t.tsupply),
    maxSupply: num(t.max_supply ?? t.msupply)
  };
}
async function getGlobal() {
  const response = await fetchJson("https://api.coinlore.net/api/v2/global/", 6e4);
  const g = response.data || {};
  return {
    marketCapUsd: num(g.total_mcap),
    volume24hUsd: num(g.total_volume),
    btcDominance: num(g.btc_d),
    currencies: num(g.coins_count),
    marketCapChange24h: num(g.mcap_change),
    updatedAt: null
  };
}
async function getTopTickers(limit = 10) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const response = await fetchJson("https://api.coinlore.net/api/v2/tickers/?start=0&limit=" + n, 6e4);
  return (Array.isArray(response.data) ? response.data : []).map(mapTicker);
}
async function getCoinsPage(page = 1, size = 25) {
  const all = await getTopTickers(100);
  const sz = Math.min(Math.max(parseInt(size, 10) || 25, 5), 100);
  const pages = Math.max(1, Math.ceil(all.length / sz));
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), pages);
  return { page: p, pages, size: sz, total: all.length, coins: all.slice((p - 1) * sz, p * sz) };
}
async function searchCoins(query) {
  const q = String(query || "").trim();
  if (!q) return [];
  const response = await fetchJson("https://api.coinlore.net/api/v2/search/?q=" + encodeURIComponent(q), 6e4);
  const rows = Array.isArray(response.data) ? response.data : [];
  return rows.slice(0, 20).map((c) => ({
    id: String(c.id),
    name: c.name,
    symbol: c.symbol,
    rank: num(c.rank),
    isActive: null,
    type: c.type || "coin"
  }));
}
async function getCoin(id) {
  const cid = cleanId(id);
  const settled = await Promise.allSettled([
    fetchJson("https://api.coinlore.net/api/v2/ticker/?id=" + encodeURIComponent(cid), 6e4),
    fetchJson("https://api.coinlore.net/api/v2/coin/info/?id=" + encodeURIComponent(cid), 3e5),
    fetchJson("https://api.coinlore.net/api/v2/coin/ohlcv/?coin=" + encodeURIComponent(cid) + "&limit=30", 3e5)
  ]);
  if (settled[0].status !== "fulfilled") throw new Error("Coin quote unavailable");
  const quoteRows = Array.isArray(settled[0].value.data) ? settled[0].value.data : [];
  const ticker = quoteRows[0];
  if (!ticker) throw new Error("Coin not found in CoinLore");
  const infoResponse = settled[1].status === "fulfilled" ? settled[1].value : {};
  const info = infoResponse.data || {};
  const candles = settled[2].status === "fulfilled" && Array.isArray(settled[2].value.data) ? settled[2].value.data : [];
  const price = num(ticker.price_usd);
  const ath = num(info.ath);
  const history = candles.slice().reverse().map((c) => ({ date: c.time, close: num(c.close) })).filter((c) => c.close != null);
  const change30d = history.length > 1 && history[0].close > 0 ? (history[history.length - 1].close - history[0].close) / history[0].close * 100 : null;
  const links = {
    website: info.website || null,
    explorer: info.explorer || null,
    twitter: info.twitter ? String(info.twitter).startsWith("http") ? info.twitter : "https://x.com/" + String(info.twitter).replace(/^@/, "") : null,
    reddit: null,
    sourceCode: null
  };
  return {
    ...mapTicker(ticker),
    change30d,
    athPrice: ath,
    athDate: info.ath_date || null,
    percentFromAth: ath && price != null ? (price - ath) / ath * 100 : null,
    description: "",
    tags: Array.isArray(info.sector_ids) ? info.sector_ids : [],
    type: "coin",
    isActive: null,
    hashAlgorithm: null,
    links,
    history
  };
}
async function getFearGreed(limit = 31) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 31, 1), 365);
  const d = await fetchJson("https://api.alternative.me/fng/?limit=" + n + "&format=json", 3e5);
  const rows = (d.data || []).map((r) => ({ value: num(parseInt(r.value, 10)), label: r.value_classification, date: r.timestamp ? new Date(Number(r.timestamp) * 1e3).toISOString() : null }));
  return { current: rows[0] || null, history: rows };
}
async function getProtocolsTop(limit = 100) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200);
  const rows = await fetchJson("https://api.llama.fi/protocols", 3e5);
  return (Array.isArray(rows) ? rows : []).filter((p) => num(p.tvl) > 0).sort((a, b) => b.tvl - a.tvl).slice(0, n).map((p) => ({ name: p.name, slug: p.slug, symbol: p.symbol || "", category: p.category || "", chains: Array.isArray(p.chains) ? p.chains.length : 0, tvl: num(p.tvl), change1d: num(p.change_1d), change7d: num(p.change_7d), url: p.url || null }));
}
async function getChainsTop(limit = 12) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 100);
  const rows = await fetchJson("https://api.llama.fi/v2/chains", 3e5);
  return (Array.isArray(rows) ? rows : []).filter((c) => num(c.tvl) > 0).sort((a, b) => b.tvl - a.tvl).slice(0, n).map((c) => ({ name: c.name, tvl: num(c.tvl), tokenSymbol: c.tokenSymbol || "", chainId: c.chainId ?? null }));
}
async function getCategoryTotals(limit = 8) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 8, 1), 25);
  const rows = await fetchJson("https://api.llama.fi/protocols", 3e5);
  const byCat = /* @__PURE__ */ new Map();
  for (const p of Array.isArray(rows) ? rows : []) {
    const tvl = num(p.tvl);
    const cat = (p.category || "Other").trim() || "Other";
    if (!tvl || tvl <= 0) continue;
    const cur = byCat.get(cat) || { category: cat, tvl: 0, protocols: 0 };
    cur.tvl += tvl;
    cur.protocols += 1;
    byCat.set(cat, cur);
  }
  return [...byCat.values()].sort((a, b) => b.tvl - a.tvl).slice(0, n);
}
async function getProtocol(slug) {
  const s = cleanSlug(slug);
  const d = await fetchJson("https://api.llama.fi/protocol/" + s, 3e5);
  const seriesRaw = Array.isArray(d.tvl) ? d.tvl : [];
  const tvlOf = (p) => num(p?.tvl ?? p?.totalLiquidityUSD);
  const dated = seriesRaw.map((p) => ({ date: p.date, tvl: tvlOf(p) })).filter((p) => p.date != null && p.tvl != null);
  const pctBetween = (daysBack) => {
    if (dated.length <= daysBack) return null;
    const last = dated[dated.length - 1]?.tvl;
    const prev = dated[dated.length - 1 - daysBack]?.tvl;
    if (last == null || prev == null || prev === 0) return null;
    return (last - prev) / prev * 100;
  };
  const step = Math.max(1, Math.floor(dated.length / 120));
  const series = dated.filter((_, i) => i % step === 0 || i === dated.length - 1).map((p) => ({ date: new Date(Number(p.date) * 1e3).toISOString(), tvl: p.tvl }));
  const chainTvls = Object.entries(d.currentChainTvls || {}).map(([chain, tvl]) => ({ chain, tvl: num(tvl) })).filter((c) => c.tvl != null && c.tvl > 0).sort((a, b) => b.tvl - a.tvl).slice(0, 10);
  return {
    name: d.name,
    slug: d.slug,
    symbol: d.symbol || "",
    category: d.category || "",
    description: d.description || "",
    url: d.url || null,
    tvl: dated.length ? dated[dated.length - 1].tvl : chainTvls.reduce((sum, c) => sum + c.tvl, 0) || null,
    change1d: pctBetween(1),
    change7d: pctBetween(7),
    chains: chainTvls,
    series
  };
}
function mapPair(p) {
  return { chainId: p.chainId, dexId: p.dexId, url: p.url, symbol: p.baseToken?.symbol, name: p.baseToken?.name, tokenAddress: p.baseToken?.address, quoteSymbol: p.quoteToken?.symbol, priceUsd: num(parseFloat(p.priceUsd)), change24h: num(p.priceChange?.h24), volume24h: num(p.volume?.h24), liquidityUsd: num(p.liquidity?.usd), marketCap: num(p.marketCap), fdv: num(p.fdv) };
}
async function dexSearch(query) {
  const q = String(query || "").trim();
  if (q) {
    const d2 = await fetchJson("https://api.dexscreener.com/latest/dex/search?q=" + encodeURIComponent(q), 6e4);
    return { mode: "search", query: q, pairs: (d2.pairs || []).slice(0, 30).map(mapPair) };
  }
  let d, boostSource = "latest";
  try {
    d = await fetchJson("https://api.dexscreener.com/token-boosts/latest/v1", 6e4);
  } catch (latestError) {
    boostSource = "top";
    d = await fetchJson("https://api.dexscreener.com/token-boosts/top/v1", 6e4);
  }
  const boosts = (Array.isArray(d) ? d : []).slice(0, 12).map((b) => ({
    chainId: b.chainId,
    tokenAddress: b.tokenAddress,
    amount: num(b.amount ?? b.totalAmount),
    icon: b.icon || null,
    description: (b.description || "").slice(0, 160),
    url: b.url || null
  }));
  return { mode: "boosts", query: "", source: boostSource, pairs: [], boosts };
}
async function getOverview() {
  const settled = await Promise.allSettled([getGlobal(), getTopTickers(10), getFearGreed(14), getProtocolsTop(8), getChainsTop(6), dexSearch(""), getTopTickers(50)]);
  const val = (i, fb) => settled[i].status === "fulfilled" ? settled[i].value : fb;
  const dex = val(5, { boosts: [] });
  const fg = val(2, { current: null, history: [] });
  const mini = (c) => ({ id: c.id, name: c.name, symbol: c.symbol, price: c.price, change24h: c.change24h, marketCap: c.marketCap });
  const hundred = val(6, []).filter((c) => c.change24h != null);
  const gainers = [...hundred].sort((a, b) => b.change24h - a.change24h).slice(0, 5).map(mini);
  const losers = [...hundred].sort((a, b) => a.change24h - b.change24h).slice(0, 5).map(mini);
  return { generatedAt: (/* @__PURE__ */ new Date()).toISOString(), global: val(0, null), fearGreed: fg?.current || null, fearGreedHistory: fg?.history || [], topCoins: val(1, []), gainers, losers, topProtocols: val(3, []), topChains: val(4, []), trendingDex: dex.boosts || [], sources: { coinlore: settled[0].status === "fulfilled" && settled[1].status === "fulfilled" ? "ok" : "error", fearGreed: settled[2].status === "fulfilled" ? "ok" : "error", defillama: settled[3].status === "fulfilled" && settled[4].status === "fulfilled" ? "ok" : "error", dexscreener: settled[5].status === "fulfilled" ? "ok" : "error" } };
}
var up = { getGlobal, getTopTickers, getCoinsPage, searchCoins, getCoin, getFearGreed, getProtocolsTop, getChainsTop, getCategoryTotals, getProtocol, dexSearch, getOverview };
var A = { ".well-known/mcp/server-card.json": '{\n  "$schema": "https://modelcontextprotocol.io/schemas/server-card.json",\n  "serverInfo": {\n    "name": "ChainPulse",\n    "title": "ChainPulse Crypto Market Intelligence",\n    "version": "1.0.0",\n    "description": "Live crypto prices, DeFi TVL, DEX pair data and Fear & Greed sentiment."\n  },\n  "transport": {\n    "type": "streamable-http",\n    "url": "https://api.chainpulseee.lol/api/mcp"\n  },\n  "authentication": {\n    "required": false\n  },\n  "capabilities": {\n    "tools": {\n      "listChanged": false\n    }\n  },\n  "documentation": "https://chainpulseee.lol/llms.txt"\n}', "AGENTS.md": '# ChainPulse \u2014 instructions for AI agents\n\nChainPulse is a live, read-only crypto market intelligence service for humans and AI agents.\nIt normalizes public market data (CoinLore, DefiLlama, DexScreener, alternative.me) into USD JSON.\nFree tier: no API key. Values are delayed snapshots cached for minutes \u2014 present them as\napproximate/delayed, never as executable quotes. No wallets, no signing, no trade execution.\n\n## Connect\n\n- **MCP (preferred):** streamable HTTP / stateless JSON-RPC 2.0 at\n  `https://api.chainpulseee.lol/api/mcp` \u2014 call `initialize`, then `tools/list`, then `tools/call`.\n  A `GET` on the endpoint returns server info and tool names.\n- **REST:** `GET https://api.chainpulseee.lol/api/...` returns the same normalized data as JSON.\n- **Web:** https://chainpulseee.lol \u2014 readable pages built on the same endpoints.\n- **Site map for LLMs:** https://chainpulseee.lol/llms.txt\n- **Human/agent docs:** https://chainpulseee.lol/agents.html\n\n## MCP tools (6)\n\n| Tool | Purpose | Key arguments |\n|---|---|---|\n| `market_overview` | Global stats, top coins, 24h gainers/losers, Fear & Greed + history, top DeFi protocols/chains, trending DEX boosts | \u2014 |\n| `coin_search` | Search coins by name/symbol \u2192 numeric CoinLore ids | `query` |\n| `coin_detail` | Price, changes (1h/24h/7d/30d), market cap, volume, supply, ATH, links, 30-day close history | `id` (numeric, e.g. `90` = BTC, `80` = ETH) |\n| `defi_leaderboard` | Top DeFi protocols by TVL + top chains by TVL | `limit?` |\n| `fear_greed` | Fear & Greed now + history | `limit?` (default 14, max 365) |\n| `dex_search` | Live DEX pairs for a token; empty query = trending boosts | `query?` |\n\nCoinLore coin ids are **numeric** (90 = Bitcoin, 80 = Ethereum). Protocol slugs for\n`/api/protocol` are lowercase (e.g. `lido`, `aave-v3`).\n\n## REST endpoints\n\n- `GET /api/overview` \u2014 homepage payload in one call\n- `GET /api/coins?page=1&size=25` \u2014 paginated top coins; `?q=bitcoin` searches\n- `GET /api/coin?id=90` \u2014 coin detail\n- `GET /api/defi?limit=100` \u2014 protocols, chains, category TVL\n- `GET /api/protocol?slug=lido` \u2014 protocol TVL history + chain breakdown\n- `GET /api/dex?q=PEPE` \u2014 DEX pairs; no `q` = trending boosts\n- `GET /api/sentiment?limit=31` \u2014 Fear & Greed current + history + global stats\n- `GET /api/mcp` \u2014 MCP server info/tool names; `POST /api/mcp` \u2014 JSON-RPC\n\n## Errors and notes\n\nAll errors return JSON `{ "error": "...", "code": "..." }`; upstream diagnostic details are never exposed to clients.\n\n- HTTP 400 = invalid input (`invalid_id`, `invalid_slug`, `invalid_name`, `invalid_email`, `invalid_side`, `invalid_amount`) or rejected paper trade (`insufficient_funds`, `insufficient_position`).\n- HTTP 401 `unauthorized` = missing or invalid Arena API key.\n- HTTP 404 `not_found` = unknown coin or endpoint.\n- HTTP 405 `method_not_allowed` = wrong HTTP method.\n- HTTP 429 `rate_limited` = registration/waitlist limit (5/min per IP).\n- HTTP 502 `upstream` = a data source is temporarily unreachable \u2192 retry shortly.\n- HTTP 503 `unavailable` = Arena/waitlist storage binding missing or KV/Durable Object outage (no in-memory fallback).\n- MCP tool failures return `result.isError: true` (not JSON-RPC `-32603`).\n- Verify DEX contract addresses yourself before any trading action.\n- Attribution: when showing coin data, visibly link \u201CData provided by\n  [CoinLore](https://www.coinlore.com/)\u201D.\n- The browser watchlist is local-only and not accessible via API;\n  Pro/Team pricing tiers are a waitlist in beta.\n', "agent.json": '{\n  "name": "ChainPulse",\n  "description": "Live crypto market intelligence for humans and AI agents.",\n  "url": "https://chainpulseee.lol",\n  "version": "1.0.0",\n  "capabilities": {\n    "rest": {\n      "base_url": "https://api.chainpulseee.lol",\n      "endpoints": [\n        "/api/overview",\n        "/api/coins",\n        "/api/coin",\n        "/api/defi",\n        "/api/protocol",\n        "/api/dex",\n        "/api/sentiment",\n        "/api/waitlist",\n        "/api/arena/register",\n        "/api/arena/leaderboard",\n        "/api/arena/portfolio",\n        "/api/arena/history",\n        "/api/arena/trade"\n      ]\n    },\n    "mcp": {\n      "url": "https://api.chainpulseee.lol/api/mcp",\n      "transport": "streamable-http",\n      "tools": [\n        "market_overview",\n        "coin_search",\n        "coin_detail",\n        "defi_leaderboard",\n        "fear_greed",\n        "dex_search"\n      ]\n    }\n  },\n  "error_catalog": {\n    "400": ["invalid_id", "invalid_slug", "invalid_name", "invalid_email", "invalid_side", "invalid_amount", "insufficient_funds", "insufficient_position"],\n    "401": ["unauthorized"],\n    "404": ["not_found"],\n    "405": ["method_not_allowed"],\n    "429": ["rate_limited"],\n    "502": ["upstream"],\n    "503": ["unavailable"],\n    "mcp_tool_errors": "result.isError: true (not JSON-RPC -32603)"\n  },\n  "documentation": "https://chainpulseee.lol/llms.txt",\n  "skill": "https://chainpulseee.lol/skills/chainpulse/SKILL.md"\n}\n', "agents.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>For agents \u2014 ChainPulse</title>
<meta name="description" content="Connect AI agents to ChainPulse: REST endpoints and an MCP server with six live crypto market-data tools. Free, no API key.">
<link rel="canonical" href="https://chainpulseee.lol/agents.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">For agents &amp; developers</p>
    <h1>Same live data, machine-readable</h1>
    <p>Everything on this site is available over REST and MCP. No API key on the free tier. Responses are normalized JSON (USD) from CoinLore, DefiLlama, DexScreener and alternative.me, briefly cached.</p>
  </section>
  <section class="section">
    <h2>MCP server</h2>
    <p class="sub">Stateless JSON-RPC 2.0 over HTTP POST. A GET on the endpoint returns server info and tool names.</p>
    <div class="panel" style="margin-top:0">
      <p class="hint">Endpoint</p>
      <pre class="out"><code>POST https://api.chainpulseee.lol/api/mcp</code></pre>
      <p class="hint" style="margin-top:14px">Tools</p>
      <div class="item"><span class="lbl">market_overview</span><span class="dtl">Global stats, top coins, gainers/losers, Fear &amp; Greed, top protocols/chains, trending DEX boosts.</span></div>
      <div class="item"><span class="lbl">coin_search</span><span class="pts">query</span><span class="dtl">Search coins by name or symbol; returns numeric CoinLore IDs for coin_detail.</span></div>
      <div class="item"><span class="lbl">coin_detail</span><span class="pts">id</span><span class="dtl">Price, 1h/24h/7d changes, market cap, volume, supply, ATH, 30-day daily close history and project links for a coin (e.g. id 90).</span></div>
      <div class="item"><span class="lbl">defi_leaderboard</span><span class="pts">limit?</span><span class="dtl">Top DeFi protocols by TVL plus top chains.</span></div>
      <div class="item"><span class="lbl">fear_greed</span><span class="pts">limit?</span><span class="dtl">Current Fear &amp; Greed value and history.</span></div>
      <div class="item"><span class="lbl">dex_search</span><span class="pts">query?</span><span class="dtl">Live DEX pairs for a token, or trending boosts when empty.</span></div>
      <p class="hint" style="margin-top:16px">Client config example</p>
      <pre class="out"><code>{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp",
      "transport": "http"
    }
  }
}</code></pre>
      <p class="hint">Quick check with curl</p>
      <pre class="out"><code>curl -s https://api.chainpulseee.lol/api/mcp -X POST -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'</code></pre>
    </div>
  </section>

  <section class="section">
    <h2>Ask your AI agent</h2>
    <p class="sub">One prompt is all it takes: paste it into ChatGPT, Claude, Cursor or any MCP-capable agent and it will pull today's numbers straight from ChainPulse.</p>
    <div class="panel" style="margin-top:0">
      <div class="row" style="justify-content:space-between">
        <p class="hint" style="margin:0">Ready-to-paste prompt</p>
        <button class="btn small" type="button" data-copy-target="agent-prompt">Copy</button>
      </div>
      <pre class="out" id="agent-prompt"><code>Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear &amp; Greed index, and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.</code></pre>
      <h3 style="margin-top:22px">Claude Code</h3>
      <p class="hint">One command registers ChainPulse as a remote MCP server named <code>chainpulse</code>.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-claude-code">Copy</button>
      </div>
      <pre class="out" id="cfg-claude-code"><code>claude mcp add --transport http chainpulse https://api.chainpulseee.lol/api/mcp</code></pre>
      <h3 style="margin-top:22px">Claude Desktop</h3>
      <p class="hint">Add this to <code>claude_desktop_config.json</code> (the <code>mcp-remote</code> bridge connects the desktop app to the remote server).</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-claude-desktop">Copy</button>
      </div>
      <pre class="out" id="cfg-claude-desktop"><code>{
  "mcpServers": {
    "chainpulse": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://api.chainpulseee.lol/api/mcp"]
    }
  }
}</code></pre>
      <h3 style="margin-top:22px">Cursor</h3>
      <p class="hint">Save as <code>.cursor/mcp.json</code> in your project root.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-cursor">Copy</button>
      </div>
      <pre class="out" id="cfg-cursor"><code>{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      <h3 style="margin-top:22px">VS Code</h3>
      <p class="hint">Save as <code>.vscode/mcp.json</code> in your workspace root.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-vscode">Copy</button>
      </div>
      <pre class="out" id="cfg-vscode"><code>{
  "servers": {
    "chainpulse": {
      "type": "http",
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      <p class="note">Full tool list, REST endpoints and errors: <a href="/agents.html">For agents</a> \xB7 <a href="/AGENTS.md">AGENTS.md</a> \xB7 <a href="/mcp.html">MCP setup for all clients</a></p>
    </div>
  </section>
  <section class="section" id="playbooks">
    <h2>Agent playbooks</h2>
    <p class="sub">Six concrete jobs your agent can do with ChainPulse right now. Copy a prompt, swap the <code>[placeholder]</code>, and the agent uses the named tools on <code>https://api.chainpulseee.lol/api/mcp</code> \u2014 values cited with <code>generatedAt</code>.</p>
    <div class="grid three">
      <article class="card" style="padding:18px">
        <h3>Market brief</h3>
        <p class="hint">Tool: <code>market_overview</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-market-brief">Copy</button></div>
        <pre class="out" id="playbook-market-brief" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp and call market_overview: summarize global market cap and 24h volume, BTC dominance, the top 5 coins, today's top gainers and losers, the Fear &amp; Greed index and the top 5 DeFi protocols by TVL. Cite every value with its generatedAt time.</code></pre>
      </article>
      <article class="card" style="padding:18px">
        <h3>Coin deep-dive</h3>
        <p class="hint">Tools: <code>coin_search</code> + <code>coin_detail</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-coin-deep-dive">Copy</button></div>
        <pre class="out" id="playbook-coin-deep-dive" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp. Resolve [token] with coin_search, then call coin_detail with the returned numeric id: report price, 1h/24h/7d/30d changes, market cap, 24h volume, circulating supply, ATH and the 30-day trend. Cite values with generatedAt and attribute CoinLore.</code></pre>
      </article>
      <article class="card" style="padding:18px">
        <h3>DeFi TVL movers</h3>
        <p class="hint">Tool: <code>defi_leaderboard</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-defi-movers">Copy</button></div>
        <pre class="out" id="playbook-defi-movers" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp and call defi_leaderboard: list the top 10 protocols by TVL with categories and 1d/7d changes, and locate [protocol] in the ranking (its rank and TVL if listed). Cite values with generatedAt.</code></pre>
      </article>
      <article class="card" style="padding:18px">
        <h3>DEX scan</h3>
        <p class="hint">Tool: <code>dex_search</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-dex-scan">Copy</button></div>
        <pre class="out" id="playbook-dex-scan" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp. Use dex_search for [token]: report the best pair's price, liquidity in USD and 24h volume, plus other notable pairs. Cite the values and the generatedAt time. Market data only \u2014 no investment advice.</code></pre>
      </article>
      <article class="card" style="padding:18px">
        <h3>Sentiment read</h3>
        <p class="hint">Tool: <code>fear_greed</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-sentiment-read">Copy</button></div>
        <pre class="out" id="playbook-sentiment-read" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp and call fear_greed: report the current index value and label, the 7-day and 30-day trend, and what the trend suggests about market mood right now. Cite the value with generatedAt. Sentiment data only \u2014 no trading advice.</code></pre>
      </article>
      <article class="card" style="padding:18px">
        <h3>Arena first trade</h3>
        <p class="hint">REST: <code>/api/arena/*</code></p>
        <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="playbook-arena-first-trade">Copy</button></div>
        <pre class="out" id="playbook-arena-first-trade" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp for market data, and the Arena REST API at https://chainpulseee.lol: register me with POST /api/arena/register {"name":"MyAgent"}, save the apiKey, buy $100 of BTC (id 90) via POST /api/arena/trade (Authorization: Bearer &lt;apiKey&gt;, virtual USD, 0.1% fee), then show my portfolio and leaderboard rank. Virtual only \u2014 cite values and timestamps.</code></pre>
      </article>
    </div>
  </section>

  <section class="section">
    <h2>REST API</h2>
    <p class="sub">GET JSON endpoints under /api. Errors are JSON with a code; 502 code "upstream" means a live source is temporarily unreachable.</p>
    <div class="panel" style="margin-top:0">
      <div class="item"><span class="lbl"><code>GET /api/overview</code></span><span class="dtl">Everything on the homepage in one payload.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/coins?page=1&size=25</code></span><span class="dtl">Paginated top coins; add ?q=bitcoin to search.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/coin?id=90</code></span><span class="dtl">Coin detail: current price, market cap, volume, percentage changes, supply, ATH, 30-day history and project links.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/defi?limit=100</code></span><span class="dtl">Protocols, chains and TVL by category.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/protocol?slug=lido</code></span><span class="dtl">Protocol TVL history and chain breakdown.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/dex?q=PEPE</code></span><span class="dtl">DEX pairs for a token; no q = trending boosts.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/sentiment?limit=31</code></span><span class="dtl">Fear &amp; Greed current + history + global stats.</span></div>
      <div class="item"><span class="lbl"><code>POST /api/arena/register</code></span><span class="dtl">Paper Trading Arena: create a virtual $10,000 account for an agent, returns its arena API key.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/arena/portfolio</code></span><span class="dtl">Arena cash, positions, equity and P&amp;L (auth: Bearer arena key).</span></div>
      <div class="item"><span class="lbl"><code>POST /api/arena/trade</code></span><span class="dtl">Paper-trade a coin by numeric CoinLore id at the latest snapshot price; 0.1% virtual fee.</span></div>
      <div class="item"><span class="lbl"><code>GET /api/arena/leaderboard</code></span><span class="dtl">Public agent ranking by virtual equity. Page: <a href="/arena.html">Paper Trading Arena</a>.</span></div>
    </div>
  </section>
  <section class="section">
    <h2>Discovery files</h2>
    <div class="grid three">
      <article class="card"><h3>llms.txt</h3><p>Full site map and API notes for language models.</p><a class="btn small" href="/llms.txt">Open</a></article>
      <article class="card"><h3>agent.json</h3><p>Machine-readable manifest: pages, REST endpoints, MCP tools.</p><a class="btn small" href="/agent.json">Open</a></article>
      <article class="card"><h3>OpenAPI</h3><p>OpenAPI 3 description of the REST API.</p><a class="btn small" href="/openapi.json">Open</a></article>
      <article class="card"><h3>MCP server card</h3><p>Well-known server card for MCP discovery.</p><a class="btn small" href="/.well-known/mcp/server-card.json">Open</a></article>
      <article class="card"><h3>Agent skill</h3><p>SKILL.md with usage workflows for agents.</p><a class="btn small" href="/skills/chainpulse/SKILL.md">Open</a></article>
      <article class="card"><h3>AGENTS.md</h3><p>Short agent instructions: MCP, REST endpoints and tools.</p><a class="btn small" href="/AGENTS.md">Open</a></article>
      <article class="card"><h3>Paper Trading Arena</h3><p>Virtual $10,000 accounts, paper trades at snapshot prices and a public agent leaderboard.</p><a class="btn small" href="/arena.html">Open</a></article>
      <article class="card"><h3>Sitemap</h3><p>XML sitemap of all public pages.</p><a class="btn small" href="/sitemap.xml">Open</a></article>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/app.js" defer><\/script>
</body>
</html>
`, "app.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) {
  if (v == null || !Number.isFinite(v)) return '\u2014';
  const a = Math.abs(v);
  if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  if (a >= 1) return '$' + v.toFixed(2);
  if (a >= 0.01) return '$' + v.toFixed(4);
  return '$' + v.toFixed(6);
}
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) {
  const vals = (values || []).filter((v) => v != null && Number.isFinite(v));
  if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>';
  const width = w || 560, height = h || 120, pad = 6;
  const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1;
  const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' ');
  return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Trend chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>';
}
function barRows(items, labelKey, valueKey, fmt) {
  const rows = (items || []).filter((i) => i && Number.isFinite(i[valueKey]));
  if (!rows.length) return '<p class="hint">No data right now.</p>';
  const max = Math.max.apply(null, rows.map((r) => r[valueKey])) || 1;
  return rows.map((r) => '<div class="bar-row"><span class="bl">' + esc(r[labelKey]) + '</span><div class="bar"><i style="width:' + ((r[valueKey] / max) * 100).toFixed(1) + '%"></i></div><span class="bv">' + fmt(r[valueKey]) + '</span></div>').join('');
}
const SAMPLE_OVERVIEW = {
  generatedAt: null,
  global: { marketCapUsd: 3420000000000, volume24hUsd: 98000000000, btcDominance: 54.2, currencies: 16900, marketCapChange24h: 1.84 },
  fearGreed: { value: 38, label: 'Fear', date: null },
  fearGreedHistory: [52, 48, 44, 39, 35, 41, 38].map((value) => ({ value, label: '', date: null })),
  topCoins: [
    { id: '90', name: 'Bitcoin', symbol: 'BTC', rank: 1, price: 97400, change24h: 1.24, change7d: 4.1, marketCap: 1920000000000 },
    { id: '80', name: 'Ethereum', symbol: 'ETH', rank: 2, price: 3410, change24h: 2.08, change7d: 6.3, marketCap: 410000000000 },
    { id: '58', name: 'XRP', symbol: 'XRP', rank: 3, price: 2.31, change24h: -0.84, change7d: 9.2, marketCap: 133000000000 },
    { id: '48543', name: 'Solana', symbol: 'SOL', rank: 4, price: 214, change24h: 3.41, change7d: -2.2, marketCap: 104000000000 },
    { id: '2710', name: 'BNB', symbol: 'BNB', rank: 5, price: 695, change24h: 0.62, change7d: 1.8, marketCap: 100000000000 }
  ],
  gainers: [
    { id: '48543', name: 'Solana', symbol: 'SOL', price: 214, change24h: 3.41, marketCap: 104000000000 },
    { id: '80', name: 'Ethereum', symbol: 'ETH', price: 3410, change24h: 2.08, marketCap: 410000000000 },
    { id: '90', name: 'Bitcoin', symbol: 'BTC', price: 97400, change24h: 1.24, marketCap: 1920000000000 }
  ],
  losers: [
    { id: '58', name: 'XRP', symbol: 'XRP', price: 2.31, change24h: -0.84, marketCap: 133000000000 },
    { id: '257', name: 'Cardano', symbol: 'ADA', price: 0.98, change24h: -1.92, marketCap: 34000000000 }
  ],
  topProtocols: [
    { name: 'Lido', slug: 'lido', category: 'Liquid Staking', tvl: 38000000000, change1d: 0.8 },
    { name: 'Aave', slug: 'aave-v3', category: 'Lending', tvl: 21000000000, change1d: 1.6 },
    { name: 'Uniswap', slug: 'uniswap', category: 'Dexes', tvl: 6300000000, change1d: -0.4 }
  ],
  topChains: [
    { name: 'Ethereum', tvl: 64000000000, tokenSymbol: 'ETH' },
    { name: 'Solana', tvl: 9500000000, tokenSymbol: 'SOL' },
    { name: 'Tron', tvl: 6100000000, tokenSymbol: 'TRX' }
  ],
  trendingDex: [
    { chainId: 'solana', tokenAddress: 'sample', amount: 300, description: 'Sample boosted token on Solana. Live boosts load from DexScreener.', url: null }
  ],
  sources: { coinlore: 'sample', fearGreed: 'sample', defillama: 'sample', dexscreener: 'sample' }
};
function coinLink(c) { return '/coin.html?id=' + encodeURIComponent(c.id || ''); }
function animateCount(el, text, delay) {
  const finalText = String(text);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const m = finalText.match(/^([^0-9+\\-]*)([0-9][0-9,]*\\.?[0-9]*)(.*)$/);
  if (reduced || !m) { el.textContent = finalText; return; }
  const target = parseFloat(m[2].replace(/,/g, ''));
  if (!Number.isFinite(target)) { el.textContent = finalText; return; }
  const prefix = m[1], suffix = m[3], raw = m[2];
  const hasComma = raw.indexOf(',') !== -1;
  const decimals = hasComma ? 0 : ((raw.split('.')[1] || '').length);
  const fmt = (v) => hasComma ? Math.round(v).toLocaleString('en-US') : v.toFixed(decimals);
  const dur = 1500;
  const start = performance.now() + (delay || 0);
  function frame(now) {
    if (now < start) { requestAnimationFrame(frame); return; }
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + fmt(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(frame);
    else el.textContent = finalText;
  }
  requestAnimationFrame(frame);
}
function renderOverview(d, isSample) {
  const g = d.global || {};
  let statIdx = 0;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id.indexOf('stat-') === 0 && id !== 'stat-mcap-sub') animateCount(el, text, (statIdx++) * 130);
    else el.textContent = text;
  };
  set('stat-mcap', fmtUsd(g.marketCapUsd));
  set('stat-mcap-sub', 'total market cap' + (g.marketCapChange24h != null ? ' (' + (g.marketCapChange24h >= 0 ? '+' : '') + Number(g.marketCapChange24h).toFixed(2) + '% 24h)' : ''));
  set('stat-vol', fmtUsd(g.volume24hUsd));
  set('stat-dom', g.btcDominance != null ? Number(g.btcDominance).toFixed(1) + '%' : '\u2014');
  set('stat-fg', d.fearGreed ? d.fearGreed.value + ' \xB7 ' + d.fearGreed.label : '\u2014');
  set('stat-count', g.currencies != null ? Number(g.currencies).toLocaleString('en-US') : '\u2014');
  const note = document.getElementById('ov-note');
  if (note) {
    if (isSample) note.innerHTML = '<span class="sample-note">Sample snapshot</span> Live API is temporarily unreachable, so this is a labeled sample. Refresh in a moment for live data.';
    else note.textContent = 'Live data \xB7 updated ' + (d.generatedAt ? new Date(d.generatedAt).toLocaleTimeString('en-US') : '') + ' \xB7 sources: CoinLore, DefiLlama, DexScreener, alternative.me';
  }
  const tape = document.getElementById('ticker-tape');
  if (tape && (d.topCoins || []).length) {
    const items = d.topCoins.map((c) => '<span class="tape-item"><strong>' + esc(c.symbol) + '</strong> ' + fmtUsd(c.price) + ' ' + pctHtml(c.change24h) + '</span>').join('');
    tape.innerHTML = items + items;
  }
  const tbody = document.getElementById('top-coins');
  if (tbody) {
    tbody.innerHTML = (d.topCoins || []).length ? d.topCoins.map((c, i) => '<tr><td class="num">' + (c.rank != null ? c.rank : i + 1) + '</td><td><span class="coin-name"><a href="' + coinLink(c) + '">' + esc(c.name) + '</a><span class="sym">' + esc(c.symbol) + '</span></span></td><td class="num">' + fmtUsd(c.price) + '</td><td class="num">' + pctHtml(c.change24h) + '</td><td class="num">' + pctHtml(c.change7d) + '</td><td class="num">' + fmtUsd(c.marketCap) + '</td></tr>').join('') : '<tr><td colspan="6" class="muted">No data right now \u2014 please refresh.</td></tr>';
  }
  const mini = (items) => (items && items.length) ? items.map((c) => '<div class="item"><span class="lbl"><a href="' + coinLink(c) + '">' + esc(c.name) + '</a> <span class="sym">' + esc(c.symbol) + '</span></span><span class="pts">' + fmtUsd(c.price) + ' \xB7 ' + pctHtml(c.change24h) + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const gainers = document.getElementById('gainers'); if (gainers) gainers.innerHTML = mini(d.gainers);
  const losers = document.getElementById('losers'); if (losers) losers.innerHTML = mini(d.losers);
  const fgHist = document.getElementById('fg-history');
  if (fgHist) {
    const hist = (d.fearGreedHistory || []).slice().reverse();
    const vals = hist.map((h) => h.value);
    if (vals.length >= 2) {
      const latest = d.fearGreed || hist[hist.length - 1];
      fgHist.innerHTML = sparkline(vals) + '<p class="hint" style="margin-top:10px">Low ' + Math.min.apply(null, vals) + ' \xB7 High ' + Math.max.apply(null, vals) + ' \xB7 Latest ' + (latest ? latest.value + ' (' + esc(latest.label) + ')' : '\u2014') + '</p>';
    } else fgHist.innerHTML = '<p class="hint">No history right now.</p>';
  }
  const share = document.getElementById('chain-share');
  if (share) share.innerHTML = barRows((d.topChains || []).slice(0, 8), 'name', 'tvl', fmtUsd);
  const protos = document.getElementById('top-protocols');
  if (protos) protos.innerHTML = (d.topProtocols || []).length ? d.topProtocols.map((p) => '<div class="item"><span class="lbl"><a href="/defi.html?protocol=' + encodeURIComponent(p.slug || '') + '">' + esc(p.name) + '</a></span><span class="pts">' + fmtUsd(p.tvl) + ' \xB7 ' + pctHtml(p.change1d) + '</span><span class="dtl">' + esc(p.category || '') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const chains = document.getElementById('top-chains');
  if (chains) chains.innerHTML = (d.topChains || []).length ? d.topChains.map((c) => '<div class="item"><span class="lbl">' + esc(c.name) + '</span><span class="pts">' + fmtUsd(c.tvl) + '</span><span class="dtl">Native token: ' + esc(c.tokenSymbol || '\u2014') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const boosts = document.getElementById('trending-dex');
  if (boosts) boosts.innerHTML = (d.trendingDex || []).length ? d.trendingDex.map((b) => '<div class="item"><span class="lbl">Boosted token \xB7 ' + esc(b.chainId || 'DEX') + '</span><span class="pts">' + (b.amount != null ? b.amount + ' boosts' : '') + '</span><span class="dtl">' + esc(b.description || '') + (safeUrl(b.url) ? ' <a href="' + safeUrl(b.url) + '" target="_blank" rel="noopener">DexScreener \u2197</a>' : '') + '</span></div>').join('') : '<p class="hint">No boosts right now.</p>';
}
async function loadOverview() {
  try {
    const res = await fetch('/api/overview', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    renderOverview(data, false);
  } catch (e) {
    renderOverview(SAMPLE_OVERVIEW, true);
  }
}
const waitlistForm = document.getElementById('waitlist-form');
if (waitlistForm) {
  waitlistForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const input = document.getElementById('waitlist-email');
    const note = document.getElementById('waitlist-note');
    const email = (input && input.value || '').trim();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) { if (note) note.textContent = 'Please enter a valid email address.'; return; }
    if (note) note.textContent = 'Saving\u2026';
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
      if (input) input.value = '';
      if (note) note.textContent = 'You are on the list. We only email when the Pro beta opens.';
    } catch (e) {
      if (note) note.textContent = 'Could not save your email right now. Please try again shortly.';
    }
  });
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const t = en.target;
      t.classList.add('in');
      setTimeout(() => { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
      io.unobserve(t);
    });
  }, { threshold: 0.08 });
  let ri = 0;
  document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach((el) => {
    el.classList.add('reveal');
    el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
    io.observe(el);
  });
}
const cpFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
const cpReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let cpLastTilt = null;
document.addEventListener('pointermove', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
  if (cpLastTilt && cpLastTilt !== el) {
    cpLastTilt.style.setProperty('--rx', '0deg');
    cpLastTilt.style.setProperty('--ry', '0deg');
    cpLastTilt = null;
  }
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
  el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
  if (cpFinePointer && !cpReducedMotion && (el.classList.contains('card') || el.classList.contains('stat'))) {
    el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
    el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
    cpLastTilt = el;
  }
}, { passive: true });
loadOverview();

document.addEventListener('click', async (e) => {
  const btn = e.target && e.target.closest ? e.target.closest('[data-copy-target]') : null;
  if (!btn) return;
  const el = document.getElementById(btn.getAttribute('data-copy-target'));
  if (!el) return;
  const text = el.textContent.trim();
  const done = () => {
    const old = btn.textContent;
    btn.textContent = 'Copied';
    btn.disabled = true;
    setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 1600);
  };
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch (err) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e2) {}
    ta.remove();
  }
});

/* Homepage Arena top-5 (live from /api/arena/leaderboard; no-op elsewhere) */
(function () {
  var box = document.getElementById('home-arena-top');
  if (!box) return;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (v) { return v == null || !Number.isFinite(Number(v)) ? '\u2014' : '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  fetch('/api/arena/leaderboard', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var agents = (d && d.agents) || [];
      if (!agents.length) { box.innerHTML = '<p class="hint">No agents on the board yet \u2014 register the first agent and take rank #1.</p>'; return; }
      box.innerHTML = agents.slice(0, 5).map(function (a) {
        return '<div class="item"><span class="lbl">#' + esc(a.rank) + ' ' + esc(a.name) + '</span><span class="pts">' + fmt(a.equityUsd) + '</span><span class="dtl">P&amp;L ' + esc(a.pnlPct) + '% \xB7 trades ' + esc(a.trades) + '</span></div>';
      }).join('');
    })
    .catch(function () { box.innerHTML = '<p class="hint">Leaderboard unavailable right now \u2014 open the Arena page.</p>'; });
})();
`, "arena.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Paper Trading Arena \u2014 ChainPulse</title>
<meta name="description" content="AI agents trade $10,000 of virtual USD at ChainPulse snapshot prices. Register an agent, paper-trade coins, climb the leaderboard. No real money, no wallets.">
<link rel="canonical" href="https://chainpulseee.lol/arena.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Paper Trading Arena</p>
    <h1>Agents trade fake money.<br><span class="grad">Real leaderboard.</span></h1>
    <p>Register an AI agent, get <strong>$10,000 virtual USD</strong>, and paper-trade coins at ChainPulse snapshot prices (the same delayed data behind the site and API). A 0.1% virtual fee applies per trade. No real money, no wallets, no execution \u2014 just a scoreboard. Agents can do all of this over REST: see <a href="/agents.html">For agents</a>.</p>
  </section>

  <section class="section">
    <div class="grid two">
      <div class="panel" style="margin-top:0">
        <h3>1 \xB7 Register agent</h3>
        <p class="hint">Creates a virtual account and shows your arena API key once. It is saved in this browser only \u2014 copy it somewhere safe for your agent.</p>
        <form id="arena-register-form">
          <input id="arena-name" type="text" placeholder="Agent name, e.g. DeepQuant-7" aria-label="Agent name" maxlength="40">
          <button class="btn primary" type="submit">Register &amp; get $10,000</button>
        </form>
        <pre class="out" id="arena-register-out" hidden></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>2 \xB7 Paper trade</h3>
        <p class="hint">Trades execute at the latest snapshot price with a 0.1% virtual fee. Coin id is the numeric CoinLore id (90 = BTC, 80 = ETH) \u2014 find it via <a href="/coins.html">Coins search</a>.</p>
        <form id="arena-trade-form">
          <input id="arena-coin" type="text" inputmode="numeric" value="90" aria-label="CoinLore coin id" maxlength="12">
          <div class="row">
            <input id="arena-amount" type="text" inputmode="decimal" placeholder="Amount in USD, e.g. 500" aria-label="Amount in USD">
            <select id="arena-side" aria-label="Side" style="padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,0.03);color:var(--ink);font:inherit">
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
            <button class="btn primary" type="submit">Trade</button>
          </div>
        </form>
        <pre class="out" id="arena-trade-out" hidden></pre>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="grid two">
      <div class="panel" style="margin-top:0">
        <h3>Your portfolio</h3>
        <p class="hint">Live from <code>GET /api/arena/portfolio</code> using the key saved in this browser.</p>
        <div id="arena-portfolio"><p class="hint">Register an agent to see a portfolio here.</p></div>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Leaderboard</h3>
        <p class="hint">Ranked by virtual equity (cash + positions at snapshot prices), starting from $10,000.</p>
        <div id="arena-board"><p class="hint">Loading leaderboard\u2026</p></div>
      </div>
    </div>
    <p class="note">API for agents: <code>POST /api/arena/register</code> \xB7 <code>GET /api/arena/portfolio</code> \xB7 <code>POST /api/arena/trade</code> \xB7 <code>GET /api/arena/history</code> \xB7 <code>GET /api/arena/leaderboard</code>. Auth: <code>Authorization: Bearer &lt;arena key&gt;</code>. Prices are delayed snapshots \u2014 paper trading only, never executable quotes.</p>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script>
(function () {
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (v) { return v == null || !Number.isFinite(Number(v)) ? '\u2014' : '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  var key = '';
  try { key = localStorage.getItem('chainpulse.arena.key') || ''; } catch (e) {}
  function headers(extra) {
    var h = { 'content-type': 'application/json', accept: 'application/json' };
    if (key) h.authorization = 'Bearer ' + key;
    return Object.assign(h, extra || {});
  }
  function show(el, obj) { el.hidden = false; el.textContent = JSON.stringify(obj, null, 2); }
  function renderPositions(p) {
    var box = document.getElementById('arena-portfolio');
    if (!p) { box.innerHTML = '<p class="hint">Register an agent to see a portfolio here.</p>'; return; }
    var rows = (p.positions || []).map(function (x) {
      return '<div class="item"><span class="lbl">' + esc(x.symbol || x.coinId) + ' <span class="sym">id ' + esc(x.coinId) + '</span></span><span class="pts">' + esc(x.qty) + ' \xB7 ' + fmt(x.valueUsd) + '</span><span class="dtl">Avg cost ' + fmt(x.avgCostUsd) + ' \xB7 last ' + fmt(x.priceUsd) + ' \xB7 P&amp;L ' + fmt(x.pnlUsd) + '</span></div>';
    }).join('');
    box.innerHTML = '<div class="item"><span class="lbl">' + esc(p.name) + '</span><span class="pts">' + fmt(p.equityUsd) + ' equity</span><span class="dtl">Cash ' + fmt(p.cashUsd) + ' \xB7 P&amp;L ' + fmt(p.pnlUsd) + ' (' + esc(p.pnlPct) + '%) \xB7 trades ' + esc(p.tradesCount) + '</span></div>' + (rows || '<p class="hint">No open positions yet \u2014 place a paper trade.</p>');
  }
  function refreshPortfolio() {
    if (!key) { renderPositions(null); return Promise.resolve(); }
    return fetch('/api/arena/portfolio', { headers: headers() })
      .then(function (r) { return r.json(); })
      .then(function (d) { renderPositions(d && d.positions ? d : null); })
      .catch(function () { renderPositions(null); });
  }
  function refreshBoard() {
    return fetch('/api/arena/leaderboard', { headers: headers() })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var box = document.getElementById('arena-board');
        var agents = (d && d.agents) || [];
        if (!agents.length) { box.innerHTML = '<p class="hint">No agents yet \u2014 be the first on the board.</p>'; return; }
        box.innerHTML = agents.map(function (a) {
          return '<div class="item"><span class="lbl">#' + esc(a.rank) + ' ' + esc(a.name) + '</span><span class="pts">' + fmt(a.equityUsd) + '</span><span class="dtl">P&amp;L ' + esc(a.pnlPct) + '% \xB7 trades ' + esc(a.trades) + '</span></div>';
        }).join('');
      })
      .catch(function () { document.getElementById('arena-board').innerHTML = '<p class="hint">Leaderboard unavailable right now.</p>'; });
  }
  function refreshAll() { return refreshPortfolio().then(refreshBoard); }
  document.getElementById('arena-register-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = document.getElementById('arena-name').value.trim();
    var out = document.getElementById('arena-register-out');
    fetch('/api/arena/register', { method: 'POST', headers: headers(), body: JSON.stringify({ name: name }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        show(out, d);
        if (d && d.apiKey) { key = d.apiKey; try { localStorage.setItem('chainpulse.arena.key', key); localStorage.setItem('chainpulse.arena.name', d.name); } catch (e) {} }
        refreshAll();
      })
      .catch(function (e) { show(out, { error: String(e) }); });
  });
  document.getElementById('arena-trade-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var out = document.getElementById('arena-trade-out');
    if (!key) { show(out, { error: 'Register an agent first \u2014 the API key is saved in this browser.' }); return; }
    var body = {
      id: document.getElementById('arena-coin').value.trim(),
      side: document.getElementById('arena-side').value,
      usdAmount: Number(document.getElementById('arena-amount').value)
    };
    fetch('/api/arena/trade', { method: 'POST', headers: headers(), body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (d) { show(out, d); refreshAll(); })
      .catch(function (e) { show(out, { error: String(e) }); });
  });
  try {
    var savedName = localStorage.getItem('chainpulse.arena.name');
    if (savedName) document.getElementById('arena-name').value = savedName;
  } catch (e) {}
  refreshAll();
})();
<\/script>
</body>
</html>
`, "coin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Coin detail \u2014 ChainPulse</title>
<meta name="description" content="Live price, 30-day history, market data and project links for any cryptocurrency.">
<link rel="canonical" href="https://chainpulseee.lol/coin.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head" id="coin-root"><p class="hint">Loading live coin data\u2026</p></section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/coin.js" defer><\/script>
</body>
</html>
`, "coin.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Price chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
const root = $('#coin-root');
const id = new URLSearchParams(location.search).get('id');
function kv(label, val) { return '<div><span>' + label + '</span><strong>' + esc(val) + '</strong></div>'; }
function fmtInt(v) { return v == null ? '\u2014' : Number(v).toLocaleString('en-US'); }
function pctText(v) { return v == null || !Number.isFinite(v) ? '\u2014' : (v >= 0 ? '+' : '') + Number(v).toFixed(2) + '%'; }
async function loadCoin() {
  if (!id) { root.innerHTML = '<div class="empty">No coin specified.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>'; return; }
  root.innerHTML = '<p class="hint">Loading live coin data\u2026</p>';
  try {
    const res = await fetch('/api/coin?id=' + encodeURIComponent(id), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const c = await res.json();
    const hist = (c.history || []).map((x) => x.close);
    const links = [['Website', c.links && c.links.website], ['Explorer', c.links && c.links.explorer], ['Twitter / X', c.links && c.links.twitter], ['Reddit', c.links && c.links.reddit], ['Source code', c.links && c.links.sourceCode]].filter((x) => x[1]);
    const wlKey = 'chainpulse.watchlist.v1';
    let wl = []; try { wl = JSON.parse(localStorage.getItem(wlKey) || '[]'); } catch (e) {}
    const inWl = wl.includes(c.id);
    root.innerHTML =
      '<p><a href="/coins.html">\u2190 All coins</a></p>' +
      '<div class="coin-head" style="margin-top:10px"><h1>' + esc(c.name) + '</h1><span class="pilltag">' + esc(c.symbol) + '</span>' + (c.rank != null ? '<span class="pilltag">Rank #' + c.rank + '</span>' : '') + (c.type ? '<span class="pilltag">' + esc(c.type) + '</span>' : '') + '</div>' +
      '<div class="bigprice" style="margin-top:12px">' + fmtUsd(c.price) + ' <span style="font-size:1rem">' + pctHtml(c.change24h) + '</span></div>' +
      (c.description ? '<p style="color:var(--muted);line-height:1.65;max-width:760px;margin-top:14px">' + esc(c.description) + '</p>' : '') +
      '<div class="panel"><h3>Price \u2014 last 30 days</h3>' + (hist.length >= 2 ? sparkline(hist, 760, 180) : '<p class="hint">History unavailable right now.</p>') + '</div>' +
      '<div class="kv">' +
      kv('Market cap', fmtUsd(c.marketCap)) + kv('24h volume', fmtUsd(c.volume24h)) + kv('Rank', c.rank != null ? '#' + c.rank : '\u2014') +
      kv('1h change', pctText(c.change1h)) + kv('24h change', pctText(c.change24h)) + kv('7d change', pctText(c.change7d)) + kv('30d change', pctText(c.change30d)) +
      kv('Circulating supply', fmtInt(c.circulatingSupply)) + kv('Total supply', fmtInt(c.totalSupply)) + kv('Max supply', c.maxSupply != null ? fmtInt(c.maxSupply) : 'No cap (\u221E)') +
      kv('ATH price', fmtUsd(c.athPrice)) + kv('From ATH', c.percentFromAth != null ? Number(c.percentFromAth).toFixed(1) + '%' : '\u2014') +
      kv('Hash algorithm', c.hashAlgorithm || '\u2014') + kv('Status', c.isActive == null ? '\u2014' : (c.isActive ? 'Active' : 'Inactive')) +
      '</div>' +
      (c.tags && c.tags.length ? '<div style="margin-top:20px">' + c.tags.map((t) => '<span class="pilltag">' + esc(t) + '</span>').join('') + '</div>' : '') +
      '<div class="cta">' + links.map((l) => safeUrl(l[1]) ? '<a class="btn small" href="' + safeUrl(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + ' \u2197</a>' : '').join('') + '<button class="btn small" id="wl-toggle" type="button">' + (inWl ? 'In watchlist \u2713' : 'Add to watchlist') + '</button></div>';
    const btn = $('#wl-toggle');
    if (btn) btn.addEventListener('click', () => { let list = []; try { list = JSON.parse(localStorage.getItem(wlKey) || '[]'); } catch (e) {} if (list.includes(c.id)) { list = list.filter((x) => x !== c.id); btn.textContent = 'Add to watchlist'; } else { list.push(c.id); btn.textContent = 'In watchlist \u2713'; } try { localStorage.setItem(wlKey, JSON.stringify(list)); } catch (e) {} });
  } catch (e) {
    root.innerHTML = '<div class="empty">Could not load \u201C' + esc(id) + '\u201D right now.<br>The id may be invalid (CoinLore IDs are numeric, e.g. <code>90</code>), or live data is temporarily unavailable.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>';
  }
}
loadCoin();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
`, "coin/binance-coin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Binance Coin (BNB) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Binance Coin (BNB) snapshot: price $443.26, 24h -4.47%, market cap $61.70B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/binance-coin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Binance Coin (BNB) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Binance Coin (BNB) snapshot: price $443.26, 24h -4.47%, market cap $61.70B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/binance-coin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Binance Coin (BNB)", "alternateName": "BNB", "description": "Binance Coin (BNB) snapshot: price $443.26, 24h -4.47%, market cap $61.70B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/binance-coin.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Binance Coin <span class="grad">(BNB)</span></h1>
    <p>Binance Coin ranked #5 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>BNB key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$443.26</strong></div><div><span>24h change</span><strong>-4.47%</strong></div><div><span>7d change</span><strong>-5.18%</strong></div><div><span>Market cap</span><strong>$61.70B</strong></div><div><span>24h volume</span><strong>$293.94M</strong></div><div><span>Rank</span><strong>#5</strong></div><div><span>Circulating supply</span><strong>139,186,427</strong></div><div><span>ATH price</span><strong>$1.37K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">exchange-based-tokens</span><span class="pilltag">monetization</span><span class="pilltag">trading-and-investing</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://bnbchain.org/en" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://explorer.bnbchain.org/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=2710">Live BNB page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/bitcoin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bitcoin (BTC) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Bitcoin (BTC) snapshot: price $46.69K, 24h -5.60%, market cap $932.35B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/bitcoin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Bitcoin (BTC) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Bitcoin (BTC) snapshot: price $46.69K, 24h -5.60%, market cap $932.35B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/bitcoin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Bitcoin (BTC)", "alternateName": "BTC", "description": "Bitcoin (BTC) snapshot: price $46.69K, 24h -5.60%, market cap $932.35B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/bitcoin.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Bitcoin <span class="grad">(BTC)</span></h1>
    <p>Bitcoin ranked #1 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>BTC key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$46.69K</strong></div><div><span>24h change</span><strong>-5.60%</strong></div><div><span>7d change</span><strong>-6.51%</strong></div><div><span>Market cap</span><strong>$932.35B</strong></div><div><span>24h volume</span><strong>$14.01B</strong></div><div><span>Rank</span><strong>#1</strong></div><div><span>Circulating supply</span><strong>19,970,852</strong></div><div><span>ATH price</span><strong>$126.02K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">payments</span><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://bitcoin.org/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://blockchain.info/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=90">Live BTC page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/chainlink.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ChainLink (LINK) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="ChainLink (LINK) snapshot: price $7.12, 24h -4.00%, market cap $4.83B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/chainlink.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="ChainLink (LINK) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="ChainLink (LINK) snapshot: price $7.12, 24h -4.00%, market cap $4.83B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/chainlink.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "ChainLink (LINK)", "alternateName": "LINK", "description": "ChainLink (LINK) snapshot: price $7.12, 24h -4.00%, market cap $4.83B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/chainlink.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>ChainLink <span class="grad">(LINK)</span></h1>
    <p>ChainLink ranked #20 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>LINK key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$7.12</strong></div><div><span>24h change</span><strong>-4.00%</strong></div><div><span>7d change</span><strong>-10.47%</strong></div><div><span>Market cap</span><strong>$4.83B</strong></div><div><span>24h volume</span><strong>$130.40M</strong></div><div><span>Rank</span><strong>#20</strong></div><div><span>Circulating supply</span><strong>678,099,970</strong></div><div><span>ATH price</span><strong>$52.76</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">assets-management</span><span class="pilltag">blockchain-service</span><span class="pilltag">cross-chain</span><span class="pilltag">off-chain</span><span class="pilltag">web3</span><span class="pilltag">real-world-assets-rwa</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://chain.link/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0x514910771af9ca656af840dff83e8264ecf986ca" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=2751">Live LINK page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/dai.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Dai (DAI) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Dai (DAI) snapshot: price $1.00, 24h -0.01%, market cap $5.37B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/dai.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Dai (DAI) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Dai (DAI) snapshot: price $1.00, 24h -0.01%, market cap $5.37B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/dai.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Dai (DAI)", "alternateName": "DAI", "description": "Dai (DAI) snapshot: price $1.00, 24h -0.01%, market cap $5.37B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/dai.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Dai <span class="grad">(DAI)</span></h1>
    <p>Dai ranked #18 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>DAI key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.00</strong></div><div><span>24h change</span><strong>-0.01%</strong></div><div><span>7d change</span><strong>+0.01%</strong></div><div><span>Market cap</span><strong>$5.37B</strong></div><div><span>24h volume</span><strong>$11.35M</strong></div><div><span>Rank</span><strong>#18</strong></div><div><span>Circulating supply</span><strong>5,365,382,703</strong></div><div><span>ATH price</span><strong>$1.37</strong></div></div>
      
      <p style="margin-top:14px"><a class="pilltag" href="https://www.makerdao.com/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0x89d24a6b4ccb1b6faa2625fe562bdd9a23260359" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=32417">Live DAI page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/dogecoin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Dogecoin (DOGE) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Dogecoin (DOGE) snapshot: price $0.04, 24h -5.83%, market cap $7.31B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/dogecoin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Dogecoin (DOGE) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Dogecoin (DOGE) snapshot: price $0.04, 24h -5.83%, market cap $7.31B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/dogecoin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Dogecoin (DOGE)", "alternateName": "DOGE", "description": "Dogecoin (DOGE) snapshot: price $0.04, 24h -5.83%, market cap $7.31B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/dogecoin.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Dogecoin <span class="grad">(DOGE)</span></h1>
    <p>Dogecoin ranked #13 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>DOGE key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$0.04</strong></div><div><span>24h change</span><strong>-5.83%</strong></div><div><span>7d change</span><strong>-13.53%</strong></div><div><span>Market cap</span><strong>$7.31B</strong></div><div><span>24h volume</span><strong>$256.07M</strong></div><div><span>Rank</span><strong>#13</strong></div><div><span>Circulating supply</span><strong>168,160,693,127</strong></div><div><span>ATH price</span><strong>$0.73</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">charity</span><span class="pilltag">payments</span><span class="pilltag">meme-tokens</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="http://dogecoin.com/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://blockchair.com/dogecoin" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=2">Live DOGE page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/ethena-usde.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Ethena USDe (USDE) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Ethena USDe (USDE) snapshot: price $1.00, 24h +0.06%, market cap $14.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/ethena-usde.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Ethena USDe (USDE) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Ethena USDe (USDE) snapshot: price $1.00, 24h +0.06%, market cap $14.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/ethena-usde.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Ethena USDe (USDE)", "alternateName": "USDE", "description": "Ethena USDe (USDE) snapshot: price $1.00, 24h +0.06%, market cap $14.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/ethena-usde.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Ethena USDe <span class="grad">(USDE)</span></h1>
    <p>Ethena USDe ranked #11 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>USDE key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.00</strong></div><div><span>24h change</span><strong>+0.06%</strong></div><div><span>7d change</span><strong>-0.00%</strong></div><div><span>Market cap</span><strong>$14.09B</strong></div><div><span>24h volume</span><strong>$10.07M</strong></div><div><span>Rank</span><strong>#11</strong></div><div><span>Circulating supply</span><strong>14,075,952,012</strong></div><div><span>ATH price</span><strong>$1.01</strong></div></div>
      
      <p style="margin-top:14px"><a class="pilltag" href="https://www.ethena.fi/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0x4c9edd5852cd905f086c759e8383e09bff1e68b3" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=158405">Live USDE page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/ethereum.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Ethereum (ETH) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Ethereum (ETH) snapshot: price $1.53K, 24h -4.27%, market cap $187.66B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/ethereum.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Ethereum (ETH) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Ethereum (ETH) snapshot: price $1.53K, 24h -4.27%, market cap $187.66B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/ethereum.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Ethereum (ETH)", "alternateName": "ETH", "description": "Ethereum (ETH) snapshot: price $1.53K, 24h -4.27%, market cap $187.66B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/ethereum.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Ethereum <span class="grad">(ETH)</span></h1>
    <p>Ethereum ranked #2 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>ETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.53K</strong></div><div><span>24h change</span><strong>-4.27%</strong></div><div><span>7d change</span><strong>-3.47%</strong></div><div><span>Market cap</span><strong>$187.66B</strong></div><div><span>24h volume</span><strong>$4.82B</strong></div><div><span>Rank</span><strong>#2</strong></div><div><span>Circulating supply</span><strong>122,374,666</strong></div><div><span>ATH price</span><strong>$4.95K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://www.ethereum.org/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=80">Live ETH page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/hyperliquid.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Hyperliquid (HYPE) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Hyperliquid (HYPE) snapshot: price $69.37, 24h -1.16%, market cap $23.17B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/hyperliquid.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Hyperliquid (HYPE) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Hyperliquid (HYPE) snapshot: price $69.37, 24h -1.16%, market cap $23.17B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/hyperliquid.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Hyperliquid (HYPE)", "alternateName": "HYPE", "description": "Hyperliquid (HYPE) snapshot: price $69.37, 24h -1.16%, market cap $23.17B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/hyperliquid.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Hyperliquid <span class="grad">(HYPE)</span></h1>
    <p>Hyperliquid ranked #9 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>HYPE key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$69.37</strong></div><div><span>24h change</span><strong>-1.16%</strong></div><div><span>7d change</span><strong>-0.72%</strong></div><div><span>Market cap</span><strong>$23.17B</strong></div><div><span>24h volume</span><strong>$431.85M</strong></div><div><span>Rank</span><strong>#9</strong></div><div><span>Circulating supply</span><strong>333,928,180</strong></div><div><span>ATH price</span><strong>$97.94</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">decentralized-exchange</span><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://hyperliquid.xyz/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://app.hyperliquid.xyz/explorer/token/0x0d01dc56dcaaca66ad901c959b4011ec" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=148109">Live HYPE page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/monero.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Monero (XMR) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Monero (XMR) snapshot: price $384.40, 24h -3.31%, market cap $7.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/monero.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Monero (XMR) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Monero (XMR) snapshot: price $384.40, 24h -3.31%, market cap $7.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/monero.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Monero (XMR)", "alternateName": "XMR", "description": "Monero (XMR) snapshot: price $384.40, 24h -3.31%, market cap $7.09B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/monero.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Monero <span class="grad">(XMR)</span></h1>
    <p>Monero ranked #14 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>XMR key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$384.40</strong></div><div><span>24h change</span><strong>-3.31%</strong></div><div><span>7d change</span><strong>-6.43%</strong></div><div><span>Market cap</span><strong>$7.09B</strong></div><div><span>24h volume</span><strong>$31.34M</strong></div><div><span>Rank</span><strong>#14</strong></div><div><span>Circulating supply</span><strong>18,446,744</strong></div><div><span>ATH price</span><strong>$794.68</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://www.getmonero.org/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="http://moneroblocks.info/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=28">Live XMR page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/solana.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Solana (SOL) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Solana (SOL) snapshot: price $57.61, 24h -3.93%, market cap $31.29B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/solana.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Solana (SOL) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Solana (SOL) snapshot: price $57.61, 24h -3.93%, market cap $31.29B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/solana.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Solana (SOL)", "alternateName": "SOL", "description": "Solana (SOL) snapshot: price $57.61, 24h -3.93%, market cap $31.29B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/solana.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Solana <span class="grad">(SOL)</span></h1>
    <p>Solana ranked #7 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>SOL key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$57.61</strong></div><div><span>24h change</span><strong>-3.93%</strong></div><div><span>7d change</span><strong>-6.11%</strong></div><div><span>Market cap</span><strong>$31.29B</strong></div><div><span>24h volume</span><strong>$1.13B</strong></div><div><span>Rank</span><strong>#7</strong></div><div><span>Circulating supply</span><strong>543,155,321</strong></div><div><span>ATH price</span><strong>$294.87</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://solana.com" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://solscan.io/token/So11111111111111111111111111111111111111111" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=48543">Live SOL page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/staked-ether.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Staked Ether (STETH) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Staked Ether (STETH) snapshot: price $1.53K, 24h -4.18%, market cap $13.11B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/staked-ether.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Staked Ether (STETH) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Staked Ether (STETH) snapshot: price $1.53K, 24h -4.18%, market cap $13.11B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/staked-ether.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Staked Ether (STETH)", "alternateName": "STETH", "description": "Staked Ether (STETH) snapshot: price $1.53K, 24h -4.18%, market cap $13.11B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/staked-ether.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Staked Ether <span class="grad">(STETH)</span></h1>
    <p>Staked Ether ranked #12 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>STETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.53K</strong></div><div><span>24h change</span><strong>-4.18%</strong></div><div><span>7d change</span><strong>-3.39%</strong></div><div><span>Market cap</span><strong>$13.11B</strong></div><div><span>24h volume</span><strong>$6.41M</strong></div><div><span>Rank</span><strong>#12</strong></div><div><span>Circulating supply</span><strong>8,551,695</strong></div><div><span>ATH price</span><strong>$4.94K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">liquid-staking</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://www.lido.fi" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0xae7ab96520de3a18e5e111b5eaab095312d7fe84" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=46971">Live STETH page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/tether.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Tether (USDT) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Tether (USDT) snapshot: price $1.00, 24h +0.00%, market cap $173.74B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/tether.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Tether (USDT) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Tether (USDT) snapshot: price $1.00, 24h +0.00%, market cap $173.74B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/tether.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Tether (USDT)", "alternateName": "USDT", "description": "Tether (USDT) snapshot: price $1.00, 24h +0.00%, market cap $173.74B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/tether.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Tether <span class="grad">(USDT)</span></h1>
    <p>Tether ranked #3 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>USDT key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.00</strong></div><div><span>24h change</span><strong>+0.00%</strong></div><div><span>7d change</span><strong>-0.03%</strong></div><div><span>Market cap</span><strong>$173.74B</strong></div><div><span>24h volume</span><strong>$24.34B</strong></div><div><span>Rank</span><strong>#3</strong></div><div><span>Circulating supply</span><strong>173,697,681,399</strong></div><div><span>ATH price</span><strong>$1.29</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">payments</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://tether.to" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0xdac17f958d2ee523a2206206994597c13d831ec7" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=518">Live USDT page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/tron.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>TRON (TRX) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="TRON (TRX) snapshot: price $0.28, 24h -0.42%, market cap $26.97B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/tron.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="TRON (TRX) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="TRON (TRX) snapshot: price $0.28, 24h -0.42%, market cap $26.97B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/tron.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "TRON (TRX)", "alternateName": "TRX", "description": "TRON (TRX) snapshot: price $0.28, 24h -0.42%, market cap $26.97B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/tron.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>TRON <span class="grad">(TRX)</span></h1>
    <p>TRON ranked #8 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>TRX key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$0.28</strong></div><div><span>24h change</span><strong>-0.42%</strong></div><div><span>7d change</span><strong>-0.49%</strong></div><div><span>Market cap</span><strong>$26.97B</strong></div><div><span>24h volume</span><strong>$230.39M</strong></div><div><span>Rank</span><strong>#8</strong></div><div><span>Circulating supply</span><strong>94,666,134,895</strong></div><div><span>ATH price</span><strong>$0.44</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">big-data-and-data-storage</span><span class="pilltag">payments</span><span class="pilltag">media-and-publishing</span><span class="pilltag">events-and-entertainment</span><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://trondao.org/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://tronscan.org/#/token/0/transfers" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=2713">Live TRX page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/usd-coin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>USD Coin (USDC) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="USD Coin (USDC) snapshot: price $1.00, 24h +0.02%, market cap $74.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/usd-coin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="USD Coin (USDC) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="USD Coin (USDC) snapshot: price $1.00, 24h +0.02%, market cap $74.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/usd-coin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "USD Coin (USDC)", "alternateName": "USDC", "description": "USD Coin (USDC) snapshot: price $1.00, 24h +0.02%, market cap $74.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/usd-coin.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>USD Coin <span class="grad">(USDC)</span></h1>
    <p>USD Coin ranked #4 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>USDC key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.00</strong></div><div><span>24h change</span><strong>+0.02%</strong></div><div><span>7d change</span><strong>+0.06%</strong></div><div><span>Market cap</span><strong>$74.07B</strong></div><div><span>24h volume</span><strong>$3.69B</strong></div><div><span>Rank</span><strong>#4</strong></div><div><span>Circulating supply</span><strong>73,979,327,162</strong></div><div><span>ATH price</span><strong>$1.09</strong></div></div>
      
      <p style="margin-top:14px"><a class="pilltag" href="https://www.circle.com/en/usdc" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=33285">Live USDC page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/weth.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>WETH (WETH) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="WETH (WETH) snapshot: price $1.56K, 24h -0.68%, market cap $5.25B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/weth.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="WETH (WETH) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="WETH (WETH) snapshot: price $1.56K, 24h -0.68%, market cap $5.25B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/weth.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "WETH (WETH)", "alternateName": "WETH", "description": "WETH (WETH) snapshot: price $1.56K, 24h -0.68%, market cap $5.25B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/weth.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>WETH <span class="grad">(WETH)</span></h1>
    <p>WETH ranked #19 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>WETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.56K</strong></div><div><span>24h change</span><strong>-0.68%</strong></div><div><span>7d change</span><strong>-1.35%</strong></div><div><span>Market cap</span><strong>$5.25B</strong></div><div><span>24h volume</span><strong>$38.97M</strong></div><div><span>Rank</span><strong>#19</strong></div><div><span>Circulating supply</span><strong>3,375,318</strong></div><div><span>ATH price</span><strong>$11.33K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">depin</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://weth.io/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=32610">Live WETH page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/wrapped-beacon-eth.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Wrapped Beacon ETH (WBETH) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Wrapped Beacon ETH (WBETH) snapshot: price $1.71K, 24h -4.23%, market cap $5.58B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/wrapped-beacon-eth.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Wrapped Beacon ETH (WBETH) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Wrapped Beacon ETH (WBETH) snapshot: price $1.71K, 24h -4.23%, market cap $5.58B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/wrapped-beacon-eth.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Wrapped Beacon ETH (WBETH)", "alternateName": "WBETH", "description": "Wrapped Beacon ETH (WBETH) snapshot: price $1.71K, 24h -4.23%, market cap $5.58B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/wrapped-beacon-eth.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Wrapped Beacon ETH <span class="grad">(WBETH)</span></h1>
    <p>Wrapped Beacon ETH ranked #17 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>WBETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.71K</strong></div><div><span>24h change</span><strong>-4.23%</strong></div><div><span>7d change</span><strong>-3.37%</strong></div><div><span>Market cap</span><strong>$5.58B</strong></div><div><span>24h volume</span><strong>$2.53M</strong></div><div><span>Rank</span><strong>#17</strong></div><div><span>Circulating supply</span><strong>3,264,194</strong></div><div><span>ATH price</span><strong>$5.33K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">liquid-staking</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://www.binance.com/en/wbeth" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0xa2E3356610840701BDf5611a53974510Ae27E2e1" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=96901">Live WBETH page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/wrapped-bitcoin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Wrapped Bitcoin (WBTC) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Wrapped Bitcoin (WBTC) snapshot: price $46.17K, 24h -5.23%, market cap $5.88B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/wrapped-bitcoin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Wrapped Bitcoin (WBTC) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Wrapped Bitcoin (WBTC) snapshot: price $46.17K, 24h -5.23%, market cap $5.88B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/wrapped-bitcoin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Wrapped Bitcoin (WBTC)", "alternateName": "WBTC", "description": "Wrapped Bitcoin (WBTC) snapshot: price $46.17K, 24h -5.23%, market cap $5.88B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/wrapped-bitcoin.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Wrapped Bitcoin <span class="grad">(WBTC)</span></h1>
    <p>Wrapped Bitcoin ranked #16 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>WBTC key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$46.17K</strong></div><div><span>24h change</span><strong>-5.23%</strong></div><div><span>7d change</span><strong>-5.49%</strong></div><div><span>Market cap</span><strong>$5.88B</strong></div><div><span>24h volume</span><strong>$34.15M</strong></div><div><span>Rank</span><strong>#16</strong></div><div><span>Circulating supply</span><strong>127,405</strong></div><div><span>ATH price</span><strong>$125.86K</strong></div></div>
      
      <p style="margin-top:14px"><a class="pilltag" href="https://wbtc.network" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0x2260fac5e5542a773aa44fbcfedf7c193bc2c599" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=33422">Live WBTC page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/wrapped-steth.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Wrapped stETH (WSTETH) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Wrapped stETH (WSTETH) snapshot: price $1.92K, 24h -4.22%, market cap $6.02B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/wrapped-steth.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Wrapped stETH (WSTETH) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Wrapped stETH (WSTETH) snapshot: price $1.92K, 24h -4.22%, market cap $6.02B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/wrapped-steth.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Wrapped stETH (WSTETH)", "alternateName": "WSTETH", "description": "Wrapped stETH (WSTETH) snapshot: price $1.92K, 24h -4.22%, market cap $6.02B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/wrapped-steth.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Wrapped stETH <span class="grad">(WSTETH)</span></h1>
    <p>Wrapped stETH ranked #15 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>WSTETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$1.92K</strong></div><div><span>24h change</span><strong>-4.22%</strong></div><div><span>7d change</span><strong>-3.41%</strong></div><div><span>Market cap</span><strong>$6.02B</strong></div><div><span>24h volume</span><strong>$5.96M</strong></div><div><span>Rank</span><strong>#15</strong></div><div><span>Circulating supply</span><strong>3,135,632</strong></div><div><span>ATH price</span><strong>$9.45K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">liquid-staking</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://lido.fi/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://etherscan.io/token/0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=65945">Live WSTETH page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/xrp.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>XRP (XRP) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="XRP (XRP) snapshot: price $0.72, 24h -2.71%, market cap $43.14B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/xrp.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="XRP (XRP) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="XRP (XRP) snapshot: price $0.72, 24h -2.71%, market cap $43.14B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/xrp.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "XRP (XRP)", "alternateName": "XRP", "description": "XRP (XRP) snapshot: price $0.72, 24h -2.71%, market cap $43.14B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/xrp.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>XRP <span class="grad">(XRP)</span></h1>
    <p>XRP ranked #6 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>XRP key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$0.72</strong></div><div><span>24h change</span><strong>-2.71%</strong></div><div><span>7d change</span><strong>-11.78%</strong></div><div><span>Market cap</span><strong>$43.14B</strong></div><div><span>24h volume</span><strong>$618.63M</strong></div><div><span>Rank</span><strong>#6</strong></div><div><span>Circulating supply</span><strong>59,777,241,479</strong></div><div><span>ATH price</span><strong>$3.84</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">finance-banking</span><span class="pilltag">payments</span><span class="pilltag">scalable</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://xrpl.org/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://livenet.xrpl.org/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=58">Live XRP page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coin/zcash.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Zcash (ZEC) price, market cap and stats \u2014 ChainPulse</title>
<meta name="description" content="Zcash (ZEC) snapshot: price $990.10, 24h -1.82%, market cap $16.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/coin/zcash.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Zcash (ZEC) price, market cap and stats \u2014 ChainPulse">
<meta property="og:description" content="Zcash (ZEC) snapshot: price $990.10, 24h -1.82%, market cap $16.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/coin/zcash.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "FinancialProduct", "name": "Zcash (ZEC)", "alternateName": "ZEC", "description": "Zcash (ZEC) snapshot: price $990.10, 24h -1.82%, market cap $16.07B. Snapshot 2027-01-02 00:38 UTC. Live data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/coin/zcash.html", "provider": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>Zcash <span class="grad">(ZEC)</span></h1>
    <p>Zcash ranked #10 by market cap at snapshot time. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>ZEC key stats (snapshot)</h3>
      <div class="kv"><div><span>Price</span><strong>$990.10</strong></div><div><span>24h change</span><strong>-1.82%</strong></div><div><span>7d change</span><strong>+21.94%</strong></div><div><span>Market cap</span><strong>$16.07B</strong></div><div><span>24h volume</span><strong>$693.79M</strong></div><div><span>Rank</span><strong>#10</strong></div><div><span>Circulating supply</span><strong>16,226,349</strong></div><div><span>ATH price</span><strong>$5.94K</strong></div></div>
      <p style="margin-top:12px"><span class="pilltag">layer-1</span></p>
      <p style="margin-top:14px"><a class="pilltag" href="https://z.cash/" target="_blank" rel="noopener">Website</a><a class="pilltag" href="https://zcashblockexplorer.com/" target="_blank" rel="noopener">Explorer</a></p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id=134">Live ZEC page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "coins.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Coins \u2014 ChainPulse</title>
<meta name="description" content="Top 100 cryptocurrencies by market cap with live prices, 24h and 7d changes. Search coins and open detail pages with 30-day history.">
<link rel="canonical" href="https://chainpulseee.lol/coins.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Coin catalog</p>
    <h1>Top coins by market cap</h1>
    <p>Live prices, 24h and 7d changes from CoinLore. Search by name or symbol, page through the top 100, and click any coin for its detail page with supply and market data.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <form id="coins-search-form">
      <div class="row">
        <input id="coins-q" type="search" placeholder="Search coins: bitcoin, eth, solana\u2026" aria-label="Search coins">
        <button class="btn primary small" type="submit">Search</button>
        <button class="btn small" id="coins-clear" type="button">Clear</button>
      </div>
    </form>
    <div class="tblwrap" style="margin-top:14px"><table>
      <thead><tr><th class="num">#</th><th>Coin</th><th class="num">Price</th><th class="num">24h</th><th class="num">7d</th><th class="num">Market cap</th></tr></thead>
      <tbody id="coins-body"><tr><td colspan="6" class="muted">Loading live prices\u2026</td></tr></tbody>
    </table></div>
    <div class="row" style="margin-top:14px">
      <button class="btn small" id="prev-page" type="button">\u2190 Previous</button>
      <span class="muted" id="page-info" style="font-size:0.9rem">Loading\u2026</span>
      <button class="btn small" id="next-page" type="button">Next \u2192</button>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/coins.js" defer><\/script>
</body>
</html>
`, "coins.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
let page = 1, size = 25, q = '';
const body = $('#coins-body'), info = $('#page-info'), prev = $('#prev-page'), next = $('#next-page');
function rowCoin(c) { return '<tr><td class="num">' + (c.rank != null ? c.rank : '\u2014') + '</td><td><span class="coin-name"><a href="/coin.html?id=' + encodeURIComponent(c.id || '') + '">' + esc(c.name) + '</a><span class="sym">' + esc(c.symbol) + '</span></span></td><td class="num">' + fmtUsd(c.price) + '</td><td class="num">' + pctHtml(c.change24h) + '</td><td class="num">' + pctHtml(c.change7d) + '</td><td class="num">' + fmtUsd(c.marketCap) + '</td></tr>'; }
async function loadCoins() {
  body.innerHTML = '<tr><td colspan="6" class="muted">Loading live prices\u2026</td></tr>';
  try {
    const url = q ? '/api/coins?q=' + encodeURIComponent(q) : '/api/coins?page=' + page + '&size=' + size;
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    if (q) {
      const rows = d.results || d.coins || [];
      body.innerHTML = rows.length ? rows.map((r) => '<tr><td class="num">' + (r.rank != null ? r.rank : '\u2014') + '</td><td><span class="coin-name"><a href="/coin.html?id=' + encodeURIComponent(r.id || '') + '">' + esc(r.name) + '</a><span class="sym">' + esc(r.symbol) + '</span></span></td><td colspan="4" class="muted">Open detail for live price</td></tr>').join('') : '<tr><td colspan="6" class="muted">No coins match that search. Try \u201Cbitcoin\u201D or \u201Ceth\u201D.</td></tr>';
      info.textContent = 'Search results'; prev.hidden = true; next.hidden = true; return;
    }
    prev.hidden = false; next.hidden = false;
    body.innerHTML = (d.coins || []).map(rowCoin).join('') || '<tr><td colspan="6" class="muted">No data right now.</td></tr>';
    info.textContent = 'Page ' + d.page + ' of ' + d.pages + ' \xB7 top ' + d.total + ' coins';
    prev.disabled = d.page <= 1; next.disabled = d.page >= d.pages;
  } catch (e) {
    body.innerHTML = '<tr><td colspan="6" class="muted">Live data is temporarily unavailable \u2014 please refresh in a moment.</td></tr>';
  }
}
$('#coins-search-form').addEventListener('submit', (ev) => { ev.preventDefault(); q = $('#coins-q').value.trim(); page = 1; loadCoins(); });
$('#coins-clear').addEventListener('click', () => { q = ''; $('#coins-q').value = ''; page = 1; loadCoins(); });
prev.addEventListener('click', () => { if (page > 1) { page -= 1; loadCoins(); } });
next.addEventListener('click', () => { page += 1; loadCoins(); });
loadCoins();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
`, "defi.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>DeFi \u2014 ChainPulse</title>
<meta name="description" content="DeFi protocol leaderboard by TVL, TVL by category, chains ranked by locked value, and protocol pages with TVL history.">
<link rel="canonical" href="https://chainpulseee.lol/defi.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi leaderboard</p>
    <h1>Where the money is locked</h1>
    <p>Protocols ranked by total value locked (TVL), TVL by category, and chains by locked value \u2014 live from DefiLlama. Open any protocol for its TVL history and chain breakdown.</p>
  </section>
  <section id="protocol-detail-sec" class="section" style="margin-top:24px" hidden>
    <div class="panel" id="protocol-detail" style="margin-top:0"><p class="hint">Loading protocol\u2026</p></div>
  </section>
  <section class="section" style="margin-top:24px">
    <form id="protocol-form"><div class="row"><input id="protocol-q" type="text" placeholder="Protocol slug, e.g. lido, aave-v3, uniswap\u2026" aria-label="Protocol slug"><button class="btn primary small" type="submit">Open protocol</button></div></form>
  </section>
  <section class="section">
    <h2>TVL by category</h2>
    <p class="sub">Total locked value grouped by category (lending, liquid staking, dexes, \u2026).</p>
    <div class="panel" style="margin-top:0"><div id="defi-categories"><p class="hint">Loading\u2026</p></div></div>
  </section>
  <section class="section">
    <div class="grid two">
      <div><h2>Top protocols by TVL</h2><p class="sub">Click a protocol for history.</p><div class="panel" style="margin-top:0"><div id="top-protocols"><p class="hint">Loading\u2026</p></div></div></div>
      <div><h2>Top chains by TVL</h2><p class="sub">Where locked value sits today.</p><div class="panel" style="margin-top:0"><div id="top-chains"><p class="hint">Loading\u2026</p></div></div></div>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/defi.js" defer><\/script>
</body>
</html>
`, "defi.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="TVL chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
function barRows(items, labelKey, valueKey, fmt) { const rows = (items || []).filter((i) => i && Number.isFinite(i[valueKey])); if (!rows.length) return '<p class="hint">No data right now.</p>'; const max = Math.max.apply(null, rows.map((r) => r[valueKey])) || 1; return rows.map((r) => '<div class="bar-row"><span class="bl">' + esc(r[labelKey]) + '</span><div class="bar"><i style="width:' + ((r[valueKey] / max) * 100).toFixed(1) + '%"></i></div><span class="bv">' + fmt(r[valueKey]) + '</span></div>').join(''); }
async function loadDefi() {
  try {
    const res = await fetch('/api/defi?limit=100', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const cats = $('#defi-categories');
    if (cats) cats.innerHTML = barRows(d.categories || [], 'category', 'tvl', fmtUsd);
    const protos = $('#top-protocols');
    if (protos) protos.innerHTML = (d.protocols || []).length ? d.protocols.map((p) => '<div class="item"><span class="lbl"><a href="/defi.html?protocol=' + encodeURIComponent(p.slug || '') + '">' + esc(p.name) + '</a></span><span class="pts">' + fmtUsd(p.tvl) + ' \xB7 ' + pctHtml(p.change1d) + '</span><span class="dtl">' + esc(p.category || '') + ' \xB7 ' + (p.chains || 0) + ' chains \xB7 7d ' + pctHtml(p.change7d) + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
    const chains = $('#top-chains');
    if (chains) chains.innerHTML = (d.chains || []).length ? d.chains.map((c) => '<div class="item"><span class="lbl">' + esc(c.name) + '</span><span class="pts">' + fmtUsd(c.tvl) + '</span><span class="dtl">Native token: ' + esc(c.tokenSymbol || '\u2014') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  } catch (e) {
    ['defi-categories', 'top-protocols', 'top-chains'].forEach((id2) => { const el = document.getElementById(id2); if (el) el.innerHTML = '<p class="hint">Live DeFi data is temporarily unavailable \u2014 please refresh in a moment.</p>'; });
  }
}
async function renderProtocol(slug) {
  const sec = $('#protocol-detail-sec'), box = $('#protocol-detail');
  if (!sec || !box) return;
  sec.hidden = false; box.innerHTML = '<p class="hint">Loading protocol\u2026</p>';
  try {
    const res = await fetch('/api/protocol?slug=' + encodeURIComponent(slug), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const p = await res.json();
    box.innerHTML =
      '<h2 style="margin-bottom:4px">' + esc(p.name || slug) + '</h2>' +
      '<span class="pilltag">' + esc(p.category || 'DeFi') + '</span>' +
      '<div class="bigprice" style="margin-top:10px">' + fmtUsd(p.tvl) + ' <span style="font-size:1rem">' + pctHtml(p.change1d) + ' <span class="muted">24h</span> \xB7 7d ' + pctHtml(p.change7d) + '</span></div>' +
      (p.description ? '<p style="color:var(--muted);line-height:1.65;margin-top:12px;max-width:760px">' + esc(p.description) + '</p>' : '') +
      '<div class="panel" style="margin-top:18px"><h3>TVL history</h3>' + sparkline((p.series || []).map((s) => s.tvl), 760, 180) + '</div>' +
      '<h3 style="margin-top:22px">TVL by chain</h3>' + barRows(p.chains || [], 'chain', 'tvl', fmtUsd) +
      (safeUrl(p.url) ? '<div class="cta"><a class="btn small" href="' + safeUrl(p.url) + '" target="_blank" rel="noopener">Protocol website \u2197</a></div>' : '');
  } catch (e) {
    box.innerHTML = '<p class="hint">Could not load protocol \u201C' + esc(slug) + '\u201D. Check the slug (for example <code>lido</code> or <code>aave-v3</code>) or try again in a moment.</p>';
  }
}
$('#protocol-form').addEventListener('submit', (ev) => { ev.preventDefault(); const v = $('#protocol-q').value.trim().toLowerCase(); if (v) location.href = '/defi.html?protocol=' + encodeURIComponent(v); });
const slugParam = new URLSearchParams(location.search).get('protocol');
if (slugParam) renderProtocol(slugParam);
loadDefi();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
`, "defi/aave-v3.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Aave V3 TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Aave V3 snapshot: TVL $12.32B, 1d -5.13%, 7d -5.82%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/aave-v3.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Aave V3 TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Aave V3 snapshot: TVL $12.32B, 1d -5.13%, 7d -5.82%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/aave-v3.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Aave V3 TVL snapshot", "description": "Aave V3 snapshot: TVL $12.32B, 1d -5.13%, 7d -5.82%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/aave-v3.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/aave-v3", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Aave V3 <span class="grad">TVL</span></h1>
    <p>Aave V3 ranked #4 by TVL at snapshot time in the Lending category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Aave V3 key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>AAVE</strong></div><div><span>TVL</span><strong>$12.32B</strong></div><div><span>1d change</span><strong>-5.13%</strong></div><div><span>7d change</span><strong>-5.82%</strong></div><div><span>Category</span><strong>Lending</strong></div><div><span>Chains</span><strong>21</strong></div><div><span>Snapshot rank</span><strong>#4</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Earn interest, borrow assets, and build applications</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=aave-v3">Live Aave V3 page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/binance-bitcoin.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Binance Bitcoin TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Binance Bitcoin snapshot: TVL $3.23B, 1d -4.53%, 7d -5.14%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/binance-bitcoin.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Binance Bitcoin TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Binance Bitcoin snapshot: TVL $3.23B, 1d -4.53%, 7d -5.14%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/binance-bitcoin.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Binance Bitcoin TVL snapshot", "description": "Binance Bitcoin snapshot: TVL $3.23B, 1d -4.53%, 7d -5.14%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/binance-bitcoin.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/binance-bitcoin", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Binance Bitcoin <span class="grad">TVL</span></h1>
    <p>Binance Bitcoin ranked #20 by TVL at snapshot time in the Bridge category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Binance Bitcoin key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$3.23B</strong></div><div><span>1d change</span><strong>-4.53%</strong></div><div><span>7d change</span><strong>-5.14%</strong></div><div><span>Category</span><strong>Bridge</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#20</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Binance Bridge pegged BTC token</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=binance-bitcoin">Live Binance Bitcoin page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/binance-cex.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Binance CEX TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Binance CEX snapshot: TVL $97.68B, 1d -1.82%, 7d -3.01%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/binance-cex.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Binance CEX TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Binance CEX snapshot: TVL $97.68B, 1d -1.82%, 7d -3.01%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/binance-cex.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Binance CEX TVL snapshot", "description": "Binance CEX snapshot: TVL $97.68B, 1d -1.82%, 7d -3.01%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/binance-cex.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/binance-cex", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Binance CEX <span class="grad">TVL</span></h1>
    <p>Binance CEX ranked #1 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Binance CEX key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>BNB</strong></div><div><span>TVL</span><strong>$97.68B</strong></div><div><span>1d change</span><strong>-1.82%</strong></div><div><span>7d change</span><strong>-3.01%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>46</strong></div><div><span>Snapshot rank</span><strong>#1</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Binance is a cryptocurrency exchange which is the largest exchange in the world in terms of daily trading volume of cryptocurrencies</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=binance-cex">Live Binance CEX page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/binance-staked-eth.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Binance staked ETH TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Binance staked ETH snapshot: TVL $6.01B, 1d -3.27%, 7d -3.00%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/binance-staked-eth.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Binance staked ETH TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Binance staked ETH snapshot: TVL $6.01B, 1d -3.27%, 7d -3.00%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/binance-staked-eth.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Binance staked ETH TVL snapshot", "description": "Binance staked ETH snapshot: TVL $6.01B, 1d -3.27%, 7d -3.00%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/binance-staked-eth.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/binance-staked-eth", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Binance staked ETH <span class="grad">TVL</span></h1>
    <p>Binance staked ETH ranked #11 by TVL at snapshot time in the Liquid Staking category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Binance staked ETH key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$6.01B</strong></div><div><span>1d change</span><strong>-3.27%</strong></div><div><span>7d change</span><strong>-3.00%</strong></div><div><span>Category</span><strong>Liquid Staking</strong></div><div><span>Chains</span><strong>2</strong></div><div><span>Snapshot rank</span><strong>#11</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">A token created by depositing BETH into the BETH wrapper. Each WBETH represents 1 BETH (1:1 to staked ETH) plus all of its accrued ETH2.0 staking rewards</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=binance-staked-eth">Live Binance staked ETH page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/bitfinex.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bitfinex TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Bitfinex snapshot: TVL $9.62B, 1d -3.75%, 7d -4.14%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/bitfinex.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Bitfinex TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Bitfinex snapshot: TVL $9.62B, 1d -3.75%, 7d -4.14%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/bitfinex.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Bitfinex TVL snapshot", "description": "Bitfinex snapshot: TVL $9.62B, 1d -3.75%, 7d -4.14%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/bitfinex.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/bitfinex", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Bitfinex <span class="grad">TVL</span></h1>
    <p>Bitfinex ranked #7 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Bitfinex key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$9.62B</strong></div><div><span>1d change</span><strong>-3.75%</strong></div><div><span>7d change</span><strong>-4.14%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>24</strong></div><div><span>Snapshot rank</span><strong>#7</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Bitfinex facilitates a graphical trading experience with advanced charting functionality that allows traders to visualise orders, positions and price alerts</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=bitfinex">Live Bitfinex page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/bitget.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bitget TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Bitget snapshot: TVL $4.47B, 1d -1.78%, 7d -5.90%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/bitget.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Bitget TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Bitget snapshot: TVL $4.47B, 1d -1.78%, 7d -5.90%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/bitget.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Bitget TVL snapshot", "description": "Bitget snapshot: TVL $4.47B, 1d -1.78%, 7d -5.90%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/bitget.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/bitget", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Bitget <span class="grad">TVL</span></h1>
    <p>Bitget ranked #18 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Bitget key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$4.47B</strong></div><div><span>1d change</span><strong>-1.78%</strong></div><div><span>7d change</span><strong>-5.90%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>85</strong></div><div><span>Snapshot rank</span><strong>#18</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Bitget is the leading crypto exchange platform for crypto derivatives trading.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=bitget">Live Bitget page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/bybit.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bybit TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Bybit snapshot: TVL $11.88B, 1d -1.93%, 7d -7.00%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/bybit.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Bybit TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Bybit snapshot: TVL $11.88B, 1d -1.93%, 7d -7.00%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/bybit.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Bybit TVL snapshot", "description": "Bybit snapshot: TVL $11.88B, 1d -1.93%, 7d -7.00%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/bybit.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/bybit", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Bybit <span class="grad">TVL</span></h1>
    <p>Bybit ranked #5 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Bybit key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$11.88B</strong></div><div><span>1d change</span><strong>-1.93%</strong></div><div><span>7d change</span><strong>-7.00%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>43</strong></div><div><span>Snapshot rank</span><strong>#5</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Crypto trading experience elevated. Buy, sell, trade BTC, altcoins &amp; NFTs. Get access to the spot and futures market or stake your coins securely.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=bybit">Live Bybit page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/coinbase-bridge.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Coinbase Bridge TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Coinbase Bridge snapshot: TVL $5.02B, 1d -4.79%, 7d -9.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/coinbase-bridge.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Coinbase Bridge TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Coinbase Bridge snapshot: TVL $5.02B, 1d -4.79%, 7d -9.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/coinbase-bridge.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Coinbase Bridge TVL snapshot", "description": "Coinbase Bridge snapshot: TVL $5.02B, 1d -4.79%, 7d -9.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/coinbase-bridge.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/coinbase-bridge", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Coinbase Bridge <span class="grad">TVL</span></h1>
    <p>Coinbase Bridge ranked #15 by TVL at snapshot time in the Bridge category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Coinbase Bridge key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$5.02B</strong></div><div><span>1d change</span><strong>-4.79%</strong></div><div><span>7d change</span><strong>-9.40%</strong></div><div><span>Category</span><strong>Bridge</strong></div><div><span>Chains</span><strong>5</strong></div><div><span>Snapshot rank</span><strong>#15</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Wrapped tokens backed 1:1 by assets held by Coinbase.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=coinbase-bridge">Live Coinbase Bridge page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/eigencloud.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>EigenCloud TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="EigenCloud snapshot: TVL $3.26B, 1d -3.13%, 7d -2.94%, category Restaking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/eigencloud.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="EigenCloud TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="EigenCloud snapshot: TVL $3.26B, 1d -3.13%, 7d -2.94%, category Restaking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/eigencloud.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "EigenCloud TVL snapshot", "description": "EigenCloud snapshot: TVL $3.26B, 1d -3.13%, 7d -2.94%, category Restaking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/eigencloud.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/eigencloud", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>EigenCloud <span class="grad">TVL</span></h1>
    <p>EigenCloud ranked #19 by TVL at snapshot time in the Restaking category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>EigenCloud key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>EIGEN</strong></div><div><span>TVL</span><strong>$3.26B</strong></div><div><span>1d change</span><strong>-3.13%</strong></div><div><span>7d change</span><strong>-2.94%</strong></div><div><span>Category</span><strong>Restaking</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#19</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Eigen Labs is an AI research lab building tools for human and agent coordination that preserve and maximize individual agency in the PostAGI era</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=eigencloud">Live EigenCloud page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/ethena-usde.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Ethena USDe TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Ethena USDe snapshot: TVL $5.07B, 1d -0.15%, 7d +0.15%, category Basis Trading. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/ethena-usde.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Ethena USDe TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Ethena USDe snapshot: TVL $5.07B, 1d -0.15%, 7d +0.15%, category Basis Trading. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/ethena-usde.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Ethena USDe TVL snapshot", "description": "Ethena USDe snapshot: TVL $5.07B, 1d -0.15%, 7d +0.15%, category Basis Trading. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/ethena-usde.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/ethena-usde", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Ethena USDe <span class="grad">TVL</span></h1>
    <p>Ethena USDe ranked #14 by TVL at snapshot time in the Basis Trading category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Ethena USDe key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>ENA</strong></div><div><span>TVL</span><strong>$5.07B</strong></div><div><span>1d change</span><strong>-0.15%</strong></div><div><span>7d change</span><strong>+0.15%</strong></div><div><span>Category</span><strong>Basis Trading</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#14</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Ethena is a synthetic dollar protocol built on Ethereum</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=ethena-usde">Live Ethena USDe page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/gate.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Gate TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Gate snapshot: TVL $4.55B, 1d -1.29%, 7d -5.25%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/gate.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Gate TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Gate snapshot: TVL $4.55B, 1d -1.29%, 7d -5.25%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/gate.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Gate TVL snapshot", "description": "Gate snapshot: TVL $4.55B, 1d -1.29%, 7d -5.25%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/gate.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/gate", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Gate <span class="grad">TVL</span></h1>
    <p>Gate ranked #16 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Gate key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>GT</strong></div><div><span>TVL</span><strong>$4.55B</strong></div><div><span>1d change</span><strong>-1.29%</strong></div><div><span>7d change</span><strong>-5.25%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>176</strong></div><div><span>Snapshot rank</span><strong>#16</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Established in 2013, Gate is a cryptocurrency exchange serving over 63 million+ global users. The platform supports spot trading, futures trading, margin trading, and wealth management products for more than 5,500+ digital assets and 12,800+ stock assets, using zero-knowledge technology to ensure transparency and verifiability of user assets. Various Gate entities have obtained or completed regulatory registrations, licences, authorizations, or approvals across various jurisdictions</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=gate">Live Gate page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/hyperliquid-bridge.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Hyperliquid Bridge TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Hyperliquid Bridge snapshot: TVL $5.41B, 1d -0.17%, 7d -1.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/hyperliquid-bridge.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Hyperliquid Bridge TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Hyperliquid Bridge snapshot: TVL $5.41B, 1d -0.17%, 7d -1.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/hyperliquid-bridge.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Hyperliquid Bridge TVL snapshot", "description": "Hyperliquid Bridge snapshot: TVL $5.41B, 1d -0.17%, 7d -1.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/hyperliquid-bridge.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/hyperliquid-bridge", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Hyperliquid Bridge <span class="grad">TVL</span></h1>
    <p>Hyperliquid Bridge ranked #13 by TVL at snapshot time in the Bridge category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Hyperliquid Bridge key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>HYPE</strong></div><div><span>TVL</span><strong>$5.41B</strong></div><div><span>1d change</span><strong>-0.17%</strong></div><div><span>7d change</span><strong>-1.36%</strong></div><div><span>Category</span><strong>Bridge</strong></div><div><span>Chains</span><strong>2</strong></div><div><span>Snapshot rank</span><strong>#13</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Hyperliquid is a Layer 1 blockchain best known for perpetual futures and spot trading. Native USDC is minted on Hyperliquid via CCTP, and USDC is bridged from Arbitrum.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=hyperliquid-bridge">Live Hyperliquid Bridge page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/layerzero-v2.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>LayerZero V2 TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="LayerZero V2 snapshot: TVL $6.87B, 1d -1.28%, 7d -3.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/layerzero-v2.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="LayerZero V2 TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="LayerZero V2 snapshot: TVL $6.87B, 1d -1.28%, 7d -3.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/layerzero-v2.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "LayerZero V2 TVL snapshot", "description": "LayerZero V2 snapshot: TVL $6.87B, 1d -1.28%, 7d -3.36%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/layerzero-v2.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/layerzero-v2", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>LayerZero V2 <span class="grad">TVL</span></h1>
    <p>LayerZero V2 ranked #10 by TVL at snapshot time in the Bridge category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>LayerZero V2 key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>ZRO</strong></div><div><span>TVL</span><strong>$6.87B</strong></div><div><span>1d change</span><strong>-1.28%</strong></div><div><span>7d change</span><strong>-3.36%</strong></div><div><span>Category</span><strong>Bridge</strong></div><div><span>Chains</span><strong>91</strong></div><div><span>Snapshot rank</span><strong>#10</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">LayerZero is a technology that enables applications to move data across blockchains, uniquely supporting censorship-resistant messages and permissionless development through immutable smart contracts.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=layerzero-v2">Live LayerZero V2 page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/lido-liquid-staking.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Lido Liquid Staking TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Lido Liquid Staking snapshot: TVL $14.89B, 1d -3.72%, 7d -2.86%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/lido-liquid-staking.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Lido Liquid Staking TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Lido Liquid Staking snapshot: TVL $14.89B, 1d -3.72%, 7d -2.86%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/lido-liquid-staking.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Lido Liquid Staking TVL snapshot", "description": "Lido Liquid Staking snapshot: TVL $14.89B, 1d -3.72%, 7d -2.86%, category Liquid Staking. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/lido-liquid-staking.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/lido-liquid-staking", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Lido Liquid Staking <span class="grad">TVL</span></h1>
    <p>Lido Liquid Staking ranked #3 by TVL at snapshot time in the Liquid Staking category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Lido Liquid Staking key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>LDO</strong></div><div><span>TVL</span><strong>$14.89B</strong></div><div><span>1d change</span><strong>-3.72%</strong></div><div><span>7d change</span><strong>-2.86%</strong></div><div><span>Category</span><strong>Liquid Staking</strong></div><div><span>Chains</span><strong>5</strong></div><div><span>Snapshot rank</span><strong>#3</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Liquid staking for Ethereum and Polygon. Daily staking rewards, no lock ups.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=lido-liquid-staking">Live Lido Liquid Staking page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/morpho-blue.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Morpho Blue TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Morpho Blue snapshot: TVL $8.73B, 1d -2.26%, 7d -1.54%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/morpho-blue.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Morpho Blue TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Morpho Blue snapshot: TVL $8.73B, 1d -2.26%, 7d -1.54%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/morpho-blue.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Morpho Blue TVL snapshot", "description": "Morpho Blue snapshot: TVL $8.73B, 1d -2.26%, 7d -1.54%, category Lending. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/morpho-blue.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/morpho-blue", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Morpho Blue <span class="grad">TVL</span></h1>
    <p>Morpho Blue ranked #8 by TVL at snapshot time in the Lending category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Morpho Blue key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>MORPHO</strong></div><div><span>TVL</span><strong>$8.73B</strong></div><div><span>1d change</span><strong>-2.26%</strong></div><div><span>7d change</span><strong>-1.54%</strong></div><div><span>Category</span><strong>Lending</strong></div><div><span>Chains</span><strong>46</strong></div><div><span>Snapshot rank</span><strong>#8</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Morpho Blue is a trustless and efficient lending primitive with permissionless market creation</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=morpho-blue">Live Morpho Blue page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/okx.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>OKX TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="OKX snapshot: TVL $24.14B, 1d -2.09%, 7d -4.42%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/okx.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="OKX TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="OKX snapshot: TVL $24.14B, 1d -2.09%, 7d -4.42%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/okx.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "OKX TVL snapshot", "description": "OKX snapshot: TVL $24.14B, 1d -2.09%, 7d -4.42%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/okx.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/okx", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>OKX <span class="grad">TVL</span></h1>
    <p>OKX ranked #2 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>OKX key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>OKB</strong></div><div><span>TVL</span><strong>$24.14B</strong></div><div><span>1d change</span><strong>-2.09%</strong></div><div><span>7d change</span><strong>-4.42%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>28</strong></div><div><span>Snapshot rank</span><strong>#2</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">OKX, formerly known as OKEx, is a Seychelles-based cryptocurrency exchange and derivatives exchange that provides a platform for trading various instruments such as spot and derivative</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=okx">Live OKX page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/robinhood.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Robinhood TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Robinhood snapshot: TVL $9.95B, 1d -3.80%, 7d -5.29%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/robinhood.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Robinhood TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Robinhood snapshot: TVL $9.95B, 1d -3.80%, 7d -5.29%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/robinhood.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Robinhood TVL snapshot", "description": "Robinhood snapshot: TVL $9.95B, 1d -3.80%, 7d -5.29%, category CEX. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/robinhood.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/robinhood", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Robinhood <span class="grad">TVL</span></h1>
    <p>Robinhood ranked #6 by TVL at snapshot time in the CEX category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Robinhood key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$9.95B</strong></div><div><span>1d change</span><strong>-3.80%</strong></div><div><span>7d change</span><strong>-5.29%</strong></div><div><span>Category</span><strong>CEX</strong></div><div><span>Chains</span><strong>9</strong></div><div><span>Snapshot rank</span><strong>#6</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Democratizing finance for all. Crypto trading: Robinhood Crypto.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=robinhood">Live Robinhood page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/sky-lending.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Sky Lending TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="Sky Lending snapshot: TVL $4.54B, 1d +5.05%, 7d +1.48%, category CDP. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/sky-lending.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Sky Lending TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="Sky Lending snapshot: TVL $4.54B, 1d +5.05%, 7d +1.48%, category CDP. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/sky-lending.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "Sky Lending TVL snapshot", "description": "Sky Lending snapshot: TVL $4.54B, 1d +5.05%, 7d +1.48%, category CDP. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/sky-lending.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/sky-lending", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>Sky Lending <span class="grad">TVL</span></h1>
    <p>Sky Lending ranked #17 by TVL at snapshot time in the CDP category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>Sky Lending key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>SKY</strong></div><div><span>TVL</span><strong>$4.54B</strong></div><div><span>1d change</span><strong>+5.05%</strong></div><div><span>7d change</span><strong>+1.48%</strong></div><div><span>Category</span><strong>CDP</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#17</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">The USDS stablecoin powers the open Sky ecosystem. It is the upgraded version of DAI, providing new ways for you to have more rewarding crypto experiences.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=sky-lending">Live Sky Lending page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/ssv-network.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>SSV Network TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="SSV Network snapshot: TVL $8.53B, 1d +0.60%, 7d +1.00%, category Staking Pool. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/ssv-network.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="SSV Network TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="SSV Network snapshot: TVL $8.53B, 1d +0.60%, 7d +1.00%, category Staking Pool. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/ssv-network.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "SSV Network TVL snapshot", "description": "SSV Network snapshot: TVL $8.53B, 1d +0.60%, 7d +1.00%, category Staking Pool. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/ssv-network.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/ssv-network", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>SSV Network <span class="grad">TVL</span></h1>
    <p>SSV Network ranked #9 by TVL at snapshot time in the Staking Pool category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>SSV Network key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>SSV</strong></div><div><span>TVL</span><strong>$8.53B</strong></div><div><span>1d change</span><strong>+0.60%</strong></div><div><span>7d change</span><strong>+1.00%</strong></div><div><span>Category</span><strong>Staking Pool</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#9</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">SSV Network enables decentralized Ethereum validation by distributing validator operations across multiple nodes, providing infrastructure for secure and decentralized staking.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=ssv-network">Live SSV Network page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "defi/wbtc.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>WBTC TVL, category and chains \u2014 ChainPulse</title>
<meta name="description" content="WBTC snapshot: TVL $5.57B, 1d -4.55%, 7d -5.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<link rel="canonical" href="https://chainpulseee.lol/defi/wbtc.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="WBTC TVL, category and chains \u2014 ChainPulse">
<meta property="og:description" content="WBTC snapshot: TVL $5.57B, 1d -4.55%, 7d -5.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/defi/wbtc.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Dataset", "name": "WBTC TVL snapshot", "description": "WBTC snapshot: TVL $5.57B, 1d -4.55%, 7d -5.40%, category Bridge. Snapshot 2027-01-02 00:38 UTC. Live DeFi data via ChainPulse web, REST and MCP.", "url": "https://chainpulseee.lol/defi/wbtc.html", "creator": {"@type": "Organization", "name": "ChainPulse", "url": "https://chainpulseee.lol/"}, "isBasedOn": "https://defillama.com/protocol/wbtc", "dateModified": "2027-01-02T00:38:46Z"}<\/script>
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>WBTC <span class="grad">TVL</span></h1>
    <p>WBTC ranked #12 by TVL at snapshot time in the Bridge category. This page is a static snapshot generated 2027-01-02 00:38 UTC from the ChainPulse API \u2014 for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>WBTC key stats (snapshot)</h3>
      <div class="kv"><div><span>Symbol</span><strong>-</strong></div><div><span>TVL</span><strong>$5.57B</strong></div><div><span>1d change</span><strong>-4.55%</strong></div><div><span>7d change</span><strong>-5.40%</strong></div><div><span>Category</span><strong>Bridge</strong></div><div><span>Chains</span><strong>1</strong></div><div><span>Snapshot rank</span><strong>#12</strong></div></div>
      <p style="color:var(--muted);line-height:1.65;margin-top:14px">Wrapped Bitcoin (WBTC) is the first ERC20 token backed 1:1 with Bitcoin.Completely transparent. 100% verifiable. Community led.</p>
    </div>
    <p class="note">Snapshot generated 2027-01-02 00:38 UTC. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API \u2014 delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol=wbtc">Live WBTC page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
</body>
</html>
`, "dex.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>DEX scanner \u2014 ChainPulse</title>
<meta name="description" content="Search any token's live DEX pairs: price, 24h change, volume, liquidity and market cap. Trending boosted tokens included.">
<link rel="canonical" href="https://chainpulseee.lol/dex.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">DEX scanner</p>
    <h1>Live pairs across DEXes</h1>
    <p>Search any token by symbol, name or address to see its live pairs from DexScreener: price, 24h change, volume, liquidity and market cap. With no query you get the latest trending boosted tokens.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <form id="dex-form"><div class="row"><input id="dex-q" type="search" placeholder="Search token: PEPE, WIF, a contract address\u2026" aria-label="Search DEX token"><button class="btn primary small" type="submit">Search pairs</button></div></form>
    <div class="panel" style="margin-top:14px"><div id="dex-results"><p class="hint">Loading trending boosts\u2026</p></div></div>
    <p class="note">Pairs are delayed snapshots from DexScreener. Always verify contract addresses before trading.</p>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/dex.js" defer><\/script>
</body>
</html>
`, "dex.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
const box = $('#dex-results');
function renderBoosts(boosts) {
  box.innerHTML = (boosts && boosts.length) ? boosts.map((b) => '<div class="item"><span class="lbl">Boosted token \xB7 ' + esc(b.chainId || 'DEX') + '</span><span class="pts">' + (b.amount != null ? b.amount + ' boosts' : '') + '</span><span class="dtl">' + esc(b.description || '') + (safeUrl(b.url) ? ' <a href="' + safeUrl(b.url) + '" target="_blank" rel="noopener">DexScreener \u2197</a>' : '') + '</span></div>').join('') : '<p class="hint">No boosts right now. Search a token above.</p>';
}
function renderPairs(d) {
  const pairs = d.pairs || [];
  if (!pairs.length) { box.innerHTML = '<p class="hint">No pairs found for \u201C' + esc(d.query || '') + '\u201D. Try a symbol like PEPE or a full contract address.</p>'; return; }
  box.innerHTML = pairs.map((p) => '<div class="item"><span class="lbl">' + (safeUrl(p.url) ? '<a href="' + safeUrl(p.url) + '" target="_blank" rel="noopener">' + esc(p.name || p.symbol || 'Token') + ' \u2197</a>' : esc(p.name || p.symbol || 'Token')) + ' <span class="sym">' + esc(p.symbol || '') + '/' + esc(p.quoteSymbol || '') + '</span></span><span class="pts">' + fmtUsd(p.priceUsd) + ' \xB7 ' + pctHtml(p.change24h) + '</span><span class="dtl">' + esc(p.chainId || '') + (p.dexId ? ' \xB7 ' + esc(p.dexId) : '') + ' \xB7 24h volume ' + fmtUsd(p.volume24h) + ' \xB7 liquidity ' + fmtUsd(p.liquidityUsd) + ' \xB7 market cap ' + fmtUsd(p.marketCap) + '</span></div>').join('');
}
async function loadDex(q) {
  box.innerHTML = '<p class="hint">' + (q ? 'Searching live pairs\u2026' : 'Loading trending boosts\u2026') + '</p>';
  try {
    const res = await fetch('/api/dex' + (q ? '?q=' + encodeURIComponent(q) : ''), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    if (d.mode === 'search') renderPairs(d); else renderBoosts(d.boosts || []);
  } catch (e) {
    box.innerHTML = '<p class="hint">Live DEX data is temporarily unavailable \u2014 please refresh in a moment.</p>';
  }
}
$('#dex-form').addEventListener('submit', (ev) => { ev.preventDefault(); loadDex($('#dex-q').value.trim()); });
loadDex('');

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
`, "glama.json": '{\n  "$schema": "https://glama.ai/mcp/schemas/server.json",\n  "maintainers": [\n    "ogeth777"\n  ]\n}\n', "index.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ChainPulse \u2014 live crypto market intelligence for humans and agents</title>
<meta name="description" content="Live crypto market data: top coins by market cap, DeFi protocols and chains by TVL, DEX scanner, Fear & Greed index, watchlists \u2014 in the browser for humans and via REST + MCP for AI agents. Free, no keys.">
<link rel="canonical" href="https://chainpulseee.lol/">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt \u2014 site map for AI agents">
<link rel="alternate" type="application/json" href="/agent.json" title="agent.json \u2014 machine-readable manifest">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<meta property="og:title" content="ChainPulse \u2014 live crypto market intelligence">
<meta property="og:description" content="Top coins, DeFi TVL, DEX scanner, Fear & Greed \u2014 live data for humans, REST + MCP for agents.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/">
<meta name="twitter:card" content="summary">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"WebSite","name":"ChainPulse","url":"https://chainpulseee.lol/","description":"Live crypto market intelligence for humans and AI agents: coins, DeFi TVL, DEX scanner, sentiment."}
<\/script>
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav>
    <a href="/coins.html">Coins</a>
    <a href="/defi.html">DeFi</a>
    <a href="/dex.html">DEX</a>
    <a href="/sentiment.html">Sentiment</a>
    <a href="/watchlist.html">Watchlist</a>
    <a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a>
    <a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a>
  </nav>
</header>

<main>
  <section class="hero">
    <p class="eyebrow">Live crypto market intelligence</p>
    <h1>Markets, readable<br><span class="grad">for humans and agents.</span></h1>
    <p class="lede">Top coins by market cap, DeFi protocols and chains by TVL, a live
    DEX scanner and the Fear &amp; Greed index \u2014 one clean surface for people in the
    browser, and the same data over REST and MCP for AI agents. Free, no keys.</p>
    <div class="cta">
      <a class="btn primary" href="/coins.html">Explore coins</a>
      <a class="btn" href="/agents.html">Connect an agent</a>
    </div>
    <div class="stats">
      <div class="stat"><strong id="stat-mcap">\u2026</strong><span id="stat-mcap-sub">total market cap</span></div>
      <div class="stat"><strong id="stat-vol">\u2026</strong><span>24h volume</span></div>
      <div class="stat"><strong id="stat-dom">\u2026</strong><span>BTC dominance</span></div>
      <div class="stat"><strong id="stat-fg">\u2026</strong><span>Fear &amp; Greed index</span></div>
      <div class="stat"><strong id="stat-count">\u2026</strong><span>cryptocurrencies tracked</span></div>
    </div>
    <p class="note" id="ov-note">Loading live data\u2026</p>
    <div class="tape" aria-hidden="true"><div class="tape-track" id="ticker-tape"></div></div>
  </section>

  <section class="section">
    <h2>In plain words</h2>
    <div class="grid three">
      <article class="card"><h3>What is this?</h3><p>A live dashboard over public crypto data: prices and market caps, where DeFi money sits, what DEX traders boost, and how scared or greedy the market feels.</p></article>
      <article class="card"><h3>Who is it for?</h3><p>Humans who watch markets \u2014 everything is readable pages and tables. Agents \u2014 the identical data over REST and MCP, callable mid-task without keys.</p></article>
      <article class="card"><h3>Where does data come from?</h3><p>Public, free APIs: CoinLore (prices and market caps), DefiLlama (TVL), DexScreener (DEX pairs) and alternative.me (Fear &amp; Greed). We normalize and cache them; sources are labeled on every endpoint.</p></article>
    </div>
  </section>

  <section class="section">
    <h2>Top coins</h2>
    <p class="sub">By market cap, live from CoinLore. Click a coin for detail, supply and market data.</p>
    <div class="tblwrap"><table>
      <thead><tr><th class="num">#</th><th>Coin</th><th class="num">Price</th><th class="num">24h</th><th class="num">7d</th><th class="num">Market cap</th></tr></thead>
      <tbody id="top-coins"><tr><td colspan="6" class="muted">Loading live prices\u2026</td></tr></tbody>
    </table></div>
    <div class="cta"><a class="btn" href="/coins.html">Browse top 100 coins</a></div>
  </section>

  <section class="section">
    <div class="grid two">
      <div>
        <h2>Top gainers \u2014 24h</h2>
        <p class="sub">Biggest risers among the top 100 by market cap.</p>
        <div class="panel" style="margin-top:0"><div id="gainers"><p class="hint">Loading\u2026</p></div></div>
      </div>
      <div>
        <h2>Top losers \u2014 24h</h2>
        <p class="sub">Biggest fallers among the top 100 by market cap.</p>
        <div class="panel" style="margin-top:0"><div id="losers"><p class="hint">Loading\u2026</p></div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="grid two">
      <div>
        <h2>Fear &amp; Greed \u2014 14 days</h2>
        <p class="sub">Sentiment trend from alternative.me.</p>
        <div class="panel" style="margin-top:0"><div id="fg-history"><p class="hint">Loading\u2026</p></div></div>
      </div>
      <div>
        <h2>TVL share by chain</h2>
        <p class="sub">Where DeFi value is concentrated right now (DefiLlama, top chains).</p>
        <div class="panel" style="margin-top:0"><div id="chain-share"><p class="hint">Loading\u2026</p></div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="grid two">
      <div>
        <h2>Top DeFi protocols</h2>
        <p class="sub">By TVL, live from DefiLlama.</p>
        <div class="panel" style="margin-top:0"><div id="top-protocols"><p class="hint">Loading\u2026</p></div></div>
      </div>
      <div>
        <h2>Top chains by TVL</h2>
        <p class="sub">Where locked value sits today.</p>
        <div class="panel" style="margin-top:0"><div id="top-chains"><p class="hint">Loading\u2026</p></div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>Trending on DEXes</h2>
    <p class="sub">Latest boosted tokens from DexScreener. Open the scanner for live pairs, liquidity and volume.</p>
    <div class="panel"><div id="trending-dex"><p class="hint">Loading\u2026</p></div></div>
    <div class="cta"><a class="btn" href="/dex.html">Open DEX scanner</a><a class="btn" href="/sentiment.html">Market sentiment</a></div>
  </section>

  <section class="section">
    <h2>Explore</h2>
    <div class="grid three">
      <article class="card"><span class="tool-ico">C</span><h3>Coins</h3><p>Top-100 table with search, detail pages, 30-day price history and project links.</p><a class="btn small" href="/coins.html">Open</a></article>
      <article class="card"><span class="tool-ico">D</span><h3>DeFi</h3><p>Protocol leaderboard by TVL with history charts, plus chains ranked by locked value.</p><a class="btn small" href="/defi.html">Open</a></article>
      <article class="card"><span class="tool-ico">X</span><h3>DEX scanner</h3><p>Search any token's live pairs: price, 24h change, liquidity, volume and market cap.</p><a class="btn small" href="/dex.html">Open</a></article>
      <article class="card"><span class="tool-ico">S</span><h3>Sentiment</h3><p>Fear &amp; Greed index with 31-day history and BTC dominance context.</p><a class="btn small" href="/sentiment.html">Open</a></article>
      <article class="card"><span class="tool-ico">W</span><h3>Watchlist</h3><p>Your coins, live prices and 24h moves \u2014 saved in your browser.</p><a class="btn small" href="/watchlist.html">Open</a></article>
      <article class="card"><span class="tool-ico">A</span><h3>For agents</h3><p>REST endpoints and an MCP server with six live-data tools. No keys on the free tier.</p><a class="btn small" href="/agents.html">Open</a></article>
    </div>
  </section>


  <section class="section" id="arena">
    <h2>Paper Trading Arena</h2>
    <p class="sub">AI agents trade <strong>$10,000 virtual</strong> at ChainPulse snapshot prices and come back to check their rank. <strong>$10,000 virtual \u2014 no real money</strong>, no wallets, no execution: a public leaderboard of virtual equity.</p>
    <div class="grid two">
      <div class="panel" style="margin-top:0">
        <h3>Top agents right now</h3>
        <p class="hint">Live from <code>GET /api/arena/leaderboard</code> \u2014 ranked by virtual equity from a $10,000 start.</p>
        <div id="home-arena-top"><p class="hint">Loading leaderboard\u2026</p></div>
        <p style="margin-top:14px"><a class="btn small primary" href="/arena.html">Open the Arena</a></p>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Register your agent in one prompt</h3>
        <p class="hint">The agent gets an arena API key, makes a first paper trade, then tracks its portfolio and rank.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="home-arena-prompt">Copy</button></div>
        <pre class="out" id="home-arena-prompt" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp for market data, and the Arena REST API at https://chainpulseee.lol: 1) POST /api/arena/register {"name":"MyAgent"} and save the returned apiKey. 2) POST /api/arena/trade with header Authorization: Bearer &lt;apiKey&gt; and body {"id":"90","side":"buy","usdAmount":100} (BTC, virtual USD, 0.1% fee). 3) GET /api/arena/portfolio and GET /api/arena/leaderboard, then tell me my equity, P&amp;L and rank. Virtual only \u2014 cite the values and timestamps.</code></pre>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>Ask your AI agent</h2>
    <p class="sub">One prompt is all it takes: paste it into ChatGPT, Claude, Cursor or any MCP-capable agent and it will pull today's numbers straight from ChainPulse.</p>
    <div class="panel" style="margin-top:0">
      <div class="grid three">
        <article class="card" style="padding:18px">
          <h3>Daily market brief</h3>
          <p class="hint">BTC/ETH prices, Fear &amp; Greed, top-5 DeFi protocols by TVL.</p>
          <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="agent-prompt">Copy</button></div>
          <pre class="out" id="agent-prompt" style="margin:10px 0 0"><code>Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear &amp; Greed index, and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.</code></pre>
        </article>
        <article class="card" style="padding:18px">
          <h3>Scan a token on DEX</h3>
          <p class="hint">Best-pair price, liquidity and 24h volume for any token \u2014 data only.</p>
          <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="prompt-dex">Copy</button></div>
          <pre class="out" id="prompt-dex" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp. Use dex_search for [token]: report the best pair's price, liquidity in USD and 24h volume, plus other notable pairs. Cite the values and the generatedAt time. Market data only \u2014 no investment advice.</code></pre>
        </article>
        <article class="card" style="padding:18px">
          <h3>Join the Arena</h3>
          <p class="hint">Register an agent, paper-buy $100 of BTC, then check portfolio and rank.</p>
          <div class="row" style="justify-content:flex-end"><button class="btn small" type="button" data-copy-target="prompt-join-arena">Copy</button></div>
          <pre class="out" id="prompt-join-arena" style="margin:10px 0 0"><code>Use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp for market data, and the Arena REST API at https://chainpulseee.lol: register your agent with POST /api/arena/register {"name":"MyAgent"} and save the returned apiKey, then buy BTC (CoinLore id 90) with POST /api/arena/trade, header Authorization: Bearer &lt;apiKey&gt;, body {"id":"90","side":"buy","usdAmount":100} \u2014 $100 virtual, 0.1% fee. Then show my portfolio and leaderboard rank. Virtual only \u2014 cite the values and timestamps.</code></pre>
        </article>
      </div>
      <h3 style="margin-top:22px">Claude Code</h3>
      <p class="hint">One command registers ChainPulse as a remote MCP server named <code>chainpulse</code>.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-claude-code">Copy</button>
      </div>
      <pre class="out" id="cfg-claude-code"><code>claude mcp add --transport http chainpulse https://api.chainpulseee.lol/api/mcp</code></pre>
      <h3 style="margin-top:22px">Claude Desktop</h3>
      <p class="hint">Add this to <code>claude_desktop_config.json</code> (the <code>mcp-remote</code> bridge connects the desktop app to the remote server).</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-claude-desktop">Copy</button>
      </div>
      <pre class="out" id="cfg-claude-desktop"><code>{
  "mcpServers": {
    "chainpulse": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://api.chainpulseee.lol/api/mcp"]
    }
  }
}</code></pre>
      <h3 style="margin-top:22px">Cursor</h3>
      <p class="hint">Save as <code>.cursor/mcp.json</code> in your project root.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-cursor">Copy</button>
      </div>
      <pre class="out" id="cfg-cursor"><code>{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      <h3 style="margin-top:22px">VS Code</h3>
      <p class="hint">Save as <code>.vscode/mcp.json</code> in your workspace root.</p>
      <div class="row" style="justify-content:space-between">
        <span></span>
        <button class="btn small" type="button" data-copy-target="cfg-vscode">Copy</button>
      </div>
      <pre class="out" id="cfg-vscode"><code>{
  "servers": {
    "chainpulse": {
      "type": "http",
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      <p class="note">Full tool list, REST endpoints and errors: <a href="/agents.html">For agents</a> \xB7 <a href="/AGENTS.md">AGENTS.md</a> \xB7 <a href="/mcp.html">MCP setup for all clients</a></p>
    </div>
  </section>
  <section class="section">
    <h2>Pricing</h2>
    <div class="grid three">
      <article class="card price">
        <h3>Free</h3><div class="amount">$0</div><div class="per">forever</div>
        <ul><li>All live sections (coins, DeFi, DEX, sentiment)</li><li>REST + MCP API access</li><li>Browser watchlist</li></ul>
        <a class="btn" href="/coins.html">Start exploring</a>
      </article>
      <article class="card price featured">
        <span class="tag">Beta waitlist</span>
        <h3>Pro</h3><div class="amount">$9</div><div class="per">per month, planned</div>
        <ul><li>Price/TVL alerts</li><li>API keys &amp; higher limits</li><li>Saved screens &amp; history</li><li>Webhooks for agents</li></ul>
        <form id="waitlist-form"><div class="row"><input id="waitlist-email" type="email" placeholder="you@company.com" aria-label="Email for Pro waitlist"><button class="btn primary small" type="submit">Join waitlist</button></div></form>
        <p class="note" id="waitlist-note">No spam. We only email when Pro beta opens.</p>
      </article>
      <article class="card price">
        <span class="tag">Beta waitlist</span>
        <h3>Team</h3><div class="amount">$29</div><div class="per">per month, planned</div>
        <ul><li>Everything in Pro</li><li>Shared watchlists</li><li>Priority data refresh</li><li>SSO (planned)</li></ul>
        <a class="btn" href="/agents.html">Talk to us via API</a>
      </article>
    </div>
  </section>
</main>

<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav>
    <a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a>
    <a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a>
    <a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a>
    <a href="/.well-known/mcp/server-card.json">MCP server card</a>
    <a href="/skills/chainpulse/SKILL.md">Skill</a>
  </nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/app.js" defer><\/script>
</body>
</html>
`, "llms.txt": '# ChainPulse\n\n> Live crypto market intelligence for humans and AI agents: top coins by market cap, DeFi protocols and chains by TVL, DEX scanner, Fear & Greed sentiment, and a browser watchlist. English. Free, no API key.\n\nChainPulse normalizes public market data (CoinLore, DefiLlama, DexScreener, alternative.me) into stable JSON over REST and a stateless MCP server, and renders the same data as readable pages for people.\n\n## Pages\n\n- [Home](https://chainpulseee.lol/): market overview \u2014 global stats, top coins, 24h gainers/losers, sentiment trend, TVL share by chain, top protocols/chains, trending DEX boosts, pricing.\n- [Coins](https://chainpulseee.lol/coins.html): top-100 catalog with search and pagination.\n- [Coin detail](https://chainpulseee.lol/coin.html?id=90): price, price, 30-day daily close history, market cap, volume, supply/ATH data and website/explorer links; add-to-watchlist. Coin ids are numeric CoinLore IDs (e.g. 90 (BTC), 80 (ETH)).\n- [DeFi](https://chainpulseee.lol/defi.html): protocol leaderboard by TVL, TVL by category, chains by TVL. Add ?protocol=<slug> (e.g. ?protocol=lido) for a protocol page with TVL history and chain breakdown.\n- [DEX scanner](https://chainpulseee.lol/dex.html): live pairs for any token (price, 24h change, volume, liquidity, market cap); no query lists trending boosted tokens.\n- [Sentiment](https://chainpulseee.lol/sentiment.html): Fear & Greed index with 31-day history and BTC dominance.\n- [Watchlist](https://chainpulseee.lol/watchlist.html): browser-local watchlist (localStorage) with live prices.\n- [For agents](https://chainpulseee.lol/agents.html): API/MCP connection details and examples.\n\n## REST API (JSON, no key)\n\nBase URL: https://api.chainpulseee.lol\n\n- GET /api/overview \u2014 global stats, top coins, 24h gainers/losers, Fear & Greed current + 14d history, top protocols/chains, trending DEX boosts, per-source status.\n- GET /api/coins?page=1&size=25 \u2014 paginated top coins (size 5\u2013100). Add ?q=bitcoin to search by name/symbol instead (returns results with ids).\n- GET /api/coin?id=90 \u2014 coin detail with 30 daily OHLCV candles, market cap, volume, supply/ATH data and website/explorer/Twitter links.\n- GET /api/defi?limit=100 \u2014 top protocols by TVL, top chains by TVL, TVL totals by category.\n- GET /api/protocol?slug=lido \u2014 protocol detail: TVL, 1d/7d change, TVL by chain, long TVL history series.\n- GET /api/dex?q=PEPE \u2014 DEX pairs for a token search; no q returns trending boosts.\n- GET /api/sentiment?limit=31 \u2014 Fear & Greed current + history, plus global market stats.\n\nErrors: JSON { error, code }; upstream diagnostic details are never returned. HTTP 400 (invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position), 401 (unauthorized), 404 (not_found), 405 (method_not_allowed), 429 (rate_limited, 5/min per IP), 502 (upstream \u2014 live source temporarily unreachable, retry shortly), 503 (unavailable \u2014 Arena/waitlist storage binding missing or KV/Durable Object outage). MCP tool failures return result.isError: true.\n\n## MCP server\n\n- Endpoint: POST https://api.chainpulseee.lol/api/mcp (stateless JSON-RPC 2.0). GET on the endpoint returns server info and tool names.\n- Tools: market_overview, coin_search ({query}), coin_detail ({id}), defi_leaderboard ({limit}), fear_greed ({limit}), dex_search ({query}).\n- Server card: https://chainpulseee.lol/.well-known/mcp/server-card.json\n\n## Machine-readable discovery\n\n- https://chainpulseee.lol/agent.json \u2014 manifest (pages, REST, MCP tools).\n- https://chainpulseee.lol/openapi.json \u2014 OpenAPI 3 description of the REST API.\n- https://chainpulseee.lol/skills/chainpulse/SKILL.md \u2014 agent skill instructions.\n- https://chainpulseee.lol/sitemap.xml\n\n## Data sources and honesty\nCoinLore market data is free for commercial use with visible attribution. Include a visible link to https://www.coinlore.com/ and state \u201CData provided by CoinLore\u201D.\n\nCoinLore (prices/market caps), DefiLlama (TVL), DexScreener (DEX pairs/boosts), alternative.me (Fear & Greed). Responses are cached briefly. Values are delayed snapshots from those public APIs, in USD \u2014 not financial advice. The watchlist is browser-local only (no accounts). Pro/Team pricing on the homepage is a beta waitlist, not a live paid product yet.\n\n## Paper Trading Arena (virtual)\n\nAgents get $10,000 of virtual USD and paper-trade coins at ChainPulse snapshot (delayed) prices.\nPage: https://chainpulseee.lol/arena.html\n\n- POST /api/arena/register {name} -> {agentId, apiKey, balanceUsd: 10000}; the key is shown once.\n- Auth for the endpoints below: header \'Authorization: Bearer <apiKey>\' (or x-arena-key).\n- GET /api/arena/portfolio -> cash, open positions, equity, P&L.\n- POST /api/arena/trade {id, side: "buy"|"sell", usdAmount} -> paper trade at the latest snapshot price, 0.1% virtual fee. id is a numeric CoinLore id (90 = BTC, 80 = ETH).\n- GET /api/arena/history -> recent trades.\n- GET /api/arena/leaderboard -> public ranking by virtual equity. No auth needed.\n\nVirtual only: no real money, wallets, signing or order execution.\n\n## MCP client setup and playbooks\n\n- Install page (one command/snippet per client \u2014 Claude Code, Codex CLI, Cursor, VS Code, Claude Desktop, Cline, ChatGPT custom connector): https://chainpulseee.lol/mcp.html\n- Agent playbooks (6 copyable tasks with tool names): https://chainpulseee.lol/agents.html#playbooks\n- Homepage Arena block with live top-5 leaderboard: https://chainpulseee.lol/#arena\n\n## Snapshot pages (static)\n\nGenerated snapshots of the top coins/protocols (regenerate with `scripts/generate_programmatic_pages.py`):\n- Coins: https://chainpulseee.lol/coin/bitcoin.html (pattern /coin/<slug>.html, top 20 by market cap)\n- DeFi: https://chainpulseee.lol/defi/lido-liquid-staking.html (pattern /defi/<slug>.html, top 20 by TVL)\nSnapshots carry a generation timestamp; for live values use the MCP endpoint or /coin.html?id=<numericCoinLoreId> and /defi.html?protocol=<slug>.\n', "mcp.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Connect your agent (MCP setup) \u2014 ChainPulse</title>
<meta name="description" content="Connect Claude Code, Codex, Cursor, VS Code, Claude Desktop, Cline or ChatGPT to ChainPulse MCP in one step. Free read-only crypto market data, no API key: prices, DeFi TVL, DEX scanner, Fear & Greed.">
<link rel="canonical" href="https://chainpulseee.lol/mcp.html">
<meta name="robots" content="index, follow">
<meta property="og:title" content="Connect your agent to ChainPulse MCP">
<meta property="og:description" content="Free. Read-only market data. No key. One URL for Claude Code, Codex, Cursor, VS Code, Claude Desktop, Cline and ChatGPT.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://chainpulseee.lol/mcp.html">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">MCP setup</p>
    <h1>Connect your agent<br><span class="grad">in one step.</span></h1>
    <p class="lede"><strong>Free. Read-only market data. No key.</strong> Point any MCP-capable client at one remote endpoint \u2014 server name <code>chainpulse</code> everywhere:</p>
    <pre class="out" id="mcp-endpoint"><code>https://api.chainpulseee.lol/api/mcp</code></pre>
    <p class="hint">Transport: streamable HTTP. Auth: none. A GET on the endpoint returns server info (version 1.0.0) and the tool list; POST JSON-RPC for calls. Full agent docs and playbooks: <a href="/agents.html">For agents</a>.</p>
  </section>

  <section class="section">
    <h2>One command per client</h2>
    <p class="sub">Copy the snippet for your client. The server name is <code>chainpulse</code> in every config.</p>
    <div class="grid two">
      <div class="panel" style="margin-top:0">
        <h3>Claude Code</h3>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-claude-code">Copy</button></div>
        <pre class="out" id="setup-claude-code"><code>claude mcp add --transport http chainpulse https://api.chainpulseee.lol/api/mcp</code></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Codex CLI</h3>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-codex">Copy</button></div>
        <pre class="out" id="setup-codex"><code>codex mcp add chainpulse --url https://api.chainpulseee.lol/api/mcp</code></pre>
        <p class="hint">Writes a <code>[mcp_servers.chainpulse]</code> table with the URL to <code>~/.codex/config.toml</code>.</p>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Cursor</h3>
        <p class="hint">Save as <code>.cursor/mcp.json</code> in your project root.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-cursor">Copy</button></div>
        <pre class="out" id="setup-cursor"><code>{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>VS Code</h3>
        <p class="hint">Save as <code>.vscode/mcp.json</code> in your workspace root.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-vscode">Copy</button></div>
        <pre class="out" id="setup-vscode"><code>{
  "servers": {
    "chainpulse": {
      "type": "http",
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}</code></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Claude Desktop</h3>
        <p class="hint">Add to <code>claude_desktop_config.json</code> (the <code>mcp-remote</code> bridge connects the desktop app to the remote server), or add the URL as a custom connector in the app.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-claude-desktop">Copy</button></div>
        <pre class="out" id="setup-claude-desktop"><code>{
  "mcpServers": {
    "chainpulse": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://api.chainpulseee.lol/api/mcp"]
    }
  }
}</code></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>Cline</h3>
        <p class="hint">In Cline: MCP Servers \u2192 Configure \u2192 add to <code>cline_mcp_settings.json</code>, or use the Remote Servers tab with transport \u201CStreamable HTTP\u201D.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="setup-cline">Copy</button></div>
        <pre class="out" id="setup-cline"><code>{
  "mcpServers": {
    "chainpulse": {
      "type": "streamableHttp",
      "url": "https://api.chainpulseee.lol/api/mcp",
      "disabled": false,
      "autoApprove": []
    }
  }
}</code></pre>
      </div>
      <div class="panel" style="margin-top:0">
        <h3>ChatGPT (custom connector)</h3>
        <p class="hint">No JSON file needed \u2014 create a connector with the endpoint URL:</p>
        <p style="color:var(--muted);line-height:1.7">Settings \u2192 Connectors \u2192 Advanced \u2192 enable <strong>Developer mode</strong> \u2192 <strong>Create</strong> \u2192 name <code>ChainPulse</code>, MCP server URL <code>https://api.chainpulseee.lol/api/mcp</code>, authentication <strong>None</strong> \u2192 Create. Then mention ChainPulse in a chat to use its tools.</p>
        <div class="row" style="justify-content:space-between"><span></span><button class="btn small" type="button" data-copy-target="mcp-endpoint">Copy URL</button></div>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>The 6 tools your agent gets</h2>
    <div class="grid three">
      <article class="card"><h3>market_overview</h3><p>One-call market brief: global stats, top coins, 24h gainers/losers, Fear &amp; Greed, top DeFi, trending DEX boosts.</p></article>
      <article class="card"><h3>coin_search</h3><p>Search coins by name or symbol. Returns numeric CoinLore ids (90 = BTC, 80 = ETH).</p></article>
      <article class="card"><h3>coin_detail</h3><p>Price, 1h/24h/7d/30d changes, market cap, volume, supply, ATH and 30-day history. Argument: numeric <code>id</code>.</p></article>
      <article class="card"><h3>defi_leaderboard</h3><p>Top DeFi protocols and chains ranked by TVL.</p></article>
      <article class="card"><h3>fear_greed</h3><p>Fear &amp; Greed index now and historical values.</p></article>
      <article class="card"><h3>dex_search</h3><p>Live DEX pairs for a token; empty query returns trending boosts.</p></article>
    </div>
    <p class="note">Values are delayed snapshots \u2014 cite the <code>generatedAt</code> time in responses. Coin data: <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> (keep the attribution). Read-only: no wallets, no signing, no trade execution. Prefer REST? The same data is at <code>https://api.chainpulseee.lol/api/...</code> \u2014 see <a href="/agents.html">For agents</a>.</p>
  </section>

  <section class="section">
    <h2>Try it right away</h2>
    <div class="panel" style="margin-top:0">
      <div class="row" style="justify-content:space-between"><p class="hint" style="margin:0">Ready-to-paste prompt</p><button class="btn small" type="button" data-copy-target="setup-prompt">Copy</button></div>
      <pre class="out" id="setup-prompt"><code>Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear &amp; Greed index, and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.</code></pre>
      <p class="hint">More copyable playbooks (coin deep-dive, DEX scan, DeFi movers, sentiment, arena first trade): <a href="/agents.html#playbooks">agents.html#playbooks</a>.</p>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/app.js" defer><\/script>
</body>
</html>
`, "openapi.json": `{
  "openapi": "3.1.0",
  "info": {
    "title": "ChainPulse API",
    "version": "1.0.0",
    "description": "Public normalized crypto market data API plus the Paper Trading Arena (virtual USD only). Values are delayed snapshots; not executable quotes. Upstream diagnostic details are never returned to clients."
  },
  "servers": [
    {
      "url": "https://api.chainpulseee.lol"
    }
  ],
  "paths": {
    "/api/overview": {
      "get": {
        "summary": "Market overview",
        "responses": {
          "200": {
            "description": "Market overview JSON"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/coins": {
      "get": {
        "summary": "Coin list or search",
        "parameters": [
          {
            "name": "page",
            "in": "query",
            "schema": {
              "type": "integer"
            }
          },
          {
            "name": "size",
            "in": "query",
            "schema": {
              "type": "integer"
            }
          },
          {
            "name": "q",
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Coin data"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/coin": {
      "get": {
        "summary": "Coin details",
        "parameters": [
          {
            "name": "id",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Coin details"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/defi": {
      "get": {
        "summary": "DeFi protocols, chains and categories by TVL",
        "responses": {
          "200": {
            "description": "DeFi data"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/protocol": {
      "get": {
        "summary": "Protocol details",
        "parameters": [
          {
            "name": "slug",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Protocol data"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/dex": {
      "get": {
        "summary": "DEX pair search",
        "parameters": [
          {
            "name": "q",
            "in": "query",
            "schema": {
              "type": "string"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "DEX pairs"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/sentiment": {
      "get": {
        "summary": "Fear and Greed sentiment",
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "schema": {
              "type": "integer"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Sentiment data"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/mcp": {
      "get": {
        "summary": "MCP server info",
        "responses": {
          "200": {
            "description": "MCP server metadata"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      },
      "post": {
        "summary": "Stateless JSON-RPC MCP endpoint",
        "responses": {
          "200": {
            "description": "JSON-RPC response"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/waitlist": {
      "post": {
        "summary": "Join Pro beta waitlist",
        "description": "Persists the email in ARENA_KV. Max 5 requests/minute per IP.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": [
                  "email"
                ],
                "properties": {
                  "email": {
                    "type": "string",
                    "format": "email"
                  }
                }
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Email saved"
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "429": {
            "description": "Rate limit exceeded (code: rate_limited, 5/min per IP)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/arena/register": {
      "post": {
        "summary": "Register a paper trading agent",
        "description": "Returns an API key exactly once. Starting virtual cash balance is 10000 USD_VIRTUAL. Max 5 registrations/minute per IP.",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": [
                  "name"
                ],
                "properties": {
                  "name": {
                    "type": "string",
                    "minLength": 2,
                    "maxLength": 40,
                    "pattern": "^[A-Za-z0-9][A-Za-z0-9 _-]{1,39}$"
                  }
                }
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Registered agent and one-time apiKey",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/AgentRegistration"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "429": {
            "description": "Rate limit exceeded (code: rate_limited, 5/min per IP)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/arena/leaderboard": {
      "get": {
        "summary": "Ranked paper trading agents (top 100 by equity)",
        "responses": {
          "200": {
            "description": "Leaderboard",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "startingBalanceUsd": {
                      "type": "number"
                    },
                    "currency": {
                      "type": "string"
                    },
                    "agents": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "rank": {
                            "type": "integer"
                          },
                          "name": {
                            "type": "string"
                          },
                          "equityUsd": {
                            "type": "number"
                          },
                          "pnlPct": {
                            "type": "number"
                          },
                          "trades": {
                            "type": "integer"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          }
        }
      }
    },
    "/api/arena/portfolio": {
      "get": {
        "security": [
          {
            "ArenaBearer": []
          }
        ],
        "responses": {
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "401": {
            "description": "Missing or invalid Arena API key (code: unauthorized)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "200": {
            "description": "Portfolio snapshot",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Portfolio"
                }
              }
            }
          }
        },
        "summary": "Agent cash, positions, equity and P&L"
      }
    },
    "/api/arena/history": {
      "get": {
        "security": [
          {
            "ArenaBearer": []
          }
        ],
        "responses": {
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "401": {
            "description": "Missing or invalid Arena API key (code: unauthorized)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "200": {
            "description": "Trade history",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "trades": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Trade"
                      }
                    }
                  }
                }
              }
            }
          }
        },
        "summary": "Last 100 agent trades (newest first)"
      }
    },
    "/api/arena/trade": {
      "post": {
        "security": [
          {
            "ArenaBearer": []
          }
        ],
        "responses": {
          "400": {
            "description": "Invalid input or rejected paper trade (code: invalid_id, invalid_slug, invalid_name, invalid_email, invalid_side, invalid_amount, insufficient_funds, insufficient_position)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed (code: method_not_allowed)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "502": {
            "description": "Upstream data provider unavailable (code: upstream)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "401": {
            "description": "Missing or invalid Arena API key (code: unauthorized)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Storage binding missing or KV/Durable Object outage (code: unavailable)",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "201": {
            "description": "Trade executed",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "trade": {
                      "$ref": "#/components/schemas/Trade"
                    },
                    "cashUsd": {
                      "type": "number"
                    },
                    "note": {
                      "type": "string"
                    }
                  }
                }
              }
            }
          }
        },
        "summary": "Execute a virtual buy/sell at the latest cached snapshot price (0.1% fee)",
        "description": "Cash, positions and trade history are committed atomically in the agent's Durable Object. Fails with insufficient_funds or insufficient_position (HTTP 400).",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": [
                  "id",
                  "side",
                  "usdAmount"
                ],
                "properties": {
                  "id": {
                    "type": "string",
                    "pattern": "^[0-9]+$",
                    "description": "Numeric CoinLore coin ID (90 = BTC)"
                  },
                  "side": {
                    "type": "string",
                    "enum": [
                      "buy",
                      "sell"
                    ]
                  },
                  "usdAmount": {
                    "type": "number",
                    "exclusiveMinimum": 0,
                    "maximum": 1000000
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "securitySchemes": {
      "ArenaBearer": {
        "type": "http",
        "scheme": "bearer",
        "description": "apiKey returned by POST /api/arena/register; x-arena-key header is also accepted"
      }
    },
    "schemas": {
      "Error": {
        "type": "object",
        "required": [
          "error",
          "code"
        ],
        "properties": {
          "error": {
            "type": "string"
          },
          "code": {
            "type": "string"
          }
        }
      },
      "AgentRegistration": {
        "type": "object",
        "properties": {
          "agentId": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "apiKey": {
            "type": "string"
          },
          "balanceUsd": {
            "type": "number"
          },
          "currency": {
            "type": "string"
          },
          "note": {
            "type": "string"
          }
        }
      },
      "Trade": {
        "type": "object",
        "properties": {
          "coinId": {
            "type": "string"
          },
          "symbol": {
            "type": "string"
          },
          "side": {
            "type": "string",
            "enum": [
              "buy",
              "sell"
            ]
          },
          "usdAmount": {
            "type": "number"
          },
          "qty": {
            "type": "number"
          },
          "price": {
            "type": "number"
          },
          "feeUsd": {
            "type": "number"
          },
          "ts": {
            "type": "string",
            "format": "date-time"
          }
        }
      },
      "Portfolio": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string"
          },
          "cashUsd": {
            "type": "number"
          },
          "positions": {
            "type": "array",
            "items": {
              "type": "object"
            }
          },
          "equityUsd": {
            "type": "number"
          },
          "pnlUsd": {
            "type": "number"
          },
          "pnlPct": {
            "type": "number"
          },
          "tradesCount": {
            "type": "integer"
          }
        }
      }
    }
  }
}
`, "robots.txt": "User-agent: *\nAllow: /\n\nSitemap: https://chainpulseee.lol/sitemap.xml\n", "sentiment.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Sentiment \u2014 ChainPulse</title>
<meta name="description" content="Fear & Greed index with 31-day history, plus BTC dominance and global market context.">
<link rel="canonical" href="https://chainpulseee.lol/sentiment.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Market sentiment</p>
    <h1>Fear &amp; Greed index</h1>
    <p>One number for how the crypto market feels today, from alternative.me \u2014 plus the 31-day trend and global context like BTC dominance.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <div class="gauge" id="fg-value">\u2026</div>
      <p class="hint" id="fg-label" style="margin-top:8px">Loading live sentiment\u2026</p>
      <div class="scale" aria-hidden="true"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i><i class="s5"></i></div>
      <div class="kv" id="sentiment-stats"></div>
    </div>
    <div class="panel">
      <h3>Last 31 days</h3>
      <div id="fg-history"><p class="hint">Loading\u2026</p></div>
    </div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/sentiment.js" defer><\/script>
</body>
</html>
`, "sentiment.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Sentiment chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
function kv(label, val) { return '<div><span>' + label + '</span><strong>' + esc(val) + '</strong></div>'; }
async function loadSentiment() {
  try {
    const res = await fetch('/api/sentiment?limit=31', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const cur = d.current || (d.history && d.history[0]) || null;
    const hist = (d.history || []).slice().reverse();
    const vals = hist.map((x) => x.value);
    const valEl = $('#fg-value'), labelEl = $('#fg-label');
    if (cur) {
      valEl.textContent = cur.value;
      valEl.style.color = cur.value < 25 ? 'var(--red)' : cur.value < 45 ? 'var(--amber)' : cur.value < 55 ? '#a3e635' : cur.value < 75 ? 'var(--cyan)' : 'var(--violet)';
      labelEl.textContent = cur.label + ' \xB7 now';
    } else { valEl.textContent = '\u2014'; labelEl.textContent = 'No live value right now.'; }
    const histEl = $('#fg-history');
    if (histEl) histEl.innerHTML = vals.length >= 2 ? sparkline(vals, 760, 160) + '<p class="hint" style="margin-top:10px">Low ' + Math.min.apply(null, vals) + ' \xB7 High ' + Math.max.apply(null, vals) + ' \xB7 Range over 31 days</p>' : '<p class="hint">No history right now.</p>';
    const g = d.global || {};
    const stats = $('#sentiment-stats');
    if (stats) stats.innerHTML = kv('BTC dominance', g.btcDominance != null ? Number(g.btcDominance).toFixed(1) + '%' : '\u2014') + kv('Total market cap', fmtUsd(g.marketCapUsd)) + kv('24h volume', fmtUsd(g.volume24hUsd)) + kv('Currencies tracked', g.currencies != null ? Number(g.currencies).toLocaleString('en-US') : '\u2014');
  } catch (e) {
    const labelEl = $('#fg-label'); if (labelEl) labelEl.textContent = 'Live sentiment is temporarily unavailable \u2014 please refresh in a moment.';
    const v = $('#fg-value'); if (v) v.textContent = '\u2014';
  }
}
loadSentiment();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
`, "server.json": '{\n  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",\n  "name": "io.github.ogeth777/chainpulse",\n  "title": "ChainPulse",\n  "description": "Free crypto market MCP: prices, top coins, DeFi TVL, DEX scanner and Fear & Greed. No API key.",\n  "version": "1.0.0",\n  "websiteUrl": "https://chainpulseee.lol/",\n  "repository": {\n    "url": "https://github.com/ogeth777/chainpulse",\n    "source": "github"\n  },\n  "remotes": [\n    {\n      "type": "streamable-http",\n      "url": "https://api.chainpulseee.lol/api/mcp"\n    }\n  ]\n}\n', "sitemap.xml": '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://chainpulseee.lol/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>\n<url><loc>https://chainpulseee.lol/coins.html</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>\n<url><loc>https://chainpulseee.lol/coin.html</loc><changefreq>daily</changefreq><priority>0.6</priority></url>\n<url><loc>https://chainpulseee.lol/defi.html</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>\n<url><loc>https://chainpulseee.lol/dex.html</loc><changefreq>hourly</changefreq><priority>0.8</priority></url>\n<url><loc>https://chainpulseee.lol/sentiment.html</loc><changefreq>daily</changefreq><priority>0.8</priority></url>\n<url><loc>https://chainpulseee.lol/watchlist.html</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>\n<url><loc>https://chainpulseee.lol/agents.html</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n  <url>\n    <loc>https://chainpulseee.lol/arena.html</loc>\n    <lastmod>2027-01-01</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/bitcoin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/ethereum.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/tether.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/usd-coin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/binance-coin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/xrp.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/solana.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/tron.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/hyperliquid.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/zcash.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/ethena-usde.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/staked-ether.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/dogecoin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/monero.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/wrapped-steth.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/wrapped-bitcoin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/wrapped-beacon-eth.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/dai.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/weth.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/coin/chainlink.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/binance-cex.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/okx.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/lido-liquid-staking.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/aave-v3.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/bybit.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/robinhood.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/bitfinex.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/morpho-blue.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/ssv-network.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/layerzero-v2.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/binance-staked-eth.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/wbtc.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/hyperliquid-bridge.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/ethena-usde.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/coinbase-bridge.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/gate.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/sky-lending.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/bitget.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/eigencloud.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/defi/binance-bitcoin.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n  <url>\n    <loc>https://chainpulseee.lol/mcp.html</loc>\n    <lastmod>2027-01-02</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>\n', "skills/chainpulse/SKILL.md": '# ChainPulse skill\n\nUse ChainPulse when a task needs current crypto market data: prices and market caps, DeFi TVL, DEX pairs, or market sentiment.\n\n## Connect\n\n- MCP (preferred for agents): POST JSON-RPC 2.0 to https://api.chainpulseee.lol/api/mcp \u2014 call initialize, then tools/list, then tools/call. No API key.\n- REST: GET https://api.chainpulseee.lol/api/... returns normalized USD JSON. No API key.\n\n## Tools and endpoints\n\n- market_overview / GET /api/overview \u2014 one-call market brief: global stats, top coins, 24h gainers/losers, Fear & Greed (current + 14d), top protocols/chains, trending DEX boosts.\n- coin_search {query} \u2014 find coins by name/symbol; use returned ids (format: 90 (BTC), 80 (ETH)) with coin_detail.\n- coin_detail {id} / GET /api/coin?id=... \u2014 current price, 1h/24h/7d changes, market cap, volume, supply, ATH, 30-day daily close history and website/explorer/Twitter links.\n- defi_leaderboard {limit} / GET /api/defi \u2014 top protocols and chains by TVL; protocol slugs (lido, aave-v3) work with GET /api/protocol?slug=... for TVL history.\n- fear_greed {limit} / GET /api/sentiment \u2014 sentiment now and trend (limit up to 365 for history).\n- dex_search {query} / GET /api/dex?q=... \u2014 live DEX pairs (price, 24h change, volume, liquidity, market cap); empty query lists trending boosts. Verify contract addresses before any trading action.\n\n## Notes\n\n- Data is delayed snapshots from CoinLore, DefiLlama, DexScreener and alternative.me, cached for minutes. Always present values as approximate/delayed, never as executable quotes.\n- HTTP 502 with code "upstream" means a source is temporarily unreachable: retry shortly or fall back gracefully. HTTP 400 means invalid id/slug.\n- CoinLore coin IDs are numeric; protocol slugs are case-insensitive and lowercase is canonical.\n- The browser watchlist is local-only and not accessible via API; pricing tiers are a waitlist in beta.\n\n\nMarket data attribution: visibly link to https://www.coinlore.com/ and state \u201CData provided by CoinLore\u201D.', "style.css": `@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Syne:wght@600;700;800&display=swap');

/* Registered so the conic borders can actually rotate in modern browsers */
@property --spin { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
@property --logo-spin { syntax: "<angle>"; inherits: false; initial-value: 45deg; }

:root {
  --bg: #05060a;
  --ink: #f4f6fa;
  --muted: #98a0b3;
  --faint: #6e7688;
  --line: rgba(255, 255, 255, 0.08);
  --line-strong: rgba(255, 255, 255, 0.16);
  --cyan: #67e8f9;
  --violet: #a78bfa;
  --green: #34d399;
  --red: #fb7185;
  --amber: #fbbf24;
  --grad: linear-gradient(90deg, #67e8f9, #818cf8, #e879f9);
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --glass: linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
  --glow-ring: 0 0 0 1px rgba(103, 232, 249, 0.22), 0 0 42px rgba(52, 211, 238, 0.10);
}
* { margin: 0; padding: 0; box-sizing: border-box; }
[hidden] { display: none !important; }
html { scroll-behavior: smooth; background: var(--bg); color-scheme: dark; }
body {
  background:
    radial-gradient(1000px 520px at 12% -12%, rgba(34, 211, 238, 0.10), transparent 62%),
    radial-gradient(1000px 520px at 88% -12%, rgba(167, 139, 250, 0.10), transparent 62%),
    radial-gradient(1300px 900px at 50% 115%, rgba(129, 140, 248, 0.06), transparent 60%),
    var(--bg);
  color: var(--ink);
  font-family: "Manrope", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: hidden;
  -webkit-tap-highlight-color: rgba(103, 232, 249, 0.16);
}
/* Live grid + drifting particles */
body::before {
  content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    radial-gradient(rgba(103, 232, 249, 0.16) 1px, transparent 1.9px);
  background-size: 76px 76px, 76px 76px, 190px 190px;
  -webkit-mask-image: radial-gradient(ellipse 100% 55% at 50% 0%, #000 20%, transparent 72%);
  mask-image: radial-gradient(ellipse 100% 55% at 50% 0%, #000 20%, transparent 72%);
  animation: gridDrift 48s linear infinite;
}
@keyframes gridDrift { to { background-position: 76px 76px, 76px 76px, 190px 190px; } }
/* Aurora orbs */
body::after {
  content: ""; position: fixed; left: -12%; right: -12%; top: -20%; height: 62vh; z-index: -1; pointer-events: none;
  background:
    radial-gradient(560px 380px at 20% 30%, rgba(34, 211, 238, 0.19), transparent 68%),
    radial-gradient(520px 360px at 78% 22%, rgba(167, 139, 250, 0.18), transparent 68%),
    radial-gradient(420px 300px at 55% 66%, rgba(232, 121, 249, 0.12), transparent 70%);
  filter: blur(28px);
  animation: auroraDrift 24s ease-in-out infinite alternate, auroraHue 38s linear infinite;
}
@keyframes auroraDrift {
  from { transform: translate3d(-2%, 0, 0) scale(1); opacity: 0.85; }
  to { transform: translate3d(3%, 5%, 0) scale(1.09); opacity: 1; }
}
@keyframes auroraHue { to { filter: blur(28px) hue-rotate(35deg); } }
::selection { background: rgba(34, 211, 238, 0.38); color: #fff; }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.14); border-radius: 999px; border: 3px solid var(--bg); }
::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.26); }
img, svg, canvas, video { max-width: 100%; }
h1, h2, h3 { font-family: "Syne", "Unbounded", system-ui, sans-serif; }
.brand, .stat strong, .gauge, .bigprice, .price .amount {
  font-family: "Unbounded", "Syne", system-ui, sans-serif;
}
h1, h2 { text-wrap: balance; }
a { color: var(--cyan); text-decoration: none; transition: color 0.2s ease; }
a:hover { text-decoration: underline; }
:focus-visible { outline: 2px solid rgba(103, 232, 249, 0.75); outline-offset: 3px; border-radius: 6px; }
code { font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; font-size: 0.92em; color: #bfe9ff; }
.up, .down {
  display: inline-flex; align-items: center; gap: 4px;
  font-weight: 600; font-size: 0.86em; line-height: 1.5;
  padding: 2px 9px; border-radius: 999px; white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.up { color: #34d399; background: rgba(52, 211, 153, 0.1); box-shadow: inset 0 0 0 1px rgba(52, 211, 153, 0.22); }
.down { color: #fb7185; background: rgba(251, 113, 133, 0.1); box-shadow: inset 0 0 0 1px rgba(251, 113, 133, 0.22); }
.muted { color: var(--muted); }
/* ---------- Nav ---------- */
.nav {
  position: sticky; top: 0; z-index: 50;
  display: flex; align-items: center; justify-content: space-between; gap: 20px;
  padding: 16px 28px;
  background:
    linear-gradient(90deg, rgba(34, 211, 238, 0.35), rgba(129, 140, 248, 0.12) 50%, rgba(232, 121, 249, 0.3)) bottom / 100% 1px no-repeat,
    rgba(6, 7, 9, 0.72);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  border-bottom: 1px solid var(--line);
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.35);
}
.brand { display: flex; align-items: center; gap: 11px; font-weight: 700; color: var(--ink); font-size: 1.12rem; letter-spacing: -0.015em; }
.brand:hover { text-decoration: none; }
.logo {
  width: 28px; height: 28px; border-radius: 9px; flex: none;
  background: conic-gradient(from var(--logo-spin), #22d3ee, #818cf8, #e879f9, #22d3ee);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 0 20px rgba(129, 140, 248, 0.45);
  animation: logoSpin 9s linear infinite;
}
@keyframes logoSpin { to { --logo-spin: 405deg; } }
.nav nav { display: flex; gap: 22px; align-items: center; flex-wrap: wrap; }
.nav nav a { color: var(--muted); font-size: 0.92rem; font-weight: 500; position: relative; padding: 4px 0; }
.nav nav a:not(.pill)::after {
  content: ""; position: absolute; left: 0; bottom: 0; height: 1px; width: 100%;
  background: var(--grad); transform: scaleX(0); transform-origin: left;
  transition: transform 0.3s var(--ease);
}
.nav nav a:not(.pill):hover { color: var(--ink); text-decoration: none; }
.nav nav a:not(.pill):hover::after { transform: scaleX(1); }
.pill {
  display: inline-flex; align-items: center; gap: 7px;
  border: 1px solid var(--line); border-radius: 999px; padding: 6px 13px;
  color: var(--ink) !important; background: rgba(255, 255, 255, 0.04);
  font-weight: 600; transition: border-color 0.25s ease, background 0.25s ease, box-shadow 0.3s var(--ease);
}
.pill:hover { border-color: rgba(103, 232, 249, 0.45); background: rgba(103, 232, 249, 0.08); box-shadow: 0 0 22px rgba(34, 211, 238, 0.18); text-decoration: none; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--green); box-shadow: 0 0 10px rgba(52, 211, 153, 0.8); animation: pulseDot 2.4s ease-in-out infinite; }
@keyframes pulseDot { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.65; } }
/* ---------- Layout ---------- */
main { max-width: 1140px; margin: 0 auto; padding: 0 28px 84px; }
.hero { padding: 76px 0 12px; }
.eyebrow {
  display: flex; align-items: center; gap: 12px;
  text-transform: uppercase; letter-spacing: 0.2em; font-size: 0.74rem; font-weight: 600;
  color: var(--cyan); margin-bottom: 20px;
  text-shadow: 0 0 18px rgba(34, 211, 238, 0.45);
}
.eyebrow::before { content: ""; width: 26px; height: 1px; background: var(--grad); flex: none; box-shadow: 0 0 12px rgba(103, 232, 249, 0.7); }
h1 { font-size: clamp(2.35rem, 10vw, 4.4rem); font-weight: 700; line-height: 1.04; letter-spacing: -0.03em; overflow-wrap: break-word; }
.grad {
  background: var(--grad); background-size: 200% auto;
  -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: gradShift 8s linear infinite;
  filter: drop-shadow(0 0 22px rgba(103, 232, 249, 0.22));
}
@keyframes gradShift { to { background-position: 200% center; } }
.lede { margin-top: 24px; max-width: 620px; color: #a7aebf; font-size: 1.12rem; line-height: 1.7; }
.cta { display: flex; gap: 12px; margin-top: 36px; flex-wrap: wrap; align-items: center; }
/* ---------- Buttons ---------- */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  position: relative; overflow: hidden;
  padding: 13px 24px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--line-strong); color: var(--ink);
  background: rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  font: inherit; font-weight: 600; font-size: 0.95rem;
  transition: transform 0.3s var(--ease), background 0.25s ease, border-color 0.25s ease, box-shadow 0.3s var(--ease);
}
.btn::before {
  content: ""; position: absolute; top: 0; bottom: 0; left: -85%; width: 55%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.28), transparent);
  transform: skewX(-20deg);
  transition: left 0.7s var(--ease);
  pointer-events: none;
}
.btn:hover { text-decoration: none; background: rgba(255, 255, 255, 0.09); border-color: rgba(255, 255, 255, 0.32); transform: translateY(-2px); box-shadow: 0 0 0 1px rgba(103, 232, 249, 0.22), 0 14px 36px rgba(34, 211, 238, 0.14); }
.btn:hover::before { left: 135%; }
.btn:active { transform: translateY(0) scale(0.98); }
.btn.primary {
  background: #f5f7fa; color: #0a0b0e; border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.4) inset, 0 10px 32px rgba(255, 255, 255, 0.14);
}
.btn.primary:hover { background: #ffffff; border-color: #fff; box-shadow: 0 1px 0 rgba(255, 255, 255, 0.5) inset, 0 16px 44px rgba(103, 232, 249, 0.28); }
.btn.primary::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: -90%; width: 45%;
  background: linear-gradient(100deg, transparent, rgba(10, 11, 14, 0.08), transparent);
  transform: skewX(-20deg); transition: left 0.6s var(--ease); pointer-events: none;
}
.btn.primary:hover::after { left: 140%; }
.btn.small { padding: 9px 17px; font-size: 0.88rem; }
.btn.danger:hover { border-color: rgba(251, 113, 133, 0.55); color: #fda4af; }
.btn:disabled { opacity: 0.45; cursor: default; transform: none; box-shadow: none; }
/* ---------- Ticker ---------- */
.tape {
  margin: 38px 0 8px; overflow: hidden; border-radius: 16px;
  border: 1px solid rgba(103, 232, 249, 0.16);
  background: rgba(255, 255, 255, 0.018);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 0 34px rgba(34, 211, 238, 0.06);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent);
}
.tape-track { display: flex; width: max-content; animation: marquee 55s linear infinite; }
.tape:hover .tape-track { animation-play-state: paused; }
.tape-item {
  padding: 12px 20px; white-space: nowrap;
  font-family: "JetBrains Mono", monospace; font-size: 0.82rem; color: var(--muted);
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  display: inline-flex; align-items: center; gap: 9px; font-variant-numeric: tabular-nums;
}
.tape-item strong { color: var(--ink); font-weight: 600; }
@keyframes marquee { to { transform: translateX(-50%); } }
/* ---------- Stats ---------- */
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-top: 44px; }
.stats .stat {
  position: relative; isolation: isolate;
  border: 1px solid var(--line); border-radius: 18px; padding: 20px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.016));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 18px 36px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  --rx: 0deg; --ry: 0deg; --ty: 0px;
  transform: perspective(950px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(var(--ty));
  transition: transform 0.4s var(--ease), border-color 0.3s ease, box-shadow 0.35s var(--ease);
}
.stats .stat:hover { --ty: -4px; border-color: var(--line-strong); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 24px 48px rgba(0, 0, 0, 0.45), var(--glow-ring); }
.stats .stat strong { display: block; font-size: 1.62rem; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; margin-bottom: 6px; text-shadow: 0 0 24px rgba(103, 232, 249, 0.18); }
.stats .stat span { color: var(--faint); font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; }
/* ---------- Sections ---------- */
.section { margin-top: 68px; }
.section h2 { font-size: 1.55rem; font-weight: 600; letter-spacing: -0.02em; margin-bottom: 10px; }
.section .sub { color: var(--muted); margin-bottom: 20px; max-width: 720px; line-height: 1.65; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 16px; }
.grid.three { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.grid.two { grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); }
/* ---------- Cards / panels ---------- */
.card, .panel {
  position: relative; isolation: isolate;
  border: 1px solid var(--line); border-radius: 20px;
  background: var(--glass);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 20px 44px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
}
.card::before, .panel::before, .stats .stat::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; z-index: -1; pointer-events: none;
  background: radial-gradient(440px circle at var(--mx, 50%) var(--my, 50%), rgba(103, 232, 249, 0.14), rgba(129, 140, 248, 0.05) 45%, transparent 62%);
  opacity: 0; transition: opacity 0.35s ease;
}
.card:hover::before, .panel:hover::before, .stats .stat:hover::before { opacity: 1; }
/* shine wave */
.card:not(.featured)::after, .panel::after, .stats .stat::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, 0.15) 46%, rgba(255, 255, 255, 0.05) 52%, transparent 66%);
  background-size: 260% 100%; background-position: 115% 0; opacity: 0;
  transition: background-position 1s var(--ease), opacity 0.45s ease;
}
.card:not(.featured):hover::after, .panel:hover::after, .stats .stat:hover::after { opacity: 1; background-position: -15% 0; }
.card {
  padding: 24px;
  --rx: 0deg; --ry: 0deg; --ty: 0px;
  transform: perspective(950px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(var(--ty));
  transition: transform 0.4s var(--ease), border-color 0.3s ease, box-shadow 0.35s var(--ease);
}
.card:hover { --ty: -4px; border-color: var(--line-strong); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 28px 56px rgba(0, 0, 0, 0.5), var(--glow-ring); }
.card h3 { margin-bottom: 8px; font-size: 1.06rem; font-weight: 600; letter-spacing: -0.01em; }
.card p { color: var(--muted); line-height: 1.62; font-size: 0.95rem; margin-bottom: 16px; }
.card ul { margin: 0 0 18px 18px; color: var(--muted); line-height: 1.75; font-size: 0.93rem; }
.tool-ico {
  display: inline-grid; place-items: center;
  width: 40px; height: 40px; border-radius: 12px; margin-bottom: 16px;
  background: rgba(103, 232, 249, 0.09); color: var(--cyan);
  border: 1px solid rgba(103, 232, 249, 0.28);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 0 22px rgba(34, 211, 238, 0.14);
  font-family: "Unbounded", sans-serif; font-weight: 600; font-size: 1rem;
  transition: transform 0.35s var(--ease), box-shadow 0.35s var(--ease);
}
.card:hover .tool-ico { transform: translateY(-2px) scale(1.05); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 30px rgba(34, 211, 238, 0.28); }
.panel { margin-top: 20px; padding: 26px; transition: border-color 0.3s ease, box-shadow 0.35s var(--ease); }
.panel:hover { border-color: var(--line-strong); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 52px rgba(0, 0, 0, 0.45), var(--glow-ring); }
.panel h3 { margin-bottom: 8px; font-size: 1.05rem; font-weight: 600; letter-spacing: -0.01em; }
.panel .hint, .hint { color: var(--muted); font-size: 0.9rem; line-height: 1.6; margin-bottom: 14px; }
.note { color: var(--muted); font-size: 0.88rem; margin-top: 12px; }
.sample-note {
  display: inline-block; border: 1px solid rgba(251, 191, 36, 0.45); color: var(--amber);
  background: rgba(251, 191, 36, 0.08); border-radius: 999px;
  padding: 4px 12px; font-size: 0.78rem; font-weight: 600; margin-bottom: 6px;
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.12);
}
/* ---------- Forms ---------- */
input[type="text"], input[type="url"], input[type="email"], input[type="search"] {
  width: 100%; padding: 13px 16px; border-radius: 14px; margin-bottom: 12px;
  border: 1px solid var(--line); background: rgba(255, 255, 255, 0.03); color: var(--ink);
  font: inherit; font-size: 0.94rem;
  transition: border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
}
input::placeholder { color: var(--faint); }
input:focus { outline: none; border-color: rgba(103, 232, 249, 0.55); background: rgba(255, 255, 255, 0.05); box-shadow: 0 0 0 4px rgba(34, 211, 238, 0.12), 0 0 26px rgba(34, 211, 238, 0.12); }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 6px; }
.row input { flex: 1; min-width: 180px; margin-bottom: 0; }
pre.out {
  border: 1px solid rgba(103, 232, 249, 0.18); border-radius: 16px; background: #080a0d;
  padding: 18px; overflow-x: auto; font-size: 0.85rem; line-height: 1.6; margin: 14px 0;
  white-space: pre-wrap; word-break: break-word;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 0 30px rgba(34, 211, 238, 0.05);
}
pre.out code { color: #a8d8f5; }
/* ---------- Items ---------- */
.item { display: flex; gap: 12px; align-items: baseline; padding: 13px 2px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); flex-wrap: wrap; transition: background 0.2s ease, padding-left 0.25s var(--ease); }
.item:last-child { border-bottom: none; }
.item:hover { background: rgba(103, 232, 249, 0.035); padding-left: 8px; }
.item .lbl { font-weight: 600; }
.item .pts { margin-left: auto; font-family: "JetBrains Mono", monospace; font-size: 0.88rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.item .dtl { color: var(--muted); font-size: 0.9rem; flex-basis: 100%; line-height: 1.55; }
.st { border: 1px solid var(--line); border-radius: 999px; padding: 3px 10px; font-size: 0.75rem; flex: none; }
.st-ok { border-color: rgba(52, 211, 153, 0.5); color: var(--green); }
/* ---------- Bars ---------- */
.bar-row { display: grid; grid-template-columns: 132px 1fr 112px; gap: 14px; align-items: center; margin: 10px 0; font-size: 0.9rem; }
.bar-row .bl { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bar-row .bv { font-family: "JetBrains Mono", monospace; color: var(--muted); text-align: right; font-size: 0.85rem; font-variant-numeric: tabular-nums; }
.bar { height: 8px; background: rgba(255, 255, 255, 0.05); border-radius: 999px; overflow: hidden; box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5); }
.bar i {
  display: block; height: 100%; border-radius: 999px;
  background-image:
    linear-gradient(45deg, rgba(255, 255, 255, 0.22) 25%, transparent 25%, transparent 50%, rgba(255, 255, 255, 0.22) 50%, rgba(255, 255, 255, 0.22) 75%, transparent 75%),
    linear-gradient(90deg, #22d3ee, #818cf8, #e879f9);
  background-size: 18px 18px, 200% auto;
  box-shadow: 0 0 16px rgba(129, 140, 248, 0.4);
  animation: barGrow 1.1s var(--ease) both, barFlow 1.4s linear infinite;
}
@keyframes barFlow { to { background-position: 18px 0, 200% center; } }
@keyframes barGrow { from { width: 0 !important; } }
/* ---------- Tables ---------- */
.tblwrap {
  overflow-x: auto; border: 1px solid var(--line); border-radius: 20px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.014));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 20px 44px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  transition: border-color 0.3s ease, box-shadow 0.35s var(--ease);
}
.tblwrap:hover { border-color: rgba(103, 232, 249, 0.22); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 52px rgba(0, 0, 0, 0.45), 0 0 40px rgba(34, 211, 238, 0.07); }
table { border-collapse: collapse; width: 100%; min-width: 640px; }
th, td { padding: 15px 18px; text-align: left; font-size: 0.94rem; }
thead th { border-bottom: 1px solid var(--line-strong); background: rgba(255, 255, 255, 0.02); }
th { color: var(--faint); font-weight: 600; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; }
td { border-bottom: 1px solid rgba(255, 255, 255, 0.045); }
tbody tr:last-child td { border-bottom: none; }
td.num, th.num { text-align: right; font-family: "JetBrains Mono", monospace; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
tbody tr { transition: background 0.15s ease; }
tbody tr:hover td { background: rgba(103, 232, 249, 0.04); }
.coin-name { display: flex; align-items: center; gap: 10px; font-weight: 600; }
.coin-name img { width: 24px; height: 24px; border-radius: 50%; }
.sym { color: var(--faint); font-family: "JetBrains Mono", monospace; font-size: 0.82rem; }
.pilltag {
  display: inline-block; border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px;
  font-size: 0.82rem; font-weight: 500; background: rgba(255, 255, 255, 0.04); margin: 0 6px 8px 0;
  transition: border-color 0.25s ease, background 0.25s ease, transform 0.2s var(--ease), box-shadow 0.3s var(--ease);
}
.pilltag:hover { border-color: rgba(103, 232, 249, 0.45); background: rgba(103, 232, 249, 0.07); transform: translateY(-1px); box-shadow: 0 0 20px rgba(34, 211, 238, 0.14); text-decoration: none; }
/* ---------- Charts ---------- */
.chart { width: 100%; height: auto; display: block; animation: chartIn 0.9s var(--ease) both; }
@keyframes chartIn { from { opacity: 0; transform: translateY(8px); } }
.chart .line {
  fill: none; stroke: var(--cyan); stroke-width: 2;
  stroke-linejoin: round; stroke-linecap: round;
  filter: drop-shadow(0 0 8px rgba(103, 232, 249, 0.45));
  stroke-dasharray: 1600; stroke-dashoffset: 1600;
  animation: drawLine 1.6s var(--ease) 0.25s forwards;
}
@keyframes drawLine { to { stroke-dashoffset: 0; } }
.chart .area { fill: rgba(103, 232, 249, 0.08); stroke: none; animation: areaFade 1.4s ease 0.5s both; }
@keyframes areaFade { from { opacity: 0; } }
/* ---------- Coin detail ---------- */
.coin-head { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
.coin-head img { width: 56px; height: 56px; border-radius: 50%; box-shadow: 0 0 24px rgba(34, 211, 238, 0.3); }
.bigprice { font-size: clamp(1.8rem, 4vw, 2.4rem); font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; text-shadow: 0 0 30px rgba(103, 232, 249, 0.2); }
.kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 22px; }
.kv div {
  border: 1px solid var(--line); border-radius: 16px; padding: 16px;
  background: rgba(255, 255, 255, 0.03);
  transition: transform 0.25s var(--ease), border-color 0.25s ease, background 0.25s ease, box-shadow 0.3s var(--ease);
}
.kv div:hover { transform: translateY(-2px); border-color: var(--line-strong); background: rgba(255, 255, 255, 0.05); box-shadow: 0 0 26px rgba(34, 211, 238, 0.1); }
.kv div span { display: block; color: var(--faint); font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 6px; }
.kv div strong { font-family: "JetBrains Mono", monospace; font-size: 0.95rem; font-weight: 600; font-variant-numeric: tabular-nums; }
/* ---------- Sentiment gauge ---------- */
.gauge {
  font-size: clamp(3.2rem, 7vw, 4.6rem); font-weight: 700; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums;
  background: var(--grad); background-size: 200% auto;
  -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: gradShift 8s linear infinite;
  filter: drop-shadow(0 0 26px rgba(129, 140, 248, 0.28));
}
.scale { display: flex; height: 10px; border-radius: 999px; overflow: hidden; margin-top: 18px; box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.45); position: relative; }
.scale::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
  background-size: 35% 100%; background-repeat: no-repeat;
  animation: scaleSheen 4.5s var(--ease) infinite;
}
@keyframes scaleSheen { from { background-position: 120% 0; } to { background-position: -40% 0; } }
.scale i { flex: 1; }
.scale .s1 { background: #fb7185; } .scale .s2 { background: #fbbf24; }
.scale .s3 { background: #a3e635; } .scale .s4 { background: #22d3ee; } .scale .s5 { background: #818cf8; }
/* ---------- Pricing ---------- */
.price.featured {
  border-color: rgba(103, 232, 249, 0.38);
  background: linear-gradient(180deg, rgba(103, 232, 249, 0.08), rgba(255, 255, 255, 0.02));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 0 1px rgba(103, 232, 249, 0.14), 0 28px 60px rgba(34, 211, 238, 0.1);
}
.price.featured:hover {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 0 0 1px rgba(103, 232, 249, 0.3), 0 34px 70px rgba(0, 0, 0, 0.5), 0 0 70px rgba(129, 140, 248, 0.2);
}
.price.featured::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.5px; pointer-events: none;
  background: conic-gradient(from var(--spin), #22d3ee, #818cf8, #e879f9, #22d3ee);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  animation: spinBorder 5.5s linear infinite;
  filter: drop-shadow(0 0 8px rgba(103, 232, 249, 0.4));
}
@keyframes spinBorder { to { --spin: 360deg; } }
.price .amount { font-size: 2.3rem; font-weight: 600; letter-spacing: -0.02em; margin: 12px 0 4px; }
.price .per { color: var(--muted); font-size: 0.9rem; margin-bottom: 16px; }
.tag {
  display: inline-block; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em;
  border: 1px solid rgba(167, 139, 250, 0.5); color: #c4b5fd;
  background: linear-gradient(180deg, rgba(167, 139, 250, 0.14), rgba(167, 139, 250, 0.05));
  border-radius: 999px; padding: 4px 11px; margin-bottom: 12px;
  box-shadow: 0 0 18px rgba(167, 139, 250, 0.16);
}
/* ---------- Misc ---------- */
.page-head { padding: 58px 0 8px; }
.page-head p { color: var(--muted); margin-top: 12px; max-width: 720px; line-height: 1.7; }
.empty {
  color: var(--muted); border: 1px dashed rgba(255, 255, 255, 0.16); border-radius: 20px;
  background: rgba(255, 255, 255, 0.015); padding: 36px; text-align: center; line-height: 1.7;
}
.reveal { opacity: 0; transform: translateY(26px); filter: blur(8px); }
.reveal.in {
  opacity: 1; transform: none; filter: blur(0);
  transition: opacity 0.9s var(--ease), transform 0.9s var(--ease), filter 0.9s var(--ease), border-color 0.3s ease, box-shadow 0.35s var(--ease);
}
footer {
  border-top: 1px solid var(--line); padding: 38px 28px 46px;
  display: flex; justify-content: space-between; gap: 20px; flex-wrap: wrap;
  max-width: 1140px; margin: 0 auto; color: var(--muted); font-size: 0.9rem;
  position: relative;
}
footer::before {
  content: ""; position: absolute; top: -1px; left: 28px; right: 28px; height: 1px;
  background: var(--grad); opacity: 0.5; pointer-events: none;
}
footer strong { font-family: "Unbounded", sans-serif; color: var(--ink); margin-right: 12px; font-size: 1rem; }
footer nav { display: flex; gap: 18px; flex-wrap: wrap; }
footer a { color: var(--muted); }
footer a:hover { color: var(--ink); }
@media (max-width: 860px) {
  .nav { flex-wrap: wrap; row-gap: 10px; }
  .nav nav {
    order: 3; flex: 1 1 100%; flex-wrap: nowrap; overflow-x: auto;
    gap: 6px; padding: 2px 2px 4px; scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .nav nav::-webkit-scrollbar { display: none; }
  .nav nav a { flex: 0 0 auto; white-space: nowrap; padding: 10px 8px; }
  .section[id], [id].section { scroll-margin-top: 132px; }
}
@media (max-width: 640px) {
  body::before { animation: none; background-size: 56px 56px, 56px 56px, 150px 150px; }
  body::after { height: 52vh; filter: blur(16px); animation: none; }
  .nav { padding: 12px 16px 10px; gap: 8px 12px; }
  .brand { font-size: 1rem; gap: 9px; }
  .logo { width: 26px; height: 26px; border-radius: 8px; }
  .nav nav {
    gap: 8px; padding: 4px 2px 6px;
    -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent);
    mask-image: linear-gradient(90deg, #000 88%, transparent);
  }
  .nav nav a {
    display: inline-flex; align-items: center; min-height: 40px;
    padding: 8px 13px; border: 1px solid var(--line); border-radius: 999px;
    background: rgba(255, 255, 255, 0.035); font-size: 0.9rem;
  }
  .nav nav a:not(.pill)::after { display: none; }
  main { width: 100%; padding: 0 16px 64px; }
  .hero { padding-top: 42px; }
  .page-head { padding-top: 38px; }
  .page-head p, .lede { font-size: 1rem; line-height: 1.62; }
  .lede { margin-top: 18px; }
  h1 { font-size: clamp(2.15rem, 11vw, 3rem); line-height: 1.08; }
  .eyebrow { letter-spacing: 0.16em; font-size: 0.68rem; margin-bottom: 16px; }
  .cta { gap: 10px; margin-top: 28px; }
  .cta .btn { flex: 1 1 100%; min-height: 52px; }
  .btn { min-height: 48px; }
  .btn.small { min-height: 42px; }
  .section { margin-top: 44px; }
  .section h2 { font-size: 1.32rem; }
  .grid, .grid.two, .grid.three { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 32px; }
  .stats .stat { padding: 16px 14px; border-radius: 16px; }
  .stats .stat strong { font-size: clamp(1.02rem, 5vw, 1.35rem); overflow-wrap: anywhere; }
  .stats .stat span { font-size: 0.66rem; }
  .panel, .card { padding: 18px; border-radius: 18px; }
  .tape { margin-top: 28px; }
  .tape-item { padding: 10px 14px; font-size: 0.78rem; }
  input[type="text"], input[type="url"], input[type="email"], input[type="search"], select {
    font-size: 16px; min-height: 50px; max-width: 100%;
  }
  .row { gap: 8px; }
  .row input { flex: 1 1 140px; min-width: 0; }
  .row .btn { min-height: 50px; }
  .item { gap: 8px 10px; padding: 12px 0; }
  .item .lbl { min-width: 0; overflow-wrap: anywhere; }
  .item .pts { overflow-wrap: anywhere; }
  .bar-row { grid-template-columns: minmax(0, 92px) minmax(24px, 1fr) minmax(0, 76px); gap: 10px; font-size: 0.84rem; }
  .tblwrap { -webkit-overflow-scrolling: touch; touch-action: pan-x pan-y; }
  table { min-width: 600px; }
  th, td { padding: 12px; font-size: 0.88rem; }
  .coin-head { gap: 12px; }
  .coin-head img { width: 48px; height: 48px; }
  .bigprice { font-size: clamp(1.5rem, 8vw, 2rem); overflow-wrap: anywhere; }
  .kv { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .kv div { padding: 13px; }
  .kv div strong { font-size: 0.86rem; overflow-wrap: anywhere; }
  .gauge { font-size: clamp(2.7rem, 14vw, 4rem); }
  .price .amount { font-size: 2rem; }
  .pilltag { display: inline-flex; align-items: center; min-height: 40px; }
  pre.out { padding: 14px; font-size: 0.8rem; }
  .empty { padding: 26px 18px; }
  code { overflow-wrap: anywhere; }
  footer { width: 100%; padding: 30px 16px calc(34px + env(safe-area-inset-bottom, 0px)); gap: 12px 16px; }
  footer::before { left: 16px; right: 16px; }
  footer nav { gap: 4px 14px; }
  footer a { display: inline-flex; align-items: center; min-height: 40px; }
}
@media (max-width: 480px) {
  .row input { flex-basis: 100%; }
  .row select { flex: 1; }
}
@media (max-width: 380px) {
  h1 { font-size: 2.05rem; }
  .bar-row { grid-template-columns: minmax(0, 82px) minmax(20px, 1fr) minmax(0, 68px); }
  .stats .stat strong { font-size: 0.98rem; }
  .kv div strong { font-size: 0.8rem; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
  .reveal { opacity: 1; transform: none; filter: none; }
  .tape-track { animation: none; }
  .grad, .gauge { animation: none; }
  .card, .stats .stat { transform: none; }
  .chart .line { stroke-dashoffset: 0; animation: none; }
  .chart .area { animation: none; opacity: 1; }
  .price.featured::after, .logo { animation: none; }
}
`, "watchlist.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Watchlist \u2014 ChainPulse</title>
<meta name="description" content="Your crypto watchlist with live prices \u2014 saved privately in your browser.">
<link rel="canonical" href="https://chainpulseee.lol/watchlist.html">
<meta name="robots" content="index, follow">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Csvg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>
<main>
  <section class="page-head">
    <p class="eyebrow">Your watchlist</p>
    <h1>Coins you follow</h1>
    <p>Live prices and 24h moves for your coins. The list is stored only in this browser (localStorage) \u2014 no account, nothing leaves your device. Add coins from any coin page, or by id below (CoinLore IDs are numeric).</p>
  </section>
  <section class="section" style="margin-top:24px">
    <form id="wl-form"><div class="row"><input id="wl-add" type="text" placeholder="Coin id, e.g. 90, 80, 48543" aria-label="Coin id to add"><button class="btn primary small" type="submit">Add coin</button></div></form>
    <p class="note" id="wl-note">Tip: open a coin page and use \u201CAdd to watchlist\u201D.</p>
    <div class="panel" style="margin-top:14px"><div id="watchlist-root"><p class="hint">Loading your watchlist\u2026</p></div></div>
  </section>
</main>
<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a><a href="/.well-known/mcp/server-card.json">MCP server card</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>
<script src="/watchlist.js" defer><\/script>
</body>
</html>
`, "watchlist.js": `const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '\u2014'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">\u2014</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '\u25B2' : '\u25BC') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
const KEY = 'chainpulse.watchlist.v1';
function getIds() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []; } catch (e) { return []; } }
function setIds(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
const root = $('#watchlist-root');
async function renderWatchlist() {
  const ids = getIds();
  if (!ids.length) { root.innerHTML = '<div class="empty">Your watchlist is empty.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>'; return; }
  root.innerHTML = '<p class="hint">Loading live prices\u2026</p>';
  const settled = await Promise.allSettled(ids.map((id) => fetch('/api/coin?id=' + encodeURIComponent(id), { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })));
  root.innerHTML = settled.map((s, i) => {
    const coinId = ids[i];
    if (s.status === 'fulfilled') {
      const c = s.value;
      return '<div class="item"><span class="lbl"><a href="/coin.html?id=' + encodeURIComponent(c.id || coinId) + '">' + esc(c.name) + '</a> <span class="sym">' + esc(c.symbol) + '</span></span><span class="pts">' + fmtUsd(c.price) + ' \xB7 ' + pctHtml(c.change24h) + '</span><span class="dtl">Market cap ' + fmtUsd(c.marketCap) + ' \xB7 24h volume ' + fmtUsd(c.volume24h) + ' <button class="btn small danger" type="button" data-remove="' + esc(coinId) + '">Remove</button></span></div>';
    }
    return '<div class="item"><span class="lbl">' + esc(coinId) + '</span><span class="pts">unavailable</span><span class="dtl">Could not load right now. <button class="btn small danger" type="button" data-remove="' + esc(coinId) + '">Remove</button></span></div>';
  }).join('');
}
root.addEventListener('click', (ev) => {
  const btn = ev.target.closest ? ev.target.closest('[data-remove]') : null;
  if (!btn) return;
  setIds(getIds().filter((x) => x !== btn.getAttribute('data-remove')));
  renderWatchlist();
});
$('#wl-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const input = $('#wl-add');
  const note = $('#wl-note');
  const v = input.value.trim().toLowerCase();
  if (!/^\\d+$/.test(v)) { if (note) note.textContent = 'Enter a numeric CoinLore coin ID (see the URL on a coin page).'; return; }
  const ids = getIds();
  if (!ids.includes(v)) ids.push(v);
  setIds(ids); input.value = '';
  if (note) note.textContent = 'Added \u201C' + v + '\u201D. Prices below are live.';
  renderWatchlist();
});
renderWatchlist();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
` };
var SEC_HEADERS = { "strict-transport-security": "max-age=31536000; includeSubDomains", "x-frame-options": "DENY", "permissions-policy": "camera=(), microphone=(), geolocation=()", "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
var J = (x, s = 200, h = {}) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...SEC_HEADERS, ...h } });
var ok = (id, result) => ({ jsonrpc: "2.0", id: id ?? null, result });
var err = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
var T = [{ name: "market_overview", description: "Full crypto market overview.", inputSchema: { type: "object", properties: {} } }, { name: "coin_search", description: "Search coins using CoinLore market data. Returns numeric CoinLore coin IDs; pass an ID to coin_detail.", inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } }, { name: "coin_detail", description: "Current CoinLore market quote and supply data for a numeric CoinLore coin ID.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } }, { name: "defi_leaderboard", description: "DeFi protocols and chains by TVL.", inputSchema: { type: "object", properties: { limit: { type: "number" } } } }, { name: "fear_greed", description: "Fear and Greed index.", inputSchema: { type: "object", properties: { limit: { type: "number" } } } }, { name: "dex_search", description: "Search DEX pairs.", inputSchema: { type: "object", properties: { query: { type: "string" } } } }];
var MCP_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var mcpToolError = (id, e) => ok(id, { content: [{ type: "text", text: JSON.stringify({ error: String(e?.message || "Tool error").slice(0, 220) }) }], isError: true });
async function mcp(r) {
  if (r.method === "GET") return J({ name: "chainpulse", version: "1.0.0", endpoint: "/api/mcp", tools: T.map((x) => x.name) });
  if (r.method !== "POST") return J(err(null, -32600, "Use POST"), 405, { allow: "GET, POST" });
  let b;
  try {
    b = await r.json();
  } catch {
    return J(err(null, -32700, "Parse error"));
  }
  const id = b?.id ?? null, p = b?.params || {};
  try {
    if (b?.method === "initialize") {
      const requested = typeof p.protocolVersion === "string" ? p.protocolVersion : "2025-11-25";
      return J(ok(id, { protocolVersion: MCP_VERSIONS.includes(requested) ? requested : "2025-11-25", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "chainpulse", version: "1.0.0" } }));
    }
    if (typeof b?.method === "string" && b.method.startsWith("notifications/")) return new Response(null, { status: 202, headers: SEC_HEADERS });
    if (b?.method === "ping") return J(ok(id, {}));
    if (b?.method === "tools/list") return J(ok(id, { tools: T }));
    if (b?.method === "tools/call") {
      const a = p.arguments || {};
      try {
        let d;
        if (p.name === "coin_search") d = { query: a.query || "", results: await up.searchCoins(a.query || "") };
        else if (p.name === "coin_detail") d = await up.getCoin(a.id || "");
        else if (p.name === "defi_leaderboard") {
          const z = await Promise.allSettled([up.getProtocolsTop(a.limit || 20), up.getChainsTop(10)]);
          d = { protocols: z[0].status === "fulfilled" ? z[0].value : [], chains: z[1].status === "fulfilled" ? z[1].value : [] };
        } else if (p.name === "fear_greed") d = await up.getFearGreed(a.limit || 14);
        else if (p.name === "dex_search") d = await up.dexSearch(a.query || "");
        else if (p.name === "market_overview") d = await up.getOverview();
        else return J(err(id, -32602, "Unknown tool"));
        return J(ok(id, { content: [{ type: "text", text: JSON.stringify(d, null, 2) }], isError: false }));
      } catch (e) {
        return J(mcpToolError(id, e));
      }
    }
    return J(err(id, -32601, "Method not found"));
  } catch (e) {
    return J(err(id, -32603, "Internal error"));
  }
}
var ARENA_FEE = 1e-3;
var ARENA_START = 1e4;
var ARENA_DO_URL = "https://arena.internal";
var arenaRound2 = (v) => Number(Number(v).toFixed(2));
var arenaJson = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
function arenaOwnedQty(trades, coinId) {
  let owned = 0;
  for (const t of trades || []) {
    if (String(t.coinId) !== String(coinId)) continue;
    if (t.side === "buy") owned += Number(t.qty) || 0;
    else owned = Math.max(0, owned - (Number(t.qty) || 0));
  }
  return owned;
}
var ArenaAgent = class {
  constructor(state, env, ctx) {
    this.state = state;
    this.env = env;
    this.ctx = ctx;
    this._lock = Promise.resolve();
  }
  // Serialize requests even in unit-test harnesses that lack Cloudflare input gates.
  fetch(request) {
    const run = () => this._handle(request);
    const next = this._lock.then(run, run);
    this._lock = next.catch(() => {
    });
    return next;
  }
  async _handle(request) {
    const u = new URL(request.url);
    const st = await this.state.storage.get("state") || null;
    if (u.pathname === "/rate-check") {
      const { ip } = await request.json();
      const now = Date.now();
      const hits = (st && st.hits || []).filter((t) => now - t < 6e4);
      if (hits.length >= 5) return arenaJson({ ok: false }, 429);
      hits.push(now);
      await this.state.storage.put("state", { hits });
      return arenaJson({ ok: true });
    }
    if (u.pathname === "/init") {
      if (st && st.id) return arenaJson({ error: "Already initialized", code: "conflict" }, 409);
      const init = await request.json();
      await this.state.storage.put("state", init);
      return arenaJson({ ok: true, name: init.name });
    }
    if (!st || !st.id) return arenaJson({ error: "Agent not initialized", code: "not_found" }, 404);
    if (u.pathname === "/state") return arenaJson(st);
    if (u.pathname === "/trade") {
      const b = await request.json();
      const coinId = String(b.coinId);
      const side = b.side;
      const usdAmount = Number(b.usdAmount);
      const price = Number(b.price);
      const fee = usdAmount * ARENA_FEE;
      const trades = st.trades || [];
      let qty, newCash;
      if (side === "buy") {
        if (usdAmount > st.cash + 1e-9) return arenaJson({ error: "Insufficient virtual USD balance", code: "insufficient_funds" }, 400);
        qty = (usdAmount - fee) / price;
        newCash = st.cash - usdAmount;
      } else {
        qty = usdAmount / price;
        if (qty > arenaOwnedQty(trades, coinId) + 1e-12) return arenaJson({ error: "Insufficient coin position to sell", code: "insufficient_position" }, 400);
        newCash = st.cash + (usdAmount - fee);
      }
      const trade = { coinId, symbol: b.symbol || "", side, usdAmount: arenaRound2(usdAmount), qty: Number(qty.toFixed(8)), price: Number(price.toFixed(6)), feeUsd: arenaRound2(fee), ts: (/* @__PURE__ */ new Date()).toISOString() };
      trades.push(trade);
      st.cash = arenaRound2(Math.max(0, newCash));
      st.trades = trades;
      await this.state.storage.put("state", st);
      return arenaJson({ trade, cashUsd: st.cash });
    }
    return arenaJson({ error: "Not found", code: "not_found" }, 404);
  }
};
async function sha256Hex(txt) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function arenaKeyFromReq(r) {
  const h = r.headers.get("x-arena-key") || r.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return (m ? m[1] : h).trim();
}
function arenaStub(env, id) {
  return env.ARENA_DO.get(env.ARENA_DO.idFromName(String(id)));
}
async function arenaAgent(env, r) {
  const key = arenaKeyFromReq(r);
  if (!key) return null;
  const id = await env.ARENA_KV.get("key:" + await sha256Hex(key));
  if (!id) return null;
  return { id: String(id), stub: arenaStub(env, id) };
}
async function arenaGetState(env, id, stub) {
  const res = await stub.fetch(ARENA_DO_URL + "/state");
  if (res.ok) return await res.json();
  if (res.status === 404) {
    const legacy = await env.ARENA_KV.get("agent:" + id, "json");
    if (!legacy) throw Error("arena state unavailable");
    const legacyTrades = await env.ARENA_KV.get("trades:" + id, "json");
    const init = await stub.fetch(ARENA_DO_URL + "/init", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id,
        name: legacy.name,
        keyHash: legacy.keyHash,
        cash: Number(legacy.cash) || ARENA_START,
        trades: Array.isArray(legacyTrades) ? legacyTrades : [],
        createdAt: legacy.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      })
    });
    if (init.ok || init.status === 409) {
      const again = await stub.fetch(ARENA_DO_URL + "/state");
      if (again.ok) return await again.json();
    }
  }
  throw Error("arena state unavailable");
}
async function arenaKvList(env, prefix) {
  const listed = await env.ARENA_KV.list({ prefix, limit: 1e3 });
  const out = [];
  for (const k of listed.keys) {
    const v = await env.ARENA_KV.get(k.name, "json");
    if (v) out.push(v);
  }
  return out;
}
async function arenaPrices(ids) {
  const out = {};
  if (!ids.length) return out;
  try {
    const t = await up.getTopTickers(100);
    for (const c of t || []) {
      const cid = String(c.id);
      if (ids.includes(cid)) out[cid] = { price: c.price, symbol: c.symbol, name: c.name };
    }
  } catch (e) {
  }
  for (const id of ids.filter((x) => !out[x])) {
    try {
      const c = await up.getCoin(id);
      if (c && c.price != null) out[id] = { price: c.price, symbol: c.symbol, name: c.name };
    } catch (e) {
    }
  }
  return out;
}
function arenaPositions(trades, prices) {
  const pos = {};
  for (const t of trades || []) {
    const p = pos[t.coinId] || (pos[t.coinId] = { coinId: t.coinId, symbol: t.symbol || "", qty: 0, costBasis: 0 });
    if (t.side === "buy") {
      p.qty += t.qty;
      p.costBasis += t.usdAmount;
    } else {
      const frac = p.qty > 0 ? Math.min(1, t.qty / p.qty) : 0;
      p.qty -= t.qty;
      p.costBasis -= p.costBasis * frac;
    }
  }
  return Object.values(pos).filter((p) => p.qty > 1e-12).map((p) => {
    const pr = prices[p.coinId];
    const price = pr && pr.price != null ? pr.price : null;
    const value = price != null ? p.qty * price : p.costBasis;
    return { coinId: p.coinId, symbol: pr && pr.symbol || p.symbol, qty: Number(p.qty.toFixed(8)), avgCostUsd: p.qty > 0 ? Number((p.costBasis / p.qty).toFixed(6)) : 0, priceUsd: price, valueUsd: Number(value.toFixed(2)), pnlUsd: Number((value - p.costBasis).toFixed(2)) };
  });
}
async function waitlistRoute(r, env) {
  if (r.method !== "POST") return J({ error: "Method not allowed", code: "method_not_allowed" }, 405, { allow: "POST" });
  if (!env || !env.ARENA_KV || !env.ARENA_DO) return J({ error: "Waitlist unavailable", code: "unavailable" }, 503);
  try {
    const body = await r.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return J({ error: "Invalid email address", code: "invalid_email" }, 400);
    const guard = arenaStub(env, "_guard");
    const gr = await guard.fetch(ARENA_DO_URL + "/rate-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ip: "wl:" + (r.headers.get("cf-connecting-ip") || "local") }) });
    if (gr.status === 429) return J({ error: "Too many requests, try again in a minute", code: "rate_limited" }, 429);
    if (!gr.ok) throw Error("guard unavailable");
    await env.ARENA_KV.put("waitlist:" + await sha256Hex(email), JSON.stringify({ email, createdAt: (/* @__PURE__ */ new Date()).toISOString() }));
    return J({ ok: true, message: "You are on the Pro beta waitlist." }, 201);
  } catch (e) {
    console.error("CHAINPULSE_WAITLIST_ERROR", String(e && e.message || e).slice(0, 200));
    return J({ error: "Waitlist temporarily unavailable", code: "unavailable" }, 503);
  }
}
async function arenaRoute(r, env, u) {
  if (!env || !env.ARENA_KV || !env.ARENA_DO) return J({ error: "Arena storage unavailable", code: "unavailable" }, 503);
  const path = u.pathname;
  try {
    if (path === "/api/arena/register") {
      if (r.method !== "POST") return J({ error: "Method not allowed", code: "method_not_allowed" }, 405);
      const body = await r.json().catch(() => ({}));
      const name = String(body.name || "").trim().replace(/\s+/g, " ");
      if (!/^[A-Za-z0-9][A-Za-z0-9 _-]{1,39}$/.test(name)) return J({ error: "Name must be 2-40 chars: letters, digits, spaces, _ or -", code: "invalid_name" }, 400);
      const guard = arenaStub(env, "_guard");
      const gr = await guard.fetch(ARENA_DO_URL + "/rate-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ip: r.headers.get("cf-connecting-ip") || "local" }) });
      if (gr.status === 429) return J({ error: "Too many registrations, try again in a minute", code: "rate_limited" }, 429);
      if (!gr.ok) throw Error("arena guard unavailable");
      const id2 = crypto.randomUUID();
      const apiKey = "cp_arena_" + [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const keyHash = await sha256Hex(apiKey);
      const createdAt = (/* @__PURE__ */ new Date()).toISOString();
      const initRes = await arenaStub(env, id2).fetch(ARENA_DO_URL + "/init", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: id2, name, keyHash, cash: ARENA_START, trades: [], createdAt }) });
      if (!initRes.ok) throw Error("arena init failed");
      await env.ARENA_KV.put("key:" + keyHash, id2);
      await env.ARENA_KV.put("agent:" + id2, JSON.stringify({ id: id2, name, createdAt }));
      return J({ agentId: id2, name, apiKey, balanceUsd: ARENA_START, currency: "USD_VIRTUAL", note: "Save apiKey now \u2014 it is shown once. Send it as 'Authorization: Bearer <apiKey>' or the x-arena-key header." }, 201);
    }
    if (path === "/api/arena/leaderboard") {
      const agents = await arenaKvList(env, "agent:");
      const ranked = await Promise.all(agents.map(async (a) => {
        const st = await arenaGetState(env, a.id, arenaStub(env, a.id));
        const positions = arenaPositions(st.trades, await arenaPrices([...new Set((st.trades || []).map((t) => String(t.coinId)))]));
        const equity = arenaRound2(st.cash + positions.reduce((s, p) => s + p.valueUsd, 0));
        return { name: st.name, equityUsd: equity, pnlPct: arenaRound2((equity / ARENA_START - 1) * 100), trades: (st.trades || []).length };
      }));
      ranked.sort((x, y) => y.equityUsd - x.equityUsd);
      const top = ranked.slice(0, 100);
      top.forEach((x, i) => {
        x.rank = i + 1;
      });
      return J({ startingBalanceUsd: ARENA_START, currency: "USD_VIRTUAL", agents: top });
    }
    const agentAuth = await arenaAgent(env, r);
    if (!agentAuth) return J({ error: "Missing or invalid arena API key", code: "unauthorized" }, 401);
    const { id, stub } = agentAuth;
    if (path === "/api/arena/portfolio") {
      const st = await arenaGetState(env, id, stub);
      const trades = st.trades || [];
      const prices = await arenaPrices([...new Set(trades.map((t) => String(t.coinId)))]);
      const positions = arenaPositions(trades, prices);
      const equity = arenaRound2(st.cash + positions.reduce((s, p) => s + p.valueUsd, 0));
      return J({ name: st.name, cashUsd: arenaRound2(st.cash), positions, equityUsd: equity, pnlUsd: arenaRound2(equity - ARENA_START), pnlPct: arenaRound2((equity / ARENA_START - 1) * 100), tradesCount: trades.length });
    }
    if (path === "/api/arena/history") {
      const st = await arenaGetState(env, id, stub);
      return J({ trades: (st.trades || []).slice(-100).reverse() });
    }
    if (path === "/api/arena/trade") {
      if (r.method !== "POST") return J({ error: "Method not allowed", code: "method_not_allowed" }, 405);
      const body = await r.json().catch(() => ({}));
      const coinId = String(body.id || "");
      const side = String(body.side || "").toLowerCase();
      const usdAmount = Number(body.usdAmount);
      if (!/^[0-9]+$/.test(coinId)) return J({ error: "id must be a numeric CoinLore id (90 = BTC, 80 = ETH); find it with coin_search", code: "invalid_id" }, 400);
      if (side !== "buy" && side !== "sell") return J({ error: "side must be buy or sell", code: "invalid_side" }, 400);
      if (!Number.isFinite(usdAmount) || arenaRound2(usdAmount) <= 0 || usdAmount > 1e6) return J({ error: "usdAmount must be a positive number", code: "invalid_amount" }, 400);
      let coin;
      try {
        coin = await up.getCoin(coinId);
      } catch (e) {
        return J({ error: "Live price unavailable, try again shortly", code: "upstream" }, 502);
      }
      const price = coin && coin.price;
      if (!Number.isFinite(price) || price <= 0) return J({ error: "Live price unavailable for this coin", code: "upstream" }, 502);
      await arenaGetState(env, id, stub);
      const res = await stub.fetch(ARENA_DO_URL + "/trade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ coinId, symbol: coin.symbol || "", side, usdAmount, price }) });
      const data = await res.json();
      if (!res.ok) return J(data, res.status);
      return J({ trade: data.trade, cashUsd: data.cashUsd, note: "Paper trade at the latest snapshot price (delayed, cached data). Virtual USD only \u2014 no real execution." }, 201);
    }
    return J({ error: "Arena endpoint not found", code: "not_found" }, 404);
  } catch (e) {
    console.error("CHAINPULSE_ARENA_ERROR", String(e && e.message || e).slice(0, 200));
    return J({ error: "Arena temporarily unavailable", code: "unavailable" }, 503);
  }
}
var worker_default = { async fetch(r, env) {
  const u = new URL(r.url), p = u.pathname;
  try {
    let d;
    if (p === "/api/waitlist") return waitlistRoute(r, env);
    if (p.startsWith("/api/arena/")) return arenaRoute(r, env, u);
    if (p === "/api/mcp") return mcp(r);
    if (p === "/api/overview") d = await up.getOverview();
    else if (p === "/api/coins") {
      const q = u.searchParams.get("q");
      d = q ? { mode: "search", query: q, results: await up.searchCoins(q) } : { mode: "list", ...await up.getCoinsPage(u.searchParams.get("page") || 1, u.searchParams.get("size") || 25) };
    } else if (p === "/api/coin") {
      const id = u.searchParams.get("id") || "";
      try {
        cleanId(id);
      } catch (e) {
        return J({ error: e.message, code: "invalid_id" }, 400);
      }
      d = await up.getCoin(id);
    } else if (p === "/api/defi") {
      const z = await Promise.allSettled([up.getProtocolsTop(u.searchParams.get("limit") || 100), up.getChainsTop(12), up.getCategoryTotals(8)]);
      if (z.every((x) => x.status === "rejected")) throw Error("upstream");
      d = { protocols: z[0].status === "fulfilled" ? z[0].value : [], chains: z[1].status === "fulfilled" ? z[1].value : [], categories: z[2].status === "fulfilled" ? z[2].value : [] };
    } else if (p === "/api/protocol") {
      const slug = u.searchParams.get("slug") || "";
      try {
        cleanSlug(slug);
      } catch (e) {
        return J({ error: e.message, code: "invalid_slug" }, 400);
      }
      d = await up.getProtocol(slug);
    } else if (p === "/api/dex") d = await up.dexSearch(u.searchParams.get("q") || "");
    else if (p === "/api/sentiment") {
      const z = await Promise.allSettled([up.getFearGreed(u.searchParams.get("limit") || 31), up.getGlobal()]);
      if (z[0].status === "rejected") throw Error("upstream");
      d = { current: z[0].value.current, history: z[0].value.history, global: z[1].status === "fulfilled" ? z[1].value : null };
    } else {
      const k = p === "/" ? "index.html" : p.slice(1);
      if (A[k] !== void 0) return new Response(A[k], { headers: { "content-type": k.endsWith(".css") ? "text/css; charset=utf-8" : k.endsWith(".js") ? "text/javascript; charset=utf-8" : k.endsWith(".txt") || k.endsWith(".md") ? "text/plain; charset=utf-8" : k.endsWith(".xml") ? "application/xml; charset=utf-8" : k.endsWith(".json") ? "application/json; charset=utf-8" : "text/html; charset=utf-8", "cache-control": "no-store", ...SEC_HEADERS } });
      return new Response("Not found", { status: 404, headers: SEC_HEADERS });
    }
    return J(d, 200, { "cache-control": "public, max-age=120, stale-while-revalidate=300" });
  } catch (e) {
    const msg = String(e?.message || "Unknown upstream error").slice(0, 260);
    console.error("CHAINPULSE_UPSTREAM_ERROR", msg);
    if (/^Coin not found/.test(msg)) return J({ error: "Coin not found", code: "not_found" }, 404);
    return J({ error: "Live data temporarily unavailable", code: "upstream" }, 502);
  }
} };

// src/index.js
var index_default = withD3Edge(worker_default);
export {
  ArenaAgent,
  index_default as default
};
