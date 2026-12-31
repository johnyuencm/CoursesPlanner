import * as cheerio from "cheerio";
import { courseLeafConfig, courseLeafLayout, type CourseLeafLayout } from "../catalog-service/courseleaf";
import { placeholderText } from "../lib/placeholder-course";
import { programCourseCodes, requirementView } from "../lib/requirements-v2";
import type {
  BreadthCategory,
  Course,
  DegreeRequirementV2,
  RequirementExpression,
} from "../lib/types";

export const PROGRAM_URL =
  "https://catalog.northeastern.edu/graduate/computer-information-science/computer-science/computer-science-mscs-sea/#programrequirementstext";

const normalize = (value: string) => value.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const normalizeCode = (value: string) => normalize(value).toUpperCase();

// The parser reads CourseLeaf HTML. Each function takes a college layout (catalog-service/courseleaf.ts).
// The default is Northeastern, the college of the tests and of the committed snapshots.
const NORTHEASTERN = courseLeafLayout(courseLeafConfig("northeastern"));

interface Token {
  type: "course" | "unknown" | "and" | "or" | "lparen" | "rparen";
  expression?: RequirementExpression;
}

/** A grade floor at the start of `text`, such as "with a minimum grade of C- (Graduate)": the grade and the matched length. */
function minimumGradeAt(text: string): { grade: string; length: number } | undefined {
  const match = text.match(/^\s*with\s+a\s+minimum\s+grade\s+of\s+([A-Z](?:[+\u2212\u2013-])?)/i);
  if (!match) return undefined;
  let grade = match[1].replace(/[\u2212\u2013]/g, "-").toUpperCase();
  let length = match[0].length;
  // "C- (Graduate)": the level qualifies the grade floor; it is not a separate clause.
  const level = text.slice(length).match(/^\s*\(\s*(graduate|undergraduate)\s*\)/i);
  if (level) {
    grade += ` (${level[1][0].toUpperCase()}${level[1].slice(1).toLowerCase()})`;
    length += level[0].length;
  }
  return { grade, length };
}

function tokenizeRequirement(input: string, { grammar, codeAtStart }: CourseLeafLayout): Token[] {
  const tokens: Token[] = [];
  let index = 0;

  while (index < input.length) {
    const rest = input.slice(index);
    const whitespace = rest.match(/^\s+/)?.[0];
    if (whitespace) {
      index += whitespace.length;
      continue;
    }
    if (rest[0] === "(") {
      tokens.push({ type: "lparen" });
      index += 1;
      continue;
    }
    if (rest[0] === ")") {
      tokens.push({ type: "rparen" });
      index += 1;
      continue;
    }
    if (rest[0] === ";") {
      tokens.push({ type: "and" });
      index += 1;
      continue;
    }
    const operator = rest.match(/^(and|or)\b/i);
    if (operator) {
      tokens.push({ type: operator[1].toLowerCase() as "and" | "or" });
      index += operator[0].length;
      continue;
    }

    const courseMatch = rest.match(codeAtStart);
    const code = courseMatch && grammar.normalize(courseMatch[0]);
    if (courseMatch && code) {
      index += courseMatch[0].length;
      let minimumGrade: string | undefined;
      let concurrent = false;
      // The catalog puts the grade floor before or after the concurrency note (#165).
      while (true) {
        const grade = minimumGradeAt(input.slice(index));
        if (grade) {
          minimumGrade = grade.grade;
          index += grade.length;
          continue;
        }
        const note = input.slice(index).match(
          /^\s*,?\s*(?:\(\s*)?(?:(?:which|that)\s+)?(?:may|can)\s+be\s+taken\s+concurrently(?:\s*\))?/i,
        );
        if (!note) break;
        concurrent = true;
        index += note[0].length;
      }

      tokens.push({
        type: "course",
        expression: {
          type: "course",
          code,
          ...(minimumGrade ? { minimumGrade } : {}),
          ...(concurrent ? { concurrent: true } : {}),
        },
      });
      continue;
    }

    // A grade floor with no course right before it (after ")" or as the whole text): nothing to attach it to, so drop it (#165).
    // Next to "and", "or" or ";" it stays an unknown node: a drop there leaves a dangling operator, and the whole text turns unknown.
    const orphanGrade = minimumGradeAt(rest);
    const previous = tokens.at(-1)?.type;
    if (
      orphanGrade &&
      (previous === "rparen" || (previous === undefined && !input.slice(index + orphanGrade.length).trim()))
    ) {
      index += orphanGrade.length;
      continue;
    }
    // A kept floor is one unknown node of its own length. The text scan below runs to the next operator and took the course code after the floor (issue 206).
    if (orphanGrade) {
      const text = normalize(input.slice(index, index + orphanGrade.length));
      tokens.push({ type: "unknown", expression: { type: "unknown", text } });
      index += orphanGrade.length;
      continue;
    }

    let end = index + 1;
    while (end < input.length) {
      const candidate = input.slice(end);
      if (
        candidate[0] === "(" ||
        candidate[0] === ")" ||
        candidate[0] === ";" ||
        /^(and|or)\b/i.test(candidate)
      ) {
        break;
      }
      end += 1;
    }
    const text = normalize(input.slice(index, end));
    if (text) tokens.push({ type: "unknown", expression: { type: "unknown", text } });
    index = end;
  }

  return tokens;
}

