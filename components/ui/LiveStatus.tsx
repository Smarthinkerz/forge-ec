/** Screen reader only polite status. Keep it mounted (with an empty message)
 *  so assistive tech already watches it when the message arrives. */
export function LiveStatus({ message }: { message: string }) {
  return <p role="status" aria-live="polite" className="sr-only">{message}</p>;
}
