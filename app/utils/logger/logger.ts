const LOG_LEVELS = [
  'verbose',
  'debug',
  'log',
  'warn',
  'error',
  'fatal',
] as const

export type LogLevel = (typeof LOG_LEVELS)[number]

export type LoggerService = {
  log: (message: unknown, ...optionalParams: unknown[]) => void
  error: (message: unknown, ...optionalParams: unknown[]) => void
  warn: (message: unknown, ...optionalParams: unknown[]) => void
  debug?: (message: unknown, ...optionalParams: unknown[]) => void
  verbose?: (message: unknown, ...optionalParams: unknown[]) => void
  fatal?: (message: unknown, ...optionalParams: unknown[]) => void
}

export type ConsoleSink = {
  log: (...args: unknown[]) => void
  info: (...args: unknown[]) => void
  warn: (...args: unknown[]) => void
  error: (...args: unknown[]) => void
  debug: (...args: unknown[]) => void
  table: (tabularData: unknown, properties?: string[]) => void
  dir: (item: unknown, options?: { colors?: boolean, depth?: number | null }) => void
}
export type LoggerOptions = {
  timestamp?: boolean
}

type LogBufferRecord = {
  execute: () => void
}

const ANSI_RESET = '\x1B[0m'

const ANSI_THEMES: Record<LogLevel, string> = {
  verbose: '\x1B[35m',
  debug: '\x1B[34m',
  log: '\x1B[32m',
  warn: '\x1B[33m',
  error: '\x1B[31m',
  fatal: '\x1B[41m\x1B[37m',
}

function createConsoleSink(): ConsoleSink {
  const hostConsole = globalThis.console
  return {
    log: hostConsole.log.bind(hostConsole),
    info: hostConsole.info.bind(hostConsole),
    warn: hostConsole.warn.bind(hostConsole),
    error: hostConsole.error.bind(hostConsole),
    debug: hostConsole.debug.bind(hostConsole),
    table: hostConsole.table.bind(hostConsole),
    dir: hostConsole.dir.bind(hostConsole),
  }
}

let activeConsole: ConsoleSink = createConsoleSink()

function writePayloadItem(sink: ConsoleSink, item: unknown): void {
  if (item === undefined || item === null)
    return

  if (Array.isArray(item) && item.length > 0 && typeof item[0] === 'object' && item[0] !== null) {
    sink.table(item)
    return
  }

  if (typeof item === 'object') {
    sink.dir(item, { colors: true })
    return
  }

  sink.log('   └─>', item)
}

function selectHeaderWriter(sink: ConsoleSink, level: LogLevel): (...args: unknown[]) => void {
  if (level === 'error' || level === 'fatal')
    return sink.error
  if (level === 'warn')
    return sink.warn
  if (level === 'debug' || level === 'verbose')
    return sink.debug
  return sink.log
}

function smartPrettyPrint(
  level: LogLevel,
  context: string | undefined,
  showTimestamp: boolean,
  message: unknown,
  ...optionalParams: unknown[]
): void {
  const timestamp = showTimestamp
    ? `[${new Date().toLocaleTimeString()}] `
    : ''
  const contextStr = context
    ? `[${context}] `
    : ''
  const color = ANSI_THEMES[level]
  const inlineMessage = typeof message === 'string'
    ? ` ${message}`
    : ''
  const header = `${color}${timestamp}DEV ${contextStr}[${level.toUpperCase()}]:${ANSI_RESET}${inlineMessage}`

  selectHeaderWriter(activeConsole, level)(header)

  const payload = typeof message === 'string'
    ? optionalParams
    : [message, ...optionalParams]
  for (const item of payload) {
    writePayloadItem(activeConsole, item)
  }
}

const DefaultPrettyPrinter: LoggerService = {
  log: (msg, ...params) => smartPrettyPrint('log', undefined, true, msg, ...params),
  warn: (msg, ...params) => smartPrettyPrint('warn', undefined, true, msg, ...params),
  error: (msg, ...params) => smartPrettyPrint('error', undefined, true, msg, ...params),
  debug: (msg, ...params) => smartPrettyPrint('debug', undefined, true, msg, ...params),
  verbose: (msg, ...params) => smartPrettyPrint('verbose', undefined, true, msg, ...params),
  fatal: (msg, ...params) => smartPrettyPrint('fatal', undefined, true, msg, ...params),
}

