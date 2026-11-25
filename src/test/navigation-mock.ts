// `redirect` de Next lève une erreur : on la remplace par une erreur reconnaissable.
export class RedirectError extends Error {
  constructor(public url: string) {
    super(`NEXT_REDIRECT ${url}`);
  }
}

export function redirect(url: string): never {
  throw new RedirectError(url);
}

// `notFound` de Next lève aussi une erreur : idem.
export class NotFoundError extends Error {
  constructor() {
    super("NEXT_NOT_FOUND");
  }
}

export function notFound(): never {
  throw new NotFoundError();
}
