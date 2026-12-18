import { DomainError } from "../src/domain/errors";

export function raise(error: unknown): never {
  if (error instanceof DomainError) {
    throw new Error(error.message);
  }
  throw error;
}
