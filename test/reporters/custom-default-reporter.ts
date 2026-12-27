import chalk from "chalk";
import type { UserConsoleLog } from "vitest";
import { DefaultReporter, type TestCase, type TestModule, type TestState, type TestSuite } from "vitest/node";
import { TEST_BARRIER_COLOR, TEST_FILE_COLOR, TEST_NAME_COLOR, VITEST_PINK_COLOR } from "../../src/constants/colors.ts";
import { IS_DEBUG } from "../constants.ts";

const TEST_END_BARRIER = chalk.bold.hex(TEST_BARRIER_COLOR)("==================");

// NB: If we ever want to use benchmark support, we will need to move the console log overriding to a mixin (different reporter base classes)

/**
 * Custom Vitest reporter that strips Vitest's per-log headers and stack traces,
 * and batches each test's console output between start/end banners so parallel test shards stay separate.
 * @remarks
 * Debug sessions ({@linkcode IS_DEBUG}) will stream instead of buffering until test completion.
 */
export class CustomDefaultReporter extends DefaultReporter {
  public override onTestCaseReady(testCase: TestCase): void {
    super.onTestCaseReady(testCase);
    if (this.shouldStreamLive) {
      this.writeStdout(formatTestStart(testCase));
    }
  }

  public override onUserConsoleLog(log: UserConsoleLog, taskState?: TestState): void {
    if (!this.shouldLog(log, taskState)) {
      return;
    }

    // Defer task-scoped logs until the owning test/suite/module finishes
    if (!this.shouldStreamLive && taskState === undefined && log.taskId && this.ctx.state.idMap.has(log.taskId)) {
      return;
    }

    this.writeLog(log);
  }

  public override onTestCaseResult(testCase: TestCase): void {
    const state = testCase.result().state;
    if (this.shouldPrintTest(state)) {
      if (!this.shouldStreamLive) {
        this.writeStdout(formatTestStart(testCase));
        this.flushLogs(testCase.logs(), state);
      }
      this.writeStdout(formatTestEnd(testCase, this.ctx.config.testTimeout));
    }

    super.onTestCaseResult(testCase);
  }

  public override onTestSuiteResult(testSuite: TestSuite): void {
    if (!this.shouldStreamLive) {
      const state = testSuite.state() === "failed" ? "failed" : "passed";
      this.flushLogs(testSuite.logs(), state);
    }

    super.onTestSuiteResult(testSuite);
  }

  public override onTestModuleEnd(testModule: TestModule): void {
    if (!this.shouldStreamLive) {
      const state = testModule.state() === "failed" ? "failed" : "passed";
      this.flushLogs(testModule.logs(), state);
    }

    super.onTestModuleEnd(testModule);
  }

  // Suppress `BaseReporter`'s default `passed-only` log replay, since this reporter flushes batched logs directly
  protected override logFailedTask(): void {}

  private get shouldStreamLive(): boolean {
    return IS_DEBUG && !this.silent;
  }

  private shouldPrintTest(state: TestState): boolean {
    if (this.silent === true) {
      return false;
    }
    if (this.silent === "passed-only") {
      return state === "failed";
    }
    return state === "passed" || state === "failed";
  }

  private flushLogs(logs: readonly UserConsoleLog[], taskState: TestState): void {
    for (const log of logs) {
      if (this.shouldLog(log, taskState)) {
        this.writeLog(log);
      }
    }
  }

  /**
   * Write a single console log entry to the matching stream.
   * @param log - The {@linkcode UserConsoleLog} to write
   */
  private writeLog(log: UserConsoleLog): void {
    const output = log.type === "stdout" ? this.ctx.logger.outputStream : this.ctx.logger.errorStream;
    output.write(log.content);
  }

  /**
   * Write a line to Vitest's stdout stream.
   * @param message - The text to write
   */
  private writeStdout(message: string): void {
    this.ctx.logger.outputStream.write(`${message}\n`);
  }
}

// #region Formatting Helpers

/**
 * Format the start banner for a test case.
 * @param testCase - The {@linkcode TestCase} being logged
 * @returns The formatted banner string.
 */
function formatTestStart(testCase: TestCase): string {
  return `${TEST_END_BARRIER}\n${chalk.dim("> ")}${chalk.hex(VITEST_PINK_COLOR)("Starting test: ")}${chalk.hex(TEST_NAME_COLOR)(testCase.fullName)}`;
}

/**
 * Format the completion banner (name, result, duration, and clickable file location) for a test case.
 * @param testCase - The finished {@linkcode TestCase}
 * @param testTimeout - The configured test timeout in milliseconds, used to distinguish timeouts from other failures
 * @returns The formatted completion banner string.
 */
function formatTestEnd(testCase: TestCase, testTimeout: number): string {
  const diagnostic = testCase.diagnostic();
  const resultStr = getResultStr(testCase.result().state, diagnostic?.duration, testTimeout);
  const durationStr = getDurationSuffix(diagnostic?.duration, diagnostic?.slow);
  const fileLocation =
    testCase.module.relativeModuleId
    + (testCase.location ? `:${testCase.location.line}:${testCase.location.column}` : "");

  return `${chalk.dim("> ")}${chalk.black.bgHex(VITEST_PINK_COLOR)(" Test finished! ")}
    Name: ${chalk.hex(TEST_NAME_COLOR)(testCase.fullName)}
    Result: ${resultStr}${durationStr}
    File: ${chalk.hex(TEST_FILE_COLOR)(fileLocation)}`;
}

/**
 * Format the status badge for a finished test.
 * @param state - The finished {@linkcode TestState}
 * @param duration - The test's recorded duration in milliseconds, if available
 * @param testTimeout - The configured test timeout in milliseconds
 * @returns The colored status string.
 */
function getResultStr(state: TestState, duration: number | undefined, testTimeout: number): string {
  if (state !== "passed" && state !== "failed") {
    return "Unknown";
  }

  if (state === "passed") {
    return chalk.green.bold("✓ Passed");
  }

  return (duration ?? 0) >= testTimeout ? chalk.cyan.bold("◴ Timed out") : chalk.red.bold("✗ Failed");
}

/**
 * Format the duration suffix for a finished test.
 * @param duration - The test's recorded duration in milliseconds, if available
 * @param isSlow - Whether Vitest flagged the test as exceeding `slowTestThreshold`
 * @returns An appropriately colored duration suffix, or an empty string if no duration is available.
 */
function getDurationSuffix(duration: number | undefined, isSlow: boolean | undefined): string {
  if (duration === undefined) {
    return "";
  }

  const color = isSlow ? chalk.yellow : chalk.green;
  return ` ${chalk.dim("in")} ${color(Math.round(duration))}${chalk.dim("ms")}`;
}

// #endregion Formatting Helpers
