// Never finishes. The page tests use it to see that a stuck function is stopped.
export default function stuck() {
  for (;;);
}
