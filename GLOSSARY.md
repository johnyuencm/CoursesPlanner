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
