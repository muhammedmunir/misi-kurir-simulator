export function distinctReceiverName(premise: string | undefined, receiver: string): string | null {
  return premise?.trim().toLocaleLowerCase("ms-MY") === receiver.trim().toLocaleLowerCase("ms-MY") ? null : receiver;
}
