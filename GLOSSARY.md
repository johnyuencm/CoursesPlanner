# CoursesPlanner

A planner for university programs. It shows the prerequisite map of a program and checks the plan of a student.

## Language

**Plan check**:
A check that the planner runs on the plan of a student, on every tier. Each plan check finds one kind of problem, for example an unmet prerequisite or a duplicate course.
_Avoid_: audit, plan audit

**Degree audit**:
A check of a plan against the modeled degree rules of a program. Only an **Audit tier** program has a degree audit, in addition to its **Plan checks**.
_Avoid_: plan checks

**Audit tier**:
A program whose degree rules are all modeled, so the planner gives a **Degree audit**.

**Map tier**:
A program whose degree rules are not all modeled. The planner gives the prerequisite map and the **Plan checks**, but no **Degree audit**.
_Avoid_: audit, in any text for a Map tier program

**Term calendar**:
How a program divides its academic year into terms: semesters or quarters. A catalog snapshot names it in `termCalendar`. With no term calendar, the planner uses semesters. A quarter plan has a Winter term between Fall and Spring.

**Credit unit**:
The unit of every credit number in a catalog snapshot: semester hours, quarter units or MIT units. A catalog snapshot names it in `creditUnit`. With no credit unit, the planner uses semester hours. Pages say "credits" for semester hours and "units" for quarter units and MIT units.

**Catalog edition**:
The catalog year that the rules of a program come from, for example 2026-2027. A catalog snapshot names it in `requirements.catalogYear`. A plan backup names it in `edition`, so a restore can warn that some rules may have changed.
_Avoid_: snapshot date. The `edition` of the snapshot manifest is the snapshot date (`lastUpdated`), not the catalog edition.

**Placeholder course**:
A course that a program or a prerequisite rule names, but that the cached department sources do not describe. The catalog data keeps its code, with placeholder values for its credits, text and rules. A course card shows it with the badge `Not in this catalog`.
_Avoid_: course not in the catalog. That plan check names a planned code that the catalog data does not have.
