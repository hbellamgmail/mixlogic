import { defaultRulesEngine } from "./default-rules";
import { formatCopilotHarnessReport, runCopilotHarness } from "./harness";
import { createCopilotHarnessScenarios } from "./scenarios";

const report = runCopilotHarness(createCopilotHarnessScenarios(), defaultRulesEngine);

console.log(formatCopilotHarnessReport(report));

if (!report.passed) {
  process.exitCode = 1;
}
