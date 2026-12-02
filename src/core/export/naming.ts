/** Export file names (contracts/ipc.md): <basename>-pixfect[-x<N>].png. */
export function stripExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

export function exportFileName(sourceName: string, scale: number): string {
  return `${stripExtension(sourceName)}-pixfect${scale > 1 ? `-x${scale}` : ''}.png`;
}

export function pastedFileName(n: number): string {
  return `pasted-${n}.png`;
}
