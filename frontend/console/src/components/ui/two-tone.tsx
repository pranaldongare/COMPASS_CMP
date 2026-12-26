/**
 * A heading in two colours: its opening words in the text colour, its last in
 * the blue - "Rights *requests*", "Welcome back, *Kavitha*". One word stays
 * whole. Only for the console's own headings: a record's name is somebody's
 * data and is never cut in two.
 */
export function TwoTone({
  children,
  tail: given,
}: {
  children: string;
  /** How many words at the end take the blue, where the count is not enough. */
  tail?: number;
}) {
  const words = children.trim().split(/\s+/);
  if (words.length < 2) return <>{children}</>;
  const tail = given ?? (words.length > 3 ? 2 : 1);
  return (
    <>
      {words.slice(0, -tail).join(" ")}{" "}
      <span className="title-tail">{words.slice(-tail).join(" ")}</span>
    </>
  );
}
