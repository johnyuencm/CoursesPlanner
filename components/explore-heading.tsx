import { PageHeading } from "./ui";

/**
 * The Explore heading. The map shows it in every catalog state, so Try again can move focus to it.
 * The loading fallback of the map code shows it too, so it does not push the page down when the map lands (#149).
 */
export function ExploreHeading() {
  return <PageHeading title="Explore the course map" description="Understand what every course unlocks. Select a course to see what it needs and what it opens next." />;
}
