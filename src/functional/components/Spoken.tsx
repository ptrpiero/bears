/** Visible text with a different spoken form: the visible one is hidden from screen readers, which get the other once. */
export function Spoken({ visible, spoken }: { visible: string; spoken: string }) {
  if (visible === spoken) return <>{visible}</>;
  return (
    <>
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}