const startsExpression = (token: Token | undefined) =>
  token?.type === "course" || token?.type === "unknown" || token?.type === "lparen";

export function parseRequirement(text: string, layout: CourseLeafLayout = NORTHEASTERN): RequirementExpression {
  const original = normalize(text.replace(/^(?:pre|co)requisite\(s\):\s*/i, ""));
  if (!original || /^(?:none|n\/a)$/i.test(original)) return { type: "none" };

  const tokens = tokenizeRequirement(original, layout);
  // Only dropped clauses, such as a lone grade floor: no requirement is left.
  if (tokens.length === 0) return { type: "none" };
  let position = 0;

  const combine = (
    type: "all" | "any",
    left: RequirementExpression,
    right: RequirementExpression,
  ): RequirementExpression => ({ type, items: [left, right] });

  const primary = (): RequirementExpression => {
    const token = tokens[position++];
    if (!token) throw new Error("Expected a requirement");
    if (token.type === "course" || token.type === "unknown") return token.expression!;
    if (token.type === "lparen") {
      const expression = orExpression();
      if (tokens[position]?.type !== "rparen") throw new Error("Unclosed parenthesis");
      position += 1;
      return expression;
    }
    throw new Error(`Unexpected token ${token.type}`);
  };

  const andExpression = (): RequirementExpression => {
    let left = primary();
    while (tokens[position]?.type === "and" || startsExpression(tokens[position])) {
      if (tokens[position]?.type === "and") position += 1;
      left = combine("all", left, primary());
    }
    return left;
  };

  const orExpression = (): RequirementExpression => {
    let left = andExpression();
    while (tokens[position]?.type === "or") {
      position += 1;
      left = combine("any", left, andExpression());
    }
    return left;
  };

  try {
    const expression = orExpression();
    if (position !== tokens.length) throw new Error("Trailing requirement syntax");
    return expression;
  } catch {
    return { type: "unknown", text: original };
  }
}

function expressionCodes(expression: RequirementExpression, output = new Set<string>()): Set<string> {
  if (expression.type === "course") output.add(expression.code);
  if (expression.type === "all" || expression.type === "any") {
    for (const item of expression.items) expressionCodes(item, output);
  }
  return output;
}

function unknownTexts(expression: RequirementExpression, output: string[] = []): string[] {
  if (expression.type === "unknown") output.push(expression.text);
  if (expression.type === "all" || expression.type === "any") {
    for (const item of expression.items) unknownTexts(item, output);
  }
  return output;
}

