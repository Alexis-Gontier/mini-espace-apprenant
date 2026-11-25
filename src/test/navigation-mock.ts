// `redirect` de Next lève une erreur : on la remplace par une erreur reconnaissable.
export class RedirectError extends Error {
  constructor(public url: string) {
    super(`NEXT_REDIRECT ${url}`);
  }
}

export function redirect(url: string): never {
  throw new RedirectError(url);
}
