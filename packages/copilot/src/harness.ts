import type { CopilotSuggestion } from "@dcop/types";

import type { RulesEngine, RulesEvaluationInput } from "./rules-engine";

export interface SuggestionExpectation {
  type: CopilotSuggestion["type"];
  severity?: CopilotSuggestion["severity"];
  titleIncludes?: string;
  relatedTruckIds?: string[];
  relatedTicketIds?: string[];
  relatedPlantIds?: string[];
}

export interface ScenarioExpectations {
  required?: SuggestionExpectation[];
  forbidden?: SuggestionExpectation[];
  minSuggestionCount?: number;
  maxSuggestionCount?: number;
}

export interface CopilotHarnessScenario {
  id: string;
  title: string;
  description: string;
  input: RulesEvaluationInput;
  expectations: ScenarioExpectations;
}

export interface CopilotHarnessScenarioResult {
  scenarioId: string;
  title: string;
  passed: boolean;
  suggestions: CopilotSuggestion[];
  checks: string[];
}

export interface CopilotHarnessReport {
  passed: boolean;
  scenariosPassed: number;
  scenariosFailed: number;
  scenarioResults: CopilotHarnessScenarioResult[];
}

function includesAll(source: string[] | undefined, expected: string[] | undefined) {
  if (!expected || expected.length === 0) {
    return true;
  }

  if (!source || source.length === 0) {
    return false;
  }

  return expected.every((candidate) => source.includes(candidate));
}

function matchesExpectation(expectation: SuggestionExpectation, suggestion: CopilotSuggestion) {
  if (expectation.type !== suggestion.type) {
    return false;
  }

  if (expectation.severity && expectation.severity !== suggestion.severity) {
    return false;
  }

  if (
    expectation.titleIncludes &&
    !suggestion.title.toLowerCase().includes(expectation.titleIncludes.toLowerCase())
  ) {
    return false;
  }

  if (!includesAll(suggestion.relatedEntities.truckIds, expectation.relatedTruckIds)) {
    return false;
  }

  if (!includesAll(suggestion.relatedEntities.ticketIds, expectation.relatedTicketIds)) {
    return false;
  }

  if (!includesAll(suggestion.relatedEntities.plantIds, expectation.relatedPlantIds)) {
    return false;
  }

  return true;
}

function summarizeSuggestion(suggestion: CopilotSuggestion) {
  return `${suggestion.type}:${suggestion.severity}`;
}

export function runCopilotHarness(
  scenarios: CopilotHarnessScenario[],
  engine: RulesEngine,
): CopilotHarnessReport {
  const scenarioResults = scenarios.map<CopilotHarnessScenarioResult>((scenario) => {
    const suggestions = engine.evaluate(scenario.input);
    const checks: string[] = [];
    let passed = true;

    for (const expectation of scenario.expectations.required ?? []) {
      const matched = suggestions.some((suggestion) => matchesExpectation(expectation, suggestion));
      if (!matched) {
        passed = false;
      }
      checks.push(
        matched
          ? `required ${expectation.type} matched`
          : `missing required ${expectation.type}`,
      );
    }

    for (const expectation of scenario.expectations.forbidden ?? []) {
      const matched = suggestions.some((suggestion) => matchesExpectation(expectation, suggestion));
      if (matched) {
        passed = false;
      }
      checks.push(
        matched
          ? `forbidden ${expectation.type} was emitted`
          : `forbidden ${expectation.type} absent`,
      );
    }

    if (typeof scenario.expectations.minSuggestionCount === "number") {
      if (suggestions.length < scenario.expectations.minSuggestionCount) {
        passed = false;
      }
      checks.push(
        suggestions.length >= scenario.expectations.minSuggestionCount
          ? `minimum suggestion count satisfied (${suggestions.length})`
          : `expected at least ${scenario.expectations.minSuggestionCount} suggestions but saw ${suggestions.length}`,
      );
    }

    if (typeof scenario.expectations.maxSuggestionCount === "number") {
      if (suggestions.length > scenario.expectations.maxSuggestionCount) {
        passed = false;
      }
      checks.push(
        suggestions.length <= scenario.expectations.maxSuggestionCount
          ? `maximum suggestion count satisfied (${suggestions.length})`
          : `expected at most ${scenario.expectations.maxSuggestionCount} suggestions but saw ${suggestions.length}`,
      );
    }

    return {
      scenarioId: scenario.id,
      title: scenario.title,
      passed,
      suggestions,
      checks,
    };
  });

  const scenariosPassed = scenarioResults.filter((result) => result.passed).length;

  return {
    passed: scenariosPassed === scenarioResults.length,
    scenariosPassed,
    scenariosFailed: scenarioResults.length - scenariosPassed,
    scenarioResults,
  };
}

export function formatCopilotHarnessReport(report: CopilotHarnessReport) {
  const lines: string[] = [];

  for (const result of report.scenarioResults) {
    lines.push(`${result.passed ? "PASS" : "FAIL"} ${result.scenarioId} - ${result.title}`);
    lines.push(
      `  suggestions: ${result.suggestions.length > 0 ? result.suggestions.map(summarizeSuggestion).join(", ") : "none"}`,
    );

    for (const check of result.checks) {
      lines.push(`  ${check}`);
    }
  }

  lines.push("");
  lines.push(`Summary: ${report.scenariosPassed} passed, ${report.scenariosFailed} failed`);

  return lines.join("\n");
}