const TOPIC_RULES = [
  ["Robotics", /\brobot(?:ic|ics)?\b|autonomous (?:robot|system)/i],
  [
    "AI / ML",
    /artificial intelligence|machine learning|deep learning|neural|natural language|generative ai|reinforcement learning|pattern recognition|computer vision/i,
  ],
  ["Systems", /operating system|distributed system|computer system|cloud computing|parallel processing|compiler|systems architecture/i],
  [
    "Software Engineering",
    /software engineering|software development|programming language|web development|mobile application|program design|human[- ]computer interaction/i,
  ],
  ["Data", /\bdata(?:base| mining| science| visualization)?\b|information retrieval|visualization/i],
  [
    "Networks / Security",
    /\bnetwork(?:ing|s)?\b|security|cybersecurity|cryptograph|privacy|forensic|vulnerabilit/i,
  ],
] as const;

function inferTopics(title: string, description: string): string[] {
  const text = `${title} ${description}`;
  return TOPIC_RULES.filter(([, pattern]) => pattern.test(text)).map(([topic]) => topic);
}

function parseCredits(value: string): { credits: number; maxCredits?: number } {
  const numbers = value.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (!numbers.length || numbers.some((number) => !Number.isFinite(number))) {
    throw new Error(`Unrecognized credit value: ${value}`);
  }
  const credits = Math.min(...numbers);
  const maxCredits = Math.max(...numbers);
  return maxCredits === credits ? { credits } : { credits, maxCredits };
}