export class Logger implements LoggerService {
  protected context?: string
  protected options: LoggerOptions = { timestamp: true }
  protected localInstanceRef?: LoggerService

  protected static logBuffer: LogBufferRecord[] = []
  protected static staticInstanceRef?: LoggerService = DefaultPrettyPrinter
  protected static logLevels: LogLevel[] = [...LOG_LEVELS]
  private static isBufferAttached = false

  constructor(context?: string, options?: LoggerOptions) {
    this.context = context
    if (options) {
      this.options = {
        ...this.options,
        ...options,
      }
    }
    this.localInstanceRef = Logger.staticInstanceRef
  }

  get localInstance(): LoggerService {
    return this.localInstanceRef ?? Logger.staticInstanceRef ?? DefaultPrettyPrinter
  }

  child(subContext: string): Logger {
    const combinedContext = this.context
      ? `${this.context}:${subContext}`
      : subContext
    return new Logger(combinedContext, this.options)
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('error', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('log', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('warn', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('debug', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('verbose', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('fatal', this.context, this.options.timestamp !== false, this.localInstance, message, optionalParams)
  }

  static error(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('error', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  static log(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('log', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  static warn(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('warn', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  static debug(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('debug', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  static verbose(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('verbose', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  static fatal(message: unknown, ...optionalParams: unknown[]): void {
    Logger.dispatch('fatal', undefined, true, Logger.staticInstanceRef, message, optionalParams)
  }

  private static dispatch(
    level: LogLevel,
    defaultContext: string | undefined,
    showTimestamp: boolean,
    target: LoggerService | undefined,
    message: unknown,
    rawParams: unknown[],
  ): void {
    if (!Logger.isLevelEnabled(level))
      return

    const params = [...rawParams]
    let activeContext = defaultContext
    if (params.length > 0 && typeof params[params.length - 1] === 'string') {
      activeContext = params.pop() as string
    }

    if (Logger.isBufferAttached) {
      Logger.logBuffer.push({
        execute: () => smartPrettyPrint(level, activeContext, showTimestamp, message, ...params),
      })
      return
    }

    const activeTarget = target ?? DefaultPrettyPrinter
    if (activeTarget === DefaultPrettyPrinter) {
      smartPrettyPrint(level, activeContext, showTimestamp, message, ...params)
      return
    }

    const runner = activeTarget[level] ?? activeTarget.log
    runner(message, ...params, activeContext)
  }

  static setConsoleSink(sink: Partial<ConsoleSink>): void {
    activeConsole = {
      ...createConsoleSink(),
      ...sink,
    }
  }

  static setLogLevel(minLevel: string): void {
    if (minLevel === 'disable') {
      Logger.logLevels = []
      return
    }

    const idx = LOG_LEVELS.indexOf(minLevel as LogLevel)
    Logger.logLevels = idx !== -1
      ? [
          ...LOG_LEVELS.slice(idx),
        ]
      : [
          ...LOG_LEVELS.slice(2),
        ]
  }

  static flush(): void {
    while (Logger.logBuffer.length > 0) {
      Logger.logBuffer.shift()?.execute()
    }
    Logger.detachBuffer()
  }

  static attachBuffer(): void {
    Logger.isBufferAttached = true
  }

  static detachBuffer(): void {
    Logger.isBufferAttached = false
  }

  static getTimestamp(): string {
    return new Date().toISOString()
  }

  static overrideLogger(logger: LoggerService | LogLevel[] | boolean): void {
    if (Array.isArray(logger)) {
      Logger.logLevels = logger
      return
    }
    if (logger === false) {
      Logger.logLevels = []
      return
    }
    if (logger === true) {
      Logger.logLevels = [...LOG_LEVELS]
      return
    }
    Logger.staticInstanceRef = logger
  }

  static isLevelEnabled(level: LogLevel): boolean {
    return Logger.logLevels.includes(level)
  }
}