export function parseCourses(html: string, officialUrl: string, layout: CourseLeafLayout = NORTHEASTERN): Course[] {
  const { grammar, titleLine: titleLinePattern } = layout;
  const selectors = layout.config.selectors;
  const $ = cheerio.load(html);
  const blocks = $(selectors.courseBlock);
  if (!blocks.length) throw new Error(`No course blocks found in ${officialUrl}`);

  const courses: Course[] = [];
  blocks.each((_index, element) => {
    const block = $(element);
    const titleLine = normalize(block.find(selectors.courseTitle).first().text());
    const match = titleLine.match(titleLinePattern);
    const code = match && grammar.normalize(match[1]);
    if (!match || !code) throw new Error(`Unrecognized course title line in ${officialUrl}: ${titleLine}`);

    const title = normalize(match[2]);
    const creditRange = parseCredits(match[3]);
    const description = normalize(block.find(selectors.courseDescription).first().text());
    let prerequisiteText = "";
    let corequisiteText = "";

    block.find(selectors.courseExtra).each((_extraIndex, extraElement) => {
      const extra = $(extraElement);
      const label = normalize(extra.find("strong").first().text());
      const fullText = normalize(extra.text());
      const value = normalize(fullText.slice(label.length));
      if (/^Prerequisite\(s\):?$/i.test(label)) prerequisiteText = value;
      if (/^Corequisite\(s\):?$/i.test(label)) corequisiteText = value;
    });

    const prerequisites = parseRequirement(prerequisiteText, layout);
    const corequisites = parseRequirement(corequisiteText, layout);
    const uncertainties = [
      ...unknownTexts(prerequisites).map(
        (unknown) => `Prerequisite clause not fully understood: ${unknown}`,
      ),
      ...unknownTexts(corequisites).map(
        (unknown) => `Corequisite clause not fully understood: ${unknown}`,
      ),
    ];
    const blockAnchor = block.attr("id");

    courses.push({
      code,
      title,
      ...creditRange,
      description,
      prerequisites,
      corequisites,
      prerequisiteText,
      corequisiteText,
      prerequisiteCodes: [...expressionCodes(prerequisites)].sort(),
      corequisiteCodes: [...expressionCodes(corequisites)].sort(),
      unlocks: [],
      breadthCategories: [],
      requirementType: "external",
      electiveEligible: false,
      topics: inferTopics(title, description),
      officialUrl: blockAnchor ? `${officialUrl.replace(/#.*$/, "")}#${blockAnchor}` : officialUrl,
      uncertainties,
    });
  });

  const duplicates = courses.filter(
    (course, index) => courses.findIndex((candidate) => candidate.code === course.code) !== index,
  );
  if (duplicates.length) throw new Error(`Duplicate course blocks: ${duplicates.map(({ code }) => code).join(", ")}`);
  return courses;
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

function parseCount(value: string, context: string): number {
  const normalized = value.toLowerCase();
  const count = /^\d+$/.test(normalized) ? Number(normalized) : NUMBER_WORDS[normalized];
  if (!Number.isInteger(count)) throw new Error(`Unrecognized ${context} count: ${value}`);
  return count;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseProgramRequirements(
  html: string,
  officialUrl = PROGRAM_URL,
  lastUpdated = new Date().toISOString(),
  layout: CourseLeafLayout = NORTHEASTERN,
): DegreeRequirementV2 {
  const selectors = layout.config.selectors;
  const $ = cheerio.load(html);
  const root = $(selectors.programRequirements);
  if (!root.length) throw new Error("Program requirements container not found");

  const findHeading = (pattern: RegExp) =>
    root.find("h2").filter((_index, element) => pattern.test(normalize($(element).text()))).first();
  const findTable = (pattern: RegExp) => {
    const heading = findHeading(pattern);
    if (!heading.length) throw new Error(`Required program section not found: ${pattern.source}`);
    const table = heading.nextAll("table").first();
    if (!table.length) throw new Error(`Course table missing after ${normalize(heading.text())}`);
    return table;
  };
  const codesIn = (scope: ReturnType<typeof findTable>) =>
    scope
      .find("td.codecol")
      .find(selectors.codeLink)
      .map((_index, element) => normalizeCode($(element).text()))
      .get()
      .filter(Boolean);

  const coreTable = findTable(/^Core Requirements$/i);
  const breadthTable = findTable(/^Breadth Areas$/i);
  const electiveTable = findTable(/^Electives$/i);
  const coreCourses = [...new Set(codesIn(coreTable))];
  if (!coreCourses.length) throw new Error("No core courses found");

  const breadthRuleRow = breadthTable
    .find("tr")
    .filter((_index, element) => $(element).find(".courselistcomment:not(.areaheader)").length > 0)
    .first();
  const breadthRule = normalize(breadthRuleRow.find(".courselistcomment").text());
  const breadthMatch = breadthRule.match(
    /complete\s+([a-z\d]+)\s+courses?\s+from\s+at\s+least\s+([a-z\d]+)\s+of\s+the\s+following\s+breadth\s+areas/i,
  );
  if (!breadthMatch) throw new Error(`Unrecognized breadth rule: ${breadthRule || "missing"}`);
  const coursesRequired = parseCount(breadthMatch[1], "breadth course");
  const minCategories = parseCount(breadthMatch[2], "breadth category");
  const breadthCredits = Number(normalize(breadthRuleRow.find(selectors.credits).text()));
  if (!Number.isFinite(breadthCredits) || breadthCredits <= 0) {
    throw new Error(`Unrecognized breadth credit requirement: ${breadthRuleRow.text()}`);
  }

  const categories: BreadthCategory[] = [];
  let currentCategory: BreadthCategory | undefined;
  breadthTable.find("tbody tr").each((_index, element) => {
    const row = $(element);
    const categoryName = normalize(row.find(".courselistcomment.areaheader").text());
    if (categoryName) {
      currentCategory = { id: slug(categoryName), name: categoryName, courses: [] };
      categories.push(currentCategory);
      return;
    }
    const rowCodes = codesIn(row as ReturnType<typeof findTable>);
    if (rowCodes.length && !currentCategory) {
      throw new Error(`Breadth courses found before a category header: ${rowCodes.join(", ")}`);
    }
    currentCategory?.courses.push(...rowCodes);
  });
  if (!categories.length || categories.some((category) => !category.courses.length)) {
    throw new Error("Breadth categories or their positional course mappings are missing");
  }
  if (minCategories > categories.length || coursesRequired < minCategories) {
    throw new Error(`Inconsistent breadth rule: ${breadthRule}`);
  }

  const electiveRuleRow = electiveTable
    .find("tr")
    .filter((_index, element) => $(element).find(".courselistcomment").length > 0)
    .first();
  const electiveRule = normalize(electiveRuleRow.find(".courselistcomment").text());
  if (!/breadth area courses?\s+and\/or\s+the following/i.test(electiveRule)) {
    throw new Error(`Unrecognized elective eligibility rule: ${electiveRule || "missing"}`);
  }
  const electiveMatch = electiveRule.match(/complete\s+(\d+(?:\.\d+)?)\s+semester hours/i);
  const electiveCredits = electiveMatch ? Number(electiveMatch[1]) : Number.NaN;
  if (!Number.isFinite(electiveCredits) || electiveCredits <= 0) {
    throw new Error(`Unrecognized elective credit requirement: ${electiveRule}`);
  }
  const breadthCourses = categories.flatMap((category) => category.courses);
  const eligibleElectives = [...new Set([...breadthCourses, ...codesIn(electiveTable)])];

  const creditHeading = findHeading(/^Program Credit\/GPA Requirements$/i);
  if (!creditHeading.length) throw new Error("Program Credit/GPA Requirements section not found");
  const creditRule = normalize(creditHeading.next("p").text());
  const totalMatch = creditRule.match(/(\d+(?:\.\d+)?)\s+total semester hours required/i);
  const gpaMatch = creditRule.match(/minimum\s+(\d+(?:\.\d+)?)\s+gpa required/i);
  if (!totalMatch || !gpaMatch) throw new Error(`Unrecognized total credit/GPA rule: ${creditRule}`);
  const totalCredits = Number(totalMatch[1]);
  const minimumGpa = Number(gpaMatch[1]);

  const title = normalize($(selectors.programName).first().text());
  const editionText = normalize($("h2.edition").first().text() || $("header .dec h2").first().text());
  const edition = editionText.match(/20\d{2}\s*[-–]\s*20\d{2}/)?.[0]?.replace(/\s+/g, "");
  if (!title || !edition) throw new Error("Program name or catalog edition not found");

  const coreCredits = coreTable
    .find("tbody tr")
    .find(selectors.credits)
    .map((_index, element) => Number(normalize($(element).text())))
    .get()
    .filter(Number.isFinite)
    .reduce((sum, value) => sum + value, 0);
  const uncertainties = [
    "The catalog does not specify term offerings or Seattle-specific section availability.",
  ];
  if (coreCredits + breadthCredits + electiveCredits !== totalCredits) {
    uncertainties.push(
      `Parsed section credits total ${coreCredits + breadthCredits + electiveCredits}, while the program total is ${totalCredits}.`,
    );
  }

  const introductoryRules = root
    .children("p")
    .slice(0, 2)
    .map((_index, element) => normalize($(element).text()))
    .get()
    .filter(Boolean);

  const rawRules = [...introductoryRules, breadthRule, electiveRule, creditRule];
  const rule = (pattern: RegExp) => rawRules.find((text) => pattern.test(text)) ?? "";
  return {
    version: 2,
    name: title,
    catalogYear: edition,
    minimumGpa,
    officialUrl,
    uncertainties,
    lastUpdated,
    root: {
      kind: "all",
      id: "program",
      label: title,
      rawText: rule(/complete all courses/i),
      children: [
        { kind: "choose-courses", id: "core", label: "Core requirements", rawText: "", count: coreCourses.length, courses: coreCourses },
        {
          kind: "choose-areas",
          id: "breadth",
          label: "Breadth areas",
          rawText: rule(/from at least/i),
          count: coursesRequired,
          minAreas: minCategories,
          credits: breadthCredits,
          areas: categories,
        },
        {
          // The catalog lets breadth-area courses that breadth did not use count here.
          kind: "choose-credits",
          id: "electives",
          label: "Electives",
          rawText: rule(/semester hours from/i),
          credits: electiveCredits,
          courses: eligibleElectives,
        },
        { kind: "total-credits", id: "total", label: "Total credits", rawText: rule(/total semester hours/i), credits: totalCredits },
      ],
    },
  };
}

function externalPlaceholder(code: string, placeholderUrl: string): Course {
  const unavailable = placeholderText(code);
  return {
    code,
    title: `External course (${code})`,
    credits: 0,
    description: unavailable,
    prerequisites: { type: "unknown", text: unavailable },
    corequisites: { type: "unknown", text: unavailable },
    prerequisiteText: unavailable,
    corequisiteText: unavailable,
    prerequisiteCodes: [],
    corequisiteCodes: [],
    unlocks: [],
    breadthCategories: [],
    requirementType: "external",
    electiveEligible: false,
    topics: [],
    officialUrl: placeholderUrl,
    uncertainties: [unavailable, "Credits are unknown; zero is a placeholder and must not be counted."],
  };
}

function buildScopedCourseGraph(
  courses: Course[],
  listedCodes: Iterable<string>,
  placeholderUrl: string,
  classification: (
    code: string,
  ) => Pick<Course, "breadthCategories" | "requirementType" | "electiveEligible">,
): Course[] {
  const parsed = new Map<string, Course>();
  for (const course of courses) {
    if (parsed.has(course.code)) throw new Error(`Duplicate parsed course: ${course.code}`);
    parsed.set(course.code, course);
  }

  const keep = new Set(listedCodes);
  let growing = true;
  while (growing) {
    growing = false;
    for (const code of [...keep]) {
      const course = parsed.get(code);
      if (!course) continue;
      for (const dependency of [...course.prerequisiteCodes, ...course.corequisiteCodes]) {
        if (!keep.has(dependency)) {
          keep.add(dependency);
          growing = true;
        }
      }
    }
  }

  const byCode = new Map<string, Course>();
  for (const code of keep) {
    const course = parsed.get(code);
    byCode.set(code, course ? { ...course, unlocks: [] } : externalPlaceholder(code, placeholderUrl));
  }

  const unlocks = new Map<string, Set<string>>();
  for (const course of byCode.values()) {
    for (const code of course.prerequisiteCodes) {
      if (!unlocks.has(code)) unlocks.set(code, new Set());
      unlocks.get(code)!.add(course.code);
    }
  }

  return [...byCode.values()]
    .map((course): Course => ({
      ...course,
      ...classification(course.code),
      unlocks: [...(unlocks.get(course.code) ?? [])].sort(),
    }))
    .sort((left, right) => left.code.localeCompare(right.code, undefined, { numeric: true }));
}

export function buildCourseGraph(
  courses: Course[],
  requirements: DegreeRequirementV2,
  layout: CourseLeafLayout = NORTHEASTERN,
): Course[] {
  const view = requirementView(requirements);
  const coreCodes = new Set(view.core);
  const electiveCodes = new Set(view.electiveCourses);
  const categoryIdsByCourse = new Map<string, string[]>();
  for (const category of view.areas) {
    for (const code of category.courses) {
      categoryIdsByCourse.set(code, [...(categoryIdsByCourse.get(code) ?? []), category.id]);
    }
  }
  return buildScopedCourseGraph(
    courses,
    programCourseCodes(requirements),
    layout.placeholderUrl,
    (code) => {
      const breadthCategories = categoryIdsByCourse.get(code) ?? [];
      return {
        breadthCategories,
        requirementType: coreCodes.has(code)
          ? "core"
          : breadthCategories.length
            ? "breadth"
            : electiveCodes.has(code)
              ? "elective"
              : "external",
        electiveEligible: electiveCodes.has(code),
      };
    },
  );
}

export function buildRoadmapCourseGraph(
  courses: Course[],
  programCourseCodes: Iterable<string>,
  layout: CourseLeafLayout = NORTHEASTERN,
): Course[] {
  const programCodes = new Set(programCourseCodes);
  return buildScopedCourseGraph(courses, programCodes, layout.placeholderUrl, (code) => ({
    breadthCategories: [],
    requirementType: programCodes.has(code) ? "program" : "external",
    electiveEligible: false,
  }));
}
